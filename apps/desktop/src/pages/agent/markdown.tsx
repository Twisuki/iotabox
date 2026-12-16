import type { ReactNode } from "react"
import type { Components } from "react-markdown"
import { Scroll } from "@iotabox/ui"
import { memo } from "react"
import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"
import remend from "remend"
import styles from "./agent.module.css"

const PLUGINS = [remarkGfm]

const COMPONENTS: Components = {
  pre: ({ children }) => (
    <Scroll direction="horizontal" className={styles.codeBlock}>
      <pre>{children}</pre>
    </Scroll>
  ),
}

/** 渲染模型输出的 Markdown, 流式期间用 remend 补齐未闭合结构 */
export const Markdown = memo(({ text }: Readonly<{ text: string }>): ReactNode => {
  return (
    <div className={styles.markdown}>
      <ReactMarkdown remarkPlugins={PLUGINS} components={COMPONENTS}>
        {remend(text)}
      </ReactMarkdown>
    </div>
  )
})
