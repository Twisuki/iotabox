import type { TaskProgress } from "@iotabox/types"

/** 把工具参数归一化为任务进度: 数字与对象都接受, null 表示清空 */
export function toProgress(value: unknown): TaskProgress | null | undefined {
  if (value === null)
    return null

  if (typeof value === "number") {
    return {
      value: Math.min(Math.max(value, 0), 1),
    }
  }

  if (typeof value !== "object" || Array.isArray(value))
    return undefined

  const { value: ratio, label } = value as { value?: unknown, label?: unknown }

  return {
    ...(typeof ratio === "number"
      ? {
          value: Math.min(Math.max(ratio, 0), 1),
        }
      : {}),
    ...(typeof label === "string"
      ? { label }
      : {}),
  }
}
