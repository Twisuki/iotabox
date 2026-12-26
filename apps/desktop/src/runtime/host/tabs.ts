import type { StartResult } from "@iotabox/types"
import type { PageContext } from "../page-context"
import type { BuiltinPage } from "../pages"
import { useWorkbenchStore } from "@/stores/workbench"
import { defaultPage, pageOf } from "../pages"
import { nextId } from "./state"

interface ClosedTab {
  kind: "plugin" | "page"
  pluginId?: string
  pageId?: string
  args?: unknown
}

const CLOSED_TAB_LIMIT = 10

export interface TabsDeps {
  start: (pluginId: string, args?: unknown) => Promise<StartResult>
  stop: (instanceId: string) => Promise<unknown>
  argsOf: (instanceId: string) => unknown
  pageContext: PageContext
  notifyError: (title: string, body: string) => void
}

/** 关闭前的确认门闩, 由插件通过 ctx.ui.guard 注册 */
export const uiGuards = new Map<string, () => boolean | Promise<boolean>>()

export function createTabs(deps: TabsDeps) {
  const closedTabs: ClosedTab[] = []

  function tabOf(owner: { pluginId: string } | null, id: string): { kind: "plugin" | "page", pluginId?: string } | null {
    const tab = useWorkbenchStore.getState().tabs.find(item => item.id === id)
    if (tab === undefined)
      return null
    if (owner === null)
      return tab
    if (tab.kind !== "plugin" || tab.pluginId !== owner.pluginId)
      return null
    return tab
  }

  function rememberClosed(entry: ClosedTab): void {
    closedTabs.push(entry)
    if (closedTabs.length > CLOSED_TAB_LIMIT)
      closedTabs.shift()
  }

  function openPage(pageId: string): void {
    const page = pageOf(pageId)
    if (page === undefined)
      return

    const state = useWorkbenchStore.getState()
    if (page.singleton === true) {
      const existing = state.tabs.find(tab => tab.kind === "page" && tab.pageId === pageId)
      if (existing !== undefined) {
        state.selectTab(existing.id)
        return
      }
    }

    const id = page.singleton === true
      ? pageId
      : nextId(pageId)
    state.addTab({
      kind: "page",
      id,
      pageId,
      title: page.title,
      badge: null,
      icon: page.icon,
    })
  }

  async function openPlugin(pluginId: string, replaceTabId?: string): Promise<void> {
    try {
      const result = await deps.start(pluginId)
      const state = useWorkbenchStore.getState()
      const reusable = result.reused && state.tabs.some(tab => tab.id === result.instanceId)
      if (reusable)
        state.selectTab(result.instanceId)

      if (replaceTabId === undefined || !state.tabs.some(tab => tab.id === replaceTabId))
        return

      if (!reusable && state.tabs.some(tab => tab.id === result.instanceId))
        state.replaceTab(replaceTabId, result.instanceId)
      else
        state.removeTab(replaceTabId)
    }
    catch (error) {
      deps.notifyError("启动失败", error instanceof Error
        ? error.message
        : String(error))
    }
  }

  function getPageView(pageId: string): { page: PageContext, component: BuiltinPage["component"] } | undefined {
    const page = pageOf(pageId)
    if (page === undefined)
      return undefined
    return { page: deps.pageContext, component: page.component }
  }

  async function reopenClosedTab(): Promise<void> {
    const entry = closedTabs.pop()
    if (entry === undefined)
      return

    if (entry.kind === "page") {
      if (entry.pageId !== undefined)
        openPage(entry.pageId)
      return
    }

    if (entry.pluginId === undefined)
      return

    try {
      await deps.start(entry.pluginId, entry.args)
    }
    catch (error) {
      deps.notifyError("重新打开失败", error instanceof Error
        ? error.message
        : String(error))
    }
  }

  /** 标签栏空了就补上默认页 */
  function ensureDefault(): void {
    if (useWorkbenchStore.getState().tabs.length > 0)
      return

    const page = defaultPage()
    if (page !== undefined)
      openPage(page.id)
  }

  async function closeTab(tabId: string): Promise<void> {
    const state = useWorkbenchStore.getState()
    const tab = state.tabs.find(item => item.id === tabId)

    if (tab?.kind === "page") {
      rememberClosed({ kind: "page", pageId: tab.pageId })
      useWorkbenchStore.getState().removeTab(tabId)
      return
    }

    const guard = uiGuards.get(tabId)
    if (guard !== undefined) {
      const allowed = await Promise.resolve(guard()).catch(() => false)
      if (!allowed)
        return
    }

    if (tab?.kind === "plugin") {
      rememberClosed({
        kind: "plugin",
        pluginId: tab.pluginId,
        args: deps.argsOf(tabId),
      })
    }

    uiGuards.delete(tabId)
    try {
      await deps.stop(tabId)
    }
    catch {
      useWorkbenchStore.getState().removeTab(tabId)
      useWorkbenchStore.getState().removeInstance(tabId)
    }
  }

  async function reloadTab(tabId: string): Promise<void> {
    const state = useWorkbenchStore.getState()
    const index = state.tabs.findIndex(item => item.id === tabId)
    const tab = state.tabs[index]
    if (tab?.kind !== "plugin")
      return

    const pluginId = tab.pluginId
    const args = deps.argsOf(tabId)

    await closeTab(tabId)
    if (useWorkbenchStore.getState().tabs.some(item => item.id === tabId))
      return

    try {
      const result = await deps.start(pluginId, args)
      const next = useWorkbenchStore.getState()
      if (next.tabs.some(item => item.id === result.instanceId))
        next.moveTab(result.instanceId, index)
    }
    catch (error) {
      deps.notifyError("重启标签失败", error instanceof Error
        ? error.message
        : String(error))
    }
  }

  return {
    tabOf,
    ensureDefault,
    openPage,
    openPlugin,
    closeTab,
    reopenClosedTab,
    reloadTab,
    getPageView,
  }
}

export type Tabs = ReturnType<typeof createTabs>
