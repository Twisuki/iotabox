import type { ReactNode } from "react"
import { cx } from "@iotabox/ui"
import { IconMinus, IconSquare, IconSquares, IconX } from "@tabler/icons-react"
import { useWindowControls } from "@/hooks/window-controls"
import styles from "./window-controls.module.css"

export function WindowControls(): ReactNode {
  const { maximized, minimize, toggleMaximize, close } = useWindowControls()

  return (
    <div className={styles.controls}>
      <button className={styles.control} type="button" aria-label="最小化" onClick={minimize}>
        <IconMinus />
      </button>
      <button className={styles.control} type="button" aria-label={maximized ? "还原" : "最大化"} onClick={toggleMaximize}>
        {maximized
          ? <IconSquares />
          : <IconSquare />}
      </button>
      <button className={cx(styles.control, styles.close)} type="button" aria-label="关闭" onClick={close}>
        <IconX />
      </button>
    </div>
  )
}
