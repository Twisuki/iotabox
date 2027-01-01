import type { CSSProperties, PointerEvent as ReactPointerEvent, RefObject } from "react"
import { useCallback, useEffect, useRef, useState } from "react"

/** 输入框高度拖拽: 初始高度为下限, 半屏为上限 */
export function useTextareaResize(ref: RefObject<HTMLTextAreaElement | null>): {
  style: CSSProperties
  resizing: boolean
  onResizeStart: (event: ReactPointerEvent<HTMLElement>) => void
} {
  const [height, setHeight] = useState<number | null>(null)
  const [resizing, setResizing] = useState(false)
  const minRef = useRef<number | null>(null)

  useEffect(() => {
    const node = ref.current
    if (node !== null && minRef.current === null)
      minRef.current = node.getBoundingClientRect().height
  }, [ref])

  const onResizeStart = useCallback((event: ReactPointerEvent<HTMLElement>): void => {
    const node = ref.current
    if (node === null)
      return
    event.preventDefault()
    const startY = event.clientY
    const startHeight = node.getBoundingClientRect().height
    const min = minRef.current ?? startHeight
    const max = Math.round(window.innerHeight * 0.5)
    setResizing(true)

    const onMove = (move: globalThis.PointerEvent): void => {
      const next = Math.min(Math.max(startHeight + startY - move.clientY, min), max)
      setHeight(next)
    }
    const finish = (): void => {
      setResizing(false)
      window.removeEventListener("pointermove", onMove)
      window.removeEventListener("pointerup", finish)
      window.removeEventListener("pointercancel", finish)
      window.removeEventListener("blur", finish)
    }
    window.addEventListener("pointermove", onMove)
    window.addEventListener("pointerup", finish, { once: true })
    window.addEventListener("pointercancel", finish, { once: true })
    window.addEventListener("blur", finish, { once: true })
  }, [ref])

  return {
    style: height === null
      ? {}
      : { height },
    resizing,
    onResizeStart,
  }
}
