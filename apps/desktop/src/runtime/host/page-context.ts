import type { Host } from "@iotabox/core"
import type { PageContext } from "../page-context"
import { loadCredentials, openAgentDir, probeActiveProviders, removeCredential, saveCredential } from "../agent/credentials"
import { loadSettings, updateSettings } from "../settings"
import { confirmHost, notifHost } from "./notifications"
import { setPluginEnabled } from "./plugin-admin"
import { bridge } from "./state"

export interface PageContextDeps {
  host: Host
  restart: () => Promise<void>
  quit: () => Promise<void>
}

export function createPageContext({ host, restart, quit }: PageContextDeps): PageContext {
  return {
    notify: opts => notifHost(opts.level ?? "info", opts.title, opts.body),
    alert: opts => confirmHost({
      title: opts.title,
      body: opts.body,
      confirmText: opts.confirmText,
      cancelText: opts.cancelText,
      danger: opts.danger,
    }),
    host: {
      settings: loadSettings,
      patchSettings: updateSettings,
      plugins: async () => host.listPlugins().map(entry => ({
        ...entry.manifest,
        source: entry.source,
        enabled: entry.enabled,
        loaded: true,
      })),
      setPluginEnabled: (pluginId, enabled) => setPluginEnabled(host, pluginId, enabled),
      info: async () => {
        const paths = await bridge.host.paths()
        return {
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
        }
      },
      openPath: kind => bridge.host.paths().then(paths => bridge.host.openPath(paths[kind])),
      restart,
      quit,
    },
    credentials: {
      load: () => loadCredentials(),
      save: (provider, key) => saveCredential(provider, key),
      remove: provider => removeCredential(provider),
      probe: () => probeActiveProviders(),
      open: () => openAgentDir(),
    },
  }
}
