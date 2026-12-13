import type { BridgeWindow } from "./types"
import { call } from "./client"

export function createWindow(): BridgeWindow {
  return {
    geometry: () => call("window_geometry"),
    setSize: (width, height) => call("window_set_size", { width, height }),
    minimize: () => call("window_minimize"),
    toggleMaximize: () => call("window_toggle_maximize"),
    toggleFullscreen: () => call("window_toggle_fullscreen"),
    close: () => call("window_close"),
    applyChrome: () => call("window_apply_chrome"),
  }
}
