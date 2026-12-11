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
  accent: "var(--iotabox-color-primary)",
  success: "var(--iotabox-color-green)",
  warn: "var(--iotabox-color-amber)",
  danger: "var(--iotabox-color-red)",
}

export const toneOnVariable: Record<Tone, string> = {
  default: "var(--iotabox-color-bg)",
  muted: "var(--iotabox-color-bg)",
  accent: "var(--iotabox-color-primary-on)",
  success: "var(--iotabox-color-green-on)",
  warn: "var(--iotabox-color-amber-on)",
  danger: "var(--iotabox-color-red-on)",
}
