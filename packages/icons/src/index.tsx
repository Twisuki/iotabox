import type { ComponentType, ReactNode } from "react"
import { createElement } from "react"
import { actionIcons } from "./action"
import { brandIcons } from "./brand"
import { contentIcons } from "./content"
import { navIcons } from "./nav"
import { pluginIcons } from "./plugin"
import { shellIcons } from "./shell"
import { stateIcons } from "./state"
import { windowIcons } from "./window"

const ICONS = {
  ...brandIcons,
  ...pluginIcons,
  ...shellIcons,
  ...navIcons,
  ...windowIcons,
  ...actionIcons,
  ...stateIcons,
  ...contentIcons,
}

export type IconName = keyof typeof ICONS
export type IconComponent = ComponentType<{ className?: string }>

export const DEFAULT_ICON: IconName = "plugin.puzzle"

export const ICON_NAMES = Object.keys(ICONS) as IconName[]

export function isIconName(name: string): name is IconName {
  return name in ICONS
}

export function resolveIcon(name: string | null | undefined): IconComponent {
  const key = name ?? DEFAULT_ICON
  return (ICONS as Record<string, IconComponent>)[key] ?? ICONS[DEFAULT_ICON]
}

export function Icon({ name, className }: Readonly<{ name: string | null | undefined, className?: string }>): ReactNode {
  return createElement(resolveIcon(name), { className })
}
