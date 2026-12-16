import type { DeclaredCapability } from "@iotabox/types"

export interface AgentToolOwner {
  instanceId: string
  pluginId: string
}

export interface AgentTabInfo {
  id: string
  title: string
  kind: "plugin" | "page"
}

export interface AgentTaskOptions {
  title: string
  detail?: string
  progress?: { value?: number, label?: string }
}

export interface AgentTaskPatch {
  title?: string
  detail?: string | null
  progress?: { value?: number, label?: string } | null
}

export interface AgentToolDeps {
  listInstances: (owner: AgentToolOwner | null) => Promise<Array<{ instanceId: string, pluginId: string, state: string }>>
  listPlugins: (owner: AgentToolOwner | null) => Promise<Array<{ id: string, name: string, version: string, source: string, enabled: boolean }>>
  capabilitiesOf: (pluginId: string) => DeclaredCapability[]
  startInstance: (pluginId: string, payload: unknown) => Promise<string>
  stopInstance: (instanceId: string) => Promise<void>
  notify: (level: "info" | "success" | "warn" | "error", title: string, body?: string) => void
  toast: (level: "info" | "success" | "warn" | "error", title: string, body?: string) => void
  setPluginEnabled: (pluginId: string, enabled: boolean) => Promise<void>
  rescanPlugins: () => Promise<void>
  removePlugin: (pluginId: string) => Promise<void>
  storeGet: (pluginId: string, key: string) => unknown
  storeSet: (pluginId: string, key: string, value: unknown) => void
  confirm: (title: string, body: string) => Promise<boolean>
  listTabs: (owner: AgentToolOwner | null) => AgentTabInfo[]
  focusTab: (owner: AgentToolOwner | null, id: string) => void
  closeTab: (owner: AgentToolOwner | null, id: string) => Promise<void>
  guide: () => string
  createTemplate: (id: string, name: string, ui: boolean, widget: boolean) => Promise<string>
  buildPlugin: (dir: string) => Promise<string>
  installPlugin: (dir: string) => Promise<string>
  taskCreate: (owner: AgentToolOwner | null, session: string, options: AgentTaskOptions) => string
  taskPatch: (id: string, patch: AgentTaskPatch) => void
  taskFinish: (id: string, failed: boolean) => void
}

export interface AgentTool {
  capability: DeclaredCapability | null
  approval: boolean
  run: (owner: AgentToolOwner | null, args: Record<string, unknown>, session: string) => Promise<string>
}
