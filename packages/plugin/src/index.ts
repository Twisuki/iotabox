import type { PluginManifest } from "@iotabox/types"
import { ContextError } from "@iotabox/types"

export type { DefinitionAudit, ManifestAudit } from "./audit"
export { auditDefinition, auditManifest, checkHostApi } from "./audit"

const ID_PATTERN = /^[a-z][a-z0-9-]*(?:\.[a-z][a-z0-9-]*)*$/

export interface LoadedPlugin {
  manifest: PluginManifest
  module?: unknown
  error?: string
}

function asString(raw: Record<string, unknown>, key: string, required = true): string | undefined {
  const value = raw[key]
  if (value === undefined) {
    if (required)
      throw new ContextError("EINVAL", `manifest field "${key}" is required`)
    return undefined
  }
  if (typeof value !== "string" || value.length === 0)
    throw new ContextError("EINVAL", `manifest field "${key}" must be a non-empty string`)
  return value
}

export function parseManifest(input: unknown): PluginManifest {
  if (typeof input !== "object" || input === null)
    throw new ContextError("EINVAL", "manifest must be an object")

  const raw = input as Record<string, unknown>
  const id = asString(raw, "id") as string
  if (!ID_PATTERN.test(id))
    throw new ContextError("EINVAL", `manifest id "${id}" is invalid`)

  const capabilities = raw.capabilities
  if (capabilities !== undefined && !Array.isArray(capabilities))
    throw new ContextError("EINVAL", "manifest field \"capabilities\" must be an array")

  return {
    id,
    name: asString(raw, "name") as string,
    version: asString(raw, "version") as string,
    hostApi: asString(raw, "hostApi") as string,
    entry: asString(raw, "entry", false),
    ui: raw.ui === true,
    multiInstance: raw.multiInstance !== false,
    capabilities: (capabilities as PluginManifest["capabilities"]) ?? [],
    autostart: raw.autostart === true,
    icon: asString(raw, "icon", false),
  }
}

export async function importModule(url: string): Promise<unknown> {
  try {
    return await import(url)
  }
  catch (error) {
    throw new ContextError("ENOENT", `failed to import ${url}`, error)
  }
}

export async function loadExternalPlugin(manifest: PluginManifest, baseUrl: string): Promise<LoadedPlugin> {
  const entry = manifest.entry ?? "index.js"
  const url = new URL(entry, baseUrl).href
  try {
    return { manifest, module: await importModule(url) }
  }
  catch (error) {
    return {
      manifest,
      error: error instanceof Error
        ? error.message
        : String(error),
    }
  }
}
