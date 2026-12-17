import type { DeclaredCapability, FsApi, FsBase } from "@iotabox/types"
import type { ContextOptions, Guard } from "./types"
import { ContextError } from "@iotabox/types"

const FS_CAPABILITY = {
  data: "fs:data",
  temp: "fs:temp",
  cwd: "fs:cwd",
  abs: "fs:abs",
} as const satisfies Record<FsBase, DeclaredCapability>

const DRIVE_PATTERN = /^[a-zA-Z]:/u

interface ResolvedPath {
  root: string | null
  target: string
}

function rootOf(base: Exclude<FsBase, "abs">, paths: ContextOptions["paths"]): string {
  const root = base === "data"
    ? paths.data
    : base === "temp"
      ? paths.temp
      : paths.cwd
  if (root === null || root === "")
    throw new ContextError("EUNAVAILABLE", `fs base ${base} is not available`)
  return root
}

/** 把相对路径解析到 root 内, 拒绝绝对路径与越界的 .. */
function resolveInside(root: string, path: string): string {
  const relative = path.replace(/\\/gu, "/")
  if (relative.startsWith("/") || DRIVE_PATTERN.test(relative))
    throw new ContextError("EPERM", `fs path must be relative to base: ${path}`)

  const segments: string[] = []
  for (const part of relative.split("/")) {
    if (part === "" || part === ".")
      continue
    if (part === "..") {
      if (segments.length === 0)
        throw new ContextError("EPERM", `fs path escapes base: ${path}`)
      segments.pop()
      continue
    }
    segments.push(part)
  }

  const base = root.replace(/\\/gu, "/").replace(/\/+$/u, "")
  if (segments.length === 0) {
    return base === ""
      ? "/"
      : base
  }
  return `${base}/${segments.join("/")}`
}

export function createFsApi(options: ContextOptions, guard: Guard): FsApi {
  const { bridge, paths } = options

  const resolvePath = (base: FsBase, path: string): Promise<ResolvedPath> => guard.require(
    FS_CAPABILITY[base],
    `fs.${base}`,
  ).then(() => {
    if (base === "abs")
      return { root: null, target: path }
    const root = rootOf(base, paths)
    return {
      root,
      target: resolveInside(root, path),
    }
  })

  return {
    readText: (base, path) => resolvePath(base, path)
      .then(({ root, target }) => bridge.fs.readText(target, root ?? undefined)),
    writeText: (base, path, data) => resolvePath(base, path)
      .then(({ root, target }) => bridge.fs.writeText(target, data, root ?? undefined)),
    readBytes: (base, path) => resolvePath(base, path)
      .then(({ root, target }) => bridge.fs.readBytes(target, root ?? undefined)),
    writeBytes: (base, path, data) => resolvePath(base, path)
      .then(({ root, target }) => bridge.fs.writeBytes(target, data, root ?? undefined)),
    list: (base, path) => resolvePath(base, path)
      .then(({ root, target }) => bridge.fs.list(target, root ?? undefined)),
    stat: (base, path) => resolvePath(base, path)
      .then(({ root, target }) => bridge.fs.stat(target, root ?? undefined)),
    mkdir: (base, path, opts) => resolvePath(base, path)
      .then(({ root, target }) => bridge.fs.mkdir(target, opts, root ?? undefined)),
    remove: (base, path, opts) => resolvePath(base, path)
      .then(({ root, target }) => bridge.fs.remove(target, opts, root ?? undefined)),
    rename: (base, path, next) => Promise.all([
      resolvePath(base, path),
      resolvePath(base, next),
    ])
      .then(([from, to]) => bridge.fs.rename(from.target, to.target, from.root ?? undefined)),
    copy: (base, path, next) => Promise.all([
      resolvePath(base, path),
      resolvePath(base, next),
    ])
      .then(([from, to]) => bridge.fs.copy(from.target, to.target, from.root ?? undefined)),
  }
}
