import type { Bridge } from "./types"
import { createAgent } from "./agent"
import { createClipboard } from "./clipboard"
import { createDialog } from "./dialog"
import { createFs } from "./fs"
import { createHost } from "./host"
import { createLog } from "./log"
import { createNet } from "./net"
import { createProcess } from "./process"
import { createStore } from "./store"
import { createWindow } from "./window"

export type * from "./types"

export function createBridge(): Bridge {
  return {
    fs: createFs(),
    dialog: createDialog(),
    clipboard: createClipboard(),
    process: createProcess(),
    net: createNet(),
    store: createStore(),
    log: createLog(),
    window: createWindow(),
    host: createHost(),
    agent: createAgent(),
  }
}
