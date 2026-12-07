import type { Context } from "@iotabox/types"
import type { ReactNode } from "react"
import { Button, Flex, Text } from "@iotabox/ui"
import { useWorkbench } from "@/hooks/workbench"
import { getInstance, resolveAlert } from "@/runtime/host"

interface Renderable {
  ctx: Context
  component?: (props: { ctx: Context }) => ReactNode
}

export function App(): ReactNode {
  const { tabs, activeTabId, instances, notifications, alerts, plugins, open, close, select, dismiss } = useWorkbench()
  const current = activeTabId === null
    ? undefined
    : getInstance(activeTabId) as Renderable | undefined
  const Active = current?.component
  const alert = alerts.at(0)

  return (
    <div className="workbench">
      <header className="topBar">
        <Text variant="subtitle">iotabox</Text>
        <Flex gap={1} wrap>
          {plugins.map(entry => (
            <Button
              key={entry.manifest.id}
              size="sm"
              variant="ghost"
              onClick={() => open(entry.manifest.id)}
            >
              {entry.manifest.name}
            </Button>
          ))}
        </Flex>
      </header>

      <aside className="tabBar">
        {tabs.length === 0
          ? <Text variant="caption" tone="muted">暂无标签</Text>
          : tabs.map(tab => (
              <div
                key={tab.id}
                className={tab.id === activeTabId
                  ? "tabItem tabActive"
                  : "tabItem"}
              >
                <button className="tabLabel" type="button" onClick={() => select(tab.id)}>
                  <Text variant="body" truncate>{tab.title}</Text>
                </button>
                <button className="tabClose" type="button" onClick={() => close(tab.id)} aria-label="关闭">
                  关闭
                </button>
              </div>
            ))}
      </aside>

      <main className="content">
        {Active === undefined || current === undefined
          ? (
              <Flex direction="column" gap={2}>
                <Text variant="title">空标签页</Text>
                <Text tone="muted">从顶部栏打开一个插件</Text>
              </Flex>
            )
          : <Active ctx={current.ctx} />}
      </main>

      <footer className="dock">
        <Flex direction="column" gap={1} grow>
          <Text variant="caption" tone="muted">通知</Text>
          {notifications.length === 0
            ? <Text variant="caption" tone="muted">暂无通知</Text>
            : notifications.map(item => (
                <button key={item.id} className="notice" type="button" onClick={() => dismiss(item.id)}>
                  <Text variant="caption">{`[${item.level}] ${item.title}`}</Text>
                  {item.body === undefined
                    ? null
                    : <Text variant="caption" tone="muted">{item.body}</Text>}
                </button>
              ))}
        </Flex>

        <Flex direction="column" gap={1}>
          <Text variant="caption" tone="muted">实例</Text>
          {instances.length === 0
            ? <Text variant="caption" tone="muted">暂无实例</Text>
            : instances.map(item => (
                <Text key={item.instanceId} variant="caption">{`${item.instanceId} (${item.state})`}</Text>
              ))}
        </Flex>
      </footer>

      {alert === undefined
        ? null
        : (
            <div className="modalOverlay">
              <div className="modal">
                <Text variant="subtitle">{alert.title}</Text>
                {alert.body === undefined
                  ? null
                  : <Text tone="muted">{alert.body}</Text>}
                <Flex gap={2} justify="end">
                  <Button onClick={() => resolveAlert(alert.id, false)}>{alert.cancelText}</Button>
                  <Button
                    variant={alert.danger ? "danger" : "primary"}
                    onClick={() => resolveAlert(alert.id, true)}
                  >
                    {alert.confirmText}
                  </Button>
                </Flex>
              </div>
            </div>
          )}
    </div>
  )
}
