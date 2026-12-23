import type { WidgetPlacement } from "@iotabox/types"
import type { CatalogEntry, CatalogWidget } from "@/pages/home/lib/catalog"
import { create } from "zustand"

interface HomeStore {
  placements: WidgetPlacement[]
  entries: Map<string, CatalogWidget>
  catalog: CatalogEntry[]
  editing: boolean
  loaded: boolean
  error: string | null
  setPlacements: (update: (current: WidgetPlacement[]) => WidgetPlacement[]) => void
  setEntries: (update: (current: Map<string, CatalogWidget>) => Map<string, CatalogWidget>) => void
  setCatalog: (catalog: CatalogEntry[]) => void
  setEditing: (update: (current: boolean) => boolean) => void
  setLoaded: (loaded: boolean) => void
  setError: (error: string | null) => void
  setWidgetTitle: (id: string, title: string | null) => void
}

export const useHomeStore = create<HomeStore>(set => ({
  placements: [],
  entries: new Map(),
  catalog: [],
  editing: false,
  loaded: false,
  error: null,

  setPlacements: update => set(state => ({
    placements: update(state.placements),
  })),

  setEntries: update => set(state => ({
    entries: update(state.entries),
  })),

  setCatalog: catalog => set({ catalog }),

  setEditing: update => set(state => ({
    editing: update(state.editing),
  })),

  setLoaded: loaded => set({ loaded }),

  setError: error => set({ error }),

  setWidgetTitle: (id, title) => set(state => ({
    placements: state.placements.map(item => (item.id === id
      ? {
          ...item,
          title,
        }
      : item)),
  })),
}))
