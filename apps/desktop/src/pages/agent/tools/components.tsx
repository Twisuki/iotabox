import type { ReactNode } from "react"
import type { DiffEntry, DiffKind, ListLine } from "./parse"
import { cx, Scroll } from "@iotabox/ui"
import { useMemo, useState } from "react"
import styles from "./tools.module.css"

const CODE_MAX_HEIGHT = 220
const CODE_THRESHOLD = 400
const CODE_EDGE = 150
const LIST_THRESHOLD = 200
const LIST_EDGE = 60

const DIFF_SIGN: Record<DiffKind, string> = {
  add: "+",
  del: "-",
  context: " ",
  skip: "",
}

const DIFF_CLASS: Record<DiffKind, string | undefined> = {
  add: styles.diffAdd,
  del: styles.diffDel,
  context: undefined,
  skip: styles.diffSkip,
}

const NOTICE_CLASS: Record<"muted" | "warning" | "danger", string | undefined> = {
  muted: undefined,
  warning: styles.noticeWarning,
  danger: styles.noticeDanger,
}

function ShowMore({ hidden, total, onClick }: Readonly<{
  hidden: number
  total: number
  onClick: () => void
}>): ReactNode {
  return (
    <button type="button" className={styles.more} onClick={onClick}>
      展开全部 (
      {total}
      {" 行, 已省略 "}
      {hidden}
      {" 行)"}
    </button>
  )
}

function LineRow({ item }: Readonly<{ item: ListLine }>): ReactNode {
  return (
    <div className={cx(styles.listRow, item.muted && styles.listMuted)}>
      {item.lead === null
        ? null
        : <span className={styles.listLead}>{item.lead}</span>}
      {item.index === null
        ? null
        : <span className={styles.listIndex}>{item.index}</span>}
      <span className={styles.listText}>{item.text}</span>
    </div>
  )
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

/** 等宽文本块, 横竖可滚; 给 startLine 时按行号渲染; 超长时只渲染头尾 */
export function Code({ text, startLine, tone }: Readonly<{
  text: string
  startLine?: number
  tone?: "error"
}>): ReactNode {
  const [expanded, setExpanded] = useState(false)
  const lines = useMemo(() => text.split("\n"), [text])
  const clipped = !expanded && lines.length > CODE_THRESHOLD
  const head = clipped
    ? lines.slice(0, CODE_EDGE)
    : lines
  const tail = clipped
    ? lines.slice(lines.length - CODE_EDGE)
    : []
  const hidden = lines.length - head.length - tail.length
  const base = startLine ?? 1

  return (
    <Scroll
      direction="both"
      maxHeight={CODE_MAX_HEIGHT}
      className={cx(styles.code, tone === "error" && styles.codeError)}
    >
      {startLine === undefined
        ? <pre className={styles.pre}>{head.join("\n")}</pre>
        : <NumberedLines lines={head} startLine={base} />}
      {clipped
        ? <ShowMore hidden={hidden} total={lines.length} onClick={() => setExpanded(true)} />
        : null}
      {clipped
        ? (startLine === undefined
            ? <pre className={styles.pre}>{tail.join("\n")}</pre>
            : <NumberedLines lines={tail} startLine={base + lines.length - CODE_EDGE} />)
        : null}
    </Scroll>
  )
}

/** 增删对照, 行号可为空 */
export function Diff({ entries }: Readonly<{ entries: DiffEntry[] }>): ReactNode {
  return (
    <Scroll direction="both" maxHeight={CODE_MAX_HEIGHT} className={styles.diff}>
      <div className={styles.diffLines}>
        {entries.map((entry, index) => (
          // eslint-disable-next-line react/no-array-index-key
          <div key={index} className={cx(styles.diffRow, DIFF_CLASS[entry.kind])}>
            <span className={styles.diffSign}>{DIFF_SIGN[entry.kind]}</span>
            <span className={styles.diffNumber}>{entry.line ?? ""}</span>
            <span className={styles.diffText}>{entry.text}</span>
          </div>
        ))}
      </div>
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

/** 逐行列表, 可把前导段与序号置灰; 超长时只渲染头尾 */
export function Lines({ items }: Readonly<{ items: ListLine[] }>): ReactNode {
  const [expanded, setExpanded] = useState(false)
  const clipped = !expanded && items.length > LIST_THRESHOLD
  const head = clipped
    ? items.slice(0, LIST_EDGE)
    : items
  const tail = clipped
    ? items.slice(items.length - LIST_EDGE)
    : []
  const offset = items.length - LIST_EDGE
  const hidden = items.length - head.length - tail.length

  return (
    <Scroll direction="both" maxHeight={CODE_MAX_HEIGHT} className={styles.lines}>
      <div className={styles.listLines}>
        {head.map((item, index) => (
          // eslint-disable-next-line react/no-array-index-key
          <LineRow key={index} item={item} />
        ))}
        {clipped
          ? <ShowMore hidden={hidden} total={items.length} onClick={() => setExpanded(true)} />
          : null}
        {clipped
          ? tail.map((item, index) => (
              // eslint-disable-next-line react/no-array-index-key
              <LineRow key={offset + index} item={item} />
            ))
          : null}
      </div>
    </Scroll>
  )
}

/** 空态说明 */
export function Hint({ children }: Readonly<{ children: ReactNode }>): ReactNode {
  return <p className={styles.hint}>{children}</p>
}

function NumberedLines({ lines, startLine }: Readonly<{ lines: string[], startLine: number }>): ReactNode {
  return (
    <div className={styles.numbered}>
      {lines.map((line, index) => (
        // eslint-disable-next-line react/no-array-index-key
        <div key={startLine + index} className={styles.row}>
          <span className={styles.gutter}>{startLine + index}</span>
          <span className={styles.cell}>{line}</span>
        </div>
      ))}
    </div>
  )
}
