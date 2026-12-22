import type { IconComponent } from "@iotabox/types"
import { create } from "zustand"

interface PluginIconStore {
  icons: Record<string, IconComponent>
  setPluginIcon: (pluginId: string, icon: IconComponent) => void
  clearPluginIcon: (pluginId: string) => void
}

export const usePluginIconStore = create<PluginIconStore>(set => ({
  icons: {},
  setPluginIcon: (pluginId, icon) => set(state => ({
    icons: {
      ...state.icons,
      [pluginId]: icon,
    },
  })),
  clearPluginIcon: pluginId => set((state) => {
    if (!(pluginId in state.icons))
      return state
    const icons = { ...state.icons }
    delete icons[pluginId]
    return { icons }
  }),
}))
