import styles from "./color.module.css"

/** 可用的色相, 与颜色 token 一一对应 */
export const HUES = [
  "primary",
  "red",
  "amber",
  "green",
  "teal",
  "blue",
  "violet",
] as const

export type HueName = (typeof HUES)[number]

/** 组件可用的颜色, 多一个中性色 */
export type ColorName = HueName | "neutral"

/** 颜色对应的变量组, 组件内部用 `--ui-hue*` 消费 */
export const colorClass: Record<ColorName, string | undefined> = {
  primary: styles.primary,
  neutral: styles.neutral,
  red: styles.red,
  amber: styles.amber,
  green: styles.green,
  teal: styles.teal,
  blue: styles.blue,
  violet: styles.violet,
}
