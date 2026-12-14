import type { Context } from "@iotabox/types"
import type { ReactNode } from "react"
import { Button, Flex, Panel, Text } from "@iotabox/ui"
import { runFailedTask, runIndeterminateTask, runProgressTask, runResidentTask } from "../lib/tasks"

export function TasksSection({ ctx }: Readonly<{ ctx: Context }>): ReactNode {
  return (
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
          进度任务 5 秒完成并改一次标题; 不确定进度常驻, 手动关闭; 失败任务 2 秒后标红; 常驻任务只在任务列表里关闭
        </Text>
      </Flex>
    </Panel>
  )
}
