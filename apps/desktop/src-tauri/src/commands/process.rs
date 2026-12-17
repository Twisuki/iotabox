use std::collections::HashMap;
use std::process::Stdio;
use std::time::Duration;

use base64::Engine;
use serde::Serialize;
use tauri::ipc::Channel;
use tauri::{AppHandle, State};
use tokio::io::AsyncReadExt;
use tokio::process::Command;
use tokio::sync::mpsc;

use crate::error::AppError;
use crate::managed_process::{self, ChunkPayload, ExitPayload, SpawnOptionsInput, SpawnSpec};
use crate::state::AppState;
use crate::system::{no_console, open_with_default, resolve_program};

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExecOptionsInput {
    pub cwd: Option<String>,
    pub env: Option<HashMap<String, String>>,
    pub timeout: Option<u64>,
}

#[derive(Serialize)]
pub struct ExecResult {
    pub code: i32,
    pub stdout: String,
    pub stderr: String,
}

#[derive(Serialize)]
pub struct SpawnResult {
    pub id: String,
    pub pid: u32,
}

#[cfg(target_os = "windows")]
pub(crate) fn shell_command(command: &str) -> Command {
    let lower = command.to_ascii_lowercase();
    let is_script = lower.ends_with(".cmd") || lower.ends_with(".bat");

    if is_script {
        let mut cmd = Command::new("cmd");
        cmd.arg("/C").arg("call").arg(command);
        return cmd;
    }

    Command::new(command)
}

#[cfg(not(target_os = "windows"))]
pub(crate) fn shell_command(command: &str) -> Command {
    Command::new(command)
}

fn build(command: &str, args: Option<Vec<String>>, opts: Option<&ExecOptionsInput>) -> Command {
    let mut cmd = shell_command(command);
    cmd.args(args.unwrap_or_default());

    if let Some(opts) = opts {
        if let Some(cwd) = &opts.cwd {
            cmd.current_dir(cwd);
        }
        if let Some(env) = &opts.env {
            cmd.envs(env);
        }
    }

    cmd
}

async fn read_all<R: tokio::io::AsyncRead + Unpin>(reader: Option<R>) -> Vec<u8> {
    let Some(mut reader) = reader else {
        return Vec::new();
    };
    let mut bytes = Vec::new();
    let mut chunk = [0u8; 8192];
    loop {
        match reader.read(&mut chunk).await {
            Ok(0) | Err(_) => break,
            Ok(count) => bytes.extend_from_slice(&chunk[..count]),
        }
    }
    bytes
}

async fn wait_child(
    child: &mut tokio::process::Child,
    timeout: Option<u64>,
    cancel: &mut mpsc::Receiver<()>,
) -> Result<std::process::ExitStatus, AppError> {
    let deadline = timeout.map(|ms| tokio::time::Instant::now() + Duration::from_millis(ms));
    loop {
        match child.try_wait() {
            Ok(Some(status)) => return Ok(status),
            Ok(None) => {}
            Err(error) => return Err(AppError::from_io(error)),
        }
        if cancel.try_recv().is_ok() {
            let _ = child.kill().await;
            return Err(AppError::Aborted);
        }
        if let Some(deadline) = deadline {
            if tokio::time::Instant::now() >= deadline {
                let _ = child.kill().await;
                return Err(AppError::Timeout);
            }
        }
        tokio::time::sleep(Duration::from_millis(20)).await;
    }
}

#[tauri::command]
pub async fn process_exec(
    state: State<'_, AppState>,
    id: Option<String>,
    command: String,
    args: Option<Vec<String>>,
    opts: Option<ExecOptionsInput>,
) -> Result<ExecResult, AppError> {
    let timeout = opts.as_ref().and_then(|item| item.timeout);
    let mut cmd = build(&command, args, opts.as_ref());
    no_console(&mut cmd);
    cmd.kill_on_drop(true);
    cmd.stdout(Stdio::piped()).stderr(Stdio::piped());

    let mut child = cmd.spawn().map_err(AppError::from_io)?;
    let out_task = tokio::spawn(read_all(child.stdout.take()));
    let err_task = tokio::spawn(read_all(child.stderr.take()));

    let (cancel_tx, mut cancel_rx) = mpsc::channel::<()>(1);
    if let Some(id) = &id {
        state.execs.lock().unwrap().insert(id.clone(), cancel_tx);
    }

    let result = wait_child(&mut child, timeout, &mut cancel_rx).await;

    if let Some(id) = &id {
        state.execs.lock().unwrap().remove(id);
    }

    let status = result?;
    let stdout = out_task.await.unwrap_or_default();
    let stderr = err_task.await.unwrap_or_default();

    Ok(ExecResult {
        code: status.code().unwrap_or(-1),
        stdout: String::from_utf8_lossy(&stdout).to_string(),
        stderr: String::from_utf8_lossy(&stderr).to_string(),
    })
}

#[tauri::command]
pub fn process_exec_cancel(state: State<'_, AppState>, id: String) -> Result<(), AppError> {
    let sender = {
        let mut guard = state.execs.lock().unwrap();
        guard.remove(&id)
    };
    if let Some(sender) = sender {
        let _ = sender.try_send(());
    }
    Ok(())
}

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SpawnInput {
    pub owner: String,
    pub command: String,
    pub args: Option<Vec<String>>,
    pub opts: Option<SpawnOptionsInput>,
}

#[tauri::command]
pub fn process_spawn(
    app: AppHandle,
    input: SpawnInput,
    on_stdout: Channel<ChunkPayload>,
    on_stderr: Channel<ChunkPayload>,
    on_exit: Channel<ExitPayload>,
) -> Result<SpawnResult, AppError> {
    let result = managed_process::spawn(
        &app,
        SpawnSpec {
            owner: input.owner,
            command: input.command,
            args: input.args.unwrap_or_default(),
            opts: input.opts.unwrap_or_default(),
            on_stdout,
            on_stderr,
            on_exit,
        },
    )?;
    Ok(SpawnResult {
        id: result.id,
        pid: result.pid,
    })
}

#[tauri::command]
pub async fn process_write(
    state: State<'_, AppState>,
    id: String,
    data: String,
) -> Result<(), AppError> {
    let bytes = base64::engine::general_purpose::STANDARD
        .decode(data)
        .map_err(|_| AppError::Invalid("invalid base64 data".to_string()))?;
    managed_process::control::write_stdin(&state, &id, bytes).await
}

#[tauri::command]
pub async fn process_close_stdin(state: State<'_, AppState>, id: String) -> Result<(), AppError> {
    managed_process::control::close_stdin(&state, &id).await
}

#[tauri::command]
pub async fn process_kill(
    state: State<'_, AppState>,
    id: String,
    signal: Option<String>,
) -> Result<(), AppError> {
    let signal = signal.unwrap_or_else(|| "SIGTERM".to_string());
    managed_process::control::kill(&state, &id, &signal).await
}

#[tauri::command]
pub fn process_alive(state: State<'_, AppState>, id: String) -> bool {
    managed_process::control::alive(&state, &id)
}

#[tauri::command]
pub async fn process_stop_owner(state: State<'_, AppState>, owner: String) -> Result<(), AppError> {
    managed_process::control::stop_owner(&state, &owner, "instance-stopped").await
}

#[tauri::command]
pub async fn process_which(command: String) -> Result<Option<String>, AppError> {
    Ok(resolve_program(&command).map(|path| path.to_string_lossy().to_string()))
}

#[tauri::command]
pub async fn process_open(target: String) -> Result<(), AppError> {
    open_with_default(&target)
}
