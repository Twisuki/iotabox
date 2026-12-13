export interface BridgeReply {
  ok?: boolean
  code?: string
  text?: string
}

export interface PiTool {
  name: string
  label: string
  description: string
  parameters: Record<string, unknown>
  execute: (toolCallId: string, params: Record<string, unknown>) => Promise<{
    content: Array<{ type: string, text: string }>
    details: Record<string, unknown>
    isError?: boolean
  }>
}

export interface PiApi {
  registerTool: (tool: PiTool) => void
}

export interface ToolSpec {
  name: string
  bridge: string
  label: string
  description: string
  parameters: Record<string, unknown>
}
