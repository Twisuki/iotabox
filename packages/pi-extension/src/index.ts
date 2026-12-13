import type { PiApi } from "./types"
import { forward } from "./forward"
import { SPECS } from "./tools"

export default function (pi: PiApi): void {
  for (const spec of SPECS) {
    pi.registerTool({
      name: spec.name,
      label: spec.label,
      description: spec.description,
      parameters: spec.parameters,
      async execute(_toolCallId, params) {
        try {
          const reply = await forward(spec.bridge, params ?? {})
          return {
            content: [
              { type: "text", text: reply.text ?? "宿主没有返回内容" },
            ],
            details: { code: reply.code ?? null },
            isError: reply.ok !== true,
          }
        }
        catch (error) {
          return {
            content: [
              { type: "text", text: `宿主不可达: ${String(error)}` },
            ],
            details: { code: "EUNAVAILABLE" },
            isError: true,
          }
        }
      },
    })
  }
}

export { NAMES } from "./tools"
