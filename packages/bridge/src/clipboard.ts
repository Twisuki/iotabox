import type { BridgeClipboard } from "./types"
import { call } from "./client"

export function createClipboard(): BridgeClipboard {
  return {
    readText: () => call("clipboard_read_text"),
    writeText: text => call("clipboard_write_text", { text }),
  }
}
