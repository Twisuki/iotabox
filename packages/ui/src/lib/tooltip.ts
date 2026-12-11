import type { RefObject } from "react"
import { useEffect, useRef, useState } from "react"

const OPEN_DELAY = 300
const CLOSE_DELAY = 60

export interface TooltipTriggerProps {
  onPointerEnter: () => void
  onPointerLeave: () => void
  onFocus: () => void
  onBlur: () => void
}

export interface TooltipState<T extends HTMLElement = HTMLElement> {
  open: boolean
  anchorRef: RefObject<T | null>
  triggerProps: TooltipTriggerProps
}

/** 悬停与聚焦触发的浮层提示状态, 打开有延迟, 关闭有短暂缓冲 */
export function useTooltip<T extends HTMLElement = HTMLElement>(): TooltipState<T> {
  const anchorRef = useRef<T | null>(null)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [open, setOpen] = useState(false)

  const clear = (): void => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current)
      timerRef.current = null
    }
  }

  const schedule = (next: boolean, delay: number): void => {
    clear()
    timerRef.current = setTimeout(() => {
      timerRef.current = null
      setOpen(next)
    }, delay)
  }

  useEffect(() => clear, [])

  useEffect(() => {
    if (!open)
      return

    const hide = (): void => {
      clear()
      setOpen(false)
    }

    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape")
        hide()
    }

    window.addEventListener("scroll", hide, true)
    window.addEventListener("resize", hide)
    document.addEventListener("keydown", onKeyDown)

    return () => {
      window.removeEventListener("scroll", hide, true)
      window.removeEventListener("resize", hide)
      document.removeEventListener("keydown", onKeyDown)
    }
  }, [open])

  return {
    open,
    anchorRef,
    triggerProps: {
      onPointerEnter: () => schedule(true, OPEN_DELAY),
      onPointerLeave: () => schedule(false, CLOSE_DELAY),
      onFocus: () => schedule(true, 0),
      onBlur: () => schedule(false, 0),
    },
  }
}
