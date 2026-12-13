import type { BridgeFs } from "./types"
import { call } from "./client"

export function createFs(): BridgeFs {
  return {
    readText: path => call("fs_read_text", { path }),
    writeText: (path, data) => call("fs_write_text", { path, data }),
    readBytes: async (path) => {
      const bytes = await call<number[]>("fs_read_bytes", { path })
      return new Uint8Array(bytes)
    },
    writeBytes: (path, data) => call("fs_write_bytes", {
      path,
      data: Array.from(data),
    }),
    list: path => call("fs_list", { path }),
    stat: path => call("fs_stat", { path }),
    mkdir: (path, opts) => call("fs_mkdir", { path, opts }),
    remove: (path, opts) => call("fs_remove", { path, opts }),
    rename: (path, next) => call("fs_rename", { path, next }),
    copy: (path, next) => call("fs_copy", { path, next }),
  }
}
