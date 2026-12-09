import type { Bridge } from "@iotabox/bridge"
import type { Host } from "@iotabox/core"
import type { PluginInfo, PluginManifest } from "@iotabox/types"
import { auditManifest, checkHostApi, parseManifest } from "@iotabox/plugin"
import { ContextError } from "@iotabox/types"

const REGISTRY_FILE = "plugins.json"
const MANIFEST_FILE = "manifest.json"
const DEFAULT_ENTRY = "index.js"
const ABSOLUTE_PATH = /^(?:[a-zA-Z]:[\\/]|[\\/])/u

export type PluginInstallMode = "linked" | "copied"

export interface PluginInstallRecord {
  /** 插件 id, 冗余保存以便产物不可读时仍能展示与移除 */
  id: string
  /** 来源声明, 形如 dir:<path> */
  source: string
  /** 安装模式 */
  mode: PluginInstallMode
  /** 安装时间 */
  installedAt: string
}

interface RegistryFile {
  version: number
  entries: PluginInstallRecord[]
}

interface PluginStatus {
  mode: PluginInstallMode
  source: string
  warnings: string[]
  error?: string
  sourceError?: string
  updateAvailable?: boolean
}

export interface PluginManagerOptions {
  host: Host
  bridge: Bridge
  /** 宿主数据根目录 */
  rootPath: string
  /** 外部插件安装目录 */
  pluginsPath: string
  /** 宿主版本, 用于 hostApi 校验 */
  hostVersion: string
  /** 释放插件产物资源 (blob 与样式) */
  release: (pluginId: string) => void
  /** 插件列表变化时通知宿主 */
  onChange: (plugins: PluginInfo[]) => void
}

export interface PluginManager {
  list: () => PluginInfo[]
  load: () => Promise<PluginInfo[]>
  rescan: () => Promise<PluginInfo[]>
  install: (input: { source: string, mode: PluginInstallMode }) => Promise<PluginInfo[]>
  update: (id: string) => Promise<PluginInfo[]>
  remove: (id: string) => Promise<PluginInfo[]>
}

function messageOf(error: unknown): string {
  return error instanceof Error
    ? error.message
    : String(error)
}

function joinPath(base: string, name: string): string {
  return `${base.replace(/[\\/]+$/u, "")}/${name}`
}

function isAbsolutePath(value: string): boolean {
  return ABSOLUTE_PATH.test(value)
}

/** 解析来源声明, 仅支持 dir: 前缀与裸绝对路径 */
function resolveSource(source: string): string {
  const body = source.startsWith("dir:")
    ? source.slice(4)
    : source

  if (body === source && source.includes(":"))
    throw new ContextError("EINVAL", `暂不支持该来源: ${source}`)
  if (!isAbsolutePath(body))
    throw new ContextError("EINVAL", `来源需为绝对路径: ${source}`)
  return body
}

function placeholderInfo(id: string, status: PluginStatus): PluginInfo {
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

async function copyDir(bridge: Bridge, from: string, to: string): Promise<void> {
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

async function replaceDir(bridge: Bridge, from: string, to: string): Promise<void> {
  const temp = `${to}.tmp-${Date.now()}`
  await bridge.fs.remove(temp, { recursive: true }).catch(() => undefined)
  await copyDir(bridge, from, temp)
  await bridge.fs.remove(to, { recursive: true }).catch(() => undefined)
  await bridge.fs.rename(temp, to)
}

/** 外部插件扫描, 安装与更新 */
export function createPluginManager(options: PluginManagerOptions): PluginManager {
  const { host, bridge, rootPath, pluginsPath, hostVersion, release, onChange } = options
  const statuses = new Map<string, PluginStatus>()

  const registryPath = joinPath(rootPath, REGISTRY_FILE)

  const readInstalls = async (): Promise<PluginInstallRecord[]> => {
    const raw = await bridge.fs.readText(registryPath).catch(() => null)
    if (raw === null)
      return []

    try {
      const value = JSON.parse(raw) as Partial<RegistryFile>
      return Array.isArray(value.entries)
        ? value.entries.filter(item => typeof item?.id === "string" && typeof item?.source === "string")
        : []
    }
    catch {
      return []
    }
  }

  const writeInstalls = (entries: PluginInstallRecord[]): Promise<void> => {
    const file: RegistryFile = { version: 1, entries }
    return bridge.fs.writeText(registryPath, `${JSON.stringify(file, null, 2)}\n`)
  }

  const readManifest = async (dir: string): Promise<PluginManifest> => {
    const raw = await bridge.fs.readText(joinPath(dir, MANIFEST_FILE))
    const manifest = parseManifest(JSON.parse(raw))
    const audit = auditManifest(manifest, "external")
    if (audit.errors.length > 0)
      throw new ContextError("EINVAL", audit.errors.join("; "))
    checkHostApi(manifest, hostVersion)
    return manifest
  }

  const fingerprintOf = async (dir: string, manifest: PluginManifest): Promise<string> => {
    const entry = manifest.entry ?? DEFAULT_ENTRY
    const [entryStat, manifestStat] = await Promise.all([
      bridge.fs.stat(joinPath(dir, entry)),
      bridge.fs.stat(joinPath(dir, MANIFEST_FILE)),
    ])
    return `${manifest.version}:${entryStat.mtime}:${entryStat.size}:${manifestStat.mtime}:${manifestStat.size}`
  }

  const artifactOf = (record: PluginInstallRecord): string => record.mode === "copied"
    ? joinPath(pluginsPath, record.id)
    : resolveSource(record.source)

  const list = (): PluginInfo[] => {
    const infos: PluginInfo[] = []
    for (const entry of host.listPlugins()) {
      if (entry.source !== "external")
        continue
      const status = statuses.get(entry.manifest.id)
      infos.push({
        ...entry.manifest,
        source: entry.source,
        enabled: entry.enabled,
        loaded: true,
        error: status?.error,
        sourceError: status?.sourceError,
        updateAvailable: status?.updateAvailable,
      })
    }

    for (const [id, status] of statuses) {
      if (host.getPlugin(id) !== undefined)
        continue
      infos.push(placeholderInfo(id, status))
    }

    return infos
  }

  const publish = (): PluginInfo[] => {
    const infos = list()
    onChange(infos)
    return infos
  }

  const stopInstances = async (pluginId: string): Promise<void> => {
    for (const info of host.listInstances({ pluginId }))
      await host.stop(info.instanceId, true).catch(() => undefined)
  }

  const applyRecord = async (record: PluginInstallRecord, disabled: Set<string>): Promise<void> => {
    const dir = artifactOf(record)
    const manifest = await readManifest(dir)
    const fingerprint = await fingerprintOf(dir, manifest)
    const enabled = !disabled.has(record.id)
    const previous = host.getPlugin(record.id)

    const status: PluginStatus = {
      mode: record.mode,
      source: record.source,
      warnings: auditManifest(manifest, "external").warnings,
    }

    if (record.mode === "copied") {
      const sourceDir = resolveSource(record.source)
      const sourceManifest = await readManifest(sourceDir).catch(() => null)
      if (sourceManifest === null)
        status.sourceError = "来源不可用"
      else
        status.updateAvailable = sourceManifest.version !== manifest.version
    }

    statuses.set(record.id, status)

    if (previous === undefined || previous.fingerprint !== fingerprint) {
      host.register({
        manifest,
        source: "external",
        enabled,
        baseUrl: dir,
        fingerprint,
      })
      return
    }

    host.setPluginEnabled(record.id, enabled)
  }

  const removeRecord = async (id: string, entries: PluginInstallRecord[]): Promise<PluginInstallRecord[]> => {
    const record = entries.find(item => item.id === id)
    if (record === undefined)
      throw new ContextError("ENOENT", `插件 ${id} 未安装`)

    await stopInstances(id)
    host.unregister(id)
    statuses.delete(id)
    release(id)

    if (record.mode === "copied")
      await bridge.fs.remove(joinPath(pluginsPath, id), { recursive: true }).catch(() => undefined)

    return entries.filter(item => item.id !== id)
  }

  const scan = async (): Promise<PluginInfo[]> => {
    const entries = await readInstalls()
    const settings = await bridge.host.settings().catch(() => null)
    const disabled = new Set(settings?.plugins.disabled ?? [])
    const known = new Set(entries.map(item => item.id))

    statuses.clear()

    for (const record of entries) {
      try {
        await applyRecord(record, disabled)
      }
      catch (error) {
        statuses.set(record.id, {
          mode: record.mode,
          source: record.source,
          warnings: [],
          error: messageOf(error),
        })
        await stopInstances(record.id)
        host.unregister(record.id)
      }
    }

    for (const entry of host.listPlugins()) {
      if (entry.source !== "external" || known.has(entry.manifest.id))
        continue
      await stopInstances(entry.manifest.id)
      host.unregister(entry.manifest.id)
      release(entry.manifest.id)
    }

    return publish()
  }

  const findRecord = async (id: string): Promise<PluginInstallRecord> => {
    const entries = await readInstalls()
    const record = entries.find(item => item.id === id)
    if (record === undefined)
      throw new ContextError("ENOENT", `插件 ${id} 未安装`)
    return record
  }

  return {
    list,

    load: scan,

    rescan: scan,

    async install({ source, mode }) {
      const dir = resolveSource(source)
      const manifest = await readManifest(dir)
      await fingerprintOf(dir, manifest)

      const entries = await readInstalls()
      if (entries.some(item => item.id === manifest.id))
        throw new ContextError("EPERM", `插件 ${manifest.id} 已安装`)
      if (host.getPlugin(manifest.id) !== undefined)
        throw new ContextError("EPERM", `插件 ${manifest.id} 与内置插件重名`)

      if (mode === "copied")
        await replaceDir(bridge, dir, joinPath(pluginsPath, manifest.id))

      await writeInstalls([
        ...entries,
        {
          id: manifest.id,
          source: `dir:${dir}`,
          mode,
          installedAt: new Date().toISOString(),
        },
      ])

      return scan()
    },

    async update(id) {
      const record = await findRecord(id)
      const sourceDir = resolveSource(record.source)
      const manifest = await readManifest(sourceDir)

      if (manifest.id !== record.id)
        throw new ContextError("EINVAL", `来源清单 id 已变为 ${manifest.id}, 请移除后重新导入`)

      if (record.mode === "copied") {
        await stopInstances(id)
        await replaceDir(bridge, sourceDir, joinPath(pluginsPath, id))
      }

      return scan()
    },

    async remove(id) {
      await writeInstalls(await removeRecord(id, await readInstalls()))
      return scan()
    },
  }
}
