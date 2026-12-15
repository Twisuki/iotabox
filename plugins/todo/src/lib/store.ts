import type { Context } from "@iotabox/types"
import type { TodoData } from "./model"
import { normalizeData } from "./model"

export const DATA_KEY = "data"

let chain: Promise<unknown> = Promise.resolve()

function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const run = chain.then(task, task)
  chain = run.then(() => undefined, () => undefined)
  return run
}

async function readData(ctx: Context): Promise<TodoData> {
  return normalizeData(await ctx.store.plugin.get<unknown>(DATA_KEY))
}

async function applyUpdate(ctx: Context, transform: (current: TodoData) => TodoData): Promise<TodoData> {
  const current = await readData(ctx)
  const next = transform(current)
  if (next !== current)
    await ctx.store.plugin.set(DATA_KEY, next)
  return next
}

/** 串行化的读改写, 同一插件的多个实例共用一条队列 */
export function updateData(ctx: Context, transform: (current: TodoData) => TodoData): Promise<TodoData> {
  return enqueue(() => applyUpdate(ctx, transform))
}

/** 读取并归一化当前文档 */
export function readTodoData(ctx: Context): Promise<TodoData> {
  return readData(ctx)
}

/** 首次读入时归一化并写回, 同时让文档进入串行队列 */
export function ensureData(ctx: Context): Promise<TodoData> {
  return enqueue(async () => {
    const stored = await ctx.store.plugin.get<unknown>(DATA_KEY)
    const next = normalizeData(stored)
    if (JSON.stringify(next) !== JSON.stringify(stored))
      await ctx.store.plugin.set(DATA_KEY, next)
    return next
  })
}
