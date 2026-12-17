use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::sync::Mutex;

use serde_json::{json, Value};

use crate::error::AppError;
use crate::managed_process::ManagedProcess;
use crate::net::http::HttpEntry;
use crate::net::ws::WsEntry;

pub enum AgentMessage {
    Line(String),
    Close,
}

pub struct AgentEntry {
    pub lines: tokio::sync::mpsc::Sender<AgentMessage>,
    pub kill: tokio::sync::mpsc::Sender<()>,
}

pub struct AppState {
    pub root: PathBuf,
    pub data: PathBuf,
    pub plugins: PathBuf,
    pub logs: PathBuf,
    pub temp: PathBuf,
    pub agent: PathBuf,
    pub settings: Mutex<Value>,
    pub processes: Mutex<HashMap<String, ManagedProcess>>,
    pub execs: Mutex<HashMap<String, tokio::sync::mpsc::Sender<()>>>,
    pub http: Mutex<HashMap<String, HttpEntry>>,
    pub ws: Mutex<HashMap<String, WsEntry>>,
    pub agents: Mutex<HashMap<String, AgentEntry>>,
}

pub fn default_settings() -> Value {
    json!({
        "theme": { "source": "system", "primary": { "hue": 300 } },
        "keyboard": {
            "toggleWindow": "Alt+I",
            "closeTab": "Ctrl+W",
            "nextTab": "Ctrl+Tab",
            "prevTab": "Ctrl+Shift+Tab",
            "toggleSidebar": "Ctrl+B",
            "openSettings": "Ctrl+,",
            "reopenTab": "Ctrl+Shift+T",
            "reloadTab": "F5",
            "toggleFullscreen": "F11"
        },
        "layout": { "sidebarCollapsed": false },
        "startup": { "autostart": ["library"] },
        "agent": { "appendPrompt": "你在 iotabox 工具箱中运行, cwd 即工作目录.", "expandThinking": false, "expandTools": false },
        "plugins": { "disabled": [] },
        "log": { "level": "info" }
    })
}

const LEGACY_PLUGIN_ID: &str = "home";
const PLUGIN_ID: &str = "library";

/// 读改写一个 json 文件, patch 返回 false 时不动文件
fn patch_json<F: FnOnce(&mut Value) -> bool>(path: &Path, patch: F) {
    let Ok(text) = std::fs::read_to_string(path) else {
        return;
    };
    let Ok(mut value) = serde_json::from_str::<Value>(&text) else {
        return;
    };
    if !patch(&mut value) {
        return;
    }
    if let Ok(next) = serde_json::to_string_pretty(&value) {
        let _ = std::fs::write(path, next);
    }
}

/// 内置插件 home 改名为 library: 迁移插件数据, 自启动列表与快照里的旧 id
fn migrate_plugin_rename(root: &Path, data: &Path) {
    let legacy = data.join(format!("{LEGACY_PLUGIN_ID}.json"));
    let target = data.join(format!("{PLUGIN_ID}.json"));
    if legacy.is_file() && !target.exists() {
        let _ = std::fs::rename(&legacy, &target);
    }

    let rename = |value: &mut Value| {
        if value.as_str() == Some(LEGACY_PLUGIN_ID) {
            *value = Value::String(PLUGIN_ID.to_string());
            true
        } else {
            false
        }
    };

    patch_json(&root.join("config.json"), |value| {
        let Some(list) = value
            .get_mut("startup")
            .and_then(|item| item.get_mut("autostart"))
            .and_then(Value::as_array_mut)
        else {
            return false;
        };
        list.iter_mut()
            .fold(false, |changed, item| rename(item) || changed)
    });

    patch_json(&root.join("snapshot.json"), |value| {
        let Some(tabs) = value.get_mut("tabs").and_then(Value::as_array_mut) else {
            return false;
        };
        tabs.iter_mut()
            .filter_map(|tab| tab.get_mut("pluginId"))
            .fold(false, |changed, item| rename(item) || changed)
    });
}

fn load_settings(root: &Path) -> Value {
    let path = root.join("config.json");
    match std::fs::read_to_string(path) {
        Ok(text) => serde_json::from_str(&text).unwrap_or_else(|_| default_settings()),
        Err(_) => default_settings(),
    }
}

impl AppState {
    pub fn new(root: PathBuf) -> Result<Self, AppError> {
        let data = root.join("plugin-data");
        let plugins = root.join("plugins");
        let logs = root.join("logs");
        let temp = root.join("temp");
        let agent = root.join("agent");

        for dir in [&root, &data, &plugins, &logs, &temp, &agent] {
            std::fs::create_dir_all(dir).map_err(AppError::from_io)?;
        }

        for dir in [
            agent.join("sessions"),
            agent.join("workspace"),
            agent.join("exports"),
        ] {
            std::fs::create_dir_all(dir).map_err(AppError::from_io)?;
        }

        migrate_plugin_rename(&root, &data);
        let settings = load_settings(&root);

        Ok(Self {
            root,
            data,
            plugins,
            logs,
            temp,
            agent,
            settings: Mutex::new(settings),
            processes: Mutex::new(HashMap::new()),
            execs: Mutex::new(HashMap::new()),
            http: Mutex::new(HashMap::new()),
            ws: Mutex::new(HashMap::new()),
            agents: Mutex::new(HashMap::new()),
        })
    }

    pub fn save_settings(&self, value: &Value) -> Result<(), AppError> {
        let path = self.root.join("config.json");
        let text = serde_json::to_string_pretty(value)
            .map_err(|err| AppError::Invalid(err.to_string()))?;
        std::fs::write(path, text).map_err(AppError::from_io)
    }
}
