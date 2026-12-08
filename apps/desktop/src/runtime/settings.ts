import type { HostSettings, HostSettingsPatch } from "@iotabox/types"
import { createBridge } from "@iotabox/bridge"
import { log } from "@/logger"
import { useWorkbenchStore } from "@/stores/workbench"
import { applyThemeSource } from "./theme"

const bridge = createBridge()

export function applySettings(settings: HostSettings): void {
  applyThemeSource(settings.theme.source)
  useWorkbenchStore.getState().setSidebarCollapsed(settings.layout.sidebarCollapsed)
}

export async function loadSettings(): Promise<HostSettings> {
  const settings = await bridge.host.settings()
  applySettings(settings)
  return settings
}

export async function updateSettings(patch: HostSettingsPatch): Promise<HostSettings> {
  const settings = await bridge.host.patchSettings(patch)
  applySettings(settings)
  return settings
}

export function toggleSidebar(): void {
  const collapsed = !useWorkbenchStore.getState().sidebarCollapsed
  useWorkbenchStore.getState().setSidebarCollapsed(collapsed)

  void updateSettings({
    layout: { sidebarCollapsed: collapsed },
  }).catch((error: unknown) => {
    log.warn("persist sidebar state failed", error)
  })
}
