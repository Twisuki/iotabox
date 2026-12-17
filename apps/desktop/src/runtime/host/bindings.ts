import type { ContextBindings } from "@iotabox/context"
import type { Host } from "@iotabox/core"
import type { InstanceInfo } from "@iotabox/types"
import { log } from "@/logger"
import { useHomeStore } from "@/stores/home"
import { useWorkbenchStore } from "@/stores/workbench"
import { focusSession, listAgentSessions, runAgentSession, startAgentSession } from "../agent/manager"
import { applySettings } from "../settings"
import { createTask } from "../tasks"
import { getEndpointRegistry } from "./endpoints"
import { notifications } from "./notifications"
import { rescanPlugins, setPluginEnabled } from "./plugin-admin"
import { bridge } from "./state"
import { storeBinding } from "./store"
import { uiGuards } from "./tabs"

export function createBindings(host: Host, info: InstanceInfo, controller: AbortController, closeTab: (id: string) => Promise<void>): ContextBindings {
  const { instanceId, pluginId, surface } = info
  const widget = surface === "widget"

  return {
    agent: {
      start: (owner, opts) => startAgentSession(owner, owner.access, opts),
      run: (owner, opts) => runAgentSession(owner, owner.access, opts),
      list: owner => Promise.resolve(listAgentSessions(owner)),
      focus: (_owner, sessionId) => focusSession(sessionId),
    },
    endpoints: {
      expose: (owner, name, handler) => getEndpointRegistry().expose(owner, name, handler),
      invoke: (owner, target, name, payload, opts) => getEndpointRegistry().invoke(owner, target, name, payload, opts),
      list: owner => getEndpointRegistry().list(owner),
    },
    net: {
      httpFetch: (owner, url, init) => bridge.net.httpFetch(url, init, owner),
      wsConnect: (owner, url, opts) => bridge.net.wsConnect(url, opts, owner),
    },
    settings: { changed: applySettings },
    task: {
      create: options => createTask(instanceId, options),
    },
    host: {
      setEnabled: (pluginId, enabled) => setPluginEnabled(host, pluginId, enabled),
      rescan: rescanPlugins,
    },
    ui: {
      setTitle: (title) => {
        if (widget) {
          const placementId = instanceId.startsWith("w-")
            ? instanceId.slice(2)
            : ""
          if (placementId === "") {
            log.warn("小组件实例 id 非法", instanceId)
            return
          }
          useHomeStore.getState().setWidgetTitle(placementId, title.trim() === ""
            ? null
            : title)
          return
        }
        useWorkbenchStore.getState().updateTab(instanceId, { title })
      },
      setBadge: (badge) => {
        if (widget) {
          log.warn("小组件没有角标", instanceId, badge)
          return
        }
        useWorkbenchStore.getState().updateTab(instanceId, { badge })
      },
      focus: () => {
        if (widget) {
          const target = host.listInstances({ pluginId, state: "running", hasTab: true })
            .find(item => item.surface === "tab")
          const state = useWorkbenchStore.getState()
          if (target !== undefined && state.tabs.some(tab => tab.id === target.instanceId)) {
            state.selectTab(target.instanceId)
            return
          }
          void host.start(pluginId).catch(() => undefined)
          return
        }
        useWorkbenchStore.getState().selectTab(instanceId)
      },
      close: () => {
        if (widget) {
          void host.stop(instanceId).catch(() => undefined)
          return
        }
        void closeTab(instanceId)
      },
      guard: (fn) => {
        if (widget)
          return () => undefined

        uiGuards.set(instanceId, fn)
        return () => {
          uiGuards.delete(instanceId)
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
