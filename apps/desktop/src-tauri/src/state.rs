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
        "startup": { "page": "new-tab", "autostart": [] },
        "agent": { "appendPrompt": "你在 iotabox 工具箱中运行, cwd 即工作目录.", "expandThinking": false, "expandTools": false },
        "plugins": { "disabled": [] },
        "log": { "level": "info" }
    })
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
