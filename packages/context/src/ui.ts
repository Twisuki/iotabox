import type { UiApi } from "@iotabox/types"
import type { ContextOptions, Guard } from "./types"

export function createUiApi(options: ContextOptions, guard: Guard): UiApi {
  const { ui } = options.bindings

  return {
    surface: options.surface,
    widgetId: options.widgetId,
    setTitle: title => guard.require("ui:control", "ui.setTitle").then(() => {
      ui.setTitle(title)
    }),
    setBadge: text => guard.require("ui:control", "ui.setBadge").then(() => {
      ui.setBadge(text)
    }),
    focus: () => guard.require("ui:control", "ui.focus").then(() => {
      ui.focus()
    }),
    close: () => guard.require("ui:control", "ui.close").then(() => {
      ui.close()
    }),
    guard: fn => guard.require("ui:control", "ui.guard").then(() => ui.guard(fn)),
  }
}
