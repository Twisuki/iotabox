import type { ReactNode } from "react"
import { Icon } from "@iotabox/icons"
import { cx, Flex, hueBaseColor, hueSlots, Text } from "@iotabox/ui"
import { useMemo, useState } from "react"
import { applyPrimary } from "@/runtime/theme"
import styles from "./primary-picker.module.css"

const PRIMARY_PRESETS = [
  { label: "红", hue: 25 },
  { label: "橙", hue: 55 },
  { label: "黄", hue: 95 },
  { label: "绿", hue: 150 },
  { label: "蓝", hue: 255 },
  { label: "紫", hue: 300 },
] as const

const PREVIEW_SLOTS = [
  { slot: "soft", label: "浅底" },
  { slot: "border", label: "描边" },
  { slot: "base", label: "实心" },
  { slot: "hover", label: "悬停" },
  { slot: "active", label: "按下" },
  { slot: "text", label: "文字" },
  { slot: "on", label: "前景" },
] as const

export function PrimaryPicker({ hue, onCommit }: Readonly<{
  hue: number
  onCommit: (hue: number) => void
}>): ReactNode {
  const [draft, setDraft] = useState<number | null>(null)
  const [custom, setCustom] = useState(() => !PRIMARY_PRESETS.some(preset => preset.hue === hue))
  const current = draft ?? hue
  const mode = document.documentElement.dataset.theme === "light"
    ? "light"
    : "dark"

  const axis = useMemo(() => {
    const stops = Array.from({ length: 13 }, (_, index) => hueBaseColor(index * 30, mode))
    return `linear-gradient(to right, ${stops.join(", ")})`
  }, [mode])

  const presets = useMemo(
    () => PRIMARY_PRESETS.map(preset => ({
      ...preset,
      color: hueBaseColor(preset.hue, mode),
    })),
    [mode],
  )

  const slots = useMemo(() => hueSlots(current, mode), [current, mode])

  const preview = (next: number): void => {
    setDraft(next)
    applyPrimary({ hue: next })
  }

  const commit = (): void => {
    if (draft === null || draft === hue) {
      setDraft(null)
      return
    }

    const next = draft
    setDraft(null)
    onCommit(next)
  }

  const select = (next: number): void => {
    setCustom(false)
    setDraft(null)
    applyPrimary({ hue: next })
    onCommit(next)
  }

  return (
    <Flex direction="column" gap={3}>
      <Flex align="center" justify="between" gap={4}>
        <Flex direction="column" gap={1}>
          <Text strong>主色</Text>
          <Text size="sm" tone="muted">用于按钮, 选中态与焦点环, 其余界面保持中性色</Text>
        </Flex>
        <Text size="sm" mono tone="muted">
          {current}
          °
        </Text>
      </Flex>

      <Flex align="center" justify="between" gap={3} wrap>
        <Flex gap={2} wrap align="center">
          {presets.map(preset => (
            <button
              key={preset.hue}
              type="button"
              className={cx(styles.swatch, !custom && preset.hue === current && styles.swatchActive)}
              style={{
                background: preset.color,
              }}
              title={preset.label}
              aria-label={preset.label}
              onClick={() => select(preset.hue)}
            />
          ))}
          <button
            type="button"
            className={cx(styles.swatchCustom, custom && styles.swatchCustomActive)}
            title="自定义"
            aria-label="自定义"
            aria-pressed={custom}
            onClick={() => setCustom(true)}
          >
            <Icon name="action.pencil" />
          </button>
        </Flex>

        <div className={styles.preview} aria-hidden="true">
          {PREVIEW_SLOTS.map(item => (
            <span
              key={item.slot}
              className={styles.previewCell}
              style={{ background: slots[item.slot] }}
              title={item.label}
            />
          ))}
        </div>
      </Flex>

      {custom
        ? (
            <div className={styles.hueAxis} style={{ background: axis }}>
              <input
                className={styles.hueSlider}
                type="range"
                min={0}
                max={360}
                step={1}
                value={current}
                aria-label="主色相"
                aria-valuetext={`${current} 度`}
                onChange={event => preview(Number(event.target.value))}
                onPointerUp={commit}
                onKeyUp={commit}
                onBlur={commit}
              />
            </div>
          )
        : null}
    </Flex>
  )
}
