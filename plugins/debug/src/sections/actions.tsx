import type { Context } from "@iotabox/types"
import type { ReactNode } from "react"
import { Button, Flex, Panel } from "@iotabox/ui"
import { LONG_NOTIFY_BODY } from "../lib/long-notify"

export function ActionsSection({ ctx, count, onBump }: Readonly<{
  ctx: Context
  count: number
  onBump: () => void
}>): ReactNode {
  return (
    <Panel title="操作">
      <Flex gap={2} wrap>
        <Button color="primary" onClick={onBump}>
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
  )
}
