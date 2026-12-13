import type { BridgeStore } from "./types"
import { call } from "./client"

export function createStore(): BridgeStore {
  return {
    read: file => call("store_read", { file }),
    write: (file, value) => call("store_write", { file, value }),
    remove: file => call("store_remove", { file }),
  }
}
