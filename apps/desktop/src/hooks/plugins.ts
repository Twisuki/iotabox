import type { PluginInfo } from "@iotabox/types"
import type { PluginInstallMode } from "@/runtime/plugins"
import { useCallback, useState } from "react"
import { confirmHost, inspectPlugin, installPlugin, notifHost, pickPluginFolder, removePlugin, toastHost, updatePlugin } from "@/runtime/host"
import { useWorkbenchStore } from "@/stores/workbench"

function messageOf(error: unknown): string {
  return error instanceof Error
    ? error.message
    : String(error)
}

export function usePluginImport() {
  const request = useWorkbenchStore(state => state.importRequest)
  const setRequest = useWorkbenchStore(state => state.setImportRequest)
  const [busy, setBusy] = useState(false)

  const start = useCallback((): void => {
    setRequest({ phase: "picking" })
  }, [setRequest])

  const pick = useCallback(async (): Promise<void> => {
    const dir = await pickPluginFolder()
    if (dir === null)
      return

    try {
      const manifest = await inspectPlugin(dir)
      setRequest({ phase: "confirm", dir, manifest })
    }
    catch (error) {
      notifHost("error", "无法导入插件", messageOf(error))
    }
  }, [setRequest])

  const cancel = useCallback((): void => {
    setRequest(null)
  }, [setRequest])

  const confirm = useCallback(async (mode: PluginInstallMode): Promise<void> => {
    if (request === null || request.phase !== "confirm")
      return

    setBusy(true)
    try {
      await installPlugin(`dir:${request.dir}`, mode)
      setRequest(null)
      toastHost("success", `已导入 ${request.manifest.name}`)
    }
    catch (error) {
      notifHost("error", "导入失败", messageOf(error))
    }
    finally {
      setBusy(false)
    }
  }, [request, setRequest])

  return {
    request,
    busy,
    start,
    pick,
    cancel,
    confirm,
  }
}

export function usePluginAdmin() {
  const update = useCallback(async (plugin: PluginInfo): Promise<void> => {
    const confirmed = await confirmHost({
      title: `更新 ${plugin.name}`,
      body: "会终止该插件的运行实例, 并重新载入产物",
      confirmText: "更新",
    })
    if (!confirmed)
      return

    try {
      await updatePlugin(plugin.id)
      toastHost("success", `已更新 ${plugin.name}`)
    }
    catch (error) {
      notifHost("error", "更新失败", messageOf(error))
    }
  }, [])

  const remove = useCallback(async (plugin: PluginInfo): Promise<void> => {
    const confirmed = await confirmHost({
      title: `移除 ${plugin.name}`,
      body: "会终止该插件的全部实例, 并删除安装记录",
      confirmText: "移除",
      danger: true,
    })
    if (!confirmed)
      return

    try {
      await removePlugin(plugin.id)
      toastHost("success", `已移除 ${plugin.name}`)
    }
    catch (error) {
      notifHost("error", "移除失败", messageOf(error))
    }
  }, [])

  return { update, remove }
}
