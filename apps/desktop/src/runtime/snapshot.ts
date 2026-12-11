import type { TabView } from "@/stores/workbench"
import { createBridge } from "@iotabox/bridge"
import { log } from "@/logger"
import { useWorkbenchStore } from "@/stores/workbench"

const bridge = createBridge()

const SNAPSHOT_FILE = "snapshot.json"
const SNAPSHOT_VERSION = 1
const WRITE_DELAY = 1000
const MIN_WIDTH = 900
const MIN_HEIGHT = 560

interface SnapshotTab {
  kind: "plugin" | "page"
  pluginId?: string
  pageId?: string
  args?: unknown
}

interface SnapshotWindow {
  width: number
  height: number
  maximized: boolean
}

interface Snapshot {
  version: number
  tabs: SnapshotTab[]
  activeIndex: number
  window: SnapshotWindow
  savedAt: string
}

export interface RestoreHooks {
  hasPlugin: (pluginId: string) => boolean
  startPlugin: (pluginId: string, args: unknown) => Promise<void>
  openPage: (pageId: string) => void
}

export interface SnapshotHooks {
  getArgs: (tabId: string) => unknown
}

export interface RestoreResult {
  plugins: Set<string>
  activeTabId: string | null
}

let rootPath = ""
let installed = false
let suspended = false
let timer: ReturnType<typeof setTimeout> | null = null
let chain: Promise<void> = Promise.resolve()
let hooks: SnapshotHooks | null = null

export function initSnapshot(root: string): void {
  rootPath = root
}

export function suspendSnapshot(value: boolean): void {
  suspended = value
}

export function installSnapshot(next: SnapshotHooks): void {
  hooks = next
  if (installed)
    return

  installed = true

  useWorkbenchStore.subscribe((state, previous) => {
    if (state.tabs === previous.tabs && state.activeTabId === previous.activeTabId)
      return
    scheduleSnapshot()
  })

  window.addEventListener("resize", scheduleSnapshot)
}

export function scheduleSnapshot(): void {
  if (!installed || suspended || rootPath === "")
    return

  if (timer !== null)
    clearTimeout(timer)

  timer = setTimeout(() => {
    timer = null
    void flushSnapshot()
  }, WRITE_DELAY)
}

export async function flushSnapshot(): Promise<void> {
  if (rootPath === "" || hooks === null)
    return

  const snapshot = await build()
  if (snapshot === null)
    return

  const target = `${rootPath}/${SNAPSHOT_FILE}`
  chain = chain
    .then(() => bridge.fs.writeText(target, `${JSON.stringify(snapshot, null, 2)}\n`))
    .catch((error: unknown) => {
      log.warn("write snapshot failed", error)
    })

  await chain
}

export async function restoreSnapshot(restore: RestoreHooks): Promise<RestoreResult> {
  const plugins = new Set<string>()
  const empty: RestoreResult = { plugins, activeTabId: null }
  const snapshot = await read()
  if (snapshot === null)
    return empty

  suspended = true
  try {
    await restoreWindow(snapshot.window)

    for (const tab of snapshot.tabs) {
      if (tab.kind === "page") {
        if (tab.pageId !== undefined)
          restore.openPage(tab.pageId)
        continue
      }

      if (tab.pluginId === undefined || !restore.hasPlugin(tab.pluginId))
        continue

      try {
        await restore.startPlugin(tab.pluginId, tab.args)
        plugins.add(tab.pluginId)
      }
      catch (error) {
        log.warn("restore plugin failed", tab.pluginId, error)
      }
    }

    return {
      plugins,
      activeTabId: targetTabId(snapshot.activeIndex),
    }
  }
  finally {
    suspended = false
  }
}

async function read(): Promise<Snapshot | null> {
  if (rootPath === "")
    return null

  const text = await bridge.fs.readText(`${rootPath}/${SNAPSHOT_FILE}`).catch(() => null)
  if (text === null)
    return null

  try {
    const value: unknown = JSON.parse(text)
    return isSnapshot(value)
      ? value
      : null
  }
  catch {
    return null
  }
}

async function build(): Promise<Snapshot | null> {
  const state = useWorkbenchStore.getState()
  const tabs: SnapshotTab[] = []

  for (const tab of state.tabs) {
    const entry = serializeTab(tab)
    if (entry === null)
      continue
    tabs.push(entry)
  }

  const geometry = await bridge.window.geometry().catch(() => null)
  if (geometry === null)
    return null

  return {
    version: SNAPSHOT_VERSION,
    tabs,
    activeIndex: state.activeTabId === null
      ? -1
      : state.tabs.findIndex(tab => tab.id === state.activeTabId),
    window: {
      width: geometry.width,
      height: geometry.height,
      maximized: geometry.maximized,
    },
    savedAt: new Date().toISOString(),
  }
}

function serializeTab(tab: TabView): SnapshotTab | null {
  if (tab.kind === "page")
    return { kind: "page", pageId: tab.pageId }

  const raw = hooks?.getArgs(tab.id)
  const cloned = cloneArgs(raw)
  if (!cloned.ok) {
    log.warn("skip snapshot for unserializable args", tab.pluginId)
    return null
  }

  return {
    kind: "plugin",
    pluginId: tab.pluginId,
    args: cloned.value,
  }
}

function cloneArgs(value: unknown): { ok: true, value: unknown } | { ok: false } {
  if (value === undefined)
    return { ok: true, value: undefined }

  try {
    return {
      ok: true,
      value: JSON.parse(JSON.stringify(value)),
    }
  }
  catch {
    return { ok: false }
  }
}

async function restoreWindow(window: SnapshotWindow): Promise<void> {
  const width = Math.max(Math.round(window.width), MIN_WIDTH)
  const height = Math.max(Math.round(window.height), MIN_HEIGHT)

  await bridge.window.setSize(width, height).catch((error: unknown) => {
    log.warn("restore window size failed", error)
  })

  const geometry = await bridge.window.geometry().catch(() => null)
  if (geometry === null || geometry.maximized === window.maximized)
    return

  await bridge.window.toggleMaximize().catch((error: unknown) => {
    log.warn("restore window maximize failed", error)
  })
}

function targetTabId(index: number): string | null {
  const state = useWorkbenchStore.getState()
  if (state.tabs.length === 0)
    return null

  const target = state.tabs[Math.min(Math.max(index, 0), state.tabs.length - 1)]
  return target?.id ?? null
}

function isSnapshot(value: unknown): value is Snapshot {
  if (typeof value !== "object" || value === null)
    return false

  const candidate = value as Partial<Snapshot>
  if (candidate.version !== SNAPSHOT_VERSION || !Array.isArray(candidate.tabs))
    return false
  if (typeof candidate.activeIndex !== "number")
    return false

  const window = candidate.window
  if (typeof window !== "object" || window === null)
    return false
  if (typeof window.width !== "number" || typeof window.height !== "number" || typeof window.maximized !== "boolean")
    return false

  return candidate.tabs.every((tab) => {
    if (typeof tab !== "object" || tab === null)
      return false
    if (tab.kind === "page")
      return typeof tab.pageId === "string"
    if (tab.kind === "plugin")
      return typeof tab.pluginId === "string"
    return false
  })
}
