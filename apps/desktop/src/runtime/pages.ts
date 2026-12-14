import type { ReactNode } from "react"
import type { PageContext } from "./page-context"
import { AgentPage } from "@/pages/agent"
import { HomePage } from "@/pages/home"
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
    id: "home",
    title: "主页",
    icon: "plugin.house",
    singleton: true,
    fallback: true,
    component: HomePage,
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

/** 空标签页时默认打开的页面 */
export function fallbackPage(): BuiltinPage | undefined {
  return builtinPages.find(page => page.fallback === true)
}
