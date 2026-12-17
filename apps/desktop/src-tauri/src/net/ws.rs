use std::collections::HashMap;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Duration;

use base64::Engine;
use serde::{Deserialize, Serialize};
use tauri::async_runtime::JoinHandle;
use tauri::ipc::Channel;
use tauri::AppHandle;
use tokio::sync::{mpsc, oneshot};
use tokio_tungstenite::tungstenite::http::header::{HeaderName, HeaderValue};

use crate::error::AppError;
use crate::state::AppState;

const DEFAULT_TIMEOUT_MS: u64 = 15_000;
const DEFAULT_MAX_MESSAGE_BYTES: u64 = 16 * 1024 * 1024;
const HARD_MAX_MESSAGE_BYTES: u64 = 64 * 1024 * 1024;
const RESERVED_HEADERS: [&str; 7] = [
    "connection",
    "host",
    "sec-websocket-extensions",
    "sec-websocket-key",
    "sec-websocket-protocol",
    "sec-websocket-version",
    "upgrade",
];

#[derive(Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct WsConnectOptionsInput {
    pub headers: Option<HashMap<String, String>>,
    pub subprotocols: Option<Vec<String>>,
    pub timeout_ms: Option<u64>,
    pub max_message_bytes: Option<u64>,
    pub reject_unauthorized: Option<bool>,
    pub ping_interval_ms: Option<u64>,
}

#[derive(Clone, Serialize)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum WsEvent {
    Message { kind: String, data: String },
    Close { info: WsCloseInfo },
}

#[derive(Clone, Serialize)]
pub struct WsCloseInfo {
    pub code: Option<u16>,
    pub reason: String,
    pub by: String,
    pub error: Option<WsErrorPayload>,
}

#[derive(Clone, Serialize)]
pub struct WsErrorPayload {
    pub code: String,
    pub message: String,
}

#[derive(Clone)]
pub struct CloseIntent {
    pub by: String,
    pub code: Option<u16>,
    pub reason: String,
}

pub enum WsControl {
    Text(String),
    Binary(Vec<u8>),
    Close(Option<u16>, String),
    Ping,
    Pong(Vec<u8>),
    Stop,
}

pub struct WsEntry {
    pub owner: String,
    pub control: mpsc::Sender<WsControl>,
    pub task: JoinHandle<()>,
    pub ready: Arc<AtomicBool>,
    pub intent: Arc<Mutex<Option<CloseIntent>>>,
}

#[derive(Serialize)]
pub struct WsConnectResult {
    pub id: String,
    pub protocol: Option<String>,
}

pub struct Prepared {
    pub url: reqwest::Url,
    pub headers: Vec<(String, String)>,
    pub subprotocols: Vec<String>,
    pub timeout: Option<Duration>,
    pub max_message_bytes: usize,
    pub reject_unauthorized: bool,
    pub ping_interval_ms: u64,
}

fn valid_token(text: &str) -> bool {
    !text.is_empty()
        && text
            .bytes()
            .all(|byte| byte.is_ascii_alphanumeric() || b"!#$%&'*+-.^_`|~".contains(&byte))
}

fn prepare(url: &str, opts: WsConnectOptionsInput) -> Result<Prepared, AppError> {
    let parsed = reqwest::Url::parse(url).map_err(|error| AppError::Invalid(error.to_string()))?;
    if !matches!(parsed.scheme(), "ws" | "wss") {
        return Err(AppError::Invalid(format!(
            "unsupported scheme: {}",
            parsed.scheme()
        )));
    }

    let mut headers = Vec::new();
    for (name, value) in opts.headers.unwrap_or_default() {
        let lower = name.to_ascii_lowercase();
        HeaderName::from_bytes(lower.as_bytes())
            .map_err(|_| AppError::Invalid(format!("invalid header name: {name}")))?;
        HeaderValue::from_str(&value)
            .map_err(|_| AppError::Invalid(format!("invalid header value for {name}")))?;
        if RESERVED_HEADERS.contains(&lower.as_str()) {
            return Err(AppError::Invalid(format!("reserved header: {name}")));
        }
        headers.push((lower, value));
    }

    let mut subprotocols = Vec::new();
    for item in opts.subprotocols.unwrap_or_default() {
        if !valid_token(&item) {
            return Err(AppError::Invalid(format!("invalid subprotocol: {item}")));
        }
        subprotocols.push(item);
    }

    let max_message_bytes = opts.max_message_bytes.unwrap_or(DEFAULT_MAX_MESSAGE_BYTES);
    if max_message_bytes == 0 || max_message_bytes > HARD_MAX_MESSAGE_BYTES {
        return Err(AppError::Invalid(
            "maxMessageBytes out of range".to_string(),
        ));
    }

    let timeout_ms = opts.timeout_ms.unwrap_or(DEFAULT_TIMEOUT_MS);
    let timeout = if timeout_ms == 0 {
        None
    } else {
        Some(Duration::from_millis(timeout_ms))
    };

    Ok(Prepared {
        url: parsed,
        headers,
        subprotocols,
        timeout,
        max_message_bytes: max_message_bytes as usize,
        reject_unauthorized: opts.reject_unauthorized.unwrap_or(true),
        ping_interval_ms: opts.ping_interval_ms.unwrap_or(0),
    })
}

pub async fn connect(
    app: &AppHandle,
    state: &AppState,
    id: String,
    owner: String,
    url: String,
    opts: WsConnectOptionsInput,
    on_event: Channel<WsEvent>,
) -> Result<WsConnectResult, AppError> {
    if id.is_empty() || id.len() > 128 {
        return Err(AppError::Invalid("invalid connection id".to_string()));
    }
    let prepared = prepare(&url, opts)?;
    {
        let guard = state.ws.lock().unwrap();
        if guard.contains_key(&id) {
            return Err(AppError::Invalid(format!("duplicate connection id: {id}")));
        }
    }

    let (control_tx, control_rx) = mpsc::channel::<WsControl>(32);
    let (handshake_tx, handshake_rx) = oneshot::channel();
    let (gate_tx, gate_rx) = oneshot::channel();
    let ready = Arc::new(AtomicBool::new(false));
    let intent = Arc::new(Mutex::new(None));

    let task = tauri::async_runtime::spawn(crate::net::ws_task::run(
        app.clone(),
        id.clone(),
        prepared,
        control_rx,
        control_tx.clone(),
        on_event.clone(),
        intent.clone(),
        ready.clone(),
        handshake_tx,
        gate_rx,
    ));
    state.ws.lock().unwrap().insert(
        id.clone(),
        WsEntry {
            owner,
            control: control_tx,
            task,
            ready,
            intent,
        },
    );
    let _ = gate_tx.send(());

    match handshake_rx.await {
        Ok(result) => result,
        Err(_) => Err(AppError::Aborted),
    }
}

fn control_of(state: &AppState, id: &str) -> Result<mpsc::Sender<WsControl>, AppError> {
    let guard = state.ws.lock().unwrap();
    guard
        .get(id)
        .map(|entry| entry.control.clone())
        .ok_or_else(|| AppError::NotFound(format!("connection {id}")))
}

pub async fn send(state: &AppState, id: &str, kind: &str, data: String) -> Result<(), AppError> {
    let control = control_of(state, id)?;
    let message = match kind {
        "text" => WsControl::Text(data),
        "binary" => WsControl::Binary(
            base64::engine::general_purpose::STANDARD
                .decode(data)
                .map_err(|_| AppError::Invalid("invalid base64 data".to_string()))?,
        ),
        _ => return Err(AppError::Invalid(format!("invalid message kind: {kind}"))),
    };
    control
        .send(message)
        .await
        .map_err(|_| AppError::NotFound(format!("connection {id}")))
}

pub async fn close(
    state: &AppState,
    id: &str,
    code: Option<u16>,
    reason: Option<String>,
) -> Result<(), AppError> {
    if let Some(value) = code {
        if !(1000..=4999).contains(&value) {
            return Err(AppError::Invalid(format!("invalid close code: {value}")));
        }
    }
    let (control, intent) = {
        let guard = state.ws.lock().unwrap();
        let entry = guard
            .get(id)
            .ok_or_else(|| AppError::NotFound(format!("connection {id}")))?;
        (entry.control.clone(), entry.intent.clone())
    };
    let reason = reason.unwrap_or_default();
    *intent.lock().unwrap() = Some(CloseIntent {
        by: "local".to_string(),
        code: Some(code.unwrap_or(1000)),
        reason: reason.clone(),
    });
    control
        .send(WsControl::Close(code, reason))
        .await
        .map_err(|_| AppError::NotFound(format!("connection {id}")))
}

pub fn close_owner(state: &AppState, owner: &str) {
    let mut guard = state.ws.lock().unwrap();
    let ids: Vec<String> = guard
        .iter()
        .filter(|(_, entry)| entry.owner == owner)
        .map(|(id, _)| id.clone())
        .collect();
    for id in ids {
        let Some(entry) = guard.get(&id) else {
            continue;
        };
        if entry.ready.load(Ordering::SeqCst) {
            *entry.intent.lock().unwrap() = Some(CloseIntent {
                by: "instance-stopped".to_string(),
                code: Some(1001),
                reason: "instance stopped".to_string(),
            });
            let _ = entry
                .control
                .try_send(WsControl::Close(Some(1001), "instance stopped".to_string()));
        } else {
            entry.task.abort();
            guard.remove(&id);
        }
    }
}
