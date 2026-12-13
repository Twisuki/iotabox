import type { DeclaredCapability, FsApi, FsBase } from "@iotabox/types"
import type { ContextOptions, Guard } from "./types"
import { ContextError } from "@iotabox/types"

const FS_CAPABILITY = {
  data: "fs:data",
  temp: "fs:temp",
  cwd: "fs:cwd",
  abs: "fs:abs",
} as const satisfies Record<FsBase, DeclaredCapability>

export function createFsApi(options: ContextOptions, guard: Guard): FsApi {
  const { bridge, paths } = options

  const absolute = (base: FsBase, path: string): Promise<string> => guard.require(
    FS_CAPABILITY[base],
    `fs.${base}`,
  ).then(() => {
    if (base === "abs")
      return path

    const root = base === "data"
      ? paths.data
      : base === "temp"
        ? paths.temp
        : paths.cwd
    if (root === null || root === "")
      throw new ContextError("EUNAVAILABLE", `fs base ${base} is not available`)
    return `${root}/${path}`
  })

  return {
    readText: (base, path) => absolute(base, path).then(target => bridge.fs.readText(target)),
    writeText: (base, path, data) => absolute(base, path)
      .then(target => bridge.fs.writeText(target, data)),
    readBytes: (base, path) => absolute(base, path)
      .then(target => bridge.fs.readBytes(target)),
    writeBytes: (base, path, data) => absolute(base, path)
      .then(target => bridge.fs.writeBytes(target, data)),
    list: (base, path) => absolute(base, path).then(target => bridge.fs.list(target)),
    stat: (base, path) => absolute(base, path).then(target => bridge.fs.stat(target)),
    mkdir: (base, path, opts) => absolute(base, path)
      .then(target => bridge.fs.mkdir(target, opts)),
    remove: (base, path, opts) => absolute(base, path)
      .then(target => bridge.fs.remove(target, opts)),
    rename: (base, path, next) => absolute(base, path)
      .then(target => absolute(base, next)
        .then(nextTarget => bridge.fs.rename(target, nextTarget))),
    copy: (base, path, next) => absolute(base, path)
      .then(target => absolute(base, next)
        .then(nextTarget => bridge.fs.copy(target, nextTarget))),
  }
}
