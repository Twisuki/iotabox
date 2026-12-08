import type { ReactNode } from "react"
import { IconBug, IconHome, IconPuzzle, IconRocket, IconSettings } from "@tabler/icons-react"

const iconMap = {
  bug: IconBug,
  house: IconHome,
  puzzle: IconPuzzle,
  rocket: IconRocket,
  settings: IconSettings,
}

export type PluginIconName = keyof typeof iconMap

export function pluginIcon(name: string | null | undefined): ReactNode {
  const Icon = iconMap[name as PluginIconName] ?? IconPuzzle
  return <Icon />
}
