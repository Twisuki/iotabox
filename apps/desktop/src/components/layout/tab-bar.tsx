import type { ReactNode } from "react"
import { cx, IconButton, Text } from "@iotabox/ui"
import { IconPuzzle, IconX } from "@tabler/icons-react"
import { pluginIcon } from "@/components/common/plugin-icon"
import { useWorkbench } from "@/hooks/workbench"
import styles from "./tab-bar.module.css"

function DefaultTab({ collapsed }: Readonly<{ collapsed: boolean }>): ReactNode {
  return (
    <div className={cx(styles.item, styles.active, styles.static)}>
      <div className={cx(styles.label, styles.labelStatic)} title="新标签页">
        <IconPuzzle className={styles.icon} />
        {collapsed
          ? null
          : <Text truncate>新标签页</Text>}
      </div>
    </div>
  )
}

export function TabBar({ className }: Readonly<{ className?: string }>): ReactNode {
  const { tabs, activeTabId, sidebarCollapsed, select, close } = useWorkbench()

  return (
    <aside className={cx(styles.bar, className)}>
      {tabs.length === 0
        ? <DefaultTab collapsed={sidebarCollapsed} />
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
                      <IconX />
                    </IconButton>
                  )}
            </div>
          ))}
    </aside>
  )
}
