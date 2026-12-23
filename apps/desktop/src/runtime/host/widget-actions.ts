import { ContextError } from "@iotabox/types"
import { sessionOf } from "./sessions"

/** 触发小组件动作 */
export async function runWidgetAction(instanceId: string, actionId: string): Promise<void> {
  const session = sessionOf(instanceId)
  if (session === undefined)
    throw new ContextError("ENOENT", `widget instance ${instanceId} is not running`)
  await session.call("widget.action", [actionId])
}

/** 查询小组件动作是否可用 */
export async function widgetActionEnabled(instanceId: string, actionId: string): Promise<boolean> {
  const session = sessionOf(instanceId)
  if (session === undefined)
    return false
  try {
    return await session.call<boolean>("widget.actionEnabled", [actionId])
  }
  catch {
    return false
  }
}
