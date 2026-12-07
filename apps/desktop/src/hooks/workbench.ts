import { useCallback } from "react"
import { closeTab, listPlugins, openPlugin } from "@/runtime/host"
import { useWorkbenchStore } from "@/stores/workbench"

export function useWorkbench() {
  const tabs = useWorkbenchStore(state => state.tabs)
  const activeTabId = useWorkbenchStore(state => state.activeTabId)
  const instances = useWorkbenchStore(state => state.instances)
  const notifications = useWorkbenchStore(state => state.notifications)
  const toasts = useWorkbenchStore(state => state.toasts)
  const alerts = useWorkbenchStore(state => state.alerts)
  const sidebarCollapsed = useWorkbenchStore(state => state.sidebarCollapsed)
  const toggleSidebar = useWorkbenchStore(state => state.toggleSidebar)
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
    plugins: listPlugins(),
    open,
    close,
    select,
    dismiss,
  }
}
