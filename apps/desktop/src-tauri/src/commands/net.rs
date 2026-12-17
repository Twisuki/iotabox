use tauri::ipc::Channel;
use tauri::{AppHandle, State};

use crate::error::AppError;
use crate::net::http::{self, HttpFrame, HttpRequestInit, HttpResponseMeta};
use crate::net::ws::{self, WsConnectOptionsInput, WsConnectResult, WsEvent};
use crate::state::AppState;

#[tauri::command]
pub async fn http_request(
    app: AppHandle,
    state: State<'_, AppState>,
    id: String,
    owner: String,
    url: String,
    init: Option<HttpRequestInit>,
    on_event: Channel<HttpFrame>,
) -> Result<HttpResponseMeta, AppError> {
    http::request(
        &app,
        &state,
        id,
        owner,
        url,
        init.unwrap_or_default(),
        on_event,
    )
    .await
}

#[tauri::command]
pub fn http_cancel(state: State<'_, AppState>, id: String) -> Result<(), AppError> {
    http::cancel(&state, &id);
    Ok(())
}

#[tauri::command]
pub fn http_cancel_owner(state: State<'_, AppState>, owner: String) -> Result<(), AppError> {
    http::cancel_owner(&state, &owner);
    Ok(())
}

#[tauri::command]
pub async fn ws_connect(
    app: AppHandle,
    state: State<'_, AppState>,
    id: String,
    owner: String,
    url: String,
    opts: Option<WsConnectOptionsInput>,
    on_event: Channel<WsEvent>,
) -> Result<WsConnectResult, AppError> {
    ws::connect(
        &app,
        &state,
        id,
        owner,
        url,
        opts.unwrap_or_default(),
        on_event,
    )
    .await
}

#[tauri::command]
pub async fn ws_send(
    state: State<'_, AppState>,
    id: String,
    kind: String,
    data: String,
) -> Result<(), AppError> {
    ws::send(&state, &id, &kind, data).await
}

#[tauri::command]
pub async fn ws_close(
    state: State<'_, AppState>,
    id: String,
    code: Option<u16>,
    reason: Option<String>,
) -> Result<(), AppError> {
    ws::close(&state, &id, code, reason).await
}

#[tauri::command]
pub fn ws_close_owner(state: State<'_, AppState>, owner: String) -> Result<(), AppError> {
    ws::close_owner(&state, &owner);
    Ok(())
}
