import type { Bridge } from "@iotabox/bridge"
import type { PluginInfo, PluginManifest } from "@iotabox/types"
import type { PluginInstallRecord, PluginStatus } from "./types"
import { auditManifest, checkHostApi, parseManifest } from "@iotabox/plugin"
import { ContextError } from "@iotabox/types"

const MANIFEST_FILE = "manifest.json"
const DEFAULT_ENTRY = "index.js"
const ABSOLUTE_PATH = /^(?:[a-zA-Z]:[\\/]|\\\\|\/)/u

export function messageOf(error: unknown): string {
  return error instanceof Error
    ? error.message
    : String(error)
}

export function joinPath(base: string, name: string): string {
  return `${base.replace(/[\\/]+$/u, "")}/${name}`
}

export function isAbsolutePath(value: string): boolean {
  return ABSOLUTE_PATH.test(value)
}

/** 解析来源声明, 仅支持 dir: 前缀与裸绝对路径 */
export function resolveSource(source: string): string {
  const body = source.startsWith("dir:")
    ? source.slice(4)
    : source

  if (body === source && source.includes(":"))
    throw new ContextError("EINVAL", `暂不支持该来源: ${source}`)
  if (!isAbsolutePath(body))
    throw new ContextError("EINVAL", `来源需为绝对路径: ${source}`)
  return body
}

export function placeholderInfo(id: string, status: PluginStatus): PluginInfo {
  return {
    id,
    name: id,
    version: "0.0.0",
    hostApi: "*",
    source: "external",
    enabled: false,
    loaded: false,
    error: status.error,
    sourceError: status.sourceError,
    updateAvailable: status.updateAvailable,
  }
}

export async function copyDir(bridge: Bridge, from: string, to: string): Promise<void> {
  await bridge.fs.mkdir(to, { recursive: true })
  for (const item of await bridge.fs.list(from)) {
    const src = joinPath(from, item.name)
    const dest = joinPath(to, item.name)
    if (item.kind === "dir") {
      await copyDir(bridge, src, dest)
      continue
    }
    await bridge.fs.writeBytes(dest, await bridge.fs.readBytes(src))
  }
}

export async function replaceDir(bridge: Bridge, from: string, to: string): Promise<void> {
  const temp = `${to}.tmp-${Date.now()}`
  await bridge.fs.remove(temp, { recursive: true }).catch(() => undefined)
  await copyDir(bridge, from, temp)
  await bridge.fs.remove(to, { recursive: true }).catch(() => undefined)
  await bridge.fs.rename(temp, to)
}

export async function readManifest(bridge: Bridge, dir: string, hostVersion: string): Promise<PluginManifest> {
  const raw = await bridge.fs.readText(joinPath(dir, MANIFEST_FILE))
  const manifest = parseManifest(JSON.parse(raw))
  const audit = auditManifest(manifest, "external")
  if (audit.errors.length > 0)
    throw new ContextError("EINVAL", audit.errors.join("; "))
  checkHostApi(manifest, hostVersion)
  return manifest
}
export async function fingerprintOf(bridge: Bridge, dir: string, manifest: PluginManifest): Promise<string> {
  const entry = manifest.entry ?? DEFAULT_ENTRY
  const [entryStat, manifestStat] = await Promise.all([
    bridge.fs.stat(joinPath(dir, entry)),
    bridge.fs.stat(joinPath(dir, MANIFEST_FILE)),
  ])
  return `${manifest.version}:${entryStat.mtime}:${entryStat.size}:${manifestStat.mtime}:${manifestStat.size}`
}
export function artifactOf(record: PluginInstallRecord, pluginsPath: string): string {
  return record.mode === "copied"
    ? joinPath(pluginsPath, record.id)
    : resolveSource(record.source)
}
