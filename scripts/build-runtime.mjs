import { mkdir, readFile, stat } from "node:fs/promises"
import { join } from "node:path"
import process from "node:process"
import { fileURLToPath } from "node:url"
import { build } from "esbuild"

const root = fileURLToPath(new URL("../", import.meta.url))
const entry = join(root, "apps", "desktop", "src", "runtime", "sandbox", "runtime-entry.ts")
const bootstrapEntry = join(root, "apps", "desktop", "src", "runtime", "sandbox", "bootstrap.ts")
const outDir = join(root, "apps", "desktop", "public")
const bootstrapFile = join(outDir, "sandbox-bootstrap.js")
const outfile = join(outDir, "sandbox-runtime.js")
const cssFile = join(outDir, "sandbox-runtime.css")
const MAX_BYTES = 1024 * 1024

function fail(message) {
  process.stderr.write(`x ${message}\n`)
  process.exit(1)
}

await mkdir(outDir, { recursive: true })

const result = await build({
  entryPoints: [entry],
  bundle: true,
  format: "iife",
  platform: "browser",
  target: "es2022",
  outfile,
  minify: true,
  loader: { ".css": "local-css" },
  logLevel: "silent",
})

if (result.errors.length > 0)
  fail(result.errors.map(error => error.text).join("; "))

const js = await readFile(outfile, "utf8")

if (/(?:^|[\n;])\s*import\s/u.test(js) || /\bfrom\s*["']react/u.test(js))
  fail("运行时产物包含外部 import")

const bootstrapResult = await build({
  entryPoints: [bootstrapEntry],
  bundle: true,
  format: "iife",
  platform: "browser",
  target: "es2022",
  outfile: bootstrapFile,
  minify: true,
  logLevel: "silent",
})

if (bootstrapResult.errors.length > 0)
  fail(bootstrapResult.errors.map(error => error.text).join("; "))

const bootstrapStat = await stat(bootstrapFile)
if (bootstrapStat.size > MAX_BYTES)
  fail(`引导脚本超出基线: ${bootstrapStat.size} > ${MAX_BYTES}`)

const jsStat = await stat(outfile)
const cssStat = await stat(cssFile)
if (jsStat.size > MAX_BYTES)
  fail(`运行时代码超出基线: ${jsStat.size} > ${MAX_BYTES}`)

console.log(`ok sandbox runtime ${(jsStat.size / 1024).toFixed(1)}kb js, ${(cssStat.size / 1024).toFixed(1)}kb css, bootstrap ${(bootstrapStat.size / 1024).toFixed(1)}kb`)
