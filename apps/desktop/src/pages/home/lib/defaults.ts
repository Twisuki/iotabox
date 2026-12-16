import type { WidgetPlacement } from "@iotabox/types"
import { DEFAULT_WIDGET_SPAN } from "@iotabox/types"
import { BUILTIN_PLUGIN_ID } from "@/widgets"
import { newPlacement } from "./config"

/** 首次进入主页时的默认摆放 */
export function defaultPlacements(): WidgetPlacement[] {
  return [
    newPlacement(BUILTIN_PLUGIN_ID, "hello", DEFAULT_WIDGET_SPAN),
    newPlacement(BUILTIN_PLUGIN_ID, "launcher", DEFAULT_WIDGET_SPAN),
    newPlacement(BUILTIN_PLUGIN_ID, "clock", { w: 4, h: 2 }),
  ]
}
