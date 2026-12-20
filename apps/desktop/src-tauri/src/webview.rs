use tauri::webview::NewWindowResponse;
use tauri::{App, Url, WebviewUrl, WebviewWindow, WebviewWindowBuilder};

const DEV_HOST: &str = "localhost";
const DEV_PORT: u16 = 1420;
const APP_HOST: &str = "tauri.localhost";

/** release 构建屏蔽原生右键菜单, `[data-native-menu]` 内可选原生菜单 */
#[cfg(not(debug_assertions))]
const RELEASE_GUARD: &str = r#"
(() => {
  if (location.protocol !== "tauri:" && location.hostname !== "tauri.localhost") return
  document.addEventListener("contextmenu", (event) => {
    const target = event.target
    if (target instanceof Element && target.closest("[data-native-menu]") !== null) return
    event.preventDefault()
  })
})()
"#;

/** 判断链接是否属于宿主自身页面, 其余一律不放行 */
fn is_app_url(url: &Url) -> bool {
    match url.scheme() {
        "tauri" => url.host_str() == Some(DEV_HOST),
        "http" | "https" => {
            url.host_str() == Some(APP_HOST)
                || (cfg!(dev) && url.host_str() == Some(DEV_HOST) && url.port() == Some(DEV_PORT))
        }
        _ => false,
    }
}

/** 交给系统默认程序打开, 仅放行常见外链 scheme */
fn open_external(url: &Url) {
    if matches!(url.scheme(), "http" | "https" | "mailto" | "tel") {
        let _ = crate::system::open_with_default(url.as_str());
    }
}

fn handle_navigation(url: &Url) -> bool {
    if is_app_url(url) {
        return true;
    }

    open_external(url);
    false
}

/** 创建宿主主窗口: 固定外观并拦截站外导航 */
pub fn build_main_window(app: &App) -> tauri::Result<WebviewWindow> {
    let builder = WebviewWindowBuilder::new(app, "main", WebviewUrl::App("index.html".into()))
        .title("iotabox")
        .inner_size(1280.0, 800.0)
        .min_inner_size(900.0, 560.0)
        .decorations(false)
        .browser_accelerator_keys(false)
        .general_autofill_enabled(false)
        .on_navigation(handle_navigation)
        .on_new_window(|url, _features| {
            open_external(&url);
            NewWindowResponse::Deny
        });

    #[cfg(not(debug_assertions))]
    let builder = builder.initialization_script(RELEASE_GUARD);

    builder.build()
}
