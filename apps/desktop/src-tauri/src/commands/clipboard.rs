use crate::error::AppError;

/// 读取系统剪贴板文本, 无文本时返回空串
#[tauri::command]
pub fn clipboard_read_text() -> Result<String, AppError> {
    #[cfg(target_os = "windows")]
    {
        windows_read_text()
    }

    #[cfg(not(target_os = "windows"))]
    {
        Err(AppError::Unavailable(
            "clipboard is only implemented on windows".to_string(),
        ))
    }
}

/// 写入系统剪贴板文本
#[tauri::command]
pub fn clipboard_write_text(text: String) -> Result<(), AppError> {
    #[cfg(target_os = "windows")]
    {
        windows_write_text(&text)
    }

    #[cfg(not(target_os = "windows"))]
    {
        let _ = text;
        Err(AppError::Unavailable(
            "clipboard is only implemented on windows".to_string(),
        ))
    }
}

#[cfg(target_os = "windows")]
fn win_err(err: windows::core::Error) -> AppError {
    AppError::Unavailable(err.message())
}

#[cfg(target_os = "windows")]
fn windows_read_text() -> Result<String, AppError> {
    use windows::Win32::Foundation::HGLOBAL;
    use windows::Win32::System::DataExchange::{CloseClipboard, GetClipboardData, OpenClipboard};
    use windows::Win32::System::Memory::{GlobalLock, GlobalUnlock};
    use windows::Win32::System::Ole::CF_UNICODETEXT;

    unsafe {
        OpenClipboard(None).map_err(win_err)?;
        let result = (|| {
            let Ok(handle) = GetClipboardData(u32::from(CF_UNICODETEXT.0)) else {
                return Ok(String::new());
            };
            let global = HGLOBAL(handle.0);
            let ptr = GlobalLock(global) as *const u16;
            if ptr.is_null() {
                return Ok(String::new());
            }
            let mut len = 0usize;
            while *ptr.add(len) != 0 {
                len += 1;
            }
            let text = String::from_utf16_lossy(std::slice::from_raw_parts(ptr, len));
            let _ = GlobalUnlock(global);
            Ok(text)
        })();
        let _ = CloseClipboard();
        result
    }
}

#[cfg(target_os = "windows")]
fn windows_write_text(text: &str) -> Result<(), AppError> {
    use windows::Win32::Foundation::HANDLE;
    use windows::Win32::System::DataExchange::{
        CloseClipboard, EmptyClipboard, OpenClipboard, SetClipboardData,
    };
    use windows::Win32::System::Memory::{GlobalAlloc, GlobalLock, GlobalUnlock, GMEM_MOVEABLE};
    use windows::Win32::System::Ole::CF_UNICODETEXT;

    let wide = text
        .encode_utf16()
        .chain(std::iter::once(0))
        .collect::<Vec<u16>>();

    unsafe {
        OpenClipboard(None).map_err(win_err)?;
        let result = (|| {
            EmptyClipboard().map_err(win_err)?;
            let bytes = wide.len() * std::mem::size_of::<u16>();
            let global = GlobalAlloc(GMEM_MOVEABLE, bytes).map_err(win_err)?;
            let ptr = GlobalLock(global) as *mut u16;
            if ptr.is_null() {
                return Err(AppError::Unavailable(
                    "clipboard memory unavailable".to_string(),
                ));
            }
            std::ptr::copy_nonoverlapping(wide.as_ptr(), ptr, wide.len());
            let _ = GlobalUnlock(global);
            SetClipboardData(u32::from(CF_UNICODETEXT.0), Some(HANDLE(global.0)))
                .map_err(win_err)?;
            Ok(())
        })();
        let _ = CloseClipboard();
        result
    }
}
