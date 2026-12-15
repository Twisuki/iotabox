import type { ReactNode } from "react"
import type { ListColor } from "../lib/model"
import { cx } from "@iotabox/ui"
import { LIST_COLORS } from "../lib/model"
import styles from "./list-color.module.css"

const COLOR_LABELS: Record<ListColor | "none", string> = {
  none: "无色",
  red: "红",
  orange: "橙",
  yellow: "黄",
  green: "绿",
  blue: "蓝",
  violet: "紫",
}

const COLOR_OPTIONS: readonly (ListColor | null)[] = [null, ...LIST_COLORS]

function labelOf(color: ListColor | null): string {
  return COLOR_LABELS[color ?? "none"]
}

export function ColorDot({ color, className }: Readonly<{ color: ListColor | null, className?: string }>): ReactNode {
  return <span className={cx(styles.dot, className)} data-color={color ?? "none"} />
}

export function ColorPicker({ value, onChange }: Readonly<{
  value: ListColor | null
  onChange: (color: ListColor | null) => void
}>): ReactNode {
  return (
    <div className={styles.picker}>
      {COLOR_OPTIONS.map(color => (
        <button
          key={color ?? "none"}
          type="button"
          className={cx(styles.option, value === color && styles.selected)}
          aria-label={labelOf(color)}
          title={labelOf(color)}
          onClick={() => onChange(color)}
        >
          <ColorDot color={color} />
        </button>
      ))}
    </div>
  )
}
