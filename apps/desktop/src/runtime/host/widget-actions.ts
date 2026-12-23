import { ContextError } from "@iotabox/types"
import { liveInstance } from "./live"
import { sessionOf } from "./sessions"

/** 触发小组件动作, 进程内与沙箱驱动共用入口 */
export async function runWidgetAction(instanceId: string, actionId: string): Promise<void> {
  const session = sessionOf(instanceId)
  if (session !== undefined) {
    await session.call("widget.action", [actionId])
    return
  }
  const live = liveInstance(instanceId)
  if (live === undefined)
    throw new ContextError("ENOENT", `widget instance ${instanceId} is not running`)
  const widget = live.definition.widget?.find(item => item.id === live.widgetId)
  const action = widget?.actions?.find(item => item.id === actionId)
  if (action === undefined)
    throw new ContextError("ENOENT", `widget action ${actionId} is missing`)
  await action.run(live.ctx)
}

/** 查询小组件动作是否可用 */
export async function widgetActionEnabled(instanceId: string, actionId: string): Promise<boolean> {
  const session = sessionOf(instanceId)
  if (session !== undefined) {
    try {
      return await session.call<boolean>("widget.actionEnabled", [actionId])
    }
    catch {
      return false
    }
  }
  try {
    const live = liveInstance(instanceId)
    if (live === undefined)
      return false
    const widget = live.definition.widget?.find(item => item.id === live.widgetId)
    const action = widget?.actions?.find(item => item.id === actionId)
    if (action === undefined)
      return false
    return (await action.enabled?.(live.ctx)) ?? true
  }
  catch {
    return false
  }
}
