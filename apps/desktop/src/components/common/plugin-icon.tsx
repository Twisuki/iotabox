import type { ReactNode } from "react"
import {
  IconBug,
  IconHome,
  IconPuzzle,
  IconRocket,
  IconSettings,
} from "@tabler/icons-react"

export interface PluginIconProps {
  className?: string
}

export function pluginIcon(name: string | null | undefined, props: PluginIconProps = {}): ReactNode {
  switch (name) {
    case "bug":
      return <IconBug {...props} />
    case "house":
      return <IconHome {...props} />
    case "rocket":
      return <IconRocket {...props} />
    case "settings":
      return <IconSettings {...props} />
    default:
      return <IconPuzzle {...props} />
  }
}
