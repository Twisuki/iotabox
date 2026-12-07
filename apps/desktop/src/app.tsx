import type { ReactNode } from "react"
import { Button, Flex, Text } from "@iotabox/ui"

export function App(): ReactNode {
  return (
    <div className="workbench">
      <header className="topBar">
        <Text variant="subtitle">iotabox</Text>
        <Flex gap={2}>
          <Button size="sm" variant="ghost">插件</Button>
          <Button size="sm" variant="ghost">设置</Button>
        </Flex>
      </header>

      <aside className="tabBar">
        <Text variant="caption" tone="muted">暂无标签</Text>
      </aside>

      <main className="content">
        <Flex direction="column" gap={2}>
          <Text variant="title">空标签页</Text>
          <Text tone="muted">尚未加载任何插件实例</Text>
        </Flex>
      </main>

      <footer className="dock">
        <Text variant="caption" tone="muted">通知与实例状态</Text>
      </footer>
    </div>
  )
}
