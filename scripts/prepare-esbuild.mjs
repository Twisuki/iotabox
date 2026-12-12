import { copyFile, mkdir, readdir, stat } from "node:fs/promises"
import { join } from "node:path"
import process from "node:process"
import { fileURLToPath } from "node:url"

const root = fileURLToPath(new URL("../", import.meta.url))
const store = join(root, "node_modules", ".pnpm")
const target = join(root, "apps", "desktop", "src-tauri", "resources", "esbuild.exe")

const entries = await readdir(store, { withFileTypes: true })
const found = entries.find(entry => entry.isDirectory() && entry.name.startsWith("@esbuild+win32-x64@"))

if (found === undefined) {
  console.error("x 没找到 @esbuild/win32-x64, 请先执行 pnpm install")
  process.exit(1)
}

const source = join(store, found.name, "node_modules", "@esbuild", "win32-x64", "esbuild.exe")
await stat(source)
await mkdir(join(root, "apps", "desktop", "src-tauri", "resources"), { recursive: true })
await copyFile(source, target)
console.log(`ok esbuild -> ${target}`)
