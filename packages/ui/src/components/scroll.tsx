import type { ReactNode, PointerEvent as ReactPointerEvent, Ref, UIEvent } from "react"
import { useCallback, useEffect, useRef, useState } from "react"
import { cx } from "../lib/cx"
import styles from "./scroll.module.css"

const SCROLLBAR_LINGER_MS = 1200
const SCROLLBAR_MIN_SIZE = 24
const SCROLLBAR_INSET = 6

/** 滚动方向 */
export type ScrollDirection = "vertical" | "horizontal" | "both"

/** 滚动条显示: auto 跟随方向 */
export type ScrollbarMode = "auto" | "none" | "vertical" | "horizontal" | "both"

export interface ScrollProps {
  direction?: ScrollDirection
  scrollbar?: ScrollbarMode
  maxHeight?: number
  maxWidth?: number
  grow?: boolean
  onScroll?: (event: UIEvent<HTMLDivElement>) => void
  className?: string
  ref?: Ref<HTMLDivElement>
  children?: ReactNode
}

const directionClass: Record<ScrollDirection, string | undefined> = {
  vertical: styles.vertical,
  horizontal: styles.horizontal,
  both: styles.both,
}

interface ScrollbarFlags {
  x: boolean
  y: boolean
}

function resolveScrollbars(mode: ScrollbarMode, direction: ScrollDirection): ScrollbarFlags {
  if (mode === "none")
    return { x: false, y: false }
  if (mode === "both")
    return { x: true, y: true }
  if (mode === "vertical")
    return { x: false, y: true }
  if (mode === "horizontal")
    return { x: true, y: false }
  return {
    x: direction !== "vertical",
    y: direction !== "horizontal",
  }
}

function assignRef(ref: Ref<HTMLDivElement> | undefined, node: HTMLDivElement | null): void {
  if (typeof ref === "function") {
    ref(node)
    return
  }
  if (ref !== null && ref !== undefined)
    ref.current = node
}

function syncThumb(list: HTMLElement | null, thumb: HTMLElement | null, horizontal: boolean): boolean {
  if (list === null || thumb === null)
    return false

  const client = horizontal
    ? list.clientWidth
    : list.clientHeight
  const scrollSize = horizontal
    ? list.scrollWidth
    : list.scrollHeight
  const scrollPos = horizontal
    ? list.scrollLeft
    : list.scrollTop
  const sizeProp = horizontal
    ? "width"
    : "height"

  if (scrollSize <= client + 1) {
    thumb.style[sizeProp] = "0px"
    return false
  }

  const track = client - SCROLLBAR_INSET * 2
  if (track <= 0) {
    thumb.style[sizeProp] = "0px"
    return false
  }

  const size = Math.min(track, Math.max(SCROLLBAR_MIN_SIZE, Math.round((client / scrollSize) * track)))
  const maxOffset = track - size
  const range = scrollSize - client
  const offset = range <= 0
    ? 0
    : Math.round((scrollPos / range) * maxOffset)
  thumb.style[sizeProp] = `${size}px`
  thumb.style.transform = horizontal
    ? `translateX(${offset}px)`
    : `translateY(${offset}px)`
  return true
}

/** 滚动容器: 方向与自定义滚动条分别配置, 滑块滚动时显示并支持拖拽 */
export function Scroll({
  direction = "vertical",
  scrollbar = "auto",
  maxHeight,
  maxWidth,
  grow,
  onScroll,
  className,
  ref,
  children,
}: Readonly<ScrollProps>): ReactNode {
  const listRef = useRef<HTMLDivElement>(null)
  const vThumbRef = useRef<HTMLDivElement>(null)
  const hThumbRef = useRef<HTMLDivElement>(null)
  const hideTimerRef = useRef<number | null>(null)
  const draggingRef = useRef(false)
  const hoverRef = useRef(false)
  const dragDetachRef = useRef<(() => void) | null>(null)
  const overflowRef = useRef<ScrollbarFlags>({ x: false, y: false })
  const [visible, setVisible] = useState(false)

  const showX = resolveScrollbars(scrollbar, direction).x
  const showY = resolveScrollbars(scrollbar, direction).y

  const setListRef = useCallback((node: HTMLDivElement | null): void => {
    listRef.current = node
    assignRef(ref, node)
  }, [ref])

  const sync = useCallback((): void => {
    const list = listRef.current
    const next: ScrollbarFlags = { x: false, y: false }
    if (showX)
      next.x = syncThumb(list, hThumbRef.current, true)
    if (showY)
      next.y = syncThumb(list, vThumbRef.current, false)
    overflowRef.current = next
  }, [showX, showY])

  function hideLater(): void {
    if (hideTimerRef.current !== null)
      window.clearTimeout(hideTimerRef.current)
    hideTimerRef.current = window.setTimeout(() => {
      hideTimerRef.current = null
      if (!draggingRef.current && !hoverRef.current)
        setVisible(false)
    }, SCROLLBAR_LINGER_MS)
  }

  function reveal(): void {
    if (!overflowRef.current.x && !overflowRef.current.y)
      return
    setVisible(true)
    hideLater()
  }

  function startDrag(event: ReactPointerEvent<HTMLDivElement>, horizontal: boolean): void {
    event.preventDefault()
    const list = listRef.current
    const thumb = horizontal
      ? hThumbRef.current
      : vThumbRef.current
    if (list === null || thumb === null)
      return

    const rect = thumb.getBoundingClientRect()
    const size = horizontal
      ? rect.width
      : rect.height
    const client = horizontal
      ? list.clientWidth
      : list.clientHeight
    const track = client - SCROLLBAR_INSET * 2 - size
    const range = horizontal
      ? list.scrollWidth - list.clientWidth
      : list.scrollHeight - list.clientHeight
    if (track <= 0 || range <= 0)
      return

    const startPos = horizontal
      ? event.clientX
      : event.clientY
    const startScroll = horizontal
      ? list.scrollLeft
      : list.scrollTop
    draggingRef.current = true
    reveal()

    const handleMove = (move: globalThis.PointerEvent): void => {
      const current = horizontal
        ? move.clientX
        : move.clientY
      const delta = ((current - startPos) / track) * range
      const next = Math.min(Math.max(startScroll + delta, 0), range)
      if (horizontal)
        list.scrollLeft = next
      else
        list.scrollTop = next
    }
    const finish = (): void => {
      draggingRef.current = false
      dragDetachRef.current?.()
      dragDetachRef.current = null
      hideLater()
    }

    window.addEventListener("pointermove", handleMove)
    window.addEventListener("pointerup", finish, { once: true })
    window.addEventListener("pointercancel", finish, { once: true })
    dragDetachRef.current = () => {
      window.removeEventListener("pointermove", handleMove)
      window.removeEventListener("pointerup", finish)
      window.removeEventListener("pointercancel", finish)
    }
  }

  function hoverProps(): {
    onPointerEnter: () => void
    onPointerLeave: () => void
  } {
    return {
      onPointerEnter: () => {
        hoverRef.current = true
        if (hideTimerRef.current !== null) {
          window.clearTimeout(hideTimerRef.current)
          hideTimerRef.current = null
        }
      },
      onPointerLeave: () => {
        hoverRef.current = false
        hideLater()
      },
    }
  }

  useEffect(() => {
    const list = listRef.current
    if (list === null)
      return

    sync()
    const resizeObserver = new ResizeObserver(() => {
      sync()
    })
    resizeObserver.observe(list)
    const mutationObserver = new MutationObserver(() => {
      sync()
    })
    mutationObserver.observe(list, {
      childList: true,
      subtree: true,
      characterData: true,
    })

    return () => {
      resizeObserver.disconnect()
      mutationObserver.disconnect()
    }
  }, [sync])

  useEffect(() => () => {
    if (hideTimerRef.current !== null)
      window.clearTimeout(hideTimerRef.current)
    dragDetachRef.current?.()
  }, [])

  return (
    <div className={cx(styles.area, grow === true && styles.grow)}>
      <div
        ref={setListRef}
        className={cx(styles.scroll, directionClass[direction], className)}
        style={maxHeight === undefined && maxWidth === undefined
          ? undefined
          : {
              maxHeight,
              maxWidth,
            }}
        onScroll={(event) => {
          sync()
          reveal()
          onScroll?.(event)
        }}
      >
        {children}
      </div>

      {showY
        ? (
            <div
              ref={vThumbRef}
              className={cx(styles.thumb, styles.thumbY, visible && styles.thumbVisible)}
              onPointerDown={event => startDrag(event, false)}
              {...hoverProps()}
            />
          )
        : null}

      {showX
        ? (
            <div
              ref={hThumbRef}
              className={cx(styles.thumb, styles.thumbX, visible && styles.thumbVisible)}
              onPointerDown={event => startDrag(event, true)}
              {...hoverProps()}
            />
          )
        : null}
    </div>
  )
}
