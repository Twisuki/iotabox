import type { BridgeHost } from "./types"
import { call } from "./client"

export function createHost(): BridgeHost {
  return {
    settings: () => call("host_settings"),
    patchSettings: patch => call("host_patch_settings", { patch }),
    paths: () => call("host_paths"),
    openPath: path => call("host_open_path", { path }),
    restart: () => call("host_restart"),
    setHotkey: accelerator => call("host_set_hotkey", { accelerator }),
    quit: () => call("host_quit"),
  }
}
