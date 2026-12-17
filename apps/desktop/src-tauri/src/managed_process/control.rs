use std::sync::Arc;
use std::sync::Mutex;
use std::time::Duration;

use tokio::sync::mpsc;

use crate::error::AppError;
use crate::managed_process::{ControlMsg, ManagedProcess, StdinMsg};
use crate::state::AppState;

const STOP_GRACE: Duration = Duration::from_secs(3);
const FORCE_WAIT: Duration = Duration::from_secs(1);
const FORCE_POLL_MS: u64 = 50;

pub async fn write_stdin(state: &AppState, id: &str, data: Vec<u8>) -> Result<(), AppError> {
    let sender = {
        let guard = state.processes.lock().unwrap();
        let entry = guard
            .get(id)
            .ok_or_else(|| AppError::NotFound(format!("process {id}")))?;
        entry
            .stdin
            .clone()
            .ok_or_else(|| AppError::Invalid("process stdin is not enabled".to_string()))?
    };
    sender
        .send(StdinMsg::Data(data))
        .await
        .map_err(|_| AppError::NotFound(format!("process {id}")))
}

pub async fn close_stdin(state: &AppState, id: &str) -> Result<(), AppError> {
    let sender = {
        let mut guard = state.processes.lock().unwrap();
        let entry = guard
            .get_mut(id)
            .ok_or_else(|| AppError::NotFound(format!("process {id}")))?;
        entry.stdin.take()
    };
    if let Some(sender) = sender {
        let _ = sender.send(StdinMsg::Close).await;
    }
    Ok(())
}

pub async fn kill(state: &AppState, id: &str, signal: &str) -> Result<(), AppError> {
    if !matches!(signal, "SIGTERM" | "SIGINT" | "SIGKILL") {
        return Err(AppError::Invalid(format!("invalid signal: {signal}")));
    }
    let sender = {
        let guard = state.processes.lock().unwrap();
        guard.get(id).map(|entry| entry.control.clone())
    };
    let Some(sender) = sender else {
        return Ok(());
    };
    let _ = sender.send(ControlMsg::Kill(signal.to_string())).await;
    Ok(())
}

pub fn alive(state: &AppState, id: &str) -> bool {
    state.processes.lock().unwrap().contains_key(id)
}

struct Target {
    id: String,
    pid: u32,
    stdin: Option<mpsc::Sender<StdinMsg>>,
    control: mpsc::Sender<ControlMsg>,
    reason: Arc<Mutex<String>>,
}

fn targets(state: &AppState, filter: impl Fn(&ManagedProcess) -> bool) -> Vec<Target> {
    let guard = state.processes.lock().unwrap();
    guard
        .iter()
        .filter(|(_, entry)| filter(entry))
        .map(|(id, entry)| Target {
            id: id.clone(),
            pid: entry.pid,
            stdin: entry.stdin.clone(),
            control: entry.control.clone(),
            reason: entry.reason.clone(),
        })
        .collect()
}

pub async fn stop_owner(state: &AppState, owner: &str, reason: &str) -> Result<(), AppError> {
    let targets = targets(state, |entry| {
        entry.owner == owner && entry.scope == "instance"
    });
    stop_targets(state, targets, reason).await;
    Ok(())
}

pub async fn stop_all(state: &AppState, reason: &str) {
    let targets = targets(state, |_| true);
    stop_targets(state, targets, reason).await;
}

pub fn force_kill_all(state: &AppState) {
    for target in targets(state, |_| true) {
        *target.reason.lock().unwrap() = "host-quit".to_string();
        let _ = target
            .control
            .try_send(ControlMsg::Kill("SIGKILL".to_string()));
        force_kill_pid(target.pid);
    }
}

async fn stop_targets(state: &AppState, targets: Vec<Target>, reason: &str) {
    if targets.is_empty() {
        return;
    }
    for target in &targets {
        *target.reason.lock().unwrap() = reason.to_string();
        if let Some(stdin) = &target.stdin {
            let _ = stdin.try_send(StdinMsg::Close);
        }
    }
    if wait_exit(state, &targets, STOP_GRACE).await {
        return;
    }
    for target in &targets {
        let _ = target
            .control
            .try_send(ControlMsg::Kill("SIGKILL".to_string()));
        force_kill_pid(target.pid);
    }
    let _ = wait_exit(state, &targets, FORCE_WAIT).await;
}

async fn wait_exit(state: &AppState, targets: &[Target], timeout: Duration) -> bool {
    let deadline = tokio::time::Instant::now() + timeout;
    loop {
        {
            let guard = state.processes.lock().unwrap();
            if targets.iter().all(|target| !guard.contains_key(&target.id)) {
                return true;
            }
        }
        if tokio::time::Instant::now() >= deadline {
            return false;
        }
        tokio::time::sleep(Duration::from_millis(FORCE_POLL_MS)).await;
    }
}

#[cfg(unix)]
pub(crate) fn send_signal(pid: u32, signal: &str) {
    let number = match signal {
        "SIGINT" => libc::SIGINT,
        "SIGKILL" => libc::SIGKILL,
        _ => libc::SIGTERM,
    };
    unsafe {
        libc::kill(pid as i32, number);
    }
}

#[cfg(unix)]
pub(crate) fn force_kill_pid(pid: u32) {
    unsafe {
        libc::kill(pid as i32, libc::SIGKILL);
    }
}

#[cfg(windows)]
pub(crate) fn force_kill_pid(pid: u32) {
    use std::os::windows::process::CommandExt;

    let _ = std::process::Command::new("taskkill")
        .args(["/PID", &pid.to_string(), "/T", "/F"])
        .creation_flags(0x0800_0000)
        .status();
}
