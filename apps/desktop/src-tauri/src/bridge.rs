use std::collections::HashMap;
use std::sync::Mutex;
use std::time::Duration;

use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use tauri::{AppHandle, Emitter, Manager, State};
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::{TcpListener, TcpStream};
use tokio::sync::oneshot;

use crate::error::AppError;

pub const EVENT_TOOL: &str = "iotabox://agent/tool";

const READ_TIMEOUT: Duration = Duration::from_secs(10);
const TOOL_TIMEOUT: Duration = Duration::from_secs(30);
const MAX_BODY: usize = 256 * 1024;

pub struct ToolBridge {
    pub port: u16,
    waiters: Mutex<HashMap<String, oneshot::Sender<Value>>>,
}

#[derive(Deserialize)]
struct ToolRequest {
    #[serde(default)]
    session: String,
    tool: String,
    #[serde(default)]
    args: Value,
    #[serde(default)]
    token: String,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct ToolEvent {
    request_id: String,
    session: String,
    token: String,
    tool: String,
    args: Value,
}

impl ToolBridge {
    fn register(&self, id: String) -> oneshot::Receiver<Value> {
        let (tx, rx) = oneshot::channel();
        self.waiters.lock().unwrap().insert(id, tx);
        rx
    }

    fn take(&self, id: &str) -> Option<oneshot::Sender<Value>> {
        self.waiters.lock().unwrap().remove(id)
    }

    fn forget(&self, id: &str) {
        self.waiters.lock().unwrap().remove(id);
    }
}

fn find_head_end(buffer: &[u8]) -> Option<usize> {
    buffer.windows(4).position(|window| window == b"\r\n\r\n")
}

fn content_length(head: &str) -> usize {
    for line in head.split("\r\n") {
        let lower = line.to_ascii_lowercase();
        if let Some(value) = lower.strip_prefix("content-length:") {
            return value.trim().parse().unwrap_or(0);
        }
    }
    0
}

async fn read_request(stream: &mut TcpStream) -> Result<Vec<u8>, AppError> {
    let mut buffer = Vec::new();
    let mut chunk = [0u8; 4096];

    let head_end = loop {
        if let Some(position) = find_head_end(&buffer) {
            break position;
        }

        let read = tokio::time::timeout(READ_TIMEOUT, stream.read(&mut chunk))
            .await
            .map_err(|_| AppError::Timeout)?
            .map_err(AppError::from_io)?;

        if read == 0 {
            return Err(AppError::Invalid("连接提前关闭".to_string()));
        }

        buffer.extend_from_slice(&chunk[..read]);
        if buffer.len() > MAX_BODY {
            return Err(AppError::Invalid("请求过大".to_string()));
        }
    };

    let head = String::from_utf8_lossy(&buffer[..head_end]).to_string();
    let length = content_length(&head).min(MAX_BODY);
    let mut body = buffer[head_end + 4..].to_vec();

    while body.len() < length {
        let read = tokio::time::timeout(READ_TIMEOUT, stream.read(&mut chunk))
            .await
            .map_err(|_| AppError::Timeout)?
            .map_err(AppError::from_io)?;

        if read == 0 {
            break;
        }

        body.extend_from_slice(&chunk[..read]);
    }

    body.truncate(length);
    Ok(body)
}

async fn respond(stream: &mut TcpStream, payload: &Value) -> Result<(), AppError> {
    let body = payload.to_string();
    let head = format!(
        "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n",
        body.len()
    );

    stream
        .write_all(head.as_bytes())
        .await
        .map_err(AppError::from_io)?;
    stream
        .write_all(body.as_bytes())
        .await
        .map_err(AppError::from_io)?;
    stream.flush().await.map_err(AppError::from_io)
}

async fn handle(app: AppHandle, mut stream: TcpStream) {
    let body = match read_request(&mut stream).await {
        Ok(body) => body,
        Err(error) => {
            let _ = respond(
                &mut stream,
                &json!({ "ok": false, "code": error.code(), "text": error.to_string() }),
            )
            .await;
            return;
        }
    };

    let request = match serde_json::from_slice::<ToolRequest>(&body) {
        Ok(request) => request,
        Err(error) => {
            let _ = respond(
                &mut stream,
                &json!({ "ok": false, "code": "EINVAL", "text": format!("请求解析失败: {error}") }),
            )
            .await;
            return;
        }
    };

    let bridge = app.state::<ToolBridge>();
    let request_id = format!("tool-{}", std::process::id());
    let request_id = format!("{request_id}-{}", timestamp_id());
    let receiver = bridge.register(request_id.clone());

    let event = ToolEvent {
        request_id: request_id.clone(),
        session: request.session,
        token: request.token,
        tool: request.tool,
        args: request.args,
    };

    if app.emit(EVENT_TOOL, event).is_err() {
        bridge.forget(&request_id);
        let _ = respond(
            &mut stream,
            &json!({ "ok": false, "code": "EUNAVAILABLE", "text": "宿主未就绪" }),
        )
        .await;
        return;
    }

    match tokio::time::timeout(TOOL_TIMEOUT, receiver).await {
        Ok(Ok(payload)) => {
            let _ = respond(&mut stream, &payload).await;
        }
        Ok(Err(_)) => {
            let _ = respond(
                &mut stream,
                &json!({ "ok": false, "code": "EUNAVAILABLE", "text": "回答通道已关闭" }),
            )
            .await;
        }
        Err(_) => {
            bridge.forget(&request_id);
            let _ = respond(
                &mut stream,
                &json!({ "ok": false, "code": "ETIMEDOUT", "text": "宿主未在 30 秒内应答" }),
            )
            .await;
        }
    }
}

fn timestamp_id() -> u128 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|value| value.as_micros())
        .unwrap_or_default()
}

pub async fn start(app: AppHandle) -> Result<u16, AppError> {
    let listener = TcpListener::bind("127.0.0.1:0")
        .await
        .map_err(AppError::from_io)?;
    let port = listener.local_addr().map_err(AppError::from_io)?.port();

    app.manage(ToolBridge {
        port,
        waiters: Mutex::new(HashMap::new()),
    });

    tauri::async_runtime::spawn(async move {
        while let Ok((stream, _)) = listener.accept().await {
            let handle = app.clone();
            tauri::async_runtime::spawn(handle_tool(handle, stream));
        }
    });

    Ok(port)
}

async fn handle_tool(app: AppHandle, stream: TcpStream) {
    handle(app, stream).await;
}

#[tauri::command]
pub fn bridge_port(bridge: State<'_, ToolBridge>) -> u16 {
    bridge.port
}

#[tauri::command]
pub fn bridge_reply(
    bridge: State<'_, ToolBridge>,
    id: String,
    payload: Value,
) -> Result<(), AppError> {
    let Some(sender) = bridge.take(&id) else {
        return Ok(());
    };

    sender
        .send(payload)
        .map_err(|_| AppError::Unavailable("回答通道已关闭".to_string()))
}
