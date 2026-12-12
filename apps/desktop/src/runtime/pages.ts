import type { ReactNode } from "react"
import type { PageContext } from "./page-context"
import { AgentPage } from "@/pages/agent"
import { NewTabPage } from "@/pages/new-tab"
import { SettingsPage } from "@/pages/settings"

export interface BuiltinPage {
  id: string
  title: string
  icon: string
  singleton?: boolean
  fallback?: boolean
  component: (props: { page: PageContext }) => ReactNode
}

export const builtinPages: BuiltinPage[] = [
  {
    id: "new-tab",
    title: "新标签页",
    icon: "plugin.puzzle",
    fallback: true,
    component: NewTabPage,
  },
  {
    id: "agent",
    title: "Agent",
    icon: "content.message",
    singleton: true,
    component: AgentPage,
  },
  {
    id: "settings",
    title: "设置",
    icon: "plugin.settings",
    singleton: true,
    component: SettingsPage,
  },
]

export function pageOf(id: string): BuiltinPage | undefined {
  return builtinPages.find(page => page.id === id)
}
