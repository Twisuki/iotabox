mod commands;
mod error;
mod state;
mod system;

use tauri::Manager;

use crate::state::AppState;

#[cfg(target_os = "windows")]
pub(crate) fn clear_window_border(window: &tauri::WebviewWindow) {
    use windows::Win32::Graphics::Dwm::{
        DwmSetWindowAttribute, DWMWA_BORDER_COLOR, DWMWA_COLOR_NONE,
    };

    let Ok(hwnd) = window.hwnd() else {
        return;
    };

    let color: u32 = DWMWA_COLOR_NONE;
    unsafe {
        let _ = DwmSetWindowAttribute(
            hwnd,
            DWMWA_BORDER_COLOR,
            &color as *const u32 as *const core::ffi::c_void,
            std::mem::size_of::<u32>() as u32,
        );
    }
}

pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            let root = app
                .path()
                .app_data_dir()
                .map_err(|err| Box::new(err) as Box<dyn std::error::Error>)?;
            let state =
                AppState::new(root).map_err(|err| Box::new(err) as Box<dyn std::error::Error>)?;
            app.manage(state);

            #[cfg(target_os = "windows")]
            if let Some(window) = app.get_webview_window("main") {
                clear_window_border(&window);
            }

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::dialog::dialog_pick_folder,
            commands::fs::fs_read_text,
            commands::fs::fs_write_text,
            commands::fs::fs_read_bytes,
            commands::fs::fs_write_bytes,
            commands::fs::fs_list,
            commands::fs::fs_stat,
            commands::fs::fs_mkdir,
            commands::fs::fs_remove,
            commands::fs::fs_rename,
            commands::fs::fs_copy,
            commands::store::store_read,
            commands::store::store_write,
            commands::store::store_remove,
            commands::process::process_exec,
            commands::process::process_spawn,
            commands::process::process_exit_code,
            commands::process::process_kill,
            commands::process::process_which,
            commands::process::process_open,
            commands::log::log_write,
            commands::window::window_geometry,
            commands::window::window_set_size,
            commands::window::window_minimize,
            commands::window::window_toggle_maximize,
            commands::window::window_close,
            commands::window::window_apply_chrome,
            commands::host::host_paths,
            commands::host::host_settings,
            commands::host::host_patch_settings,
            commands::host::host_open_path,
            commands::host::host_quit,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
