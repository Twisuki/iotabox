import type { AlertOptions, NotificationLevel, NotifyHandle, NotifyOptions, PluginManifest, ToastHandle, ToastOptions } from "@iotabox/types"
import { useWorkbenchStore } from "@/stores/workbench"
import { nextId } from "./state"

const PEEK_DURATION = 6000

const pendingAlerts = new Map<string, (value: boolean) => void>()
const pendingInstalls = new Map<string, (value: boolean) => void>()

export function pushNotification(level: NotificationLevel, title: string, body?: string): string {
  const id = nextId("notice")
  useWorkbenchStore.getState().pushNotification({ id, level, title, body })
  return id
}

function dismissNotification(id: string): void {
  useWorkbenchStore.getState().dismissNotification(id)
}

export const notifications = {
  toast: (opts: ToastOptions): ToastHandle => {
    const id = nextId("toast")
    const remove = (): void => {
      useWorkbenchStore.getState().removeToast(id)
    }

    useWorkbenchStore.getState().pushToast({
      id,
      level: opts.level ?? "info",
      title: opts.title,
      body: opts.body,
    })

    const timer = setTimeout(remove, opts.timeout ?? 3000)
    return {
      dismiss: () => {
        clearTimeout(timer)
        remove()
      },
    }
  },
  notify: (opts: NotifyOptions): NotifyHandle => {
    const level = opts.level ?? "info"
    const id = pushNotification(level, opts.title, opts.body)

    if (opts.silent !== true && !useWorkbenchStore.getState().notificationsOpen) {
      useWorkbenchStore.getState().pushPeek({
        id,
        level,
        title: opts.title,
        body: opts.body,
      })
      setTimeout(() => {
        useWorkbenchStore.getState().removePeek(id)
      }, PEEK_DURATION)
    }

    return {
      id,
      dismiss: () => dismissNotification(id),
    }
  },
  alert: (opts: AlertOptions): Promise<boolean> => new Promise<boolean>((resolve) => {
    const id = nextId("alert")
    pendingAlerts.set(id, resolve)
    useWorkbenchStore.getState().pushAlert({
      id,
      title: opts.title,
      body: opts.body,
      confirmText: opts.confirmText ?? "确定",
      cancelText: opts.cancelText ?? "取消",
      danger: opts.danger === true,
    })
  }),
}

export function toastHost(level: NotificationLevel, title: string, body?: string): void {
  notifications.toast({ level, title, body })
}

export function notifHost(level: NotificationLevel, title: string, body?: string): void {
  void notifications.notify({ level, title, body })
}

export function confirmHost(input: { title: string, body?: string, confirmText?: string, cancelText?: string, danger?: boolean }): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    const id = nextId("alert")
    pendingAlerts.set(id, resolve)
    useWorkbenchStore.getState().pushAlert({
      id,
      title: input.title,
      body: input.body,
      confirmText: input.confirmText ?? "确定",
      cancelText: input.cancelText ?? "取消",
      danger: input.danger === true,
    })
  })
}

export function resolveAlert(id: string, confirmed: boolean): void {
  const resolve = pendingAlerts.get(id)
  if (resolve === undefined)
    return

  pendingAlerts.delete(id)
  useWorkbenchStore.getState().removeAlert(id)
  resolve(confirmed)
}

/** 回传 agent 安装弹窗的结果 */
export function settlePluginInstall(id: string, accepted: boolean): void {
  const resolve = pendingInstalls.get(id)
  if (resolve === undefined)
    return

  pendingInstalls.delete(id)
  useWorkbenchStore.getState().setInstallRequest(null)
  resolve(accepted)
}

/** 用与导入相同的弹窗请求用户确认安装, 附上清单与申请的能力 */
export function confirmPluginInstall(input: { dir: string, manifest: PluginManifest, action: "install" | "update" }): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    const id = nextId("install")
    pendingInstalls.set(id, resolve)
    useWorkbenchStore.getState().setInstallRequest({
      phase: "confirm",
      variant: "install",
      id,
      action: input.action,
      dir: input.dir,
      manifest: input.manifest,
    })
  })
}
