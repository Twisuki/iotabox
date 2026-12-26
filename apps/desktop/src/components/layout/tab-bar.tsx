import type { ReactNode } from "react"
import { Icon } from "@iotabox/icons"
import { cx, IconButton, Scroll, Text } from "@iotabox/ui"
import { PluginIcon } from "@/components/plugin-icon"
import { useWorkbench } from "@/hooks/workbench"
import { openPage } from "@/runtime/host"
import styles from "./tab-bar.module.css"

export function TabBar({ className }: Readonly<{ className?: string }>): ReactNode {
  const { tabs, activeTabId, sidebarCollapsed, select, close } = useWorkbench()

  return (
    <aside className={cx(styles.sidebar, className)}>
      <Scroll grow className={styles.bar}>
        {tabs.map(tab => (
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
            {sidebarCollapsed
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
        ))}
      </Scroll>

      <button
        className={styles.newTab}
        type="button"
        title="新标签页"
        onClick={() => openPage("new-tab")}
      >
        <Icon name="action.plus" className={styles.newTabIcon} />
        {sidebarCollapsed
          ? null
          : <Text truncate>新标签页</Text>}
      </button>
    </aside>
  )
}
