import type { Context, PluginInfo } from "@iotabox/types"
import type { LibraryConfig, LibraryGroup } from "../config"
import { useCallback, useEffect, useRef, useState } from "react"
import { assignPlugin, CONFIG_STORE_KEY, createGroup, deleteGroup, moveGroup, normalizeConfig, renameGroup, setDefaultGroup } from "../config"

const LOCK_MS = 400

function messageOf(error: unknown): string {
  return error instanceof Error
    ? error.message
    : String(error)
}

async function notifyError(ctx: Context, title: string, error: unknown): Promise<void> {
  await ctx.notify({
    level: "error",
    title,
    body: messageOf(error),
  })
}

export interface LibraryState {
  config: LibraryConfig | null
  catalog: PluginInfo[] | null
  locked: boolean
  error: string | null
  reload: () => Promise<void>
  launch: (pluginId: string) => void
  createGroup: () => void
  removeGroup: (group: LibraryGroup) => Promise<void>
  moveGroup: (groupId: string, delta: number) => void
  renameGroup: (groupId: string, name: string) => void
  setDefaultGroup: (groupId: string) => void
  assign: (pluginId: string, groupId: string) => void
}

export function useLibraryConfig(ctx: Context): LibraryState {
  const [config, setConfig] = useState<LibraryConfig | null>(null)
  const [catalog, setCatalog] = useState<PluginInfo[] | null>(null)
  const [locked, setLocked] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const latestConfigRef = useRef<LibraryConfig | null>(null)
  const lockTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pendingScrollRef = useRef<string | null>(null)

  const applySnapshot = useCallback((value: unknown): LibraryConfig => {
    const next = normalizeConfig(value)
    latestConfigRef.current = next
    setConfig(next)
    return next
  }, [])

  const reload = useCallback(async (): Promise<void> => {
    try {
      const [stored, plugins] = await Promise.all([
        ctx.store.plugin.get<unknown>(CONFIG_STORE_KEY),
        ctx.registry.plugins(),
      ])
      const next = applySnapshot(stored)

      if (JSON.stringify(next) !== JSON.stringify(stored)) {
        await ctx.store.plugin.set(CONFIG_STORE_KEY, next).catch((caught: unknown) => notifyError(ctx, "初始化插件库配置失败", caught))
      }

      setCatalog(plugins)
      setError(null)
    }
    catch (caught) {
      setError(messageOf(caught))
      await notifyError(ctx, "加载插件库失败", caught)
    }
  }, [ctx, applySnapshot])

  const commit = useCallback((update: (current: LibraryConfig) => LibraryConfig): void => {
    const current = latestConfigRef.current
    if (current === null)
      return

    void ctx.store.plugin.set(CONFIG_STORE_KEY, update(current))
      .catch((caught: unknown) => notifyError(ctx, "保存插件库配置失败", caught))
  }, [ctx])

  useEffect(() => {
    let active = true

    const stop = ctx.store.plugin.watch(CONFIG_STORE_KEY, (value) => {
      if (active)
        applySnapshot(value)
    })

    void reload()

    return () => {
      active = false
      stop()
    }
  }, [ctx, reload, applySnapshot])

  useEffect(() => {
    const groupId = pendingScrollRef.current
    if (groupId === null)
      return

    pendingScrollRef.current = null
    document.querySelector(`[data-group-id="${groupId}"]`)?.scrollIntoView({ block: "nearest" })
  }, [config])

  useEffect(() => () => {
    if (lockTimerRef.current !== null)
      clearTimeout(lockTimerRef.current)
  }, [])

  const launch = useCallback((pluginId: string): void => {
    void ctx.instances.start(pluginId).catch((caught: unknown) => notifyError(ctx, "启动失败", caught))
  }, [ctx])

  const move = useCallback((groupId: string, delta: number): void => {
    setLocked(true)
    if (lockTimerRef.current !== null)
      clearTimeout(lockTimerRef.current)
    lockTimerRef.current = setTimeout(setLocked, LOCK_MS, false)

    commit(current => moveGroup(current, groupId, delta))
  }, [commit])

  const create = useCallback((): void => {
    const current = latestConfigRef.current
    if (current === null)
      return

    const next = createGroup(current)
    pendingScrollRef.current = next.groups.at(-1)?.id ?? null
    commit(() => next)
  }, [commit])

  const remove = useCallback(async (group: LibraryGroup): Promise<void> => {
    const confirmed = await ctx.alert({
      level: "warn",
      title: `删除分组 ${group.name}`,
      body: "组内插件会回到默认分组",
      danger: true,
    })
    if (confirmed)
      commit(current => deleteGroup(current, group.id))
  }, [ctx, commit])

  return {
    config,
    catalog,
    locked,
    error,
    reload,
    launch,
    createGroup: create,
    removeGroup: remove,
    moveGroup: move,
    renameGroup: (groupId, name) => commit(current => renameGroup(current, groupId, name)),
    setDefaultGroup: groupId => commit(current => setDefaultGroup(current, groupId)),
    assign: (pluginId, groupId) => commit(current => assignPlugin(current, pluginId, groupId)),
  }
}
