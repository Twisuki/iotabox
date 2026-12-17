use std::sync::{Arc, Mutex};
use std::time::Duration;

use base64::Engine;
use futures_util::stream::{SplitSink, SplitStream};
use futures_util::{SinkExt, StreamExt};
use tauri::ipc::Channel;
use tokio::sync::mpsc;
use tokio_tungstenite::tungstenite::protocol::CloseFrame;
use tokio_tungstenite::tungstenite::{Error as WsError, Message};

use crate::net::ws::{CloseIntent, WsCloseInfo, WsControl, WsErrorPayload, WsEvent};
use crate::net::ws_task::Socket;

pub(super) async fn writer(
    mut sink: SplitSink<Socket, Message>,
    mut control: mpsc::Receiver<WsControl>,
) {
    while let Some(message) = control.recv().await {
        let outcome = match message {
            WsControl::Text(text) => sink.send(Message::Text(text.into())).await,
            WsControl::Binary(bytes) => sink.send(Message::Binary(bytes.into())).await,
            WsControl::Ping => sink.send(Message::Ping(Vec::new().into())).await,
            WsControl::Pong(bytes) => sink.send(Message::Pong(bytes.into())).await,
            WsControl::Close(code, reason) => {
                let frame = CloseFrame {
                    code: code.unwrap_or(1000).into(),
                    reason: reason.into(),
                };
                let _ = sink.send(Message::Close(Some(frame))).await;
                let _ = sink.close().await;
                return;
            }
            WsControl::Stop => {
                let _ = sink.close().await;
                return;
            }
        };
        if outcome.is_err() {
            return;
        }
    }
}

pub(super) async fn ping_timer(control: mpsc::Sender<WsControl>, interval_ms: u64) {
    let duration = Duration::from_millis(interval_ms);
    loop {
        tokio::time::sleep(duration).await;
        if control.send(WsControl::Ping).await.is_err() {
            return;
        }
    }
}

pub(super) fn intent_info(intent: &Arc<Mutex<Option<CloseIntent>>>) -> Option<WsCloseInfo> {
    intent.lock().unwrap().clone().map(|value| WsCloseInfo {
        code: value.code,
        reason: value.reason,
        by: value.by,
        error: None,
    })
}

fn error_close(message: String) -> WsCloseInfo {
    WsCloseInfo {
        code: None,
        reason: message.clone(),
        by: "error".to_string(),
        error: Some(WsErrorPayload {
            code: "EUNAVAILABLE".to_string(),
            message,
        }),
    }
}

pub(super) async fn read_loop(
    mut read: SplitStream<Socket>,
    control: mpsc::Sender<WsControl>,
    on_event: &Channel<WsEvent>,
    intent: &Arc<Mutex<Option<CloseIntent>>>,
) -> WsCloseInfo {
    loop {
        match read.next().await {
            Some(Ok(Message::Text(text))) => {
                let _ = on_event.send(WsEvent::Message {
                    kind: "text".to_string(),
                    data: text.to_string(),
                });
            }
            Some(Ok(Message::Binary(bytes))) => {
                let _ = on_event.send(WsEvent::Message {
                    kind: "binary".to_string(),
                    data: base64::engine::general_purpose::STANDARD.encode(&bytes),
                });
            }
            Some(Ok(Message::Ping(payload))) => {
                let _ = control.send(WsControl::Pong(payload.to_vec())).await;
            }
            Some(Ok(Message::Pong(_))) | Some(Ok(Message::Frame(_))) => {}
            Some(Ok(Message::Close(frame))) => {
                if let Some(info) = intent_info(intent) {
                    let _ = control
                        .send(WsControl::Close(info.code, info.reason.clone()))
                        .await;
                    return info;
                }
                let code = frame.as_ref().map(|value| u16::from(value.code));
                let reason = frame
                    .as_ref()
                    .map(|value| value.reason.to_string())
                    .unwrap_or_default();
                let _ = control.send(WsControl::Close(code, reason.clone())).await;
                return WsCloseInfo {
                    code,
                    reason,
                    by: "remote".to_string(),
                    error: None,
                };
            }
            Some(Err(error)) => {
                if let Some(info) = intent_info(intent) {
                    return info;
                }
                if matches!(error, WsError::ConnectionClosed) {
                    return WsCloseInfo {
                        code: None,
                        reason: "connection closed".to_string(),
                        by: "remote".to_string(),
                        error: None,
                    };
                }
                return error_close(error.to_string());
            }
            None => {
                if let Some(info) = intent_info(intent) {
                    return info;
                }
                return error_close("connection closed".to_string());
            }
        }
    }
}
