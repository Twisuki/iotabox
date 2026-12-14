import type { WidgetPlacement } from "@iotabox/types"
import { BUILTIN_PLUGIN_ID } from "@/runtime/widgets"
import { newPlacement } from "./config"

/** 首次进入主页时的默认摆放 */
export function defaultPlacements(): WidgetPlacement[] {
  return [
    newPlacement(BUILTIN_PLUGIN_ID, "hello", "2x2"),
  ]
}
