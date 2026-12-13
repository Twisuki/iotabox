import type { TabApi } from "@iotabox/types"
import type { ContextOptions, Guard } from "./types"

export function createTabApi(options: ContextOptions, guard: Guard): TabApi {
  const { tab } = options.bindings

  return {
    setTitle: title => guard.require("tab:control", "tab.setTitle").then(() => {
      tab.setTitle(title)
    }),
    setBadge: text => guard.require("tab:control", "tab.setBadge").then(() => {
      tab.setBadge(text)
    }),
    focus: () => guard.require("tab:control", "tab.focus").then(() => {
      tab.focus()
    }),
    close: () => guard.require("tab:control", "tab.close").then(() => {
      tab.close()
    }),
    guard: fn => guard.require("tab:control", "tab.guard").then(() => tab.guard(fn)),
  }
}
