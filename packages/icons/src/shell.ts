import { IconBell, IconLayoutList, IconLayoutSidebarLeftCollapse, IconLayoutSidebarLeftExpand, IconStack2 } from "@tabler/icons-react"

export const shellIcons = {
  "shell.plugins": IconLayoutList,
  "shell.instances": IconStack2,
  "shell.notifications": IconBell,
  "shell.sidebar-expand": IconLayoutSidebarLeftExpand,
  "shell.sidebar-collapse": IconLayoutSidebarLeftCollapse,
} as const
