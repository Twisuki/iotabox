use std::collections::HashMap;
use std::process::Stdio;
use std::time::Duration;

use serde::Serialize;
use tauri::State;
use tokio::process::Command;

use crate::error::AppError;
use crate::state::AppState;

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

fn build(command: &str, args: Option<Vec<String>>, opts: Option<&ExecOptionsInput>) -> Command {
    let mut cmd = Command::new(command);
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
    let output = std::process::Command::new("where")
        .arg(&command)
        .output()
        .map_err(AppError::from_io)?;

    if !output.status.success() {
        return Ok(None);
    }

    let line = String::from_utf8_lossy(&output.stdout)
        .lines()
        .next()
        .unwrap_or("")
        .trim()
        .to_string();

    Ok(if line.is_empty() { None } else { Some(line) })
}

#[tauri::command]
pub async fn process_open(target: String) -> Result<(), AppError> {
    std::process::Command::new("cmd")
        .args(["/C", "start", "", &target])
        .spawn()
        .map(|_| ())
        .map_err(AppError::from_io)
}
