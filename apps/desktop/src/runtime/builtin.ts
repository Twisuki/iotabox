import type { PluginManifest, PluginModule } from "@iotabox/types"
import { parseManifest } from "@iotabox/plugin"
import * as debug from "@iotabox/plugin-debug"
import debugManifest from "@iotabox/plugin-debug/manifest.json"
import * as home from "@iotabox/plugin-home"
import homeManifest from "@iotabox/plugin-home/manifest.json"
import * as launcher from "@iotabox/plugin-launcher"
import launcherManifest from "@iotabox/plugin-launcher/manifest.json"
import * as settings from "@iotabox/plugin-settings"
import settingsManifest from "@iotabox/plugin-settings/manifest.json"

export interface BuiltinPlugin {
  manifest: PluginManifest
  module: PluginModule
}

interface ModuleShape {
  default?: unknown
  hooks?: PluginModule["hooks"]
}

function define(manifest: unknown, mod: ModuleShape): BuiltinPlugin {
  return {
    manifest: parseManifest(manifest),
    module: {
      default: mod.default as PluginModule["default"],
      hooks: mod.hooks,
    },
  }
}

export const builtinPlugins: BuiltinPlugin[] = [
  define(debugManifest, debug),
  define(homeManifest, home),
  define(launcherManifest, launcher),
  define(settingsManifest, settings),
]
