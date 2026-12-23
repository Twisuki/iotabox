import { ContextError } from "@iotabox/types"
import { liveInstance } from "./live"

function actionOf(instanceId: string, actionId: string) {
  const live = liveInstance(instanceId)
  if (live === undefined)
    throw new ContextError("ENOENT", `widget instance ${instanceId} is not running`)
  const widget = live.definition.widget?.find(item => item.id === live.widgetId)
  const action = widget?.actions?.find(item => item.id === actionId)
  if (action === undefined)
    throw new ContextError("ENOENT", `widget action ${actionId} is missing`)
  return {
    action,
    ctx: live.ctx,
  }
}

/** 触发小组件动作, 进程内与沙箱驱动共用入口 */
export async function runWidgetAction(instanceId: string, actionId: string): Promise<void> {
  const { action, ctx } = actionOf(instanceId, actionId)
  await action.run(ctx)
}

/** 查询小组件动作是否可用 */
export async function widgetActionEnabled(instanceId: string, actionId: string): Promise<boolean> {
  try {
    const { action, ctx } = actionOf(instanceId, actionId)
    return (await action.enabled?.(ctx)) ?? true
  }
  catch {
    return false
  }
}
