import type { NewTabConfig, NewTabGroup } from "../lib"
import type { PageContext } from "@/runtime/page-context"
import { useCallback, useEffect, useRef, useState } from "react"
import { openPlugin } from "@/runtime/host"
import { useWorkbenchStore } from "@/stores/workbench"
import { assignPlugin, createGroup, deleteGroup, moveGroup, pushRecent, readConfig, RECENT_LIMIT, renameGroup, setDefaultGroup, writeConfig } from "../lib"

const LOCK_MS = 400

function messageOf(error: unknown): string {
  return error instanceof Error
    ? error.message
    : String(error)
}

export interface NewTabState {
  config: NewTabConfig | null
  locked: boolean
  error: string | null
  reload: () => Promise<void>
  launch: (pluginId: string) => void
  createGroup: () => void
  removeGroup: (group: NewTabGroup) => Promise<void>
  moveGroup: (groupId: string, delta: number) => void
  renameGroup: (groupId: string, name: string) => void
  setDefaultGroup: (groupId: string) => void
  assign: (pluginId: string, groupId: string) => void
  removeRecent: (pluginId: string) => void
}

export function useNewTab(page: PageContext): NewTabState {
  const [config, setConfig] = useState<NewTabConfig | null>(null)
  const [locked, setLocked] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const latestRef = useRef<NewTabConfig | null>(null)
  const lockTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const apply = useCallback((next: NewTabConfig): void => {
    latestRef.current = next
    setConfig(next)
  }, [])

  const reload = useCallback(async (): Promise<void> => {
    try {
      apply(await readConfig())
      setError(null)
    }
    catch (caught) {
      setError(messageOf(caught))
    }
  }, [apply])

  const commit = useCallback((update: (current: NewTabConfig) => NewTabConfig): void => {
    const current = latestRef.current
    if (current === null)
      return

    const next = update(current)
    apply(next)
    void writeConfig(next).catch((caught: unknown) => {
      void page.notify({
        level: "error",
        title: "保存新标签页配置失败",
        body: messageOf(caught),
      })
    })
  }, [apply, page])

  useEffect(() => {
    void reload()
  }, [reload])

  useEffect(() => () => {
    if (lockTimerRef.current !== null)
      clearTimeout(lockTimerRef.current)
  }, [])

  const launch = useCallback((pluginId: string): void => {
    const state = useWorkbenchStore.getState()
    const active = state.tabs.find(tab => tab.id === state.activeTabId)
    const replaceTabId = active?.kind === "page" && active.pageId === "new-tab"
      ? active.id
      : undefined
    commit(current => pushRecent(current, pluginId, RECENT_LIMIT))
    void openPlugin(pluginId, replaceTabId)
  }, [commit])

  const move = useCallback((groupId: string, delta: number): void => {
    setLocked(true)
    if (lockTimerRef.current !== null)
      clearTimeout(lockTimerRef.current)
    lockTimerRef.current = setTimeout(setLocked, LOCK_MS, false)
    commit(current => moveGroup(current, groupId, delta))
  }, [commit])

  const create = useCallback((): void => {
    commit(current => createGroup(current))
  }, [commit])

  const remove = useCallback(async (group: NewTabGroup): Promise<void> => {
    const confirmed = await page.alert({
      level: "warn",
      title: `删除分组 ${group.name}`,
      body: "组内插件会回到默认分组",
      danger: true,
    })
    if (confirmed)
      commit(current => deleteGroup(current, group.id))
  }, [commit, page])

  return {
    config,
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
    removeRecent: (pluginId) => {
      commit(current => ({
        ...current,
        recent: current.recent.filter(id => id !== pluginId),
      }))
    },
  }
}
