import type { UiApi } from "@iotabox/types"
import type { ContextOptions, Guard } from "./types"
import { notReady } from "./guard"

export function createUiApi(options: ContextOptions, guard: Guard): UiApi {
  return {
    setThemeSource: () => notReady("ui.setThemeSource"),
    resize: opts => guard.require("ui:window", "ui.resize")
      .then(() => options.bridge.window.setSize(opts.width, opts.height)),
  }
}
