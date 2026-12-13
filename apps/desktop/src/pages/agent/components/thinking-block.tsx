import type { ReactNode } from "react"
import { useState } from "react"
import { useAgentStore } from "@/stores/agent"
import styles from "../agent.module.css"
import { Markdown } from "../markdown"
import { Caret } from "./caret"

export function ThinkingBlock({ text }: Readonly<{ text: string }>): ReactNode {
  const expandDefault = useAgentStore(state => state.expandThinking)
  const [override, setOverride] = useState<boolean | null>(null)
  const open = override ?? expandDefault

  return (
    <div className={styles.collapsible}>
      <button type="button" className={styles.collapsibleHeader} onClick={() => setOverride(!open)}>
        <Caret open={open} />
        <span>思考</span>
      </button>
      {open
        ? <Markdown text={text} />
        : null}
    </div>
  )
}
