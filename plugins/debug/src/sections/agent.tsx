import type { Context } from "@iotabox/types"
import type { ReactNode } from "react"
import { Button, Field, Flex, Panel, Text, TextArea } from "@iotabox/ui"
import { useState } from "react"
import { runAgentOnce, startAgent } from "../lib/agent-run"

const LOG_LIMIT = 20

export function AgentSection({ ctx }: Readonly<{ ctx: Context }>): ReactNode {
  const [prompt, setPrompt] = useState("用一句话说明你的工作目录")
  const [log, setLog] = useState<string[]>([])

  const append = (line: string): void => {
    setLog(prev => [
      ...prev.slice(-(LOG_LIMIT - 1)),
      line,
    ])
  }

  return (
    <Panel title="Agent">
      <Flex direction="column" gap={3}>
        <Field label="提示词" htmlFor="debug-agent-prompt" hint="需要宿主侧可用 pi">
          <TextArea
            id="debug-agent-prompt"
            value={prompt}
            rows={2}
            onChange={setPrompt}
          />
        </Field>

        <Flex gap={2} wrap>
          <Button color="primary" onClick={() => void runAgentOnce(ctx, prompt, append)}>
            run 一次性
          </Button>
          <Button onClick={() => void startAgent(ctx, prompt, append)}>
            start 加订阅
          </Button>
        </Flex>

        <TextArea rows={8} mono value={log.join("\n")} />
        <Text size="sm" tone="muted">
          run 走临时会话, 不落盘; start 创建持久会话并在宿主会话页可见, 事件经 on 打印到上面的日志
        </Text>
      </Flex>
    </Panel>
  )
}
