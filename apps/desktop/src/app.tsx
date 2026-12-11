import type { Context } from "@iotabox/types"
import type { ReactNode } from "react"
import type { TabView } from "@/stores/workbench"
import { cx } from "@iotabox/ui"
import { ErrorBoundary } from "@/components/error-boundary"
import { TabBar } from "@/components/layout/tab-bar"
import { TopBar } from "@/components/layout/top-bar"
import { AlertDialog } from "@/components/modal/alert-dialog"
import { ImportPluginDialog } from "@/components/modal/import-plugin"
import { PeekHost } from "@/components/notice/peek-host"
import { ToastHost } from "@/components/notice/toast-host"
import { useWorkbench } from "@/hooks/workbench"
import { closeTab, getInstance, getPageView, reportInstanceError } from "@/runtime/host"
import { builtinPages } from "@/runtime/pages"
import styles from "./app.module.css"

function renderContent(activeTabId: string | null, tabs: TabView[]): ReactNode {
  const tab = activeTabId === null
    ? undefined
    : tabs.find(item => item.id === activeTabId)

  if (tab === undefined) {
    const fallback = builtinPages.find(page => page.fallback === true)
    if (fallback === undefined)
      return null

    const view = getPageView(fallback.id)
    if (view === undefined)
      return null

    const Component = view.component
    return <Component page={view.page} />
  }

  if (tab.kind === "plugin") {
    const instance = getInstance(tab.id)
    const Component = instance?.component as ((props: { ctx: Context }) => ReactNode) | undefined
    if (instance === undefined || Component === undefined)
      return null

    return <Component ctx={instance.ctx} />
  }

  const view = getPageView(tab.pageId)
  if (view === undefined)
    return null

  const Component = view.component
  return <Component page={view.page} />
}

export function App(): ReactNode {
  const { activeTabId, sidebarCollapsed, tabs } = useWorkbench()
  const currentTab = activeTabId === null
    ? undefined
    : tabs.find(item => item.id === activeTabId)

  const reportError = (error: Error): void => {
    if (currentTab?.kind === "plugin")
      reportInstanceError(currentTab.id, error)
  }

  const closeCurrent = currentTab === undefined
    ? undefined
    : (): void => {
        void closeTab(currentTab.id)
      }

  return (
    <div className={cx(styles.workbench, sidebarCollapsed && styles.collapsed)}>
      <TopBar className={styles.top} />
      <TabBar className={styles.tabs} />

      <main className={styles.content}>
        <ErrorBoundary
          key={activeTabId ?? "empty"}
          onError={reportError}
          onClose={closeCurrent}
        >
          {renderContent(activeTabId, tabs)}
        </ErrorBoundary>
      </main>

      <PeekHost />
      <ToastHost />
      <AlertDialog />
      <ImportPluginDialog />
    </div>
  )
}
