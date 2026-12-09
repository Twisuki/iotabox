import { useCallback } from "react"
import { closeTab, openPlugin } from "@/runtime/host"
import { toggleSidebar as toggleSidebarSetting } from "@/runtime/settings"
import { useWorkbenchStore } from "@/stores/workbench"

export function useWorkbench() {
  const tabs = useWorkbenchStore(state => state.tabs)
  const activeTabId = useWorkbenchStore(state => state.activeTabId)
  const instances = useWorkbenchStore(state => state.instances)
  const plugins = useWorkbenchStore(state => state.plugins)
  const notifications = useWorkbenchStore(state => state.notifications)
  const toasts = useWorkbenchStore(state => state.toasts)
  const alerts = useWorkbenchStore(state => state.alerts)
  const sidebarCollapsed = useWorkbenchStore(state => state.sidebarCollapsed)
  const toggleSidebar = useCallback(() => {
    toggleSidebarSetting()
  }, [])
  const select = useWorkbenchStore(state => state.selectTab)
  const dismiss = useWorkbenchStore(state => state.dismissNotification)

  const open = useCallback((pluginId: string) => {
    void openPlugin(pluginId)
  }, [])

  const close = useCallback((instanceId: string) => {
    void closeTab(instanceId)
  }, [])

  return {
    tabs,
    activeTabId,
    instances,
    notifications,
    toasts,
    alerts,
    sidebarCollapsed,
    toggleSidebar,
    plugins,
    open,
    close,
    select,
    dismiss,
  }
}
