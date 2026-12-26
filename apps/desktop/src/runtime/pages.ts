import type { ReactNode } from "react"
import type { PageContext } from "./page-context"
import { AgentPage } from "@/pages/agent"
import { HomePage } from "@/pages/home"
import { InstanceManagerPage } from "@/pages/instances"
import { NewTabPage } from "@/pages/new-tab"
import { PluginManagerPage } from "@/pages/plugins"
import { SettingsPage } from "@/pages/settings"
import { defaultPageId } from "./settings"

export interface BuiltinPage {
  id: string
  title: string
  icon: string
  singleton?: boolean
  component: (props: { page: PageContext }) => ReactNode
}

export const builtinPages: BuiltinPage[] = [
  {
    id: "new-tab",
    title: "新标签页",
    icon: "action.plus",
    component: NewTabPage,
  },
  {
    id: "home",
    title: "主页",
    icon: "plugin.house",
    singleton: true,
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
    id: "plugins",
    title: "插件",
    icon: "shell.plugins",
    singleton: true,
    component: PluginManagerPage,
  },
  {
    id: "instances",
    title: "实例",
    icon: "shell.instances",
    singleton: true,
    component: InstanceManagerPage,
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

/** 当前设置的默认页 */
export function defaultPage(): BuiltinPage | undefined {
  return pageOf(defaultPageId())
}
