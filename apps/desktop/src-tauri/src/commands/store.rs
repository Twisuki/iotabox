use std::path::PathBuf;

use serde_json::Value;
use tauri::State;

use crate::error::AppError;
use crate::state::AppState;

fn file_of(state: &AppState, file: &str) -> Result<PathBuf, AppError> {
    let separator = std::path::MAIN_SEPARATOR;
    let invalid =
        file.is_empty() || file.contains(separator) || file.contains('/') || file.contains("..");

    if invalid {
        return Err(AppError::Invalid(format!("invalid store file {file}")));
    }

    Ok(state.data.join(format!("{file}.json")))
}

#[tauri::command]
pub async fn store_read(state: State<'_, AppState>, file: String) -> Result<Value, AppError> {
    let path = file_of(&state, &file)?;
    match std::fs::read_to_string(&path) {
        Ok(text) => serde_json::from_str(&text).map_err(|err| AppError::Invalid(err.to_string())),
        Err(err) if err.kind() == std::io::ErrorKind::NotFound => {
            Ok(Value::Object(Default::default()))
        }
        Err(err) => Err(AppError::from_io(err)),
    }
}

#[tauri::command]
pub async fn store_write(
    state: State<'_, AppState>,
    file: String,
    value: Value,
) -> Result<(), AppError> {
    let path = file_of(&state, &file)?;
    let text =
        serde_json::to_string_pretty(&value).map_err(|err| AppError::Invalid(err.to_string()))?;
    let temp = path.with_extension("json.tmp");
    std::fs::write(&temp, text).map_err(AppError::from_io)?;
    std::fs::rename(&temp, &path).map_err(AppError::from_io)
}

#[tauri::command]
pub async fn store_remove(state: State<'_, AppState>, file: String) -> Result<(), AppError> {
    let path = file_of(&state, &file)?;
    match std::fs::remove_file(path) {
        Ok(()) => Ok(()),
        Err(err) if err.kind() == std::io::ErrorKind::NotFound => Ok(()),
        Err(err) => Err(AppError::from_io(err)),
    }
}
