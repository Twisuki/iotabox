use std::sync::{Arc, Mutex};
use std::time::Duration;

use base64::Engine;
use tauri::ipc::Channel;
use tauri::{AppHandle, Manager};
use tokio::io::{AsyncRead, AsyncReadExt, AsyncWriteExt};
use tokio::process::{Child, ChildStdin};
use tokio::sync::mpsc;

use crate::managed_process::{ChunkPayload, ControlMsg, ExitPayload, StdinMsg};
use crate::state::AppState;

const TAIL_LIMIT: usize = 64 * 1024;
const POLL_MS: u64 = 30;

pub struct TailBuffer {
    bytes: Vec<u8>,
}

impl TailBuffer {
    pub fn new() -> Self {
        Self { bytes: Vec::new() }
    }

    pub fn push(&mut self, chunk: &[u8]) {
        self.bytes.extend_from_slice(chunk);
        if self.bytes.len() > TAIL_LIMIT {
            let overflow = self.bytes.len() - TAIL_LIMIT;
            self.bytes.drain(..overflow);
        }
    }

    pub fn lines(&self, limit: usize) -> Vec<String> {
        if limit == 0 {
            return Vec::new();
        }
        let text = String::from_utf8_lossy(&self.bytes);
        let lines: Vec<String> = text.lines().map(|line| line.to_string()).collect();
        let start = lines.len().saturating_sub(limit);
        lines[start..].to_vec()
    }
}

pub async fn read_stream<R>(
    mut reader: R,
    mut channel: Option<Channel<ChunkPayload>>,
    tail: Option<Arc<Mutex<TailBuffer>>>,
) where
    R: AsyncRead + Unpin,
{
    let mut buffer = [0u8; 8192];
    loop {
        match reader.read(&mut buffer).await {
            Ok(0) | Err(_) => break,
            Ok(count) => {
                let chunk = &buffer[..count];
                if let Some(tail) = &tail {
                    tail.lock().unwrap().push(chunk);
                }
                if let Some(sender) = &channel {
                    let payload = ChunkPayload {
                        data: base64::engine::general_purpose::STANDARD.encode(chunk),
                    };
                    if sender.send(payload).is_err() {
                        channel = None;
                    }
                }
            }
        }
    }
}

pub async fn write_stdin(mut stdin: ChildStdin, mut receiver: mpsc::Receiver<StdinMsg>) {
    while let Some(message) = receiver.recv().await {
        match message {
            StdinMsg::Data(bytes) => {
                if stdin.write_all(&bytes).await.is_err() || stdin.flush().await.is_err() {
                    break;
                }
            }
            StdinMsg::Close => break,
        }
    }
}

#[allow(clippy::too_many_arguments)]
pub fn spawn_supervisor(
    app: AppHandle,
    id: String,
    pid: u32,
    mut child: Child,
    mut control: mpsc::Receiver<ControlMsg>,
    reason: Arc<Mutex<String>>,
    tail: Option<Arc<Mutex<TailBuffer>>>,
    tail_limit: usize,
    on_exit: Channel<ExitPayload>,
) {
    tauri::async_runtime::spawn(async move {
        let _ = pid;
        let (code, signal) = loop {
            while let Ok(message) = control.try_recv() {
                match message {
                    ControlMsg::Kill(requested) => {
                        {
                            let mut guard = reason.lock().unwrap();
                            if guard.as_str() == "exit" {
                                *guard = "killed".to_string();
                            }
                        }
                        #[cfg(unix)]
                        super::control::send_signal(pid, &requested);
                        #[cfg(not(unix))]
                        {
                            let _ = requested;
                            let _ = child.start_kill();
                        }
                    }
                }
            }

            match child.try_wait() {
                Ok(Some(status)) => break exit_status(&status),
                Ok(None) => {}
                Err(_) => break (None, None),
            }
            tokio::time::sleep(Duration::from_millis(POLL_MS)).await;
        };

        let final_reason = reason.lock().unwrap().clone();
        let stderr_tail = tail
            .map(|buffer| buffer.lock().unwrap().lines(tail_limit))
            .unwrap_or_default();
        {
            let state = app.state::<AppState>();
            state.processes.lock().unwrap().remove(&id);
        }
        let _ = on_exit.send(ExitPayload {
            code,
            signal,
            reason: final_reason,
            stderr_tail,
        });
    });
}

#[cfg(unix)]
fn exit_status(status: &std::process::ExitStatus) -> (Option<i32>, Option<String>) {
    use std::os::unix::process::ExitStatusExt;

    (status.code(), status.signal().map(signal_name))
}

#[cfg(not(unix))]
fn exit_status(status: &std::process::ExitStatus) -> (Option<i32>, Option<String>) {
    (status.code(), None)
}

#[cfg(unix)]
fn signal_name(number: i32) -> String {
    match number {
        2 => "SIGINT".to_string(),
        9 => "SIGKILL".to_string(),
        15 => "SIGTERM".to_string(),
        other => format!("SIG{other}"),
    }
}
