import type { PluginInfo, WidgetEntry, WidgetPlacement, WidgetSize } from "@iotabox/types"
import type { CatalogEntry } from "../lib/catalog"
import type { PageContext } from "@/runtime/page-context"
import { DEFAULT_WIDGET_SIZE } from "@iotabox/types"
import { useCallback, useEffect, useRef, useState } from "react"
import { collectWidgets, keyOf, resolveEntries } from "../lib/catalog"
import { MAX_PER_PLUGIN, MAX_TOTAL, newPlacement, readPlacements, writePlacements } from "../lib/config"
import { defaultPlacements } from "../lib/defaults"

function messageOf(error: unknown): string {
  return error instanceof Error
    ? error.message
    : String(error)
}

export interface HomeState {
  placements: WidgetPlacement[]
  entries: Map<string, WidgetEntry>
  catalog: CatalogEntry[]
  editing: boolean
  error: string | null
  add: (item: CatalogEntry) => void
  remove: (id: string) => void
  resize: (id: string, size: WidgetSize) => void
  setMode: (id: string, group: string, option: string) => void
  reorder: (from: number, to: number) => void
  move: (id: string, delta: number) => void
  toggleEdit: () => void
  loadCatalog: () => Promise<void>
}

export function useHome(page: PageContext): HomeState {
  const [placements, setPlacements] = useState<WidgetPlacement[]>([])
  const [entries, setEntries] = useState<Map<string, WidgetEntry>>(() => new Map())
  const [catalog, setCatalog] = useState<CatalogEntry[]>([])
  const [editing, setEditing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const loadedRef = useRef(false)

  useEffect(() => {
    let cancelled = false

    readPlacements(defaultPlacements)
      .then(async (next) => {
        const map = await resolveEntries(next)
        if (cancelled)
          return
        setPlacements(next)
        setEntries(map)
        loadedRef.current = true
      })
      .catch((caught: unknown) => {
        if (!cancelled)
          setError(messageOf(caught))
      })

    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!loadedRef.current)
      return
    writePlacements(placements)
  }, [placements])

  const add = useCallback((item: CatalogEntry) => {
    if (placements.length >= MAX_TOTAL) {
      page.notify({ level: "warn", title: "摆放数量到上限", body: `主页最多放 ${MAX_TOTAL} 个小组件` })
      return
    }
    if (placements.filter(entry => entry.pluginId === item.pluginId).length >= MAX_PER_PLUGIN) {
      page.notify({ level: "warn", title: "该插件已放满", body: `每个插件最多 ${MAX_PER_PLUGIN} 个` })
      return
    }

    const size = item.entry.sizes[0] ?? DEFAULT_WIDGET_SIZE
    setPlacements(current => [
      ...current,
      newPlacement(item.pluginId, item.entry.id, size),
    ])
    setEntries(current => new Map(current).set(keyOf(item.pluginId, item.entry.id), item.entry))
  }, [page, placements])

  const remove = useCallback((id: string) => {
    setPlacements(current => current.filter(item => item.id !== id))
  }, [])

  const resize = useCallback((id: string, size: WidgetSize) => {
    setPlacements(current => current.map(item => item.id === id
      ? { ...item, size }
      : item))
  }, [])

  const setMode = useCallback((id: string, group: string, option: string) => {
    setPlacements(current => current.map(item => item.id === id
      ? {
          ...item,
          modes: {
            ...item.modes,
            [group]: option,
          },
        }
      : item))
  }, [])

  const reorder = useCallback((from: number, to: number) => {
    setPlacements((current) => {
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
    setPlacements((current) => {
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
    setEditing(current => !current)
  }, [])

  const loadCatalog = useCallback(async () => {
    try {
      const plugins: PluginInfo[] = await page.host.plugins()
      setCatalog(await collectWidgets(plugins))
    }
    catch (caught) {
      setError(messageOf(caught))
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
    resize,
    setMode,
    reorder,
    move,
    toggleEdit,
    loadCatalog,
  }
}
