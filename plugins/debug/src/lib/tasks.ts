import type { Context } from "@iotabox/types"

const TASK_TOTAL = 5000
const TASK_STEP = 100

function wait(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}

export async function runProgressTask(ctx: Context): Promise<void> {
  let canceled = false

  const task = await ctx.task.create({
    title: "进度示例",
    detail: "准备中",
    onClose: () => {
      canceled = true
    },
  })

  for (let elapsed = 0; elapsed <= TASK_TOTAL; elapsed += TASK_STEP) {
    if (canceled || ctx.self.signal.aborted) {
      task.remove()
      return
    }

    const ratio = elapsed / TASK_TOTAL
    task.setDetail(`剩余 ${Math.ceil((TASK_TOTAL - elapsed) / 1000)} 秒`)
    task.setProgress({ value: ratio, label: `${Math.round(ratio * 100)}%` })

    if (elapsed === TASK_STEP * 20)
      task.setTitle("进度示例 (已改标题)")

    await wait(TASK_STEP)
  }

  task.finish()
}

export async function runIndeterminateTask(ctx: Context): Promise<void> {
  await ctx.task.create({
    title: "不确定进度",
    detail: "持续展示, 手动关闭",
    progress: {},
  })
}

export async function runFailedTask(ctx: Context): Promise<void> {
  const task = await ctx.task.create({
    title: "失败示例",
    detail: "2 秒后失败",
  })

  await wait(2000)
  task.fail("模拟失败: 资源不可用")
}

export async function runResidentTask(ctx: Context): Promise<void> {
  await ctx.task.create({
    title: "常驻任务",
    detail: "在任务列表里手动关闭",
    onClose: async () => {
      await ctx.toast({ level: "info", title: "常驻任务已取消" })
    },
  })
}
