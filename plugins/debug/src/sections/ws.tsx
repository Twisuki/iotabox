import type { Context, WsConnection } from "@iotabox/types"
import type { ReactNode } from "react"
import { Button, Field, Flex, Input, Panel, Text, TextArea } from "@iotabox/ui"
import { useRef, useState } from "react"

const LOG_LIMIT = 30

export function WsSection({ ctx }: Readonly<{ ctx: Context }>): ReactNode {
  const [url, setUrl] = useState("wss://ws.postman-echo.com/raw")
  const [text, setText] = useState("ping")
  const [log, setLog] = useState<string[]>([])
  const connRef = useRef<WsConnection | null>(null)

  const append = (line: string): void => {
    setLog(prev => [
      ...prev.slice(-(LOG_LIMIT - 1)),
      line,
    ])
  }

  const connect = async (): Promise<void> => {
    try {
      const connection = await ctx.net.ws.connect(url, {
        onMessage: (message) => {
          if (message.type === "text")
            append(`message text: ${message.data}`)
          else
            append(`message binary: ${message.data.length} bytes`)
        },
        onClose: (info) => {
          append(`close by=${info.by} code=${String(info.code)} reason=${info.reason} error=${info.error === undefined
            ? ""
            : `${info.error.code}: ${info.error.message}`}`)
          connRef.current = null
        },
      })
      connRef.current = connection
      append(`connected id=${connection.id} protocol=${String(connection.protocol)}`)
    }
    catch (error) {
      append(`connect 失败: ${String(error)}`)
    }
  }

  const send = async (binary: boolean): Promise<void> => {
    const connection = connRef.current
    if (connection === null) {
      append("未连接")
      return
    }
    try {
      const payload = binary
        ? new TextEncoder().encode(text)
        : text
      await connection.send(payload)
      append(`sent ${binary ? "binary" : "text"}: ${text}`)
    }
    catch (error) {
      append(`send 失败: ${String(error)}`)
    }
  }

  const close = async (): Promise<void> => {
    const connection = connRef.current
    if (connection === null) {
      append("未连接")
      return
    }
    try {
      await connection.close(1000, "bye")
    }
    catch (error) {
      append(`close 失败: ${String(error)}`)
    }
  }

  return (
    <Panel title="WebSocket">
      <Flex direction="column" gap={3}>
        <Field label="URL" htmlFor="debug-ws-url">
          <Input id="debug-ws-url" value={url} mono onChange={setUrl} />
        </Field>
        <Field label="消息" htmlFor="debug-ws-text">
          <Input id="debug-ws-text" value={text} mono onChange={setText} />
        </Field>
        <Flex gap={2} wrap>
          <Button color="primary" onClick={() => void connect()}>
            connect
          </Button>
          <Button onClick={() => void send(false)}>
            发文本
          </Button>
          <Button onClick={() => void send(true)}>
            发二进制
          </Button>
          <Button color="red" onClick={() => void close()}>
            close
          </Button>
        </Flex>
        <TextArea rows={8} mono value={log.join("\n")} />
        <Text size="sm" tone="muted">
          默认连公共回显服务; 连接后发文本或二进制应收到回显, 对端关闭或 local close 会打印 close by
        </Text>
      </Flex>
    </Panel>
  )
}
