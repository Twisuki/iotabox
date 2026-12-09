import type { Context } from "@iotabox/types"
import type { ReactNode } from "react"
import { Icon } from "@iotabox/icons"
import { cx, Empty, Flex } from "@iotabox/ui"
import { TabBar } from "@/components/layout/tab-bar"
import { TopBar } from "@/components/layout/top-bar"
import { AlertDialog } from "@/components/modal/alert-dialog"
import { ImportPluginDialog } from "@/components/modal/import-plugin"
import { ToastHost } from "@/components/notice/toast-host"
import { useWorkbench } from "@/hooks/workbench"
import { getInstance } from "@/runtime/host"
import styles from "./app.module.css"

interface Renderable {
  ctx: Context
  component?: (props: { ctx: Context }) => ReactNode
}

export function App(): ReactNode {
  const { activeTabId, sidebarCollapsed } = useWorkbench()
  const current = activeTabId === null
    ? undefined
    : getInstance(activeTabId) as Renderable | undefined
  const Active = current?.component

  return (
    <div className={cx(styles.workbench, sidebarCollapsed && styles.collapsed)}>
      <TopBar className={styles.top} />
      <TabBar className={styles.tabs} />

      <main className={styles.content}>
        {Active === undefined || current === undefined
          ? (
              <Flex direction="column" justify="center" align="center" className={styles.placeholder}>
                <Empty
                  icon={<Icon name="plugin.puzzle" />}
                  title="新标签页"
                  description="从顶栏的插件列表打开一个插件"
                />
              </Flex>
            )
          : <Active ctx={current.ctx} />}
      </main>

      <ToastHost />
      <AlertDialog />
      <ImportPluginDialog />
    </div>
  )
}
