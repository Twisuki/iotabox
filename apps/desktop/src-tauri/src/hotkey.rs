use std::sync::mpsc::{channel, Receiver, Sender};
use std::sync::{Mutex, OnceLock};
use std::time::Duration;

use tauri::{AppHandle, Manager};

const HOTKEY_ID: i32 = 0x1001;

pub struct HotkeyRequest {
    pub modifiers: u32,
    pub key: u32,
    pub reply: Sender<Result<(), String>>,
}

static SENDER: OnceLock<Mutex<Option<Sender<HotkeyRequest>>>> = OnceLock::new();

/// 显示或隐藏主窗口, 隐藏时保留进程与托盘
pub fn toggle_main_window(app: &AppHandle) {
    let Some(window) = app.get_webview_window("main") else {
        return;
    };

    let visible = window.is_visible().unwrap_or(false);
    let focused = window.is_focused().unwrap_or(false);

    if visible && focused {
        let _ = window.hide();
    } else {
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
}

pub fn show_main_window(app: &AppHandle) {
    let Some(window) = app.get_webview_window("main") else {
        return;
    };

    let _ = window.show();
    let _ = window.unminimize();
    let _ = window.set_focus();
}

/// 注册系统级热键, 空字符串表示取消注册
pub fn set_hotkey(accelerator: &str) -> Result<(), String> {
    let spec = parse_accelerator(accelerator)?;
    let (modifiers, key) = spec.unwrap_or((0, 0));

    let sender = SENDER
        .get()
        .and_then(|slot| slot.lock().ok())
        .and_then(|slot| slot.clone())
        .ok_or_else(|| "hotkey thread is not ready".to_string())?;

    let (reply, result) = channel();
    sender
        .send(HotkeyRequest {
            modifiers,
            key,
            reply,
        })
        .map_err(|_| "hotkey thread is gone".to_string())?;

    result
        .recv_timeout(Duration::from_secs(2))
        .map_err(|_| "hotkey registration timed out".to_string())?
}

pub fn spawn(app: AppHandle) {
    let (sender, receiver) = channel();
    *SENDER
        .get_or_init(|| Mutex::new(None))
        .lock()
        .expect("hotkey sender") = Some(sender);

    std::thread::spawn(move || run(app, receiver));
}

fn parse_accelerator(input: &str) -> Result<Option<(u32, u32)>, String> {
    let trimmed = input.trim();
    if trimmed.is_empty() {
        return Ok(None);
    }

    let mut modifiers = 0u32;
    let mut key: Option<u32> = None;

    for raw in trimmed.split('+') {
        let part = raw.trim();
        if part.is_empty() {
            continue;
        }

        match part.to_ascii_lowercase().as_str() {
            "ctrl" | "control" => {
                modifiers |= windows::Win32::UI::Input::KeyboardAndMouse::MOD_CONTROL.0
            }
            "alt" => modifiers |= windows::Win32::UI::Input::KeyboardAndMouse::MOD_ALT.0,
            "shift" => modifiers |= windows::Win32::UI::Input::KeyboardAndMouse::MOD_SHIFT.0,
            "win" | "super" | "meta" => {
                modifiers |= windows::Win32::UI::Input::KeyboardAndMouse::MOD_WIN.0
            }
            _ => {
                if key.is_some() {
                    return Err(format!("加速键只能有一个主键: {input}"));
                }
                key = Some(parse_key(part)?);
            }
        }
    }

    let key = key.ok_or_else(|| format!("加速键缺少主键: {input}"))?;
    if modifiers == 0 {
        return Err(format!("加速键至少需要一个修饰键: {input}"));
    }

    Ok(Some((modifiers, key)))
}

fn parse_key(part: &str) -> Result<u32, String> {
    use windows::Win32::UI::Input::KeyboardAndMouse::{
        VK_BACK, VK_DELETE, VK_DOWN, VK_END, VK_ESCAPE, VK_F1, VK_HOME, VK_INSERT, VK_LEFT,
        VK_NEXT, VK_OEM_COMMA, VK_OEM_MINUS, VK_OEM_PERIOD, VK_PRIOR, VK_RETURN, VK_RIGHT,
        VK_SPACE, VK_TAB, VK_UP,
    };

    let upper = part.to_ascii_uppercase();

    if upper.chars().count() == 1 {
        let character = upper.chars().next().expect("character");
        if character.is_ascii_alphanumeric() {
            return Ok(character as u32);
        }

        return match character {
            ',' => Ok(VK_OEM_COMMA.0 as u32),
            '.' => Ok(VK_OEM_PERIOD.0 as u32),
            '-' => Ok(VK_OEM_MINUS.0 as u32),
            _ => Err(format!("不支持的按键: {part}")),
        };
    }

    if let Some(rest) = upper.strip_prefix('F') {
        if let Ok(index) = rest.parse::<u32>() {
            if (1..=24).contains(&index) {
                return Ok(VK_F1.0 as u32 + index - 1);
            }
        }
    }

    match upper.as_str() {
        "TAB" => Ok(VK_TAB.0 as u32),
        "SPACE" => Ok(VK_SPACE.0 as u32),
        "ESC" | "ESCAPE" => Ok(VK_ESCAPE.0 as u32),
        "ENTER" | "RETURN" => Ok(VK_RETURN.0 as u32),
        "BACKSPACE" => Ok(VK_BACK.0 as u32),
        "DELETE" | "DEL" => Ok(VK_DELETE.0 as u32),
        "INSERT" | "INS" => Ok(VK_INSERT.0 as u32),
        "HOME" => Ok(VK_HOME.0 as u32),
        "END" => Ok(VK_END.0 as u32),
        "PAGEUP" | "PRIOR" => Ok(VK_PRIOR.0 as u32),
        "PAGEDOWN" | "NEXT" => Ok(VK_NEXT.0 as u32),
        "UP" | "ARROWUP" => Ok(VK_UP.0 as u32),
        "DOWN" | "ARROWDOWN" => Ok(VK_DOWN.0 as u32),
        "LEFT" | "ARROWLEFT" => Ok(VK_LEFT.0 as u32),
        "RIGHT" | "ARROWRIGHT" => Ok(VK_RIGHT.0 as u32),
        _ => Err(format!("不支持的按键: {part}")),
    }
}

fn run(app: AppHandle, receiver: Receiver<HotkeyRequest>) {
    use windows::Win32::UI::Input::KeyboardAndMouse::{
        RegisterHotKey, UnregisterHotKey, HOT_KEY_MODIFIERS,
    };
    use windows::Win32::UI::WindowsAndMessaging::{PeekMessageW, MSG, PM_REMOVE, WM_HOTKEY};

    let mut registered = false;

    loop {
        while let Ok(request) = receiver.try_recv() {
            if registered {
                unsafe {
                    let _ = UnregisterHotKey(None, HOTKEY_ID);
                }
                registered = false;
            }

            if request.modifiers == 0 || request.key == 0 {
                let _ = request.reply.send(Ok(()));
                continue;
            }

            let result = unsafe {
                RegisterHotKey(
                    None,
                    HOTKEY_ID,
                    HOT_KEY_MODIFIERS(request.modifiers),
                    request.key,
                )
            };

            match result {
                Ok(()) => {
                    registered = true;
                    let _ = request.reply.send(Ok(()));
                }
                Err(error) => {
                    let _ = request.reply.send(Err(error.to_string()));
                }
            }
        }

        let mut message = MSG::default();
        unsafe {
            while PeekMessageW(&mut message, None, 0, 0, PM_REMOVE).as_bool() {
                if message.message == WM_HOTKEY {
                    toggle_main_window(&app);
                }
            }
        }

        std::thread::sleep(Duration::from_millis(30));
    }
}
