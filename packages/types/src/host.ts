import type { LogLevel } from "./log"
import type { PluginInfo } from "./manifest"
import type { ThemeSettings } from "./theme"

export interface KeyboardSettings {
  /** 显示/隐藏窗口, 系统级, 窗口隐藏时仍生效 */
  toggleWindow: string
  closeTab: string
  nextTab: string
  prevTab: string
  toggleSidebar: string
  openSettings: string
  reopenTab: string
  reloadTab: string
  toggleFullscreen: string
}

export const DEFAULT_KEYBOARD: KeyboardSettings = {
  toggleWindow: "Alt+I",
  closeTab: "Ctrl+W",
  nextTab: "Ctrl+Tab",
  prevTab: "Ctrl+Shift+Tab",
  toggleSidebar: "Ctrl+B",
  openSettings: "Ctrl+,",
  reopenTab: "Ctrl+Shift+T",
  reloadTab: "F5",
  toggleFullscreen: "F11",
}

export type StartupPage = "new-tab" | "home"

export interface HostSettings {
  theme: ThemeSettings
  keyboard: KeyboardSettings
  layout: { sidebarCollapsed: boolean }
  startup: { page: StartupPage, autostart: string[] }
  agent: { appendPrompt: string, expandThinking: boolean, expandTools: boolean }
  plugins: { disabled: string[] }
  log: { level: LogLevel }
}

export interface HostSettingsPatch {
  theme?: Partial<HostSettings["theme"]>
  keyboard?: Partial<KeyboardSettings>
  layout?: Partial<HostSettings["layout"]>
  startup?: Partial<HostSettings["startup"]>
  agent?: Partial<HostSettings["agent"]>
  plugins?: Partial<HostSettings["plugins"]>
  log?: Partial<HostSettings["log"]>
}

export type HostPathKind = "root" | "data" | "plugins" | "logs" | "temp" | "agent" | "workspace"

export interface HostInfo {
  version: string
  identifier: string
  paths: {
    root: string
    data: string
    plugins: string
    logs: string
    temp: string
    agent: string
    workspace: string
  }
}

export interface HostApi {
  plugins: () => Promise<PluginInfo[]>
  info: () => Promise<HostInfo>
  setEnabled: (id: string, enabled: boolean) => Promise<void>
  rescan: () => Promise<void>
  openPath: (kind: HostPathKind) => Promise<void>
  restart: () => Promise<void>
  settings: () => Promise<HostSettings>
  patchSettings: (patch: HostSettingsPatch) => Promise<HostSettings>
  quit: () => Promise<void>
}
