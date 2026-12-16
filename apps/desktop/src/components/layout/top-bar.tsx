import type { ReactNode } from "react"
import { Icon } from "@iotabox/icons"
import { cx, IconButton, Text } from "@iotabox/ui"
import logo from "@/assets/logo.png"
import { usePluginInstall } from "@/hooks/plugins"
import { useWorkbench } from "@/hooks/workbench"
import { openPage } from "@/runtime/host"
import { NotificationCenter } from "./notification-center"
import { PluginCenter } from "./plugin-center"
import { TaskCenter } from "./task-center"
import styles from "./top-bar.module.css"
import { WindowControls } from "./window-controls"

export function TopBar({ className }: Readonly<{ className?: string }>): ReactNode {
  const { sidebarCollapsed, toggleSidebar } = useWorkbench()
  const { start: startInstall } = usePluginInstall()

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
          <IconButton label="主页" onClick={() => openPage("home")}>
            <Icon name="plugin.house" />
          </IconButton>
          <IconButton label="Agent" onClick={() => openPage("agent")}>
            <Icon name="content.message" />
          </IconButton>
          <IconButton label="设置" onClick={() => openPage("settings")}>
            <Icon name="plugin.settings" />
          </IconButton>
          <PluginCenter />
          <IconButton label="导入插件" onClick={() => void startInstall()}>
            <Icon name="action.plus" />
          </IconButton>
        </div>
      </div>

      <WindowControls className={styles.section} />
    </header>
  )
}
