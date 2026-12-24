import type { ReactNode } from "react"
import { cx, Scroll } from "@iotabox/ui"
import styles from "./tools.module.css"

const CODE_MAX_HEIGHT = 220

const NOTICE_CLASS: Record<"muted" | "warning" | "danger", string | undefined> = {
  muted: undefined,
  warning: styles.noticeWarning,
  danger: styles.noticeDanger,
}

/** 小节标签加内容 */
export function Section({ label, children }: Readonly<{ label: string, children: ReactNode }>): ReactNode {
  return (
    <div className={styles.section}>
      <span className={styles.label}>{label}</span>
      {children}
    </div>
  )
}

/** 等宽文本块, 横竖可滚; 给 startLine 时按行号渲染 */
export function Code({ text, startLine, tone }: Readonly<{
  text: string
  startLine?: number
  tone?: "error"
}>): ReactNode {
  return (
    <Scroll
      direction="both"
      maxHeight={CODE_MAX_HEIGHT}
      className={cx(styles.code, tone === "error" && styles.codeError)}
    >
      {startLine === undefined
        ? <pre className={styles.pre}>{text}</pre>
        : <NumberedLines text={text} startLine={startLine} />}
    </Scroll>
  )
}

/** 截断, 全量路径一类的补充信息 */
export function Notice({ tone = "muted", children }: Readonly<{
  tone?: "muted" | "warning" | "danger"
  children: ReactNode
}>): ReactNode {
  return (
    <p className={cx(styles.notice, NOTICE_CLASS[tone])}>{children}</p>
  )
}

/** 空态说明 */
export function Hint({ children }: Readonly<{ children: ReactNode }>): ReactNode {
  return <p className={styles.hint}>{children}</p>
}

function NumberedLines({ text, startLine }: Readonly<{ text: string, startLine: number }>): ReactNode {
  return (
    <div className={styles.numbered}>
      {text.split("\n").map((line, index) => (
        // eslint-disable-next-line react/no-array-index-key
        <div key={startLine + index} className={styles.row}>
          <span className={styles.gutter}>{startLine + index}</span>
          <span className={styles.cell}>{line}</span>
        </div>
      ))}
    </div>
  )
}
