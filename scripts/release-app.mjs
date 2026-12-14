import { execFileSync } from "node:child_process"
import { readFile, writeFile } from "node:fs/promises"
import process from "node:process"
import { fileURLToPath } from "node:url"

const root = fileURLToPath(new URL("../", import.meta.url))
const args = process.argv.slice(2).filter(item => item !== "--")
const push = args.includes("--push")
const dryRun = args.includes("--dry-run")
const spec = args.find(item => !item.startsWith("--")) ?? "patch"

const FILES = {
  package: "apps/desktop/package.json",
  tauri: "apps/desktop/src-tauri/tauri.conf.json",
  cargo: "apps/desktop/src-tauri/Cargo.toml",
  lock: "Cargo.lock",
}

function fail(message) {
  process.stderr.write(`x ${message}\n`)
  process.exit(1)
}

function run(command, commandArgs, options = {}) {
  return execFileSync(command, commandArgs, { cwd: root, encoding: "utf8", ...options })
}

function readText(path) {
  return readFile(`${root}/${path}`, "utf8")
}

function writeText(path, text) {
  return writeFile(`${root}/${path}`, text)
}

function bump(current, kind) {
  const explicit = /^v?(\d+)\.(\d+)\.(\d+)$/u.exec(kind)
  if (explicit !== null)
    return explicit.slice(1).join(".")

  const parts = current.split(".").map(Number)
  if (kind === "major")
    return `${parts[0] + 1}.0.0`
  if (kind === "minor")
    return `${parts[0]}.${parts[1] + 1}.0`
  if (kind === "patch")
    return `${parts[0]}.${parts[1]}.${parts[2] + 1}`
  fail(`未知的版本参数 ${kind}, 可用 patch / minor / major / x.y.z`)
}

function replaceOnce(text, from, to, label) {
  if (!text.includes(from))
    fail(`${label} 中找不到 ${from}`)
  return text.replace(from, to)
}

const current = JSON.parse(await readText(FILES.package)).version
const next = bump(current, spec)
const tag = `v${next}`

const dirty = run("git", ["status", "--porcelain"]).trim()
if (dirty !== "")
  fail("工作区不干净, 先提交或还原改动")

if (run("git", ["tag", "--list", tag]).trim() !== "")
  fail(`tag ${tag} 已存在`)

process.stdout.write(`> ${current} -> ${next}${dryRun ? " (dry run)" : ""}\n`)

if (dryRun) {
  process.stdout.write(`  改动: ${Object.values(FILES).join(", ")}\n`)
  process.stdout.write(`  提交: chore(release): 版本提升到 ${next}\n  打 tag: ${tag}\n`)
  process.exit(0)
}

const pkg = await readText(FILES.package)
await writeText(FILES.package, replaceOnce(pkg, `"version": "${current}"`, `"version": "${next}"`, FILES.package))

const tauri = await readText(FILES.tauri)
await writeText(FILES.tauri, replaceOnce(tauri, `"version": "${current}"`, `"version": "${next}"`, FILES.tauri))

const cargo = await readText(FILES.cargo)
await writeText(FILES.cargo, replaceOnce(cargo, `version = "${current}"`, `version = "${next}"`, FILES.cargo))

try {
  run("cargo", [
    "metadata",
    "--format-version",
    "1",
    "--offline",
  ], { stdio: "ignore" })
}
catch {
  run("cargo", ["metadata", "--format-version", "1"], { stdio: "ignore" })
}

run(process.execPath, [".github/scripts/check-release-version.mjs"], {
  env: { ...process.env, TAG: tag },
  stdio: "inherit",
})

run("git", [
  "add",
  ...Object.values(FILES),
])
run("git", ["commit", "-m", `chore(release): 版本提升到 ${next}`])
run("git", [
  "tag",
  "-a",
  tag,
  "-m",
  `iotabox ${next}`,
])

process.stdout.write(`ok ${tag} 已提交并打 tag\n`)

if (push) {
  run("git", ["push", "origin", "main"], { stdio: "inherit" })
  run("git", ["push", "origin", tag], { stdio: "inherit" })
  process.stdout.write("ok 已推送, Release App workflow 会接手\n")
}
else {
  process.stdout.write(`下一步: git push origin main && git push origin ${tag}\n`)
}
