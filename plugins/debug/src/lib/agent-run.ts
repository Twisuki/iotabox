import type { Context } from "@iotabox/types"

export async function runAgentOnce(ctx: Context, prompt: string, log: (line: string) => void): Promise<void> {
  log(`run 开始: ${prompt}`)

  try {
    const result = await ctx.agent.run({ prompt })
    log(`run ${result.stopped}: ${result.text.slice(0, 160)}`)
    await ctx.toast({
      level: "success",
      title: "agent 完成",
      body: result.text.slice(0, 80),
    })
  }
  catch (error) {
    log(`run 失败: ${String(error)}`)
    await ctx.toast({
      level: "error",
      title: "agent 失败",
      body: String(error).slice(0, 160),
    })
  }
}

export async function startAgent(ctx: Context, prompt: string, log: (line: string) => void): Promise<void> {
  log("start 开始")

  try {
    const session = await ctx.agent.start({ title: "调试会话" })
    log(`start 会话 ${session.id} access=${session.access}`)

    session.on((event) => {
      if (event.type === "delta")
        log(`delta ${event.block} ${event.delta.slice(0, 40)}`)
      else if (event.type === "tool")
        log(`tool ${event.phase} ${event.name}`)
      else
        log(event.type)
    })

    const disposition = await session.prompt(prompt)
    log(`prompt ${disposition}`)
    await session.focus()
  }
  catch (error) {
    log(`start 失败: ${String(error)}`)
  }
}
