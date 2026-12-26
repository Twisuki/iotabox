import type { PageContext } from "@/runtime/page-context"
import type { InstanceView } from "@/stores/workbench"
import { useCallback } from "react"
import { confirmHost, restartInstance, stopInstance } from "@/runtime/host"
import { useWorkbenchStore } from "@/stores/workbench"

function messageOf(error: unknown): string {
  return error instanceof Error
    ? error.message
    : String(error)
}

export function useInstances(page: PageContext) {
  const notifyError = useCallback((title: string, error: unknown): void => {
    page.notify({
      level: "error",
      title,
      body: messageOf(error),
    })
  }, [page])

  const locate = useCallback((instance: InstanceView): void => {
    useWorkbenchStore.getState().selectTab(instance.instanceId)
  }, [])

  const restart = useCallback(async (instance: InstanceView, name: string): Promise<void> => {
    const confirmed = await confirmHost({
      title: `重启 ${name}`,
      body: "会先终止当前实例, 再以原参数重新启动",
      confirmText: "重启",
    })
    if (!confirmed)
      return

    try {
      await restartInstance(instance.instanceId)
    }
    catch (error) {
      notifyError("重启实例失败", error)
    }
  }, [notifyError])

  const stop = useCallback(async (instance: InstanceView, name: string): Promise<void> => {
    const confirmed = await confirmHost({
      title: `结束 ${name}`,
      body: `${instance.instanceId}\n会立即终止该实例, 未保存的状态可能丢失`,
      confirmText: "结束任务",
      danger: true,
    })
    if (!confirmed)
      return

    try {
      await stopInstance(instance.instanceId)
    }
    catch (error) {
      notifyError("结束任务失败", error)
    }
  }, [notifyError])

  return { locate, restart, stop }
}
