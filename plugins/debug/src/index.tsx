import type { Context } from "@iotabox/types"
import type { ReactNode } from "react"
import { Button, Flex, Heading, List, ListItem, Panel, Text } from "@iotabox/ui"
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

      <Panel title="操作">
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
      </Panel>
    </Flex>
  )
}
