import type { InstanceState, InstanceSurface, NotificationLevel, PluginInfo, PluginManifest, TaskProgress } from "@iotabox/types"
import { create } from "zustand"

export interface TabBase {
  id: string
  title: string
  badge: string | null
  icon: string | null
}

export interface PluginTabView extends TabBase {
  kind: "plugin"
  pluginId: string
}

export interface PageTabView extends TabBase {
  kind: "page"
  pageId: string
}

export type TabView = PluginTabView | PageTabView

export interface TabPatch {
  title?: string
  badge?: string | null
  icon?: string | null
}

export interface InstanceView {
  instanceId: string
  pluginId: string
  state: InstanceState
  hasTab: boolean
  surface: InstanceSurface
  widgetId: string | null
}

export interface NotificationView {
  id: string
  level: NotificationLevel
  title: string
  body?: string
  read: boolean
  createdAt: number
}

export type TaskPhase = "live" | "closing" | "done" | "failed"

export interface TaskView {
  id: string
  instanceId: string
  title: string
  detail: string | null
  progress: TaskProgress | null
  phase: TaskPhase
  createdAt: number
}

export interface ToastView {
  id: string
  text: string
}

export interface PeekView {
  id: string
  level: NotificationLevel
  title: string
  body?: string
}

export interface AlertView {
  id: string
  title: string
  body?: string
  confirmText: string
  cancelText: string
  danger: boolean
}

export interface InstallPickRequest {
  phase: "picking"
}

export interface ImportConfirmRequest {
  phase: "confirm"
  variant: "import"
  dir: string
  manifest: PluginManifest
}

export interface AgentInstallConfirmRequest {
  phase: "confirm"
  variant: "install"
  /** 安装请求 id, 用于把弹窗结果回传给发起方 */
  id: string
  /** 目标插件已安装时为更新 */
  action: "install" | "update"
  dir: string
  manifest: PluginManifest
}

export type InstallConfirmRequest = ImportConfirmRequest | AgentInstallConfirmRequest

export type InstallRequest = InstallPickRequest | InstallConfirmRequest

interface WorkbenchStore {
  tabs: TabView[]
  activeTabId: string | null
  sidebarCollapsed: boolean
  instances: InstanceView[]
  plugins: PluginInfo[]
  installRequest: InstallRequest | null
  notifications: NotificationView[]
  tasks: TaskView[]
  notificationsOpen: boolean
  peeks: PeekView[]
  toasts: ToastView[]
  alerts: AlertView[]
  setSidebarCollapsed: (collapsed: boolean) => void
  addTab: (tab: TabView) => void
  updateTab: (id: string, patch: TabPatch) => void
  removeTab: (id: string) => void
  moveTab: (id: string, index: number) => void
  replaceTab: (id: string, nextId: string) => void
  selectTab: (id: string) => void
  upsertInstance: (view: InstanceView) => void
  removeInstance: (instanceId: string) => void
  setPlugins: (plugins: PluginInfo[]) => void
  setInstallRequest: (request: InstallRequest | null) => void
  upsertTask: (view: TaskView) => void
  patchTask: (id: string, patch: Partial<Pick<TaskView, "detail" | "phase" | "progress" | "title">>) => void
  removeTask: (id: string) => void
  pushNotification: (view: Omit<NotificationView, "read" | "createdAt">) => void
  markNotificationRead: (id: string) => void
  markAllNotificationsRead: () => void
  dismissNotification: (id: string) => void
  clearNotifications: () => void
  setNotificationsOpen: (open: boolean) => void
  pushPeek: (view: PeekView) => void
  removePeek: (id: string) => void
  pushToast: (view: ToastView) => void
  removeToast: (id: string) => void
  pushAlert: (view: AlertView) => void
  removeAlert: (id: string) => void
}

export const useWorkbenchStore = create<WorkbenchStore>(set => ({
  tabs: [],
  activeTabId: null,
  sidebarCollapsed: false,
  instances: [],
  plugins: [],
  installRequest: null,
  notifications: [],
  tasks: [],
  notificationsOpen: false,
  peeks: [],
  toasts: [],
  alerts: [],

  setSidebarCollapsed: collapsed => set({ sidebarCollapsed: collapsed }),

  addTab: tab => set((state) => {
    if (state.tabs.some(item => item.id === tab.id))
      return { activeTabId: tab.id }
    return {
      tabs: [...state.tabs, tab],
      activeTabId: tab.id,
    }
  }),

  updateTab: (id, patch) => set(state => ({
    tabs: state.tabs.map(tab => (tab.id === id
      ? {
          ...tab,
          ...patch,
        }
      : tab)),
  })),

  removeTab: id => set((state) => {
    const tabs = state.tabs.filter(tab => tab.id !== id)
    const activeTabId = state.activeTabId === id
      ? (tabs.at(-1)?.id ?? null)
      : state.activeTabId
    return { tabs, activeTabId }
  }),

  moveTab: (id, index) => set((state) => {
    const current = state.tabs.findIndex(tab => tab.id === id)
    if (current < 0)
      return {}
    const target = Math.min(Math.max(index, 0), state.tabs.length - 1)
    if (current === target)
      return {}
    const tabs = [...state.tabs]
    const [tab] = tabs.splice(current, 1)
    if (tab === undefined)
      return {}
    tabs.splice(target, 0, tab)
    return { tabs }
  }),

  replaceTab: (id, nextId) => set((state) => {
    const oldIndex = state.tabs.findIndex(tab => tab.id === id)
    const next = state.tabs.find(tab => tab.id === nextId)
    if (oldIndex < 0 || next === undefined)
      return {}
    const insertAt = state.tabs.slice(0, oldIndex).filter(tab => tab.id !== nextId).length
    const tabs = state.tabs.filter(tab => tab.id !== id && tab.id !== nextId)
    tabs.splice(insertAt, 0, next)
    return { tabs, activeTabId: nextId }
  }),

  selectTab: id => set({ activeTabId: id }),

  upsertInstance: view => set((state) => {
    const exists = state.instances.some(item => item.instanceId === view.instanceId)
    const instances = exists
      ? state.instances.map(item => (item.instanceId === view.instanceId
          ? view
          : item))
      : [...state.instances, view]
    return { instances }
  }),

  removeInstance: instanceId => set(state => ({
    instances: state.instances.filter(item => item.instanceId !== instanceId),
  })),

  setPlugins: plugins => set({ plugins }),

  setInstallRequest: installRequest => set({ installRequest }),

  upsertTask: view => set((state) => {
    const exists = state.tasks.some(item => item.id === view.id)
    return {
      tasks: exists
        ? state.tasks.map(item => (item.id === view.id
            ? {
                ...item,
                ...view,
              }
            : item))
        : [view, ...state.tasks],
    }
  }),

  patchTask: (id, patch) => set(state => ({
    tasks: state.tasks.map(item => (item.id === id
      ? {
          ...item,
          ...patch,
        }
      : item)),
  })),

  removeTask: id => set(state => ({
    tasks: state.tasks.filter(item => item.id !== id),
  })),

  pushNotification: view => set(state => ({
    notifications: [
      {
        ...view,
        read: false,
        createdAt: Date.now(),
      },
      ...state.notifications,
    ].slice(0, 50),
  })),

  markNotificationRead: id => set(state => ({
    notifications: state.notifications.map(item => (item.id === id
      ? {
          ...item,
          read: true,
        }
      : item)),
  })),

  markAllNotificationsRead: () => set(state => ({
    notifications: state.notifications.map(item => (item.read
      ? item
      : {
          ...item,
          read: true,
        })),
  })),

  dismissNotification: id => set(state => ({
    notifications: state.notifications.filter(item => item.id !== id),
    peeks: state.peeks.filter(item => item.id !== id),
  })),

  clearNotifications: () => set({
    notifications: [],
    peeks: [],
  }),

  setNotificationsOpen: open => set(open
    ? {
        notificationsOpen: true,
        peeks: [],
      }
    : { notificationsOpen: false }),

  pushPeek: view => set(state => ({
    peeks: [...state.peeks, view].slice(-3),
  })),

  removePeek: id => set(state => ({
    peeks: state.peeks.filter(item => item.id !== id),
  })),

  pushToast: view => set(state => ({
    toasts: [...state.toasts, view].slice(-4),
  })),

  removeToast: id => set(state => ({
    toasts: state.toasts.filter(item => item.id !== id),
  })),

  pushAlert: view => set(state => ({
    alerts: [...state.alerts, view],
  })),

  removeAlert: id => set(state => ({
    alerts: state.alerts.filter(item => item.id !== id),
  })),
}))
