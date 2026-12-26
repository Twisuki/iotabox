import type { ReactNode } from "react"
import { Icon } from "@iotabox/icons"
import { cx, IconButton, Text } from "@iotabox/ui"
import logo from "@/assets/logo.png"
import { useWindowControls } from "@/hooks/window-controls"
import { useWorkbench } from "@/hooks/workbench"
import { openPage } from "@/runtime/host"
import { PagesMenu } from "./pages-menu"
import styles from "./top-bar.module.css"

function WindowControls(): ReactNode {
  const { maximized, minimize, toggleMaximize, close } = useWindowControls()

  return (
    <div className={styles.controls}>
      <button className={styles.control} type="button" aria-label="最小化" onClick={minimize}>
        <Icon name="window.minimize" />
      </button>
      <button
        className={styles.control}
        type="button"
        aria-label={maximized
          ? "还原"
          : "最大化"}
        onClick={toggleMaximize}
      >
        {maximized
          ? <Icon name="window.restore" />
          : <Icon name="window.maximize" />}
      </button>
      <button className={cx(styles.control, styles.close)} type="button" aria-label="隐藏到托盘" onClick={close}>
        <Icon name="window.close" />
      </button>
    </div>
  )
}

export function TopBar({ className }: Readonly<{ className?: string }>): ReactNode {
  const { sidebarCollapsed, toggleSidebar } = useWorkbench()

  return (
    <header className={cx(styles.bar, className)} data-tauri-drag-region="">
      <div className={styles.brand} data-tauri-drag-region="">
        <img className={styles.logo} src={logo} alt="iotabox" draggable={false} />
        <Text strong>iotabox</Text>
      </div>

      <IconButton
        label={sidebarCollapsed
          ? "展开标签栏"
          : "收起标签栏"}
        className={styles.sidebarToggle}
        onClick={toggleSidebar}
      >
        {sidebarCollapsed
          ? <Icon name="shell.sidebar-expand" />
          : <Icon name="shell.sidebar-collapse" />}
      </IconButton>

      <div className={styles.drag} data-tauri-drag-region="" />

      <div className={styles.actions}>
        <IconButton label="主页" onClick={() => openPage("home")}>
          <Icon name="plugin.house" />
        </IconButton>
        <PagesMenu />
      </div>

      <WindowControls />
    </header>
  )
}
