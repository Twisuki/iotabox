mod commands;
mod error;
mod state;

use tauri::Manager;

use crate::state::AppState;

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
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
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
            commands::host::host_paths,
            commands::host::host_settings,
            commands::host::host_patch_settings,
            commands::host::host_open_path,
            commands::host::host_quit,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
