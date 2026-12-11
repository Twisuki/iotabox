use serde::Serialize;
use tauri::Window;

use crate::error::AppError;

#[derive(Serialize)]
pub struct GeometryPayload {
    pub width: u32,
    pub height: u32,
    pub maximized: bool,
}

#[tauri::command]
pub fn window_geometry(window: Window) -> Result<GeometryPayload, AppError> {
    let scale = window
        .scale_factor()
        .map_err(|err| AppError::Unavailable(err.to_string()))?;
    let size = window
        .inner_size()
        .map_err(|err| AppError::Unavailable(err.to_string()))?
        .to_logical::<u32>(scale);
    let maximized = window
        .is_maximized()
        .map_err(|err| AppError::Unavailable(err.to_string()))?;

    Ok(GeometryPayload {
        width: size.width,
        height: size.height,
        maximized,
    })
}

#[tauri::command]
pub fn window_set_size(window: Window, width: f64, height: f64) -> Result<(), AppError> {
    window
        .set_size(tauri::LogicalSize::new(width, height))
        .map_err(|err| AppError::Unavailable(err.to_string()))
}

#[tauri::command]
pub fn window_minimize(window: Window) -> Result<(), AppError> {
    window
        .minimize()
        .map_err(|err| AppError::Unavailable(err.to_string()))
}

#[tauri::command]
pub fn window_toggle_maximize(window: Window) -> Result<(), AppError> {
    let maximized = window
        .is_maximized()
        .map_err(|err| AppError::Unavailable(err.to_string()))?;

    let result = if maximized {
        window.unmaximize()
    } else {
        window.maximize()
    };

    result.map_err(|err| AppError::Unavailable(err.to_string()))
}

#[tauri::command]
pub fn window_toggle_fullscreen(window: Window) -> Result<(), AppError> {
    let fullscreen = window
        .is_fullscreen()
        .map_err(|err| AppError::Unavailable(err.to_string()))?;

    window
        .set_fullscreen(!fullscreen)
        .map_err(|err| AppError::Unavailable(err.to_string()))
}

#[tauri::command]
pub fn window_close(window: Window) -> Result<(), AppError> {
    window
        .close()
        .map_err(|err| AppError::Unavailable(err.to_string()))
}

#[tauri::command]
pub fn window_apply_chrome(window: tauri::WebviewWindow) -> Result<(), AppError> {
    #[cfg(target_os = "windows")]
    crate::clear_window_border(&window);

    Ok(())
}
