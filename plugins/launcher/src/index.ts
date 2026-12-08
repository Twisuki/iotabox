import type { AbortResult, Context, InstanceHooks } from "@iotabox/types"
import type { LaunchRequest } from "./request"
import { ContextError } from "@iotabox/types"
import { parseRequest } from "./request"

function messageOf(error: unknown): string {
  return error instanceof Error
    ? error.message
    : String(error)
}

async function launch(ctx: Context, request: LaunchRequest): Promise<void> {
  const label = request.name ?? request.command

  try {
    const resolved = await ctx.process.which(request.command)
    if (resolved === null)
      throw new ContextError("ENOENT", `找不到可执行文件: ${request.command}`)

    await ctx.process.spawn(resolved, request.args, {
      cwd: request.cwd,
      env: request.env,
    })

    await ctx.toast({ level: "success", title: `已启动 ${label}`, body: resolved })
  }
  catch (error) {
    await ctx.notify({
      level: "error",
      title: `启动失败: ${label}`,
      body: messageOf(error),
    })
  }
}

async function handle(ctx: Context): Promise<AbortResult> {
  const payload = ctx.self.args
  if (payload === undefined || payload === null) {
    await ctx.toast({
      level: "info",
      title: "启动插件需要启动请求",
      body: "由其他插件带 { command, args?, cwd?, env?, name? } 唤起",
    })
    return { abort: true }
  }

  const request = parseRequest(payload)
  if (request === null) {
    await ctx.notify({
      level: "error",
      title: "启动请求无效",
      body: "需要 { command, args?, cwd?, env?, name? }",
    })
    return { abort: true }
  }

  await launch(ctx, request)
  return { abort: true }
}

export const hooks: InstanceHooks = {
  onInit: handle,
}
