import type { BridgeFs } from "./types"
import { call } from "./client"

export function createFs(): BridgeFs {
  return {
    readText: (path, root) => call("fs_read_text", { path, root }),
    writeText: (path, data, root) => call("fs_write_text", { path, data, root }),
    readBytes: async (path, root) => {
      const bytes = await call<number[]>("fs_read_bytes", { path, root })
      return new Uint8Array(bytes)
    },
    writeBytes: (path, data, root) => call("fs_write_bytes", {
      path,
      data: Array.from(data),
      root,
    }),
    list: (path, root) => call("fs_list", { path, root }),
    stat: (path, root) => call("fs_stat", { path, root }),
    mkdir: (path, opts, root) => call("fs_mkdir", { path, opts, root }),
    remove: (path, opts, root) => call("fs_remove", { path, opts, root }),
    rename: (path, next, root) => call("fs_rename", { path, next, root }),
    copy: (path, next, root) => call("fs_copy", { path, next, root }),
  }
}
