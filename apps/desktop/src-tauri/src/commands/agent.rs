use std::collections::{HashMap, VecDeque};
use std::process::Stdio;
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, Manager, State};
use tokio::io::{AsyncBufReadExt, AsyncWriteExt, BufReader};
use tokio::process::{Child, ChildStderr, ChildStdin, ChildStdout};
use tokio::sync::mpsc;

use crate::commands::process::shell_command;
use crate::error::AppError;
use crate::state::{AgentEntry, AgentMessage, AppState};
use crate::system::{no_console, resolve_program};

pub const EVENT_LINE: &str = "iotabox://agent/line";
pub const EVENT_STDERR: &str = "iotabox://agent/stderr";
pub const EVENT_EXIT: &str = "iotabox://agent/exit";

const STDERR_TAIL: usize = 40;
const CHANNEL_CAPACITY: usize = 64;
const KILL_TIMEOUT: Duration = Duration::from_secs(3);
const EXIT_POLL: Duration = Duration::from_millis(50);

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AgentSpawnInput {
    pub id: String,
    pub cwd: Option<String>,
    pub args: Option<Vec<String>>,
    pub env: Option<HashMap<String, String>>,
}

#[derive(Serialize)]
pub struct AgentSpawnResult {
    pub id: String,
    pub pid: u32,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct LinePayload {
    id: String,
    line: String,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct ExitPayload {
    id: String,
    code: i32,
    stderr_tail: Vec<String>,
}

async fn read_stdout(app: AppHandle, id: String, stdout: ChildStdout) {
    let mut lines = BufReader::new(stdout).lines();

    while let Ok(Some(line)) = lines.next_line().await {
        let _ = app.emit(
            EVENT_LINE,
            LinePayload {
                id: id.clone(),
                line,
            },
        );
    }
}

async fn read_stderr(
    app: AppHandle,
    id: String,
    stderr: ChildStderr,
    tail: Arc<Mutex<VecDeque<String>>>,
) {
    let mut lines = BufReader::new(stderr).lines();

    while let Ok(Some(line)) = lines.next_line().await {
        {
            let mut guard = tail.lock().unwrap();
            if guard.len() == STDERR_TAIL {
                guard.pop_front();
            }
            guard.push_back(line.clone());
        }
        let _ = app.emit(
            EVENT_STDERR,
            LinePayload {
                id: id.clone(),
                line,
            },
        );
    }
}

async fn write_stdin(id: String, stdin: ChildStdin, mut input: mpsc::Receiver<AgentMessage>) {
    let mut pipe: Option<ChildStdin> = Some(stdin);

    while let Some(message) = input.recv().await {
        let Some(writer) = pipe.as_mut() else {
            break;
        };

        match message {
            AgentMessage::Line(line) => {
                let mut payload = line;
                payload.push('\n');
                if writer.write_all(payload.as_bytes()).await.is_err() {
                    pipe = None;
                    break;
                }
                if writer.flush().await.is_err() {
                    pipe = None;
                    break;
                }
            }
            AgentMessage::Close => {
                pipe = None;
                break;
            }
        }
    }

    drop(pipe);
    tracing::debug!(session = %id, "agent stdin closed");
}

async fn supervise(
    app: AppHandle,
    id: String,
    mut child: Child,
    close: mpsc::Sender<AgentMessage>,
    mut kill: mpsc::Receiver<()>,
    tail: Arc<Mutex<VecDeque<String>>>,
) {
    let mut deadline: Option<Instant> = None;

    let code = loop {
        match child.try_wait() {
            Ok(Some(status)) => break status.code().unwrap_or(-1),
            Ok(None) => {}
            Err(_) => break -1,
        }

        if deadline.is_none() && kill.try_recv().is_ok() {
            let _ = close.send(AgentMessage::Close).await;
            deadline = Some(Instant::now() + KILL_TIMEOUT);
        }

        if deadline.is_some_and(|value| Instant::now() >= value) {
            let _ = child.start_kill();
            deadline = None;
        }

        tokio::time::sleep(EXIT_POLL).await;
    };

    app.state::<AppState>().agents.lock().unwrap().remove(&id);

    let stderr_tail = tail
        .lock()
        .unwrap()
        .iter()
        .cloned()
        .collect::<Vec<String>>();
    let _ = app.emit(
        EVENT_EXIT,
        ExitPayload {
            id,
            code,
            stderr_tail,
        },
    );
}

pub fn extension_path(app: &AppHandle) -> String {
    if let Ok(configured) = std::env::var("IOTABOX_PI_EXTENSION") {
        if std::path::Path::new(&configured).is_file() {
            return configured;
        }
    }

    if let Ok(resources) = app.path().resource_dir() {
        for name in ["pi-extension.mjs", "pi-extension.ts"] {
            let candidate = resources.join(name);
            if candidate.is_file() {
                return candidate.to_string_lossy().to_string();
            }
        }
    }

    for candidate in ["dist/index.mjs", "src/index.ts"] {
        let dev = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("../../../packages/pi-extension")
            .join(candidate);

        if dev.is_file() {
            return dev.to_string_lossy().to_string();
        }
    }

    String::new()
}

#[tauri::command]
pub async fn agent_spawn(
    app: AppHandle,
    state: State<'_, AppState>,
    opts: AgentSpawnInput,
) -> Result<AgentSpawnResult, AppError> {
    let program = resolve_program("pi")
        .ok_or_else(|| AppError::Unavailable("未找到 pi 可执行文件".to_string()))?;

    let mut cmd = shell_command(&program.to_string_lossy());
    no_console(&mut cmd);
    cmd.args(opts.args.unwrap_or_default())
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .kill_on_drop(true);

    if let Some(cwd) = &opts.cwd {
        cmd.current_dir(cwd);
    }
    if let Some(env) = &opts.env {
        cmd.envs(env);
    }

    let mut child = cmd.spawn().map_err(AppError::from_io)?;
    let pid = child
        .id()
        .ok_or_else(|| AppError::Unavailable("spawned process has no pid".to_string()))?;
    let stdin = child
        .stdin
        .take()
        .ok_or_else(|| AppError::Unavailable("agent stdin unavailable".to_string()))?;
    let stdout = child
        .stdout
        .take()
        .ok_or_else(|| AppError::Unavailable("agent stdout unavailable".to_string()))?;
    let stderr = child
        .stderr
        .take()
        .ok_or_else(|| AppError::Unavailable("agent stderr unavailable".to_string()))?;

    let (line_tx, line_rx) = mpsc::channel::<AgentMessage>(CHANNEL_CAPACITY);
    let (kill_tx, kill_rx) = mpsc::channel::<()>(CHANNEL_CAPACITY);
    let close_tx = line_tx.clone();

    {
        let mut guard = state.agents.lock().unwrap();
        if guard.contains_key(&opts.id) {
            return Err(AppError::Invalid(format!("会话进程仍在运行: {}", opts.id)));
        }
        guard.insert(
            opts.id.clone(),
            AgentEntry {
                lines: line_tx,
                kill: kill_tx,
            },
        );
    }

    let id = opts.id.clone();
    let tail = Arc::new(Mutex::new(VecDeque::new()));

    tauri::async_runtime::spawn(read_stdout(app.clone(), id.clone(), stdout));
    tauri::async_runtime::spawn(read_stderr(app.clone(), id.clone(), stderr, tail.clone()));
    tauri::async_runtime::spawn(write_stdin(id.clone(), stdin, line_rx));
    tauri::async_runtime::spawn(supervise(app, id.clone(), child, close_tx, kill_rx, tail));

    Ok(AgentSpawnResult { id, pid })
}

#[tauri::command]
pub async fn agent_send(
    state: State<'_, AppState>,
    id: String,
    line: String,
) -> Result<(), AppError> {
    let sender = {
        let guard = state.agents.lock().unwrap();
        guard.get(&id).map(|entry| entry.lines.clone())
    };

    let Some(sender) = sender else {
        return Err(AppError::NotFound(format!("agent session {id}")));
    };

    sender
        .send(AgentMessage::Line(line))
        .await
        .map_err(|_| AppError::Unavailable("agent process exited".to_string()))
}

#[tauri::command]
pub fn agent_alive(state: State<'_, AppState>, id: String) -> bool {
    state.agents.lock().unwrap().contains_key(&id)
}

#[tauri::command]
pub async fn agent_kill(state: State<'_, AppState>, id: String) -> Result<(), AppError> {
    let sender = {
        let guard = state.agents.lock().unwrap();
        guard.get(&id).map(|entry| entry.kill.clone())
    };

    let Some(sender) = sender else {
        return Ok(());
    };

    let _ = sender.send(()).await;

    let deadline = Instant::now() + KILL_TIMEOUT;
    while state.agents.lock().unwrap().contains_key(&id) {
        if Instant::now() >= deadline {
            break;
        }
        tokio::time::sleep(EXIT_POLL).await;
    }

    Ok(())
}
