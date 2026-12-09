import type { DeclaredCapability, PluginManifest, PluginSource } from "@iotabox/types"
import { BUILTIN_ONLY_CAPABILITIES, CAPABILITIES, ContextError } from "@iotabox/types"
import { satisfies, validRange } from "semver"

const ENTRY_PATTERN = /^[\w.-]+\.js$/

export interface ManifestAudit {
  /** 阻断加载的问题 */
  errors: string[]
  /** 记录但不阻断的问题 */
  warnings: string[]
}

function isKnownCapability(capability: string): boolean {
  if ((CAPABILITIES as readonly string[]).includes(capability))
    return true
  return /^endpoints:invoke:[\w.-]+$/.test(capability)
}

function auditEntry(manifest: PluginManifest): string[] {
  const entry = manifest.entry ?? "index.js"
  if (!ENTRY_PATTERN.test(entry))
    return [`清单字段 "entry" 需为同级 js 文件名, 当前为 ${entry}`]
  return []
}

function auditCapabilities(capabilities: DeclaredCapability[], source: PluginSource): ManifestAudit {
  const errors: string[] = []
  const warnings: string[] = []
  const builtinOnly = BUILTIN_ONLY_CAPABILITIES as readonly string[]

  for (const capability of capabilities) {
    if (!isKnownCapability(capability)) {
      errors.push(`未知 capability: ${capability}`)
      continue
    }
    if (source !== "builtin" && builtinOnly.includes(capability))
      warnings.push(`capability ${capability} 仅内置插件可得, 已忽略`)
  }

  return { errors, warnings }
}

/** 校验清单的产物侧约束, 构建期与加载期共用 */
export function auditManifest(manifest: PluginManifest, source: PluginSource = "external"): ManifestAudit {
  const capabilities = auditCapabilities(manifest.capabilities ?? [], source)
  return {
    errors: [
      ...auditEntry(manifest),
      ...capabilities.errors,
    ],
    warnings: capabilities.warnings,
  }
}

/** 校验宿主 api 版本范围, 不兼容时抛 EINVAL */
export function checkHostApi(manifest: PluginManifest, hostVersion: string): void {
  if (validRange(manifest.hostApi) === null)
    throw new ContextError("EINVAL", `插件 ${manifest.id} 的 hostApi 不是合法范围: ${manifest.hostApi}`)
  if (!satisfies(hostVersion, manifest.hostApi))
    throw new ContextError("EINVAL", `插件 ${manifest.id} 需要 hostApi ${manifest.hostApi}, 当前宿主为 ${hostVersion}`)
}
