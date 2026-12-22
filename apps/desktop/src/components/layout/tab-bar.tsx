import type { ReactNode } from "react"
import { Icon } from "@iotabox/icons"
import { cx, IconButton, Scroll, Text } from "@iotabox/ui"
import { PluginIcon } from "@/components/plugin-icon"
import { useWorkbench } from "@/hooks/workbench"
import { fallbackPage } from "@/runtime/pages"
import styles from "./tab-bar.module.css"

export function TabBar({ className }: Readonly<{ className?: string }>): ReactNode {
  const { tabs, activeTabId, sidebarCollapsed, select, close } = useWorkbench()
  const homeId = fallbackPage()?.id

  return (
    <aside className={cx(styles.sidebar, className)}>
      <Scroll grow className={styles.bar}>
        {tabs.map((tab) => {
          const locked = tabs.length === 1 && tab.kind === "page" && tab.pageId === homeId

          return (
            <div
              key={tab.id}
              className={cx(styles.item, tab.id === activeTabId && styles.active)}
            >
              <button className={styles.label} type="button" title={tab.title} onClick={() => select(tab.id)}>
                <PluginIcon
                  pluginId={tab.kind === "plugin"
                    ? tab.pluginId
                    : undefined}
                  name={tab.icon}
                  className={styles.icon}
                />
                {sidebarCollapsed
                  ? null
                  : (
                      <>
                        <Text truncate>{tab.title}</Text>
                        {tab.badge === null
                          ? null
                          : <span className={styles.badge}>{tab.badge}</span>}
                      </>
                    )}
              </button>
              {sidebarCollapsed || locked
                ? null
                : (
                    <IconButton
                      label="关闭标签"
                      size="sm"
                      className={styles.close}
                      onClick={() => close(tab.id)}
                    >
                      <Icon name="action.close" />
                    </IconButton>
                  )}
            </div>
          )
        })}
      </Scroll>
    </aside>
  )
}
