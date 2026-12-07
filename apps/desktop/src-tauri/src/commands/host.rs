use serde::Serialize;
use serde_json::Value;
use tauri::{AppHandle, State};

use crate::error::AppError;
use crate::state::AppState;

#[derive(Serialize)]
pub struct PathsPayload {
    pub data: String,
    pub plugins: String,
    pub logs: String,
    pub temp: String,
}

#[tauri::command]
pub fn host_paths(state: State<'_, AppState>) -> PathsPayload {
    PathsPayload {
        data: state.data.to_string_lossy().to_string(),
        plugins: state.plugins.to_string_lossy().to_string(),
        logs: state.logs.to_string_lossy().to_string(),
        temp: state.temp.to_string_lossy().to_string(),
    }
}

#[tauri::command]
pub fn host_settings(state: State<'_, AppState>) -> Value {
    state.settings.lock().unwrap().clone()
}

#[tauri::command]
pub fn host_patch_settings(state: State<'_, AppState>, patch: Value) -> Result<Value, AppError> {
    let mut guard = state.settings.lock().unwrap();
    let mut next = guard.clone();

    if let (Some(target), Some(incoming)) = (next.as_object_mut(), patch.as_object()) {
        for (key, value) in incoming {
            target.insert(key.clone(), value.clone());
        }
    }

    *guard = next.clone();
    drop(guard);

    state.save_settings(&next)?;
    Ok(next)
}

#[tauri::command]
pub fn host_open_path(path: String) -> Result<(), AppError> {
    std::process::Command::new("explorer")
        .arg(&path)
        .spawn()
        .map(|_| ())
        .map_err(AppError::from_io)
}

#[tauri::command]
pub fn host_quit(app: AppHandle) {
    app.exit(0);
}
