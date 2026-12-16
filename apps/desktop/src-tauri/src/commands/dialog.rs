use crate::error::AppError;

/// 选择本地文件, 取消时返回 None
#[tauri::command]
pub fn dialog_pick_file(
    title: Option<String>,
    extensions: Option<Vec<String>>,
) -> Result<Option<String>, AppError> {
    let title = title.unwrap_or_else(|| "选择文件".to_string());

    #[cfg(target_os = "windows")]
    let picked = windows_pick_file(title, extensions);

    #[cfg(not(target_os = "windows"))]
    let picked = {
        let _ = (title, extensions);
        Err(AppError::Unavailable(
            "file picker is only implemented on windows".to_string(),
        ))
    };

    picked
}

#[cfg(target_os = "windows")]
fn windows_pick_file(
    title: String,
    extensions: Option<Vec<String>>,
) -> Result<Option<String>, AppError> {
    use windows::core::{HRESULT, HSTRING, PCWSTR};
    use windows::Win32::System::Com::{
        CoCreateInstance, CoInitializeEx, CoTaskMemFree, CLSCTX_ALL, COINIT_APARTMENTTHREADED,
    };
    use windows::Win32::UI::Shell::Common::COMDLG_FILTERSPEC;
    use windows::Win32::UI::Shell::{
        FileOpenDialog, IFileOpenDialog, IShellItem, FOS_FILEMUSTEXIST, FOS_FORCEFILESYSTEM,
        SIGDN_FILESYSPATH,
    };

    const ERROR_CANCELLED: u32 = 1223;

    unsafe {
        let _ = CoInitializeEx(None, COINIT_APARTMENTTHREADED);

        let dialog: IFileOpenDialog = CoCreateInstance(&FileOpenDialog, None, CLSCTX_ALL)
            .map_err(|err| AppError::Unavailable(err.message()))?;
        dialog
            .SetOptions(FOS_FORCEFILESYSTEM | FOS_FILEMUSTEXIST)
            .map_err(|err| AppError::Unavailable(err.message()))?;
        dialog
            .SetTitle(&HSTRING::from(title))
            .map_err(|err| AppError::Unavailable(err.message()))?;

        let patterns = extensions
            .unwrap_or_default()
            .into_iter()
            .map(|ext| format!("*.{}", ext.trim_start_matches('.')))
            .collect::<Vec<_>>();
        if !patterns.is_empty() {
            let name = "支持的文件"
                .encode_utf16()
                .chain(std::iter::once(0))
                .collect::<Vec<u16>>();
            let spec = patterns
                .join(";")
                .encode_utf16()
                .chain(std::iter::once(0))
                .collect::<Vec<u16>>();
            let filter = [COMDLG_FILTERSPEC {
                pszName: PCWSTR::from_raw(name.as_ptr()),
                pszSpec: PCWSTR::from_raw(spec.as_ptr()),
            }];
            dialog
                .SetFileTypes(&filter)
                .map_err(|err| AppError::Unavailable(err.message()))?;
        }

        if let Err(err) = dialog.Show(None) {
            return if err.code() == HRESULT::from_win32(ERROR_CANCELLED) {
                Ok(None)
            } else {
                Err(AppError::Unavailable(err.message()))
            };
        }

        let item: IShellItem = dialog
            .GetResult()
            .map_err(|err| AppError::Unavailable(err.message()))?;
        let path = item
            .GetDisplayName(SIGDN_FILESYSPATH)
            .map_err(|err| AppError::Unavailable(err.message()))?;
        let result = path.to_string().unwrap_or_default();
        CoTaskMemFree(Some(path.as_ptr() as *const core::ffi::c_void));
        Ok(Some(result))
    }
}

/// 选择本地目录, 取消时返回 None
#[tauri::command]
pub fn dialog_pick_folder(title: Option<String>) -> Result<Option<String>, AppError> {
    let title = title.unwrap_or_else(|| "选择插件目录".to_string());

    #[cfg(target_os = "windows")]
    let picked = windows_pick_folder(title);

    #[cfg(not(target_os = "windows"))]
    let picked = {
        let _ = title;
        Err(AppError::Unavailable(
            "folder picker is only implemented on windows".to_string(),
        ))
    };

    picked
}

#[cfg(target_os = "windows")]
fn windows_pick_folder(title: String) -> Result<Option<String>, AppError> {
    use windows::core::{HRESULT, HSTRING};
    use windows::Win32::System::Com::{
        CoCreateInstance, CoInitializeEx, CoTaskMemFree, CLSCTX_ALL, COINIT_APARTMENTTHREADED,
    };
    use windows::Win32::UI::Shell::{
        FileOpenDialog, IFileOpenDialog, IShellItem, FOS_FORCEFILESYSTEM, FOS_PICKFOLDERS,
        SIGDN_FILESYSPATH,
    };

    const ERROR_CANCELLED: u32 = 1223;

    unsafe {
        let _ = CoInitializeEx(None, COINIT_APARTMENTTHREADED);

        let dialog: IFileOpenDialog = CoCreateInstance(&FileOpenDialog, None, CLSCTX_ALL)
            .map_err(|err| AppError::Unavailable(err.message()))?;
        dialog
            .SetOptions(FOS_PICKFOLDERS | FOS_FORCEFILESYSTEM)
            .map_err(|err| AppError::Unavailable(err.message()))?;
        dialog
            .SetTitle(&HSTRING::from(title))
            .map_err(|err| AppError::Unavailable(err.message()))?;

        if let Err(err) = dialog.Show(None) {
            return if err.code() == HRESULT::from_win32(ERROR_CANCELLED) {
                Ok(None)
            } else {
                Err(AppError::Unavailable(err.message()))
            };
        }

        let item: IShellItem = dialog
            .GetResult()
            .map_err(|err| AppError::Unavailable(err.message()))?;
        let path = item
            .GetDisplayName(SIGDN_FILESYSPATH)
            .map_err(|err| AppError::Unavailable(err.message()))?;
        let result = path.to_string().unwrap_or_default();
        CoTaskMemFree(Some(path.as_ptr() as *const core::ffi::c_void));
        Ok(Some(result))
    }
}
