import type { TaskHandle, TaskOptions } from "@iotabox/types"
import type { ColorName } from "@iotabox/ui"
import type { TaskPhase, TaskView } from "@/stores/workbench"
import { ContextError } from "@iotabox/types"
import { useWorkbenchStore } from "@/stores/workbench"

const MAX_PER_INSTANCE = 8
const MAX_TOTAL = 30
const CLOSE_TIMEOUT = 5000
const DONE_LINGER = 3000

export const taskPhaseColor: Record<TaskPhase, ColorName> = {
  live: "primary",
  closing: "orange",
  done: "green",
  failed: "red",
}

type TaskPatch = Partial<Pick<TaskView, "detail" | "phase" | "progress" | "title">>

const owners = new Map<string, string>()
const closeHandlers = new Map<string, () => void | Promise<void>>()
const timers = new Map<string, ReturnType<typeof setTimeout>>()
let sequence = 0

function store() {
  return useWorkbenchStore.getState()
}

function taskOf(id: string): TaskView | undefined {
  return store().tasks.find(item => item.id === id)
}

function patch(id: string, value: TaskPatch): void {
  if (taskOf(id) === undefined)
    return
  store().patchTask(id, value)
}

function remove(id: string): void {
  const timer = timers.get(id)
  if (timer !== undefined) {
    clearTimeout(timer)
    timers.delete(id)
  }
  owners.delete(id)
  closeHandlers.delete(id)
  store().removeTask(id)
}

function evict(match: (task: TaskView) => boolean): boolean {
  const candidate = [
    ...store().tasks,
  ]
    .reverse()
    .find(task => match(task) && (task.phase === "done" || task.phase === "failed"))

  if (candidate === undefined)
    return false

  remove(candidate.id)
  return true
}

function ensureCapacity(instanceId: string): void {
  const tasks = store().tasks

  if (tasks.filter(task => task.instanceId === instanceId).length >= MAX_PER_INSTANCE
    && !evict(task => task.instanceId === instanceId)) {
    throw new ContextError("EUNAVAILABLE", "too many tasks for this instance")
  }

  if (tasks.length >= MAX_TOTAL && !evict(() => true))
    throw new ContextError("EUNAVAILABLE", "too many tasks")
}

function finish(id: string): void {
  if (taskOf(id) === undefined)
    return
  patch(id, { phase: "done" })
  timers.set(id, setTimeout(remove, DONE_LINGER, id))
}

function fail(id: string, detail?: string): void {
  patch(id, detail === undefined
    ? { phase: "failed" }
    : {
        phase: "failed",
        detail,
      })
}

/** 用户点击任务行的关闭 */
export function closeTask(id: string): void {
  const task = taskOf(id)
  if (task === undefined)
    return

  const handler = closeHandlers.get(id)
  if (task.phase !== "live" || handler === undefined) {
    remove(id)
    return
  }

  patch(id, { phase: "closing" })
  timers.set(id, setTimeout(remove, CLOSE_TIMEOUT, id))
  Promise.resolve()
    .then(handler)
    .catch(() => undefined)
    .finally(() => remove(id))
}

/** 实例停止时清理, 未结束的任务随实例消失, 已结束的保留到自己的倒计时或用户关闭 */
export function releaseTasks(instanceId: string): void {
  for (const task of store().tasks) {
    if (task.instanceId !== instanceId)
      continue

    if (task.phase === "live" || task.phase === "closing") {
      remove(task.id)
      continue
    }

    owners.delete(task.id)
    closeHandlers.delete(task.id)
  }
}

export function createTask(instanceId: string, options: TaskOptions): TaskHandle {
  ensureCapacity(instanceId)
  sequence += 1
  const id = `task#${sequence}`

  owners.set(id, instanceId)
  if (options.onClose !== undefined)
    closeHandlers.set(id, options.onClose)

  store().upsertTask({
    id,
    instanceId,
    title: options.title,
    detail: options.detail ?? null,
    progress: options.progress ?? null,
    phase: "live",
    createdAt: Date.now(),
  })

  return {
    id,
    setTitle: title => patch(id, { title }),
    setDetail: detail => patch(id, { detail }),
    setProgress: progress => patch(id, { progress }),
    finish: () => finish(id),
    fail: (detail?: string) => fail(id, detail),
    remove: () => remove(id),
  }
}
