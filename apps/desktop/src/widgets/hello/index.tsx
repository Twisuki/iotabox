import type { ReactNode } from "react"
import styles from "./hello.module.css"

/** 内置小组件的参考实现: 窄时一列, 宽时两列, 用容器查询做响应式 */
export function HelloWidget(): ReactNode {
  return (
    <div className={styles.hello}>
      <div className={styles.cell}>Hello</div>
      <div className={styles.cell}>World</div>
    </div>
  )
}
