import type { Context, SpawnHandle } from "@iotabox/types"
import type { ReactNode } from "react"
import { Button, Field, Flex, Input, Panel, Text, TextArea } from "@iotabox/ui"
import { useRef, useState } from "react"
import { runExec, spawnDemo } from "../lib/process-demo"

const LOG_LIMIT = 30

export function ProcessSection({ ctx }: Readonly<{ ctx: Context }>): ReactNode {
  const [text, setText] = useState("ping")
  const [log, setLog] = useState<string[]>([])
  const processRef = useRef<SpawnHandle | null>(null)

  const append = (line: string): void => {
    setLog(prev => [
      ...prev.slice(-(LOG_LIMIT - 1)),
      line,
    ])
  }

  const start = async (): Promise<void> => {
    try {
      processRef.current = await spawnDemo(ctx, append)
    }
    catch (error) {
      append(`spawn 失败: ${String(error)}`)
    }
  }

  const write = async (): Promise<void> => {
    const stdin = processRef.current?.stdin
    if (stdin === null || stdin === undefined) {
      append("stdin 不可用")
      return
    }
    try {
      const writer = stdin.getWriter()
      await writer.write(new TextEncoder().encode(`${text}\n`))
      writer.releaseLock()
    }
    catch (error) {
      append(`write 失败: ${String(error)}`)
    }
  }

  const closeStdin = async (): Promise<void> => {
    try {
      await processRef.current?.stdin?.close()
    }
    catch (error) {
      append(`close 失败: ${String(error)}`)
    }
  }

  const kill = async (): Promise<void> => {
    try {
      await processRef.current?.kill()
    }
    catch (error) {
      append(`kill 失败: ${String(error)}`)
    }
  }

  return (
    <Panel title="进程">
      <Flex direction="column" gap={3}>
        <Field label="stdin 内容" htmlFor="debug-process-stdin">
          <Input id="debug-process-stdin" value={text} mono onChange={setText} />
        </Field>
        <Flex gap={2} wrap>
          <Button color="primary" onClick={() => void start()}>
            spawn node
          </Button>
          <Button onClick={() => void write()}>
            写 stdin
          </Button>
          <Button onClick={() => void closeStdin()}>
            关 stdin
          </Button>
          <Button color="red" onClick={() => void kill()}>
            kill
          </Button>
          <Button onClick={() => void runExec(ctx, append)}>
            exec node
          </Button>
        </Flex>
        <TextArea rows={8} mono value={log.join("\n")} />
        <Text size="sm" tone="muted">
          spawn 的 node 子进程会打印 READY 与 stderr; 写 stdin 回显, 输入 exit 或关 stdin 退出, 退出原因与 stderr 尾部打印到日志
        </Text>
      </Flex>
    </Panel>
  )
}
