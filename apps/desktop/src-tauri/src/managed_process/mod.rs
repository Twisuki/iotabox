use std::collections::HashMap;
use std::process::Stdio;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Arc, Mutex};

use serde::Serialize;
use tauri::ipc::Channel;
use tauri::{AppHandle, Manager};
use tokio::sync::mpsc;

use crate::error::AppError;
use crate::state::AppState;
use crate::system::no_console;

pub mod control;
pub mod tasks;

static NEXT_ID: AtomicU64 = AtomicU64::new(1);

pub enum StdinMsg {
    Data(Vec<u8>),
    Close,
}

pub enum ControlMsg {
    Kill(String),
}

pub struct ManagedProcess {
    pub owner: String,
    pub scope: String,
    pub pid: u32,
    pub stdin: Option<mpsc::Sender<StdinMsg>>,
    pub control: mpsc::Sender<ControlMsg>,
    pub reason: Arc<Mutex<String>>,
}

#[derive(Clone, Serialize)]
pub struct ChunkPayload {
    pub data: String,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ExitPayload {
    pub code: Option<i32>,
    pub signal: Option<String>,
    pub reason: String,
    pub stderr_tail: Vec<String>,
}

#[derive(Serialize)]
pub struct SpawnResult {
    pub id: String,
    pub pid: u32,
}

#[derive(serde::Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct SpawnOptionsInput {
    pub cwd: Option<String>,
    pub env: Option<HashMap<String, String>>,
    pub clear_env: Option<bool>,
    pub stdin: Option<bool>,
    pub stdout: Option<bool>,
    pub stderr: Option<bool>,
    pub merge_stderr: Option<bool>,
    pub stderr_tail: Option<u32>,
    pub scope: Option<String>,
}

pub struct SpawnSpec {
    pub owner: String,
    pub command: String,
    pub args: Vec<String>,
    pub opts: SpawnOptionsInput,
    pub on_stdout: Channel<ChunkPayload>,
    pub on_stderr: Channel<ChunkPayload>,
    pub on_exit: Channel<ExitPayload>,
}

pub fn spawn(app: &AppHandle, spec: SpawnSpec) -> Result<SpawnResult, AppError> {
    let opts = spec.opts;
    let scope = opts.scope.unwrap_or_else(|| "instance".to_string());
    if scope != "instance" && scope != "host" {
        return Err(AppError::Invalid(format!("invalid process scope: {scope}")));
    }

    let merge_stderr = opts.merge_stderr == Some(true);
    let capture_stderr = opts.stderr == Some(true) || merge_stderr || opts.stderr_tail.is_some();
    let tail_limit = opts.stderr_tail.unwrap_or(20) as usize;
    let stdin_requested = opts.stdin == Some(true);
    let stdout_requested = opts.stdout == Some(true);

    let mut cmd = crate::commands::process::shell_command(&spec.command);
    cmd.args(&spec.args);
    no_console(&mut cmd);
    cmd.kill_on_drop(true);
    if let Some(cwd) = &opts.cwd {
        cmd.current_dir(cwd);
    }
    if opts.clear_env == Some(true) {
        cmd.env_clear();
    }
    if let Some(env) = &opts.env {
        cmd.envs(env);
    }
    cmd.stdin(if stdin_requested {
        Stdio::piped()
    } else {
        Stdio::null()
    });
    cmd.stdout(if stdout_requested {
        Stdio::piped()
    } else {
        Stdio::null()
    });
    cmd.stderr(if capture_stderr {
        Stdio::piped()
    } else {
        Stdio::null()
    });

    let mut child = cmd.spawn().map_err(AppError::from_io)?;
    let pid = child
        .id()
        .ok_or_else(|| AppError::Unavailable("spawned process has no pid".to_string()))?;
    let id = format!("proc-{}", NEXT_ID.fetch_add(1, Ordering::SeqCst));

    let (stdin_tx, stdin_rx) = mpsc::channel::<StdinMsg>(32);
    let stdin_sender = if stdin_requested {
        let child_stdin = child
            .stdin
            .take()
            .ok_or_else(|| AppError::Unavailable("process stdin unavailable".to_string()))?;
        tauri::async_runtime::spawn(tasks::write_stdin(child_stdin, stdin_rx));
        Some(stdin_tx)
    } else {
        None
    };

    let tail = if capture_stderr {
        Some(Arc::new(Mutex::new(tasks::TailBuffer::new())))
    } else {
        None
    };

    if stdout_requested {
        if let Some(reader) = child.stdout.take() {
            tauri::async_runtime::spawn(tasks::read_stream(
                reader,
                Some(spec.on_stdout.clone()),
                None,
            ));
        }
    }
    if capture_stderr {
        if let Some(reader) = child.stderr.take() {
            let channel = if merge_stderr {
                spec.on_stdout
            } else {
                spec.on_stderr
            };
            tauri::async_runtime::spawn(tasks::read_stream(reader, Some(channel), tail.clone()));
        }
    }

    let (control_tx, control_rx) = mpsc::channel::<ControlMsg>(4);
    let reason = Arc::new(Mutex::new("exit".to_string()));
    {
        let state = app.state::<AppState>();
        state.processes.lock().unwrap().insert(
            id.clone(),
            ManagedProcess {
                owner: spec.owner,
                scope,
                pid,
                stdin: stdin_sender,
                control: control_tx,
                reason: reason.clone(),
            },
        );
    }
    tasks::spawn_supervisor(
        app.clone(),
        id.clone(),
        pid,
        child,
        control_rx,
        reason,
        tail,
        tail_limit,
        spec.on_exit,
    );
    Ok(SpawnResult { id, pid })
}
