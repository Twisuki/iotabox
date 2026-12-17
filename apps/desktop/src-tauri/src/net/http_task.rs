use base64::Engine;
use tauri::ipc::Channel;
use tauri::{AppHandle, Manager};
use tokio::sync::oneshot;

use crate::error::AppError;
use crate::net::http::{build_client, collect_headers, HttpFrame, HttpResponseMeta, Prepared};
use crate::state::AppState;

fn map_error(error: reqwest::Error) -> AppError {
    if error.is_timeout() {
        AppError::Timeout
    } else {
        AppError::Unavailable(error.to_string())
    }
}

fn error_code(error: &reqwest::Error) -> &'static str {
    if error.is_timeout() {
        "ETIMEDOUT"
    } else {
        "EUNAVAILABLE"
    }
}

pub(crate) async fn execute(
    prepared: Prepared,
    on_event: Channel<HttpFrame>,
    headers_tx: oneshot::Sender<Result<HttpResponseMeta, AppError>>,
) {
    let client = match build_client(&prepared) {
        Ok(client) => client,
        Err(error) => {
            let _ = headers_tx.send(Err(error));
            return;
        }
    };

    let mut builder = client
        .request(prepared.method.clone(), &prepared.url)
        .headers(prepared.headers.clone());
    if let Some(body) = &prepared.body {
        builder = builder.body(body.clone());
    }

    let response = match prepared.timeout {
        Some(duration) => match tokio::time::timeout(duration, builder.send()).await {
            Ok(result) => result,
            Err(_) => {
                let _ = headers_tx.send(Err(AppError::Timeout));
                return;
            }
        },
        None => builder.send().await,
    };

    let mut response = match response {
        Ok(response) => response,
        Err(error) => {
            let _ = headers_tx.send(Err(map_error(error)));
            return;
        }
    };

    let meta = HttpResponseMeta {
        status: response.status().as_u16(),
        status_text: response
            .status()
            .canonical_reason()
            .unwrap_or("")
            .to_string(),
        headers: collect_headers(response.headers()),
        url: response.url().to_string(),
    };
    if headers_tx.send(Ok(meta)).is_err() {
        return;
    }

    let mut total: u64 = 0;
    loop {
        match response.chunk().await {
            Ok(Some(bytes)) => {
                total += bytes.len() as u64;
                if total > prepared.max_bytes {
                    let _ = on_event.send(HttpFrame::Error {
                        code: "EUNAVAILABLE".to_string(),
                        message: "response body exceeds maxBytes".to_string(),
                    });
                    return;
                }
                let payload = HttpFrame::Chunk {
                    data: base64::engine::general_purpose::STANDARD.encode(&bytes),
                };
                if on_event.send(payload).is_err() {
                    return;
                }
            }
            Ok(None) => {
                let _ = on_event.send(HttpFrame::End);
                return;
            }
            Err(error) => {
                let _ = on_event.send(HttpFrame::Error {
                    code: error_code(&error).to_string(),
                    message: error.to_string(),
                });
                return;
            }
        }
    }
}

pub(crate) async fn run(
    app: AppHandle,
    id: String,
    prepared: Prepared,
    on_event: Channel<HttpFrame>,
    headers_tx: oneshot::Sender<Result<HttpResponseMeta, AppError>>,
    gate: oneshot::Receiver<()>,
) {
    let _ = gate.await;
    execute(prepared, on_event, headers_tx).await;
    let state = app.state::<AppState>();
    state.http.lock().unwrap().remove(&id);
}
