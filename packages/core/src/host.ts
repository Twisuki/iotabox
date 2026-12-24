import type { InstanceInfo, InstanceState, InstanceSurface, StartResult, StartWidgetInput } from "@iotabox/types"
import type { HostEvent, HostEventType, InstanceDriver, InstanceFactory, InstanceRecord, RegistryEntry } from "./types"
import { ContextError } from "@iotabox/types"

interface LiveInstance {
  record: InstanceRecord
  driver: InstanceDriver
  controller: AbortController
}

const STOP_TIMEOUT = 5000

/** 小组件实例 id 由摆放下标决定, 跨重启稳定, 且不含 # 以便 store 落盘 */
export function widgetInstanceId(placementId: string): string {
  return `w-${placementId}`
}

interface LaunchInput {
  /** 空字符串表示由宿主分配 */
  instanceId: string
  surface: InstanceSurface
  widgetId: string | null
  args: unknown
}

function messageOf(error: unknown): string {
  return error instanceof Error
    ? error.message
    : String(error)
}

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
  private readonly pending = new Map<string, Promise<StartResult>>()
  /** 已经没人要的实例 id: 启动完成时若仍在这里, 直接停掉 */
  private readonly closed = new Set<string>()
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

  subscribe(listener: (event: HostEvent) => void): () => void {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  async start(pluginId: string, args?: unknown): Promise<StartResult> {
    const entry = this.entryOf(pluginId)

    if (entry.manifest.multiInstance !== false) {
      return this.launch(entry, {
        instanceId: "",
        surface: "tab",
        widgetId: null,
        args,
      })
    }

    const inflight = this.pending.get(pluginId)
    if (inflight !== undefined) {
      const result = await inflight
      return { instanceId: result.instanceId, reused: true }
    }

    const task = this.launch(entry, {
      instanceId: "",
      surface: "tab",
      widgetId: null,
      args,
    })
    this.pending.set(pluginId, task)
    void task.finally(() => this.pending.delete(pluginId))
    return task
  }

  async startWidget(pluginId: string, input: StartWidgetInput): Promise<StartResult> {
    const entry = this.entryOf(pluginId)
    const instanceId = widgetInstanceId(input.placementId)
    this.closed.delete(instanceId)

    const existing = this.live.get(instanceId)
    if (existing !== undefined) {
      if (existing.record.info.state === "running")
        return { instanceId, reused: true }
      // 正在停止, 等它收尾再重建
      await this.stop(instanceId).catch(() => undefined)
    }

    const inflight = this.pending.get(instanceId)
    if (inflight !== undefined)
      return inflight

    const task = this.launch(entry, {
      instanceId,
      surface: "widget",
      widgetId: input.widgetId,
      args: {
        modes: input.modes ?? {},
        config: input.config ?? null,
      },
    })
    this.pending.set(instanceId, task)
    void task.finally(() => {
      if (this.pending.get(instanceId) === task)
        this.pending.delete(instanceId)
    })
    return task
  }

  getInfo(instanceId: string): InstanceInfo | undefined {
    return this.live.get(instanceId)?.record.info
  }

  private entryOf(pluginId: string): RegistryEntry {
    const entry = this.plugins.get(pluginId)
    if (entry === undefined)
      throw new ContextError("ENOENT", `plugin ${pluginId} is not registered`)
    if (!entry.enabled)
      throw new ContextError("EPERM", `plugin ${pluginId} is disabled`)
    return entry
  }

  private async launch(entry: RegistryEntry, input: LaunchInput): Promise<StartResult> {
    const { manifest } = entry

    if (input.surface === "tab" && manifest.multiInstance === false) {
      const reused = await this.reuse(manifest.id, input.args)
      if (reused !== null)
        return reused
    }

    const instanceId = input.instanceId === ""
      ? this.nextInstanceId(manifest.id)
      : input.instanceId
    const hasTab = manifest.ui === true && input.surface === "tab"
    const record: InstanceRecord = {
      info: {
        instanceId,
        pluginId: manifest.id,
        state: "starting",
        args: input.args,
        hasTab,
        surface: input.surface,
        widgetId: input.widgetId,
      },
      tabId: hasTab ? instanceId : undefined,
    }

    const controller = new AbortController()
    const driver = await this.factory.createDriver(entry, {
      record,
      controller,
      host: this,
    })
    this.live.set(instanceId, { record, driver, controller })

    if (this.closed.delete(instanceId)) {
      await this.stop(instanceId)
      return { instanceId, reused: false }
    }

    try {
      const init = await driver.init()
      if (init !== undefined && "abort" in init) {
        if (this.live.has(instanceId)) {
          this.live.delete(instanceId)
          controller.abort(new Error("aborted during init"))
          driver.dispose()
        }
        return { instanceId, reused: false }
      }

      if (!this.live.has(instanceId))
        return { instanceId, reused: false }

      record.info.state = "running"
      this.emit("start", record.info)
      await driver.mount()
    }
    catch (error) {
      await this.fail(instanceId, error)
    }

    return { instanceId, reused: false }
  }

  /** 单例插件的标签页复用, 已有运行中的标签页实例则激活并返回 */
  private async reuse(pluginId: string, args: unknown): Promise<StartResult | null> {
    const existing = [
      ...this.live.values(),
    ]
      .find(item => item.record.info.pluginId === pluginId
        && item.record.info.surface === "tab"
        && item.record.info.state === "running")

    if (existing === undefined)
      return null

    existing.record.info.args = args

    try {
      await existing.driver.reactivate(args)
    }
    catch (error) {
      await this.fail(existing.record.info.instanceId, error)
      return { instanceId: existing.record.info.instanceId, reused: true }
    }

    this.emit("update", existing.record.info)
    return { instanceId: existing.record.info.instanceId, reused: true }
  }

  private nextInstanceId(pluginId: string): string {
    this.sequence += 1
    return `${pluginId}#${this.sequence}`
  }

  /** 标记实例失败, 不停止实例, 供渲染层错误兜底调用 */
  async markFailed(instanceId: string, reason?: string): Promise<void> {
    const live = this.live.get(instanceId)
    if (live === undefined)
      throw new ContextError("ENOENT", `instance ${instanceId} is not running`)
    if (live.record.info.state === "failed")
      return

    live.record.info.state = "failed"
    this.emit("update", live.record.info, reason)
  }

  private async fail(instanceId: string, error: unknown): Promise<void> {
    const live = this.live.get(instanceId)
    if (live === undefined)
      return

    live.record.info.state = "failed"
    this.emit("update", live.record.info, messageOf(error))

    try {
      await live.driver.error(error)
    }
    catch {
    }

    await this.stop(instanceId).catch(() => undefined)
  }

  async stop(instanceId: string, force = false): Promise<void> {
    const live = this.live.get(instanceId)
    if (live === undefined)
      throw new ContextError("ENOENT", `instance ${instanceId} is not running`)

    live.record.info.state = "stopping"
    this.emit("update", live.record.info)

    if (!force) {
      try {
        await settle(Promise.resolve(live.driver.stop()), STOP_TIMEOUT)
      }
      catch {
      }
    }

    live.controller.abort(new Error("instance stopped"))
    live.driver.dispose()
    this.live.delete(instanceId)
    this.emit("stop", live.record.info)
  }

  /** 停止某个摆放的小组件; 启动还没完成时先记下, 启动完再回收 */
  async stopWidget(placementId: string): Promise<void> {
    const instanceId = widgetInstanceId(placementId)
    this.closed.add(instanceId)
    if (this.live.has(instanceId))
      await this.stop(instanceId)
  }

  async reactivate(instanceId: string, args?: unknown): Promise<void> {
    const live = this.live.get(instanceId)
    if (live === undefined)
      throw new ContextError("ENOENT", `instance ${instanceId} is not running`)

    live.record.info.args = args

    try {
      await live.driver.reactivate(args)
    }
    catch (error) {
      await this.fail(instanceId, error)
      return
    }

    this.emit("update", live.record.info)
  }

  private emit(type: HostEventType, info: InstanceInfo, error?: string): void {
    for (const listener of this.listeners)
      listener({ type, info, error })
  }
}
