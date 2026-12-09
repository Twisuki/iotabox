import type { ReactNode } from "react"
import { Icon } from "@iotabox/icons"
import { cx, IconButton, Text } from "@iotabox/ui"
import logo from "@/assets/logo.png"
import { usePluginImport } from "@/hooks/plugins"
import { useWorkbench } from "@/hooks/workbench"
import { InstanceCenter } from "./instance-center"
import { NotificationCenter } from "./notification-center"
import { PluginCenter } from "./plugin-center"
import styles from "./top-bar.module.css"
import { WindowControls } from "./window-controls"

export function TopBar({ className }: Readonly<{ className?: string }>): ReactNode {
  const { sidebarCollapsed, toggleSidebar } = useWorkbench()
  const { start: startImport } = usePluginImport()

  return (
    <header className={cx(styles.bar, className)} data-tauri-drag-region="">
      <div className={styles.brand} data-tauri-drag-region="">
        <img className={styles.logo} src={logo} alt="iotabox" draggable={false} />
        <Text strong>iotabox</Text>
      </div>

      <IconButton
        label={sidebarCollapsed ? "展开标签栏" : "收起标签栏"}
        onClick={toggleSidebar}
      >
        {sidebarCollapsed
          ? <Icon name="shell.sidebar-expand" />
          : <Icon name="shell.sidebar-collapse" />}
      </IconButton>

      <div className={styles.center} data-tauri-drag-region="">
        <NotificationCenter />
      </div>

      <div className={styles.right}>
        <InstanceCenter />
        <IconButton label="导入插件" onClick={() => void startImport()}>
          <Icon name="action.plus" />
        </IconButton>
        <PluginCenter />
        <WindowControls />
      </div>
    </header>
  )
}
