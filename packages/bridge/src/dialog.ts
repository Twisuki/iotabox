import type { BridgeDialog } from "./types"
import { call } from "./client"

export function createDialog(): BridgeDialog {
  return {
    pickFolder: title => call("dialog_pick_folder", { title }),
    pickFile: (title, extensions) => call("dialog_pick_file", { title, extensions }),
  }
}
