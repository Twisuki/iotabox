import type { HostSettings, HostSettingsPatch } from "@iotabox/types"
import { createBridge } from "@iotabox/bridge"
import { DEFAULT_KEYBOARD } from "@iotabox/types"
import { log } from "@/logger"
import { useAgentStore } from "@/stores/agent"
import { useWorkbenchStore } from "@/stores/workbench"
import { applyKeyboard } from "./keyboard"
import { applyTheme, DEFAULT_PRIMARY } from "./theme"

const bridge = createBridge()

function normalize(settings: HostSettings): HostSettings {
  const theme = settings.theme as Partial<HostSettings["theme"]> | undefined
  const primary = theme?.primary as Partial<HostSettings["theme"]["primary"]> | undefined
  const agent = settings.agent as Partial<HostSettings["agent"]> & { expandByDefault?: boolean } | undefined
  const legacyExpanded = agent?.expandByDefault === true

  return {
    ...settings,
    keyboard: {
      ...DEFAULT_KEYBOARD,
      ...(settings.keyboard as Partial<HostSettings["keyboard"]> | undefined),
    },
    agent: {
      appendPrompt: agent?.appendPrompt ?? "",
      expandThinking: agent?.expandThinking ?? legacyExpanded,
      expandTools: agent?.expandTools ?? legacyExpanded,
    },
    theme: {
      source: theme?.source ?? "system",
      primary: {
        hue: typeof primary?.hue === "number"
          ? primary.hue
          : DEFAULT_PRIMARY.hue,
        chroma: typeof primary?.chroma === "number"
          ? primary.chroma
          : undefined,
      },
    },
  }
}

export function applySettings(settings: HostSettings): void {
  applyTheme(settings.theme)
  applyKeyboard(settings.keyboard)
  useWorkbenchStore.getState().setSidebarCollapsed(settings.layout.sidebarCollapsed)
  useAgentStore.getState().setExpand({
    thinking: settings.agent?.expandThinking === true,
    tools: settings.agent?.expandTools === true,
  })
}

export async function loadSettings(): Promise<HostSettings> {
  const settings = normalize(await bridge.host.settings())
  applySettings(settings)
  return settings
}

export async function updateSettings(patch: HostSettingsPatch): Promise<HostSettings> {
  const settings = normalize(await bridge.host.patchSettings(patch))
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
