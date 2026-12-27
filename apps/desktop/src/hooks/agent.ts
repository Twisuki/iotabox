import { createBridge } from "@iotabox/bridge"
import { useCallback, useEffect, useState } from "react"
import {
  answerUiRequest,
  cancelUiRequest,
  cloneSession,
  compactSession,
  createSession,
  deleteSession,
  editUserMessage,
  exportSession,
  forkSession,
  importSession,
  initializeAgent,
  interruptSession,
  openSession,
  refreshProbe,
  refreshRuntime,
  regenerateFrom,
  renameSession,
  restartSession,
  sendMessage,
  setAutoCompaction,
  setAutoRetry,
  setModel,
  setThinkingLevel,
  takeoverSession,
  takeQueuedMessage,
} from "@/runtime/agent/manager"
import { notifHost, toastHost } from "@/runtime/host"
import { useAgentStore } from "@/stores/agent"

const bridge = createBridge()

function messageOf(error: unknown): string {
  return error instanceof Error
    ? error.message
    : String(error)
}

export function useAgent() {
  const probe = useAgentStore(state => state.probe)
  const sessions = useAgentStore(state => state.sessions)
  const activeId = useAgentStore(state => state.activeId)
  const items = useAgentStore(state => state.items)
  const requests = useAgentStore(state => state.requests)
  const runtime = useAgentStore(state => activeId === null
    ? null
    : state.runtime[activeId] ?? null)
  const queue = useAgentStore(state => activeId === null
    ? null
    : state.queues[activeId] ?? null)
  const [creating, setCreating] = useState(false)
  const [importing, setImporting] = useState(false)

  useEffect(() => {
    void initializeAgent()
  }, [])

  const active = sessions.find(item => item.id === activeId) ?? null
  const messages = activeId === null
    ? []
    : items[activeId] ?? []
  const busy = active?.status === "running"
  const request = requests[0] ?? null
  const queueText = queue === null
    ? ""
    : queue.steering.join("\n")

  const create = useCallback(async () => {
    setCreating(true)
    try {
      await createSession()
    }
    finally {
      setCreating(false)
    }
  }, [])

  const importFile = useCallback(async () => {
    let file: string | null = null
    try {
      file = await bridge.dialog.pickFile("选择 pi 会话文件", ["jsonl"])
    }
    catch (error) {
      notifHost("warn", "打开文件选择器失败", messageOf(error))
      return
    }
    if (file === null)
      return

    setImporting(true)
    try {
      await importSession(file)
    }
    catch (error) {
      notifHost("warn", "导入会话失败", messageOf(error))
    }
    finally {
      setImporting(false)
    }
  }, [])

  const select = useCallback((id: string) => {
    void openSession(id)
  }, [])

  const send = useCallback((text: string) => {
    void sendMessage(text).catch((error: unknown) => {
      notifHost("warn", "发送失败", messageOf(error))
    })
  }, [])

  const takeQueue = useCallback(async (): Promise<string | null> => {
    try {
      return await takeQueuedMessage()
    }
    catch (error) {
      notifHost("warn", "撤回待插话失败", messageOf(error))
      return null
    }
  }, [])

  const interrupt = useCallback(() => {
    void interruptSession()
  }, [])

  const retry = useCallback(() => {
    void refreshProbe()
  }, [])

  const remove = useCallback((id: string) => {
    void deleteSession(id)
  }, [])

  const reload = useCallback(() => {
    void refreshRuntime()
  }, [])

  const rename = useCallback((title: string) => {
    void renameSession(title)
  }, [])

  const answer = useCallback((id: string, body: Record<string, unknown>) => {
    void answerUiRequest(id, body)
  }, [])

  const cancel = useCallback((id: string) => {
    void cancelUiRequest(id)
  }, [])

  const regenerate = useCallback((userIndex: number) => {
    void regenerateFrom(userIndex).catch(() => undefined)
  }, [])

  const editUser = useCallback((userIndex: number, text: string) => {
    void editUserMessage(userIndex, text).catch(() => undefined)
  }, [])

  const fork = useCallback((userIndex: number) => {
    void forkSession(userIndex).catch(() => undefined)
  }, [])

  const clone = useCallback((id: string) => {
    void cloneSession(id).catch(() => undefined)
  }, [])

  const restart = useCallback(() => {
    void restartSession()
      .then(() => toastHost("会话已重启"))
      .catch((error: unknown) => {
        notifHost("warn", "重启会话失败", messageOf(error))
      })
  }, [])

  const exportHtml = useCallback((id: string) => {
    void exportSession(id).catch(() => undefined)
  }, [])

  const takeover = useCallback((id: string) => {
    takeoverSession(id)
  }, [])

  const chooseModel = useCallback((value: string) => {
    const index = value.indexOf("/")
    if (index <= 0)
      return
    void setModel(value.slice(0, index), value.slice(index + 1))
  }, [])

  const chooseThinking = useCallback((level: string) => {
    void setThinkingLevel(level)
  }, [])

  const compact = useCallback(() => {
    void compactSession()
      .then(() => toastHost("已压缩上下文"))
      .catch((error: unknown) => {
        notifHost("warn", "压缩失败", messageOf(error))
      })
  }, [])

  const toggleAutoCompaction = useCallback((enabled: boolean) => {
    void setAutoCompaction(enabled).catch((error: unknown) => {
      notifHost("warn", "切换自动压缩失败", messageOf(error))
    })
  }, [])

  const toggleAutoRetry = useCallback((enabled: boolean) => {
    void setAutoRetry(enabled).catch((error: unknown) => {
      notifHost("warn", "切换自动重试失败", messageOf(error))
    })
  }, [])

  return {
    probe,
    sessions,
    active,
    messages,
    runtime,
    request,
    busy,
    creating,
    importing,
    queueText,
    create,
    importFile,
    select,
    send,
    takeQueue,
    interrupt,
    retry,
    remove,
    reload,
    rename,
    answer,
    cancel,
    chooseModel,
    chooseThinking,
    compact,
    toggleAutoCompaction,
    toggleAutoRetry,
    regenerate,
    editUser,
    fork,
    clone,
    restart,
    exportHtml,
    takeover,
  }
}
