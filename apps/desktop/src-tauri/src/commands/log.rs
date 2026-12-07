use std::io::Write;
use std::path::Path;
use std::time::{SystemTime, UNIX_EPOCH};

use serde_json::Value;
use tauri::State;

use crate::error::AppError;
use crate::state::AppState;

const MAX_LOG_BYTES: u64 = 5 * 1024 * 1024;

fn now_ms() -> u128 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|duration| duration.as_millis())
        .unwrap_or(0)
}

fn sanitize(scope: &str) -> String {
    scope
        .chars()
        .map(|ch| {
            if ch.is_ascii_alphanumeric() || ch == '-' || ch == '_' {
                ch
            } else {
                '_'
            }
        })
        .collect()
}

fn rotate_if_needed(path: &Path) {
    let size = std::fs::metadata(path).map(|meta| meta.len()).unwrap_or(0);
    if size < MAX_LOG_BYTES {
        return;
    }

    let backup = path.with_extension("log.1");
    let _ = std::fs::remove_file(&backup);
    let _ = std::fs::rename(path, backup);
}

#[tauri::command]
pub async fn log_write(
    state: State<'_, AppState>,
    level: String,
    scope: String,
    message: String,
    meta: Option<Value>,
) -> Result<(), AppError> {
    let name = if scope == "host" {
        "host.log".to_string()
    } else {
        format!("plugin-{}.log", sanitize(&scope))
    };

    let path = state.logs.join(name);
    rotate_if_needed(&path);

    let suffix = meta.map(|value| format!(" {value}")).unwrap_or_default();
    let line = format!(
        "[{}] [{}] [{}] {}{}\n",
        now_ms(),
        level,
        scope,
        message,
        suffix
    );

    let mut file = std::fs::OpenOptions::new()
        .create(true)
        .append(true)
        .open(&path)
        .map_err(AppError::from_io)?;

    file.write_all(line.as_bytes()).map_err(AppError::from_io)
}
