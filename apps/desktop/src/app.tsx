import type { Context } from "@iotabox/types"
import type { ReactNode } from "react"
import type { TabView } from "@/stores/workbench"
import { cx } from "@iotabox/ui"
import { useRef } from "react"
import { ErrorBoundary } from "@/components/error-boundary"
import { TabBar } from "@/components/layout/tab-bar"
import { TopBar } from "@/components/layout/top-bar"
import { AlertDialog } from "@/components/modal/alert-dialog"
import { InstallPluginDialog } from "@/components/modal/install-plugin"
import { PeekHost } from "@/components/notice/peek-host"
import { ToastHost } from "@/components/notice/toast-host"
import { TextMenu } from "@/components/text-menu"
import { useWorkbench } from "@/hooks/workbench"
import { closeTab, getInstance, getPageView, reportInstanceError } from "@/runtime/host"
import { builtinPages } from "@/runtime/pages"
import styles from "./app.module.css"

function PluginView({ tabId }: Readonly<{ tabId: string }>): ReactNode {
  const instance = getInstance(tabId)
  const View = instance?.view as ((props: { ctx: Context }) => ReactNode) | undefined
  if (instance === undefined || View === undefined)
    return null

  return (
    <div className={styles.framed}>
      <View ctx={instance.ctx} />
    </div>
  )
}

function PageView({ pageId }: Readonly<{ pageId: string }>): ReactNode {
  const view = getPageView(pageId)
  if (view === undefined)
    return null

  const Component = view.component
  return <Component page={view.page} />
}

function FallbackView(): ReactNode {
  const fallback = builtinPages.find(page => page.fallback === true)
  if (fallback === undefined)
    return null

  return <PageView pageId={fallback.id} />
}

function TabPane({ tab, active }: Readonly<{ tab: TabView, active: boolean }>): ReactNode {
  return (
    <div className={cx(styles.pane, active === false && styles.hidden)}>
      <ErrorBoundary
        onError={(error) => {
          if (tab.kind === "plugin")
            reportInstanceError(tab.id, error)
        }}
        onClose={() => {
          void closeTab(tab.id)
        }}
      >
        {tab.kind === "plugin"
          ? <PluginView tabId={tab.id} />
          : <PageView pageId={tab.pageId} />}
      </ErrorBoundary>
    </div>
  )
}

export function App(): ReactNode {
  const { activeTabId, sidebarCollapsed, tabs } = useWorkbench()
  const mountedRef = useRef<Set<string>>(new Set())

  if (activeTabId !== null)
    mountedRef.current.add(activeTabId)

  return (
    <div className={cx(styles.workbench, sidebarCollapsed && styles.collapsed)}>
      <TopBar className={styles.top} />
      <TabBar className={styles.tabs} />

      <main className={styles.content}>
        {tabs.length === 0
          ? (
              <div className={styles.pane}>
                <ErrorBoundary>
                  <FallbackView />
                </ErrorBoundary>
              </div>
            )
          : tabs
              .filter(tab => mountedRef.current.has(tab.id))
              .map(tab => (
                <TabPane key={tab.id} tab={tab} active={tab.id === activeTabId} />
              ))}
      </main>

      <PeekHost />
      <ToastHost />
      <TextMenu />
      <AlertDialog />
      <InstallPluginDialog />
    </div>
  )
}
