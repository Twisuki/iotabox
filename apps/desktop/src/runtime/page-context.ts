import type { AlertOptions, HostInfo, HostPathKind, HostSettings, HostSettingsPatch, NotifyOptions, PluginInfo } from "@iotabox/types"

export interface PageContext {
  notify: (opts: NotifyOptions) => void
  alert: (opts: AlertOptions) => Promise<boolean>
  host: {
    settings: () => Promise<HostSettings>
    patchSettings: (patch: HostSettingsPatch) => Promise<HostSettings>
    plugins: () => Promise<PluginInfo[]>
    setPluginEnabled: (id: string, enabled: boolean) => Promise<void>
    info: () => Promise<HostInfo>
    openPath: (kind: HostPathKind) => Promise<void>
    restart: () => Promise<void>
    quit: () => Promise<void>
  }
}
