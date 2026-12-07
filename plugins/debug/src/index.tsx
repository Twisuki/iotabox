import type { Context } from "@iotabox/types"
import type { ReactNode } from "react"
import { Button, Flex, Text } from "@iotabox/ui"
import { useEffect, useState } from "react"

export default function Debug({ ctx }: Readonly<{ ctx: Context }>): ReactNode {
  const [count, setCount] = useState(0)
  const [peers, setPeers] = useState(0)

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

  return (
    <Flex direction="column" gap={4}>
      <Text variant="title">调试</Text>
      <Flex direction="column" gap={1}>
        <Text variant="caption" tone="muted">实例</Text>
        <Text variant="code">{ctx.self.id}</Text>
        <Text variant="caption" tone="muted">插件</Text>
        <Text variant="code">{ctx.self.pluginId}</Text>
        <Text variant="caption" tone="muted">同族实例</Text>
        <Text variant="code">{peers}</Text>
      </Flex>

      <Flex gap={2} wrap>
        <Button variant="primary" onClick={bump}>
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
        <Button variant="danger" onClick={() => void ctx.alert({ title: "确认操作", body: "这是窗口级模态", danger: true })}>
          Alert
        </Button>
      </Flex>
    </Flex>
  )
}
