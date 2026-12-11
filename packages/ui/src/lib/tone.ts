import styles from "./tone.module.css"

/** 中性文本的强调级别, 与色相无关 */
export type Tone = "default" | "muted" | "dimmed"

export const toneClass: Record<Tone, string | undefined> = {
  default: styles.toneDefault,
  muted: styles.toneMuted,
  dimmed: styles.toneDimmed,
}
