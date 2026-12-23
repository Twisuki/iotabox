use std::fs::{create_dir_all, File};
use std::path::PathBuf;

const COMMANDS: &[&str] = &[
    "bridge_port",
    "bridge_reply",
    "agent_alive",
    "agent_spawn",
    "agent_send",
    "agent_kill",
    "clipboard_read_text",
    "clipboard_write_text",
    "dialog_pick_file",
    "dialog_pick_folder",
    "fs_read_text",
    "fs_write_text",
    "fs_read_bytes",
    "fs_write_bytes",
    "fs_list",
    "fs_stat",
    "fs_mkdir",
    "fs_remove",
    "fs_rename",
    "fs_copy",
    "store_read",
    "store_write",
    "store_remove",
    "plugin_build",
    "process_exec",
    "process_exec_cancel",
    "process_spawn",
    "process_write",
    "process_close_stdin",
    "process_kill",
    "process_alive",
    "process_stop_owner",
    "process_which",
    "process_open",
    "log_write",
    "window_geometry",
    "window_set_size",
    "window_minimize",
    "window_toggle_maximize",
    "window_toggle_fullscreen",
    "window_close",
    "window_apply_chrome",
    "host_paths",
    "host_settings",
    "host_patch_settings",
    "host_open_path",
    "host_set_hotkey",
    "host_quit",
    "host_restart",
    "http_request",
    "http_cancel",
    "http_cancel_owner",
    "ws_connect",
    "ws_send",
    "ws_close",
    "ws_close_owner",
];

fn main() {
    ensure_dev_resources();
    let attributes = tauri_build::Attributes::new()
        .app_manifest(tauri_build::AppManifest::new().commands(COMMANDS));
    tauri_build::try_build(attributes).expect("failed to run tauri-build");
}

/// 干净检出的开发构建缺少生成产物时补占位文件, 避免资源校验失败.
/// 真实产物由 `pnpm dev` / `pnpm build` 的 pre 脚本生成, 发布构建不补占位.
fn ensure_dev_resources() {
    if std::env::var("PROFILE").as_deref() != Ok("debug") {
        return;
    }

    let manifest = PathBuf::from(std::env::var("CARGO_MANIFEST_DIR").expect("CARGO_MANIFEST_DIR"));
    let frontend = manifest.join("../dist");
    if !frontend.is_dir() {
        let _ = create_dir_all(&frontend);
    }

    let candidates = [
        manifest.join("resources").join("esbuild.exe"),
        manifest.join("../../../packages/pi-extension/dist/index.mjs"),
        manifest.join("resources/plugins/debug/index.js"),
        manifest.join("resources/plugins/debug/index.css"),
        manifest.join("resources/plugins/debug/manifest.json"),
        manifest.join("resources/plugins/launcher/index.js"),
        manifest.join("resources/plugins/launcher/manifest.json"),
        manifest.join("resources/plugins/library/index.js"),
        manifest.join("resources/plugins/library/index.css"),
        manifest.join("resources/plugins/library/manifest.json"),
        manifest.join("resources/plugins/todo/index.js"),
        manifest.join("resources/plugins/todo/index.css"),
        manifest.join("resources/plugins/todo/manifest.json"),
    ];

    for path in candidates {
        if path.is_file() {
            continue;
        }
        if let Some(parent) = path.parent() {
            let _ = create_dir_all(parent);
        }
        let _ = File::create(&path);
    }
}
