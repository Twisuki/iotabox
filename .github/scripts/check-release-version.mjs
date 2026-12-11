import { appendFile, readdir, readFile, stat } from "node:fs/promises"
import { join } from "node:path"
import process from "node:process"
import { fileURLToPath } from "node:url"

const root = fileURLToPath(new URL("../..", import.meta.url))

function fail(message) {
  process.stderr.write(`invalid: ${message}\n`)
  process.exit(1)
}

function compare(left, right) {
  for (let index = 0; index < left.length; index += 1) {
    if (left[index] !== right[index])
      return left[index] - right[index]
  }
  return 0
}

function caretAccepts(range, target) {
  const found = /^\^(\d+)\.(\d+)\.(\d+)$/u.exec(range.trim())
  if (found === null)
    return null

  const base = found.slice(1).map(Number)
  if (compare(target, base) < 0)
    return false
  if (base[0] > 0)
    return target[0] === base[0]
  if (base[1] > 0)
    return target[0] === 0 && target[1] === base[1]
  return target[0] === 0 && target[1] === 0 && target[2] === base[2]
}

function sectionVersion(text, name) {
  const block = text.split(/^\[/mu).find(item => item.startsWith(`${name}]`))
  if (block === undefined)
    return undefined
  return /^version = "([^"]+)"/mu.exec(block)?.[1]
}

async function readText(path) {
  return readFile(join(root, path), "utf8")
}

async function readJson(path) {
  return JSON.parse(await readText(path))
}

async function exists(path) {
  return stat(join(root, path)).then(() => true, () => false)
}

const tag = process.env.TAG ?? ""
const found = /^v(\d+\.\d+\.\d+)$/u.exec(tag)
if (found === null)
  fail(`tag 需要是 va.b.c 形式, 实际为 ${tag}`)

const version = found[1]
const target = version.split(".").map(Number)

const packageVersion = (await readJson("apps/desktop/package.json")).version
const tauriVersion = (await readJson("apps/desktop/src-tauri/tauri.conf.json")).version
const cargoVersion = sectionVersion(await readText("apps/desktop/src-tauri/Cargo.toml"), "package")

const declared = [
  ["apps/desktop/package.json", packageVersion],
  ["apps/desktop/src-tauri/tauri.conf.json", tauriVersion],
  ["apps/desktop/src-tauri/Cargo.toml", cargoVersion],
]

for (const [path, value] of declared) {
  if (value !== version)
    fail(`${path} 的版本为 ${value}, 与 tag ${tag} 不一致`)
  process.stdout.write(`ok ${path} ${value}\n`)
}

const pluginEntries = await readdir(join(root, "plugins"), { withFileTypes: true })
for (const entry of pluginEntries.filter(item => item.isDirectory())) {
  const path = `plugins/${entry.name}/manifest.json`
  if (!await exists(path))
    continue

  const manifest = await readJson(path)
  const accepted = caretAccepts(manifest.hostApi, target)
  if (accepted === null) {
    process.stdout.write(`skip plugins/${entry.name} hostApi ${manifest.hostApi}\n`)
    continue
  }
  if (!accepted)
    fail(`plugins/${entry.name} 的 hostApi ${manifest.hostApi} 不接受宿主版本 ${version}`)
  process.stdout.write(`ok plugins/${entry.name} hostApi ${manifest.hostApi}\n`)
}

if (process.env.GITHUB_OUTPUT !== undefined)
  await appendFile(process.env.GITHUB_OUTPUT, `version=${version}\n`)
