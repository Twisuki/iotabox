export type FsBase = "data" | "temp" | "cwd" | "abs"

export interface FileEntry {
  name: string
  kind: "file" | "dir"
  size: number
  mtime: number
}

export interface FsApi {
  readText: (base: FsBase, path: string) => Promise<string>
  writeText: (base: FsBase, path: string, data: string) => Promise<void>
  readBytes: (base: FsBase, path: string) => Promise<Uint8Array>
  writeBytes: (base: FsBase, path: string, data: Uint8Array) => Promise<void>
  list: (base: FsBase, path: string) => Promise<FileEntry[]>
  stat: (base: FsBase, path: string) => Promise<FileEntry>
  mkdir: (base: FsBase, path: string, opts?: { recursive?: boolean }) => Promise<void>
  remove: (base: FsBase, path: string, opts?: { recursive?: boolean }) => Promise<void>
  rename: (base: FsBase, path: string, next: string) => Promise<void>
  copy: (base: FsBase, path: string, next: string) => Promise<void>
}
