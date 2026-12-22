import type { ReactNode } from "react"
import { cx, Empty, Scroll, Text } from "@iotabox/ui"
import { PluginIcon } from "@/components/plugin-icon"
import { useWorkbenchStore } from "@/stores/workbench"
import styles from "./recent.module.css"

/** 内置最近标签: 展示当前打开的标签, 点击切换 */
export function RecentWidget(): ReactNode {
  const tabs = useWorkbenchStore(state => state.tabs)
  const activeTabId = useWorkbenchStore(state => state.activeTabId)
  const selectTab = useWorkbenchStore(state => state.selectTab)

  if (tabs.length === 0) {
    return (
      <div className={styles.empty}>
        <Empty title="没有打开的标签" />
      </div>
    )
  }

  return (
    <Scroll grow className={styles.scroll}>
      <div className={styles.list}>
        {tabs.map(tab => (
          <button
            key={tab.id}
            type="button"
            className={cx(styles.item, tab.id === activeTabId && styles.active)}
            onClick={() => selectTab(tab.id)}
          >
            <span className={styles.icon}>
              <PluginIcon
                pluginId={tab.kind === "plugin"
                  ? tab.pluginId
                  : undefined}
                name={tab.icon}
              />
            </span>
            <Text truncate className={styles.title}>{tab.title}</Text>
            {tab.badge === null
              ? null
              : <Text size="sm" tone="muted">{tab.badge}</Text>}
          </button>
        ))}
      </div>
    </Scroll>
  )
}
