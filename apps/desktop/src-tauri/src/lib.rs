mod bridge;
mod commands;
mod error;
mod hotkey;
mod managed_process;
mod net;
mod state;
mod system;

use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{Manager, WebviewUrl, WebviewWindowBuilder};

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

fn fallback_icon() -> tauri::image::Image<'static> {
    let size = 16u32;
    let mut rgba = Vec::with_capacity((size * size * 4) as usize);

    for y in 0..size {
        for x in 0..size {
            let inside = x >= 2 && x < size - 2 && y >= 2 && y < size - 2;
            let pixel: [u8; 4] = if inside {
                [76, 141, 255, 255]
            } else {
                [0, 0, 0, 0]
            };
            rgba.extend_from_slice(&pixel);
        }
    }

    tauri::image::Image::new_owned(rgba, size, size)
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

            WebviewWindowBuilder::new(app, "main", WebviewUrl::App("index.html".into()))
                .title("iotabox")
                .inner_size(1280.0, 800.0)
                .min_inner_size(900.0, 560.0)
                .decorations(false)
                .browser_accelerator_keys(false)
                .build()?;

            #[cfg(target_os = "windows")]
            if let Some(window) = app.get_webview_window("main") {
                clear_window_border(&window);
            }

            tauri::async_runtime::block_on(bridge::start(app.handle().clone()))
                .map_err(|err| Box::new(err) as Box<dyn std::error::Error>)?;

            hotkey::spawn(app.handle().clone());

            if let Some(window) = app.get_webview_window("main") {
                let handle = window.clone();
                window.on_window_event(move |event| {
                    if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                        api.prevent_close();
                        let _ = handle.hide();
                    }
                });
            }

            let handle = app.handle();
            let show = MenuItem::with_id(handle, "show", "显示窗口", true, None::<&str>)?;
            let quit = MenuItem::with_id(handle, "quit", "退出", true, None::<&str>)?;
            let menu = Menu::with_items(handle, &[&show, &quit])?;

            let mut tray = TrayIconBuilder::with_id("main")
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "show" => hotkey::show_main_window(app),
                    "quit" => {
                        let handle = app.clone();
                        tauri::async_runtime::spawn(async move {
                            let state = handle.state::<AppState>();
                            crate::managed_process::control::stop_all(&state, "host-quit").await;
                            handle.exit(0);
                        });
                    }
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        hotkey::toggle_main_window(tray.app_handle());
                    }
                });

            let icon = match handle.default_window_icon() {
                Some(icon) => tauri::image::Image::new_owned(
                    icon.rgba().to_vec(),
                    icon.width(),
                    icon.height(),
                ),
                None => fallback_icon(),
            };
            tray = tray.icon(icon);

            app.manage(tray.build(handle)?);

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            bridge::bridge_port,
            bridge::bridge_reply,
            commands::agent::agent_alive,
            commands::agent::agent_spawn,
            commands::agent::agent_send,
            commands::agent::agent_kill,
            commands::dialog::dialog_pick_file,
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
            commands::plugin::plugin_build,
            commands::process::process_exec,
            commands::process::process_exec_cancel,
            commands::process::process_spawn,
            commands::process::process_write,
            commands::process::process_close_stdin,
            commands::process::process_kill,
            commands::process::process_alive,
            commands::process::process_stop_owner,
            commands::process::process_which,
            commands::process::process_open,
            commands::log::log_write,
            commands::window::window_geometry,
            commands::window::window_set_size,
            commands::window::window_minimize,
            commands::window::window_toggle_maximize,
            commands::window::window_toggle_fullscreen,
            commands::window::window_close,
            commands::window::window_apply_chrome,
            commands::host::host_paths,
            commands::host::host_settings,
            commands::host::host_patch_settings,
            commands::host::host_open_path,
            commands::host::host_set_hotkey,
            commands::host::host_quit,
            commands::host::host_restart,
            commands::net::http_request,
            commands::net::http_cancel,
            commands::net::http_cancel_owner,
            commands::net::ws_connect,
            commands::net::ws_send,
            commands::net::ws_close,
            commands::net::ws_close_owner,
        ])
        .build(tauri::generate_context!())
        .expect("error while building tauri application")
        .run(|app, event| {
            if let tauri::RunEvent::Exit = event {
                let state = app.state::<AppState>();
                crate::managed_process::control::force_kill_all(&state);
            }
        });
}
