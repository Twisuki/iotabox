import styles from "./tone.module.css"

export type Tone = "default" | "muted" | "accent" | "success" | "warn" | "danger"

export const toneClass: Record<Tone, string | undefined> = {
  default: styles.toneDefault,
  muted: styles.toneMuted,
  accent: styles.toneAccent,
  success: styles.toneSuccess,
  warn: styles.toneWarn,
  danger: styles.toneDanger,
}

export const toneVariable: Record<Tone, string> = {
  default: "var(--iotabox-color-text)",
  muted: "var(--iotabox-color-text-muted)",
  accent: "var(--iotabox-color-accent)",
  success: "var(--iotabox-color-success)",
  warn: "var(--iotabox-color-warn)",
  danger: "var(--iotabox-color-danger)",
}
