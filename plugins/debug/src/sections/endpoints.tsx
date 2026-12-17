import type { Context } from "@iotabox/types"
import type { ReactNode } from "react"
import { Button, Field, Flex, Input, Panel, Text, TextArea } from "@iotabox/ui"
import { useState } from "react"

const LOG_LIMIT = 20

export function EndpointsSection({ ctx }: Readonly<{ ctx: Context }>): ReactNode {
  const [text, setText] = useState("hello")
  const [log, setLog] = useState<string[]>([])

  const append = (line: string): void => {
    setLog(prev => [
      ...prev.slice(-(LOG_LIMIT - 1)),
      line,
    ])
  }

  const invoke = async (label: string, target: { instance?: string, plugin?: string }, name: string): Promise<void> => {
    try {
      const result = await ctx.endpoints.invoke(target, name, { text })
      append(`${label}: ${JSON.stringify(result)}`)
    }
    catch (error) {
      append(`${label} 失败: ${String(error)}`)
    }
  }

  const list = async (): Promise<void> => {
    try {
      const items = await ctx.endpoints.list()
      append(`list ${items.length}: ${items.map(item => `${item.instanceId}:${item.name}`).join(", ")}`)
    }
    catch (error) {
      append(`list 失败: ${String(error)}`)
    }
  }

  return (
    <Panel title="端点">
      <Flex direction="column" gap={3}>
        <Field label="载荷" htmlFor="debug-endpoint-text">
          <Input id="debug-endpoint-text" value={text} mono onChange={setText} />
        </Field>
        <Flex gap={2} wrap>
          <Button color="primary" onClick={() => void invoke("invoke(instance)", { instance: ctx.self.id }, "echo")}>
            调本实例 echo
          </Button>
          <Button onClick={() => void invoke("invoke(plugin)", { plugin: "debug" }, "echo")}>
            调 debug 族 echo
          </Button>
          <Button onClick={() => void invoke("missing", { plugin: "debug" }, "nope")}>
            调不存在端点
          </Button>
          <Button onClick={() => void list()}>
            list
          </Button>
        </Flex>
        <TextArea rows={6} mono value={log.join("\n")} />
        <Text size="sm" tone="muted">
          onInit 里暴露 echo 端点; 按钮分别验证 instance 与 plugin 两种目标与 ENOENT
        </Text>
      </Flex>
    </Panel>
  )
}
