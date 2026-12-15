import type { PluginDefinition, PluginManifest } from "@iotabox/types"
import { auditDefinition, parseManifest } from "@iotabox/plugin"
import * as debug from "@iotabox/plugin-debug"
import debugManifest from "@iotabox/plugin-debug/manifest.json"
import * as launcher from "@iotabox/plugin-launcher"
import launcherManifest from "@iotabox/plugin-launcher/manifest.json"
import * as library from "@iotabox/plugin-library"
import libraryManifest from "@iotabox/plugin-library/manifest.json"
import * as todo from "@iotabox/plugin-todo"
import todoManifest from "@iotabox/plugin-todo/manifest.json"
import { ContextError } from "@iotabox/types"
import { log } from "@/logger"

export interface BuiltinPlugin {
  manifest: PluginManifest
  definition: PluginDefinition
}

interface ModuleNamespace {
  default?: unknown
}

function define(manifest: unknown, mod: ModuleNamespace): BuiltinPlugin {
  const parsed = parseManifest(manifest)
  const audit = auditDefinition(mod.default, parsed)
  for (const warning of audit.warnings)
    log.warn(`plugin ${parsed.id}`, warning)
  if (audit.errors.length > 0)
    throw new ContextError("EINVAL", `内置插件 ${parsed.id} 定义不合法: ${audit.errors.join("; ")}`)

  return {
    manifest: parsed,
    definition: audit.definition,
  }
}

export const builtinPlugins: BuiltinPlugin[] = [
  define(debugManifest, debug),
  define(libraryManifest, library),
  define(launcherManifest, launcher),
  define(todoManifest, todo),
]
