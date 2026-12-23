use std::path::{Path, PathBuf};
use std::process::Stdio;

use serde::Serialize;
use tauri::{AppHandle, Manager, State};
use tokio::process::Command;

use crate::error::AppError;
use crate::state::AppState;
use crate::system::no_console;

const EXTERNALS: [&str; 7] = [
    "react",
    "react-dom",
    "react/jsx-runtime",
    "@iotabox/types",
    "@iotabox/ui",
    "@iotabox/icons",
    "react-dom/client",
];

const REQUIRE_SHIM: &str = r#"var require=(n)=>globalThis.__iotabox[({react:"react","react/jsx-runtime":"jsxRuntime","react-dom":"reactDom","react-dom/client":"reactDomClient","@iotabox/types":"types","@iotabox/ui":"ui","@iotabox/icons":"icons"})[n]];"#;

#[derive(Serialize)]
pub struct BuildResult {
    pub code: i32,
    pub stdout: String,
    pub stderr: String,
}

fn dev_candidate() -> Option<PathBuf> {
    let root = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../..");
    let store = root.join("node_modules").join(".pnpm");
    let entries = std::fs::read_dir(store).ok()?;

    for entry in entries.flatten() {
        let name = entry.file_name().to_string_lossy().to_string();
        if !name.starts_with("@esbuild+win32-x64@") {
            continue;
        }

        let candidate = entry
            .path()
            .join("node_modules/@esbuild/win32-x64/esbuild.exe");
        if candidate.is_file() {
            return Some(candidate);
        }
    }

    None
}

pub fn esbuild_path(app: &AppHandle) -> Option<PathBuf> {
    if let Ok(configured) = std::env::var("IOTABOX_ESBUILD") {
        let path = PathBuf::from(configured);
        if path.is_file() {
            return Some(path);
        }
    }

    if let Ok(resources) = app.path().resource_dir() {
        let candidate = resources.join("esbuild.exe");
        if candidate.is_file() {
            return Some(candidate);
        }
    }

    dev_candidate()
}

fn inside_workspace(state: &AppState, dir: &str) -> Result<PathBuf, AppError> {
    let workspace = state.agent.join("workspace");
    let target = workspace.join(dir);
    let resolved = target
        .canonicalize()
        .map_err(|_| AppError::NotFound(format!("工作区里没有该目录: {dir}")))?;
    let root = workspace
        .canonicalize()
        .map_err(|_| AppError::Unavailable("工作区不存在".to_string()))?;

    if !resolved.starts_with(&root) {
        return Err(AppError::Denied(
            "插件目录必须在 agent 工作区内".to_string(),
        ));
    }

    Ok(resolved)
}

#[tauri::command]
pub async fn plugin_build(
    app: AppHandle,
    state: State<'_, AppState>,
    dir: String,
    entry: Option<String>,
) -> Result<BuildResult, AppError> {
    let source = inside_workspace(&state, &dir)?;
    let esbuild = esbuild_path(&app)
        .ok_or_else(|| AppError::Unavailable("未找到 esbuild, 开发期请先安装依赖".to_string()))?;

    let dist = source.join("dist");
    let _ = std::fs::remove_dir_all(&dist);

    let entry = entry.unwrap_or_else(|| "src/index.tsx".to_string());
    let mut cmd = Command::new(esbuild);
    cmd.current_dir(&source)
        .arg(&entry)
        .arg("--bundle")
        .arg("--format=iife")
        .arg("--global-name=__iotaboxPlugin")
        .arg("--target=es2022")
        .arg("--jsx=automatic")
        .arg("--loader:.module.css=local-css")
        .arg(format!("--banner:js={REQUIRE_SHIM}"))
        .arg("--outfile=dist/index.js");

    for name in EXTERNALS {
        cmd.arg(format!("--external:{name}"));
    }

    cmd.stdout(Stdio::piped()).stderr(Stdio::piped());
    no_console(&mut cmd);

    let output = cmd.output().await.map_err(AppError::from_io)?;
    let code = output.status.code().unwrap_or(-1);

    if code == 0 {
        let manifest = source.join("manifest.json");
        if !manifest.is_file() {
            return Err(AppError::Invalid("插件目录缺少 manifest.json".to_string()));
        }
        std::fs::copy(&manifest, dist.join("manifest.json")).map_err(AppError::from_io)?;
    }

    Ok(BuildResult {
        code,
        stdout: String::from_utf8_lossy(&output.stdout).to_string(),
        stderr: String::from_utf8_lossy(&output.stderr).to_string(),
    })
}
