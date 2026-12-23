use std::fs::{create_dir_all, File};
use std::path::PathBuf;

fn main() {
    ensure_dev_resources();
    tauri_build::build()
}

/// 干净检出的开发构建缺少生成产物时补占位文件, 避免资源校验失败.
/// 真实产物由 `pnpm dev` / `pnpm build` 的 pre 脚本生成, 发布构建不补占位.
fn ensure_dev_resources() {
    if std::env::var("PROFILE").as_deref() != Ok("debug") {
        return;
    }

    let manifest = PathBuf::from(std::env::var("CARGO_MANIFEST_DIR").expect("CARGO_MANIFEST_DIR"));
    let frontend = manifest.join("../dist");
    if !frontend.is_dir() {
        let _ = create_dir_all(&frontend);
    }

    let candidates = [
        manifest.join("resources").join("esbuild.exe"),
        manifest.join("../../../packages/pi-extension/dist/index.mjs"),
        manifest.join("resources/plugins/debug/index.js"),
        manifest.join("resources/plugins/debug/index.css"),
        manifest.join("resources/plugins/debug/manifest.json"),
        manifest.join("resources/plugins/launcher/index.js"),
        manifest.join("resources/plugins/launcher/manifest.json"),
        manifest.join("resources/plugins/library/index.js"),
        manifest.join("resources/plugins/library/index.css"),
        manifest.join("resources/plugins/library/manifest.json"),
        manifest.join("resources/plugins/todo/index.js"),
        manifest.join("resources/plugins/todo/index.css"),
        manifest.join("resources/plugins/todo/manifest.json"),
    ];

    for path in candidates {
        if path.is_file() {
            continue;
        }
        if let Some(parent) = path.parent() {
            let _ = create_dir_all(parent);
        }
        let _ = File::create(&path);
    }
}
