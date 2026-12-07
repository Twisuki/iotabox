use std::path::Path;
use std::time::UNIX_EPOCH;

use serde::Serialize;

use crate::error::AppError;

#[derive(Serialize)]
pub struct FileEntry {
    pub name: String,
    pub kind: &'static str,
    pub size: u64,
    pub mtime: u64,
}

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MkdirOptions {
    pub recursive: Option<bool>,
}

fn entry_of(path: &Path) -> Result<FileEntry, AppError> {
    let meta = std::fs::metadata(path).map_err(AppError::from_io)?;
    let mtime = meta
        .modified()
        .ok()
        .and_then(|time| time.duration_since(UNIX_EPOCH).ok())
        .map(|duration| duration.as_millis() as u64)
        .unwrap_or(0);

    Ok(FileEntry {
        name: path
            .file_name()
            .map(|name| name.to_string_lossy().to_string())
            .unwrap_or_default(),
        kind: if meta.is_dir() { "dir" } else { "file" },
        size: meta.len(),
        mtime,
    })
}

#[tauri::command]
pub async fn fs_read_text(path: String) -> Result<String, AppError> {
    std::fs::read_to_string(&path).map_err(AppError::from_io)
}

#[tauri::command]
pub async fn fs_write_text(path: String, data: String) -> Result<(), AppError> {
    std::fs::write(&path, data).map_err(AppError::from_io)
}

#[tauri::command]
pub async fn fs_read_bytes(path: String) -> Result<Vec<u8>, AppError> {
    std::fs::read(&path).map_err(AppError::from_io)
}

#[tauri::command]
pub async fn fs_write_bytes(path: String, data: Vec<u8>) -> Result<(), AppError> {
    std::fs::write(&path, data).map_err(AppError::from_io)
}

#[tauri::command]
pub async fn fs_list(path: String) -> Result<Vec<FileEntry>, AppError> {
    let mut items = Vec::new();
    let entries = std::fs::read_dir(&path).map_err(AppError::from_io)?;

    for entry in entries {
        let entry = entry.map_err(AppError::from_io)?;
        items.push(entry_of(&entry.path())?);
    }

    Ok(items)
}

#[tauri::command]
pub async fn fs_stat(path: String) -> Result<FileEntry, AppError> {
    entry_of(Path::new(&path))
}

#[tauri::command]
pub async fn fs_mkdir(path: String, opts: Option<MkdirOptions>) -> Result<(), AppError> {
    let recursive = opts.and_then(|item| item.recursive).unwrap_or(true);
    let result = if recursive {
        std::fs::create_dir_all(&path)
    } else {
        std::fs::create_dir(&path)
    };
    result.map_err(AppError::from_io)
}

#[tauri::command]
pub async fn fs_remove(path: String, opts: Option<MkdirOptions>) -> Result<(), AppError> {
    let recursive = opts.and_then(|item| item.recursive).unwrap_or(false);
    let result = if recursive {
        std::fs::remove_dir_all(&path)
    } else {
        std::fs::remove_file(&path)
    };
    result.map_err(AppError::from_io)
}

#[tauri::command]
pub async fn fs_rename(path: String, next: String) -> Result<(), AppError> {
    std::fs::rename(&path, &next).map_err(AppError::from_io)
}

#[tauri::command]
pub async fn fs_copy(path: String, next: String) -> Result<(), AppError> {
    std::fs::copy(&path, &next)
        .map(|_| ())
        .map_err(AppError::from_io)
}
