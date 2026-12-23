import { execFileSync } from "node:child_process"
import { copyFile, mkdir, readdir, rm, stat } from "node:fs/promises"
import { join } from "node:path"
import process from "node:process"
import { fileURLToPath } from "node:url"

const root = fileURLToPath(new URL("../", import.meta.url))
const plugins = ["debug", "launcher", "library", "todo"]
const destRoot = join(root, "apps", "desktop", "src-tauri", "resources", "plugins")

for (const name of plugins) {
  execFileSync("pnpm", ["--filter", `@iotabox/plugin-${name}`, "build"], {
    cwd: root,
    stdio: "inherit",
    shell: process.platform === "win32",
  })

  const dist = join(root, "plugins", name, "dist")
  const target = join(destRoot, name)
  await rm(target, { recursive: true, force: true })
  await mkdir(target, { recursive: true })
  const files = await readdir(dist)
  for (const file of files) {
    if (file !== "index.js" && file !== "index.css" && file !== "manifest.json")
      continue
    await copyFile(join(dist, file), join(target, file))
  }
  const statJs = await stat(join(target, "index.js"))
  console.log(`ok builtin ${name} -> ${target} (${(statJs.size / 1024).toFixed(1)}kb)`)
}
