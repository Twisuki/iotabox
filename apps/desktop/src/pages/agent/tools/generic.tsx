import type { ReactNode } from "react"
import type { ToolContext } from "./types"
import { useMemo } from "react"
import { Code, Hint, Section } from "./components"
import styles from "./tools.module.css"

function argsTextOf(args: unknown, rawArgs: string): string | null {
  if (args !== null)
    return JSON.stringify(args, null, 2)
  return rawArgs.trim() === ""
    ? null
    : rawArgs
}

/** 通用正文: 参数与结果两段 */
export function GenericBody({ ctx }: Readonly<{ ctx: ToolContext }>): ReactNode {
  const { args, rawArgs } = ctx
  const argsText = useMemo(() => argsTextOf(args, rawArgs), [args, rawArgs])
  const resultText = ctx.partial?.text ?? ctx.result?.text ?? ""
  const isError = ctx.result?.isError === true

  return (
    <div className={styles.stack}>
      {argsText === null
        ? null
        : (
            <Section label="参数">
              <Code text={argsText} />
            </Section>
          )}
      {resultText === ""
        ? (ctx.phase === "done"
            ? <Hint>无输出</Hint>
            : null)
        : (
            <Section label="结果">
              <Code text={resultText} tone={isError ? "error" : undefined} />
            </Section>
          )}
    </div>
  )
}
