import type { InstanceState } from "@iotabox/types"
import type { ColorName } from "@iotabox/ui"
import type { InstanceView } from "@/stores/workbench"

export type InstanceKind = "tab" | "widget" | "background"

export interface InstanceTypeMeta {
  label: string
  color: ColorName
}

export const KIND_LABEL: Record<InstanceKind, string> = {
  tab: "标签页",
  widget: "小组件",
  background: "后台",
}

export const STATE_META: Record<InstanceState, InstanceTypeMeta> = {
  starting: { label: "启动中", color: "primary" },
  running: { label: "运行中", color: "green" },
  stopping: { label: "停止中", color: "orange" },
  failed: { label: "失败", color: "red" },
}

/** 实例的承载类型: 小组件 / 标签页 / 后台 */
export function kindOf(instance: InstanceView): InstanceKind {
  if (instance.surface === "widget")
    return "widget"
  return instance.hasTab
    ? "tab"
    : "background"
}
