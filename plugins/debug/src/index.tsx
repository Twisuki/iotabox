import type { Context } from "@iotabox/types"
import type { ReactNode } from "react"
import { Button, Field, Flex, Heading, Input, List, ListItem, Panel, Text, TextArea } from "@iotabox/ui"
import { useEffect, useState } from "react"

const LONG_NOTIFY_BODY = [
  "这是一条用于检查通知列表截断与详情弹窗的长文本.",
  "",
  "第一段: 通知列表把标题与正文各截断为一行, 悬停可以看到完整内容, 点击条目会打开详情弹窗.",
  "第二段: 详情弹窗按原始换行展示, 内容超过高度时在弹窗内滚动, 不撑破窗口.",
  `第三段: 这段文字重复若干次以制造足够长的内容. ${"内容填充 ".repeat(40)}`,
  "",
  "结尾: 如果你能在弹窗里看到这句话, 说明弹窗与滚动都正常.",
].join("\n")

const TASK_TOTAL = 5000
const TASK_STEP = 100

function wait(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}

async function runProgressTask(ctx: Context): Promise<void> {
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

async function runIndeterminateTask(ctx: Context): Promise<void> {
  await ctx.task.create({
    title: "不确定进度",
    detail: "持续展示, 手动关闭",
    progress: {},
  })
}

async function runFailedTask(ctx: Context): Promise<void> {
  const task = await ctx.task.create({
    title: "失败示例",
    detail: "2 秒后失败",
  })

  await wait(2000)
  task.fail("模拟失败: 资源不可用")
}

async function runResidentTask(ctx: Context): Promise<void> {
  await ctx.task.create({
    title: "常驻任务",
    detail: "在任务列表里手动关闭",
    onClose: async () => {
      await ctx.toast({ level: "info", title: "常驻任务已取消" })
    },
  })
}

function parseEnv(text: string): Record<string, string> {
  const env: Record<string, string> = {}

  for (const line of text.split("\n")) {
    const value = line.trim()
    if (value === "")
      continue

    const index = value.indexOf("=")
    if (index <= 0)
      continue

    env[value.slice(0, index).trim()] = value.slice(index + 1)
  }

  return env
}

async function runAgentOnce(ctx: Context, prompt: string, log: (line: string) => void): Promise<void> {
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

async function startAgent(ctx: Context, prompt: string, log: (line: string) => void): Promise<void> {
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

export default function Debug({ ctx }: Readonly<{ ctx: Context }>): ReactNode {
  const [count, setCount] = useState(0)
  const [peers, setPeers] = useState(0)
  const [command, setCommand] = useState("")
  const [args, setArgs] = useState("")
  const [cwd, setCwd] = useState("")
  const [env, setEnv] = useState("")
  const [name, setName] = useState("")
  const [agentPrompt, setAgentPrompt] = useState("用一句话说明你的工作目录")
  const [agentLog, setAgentLog] = useState<string[]>([])

  useEffect(() => {
    let mounted = true

    void ctx.store.plugin.get<number>("count").then((value) => {
      if (mounted && typeof value === "number")
        setCount(value)
    })

    const stop = ctx.store.plugin.watch("count", (value) => {
      if (typeof value === "number")
        setCount(value)
    })

    void ctx.registry.selfPlugin().then((instances) => {
      if (mounted)
        setPeers(instances.length)
    })

    return () => {
      mounted = false
      stop()
    }
  }, [ctx])

  const bump = (): void => {
    const next = count + 1
    setCount(next)
    void ctx.store.plugin.set("count", next)
    void ctx.tab.setTitle(`调试 ${next}`)
  }

  const buildPayload = (): Record<string, unknown> => {
    const argList = args.split("\n").map(line => line.trim()).filter(line => line !== "")
    const envMap = parseEnv(env)

    return {
      command: command.trim(),
      args: argList.length === 0
        ? undefined
        : argList,
      cwd: cwd.trim() === ""
        ? undefined
        : cwd.trim(),
      env: Object.keys(envMap).length === 0
        ? undefined
        : envMap,
      name: name.trim() === ""
        ? undefined
        : name.trim(),
    }
  }

  const invokeLauncher = async (payload?: unknown): Promise<void> => {
    try {
      await ctx.instances.start("launcher", payload)
    }
    catch (error) {
      await ctx.notify({
        level: "error",
        title: "launcher 调用失败",
        body: error instanceof Error
          ? error.message
          : String(error),
      })
    }
  }

  return (
    <Flex direction="column" gap={4}>
      <Heading level={1}>调试</Heading>

      <Panel title="实例">
        <List dividers>
          <ListItem
            title="实例 id"
            description={<Text size="sm" tone="muted" mono>{ctx.self.id}</Text>}
          />
          <ListItem
            title="插件 id"
            description={<Text size="sm" tone="muted" mono>{ctx.self.pluginId}</Text>}
          />
          <ListItem
            title="同族实例"
            description={<Text size="sm" tone="muted" mono>{peers}</Text>}
          />
        </List>
      </Panel>

      <Panel title="任务">
        <Flex direction="column" gap={3}>
          <Flex gap={2} wrap>
            <Button color="primary" onClick={() => void runProgressTask(ctx)}>
              进度任务
            </Button>
            <Button onClick={() => void runIndeterminateTask(ctx)}>
              不确定进度
            </Button>
            <Button color="red" onClick={() => void runFailedTask(ctx)}>
              失败任务
            </Button>
            <Button onClick={() => void runResidentTask(ctx)}>
              常驻任务
            </Button>
          </Flex>
          <Text size="sm" tone="muted">
            进度任务 5 秒完成并改一次标题; 不确定进度 3 秒完成; 失败任务 2 秒后标红; 常驻任务只在任务列表里关闭
          </Text>
        </Flex>
      </Panel>

      <Panel title="启动插件">
        <Flex direction="column" gap={3}>
          <Field label="命令" htmlFor="debug-launcher-command" hint="可执行文件路径或 PATH 中的命令名">
            <Input
              id="debug-launcher-command"
              value={command}
              mono
              placeholder="notepad.exe"
              onChange={setCommand}
            />
          </Field>

          <Field label="参数" htmlFor="debug-launcher-args" hint="每行一个参数">
            <TextArea
              id="debug-launcher-args"
              value={args}
              rows={3}
              mono
              onChange={setArgs}
            />
          </Field>

          <Field label="工作目录" htmlFor="debug-launcher-cwd">
            <Input
              id="debug-launcher-cwd"
              value={cwd}
              mono
              placeholder="C:\\path\\to\\project"
              onChange={setCwd}
            />
          </Field>

          <Field label="环境变量" htmlFor="debug-launcher-env" hint="KEY=VALUE, 每行一个">
            <TextArea
              id="debug-launcher-env"
              value={env}
              rows={2}
              mono
              onChange={setEnv}
            />
          </Field>

          <Field label="展示名" htmlFor="debug-launcher-name" hint="提示文案里显示的名字">
            <Input
              id="debug-launcher-name"
              value={name}
              placeholder="记事本"
              onChange={setName}
            />
          </Field>

          <Flex justify="end" gap={2}>
            <Button onClick={() => void invokeLauncher()}>无参数唤起</Button>
            <Button color="primary" onClick={() => void invokeLauncher(buildPayload())}>
              唤起 launcher
            </Button>
          </Flex>
        </Flex>
      </Panel>

      <Panel title="Agent">
        <Flex direction="column" gap={3}>
          <Field label="提示词" htmlFor="debug-agent-prompt" hint="需要宿主侧可用 pi">
            <TextArea
              id="debug-agent-prompt"
              value={agentPrompt}
              rows={2}
              onChange={setAgentPrompt}
            />
          </Field>

          <Flex gap={2} wrap>
            <Button
              color="primary"
              onClick={() => void runAgentOnce(ctx, agentPrompt, line => setAgentLog(prev => [
                ...prev.slice(-19),
                line,
              ]))}
            >
              run 一次性
            </Button>
            <Button
              onClick={() => void startAgent(ctx, agentPrompt, line => setAgentLog(prev => [
                ...prev.slice(-19),
                line,
              ]))}
            >
              start 加订阅
            </Button>
          </Flex>

          <TextArea rows={8} mono value={agentLog.join("\n")} />
          <Text size="sm" tone="muted">
            run 走临时会话, 不落盘; start 创建持久会话并在宿主会话页可见, 事件经 on 打印到上面的日志
          </Text>
        </Flex>
      </Panel>

      <Panel title="操作">
        <Flex gap={2} wrap>
          <Button color="primary" onClick={bump}>
            计数 +1 (
            {count}
            )
          </Button>
          <Button onClick={() => void ctx.toast({ level: "success", title: "这是一条 toast" })}>
            Toast
          </Button>
          <Button onClick={() => void ctx.notify({ level: "warn", title: "这是一条通知", body: "会留在顶栏的通知列表里" })}>
            Notify
          </Button>
          <Button onClick={() => void ctx.notify({ level: "info", title: "长文本通知示例", body: LONG_NOTIFY_BODY })}>
            长通知
          </Button>
          <Button color="red" onClick={() => void ctx.alert({ title: "确认操作", body: "这是窗口级模态", danger: true })}>
            Alert
          </Button>
        </Flex>
      </Panel>
    </Flex>
  )
}
