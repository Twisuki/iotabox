import type { PluginInfo, WidgetPlacement } from "@iotabox/types"
import type { CatalogEntry, CatalogWidget } from "../lib/catalog"
import type { PageContext } from "@/runtime/page-context"
import { DEFAULT_WIDGET_SPAN } from "@iotabox/types"
import { useCallback, useEffect } from "react"
import { removeStoreScope } from "@/runtime/host/store"
import { useHomeStore } from "@/stores/home"
import { useWorkbenchStore } from "@/stores/workbench"
import { collectWidgets, keyOf, resolveEntries } from "../lib/catalog"
import { fitSpan, MAX_PER_PLUGIN, MAX_TOTAL, newPlacement, readPlacements, writePlacements } from "../lib/config"
import { defaultPlacements } from "../lib/defaults"

function messageOf(error: unknown): string {
  return error instanceof Error
    ? error.message
    : String(error)
}

export interface HomeState {
  placements: WidgetPlacement[]
  entries: Map<string, CatalogWidget>
  catalog: CatalogEntry[]
  editing: boolean
  error: string | null
  add: (item: CatalogEntry) => void
  remove: (id: string) => void
  setSpan: (id: string, w: number, h: number) => void
  setMode: (id: string, group: string, option: string) => void
  reorder: (from: number, to: number) => void
  move: (id: string, delta: number) => void
  toggleEdit: () => void
  loadCatalog: () => Promise<void>
}

export function useHome(page: PageContext): HomeState {
  const placements = useHomeStore(state => state.placements)
  const entries = useHomeStore(state => state.entries)
  const catalog = useHomeStore(state => state.catalog)
  const editing = useHomeStore(state => state.editing)
  const loaded = useHomeStore(state => state.loaded)
  const error = useHomeStore(state => state.error)
  const plugins = useWorkbenchStore(state => state.plugins)

  useEffect(() => {
    let cancelled = false

    readPlacements(defaultPlacements)
      .then(async (next) => {
        const map = await resolveEntries(next)
        if (cancelled)
          return
        const store = useHomeStore.getState()
        store.setPlacements(() => next)
        store.setEntries(() => map)
        store.setLoaded(true)
      })
      .catch((caught: unknown) => {
        if (!cancelled)
          useHomeStore.getState().setError(messageOf(caught))
      })

    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!loaded)
      return
    writePlacements(placements)
  }, [loaded, placements])

  useEffect(() => {
    if (!loaded)
      return

    let cancelled = false
    const store = useHomeStore.getState()
    Promise.all([
      resolveEntries(store.placements),
      collectWidgets(plugins),
    ])
      .then(([map, widgets]) => {
        if (cancelled)
          return
        const current = useHomeStore.getState()
        current.setEntries(() => map)
        current.setCatalog(widgets)
      })
      .catch(() => undefined)

    return () => {
      cancelled = true
    }
  }, [loaded, plugins])

  const add = useCallback((item: CatalogEntry) => {
    const store = useHomeStore.getState()
    const current = store.placements
    if (current.length >= MAX_TOTAL) {
      page.notify({ level: "warn", title: "摆放数量到上限", body: `主页最多放 ${MAX_TOTAL} 个小组件` })
      return
    }
    if (current.filter(entry => entry.pluginId === item.pluginId).length >= MAX_PER_PLUGIN) {
      page.notify({ level: "warn", title: "该插件已放满", body: `每个插件最多 ${MAX_PER_PLUGIN} 个` })
      return
    }

    const span = fitSpan(DEFAULT_WIDGET_SPAN, item.entry.min, item.entry.max)
    store.setPlacements(list => [
      ...list,
      newPlacement(item.pluginId, item.entry.id, span),
    ])
    store.setEntries(map => new Map(map).set(keyOf(item.pluginId, item.entry.id), item.entry))
  }, [page])

  const remove = useCallback((id: string) => {
    useHomeStore.getState().setPlacements(current => current.filter(item => item.id !== id))
    removeStoreScope(`w-${id}`)
  }, [])

  const setSpan = useCallback((id: string, w: number, h: number) => {
    useHomeStore.getState().setPlacements(current => current.map(item => (item.id === id
      ? {
          ...item,
          w,
          h,
        }
      : item)))
  }, [])

  const setMode = useCallback((id: string, group: string, option: string) => {
    useHomeStore.getState().setPlacements(current => current.map(item => (item.id === id
      ? {
          ...item,
          modes: {
            ...item.modes,
            [group]: option,
          },
        }
      : item)))
  }, [])

  const reorder = useCallback((from: number, to: number) => {
    useHomeStore.getState().setPlacements((current) => {
      if (from === to || from < 0 || to < 0 || from >= current.length || to >= current.length)
        return current

      const next = [...current]
      const [moved] = next.splice(from, 1)
      if (moved === undefined)
        return current

      next.splice(to, 0, moved)
      return next
    })
  }, [])

  const move = useCallback((id: string, delta: number) => {
    useHomeStore.getState().setPlacements((current) => {
      const from = current.findIndex(item => item.id === id)
      const to = from + delta
      if (from < 0 || to < 0 || to >= current.length)
        return current

      const next = [...current]
      const [moved] = next.splice(from, 1)
      if (moved === undefined)
        return current

      next.splice(to, 0, moved)
      return next
    })
  }, [])

  const toggleEdit = useCallback(() => {
    useHomeStore.getState().setEditing(current => !current)
  }, [])

  const loadCatalog = useCallback(async () => {
    try {
      const store = useHomeStore.getState()
      const list: PluginInfo[] = await page.host.plugins()
      const [widgets, map] = await Promise.all([
        collectWidgets(list),
        resolveEntries(store.placements),
      ])
      store.setCatalog(widgets)
      store.setEntries(() => map)
    }
    catch (caught) {
      useHomeStore.getState().setError(messageOf(caught))
    }
  }, [page])

  return {
    placements,
    entries,
    catalog,
    editing,
    error,
    add,
    remove,
    setSpan,
    setMode,
    reorder,
    move,
    toggleEdit,
    loadCatalog,
  }
}
