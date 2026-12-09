use crate::error::AppError;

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
    use std::os::windows::ffi::OsStrExt;

    use windows::core::{PCWSTR, PWSTR};
    use windows::Win32::System::Com::CoTaskMemFree;
    use windows::Win32::UI::Shell::{
        SHBrowseForFolderW, SHGetPathFromIDListW, BIF_NEWDIALOGSTYLE, BIF_RETURNONLYFSDIRS,
        BROWSEINFOW,
    };

    let title: Vec<u16> = std::ffi::OsStr::new(&title)
        .encode_wide()
        .chain(std::iter::once(0))
        .collect();
    let mut display = [0u16; 260];

    let info = BROWSEINFOW {
        hwndOwner: Default::default(),
        pidlRoot: std::ptr::null_mut(),
        pszDisplayName: PWSTR(display.as_mut_ptr()),
        lpszTitle: PCWSTR(title.as_ptr()),
        ulFlags: BIF_RETURNONLYFSDIRS | BIF_NEWDIALOGSTYLE,
        lpfn: None,
        lParam: Default::default(),
        iImage: 0,
    };

    unsafe {
        let pidl = SHBrowseForFolderW(&info);
        if pidl.is_null() {
            return Ok(None);
        }

        let mut path = [0u16; 260];
        let resolved = SHGetPathFromIDListW(pidl, &mut path);
        CoTaskMemFree(Some(pidl as *const core::ffi::c_void));

        if !resolved.as_bool() {
            return Ok(None);
        }

        let len = path
            .iter()
            .position(|item| *item == 0)
            .unwrap_or(path.len());
        Ok(Some(String::from_utf16_lossy(&path[..len])))
    }
}
