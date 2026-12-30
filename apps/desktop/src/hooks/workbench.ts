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
  const tasks = useWorkbenchStore(state => state.tasks)
  const unread = notifications.filter(item => !item.read).length
  const notificationsOpen = useWorkbenchStore(state => state.notificationsOpen)
  const peeks = useWorkbenchStore(state => state.peeks)
  const toasts = useWorkbenchStore(state => state.toasts)
  const alerts = useWorkbenchStore(state => state.alerts)
  const sidebarCollapsed = useWorkbenchStore(state => state.sidebarCollapsed)
  const toggleSidebar = useCallback(() => {
    toggleSidebarSetting()
  }, [])
  const select = useWorkbenchStore(state => state.selectTab)
  const moveTab = useWorkbenchStore(state => state.moveTab)
  const dismiss = useWorkbenchStore(state => state.dismissNotification)
  const markRead = useWorkbenchStore(state => state.markNotificationRead)
  const markAllRead = useWorkbenchStore(state => state.markAllNotificationsRead)
  const clearNotifications = useWorkbenchStore(state => state.clearNotifications)
  const setNotificationsOpen = useWorkbenchStore(state => state.setNotificationsOpen)
  const removePeek = useWorkbenchStore(state => state.removePeek)
  const removeToast = useWorkbenchStore(state => state.removeToast)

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
    tasks,
    unread,
    notificationsOpen,
    peeks,
    setNotificationsOpen,
    removePeek,
    removeToast,
    markRead,
    markAllRead,
    clearNotifications,
    toasts,
    alerts,
    sidebarCollapsed,
    toggleSidebar,
    plugins,
    open,
    close,
    select,
    moveTab,
    dismiss,
  }
}
