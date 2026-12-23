use serde::Serialize;
use serde_json::Value;
use tauri::{AppHandle, Manager, State};

use crate::error::AppError;
use crate::state::AppState;
use crate::system::open_with_default;

#[derive(Serialize)]
pub struct PathsPayload {
    pub root: String,
    pub data: String,
    pub plugins: String,
    pub logs: String,
    pub temp: String,
    pub agent: String,
    pub workspace: String,
    #[serde(rename = "piAgent")]
    pub pi_agent: String,
    pub extension: String,
    #[serde(rename = "builtinPlugins")]
    pub builtin_plugins: String,
    pub version: String,
    pub identifier: String,
}

fn pi_agent_dir() -> Option<std::path::PathBuf> {
    if let Ok(dir) = std::env::var("PI_CODING_AGENT_DIR") {
        if !dir.is_empty() {
            return Some(std::path::PathBuf::from(dir));
        }
    }

    std::env::var("USERPROFILE")
        .or_else(|_| std::env::var("HOME"))
        .ok()
        .map(|home| std::path::PathBuf::from(home).join(".pi").join("agent"))
}

fn merge_json(target: &mut Value, patch: &Value) {
    match (target, patch) {
        (Value::Object(target), Value::Object(patch)) => {
            for (key, value) in patch {
                match target.get_mut(key) {
                    Some(existing) => merge_json(existing, value),
                    None => {
                        target.insert(key.clone(), value.clone());
                    }
                }
            }
        }
        (target, patch) => *target = patch.clone(),
    }
}

#[tauri::command]
pub fn host_paths(app: AppHandle, state: State<'_, AppState>) -> PathsPayload {
    PathsPayload {
        root: state.root.to_string_lossy().to_string(),
        data: state.data.to_string_lossy().to_string(),
        plugins: state.plugins.to_string_lossy().to_string(),
        logs: state.logs.to_string_lossy().to_string(),
        temp: state.temp.to_string_lossy().to_string(),
        agent: state.agent.to_string_lossy().to_string(),
        workspace: state.agent.join("workspace").to_string_lossy().to_string(),
        pi_agent: pi_agent_dir()
            .map(|path| path.to_string_lossy().to_string())
            .unwrap_or_default(),
        extension: crate::commands::agent::extension_path(&app),
        builtin_plugins: builtin_plugins_dir(&app)
            .map(|path| path.to_string_lossy().to_string())
            .unwrap_or_default(),
        version: app.package_info().version.to_string(),
        identifier: app.config().identifier.clone(),
    }
}

fn builtin_plugins_dir(app: &AppHandle) -> Option<std::path::PathBuf> {
    if let Ok(resources) = app.path().resource_dir() {
        let dir = resources.join("plugins");
        if dir.is_dir() {
            return Some(dir);
        }
    }
    let dev = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("resources")
        .join("plugins");
    if dev.is_dir() {
        return Some(dev);
    }
    None
}

#[tauri::command]
pub fn host_settings(state: State<'_, AppState>) -> Value {
    state.settings.lock().unwrap().clone()
}

#[tauri::command]
pub fn host_patch_settings(state: State<'_, AppState>, patch: Value) -> Result<Value, AppError> {
    let mut guard = state.settings.lock().unwrap();
    let mut next = guard.clone();
    merge_json(&mut next, &patch);

    *guard = next.clone();
    drop(guard);

    state.save_settings(&next)?;
    Ok(next)
}

#[tauri::command]
pub fn host_set_hotkey(accelerator: String) -> Result<(), AppError> {
    crate::hotkey::set_hotkey(&accelerator).map_err(AppError::Invalid)
}

#[tauri::command]
pub fn host_open_path(path: String) -> Result<(), AppError> {
    if !std::path::Path::new(&path).is_absolute() {
        return Err(AppError::Invalid(format!("路径必须是绝对路径: {path}")));
    }

    open_with_default(&path)
}

#[tauri::command]
pub async fn host_quit(app: AppHandle) {
    let state = app.state::<AppState>();
    crate::managed_process::control::stop_all(&state, "host-quit").await;
    app.exit(0);
}

#[tauri::command]
pub async fn host_restart(app: AppHandle) {
    let state = app.state::<AppState>();
    crate::managed_process::control::stop_all(&state, "host-quit").await;
    app.restart();
}
