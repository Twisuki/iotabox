import type { ReactNode } from "react"
import { cx, Text } from "@iotabox/ui"
import { IconLayoutSidebarLeftCollapse, IconLayoutSidebarLeftExpand } from "@tabler/icons-react"
import logo from "@/assets/logo.png"
import iconStyles from "@/components/common/icon-button.module.css"
import { useWorkbench } from "@/hooks/workbench"
import { InstanceCenter } from "./instance-center"
import { NotificationCenter } from "./notification-center"
import { PluginCenter } from "./plugin-center"
import styles from "./top-bar.module.css"
import { WindowControls } from "./window-controls"

export function TopBar({ className }: Readonly<{ className?: string }>): ReactNode {
  const { sidebarCollapsed, toggleSidebar } = useWorkbench()

  return (
    <header className={cx(styles.bar, className)} data-tauri-drag-region="">
      <div className={styles.brand} data-tauri-drag-region="">
        <img className={styles.logo} src={logo} alt="iotabox" draggable={false} />
        <Text variant="subtitle">iotabox</Text>
      </div>

      <button
        className={iconStyles.iconButton}
        type="button"
        aria-label={sidebarCollapsed ? "展开标签栏" : "收起标签栏"}
        onClick={toggleSidebar}
      >
        {sidebarCollapsed
          ? <IconLayoutSidebarLeftExpand className={styles.toggleIcon} />
          : <IconLayoutSidebarLeftCollapse className={styles.toggleIcon} />}
      </button>

      <div className={styles.center} data-tauri-drag-region="">
        <NotificationCenter />
      </div>

      <div className={styles.right}>
        <InstanceCenter />
        <PluginCenter />
        <WindowControls />
      </div>
    </header>
  )
}
