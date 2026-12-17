use std::path::{Component, Path, PathBuf};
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

fn normalize(path: &Path) -> PathBuf {
    let mut out = PathBuf::new();
    for component in path.components() {
        match component {
            Component::Prefix(prefix) => out.push(prefix.as_os_str()),
            Component::RootDir => out.push(Component::RootDir.as_os_str()),
            Component::CurDir => {}
            Component::ParentDir => {
                out.pop();
            }
            Component::Normal(part) => out.push(part),
        }
    }
    out
}

fn resolve(path: &str, root: Option<&str>) -> Result<PathBuf, AppError> {
    let Some(root) = root.filter(|value| !value.is_empty()) else {
        return Ok(PathBuf::from(path));
    };

    let root_norm = normalize(Path::new(root));
    let target = normalize(Path::new(path));
    if !target.starts_with(&root_norm) {
        return Err(AppError::Denied(format!("path escapes root: {path}")));
    }

    let canonical_root = std::fs::canonicalize(&root_norm).unwrap_or_else(|_| root_norm.clone());
    let mut probe: &Path = &target;
    loop {
        if let Ok(canonical) = std::fs::canonicalize(probe) {
            if !canonical.starts_with(&canonical_root) {
                return Err(AppError::Denied(format!("path escapes root: {path}")));
            }
            break;
        }
        match probe.parent() {
            Some(parent) => probe = parent,
            None => break,
        }
    }

    Ok(target)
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
pub async fn fs_read_text(path: String, root: Option<String>) -> Result<String, AppError> {
    let path = resolve(&path, root.as_deref())?;
    std::fs::read_to_string(&path).map_err(AppError::from_io)
}

#[tauri::command]
pub async fn fs_write_text(
    path: String,
    data: String,
    root: Option<String>,
) -> Result<(), AppError> {
    let path = resolve(&path, root.as_deref())?;
    std::fs::write(&path, data).map_err(AppError::from_io)
}

#[tauri::command]
pub async fn fs_read_bytes(path: String, root: Option<String>) -> Result<Vec<u8>, AppError> {
    let path = resolve(&path, root.as_deref())?;
    std::fs::read(&path).map_err(AppError::from_io)
}

#[tauri::command]
pub async fn fs_write_bytes(
    path: String,
    data: Vec<u8>,
    root: Option<String>,
) -> Result<(), AppError> {
    let path = resolve(&path, root.as_deref())?;
    std::fs::write(&path, data).map_err(AppError::from_io)
}

#[tauri::command]
pub async fn fs_list(path: String, root: Option<String>) -> Result<Vec<FileEntry>, AppError> {
    let path = resolve(&path, root.as_deref())?;
    let mut items = Vec::new();
    let entries = std::fs::read_dir(&path).map_err(AppError::from_io)?;

    for entry in entries {
        let entry = entry.map_err(AppError::from_io)?;
        items.push(entry_of(&entry.path())?);
    }

    Ok(items)
}

#[tauri::command]
pub async fn fs_stat(path: String, root: Option<String>) -> Result<FileEntry, AppError> {
    let path = resolve(&path, root.as_deref())?;
    entry_of(&path)
}

#[tauri::command]
pub async fn fs_mkdir(
    path: String,
    opts: Option<MkdirOptions>,
    root: Option<String>,
) -> Result<(), AppError> {
    let path = resolve(&path, root.as_deref())?;
    let recursive = opts.and_then(|item| item.recursive).unwrap_or(true);
    let result = if recursive {
        std::fs::create_dir_all(&path)
    } else {
        std::fs::create_dir(&path)
    };
    result.map_err(AppError::from_io)
}

#[tauri::command]
pub async fn fs_remove(
    path: String,
    opts: Option<MkdirOptions>,
    root: Option<String>,
) -> Result<(), AppError> {
    let path = resolve(&path, root.as_deref())?;
    let recursive = opts.and_then(|item| item.recursive).unwrap_or(false);
    let result = if recursive {
        std::fs::remove_dir_all(&path)
    } else {
        std::fs::remove_file(&path)
    };
    result.map_err(AppError::from_io)
}

#[tauri::command]
pub async fn fs_rename(path: String, next: String, root: Option<String>) -> Result<(), AppError> {
    let path = resolve(&path, root.as_deref())?;
    let next = resolve(&next, root.as_deref())?;
    std::fs::rename(&path, &next).map_err(AppError::from_io)
}

#[tauri::command]
pub async fn fs_copy(path: String, next: String, root: Option<String>) -> Result<(), AppError> {
    let path = resolve(&path, root.as_deref())?;
    let next = resolve(&next, root.as_deref())?;
    std::fs::copy(&path, &next)
        .map(|_| ())
        .map_err(AppError::from_io)
}
