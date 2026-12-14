use std::path::{Path, PathBuf};

use crate::error::AppError;

#[cfg(target_os = "windows")]
fn executable_extensions() -> Vec<String> {
    match std::env::var("PATHEXT") {
        Ok(value) => value
            .split(';')
            .filter(|item| !item.is_empty())
            .map(|item| item.to_ascii_lowercase())
            .collect(),
        Err(_) => [".exe", ".cmd", ".bat", ".com"]
            .iter()
            .map(|item| item.to_string())
            .collect(),
    }
}

#[cfg(not(target_os = "windows"))]
fn executable_extensions() -> Vec<String> {
    Vec::new()
}

#[cfg(target_os = "windows")]
fn is_executable(path: &Path) -> bool {
    path.is_file()
}

#[cfg(not(target_os = "windows"))]
fn is_executable(path: &Path) -> bool {
    use std::os::unix::fs::PermissionsExt;

    path.metadata()
        .map(|meta| meta.is_file() && (meta.permissions().mode() & 0o111) != 0)
        .unwrap_or(false)
}

/// Resolves a program name against PATH, honoring PATHEXT on Windows.
pub fn resolve_program(command: &str) -> Option<PathBuf> {
    let path = Path::new(command);
    let has_separator = command.contains(std::path::MAIN_SEPARATOR) || command.contains('/');

    if path.is_absolute() || has_separator {
        return is_executable(path).then(|| path.to_path_buf());
    }

    let paths = std::env::var_os("PATH")?;
    let extensions = executable_extensions();

    for dir in std::env::split_paths(&paths) {
        for extension in &extensions {
            let candidate = dir.join(format!("{command}{extension}"));
            if is_executable(&candidate) {
                return Some(candidate);
            }
        }

        let direct = dir.join(command);
        if is_executable(&direct) {
            return Some(direct);
        }
    }

    None
}

/// Windows 的 CREATE_NO_WINDOW, 子进程不分配控制台
#[cfg(target_os = "windows")]
const CREATE_NO_WINDOW: u32 = 0x0800_0000;

/// 让子进程不弹控制台窗口: 发布版是 GUI 子系统, 没有可继承的控制台
#[cfg(target_os = "windows")]
pub fn no_console(cmd: &mut tokio::process::Command) {
    cmd.creation_flags(CREATE_NO_WINDOW);
}

/// 让子进程不弹控制台窗口: 发布版是 GUI 子系统, 没有可继承的控制台
#[cfg(not(target_os = "windows"))]
pub fn no_console(_cmd: &mut tokio::process::Command) {}

/// 同 [`no_console`], 供同步命令使用
#[cfg(target_os = "windows")]
fn no_console_std(command: &mut std::process::Command) {
    use std::os::windows::process::CommandExt;

    command.creation_flags(CREATE_NO_WINDOW);
}

#[cfg(target_os = "windows")]
fn opener_command(target: &str) -> std::process::Command {
    let mut command = std::process::Command::new("cmd");
    command.args(["/C", "start", "", target]);
    no_console_std(&mut command);
    command
}

#[cfg(target_os = "macos")]
fn opener_command(target: &str) -> std::process::Command {
    let mut command = std::process::Command::new("open");
    command.arg(target);
    command
}

#[cfg(all(unix, not(target_os = "macos")))]
fn opener_command(target: &str) -> std::process::Command {
    let mut command = std::process::Command::new("xdg-open");
    command.arg(target);
    command
}

/// Opens a file, directory or URL with the platform default handler.
pub fn open_with_default(target: &str) -> Result<(), AppError> {
    opener_command(target)
        .spawn()
        .map(|_| ())
        .map_err(AppError::from_io)
}
