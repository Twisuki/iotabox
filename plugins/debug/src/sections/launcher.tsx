import type { Context } from "@iotabox/types"
import type { ReactNode } from "react"
import { Button, Field, Flex, Input, Panel, TextArea } from "@iotabox/ui"
import { useState } from "react"
import { parseEnv } from "../lib/parse-env"

export function LauncherSection({ ctx }: Readonly<{ ctx: Context }>): ReactNode {
  const [command, setCommand] = useState("")
  const [args, setArgs] = useState("")
  const [cwd, setCwd] = useState("")
  const [env, setEnv] = useState("")
  const [name, setName] = useState("")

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

  const invoke = async (payload?: unknown): Promise<void> => {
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
            placeholder="C:\path\to\project"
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
          <Button onClick={() => void invoke()}>无参数唤起</Button>
          <Button color="primary" onClick={() => void invoke(buildPayload())}>
            唤起 launcher
          </Button>
        </Flex>
      </Flex>
    </Panel>
  )
}
