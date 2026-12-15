import type { Context } from "@iotabox/types"
import type { ListColor, TodoData, TodoInput, TodoPatch } from "../lib/model"
import { useCallback, useEffect, useState } from "react"
import { addItem, addList, moveItem, normalizeData, patchItem, removeItem, removeList, renameList, setListColor, toggleItem } from "../lib/model"
import { DATA_KEY, ensureData, updateData } from "../lib/store"

function messageOf(error: unknown): string {
  return error instanceof Error
    ? error.message
    : String(error)
}

async function toastError(ctx: Context, title: string, error: unknown): Promise<void> {
  await ctx.toast({
    level: "error",
    title,
    body: messageOf(error),
  })
}

export interface TodosState {
  data: TodoData | null
  ready: boolean
  error: string | null
  reload: () => Promise<void>
  add: (input: TodoInput) => void
  patch: (id: string, patch: TodoPatch) => void
  toggle: (id: string, done?: boolean) => void
  move: (id: string, beforeId: string | null) => void
  remove: (id: string) => void
  addList: (name: string, color?: ListColor | null) => void
  renameList: (id: string, name: string) => void
  setListColor: (id: string, color: ListColor | null) => void
  removeList: (id: string) => void
}

export function useTodos(ctx: Context): TodosState {
  const [data, setData] = useState<TodoData | null>(null)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(async (): Promise<void> => {
    try {
      const next = await ensureData(ctx)
      setData(next)
      setError(null)
    }
    catch (caught) {
      setError(messageOf(caught))
      await toastError(ctx, "加载待办失败", caught)
    }
    finally {
      setReady(true)
    }
  }, [ctx])

  const mutate = useCallback((title: string, transform: (current: TodoData) => TodoData): void => {
    void updateData(ctx, transform)
      .then(next => setData(next))
      .catch((caught: unknown) => toastError(ctx, title, caught))
  }, [ctx])

  useEffect(() => {
    let active = true

    const stop = ctx.store.plugin.watch(DATA_KEY, (value) => {
      if (active)
        setData(normalizeData(value))
    })

    void reload()

    return () => {
      active = false
      stop()
    }
  }, [ctx, reload])

  return {
    data,
    ready,
    error,
    reload,
    add: input => mutate("添加待办失败", current => addItem(current, input)),
    patch: (id, patch) => mutate("更新待办失败", current => patchItem(current, id, patch)),
    toggle: (id, done) => mutate("更新待办失败", current => toggleItem(current, id, done)),
    move: (id, beforeId) => mutate("排序失败", current => moveItem(current, id, beforeId)),
    remove: id => mutate("删除待办失败", current => removeItem(current, id)),
    addList: (name, color) => mutate("新建清单失败", current => addList(current, name, color)),
    renameList: (id, name) => mutate("重命名清单失败", current => renameList(current, id, name)),
    setListColor: (id, color) => mutate("设置清单颜色失败", current => setListColor(current, id, color)),
    removeList: id => mutate("删除清单失败", current => removeList(current, id)),
  }
}
