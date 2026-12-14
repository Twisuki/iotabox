import type { AbortResult, Context, PluginDefinition } from "@iotabox/types"
import type { LaunchRequest } from "./request"
import { ContextError } from "@iotabox/types"
import { parseRequest } from "./request"

function messageOf(error: unknown): string {
  return error instanceof Error
    ? error.message
    : String(error)
}

async function prepare(ctx: Context): Promise<AbortResult | void> {
  const payload = ctx.self.args
  if (payload === undefined || payload === null) {
    await ctx.toast({
      level: "info",
      title: "启动插件需要启动请求",
      body: "由其他插件带 { command, args?, cwd?, env?, name? } 唤起",
    })
    return { abort: true }
  }

  if (parseRequest(payload) === null) {
    await ctx.notify({
      level: "error",
      title: "启动请求无效",
      body: "需要 { command, args?, cwd?, env?, name? }",
    })
    return { abort: true }
  }
}

async function run(ctx: Context, request: LaunchRequest): Promise<void> {
  const label = request.name ?? request.command
  const task = await ctx.task.create({
    title: `启动 ${label}`,
    detail: request.command,
  })

  try {
    const resolved = await ctx.process.which(request.command)
    if (resolved === null)
      throw new ContextError("ENOENT", `找不到可执行文件: ${request.command}`)

    await ctx.process.spawn(resolved, request.args, {
      cwd: request.cwd,
      env: request.env,
    })

    task.finish()
    await ctx.toast({ level: "success", title: `已启动 ${label}`, body: resolved })
  }
  catch (error) {
    task.fail(messageOf(error))
    await ctx.notify({
      level: "error",
      title: `启动失败: ${label}`,
      body: messageOf(error),
    })
  }
}

async function handle(ctx: Context): Promise<void> {
  const request = parseRequest(ctx.self.args)
  if (request === null) {
    await ctx.self.stop()
    return
  }

  await run(ctx, request)
  await ctx.self.stop()
}

export default {
  hooks: {
    onInit: prepare,
    onMount: handle,
  },
} satisfies PluginDefinition
