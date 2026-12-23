import type { PluginManifest } from "@iotabox/types"
import { parseManifest } from "@iotabox/plugin"
import debugManifest from "@iotabox/plugin-debug/manifest.json"
import launcherManifest from "@iotabox/plugin-launcher/manifest.json"
import libraryManifest from "@iotabox/plugin-library/manifest.json"
import todoManifest from "@iotabox/plugin-todo/manifest.json"

/** 内置插件清单; 产物由构建脚本打包到资源目录, 运行态与外部插件一样走沙箱 */
export const builtinPlugins: PluginManifest[] = [
  parseManifest(debugManifest),
  parseManifest(libraryManifest),
  parseManifest(launcherManifest),
  parseManifest(todoManifest),
]
