import type { IconComponent } from "@iotabox/types"
import { usePluginIconStore } from "@/stores/plugin-icon"

/** 读取插件定义提供的图标组件, 未载入定义时返回 undefined */
export function usePluginIcon(pluginId: string | undefined): IconComponent | undefined {
  return usePluginIconStore(state => pluginId === undefined
    ? undefined
    : state.icons[pluginId])
}
