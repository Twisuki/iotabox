import type { KeyboardEvent, ReactNode } from "react"
import { useId, useLayoutEffect, useRef, useState } from "react"
import { cx } from "../lib/cx"
import { Popover } from "./popover"
import { Check, Chevron } from "./select-icons"
import styles from "./select.module.css"

const HANDLED_KEYS = new Set([
  "ArrowDown",
  "ArrowUp",
  "Home",
  "End",
  "Enter",
  " ",
  "Escape",
])

/** 下拉选项 */
export interface SelectOption {
  value: string
  label: string
}

export interface SelectProps {
  id?: string
  value?: string
  options: readonly SelectOption[]
  onChange?: (value: string) => void
  placeholder?: string
  disabled?: boolean
  className?: string
}

export function Select({ id, value, options, onChange, placeholder, disabled, className }: Readonly<SelectProps>): ReactNode {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const [width, setWidth] = useState<number | undefined>(undefined)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const uid = `select-${useId().replace(/[^\w-]/gu, "")}`
  const listId = `${uid}-list`
  const current = value ?? ""
  const selected = options.findIndex(option => option.value === current)
  const label = selected === -1
    ? undefined
    : options[selected]?.label

  useLayoutEffect(() => {
    if (!open)
      return
    document.getElementById(`${uid}-${active}`)?.scrollIntoView({ block: "nearest" })
  }, [open, active, uid])

  function show(next: boolean): void {
    if (next) {
      setWidth(triggerRef.current?.getBoundingClientRect().width)
      setActive(selected === -1
        ? 0
        : selected)
    }
    setOpen(next)
  }

  function commit(index: number): void {
    const option = options[index]
    if (option === undefined)
      return
    onChange?.(option.value)
    setOpen(false)
    triggerRef.current?.focus()
  }

  function step(delta: number): void {
    const next = active + delta
    if (next < 0)
      setActive(options.length - 1)
    else if (next >= options.length)
      setActive(0)
    else
      setActive(next)
  }

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>): void {
    if (disabled === true)
      return

    const key = event.key

    if (!open) {
      if (key === "ArrowDown" || key === "ArrowUp" || key === "Enter" || key === " ") {
        event.preventDefault()
        show(true)
      }
      return
    }

    if (key === "Tab") {
      show(false)
      return
    }

    if (!HANDLED_KEYS.has(key))
      return

    event.preventDefault()
    if (key === "ArrowDown")
      step(1)
    else if (key === "ArrowUp")
      step(-1)
    else if (key === "Home")
      setActive(0)
    else if (key === "End")
      setActive(options.length - 1)
    else if (key === "Escape")
      show(false)
    else
      commit(active)
  }

  return (
    <Popover
      open={open}
      onOpenChange={show}
      align="start"
      width={width}
      fill
      trigger={(
        <button
          ref={triggerRef}
          id={id}
          type="button"
          role="combobox"
          className={cx(styles.trigger, className)}
          disabled={disabled}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={listId}
          aria-activedescendant={open
            ? `${uid}-${active}`
            : undefined}
          onKeyDown={onKeyDown}
        >
          {label === undefined
            ? <span className={styles.placeholder}>{placeholder}</span>
            : <span className={styles.label}>{label}</span>}
          <Chevron open={open} />
        </button>
      )}
    >
      <div id={listId} className={styles.list} role="listbox" aria-labelledby={id}>
        {options.map((option, index) => (
          <button
            key={option.value}
            id={`${uid}-${index}`}
            type="button"
            role="option"
            aria-selected={option.value === current}
            className={cx(
              styles.option,
              index === active && styles.active,
              option.value === current && styles.selected,
            )}
            onPointerMove={() => setActive(index)}
            onClick={() => commit(index)}
          >
            <span className={styles.optionLabel}>{option.label}</span>
            {option.value === current
              ? <Check />
              : <span className={styles.checkGap} />}
          </button>
        ))}
      </div>
    </Popover>
  )
}
