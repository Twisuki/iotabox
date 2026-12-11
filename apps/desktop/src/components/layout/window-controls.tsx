import type { ReactNode } from "react"
import { Icon } from "@iotabox/icons"
import { cx } from "@iotabox/ui"
import { useWindowControls } from "@/hooks/window-controls"
import styles from "./window-controls.module.css"

export function WindowControls({ className }: Readonly<{ className?: string }>): ReactNode {
  const { maximized, minimize, toggleMaximize, close } = useWindowControls()

  return (
    <div className={cx(styles.controls, className)}>
      <button className={styles.control} type="button" aria-label="最小化" onClick={minimize}>
        <Icon name="window.minimize" />
      </button>
      <button className={styles.control} type="button" aria-label={maximized ? "还原" : "最大化"} onClick={toggleMaximize}>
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
