import type { SpawnPayload } from "./client"
import type { BridgeProcess } from "./types"
import { call, execOptions, waitForExit } from "./client"

export function createProcess(): BridgeProcess {
  return {
    exec: (command, args, opts) => call("process_exec", {
      command,
      args,
      opts: execOptions(opts),
    }),
    spawn: async (command, args, opts) => {
      const { pid } = await call<SpawnPayload>("process_spawn", {
        command,
        args,
        opts: execOptions(opts),
      })
      let exited: Promise<number> | undefined
      return {
        pid,
        stdout: null,
        stderr: null,
        get exited() {
          exited ??= waitForExit(pid)
          return exited
        },
        kill: async () => {
          await call("process_kill", { pid })
        },
      }
    },
    which: command => call("process_which", { command }),
    open: target => call("process_open", { target }),
  }
}
