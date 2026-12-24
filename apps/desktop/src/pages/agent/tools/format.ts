export function formatDuration(ms: number): string {
  const total = Math.floor(ms / 1000)
  const minutes = Math.floor(total / 60)
  const seconds = total % 60
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`
}

/** 取首行并按长度截断 */
export function firstLine(text: string, max: number): string {
  const line = text.split("\n", 1)[0] ?? ""
  const trimmed = line.trim()
  return trimmed.length > max
    ? `${trimmed.slice(0, max)}...`
    : trimmed
}

/** 把绝对路径缩成会话 cwd 下的相对路径; 不在 cwd 内返回 null, 本身相对则原样返回 */
export function relPath(cwd: string | null, path: string | null | undefined): string | null {
  if (path === null || path === undefined || path === "")
    return null

  const target = path.replace(/\\/g, "/")
  if (!/^(?:[a-z]:\/|\/)/i.test(target))
    return target
  if (cwd === null || cwd === "")
    return null

  const base = cwd.replace(/\\/g, "/").replace(/\/+$/, "")
  const lowerBase = base.toLowerCase()
  const lowerTarget = target.toLowerCase()
  if (lowerTarget === lowerBase)
    return "."
  if (lowerTarget.startsWith(`${lowerBase}/`))
    return target.slice(base.length + 1)
  return null
}
