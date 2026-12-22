import type { ReactNode } from "react"
import { Empty, Scroll, Text } from "@iotabox/ui"
import { PluginIcon } from "@/components/plugin-icon"
import { openPlugin } from "@/runtime/host"
import { useWorkbenchStore } from "@/stores/workbench"
import styles from "./launcher.module.css"

/** 内置插件启动器: 列出可打开标签页的已启用插件, 点击即启动或聚焦 */
export function LauncherWidget(): ReactNode {
  const plugins = useWorkbenchStore(state => state.plugins)
  const items = plugins.filter(plugin => plugin.enabled && plugin.ui === true)

  if (items.length === 0) {
    return (
      <div className={styles.empty}>
        <Empty title="没有可启动的插件" description="在设置里启用带界面的插件" />
      </div>
    )
  }

  return (
    <Scroll grow className={styles.scroll}>
      <div className={styles.grid}>
        {items.map(plugin => (
          <button
            key={plugin.id}
            type="button"
            className={styles.item}
            onClick={() => {
              void openPlugin(plugin.id)
            }}
          >
            <span className={styles.icon}><PluginIcon pluginId={plugin.id} name={plugin.icon} /></span>
            <Text truncate className={styles.name}>{plugin.name}</Text>
          </button>
        ))}
      </div>
    </Scroll>
  )
}
