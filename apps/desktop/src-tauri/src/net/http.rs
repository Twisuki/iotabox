use std::collections::HashMap;
use std::time::Duration;

use base64::Engine;
use reqwest::header::{HeaderMap, HeaderName, HeaderValue, USER_AGENT};
use reqwest::redirect::Policy;
use reqwest::{Client, Method};
use serde::{Deserialize, Serialize};
use tauri::async_runtime::JoinHandle;
use tauri::ipc::Channel;
use tauri::AppHandle;
use tokio::sync::oneshot;

use crate::error::AppError;
use crate::state::AppState;

const DEFAULT_TIMEOUT_MS: u64 = 30_000;
const DEFAULT_MAX_BYTES: u64 = 32 * 1024 * 1024;
const HARD_MAX_BYTES: u64 = 64 * 1024 * 1024;
const MAX_REQUEST_BODY: usize = 64 * 1024 * 1024;

#[derive(Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct HttpRequestInit {
    pub method: Option<String>,
    pub headers: Option<HashMap<String, String>>,
    pub body: Option<String>,
    pub timeout_ms: Option<u64>,
    pub max_bytes: Option<u64>,
    pub redirect: Option<String>,
    pub reject_unauthorized: Option<bool>,
}

#[derive(Clone, Serialize)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum HttpFrame {
    Chunk { data: String },
    End,
    Error { code: String, message: String },
}

#[derive(Serialize)]
pub struct HttpResponseMeta {
    pub status: u16,
    pub status_text: String,
    pub headers: HashMap<String, String>,
    pub url: String,
}

pub struct HttpEntry {
    pub owner: String,
    pub task: JoinHandle<()>,
    pub channel: Channel<HttpFrame>,
}

pub(crate) struct Prepared {
    pub method: Method,
    pub url: String,
    pub headers: HeaderMap,
    pub body: Option<Vec<u8>>,
    pub timeout: Option<Duration>,
    pub max_bytes: u64,
    pub redirect: String,
    pub reject_unauthorized: bool,
}

fn prepare(url: &str, init: HttpRequestInit) -> Result<Prepared, AppError> {
    let parsed = reqwest::Url::parse(url).map_err(|error| AppError::Invalid(error.to_string()))?;
    if !matches!(parsed.scheme(), "http" | "https") {
        return Err(AppError::Invalid(format!(
            "unsupported scheme: {}",
            parsed.scheme()
        )));
    }

    let method_text = init.method.unwrap_or_else(|| "GET".to_string());
    let method = Method::from_bytes(method_text.as_bytes())
        .map_err(|_| AppError::Invalid(format!("invalid method: {method_text}")))?;

    let mut headers = HeaderMap::new();
    for (name, value) in init.headers.unwrap_or_default() {
        let header_name = HeaderName::from_bytes(name.as_bytes())
            .map_err(|_| AppError::Invalid(format!("invalid header name: {name}")))?;
        let header_value = HeaderValue::from_str(&value)
            .map_err(|_| AppError::Invalid(format!("invalid header value for {name}")))?;
        headers.append(header_name, header_value);
    }
    if !headers.contains_key(USER_AGENT) {
        let agent = format!("iotabox/{}", env!("CARGO_PKG_VERSION"));
        if let Ok(value) = HeaderValue::from_str(&agent) {
            headers.insert(USER_AGENT, value);
        }
    }

    let body = match init.body {
        Some(encoded) => {
            let bytes = base64::engine::general_purpose::STANDARD
                .decode(encoded)
                .map_err(|_| AppError::Invalid("invalid request body".to_string()))?;
            if bytes.len() > MAX_REQUEST_BODY {
                return Err(AppError::Invalid("request body exceeds limit".to_string()));
            }
            Some(bytes)
        }
        None => None,
    };

    let timeout_ms = init.timeout_ms.unwrap_or(DEFAULT_TIMEOUT_MS);
    let timeout = if timeout_ms == 0 {
        None
    } else {
        Some(Duration::from_millis(timeout_ms))
    };

    let max_bytes = init.max_bytes.unwrap_or(DEFAULT_MAX_BYTES);
    if max_bytes == 0 || max_bytes > HARD_MAX_BYTES {
        return Err(AppError::Invalid("maxBytes out of range".to_string()));
    }

    let redirect = init.redirect.unwrap_or_else(|| "follow".to_string());
    if !matches!(redirect.as_str(), "follow" | "manual" | "error") {
        return Err(AppError::Invalid(format!(
            "invalid redirect policy: {redirect}"
        )));
    }

    Ok(Prepared {
        method,
        url: url.to_string(),
        headers,
        body,
        timeout,
        max_bytes,
        redirect,
        reject_unauthorized: init.reject_unauthorized.unwrap_or(true),
    })
}

pub(crate) fn build_client(prepared: &Prepared) -> Result<Client, AppError> {
    let policy = match prepared.redirect.as_str() {
        "manual" => Policy::none(),
        "error" => Policy::custom(|attempt| attempt.error("redirect not allowed")),
        _ => Policy::limited(5),
    };
    Client::builder()
        .danger_accept_invalid_certs(!prepared.reject_unauthorized)
        .redirect(policy)
        .build()
        .map_err(|error| AppError::Unavailable(error.to_string()))
}

pub(crate) fn collect_headers(headers: &HeaderMap) -> HashMap<String, String> {
    let mut result: HashMap<String, String> = HashMap::new();
    for (name, value) in headers {
        let text = value.to_str().unwrap_or("").to_string();
        result
            .entry(name.as_str().to_string())
            .and_modify(|existing| {
                existing.push_str(", ");
                existing.push_str(&text);
            })
            .or_insert(text);
    }
    result
}

pub async fn request(
    app: &AppHandle,
    state: &AppState,
    id: String,
    owner: String,
    url: String,
    init: HttpRequestInit,
    on_event: Channel<HttpFrame>,
) -> Result<HttpResponseMeta, AppError> {
    if id.is_empty() || id.len() > 128 {
        return Err(AppError::Invalid("invalid request id".to_string()));
    }
    let prepared = prepare(&url, init)?;
    {
        let guard = state.http.lock().unwrap();
        if guard.contains_key(&id) {
            return Err(AppError::Invalid(format!("duplicate request id: {id}")));
        }
    }

    let (headers_tx, headers_rx) = oneshot::channel();
    let (gate_tx, gate_rx) = oneshot::channel();
    let task = tauri::async_runtime::spawn(crate::net::http_task::run(
        app.clone(),
        id.clone(),
        prepared,
        on_event.clone(),
        headers_tx,
        gate_rx,
    ));
    state.http.lock().unwrap().insert(
        id,
        HttpEntry {
            owner,
            task,
            channel: on_event,
        },
    );
    let _ = gate_tx.send(());

    match headers_rx.await {
        Ok(result) => result,
        Err(_) => Err(AppError::Aborted),
    }
}

fn abort_entry(entry: HttpEntry) {
    entry.task.abort();
    let _ = entry.channel.send(HttpFrame::Error {
        code: "EABORTED".to_string(),
        message: "request cancelled".to_string(),
    });
}

pub fn cancel(state: &AppState, id: &str) {
    let entry = {
        let mut guard = state.http.lock().unwrap();
        guard.remove(id)
    };
    if let Some(entry) = entry {
        abort_entry(entry);
    }
}

pub fn cancel_owner(state: &AppState, owner: &str) {
    let entries: Vec<HttpEntry> = {
        let mut guard = state.http.lock().unwrap();
        let ids: Vec<String> = guard
            .iter()
            .filter(|(_, entry)| entry.owner == owner)
            .map(|(id, _)| id.clone())
            .collect();
        ids.into_iter().filter_map(|id| guard.remove(&id)).collect()
    };
    for entry in entries {
        abort_entry(entry);
    }
}
