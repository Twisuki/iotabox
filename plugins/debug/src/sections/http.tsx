import type { Context } from "@iotabox/types"
import type { ReactNode } from "react"
import { Button, Field, Flex, Input, Panel, Text, TextArea } from "@iotabox/ui"
import { useRef, useState } from "react"

const LOG_LIMIT = 30

export function HttpSection({ ctx }: Readonly<{ ctx: Context }>): ReactNode {
  const [url, setUrl] = useState("https://example.com/")
  const [log, setLog] = useState<string[]>([])
  const abortRef = useRef<AbortController | null>(null)

  const append = (line: string): void => {
    setLog(prev => [
      ...prev.slice(-(LOG_LIMIT - 1)),
      line,
    ])
  }

  const run = async (streaming: boolean): Promise<void> => {
    const controller = new AbortController()
    abortRef.current = controller
    append(`GET ${url}`)

    try {
      const response = await ctx.net.http.fetch(url, { signal: controller.signal })
      append(`status ${response.status} ${response.statusText} url=${response.url}`)
      if (!streaming) {
        const text = await response.text()
        append(`body ${text.length} chars: ${text.slice(0, 120).replace(/\n/g, " ")}`)
        return
      }
      const reader = response.body.getReader()
      let chunks = 0
      let bytes = 0
      for (;;) {
        const { done, value } = await reader.read()
        if (done)
          break
        chunks += 1
        bytes += value.length
        if (chunks <= 5)
          append(`chunk ${chunks}: ${value.length} bytes`)
      }
      append(`stream done chunks=${chunks} bytes=${bytes}`)
    }
    catch (error) {
      append(`失败: ${String(error)}`)
    }
    finally {
      if (abortRef.current === controller)
        abortRef.current = null
    }
  }

  const cancel = (): void => {
    abortRef.current?.abort()
    append("abort requested")
  }

  return (
    <Panel title="HTTP">
      <Flex direction="column" gap={3}>
        <Field label="URL" htmlFor="debug-http-url">
          <Input id="debug-http-url" value={url} mono onChange={setUrl} />
        </Field>
        <Flex gap={2} wrap>
          <Button color="primary" onClick={() => void run(false)}>
            GET text
          </Button>
          <Button onClick={() => void run(true)}>
            GET stream
          </Button>
          <Button color="red" onClick={cancel}>
            取消
          </Button>
        </Flex>
        <TextArea rows={8} mono value={log.join("\n")} />
        <Text size="sm" tone="muted">
          Rust 侧发起请求, 支持自定义头与流式读取; 取消按钮触发 AbortController 中止请求
        </Text>
      </Flex>
    </Panel>
  )
}
