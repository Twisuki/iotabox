use std::collections::HashMap;
use std::process::Stdio;
use std::time::Duration;

use serde::Serialize;
use tauri::State;
use tokio::process::Command;

use crate::error::AppError;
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
    cmd.kill_on_drop(true);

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

#[tauri::command]
pub async fn process_exec(
    command: String,
    args: Option<Vec<String>>,
    opts: Option<ExecOptionsInput>,
) -> Result<ExecResult, AppError> {
    let timeout = opts.as_ref().and_then(|item| item.timeout);
    let mut cmd = build(&command, args, opts.as_ref());
    no_console(&mut cmd);
    cmd.stdout(Stdio::piped()).stderr(Stdio::piped());

    let child = cmd.spawn().map_err(AppError::from_io)?;

    let output = match timeout {
        Some(ms) => tokio::time::timeout(Duration::from_millis(ms), child.wait_with_output())
            .await
            .map_err(|_| AppError::Timeout)?
            .map_err(AppError::from_io)?,
        None => child.wait_with_output().await.map_err(AppError::from_io)?,
    };

    Ok(ExecResult {
        code: output.status.code().unwrap_or(-1),
        stdout: String::from_utf8_lossy(&output.stdout).to_string(),
        stderr: String::from_utf8_lossy(&output.stderr).to_string(),
    })
}

#[tauri::command]
pub async fn process_spawn(
    state: State<'_, AppState>,
    command: String,
    args: Option<Vec<String>>,
    opts: Option<ExecOptionsInput>,
) -> Result<SpawnResult, AppError> {
    let mut cmd = build(&command, args, opts.as_ref());
    cmd.stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .kill_on_drop(false);

    let child = cmd.spawn().map_err(AppError::from_io)?;
    let pid = child
        .id()
        .ok_or_else(|| AppError::Unavailable("spawned process has no pid".to_string()))?;
    state.spawned.lock().unwrap().insert(pid, child);

    Ok(SpawnResult { pid })
}

#[tauri::command]
pub async fn process_exit_code(
    state: State<'_, AppState>,
    pid: u32,
) -> Result<Option<i32>, AppError> {
    let mut guard = state.spawned.lock().unwrap();
    let Some(child) = guard.get_mut(&pid) else {
        return Ok(Some(-1));
    };

    match child.try_wait() {
        Ok(Some(status)) => {
            guard.remove(&pid);
            Ok(Some(status.code().unwrap_or(-1)))
        }
        Ok(None) => Ok(None),
        Err(_) => {
            guard.remove(&pid);
            Ok(Some(-1))
        }
    }
}

#[tauri::command]
pub async fn process_kill(state: State<'_, AppState>, pid: u32) -> Result<(), AppError> {
    let mut guard = state.spawned.lock().unwrap();
    if let Some(child) = guard.get_mut(&pid) {
        child.start_kill().map_err(AppError::from_io)?;
    }
    guard.remove(&pid);
    Ok(())
}

#[tauri::command]
pub async fn process_which(command: String) -> Result<Option<String>, AppError> {
    Ok(resolve_program(&command).map(|path| path.to_string_lossy().to_string()))
}

#[tauri::command]
pub async fn process_open(target: String) -> Result<(), AppError> {
    open_with_default(&target)
}
