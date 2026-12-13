import type { HostApi } from "@iotabox/types"
import type { ContextOptions, Guard } from "./types"
import { pluginInfo } from "./lib"

export function createHostApi(options: ContextOptions, guard: Guard): HostApi {
  const { bridge, host, bindings } = options

  return {
    plugins: () => guard.require("host:manage", "host.plugins")
      .then(() => host.listPlugins().map(pluginInfo)),
    info: () => guard.require("host:manage", "host.info")
      .then(() => bridge.host.paths().then(paths => ({
        version: paths.version,
        identifier: paths.identifier,
        paths: {
          root: paths.root,
          data: paths.data,
          plugins: paths.plugins,
          logs: paths.logs,
          temp: paths.temp,
          agent: paths.agent,
          workspace: paths.workspace,
        },
      }))),
    setEnabled: (id, enabled) => guard.require("host:manage", "host.setEnabled")
      .then(() => bindings.host.setEnabled(id, enabled)),
    rescan: () => guard.require("host:manage", "host.rescan").then(() => bindings.host.rescan()),
    openPath: kind => guard.require("host:manage", "host.openPath")
      .then(() => bridge.host.paths()
        .then(paths => bridge.host.openPath(paths[kind]))),
    restart: () => guard.require("host:manage", "host.restart").then(() => bridge.host.restart()),
    settings: () => guard.require("host:manage", "host.settings")
      .then(() => bridge.host.settings()),
    patchSettings: patch => guard.require("host:manage", "host.patchSettings")
      .then(() => bridge.host.patchSettings(patch).then((settings) => {
        bindings.settings.changed(settings)
        return settings
      })),
    quit: () => guard.require("host:manage", "host.quit")
      .then(() => bridge.host.quit()),
  }
}
