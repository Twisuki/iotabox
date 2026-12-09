import type { Context, InstanceInfo, InstanceState, PluginManifest, PluginModule, PluginSource, StartResult } from "@iotabox/types"
import {

  ContextError,

} from "@iotabox/types"

export interface RegistryEntry {
  manifest: PluginManifest
  source: PluginSource
  enabled: boolean
  // 外部插件的产物目录
  baseUrl?: string
  // 产物指纹, 用于判断是否需要重新载入
  fingerprint?: string
}

export interface InstanceRecord {
  info: InstanceInfo
  tabId?: string
}

export type HostEventType = "start" | "stop" | "update"

export interface HostEvent {
  type: HostEventType
  info: InstanceInfo
}

export interface InstanceFactory {
  createModule: (entry: RegistryEntry) => Promise<PluginModule>
  createContext: (input: { record: InstanceRecord, module: PluginModule, controller: AbortController, host: Host }) => Context
}

interface LiveInstance {
  record: InstanceRecord
  module: PluginModule
  ctx: Context
  controller: AbortController
}

const STOP_TIMEOUT = 5000

async function settle(task: Promise<unknown> | undefined, ms: number): Promise<void> {
  if (task === undefined)
    return

  const guarded = task.then(() => undefined, () => undefined)
  await Promise.race([
    guarded,
    new Promise<void>(resolve => setTimeout(resolve, ms)),
  ])
}

export class Host {
  private readonly plugins = new Map<string, RegistryEntry>()
  private readonly live = new Map<string, LiveInstance>()
  private readonly listeners = new Set<(event: HostEvent) => void>()
  private sequence = 0

  constructor(private readonly factory: InstanceFactory) {}

  register(entry: RegistryEntry): void {
    this.plugins.set(entry.manifest.id, entry)
  }

  unregister(pluginId: string): void {
    this.plugins.delete(pluginId)
  }

  listPlugins(): RegistryEntry[] {
    return [
      ...this.plugins.values(),
    ]
  }

  getPlugin(pluginId: string): RegistryEntry | undefined {
    return this.plugins.get(pluginId)
  }

  setPluginEnabled(pluginId: string, enabled: boolean): void {
    const entry = this.plugins.get(pluginId)
    if (entry === undefined)
      throw new ContextError("ENOENT", `plugin ${pluginId} is not registered`)
    entry.enabled = enabled
  }

  listInstances(filter?: { pluginId?: string, state?: InstanceState, hasTab?: boolean }): InstanceInfo[] {
    return [
      ...this.live.values(),
    ]
      .map(item => item.record.info)
      .filter((info) => {
        if (filter?.pluginId !== undefined && info.pluginId !== filter.pluginId)
          return false
        if (filter?.state !== undefined && info.state !== filter.state)
          return false
        if (filter?.hasTab !== undefined && info.hasTab !== filter.hasTab)
          return false
        return true
      })
  }

  getContext(instanceId: string): Context | undefined {
    return this.live.get(instanceId)?.ctx
  }

  getModule(instanceId: string): PluginModule | undefined {
    return this.live.get(instanceId)?.module
  }

  subscribe(listener: (event: HostEvent) => void): () => void {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  async start(pluginId: string, args?: unknown): Promise<StartResult> {
    const entry = this.plugins.get(pluginId)
    if (entry === undefined)
      throw new ContextError("ENOENT", `plugin ${pluginId} is not registered`)
    if (!entry.enabled)
      throw new ContextError("EPERM", `plugin ${pluginId} is disabled`)

    if (entry.manifest.multiInstance === false) {
      const existing = [
        ...this.live.values(),
      ]
        .find(item => item.record.info.pluginId === pluginId && item.record.info.state === "running")
      if (existing !== undefined) {
        existing.record.info.args = args
        await existing.module.hooks?.onReactivate?.(existing.ctx, args)
        this.emit("update", existing.record.info)
        return { instanceId: existing.record.info.instanceId, reused: true }
      }
    }

    this.sequence += 1
    const instanceId = `${pluginId}#${this.sequence}`
    const hasTab = entry.manifest.ui === true
    const record: InstanceRecord = {
      info: {
        instanceId,
        pluginId,
        state: "starting",
        args,
        hasTab,
      },
      tabId: hasTab ? instanceId : undefined,
    }

    const controller = new AbortController()
    const module = await this.factory.createModule(entry)
    const ctx = this.factory.createContext({
      record,
      module,
      controller,
      host: this,
    })
    this.live.set(instanceId, { record, module, ctx, controller })

    const init = await module.hooks?.onInit?.(ctx)
    if (typeof init === "object" && init !== null && "abort" in init) {
      this.live.delete(instanceId)
      controller.abort(new Error("aborted during init"))
      return { instanceId, reused: false }
    }

    record.info.state = "running"
    this.emit("start", record.info)
    await module.hooks?.onMount?.(ctx)
    return { instanceId, reused: false }
  }

  async stop(instanceId: string, force = false): Promise<void> {
    const live = this.live.get(instanceId)
    if (live === undefined)
      throw new ContextError("ENOENT", `instance ${instanceId} is not running`)

    live.record.info.state = "stopping"
    this.emit("update", live.record.info)

    if (!force) {
      const task = live.module.hooks?.onStop?.(live.ctx)
      await settle(Promise.resolve(task), STOP_TIMEOUT)
    }

    live.controller.abort(new Error("instance stopped"))
    this.live.delete(instanceId)
    this.emit("stop", live.record.info)
  }

  async reactivate(instanceId: string, args?: unknown): Promise<void> {
    const live = this.live.get(instanceId)
    if (live === undefined)
      throw new ContextError("ENOENT", `instance ${instanceId} is not running`)

    live.record.info.args = args
    await live.module.hooks?.onReactivate?.(live.ctx, args)
    this.emit("update", live.record.info)
  }

  private emit(type: HostEventType, info: InstanceInfo): void {
    for (const listener of this.listeners)
      listener({ type, info })
  }
}
