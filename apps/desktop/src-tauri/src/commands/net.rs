use tauri::ipc::Channel;
use tauri::{AppHandle, State};

use crate::error::AppError;
use crate::net::http::{self, HttpFrame, HttpRequestInit, HttpResponseMeta};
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
