import type { ChatItem, ChatMessage, ChatPart } from "@/runtime/agent/chat"

export interface PartSegment {
  id: string
  label: "生成中" | "助手" | null
  parts: ChatPart[]
}

export function textOf(item: Extract<ChatItem, { kind: "message" }>): string {
  return item.parts
    .filter(part => part.kind === "text")
    .map(part => part.kind === "text"
      ? part.text
      : "")
    .join("")
    .trim()
}

/** 把消息切成段落, 结论与思考不连在一起 */
export function segmentsOf(item: ChatMessage): PartSegment[] {
  if (item.parts.length === 0) {
    return [
      {
        id: item.id,
        label: item.pending ? "生成中" : "助手",
        parts: [],
      },
    ]
  }

  const groups: { id: string, parts: ChatPart[] }[] = []

  for (const part of item.parts) {
    const current = groups.at(-1)
    const isNew = current === undefined
      || part.kind === "thinking"
      || (part.kind === "text" && current.parts.some(prev => prev.kind !== "text"))

    if (isNew) {
      groups.push({
        id: part.id,
        parts: [part],
      })
    }
    else {
      current.parts.push(part)
    }
  }

  return groups.map((group): PartSegment => ({
    ...group,
    label: group.parts.some(part => part.kind === "text")
      ? (item.pending ? "生成中" : "助手")
      : null,
  }))
}

export function formatDuration(ms: number): string {
  const total = Math.floor(ms / 1000)
  const minutes = Math.floor(total / 60)
  const seconds = total % 60
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`
}
