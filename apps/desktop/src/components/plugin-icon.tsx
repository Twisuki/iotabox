import type { IconComponent } from "@iotabox/icons"
import type { ReactNode } from "react"
import { Icon } from "@iotabox/icons"
import { createElement } from "react"
import { usePluginIcon } from "@/hooks/plugin-icon"

/** 优先渲染插件自带的图标组件, 否则按图标名回落宿主图标集 */
export function PluginIcon({ pluginId, name, className }: Readonly<{
  pluginId?: string
  name?: string | null
  className?: string
}>): ReactNode {
  const icon = usePluginIcon(pluginId)
  if (icon !== undefined)
    return createElement(icon as unknown as IconComponent, { className })
  return <Icon name={name} className={className} />
}
