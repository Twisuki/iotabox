import type { RegistryEntry } from "@iotabox/core"
import type { SandboxPluginInput } from "../sandbox/session"
import { ContextError } from "@iotabox/types"
import { bridge, hostPaths } from "./state"

function joinPath(base: string, name: string): string {
  const trimmed = base.replace(/[\\/]+$/u, "")
  if (trimmed.startsWith("\\\\?\\"))
    return `${trimmed}\\${name.replace(/\//gu, "\\")}`
  return `${trimmed}/${name}`
}

function baseUrlOf(entry: RegistryEntry): string | undefined {
  if (entry.source === "builtin") {
    if (hostPaths.builtinPlugins === "")
      return undefined
    return joinPath(hostPaths.builtinPlugins, entry.manifest.id)
  }
  return entry.baseUrl
}

/** 读取插件构建产物 (entry 与 index.css), 供沙箱会话加载 */
export async function loadPluginArtifact(entry: RegistryEntry): Promise<SandboxPluginInput> {
  const baseUrl = baseUrlOf(entry)
  if (baseUrl === undefined)
    throw new ContextError("ENOENT", `plugin ${entry.manifest.id} has no sandbox artifact`)

  const code = await bridge.fs.readText(joinPath(baseUrl, entry.manifest.entry ?? "index.js"))
  const css = await bridge.fs.readText(joinPath(baseUrl, "index.css")).catch(() => null)
  return {
    code,
    css,
  }
}
