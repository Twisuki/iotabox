import type { ReactNode } from "react"
import { Icon } from "@iotabox/icons"
import { cx, IconButton, Text } from "@iotabox/ui"
import logo from "@/assets/logo.png"
import { useWorkbench } from "@/hooks/workbench"
import { NotificationCenter } from "./notification-center"
import { PagesMenu } from "./pages-menu"
import { PluginCenter } from "./plugin-center"
import { TaskCenter } from "./task-center"
import styles from "./top-bar.module.css"
import { WindowControls } from "./window-controls"

export function TopBar({ className }: Readonly<{ className?: string }>): ReactNode {
  const { sidebarCollapsed, toggleSidebar } = useWorkbench()

  return (
    <header className={cx(styles.bar, className)} data-tauri-drag-region="">
      <div className={styles.brand} data-tauri-drag-region="">
        <img className={styles.logo} src={logo} alt="iotabox" draggable={false} />
        <Text strong>iotabox</Text>
      </div>

      <IconButton
        label={sidebarCollapsed ? "展开标签栏" : "收起标签栏"}
        className={styles.sidebarToggle}
        onClick={toggleSidebar}
      >
        {sidebarCollapsed
          ? <Icon name="shell.sidebar-expand" />
          : <Icon name="shell.sidebar-collapse" />}
      </IconButton>

      <div className={cx(styles.center, styles.section)} data-tauri-drag-region="">
        <NotificationCenter />
      </div>

      <div className={styles.right}>
        <TaskCenter />
        <div className={styles.actions}>
          <PluginCenter />
          <PagesMenu />
        </div>
      </div>

      <WindowControls className={styles.section} />
    </header>
  )
}
