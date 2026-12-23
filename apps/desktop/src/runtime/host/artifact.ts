import type { RegistryEntry } from "@iotabox/core"
import type { SandboxPluginInput } from "../sandbox/session"
import { ContextError } from "@iotabox/types"
import { bridge } from "./state"

function joinPath(base: string, name: string): string {
  return `${base.replace(/[\\/]+$/u, "")}/${name}`
}

/** 读取插件构建产物 (entry 与 index.css), 供沙箱会话加载 */
export async function loadPluginArtifact(entry: RegistryEntry): Promise<SandboxPluginInput> {
  if (entry.source !== "external" || entry.baseUrl === undefined)
    throw new ContextError("ENOENT", `plugin ${entry.manifest.id} has no sandbox artifact`)

  const code = await bridge.fs.readText(joinPath(entry.baseUrl, entry.manifest.entry ?? "index.js"))
  const css = await bridge.fs.readText(joinPath(entry.baseUrl, "index.css")).catch(() => null)
  return {
    code,
    css,
  }
}
