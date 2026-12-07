import type { ReactNode } from "react"
import { cx, Text } from "@iotabox/ui"
import { IconX } from "@tabler/icons-react"
import iconStyles from "@/components/common/icon-button.module.css"
import { pluginIcon } from "@/components/common/plugin-icon"
import { useWorkbench } from "@/hooks/workbench"
import styles from "./tab-bar.module.css"

export function TabBar({ className }: Readonly<{ className?: string }>): ReactNode {
  const { tabs, activeTabId, sidebarCollapsed, select, close } = useWorkbench()

  return (
    <aside className={cx(styles.bar, className)}>
      {tabs.length === 0
        ? (sidebarCollapsed
            ? null
            : <Text variant="caption" tone="muted">暂无标签</Text>)
        : tabs.map(tab => (
            <div
              key={tab.id}
              className={cx(styles.item, tab.id === activeTabId && styles.active)}
            >
              <button className={styles.label} type="button" title={tab.title} onClick={() => select(tab.id)}>
                {pluginIcon(tab.icon, { className: styles.icon })}
                {sidebarCollapsed
                  ? null
                  : (
                      <>
                        <Text variant="body" truncate>{tab.title}</Text>
                        {tab.badge === null
                          ? null
                          : <span className={styles.badge}>{tab.badge}</span>}
                      </>
                    )}
              </button>
              {sidebarCollapsed
                ? null
                : (
                    <button
                      className={cx(iconStyles.iconButton, styles.close)}
                      type="button"
                      aria-label="关闭标签"
                      onClick={() => close(tab.id)}
                    >
                      <IconX />
                    </button>
                  )}
            </div>
          ))}
    </aside>
  )
}
