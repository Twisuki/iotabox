import type { ContextBindings } from "@iotabox/context"
import type { Host } from "@iotabox/core"
import { useWorkbenchStore } from "@/stores/workbench"
import { focusSession, listAgentSessions, runAgentSession, startAgentSession } from "../agent/manager"
import { applySettings } from "../settings"
import { createTask } from "../tasks"
import { notifications } from "./notifications"
import { rescanPlugins, setPluginEnabled } from "./plugin-admin"
import { storeBinding } from "./store"
import { tabGuards } from "./tabs"

export function createBindings(host: Host, instanceId: string, controller: AbortController, closeTab: (id: string) => Promise<void>): ContextBindings {
  return {
    agent: {
      start: (owner, opts) => startAgentSession(owner, owner.access, opts),
      run: (owner, opts) => runAgentSession(owner, owner.access, opts),
      list: owner => Promise.resolve(listAgentSessions(owner)),
      focus: (_owner, sessionId) => focusSession(sessionId),
    },
    settings: { changed: applySettings },
    task: {
      create: options => createTask(instanceId, options),
    },
    host: {
      setEnabled: (pluginId, enabled) => setPluginEnabled(host, pluginId, enabled),
      rescan: rescanPlugins,
    },
    tab: {
      setTitle: (title) => {
        useWorkbenchStore.getState().updateTab(instanceId, { title })
      },
      setBadge: (badge) => {
        useWorkbenchStore.getState().updateTab(instanceId, { badge })
      },
      focus: () => {
        useWorkbenchStore.getState().selectTab(instanceId)
      },
      close: () => {
        void closeTab(instanceId)
      },
      guard: (fn) => {
        tabGuards.set(instanceId, fn)
        return () => {
          tabGuards.delete(instanceId)
        }
      },
    },
    store: storeBinding,
    notifications,
    abort: (reason) => {
      controller.abort(reason)
    },
  }
}
