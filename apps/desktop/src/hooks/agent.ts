import { useCallback, useEffect, useState } from "react"
import {
  answerUiRequest,
  cancelUiRequest,
  cloneSession,
  createSession,
  deleteSession,
  editUserMessage,
  exportSession,
  forkSession,
  initializeAgent,
  interruptSession,
  openSession,
  refreshProbe,
  refreshRuntime,
  regenerateFrom,
  renameSession,
  sendMessage,
  setModel,
  setThinkingLevel,
  takeoverSession,
} from "@/runtime/agent/manager"
import { useAgentStore } from "@/stores/agent"

export function useAgent() {
  const probe = useAgentStore(state => state.probe)
  const sessions = useAgentStore(state => state.sessions)
  const activeId = useAgentStore(state => state.activeId)
  const items = useAgentStore(state => state.items)
  const requests = useAgentStore(state => state.requests)
  const runtime = useAgentStore(state => activeId === null
    ? null
    : state.runtime[activeId] ?? null)
  const [creating, setCreating] = useState(false)

  useEffect(() => {
    void initializeAgent()
  }, [])

  const active = sessions.find(item => item.id === activeId) ?? null
  const messages = activeId === null
    ? []
    : items[activeId] ?? []
  const busy = active?.status === "running"
  const request = requests[0] ?? null

  const create = useCallback(async () => {
    setCreating(true)
    try {
      await createSession()
    }
    finally {
      setCreating(false)
    }
  }, [])

  const select = useCallback((id: string) => {
    void openSession(id)
  }, [])

  const send = useCallback((text: string) => {
    void sendMessage(text).catch(() => undefined)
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

  return {
    probe,
    sessions,
    active,
    messages,
    runtime,
    request,
    busy,
    creating,
    create,
    select,
    send,
    interrupt,
    retry,
    remove,
    reload,
    rename,
    answer,
    cancel,
    chooseModel,
    chooseThinking,
    regenerate,
    editUser,
    fork,
    clone,
    exportHtml,
    takeover,
  }
}
