import type { WidgetSpan } from "@iotabox/types"
import type { ReactNode, PointerEvent as ReactPointerEvent } from "react"
import type { HomeState } from "../hooks/home"
import type { ResizeAxis } from "./widget-card"
import { DEFAULT_WIDGET_MAX, DEFAULT_WIDGET_MIN } from "@iotabox/types"
import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { scheduleWidgetLayout } from "@/runtime/host"
import styles from "../home.module.css"
import { keyOf } from "../lib/catalog"
import { WidgetCard } from "./widget-card"

const AUTO_SCROLL_EDGE = 56
const AUTO_SCROLL_MAX = 18

interface DragState {
  id: string
  index: number
  dx: number
  dy: number
}

interface ResizeState {
  id: string
  startX: number
  startY: number
  startW: number
  startH: number
  w: number
  h: number
  colStep: number
  rowStep: number
}

function cardsOf(grid: HTMLUListElement | null): Map<string, DOMRect> {
  const rects = new Map<string, DOMRect>()
  for (const node of grid?.querySelectorAll<HTMLElement>("[data-widget-id]") ?? []) {
    const id = node.dataset.widgetId
    if (id !== undefined)
      rects.set(id, node.getBoundingClientRect())
  }
  return rects
}

function nodeOf(grid: HTMLUListElement | null, id: string): HTMLElement | null {
  return grid?.querySelector<HTMLElement>(`[data-widget-id="${id}"]`) ?? null
}

/** 网格流 + 指针拖拽重排: 卡片跟随指针, 悬停即换位, 换位用 FLIP 过渡 */
export function WidgetGrid({ state }: Readonly<{ state: HomeState }>): ReactNode {
  const [drag, setDrag] = useState<DragState | null>(null)
  const dragRef = useRef<DragState | null>(null)
  const [resizingId, setResizingId] = useState<string | null>(null)
  const [resizePreview, setResizePreview] = useState<{ id: string, w: number, h: number } | null>(null)
  const [refreshes, setRefreshes] = useState<Record<string, number>>({})
  const gridRef = useRef<HTMLUListElement>(null)
  const grabRef = useRef({ dx: 0, dy: 0 })
  const flipRef = useRef<Map<string, DOMRect> | null>(null)
  const lastMoveRef = useRef({ x: 0, y: 0 })
  const pointerRef = useRef({ x: 0, y: 0 })
  const scrollFrameRef = useRef<number | null>(null)
  const detachRef = useRef<(() => void) | null>(null)
  const resizeRef = useRef<ResizeState | null>(null)
  const resizeBoundsRef = useRef<{ min: WidgetSpan, max: WidgetSpan } | null>(null)
  const resizeDetachRef = useRef<(() => void) | null>(null)

  useEffect(() => () => {
    if (scrollFrameRef.current !== null)
      window.cancelAnimationFrame(scrollFrameRef.current)
    detachRef.current?.()
    resizeDetachRef.current?.()
  }, [])

  useLayoutEffect(() => {
    scheduleWidgetLayout()
  })

  useLayoutEffect(() => {
    const before = flipRef.current
    if (before === null)
      return

    flipRef.current = null
    for (const node of gridRef.current?.querySelectorAll<HTMLElement>("[data-widget-id]") ?? []) {
      const id = node.dataset.widgetId ?? ""
      const previous = before.get(id)
      if (previous === undefined || id === drag?.id || id === resizingId)
        continue

      const next = node.getBoundingClientRect()
      const dx = previous.left - next.left
      const dy = previous.top - next.top
      if (dx === 0 && dy === 0)
        continue

      node.animate([
        { transform: `translate(${dx}px, ${dy}px)` },
        { transform: "none" },
      ], {
        duration: 180,
        easing: "ease",
      })
    }
  })

  function targetIndexAt(x: number, y: number, skip: string): number | null {
    for (const node of document.elementsFromPoint(x, y)) {
      const id = node.closest("[data-widget-id]")?.getAttribute("data-widget-id")
      if (id === null || id === undefined || id === skip)
        continue

      const index = state.placements.findIndex(item => item.id === id)
      if (index >= 0)
        return index
    }
    return null
  }

  function track(x: number, y: number): void {
    const current = dragRef.current
    if (current === null)
      return

    const rect = nodeOf(gridRef.current, current.id)?.getBoundingClientRect()
    let next: DragState = rect === undefined
      ? current
      : {
          ...current,
          dx: current.dx + (x - grabRef.current.dx - rect.left),
          dy: current.dy + (y - grabRef.current.dy - rect.top),
        }

    const moved = Math.abs(x - lastMoveRef.current.x) >= 6 || Math.abs(y - lastMoveRef.current.y) >= 6
    const target = moved
      ? targetIndexAt(x, y, current.id)
      : null

    if (target !== null && target !== next.index) {
      lastMoveRef.current = { x, y }
      flipRef.current = cardsOf(gridRef.current)
      state.reorder(next.index, target)
      next = { ...next, index: target }
    }

    dragRef.current = next
    setDrag(next)
  }

  function autoScrollStep(): void {
    scrollFrameRef.current = null
    const current = dragRef.current
    const scroller = gridRef.current?.parentElement ?? null
    if (current === null || scroller === null)
      return

    const rect = scroller.getBoundingClientRect()
    const { x, y } = pointerRef.current
    let dx = 0
    let dy = 0

    if (y < rect.top + AUTO_SCROLL_EDGE)
      dy = -Math.ceil(Math.min(1, (rect.top + AUTO_SCROLL_EDGE - y) / AUTO_SCROLL_EDGE) * AUTO_SCROLL_MAX)
    else if (y > rect.bottom - AUTO_SCROLL_EDGE)
      dy = Math.ceil(Math.min(1, (y - (rect.bottom - AUTO_SCROLL_EDGE)) / AUTO_SCROLL_EDGE) * AUTO_SCROLL_MAX)
    if (x < rect.left + AUTO_SCROLL_EDGE)
      dx = -Math.ceil(Math.min(1, (rect.left + AUTO_SCROLL_EDGE - x) / AUTO_SCROLL_EDGE) * AUTO_SCROLL_MAX)
    else if (x > rect.right - AUTO_SCROLL_EDGE)
      dx = Math.ceil(Math.min(1, (x - (rect.right - AUTO_SCROLL_EDGE)) / AUTO_SCROLL_EDGE) * AUTO_SCROLL_MAX)

    const prevTop = scroller.scrollTop
    const prevLeft = scroller.scrollLeft
    if (dy !== 0)
      scroller.scrollTop += dy
    if (dx !== 0)
      scroller.scrollLeft += dx

    if (scroller.scrollTop !== prevTop || scroller.scrollLeft !== prevLeft)
      track(x, y)

    scrollFrameRef.current = window.requestAnimationFrame(autoScrollStep)
  }

  function endDrag(): void {
    detachRef.current?.()
    detachRef.current = null
    if (scrollFrameRef.current !== null) {
      window.cancelAnimationFrame(scrollFrameRef.current)
      scrollFrameRef.current = null
    }
    flipRef.current = cardsOf(gridRef.current)
    dragRef.current = null
    setDrag(null)
  }

  function startDrag(event: ReactPointerEvent<HTMLElement>, id: string): void {
    event.preventDefault()
    const rect = event.currentTarget.closest("[data-widget-id]")?.getBoundingClientRect()
    grabRef.current = {
      dx: event.clientX - (rect?.left ?? event.clientX),
      dy: event.clientY - (rect?.top ?? event.clientY),
    }
    lastMoveRef.current = { x: event.clientX, y: event.clientY }
    pointerRef.current = { x: event.clientX, y: event.clientY }
    const next: DragState = {
      id,
      index: state.placements.findIndex(item => item.id === id),
      dx: 0,
      dy: 0,
    }
    dragRef.current = next
    setDrag(next)

    const onMove = (move: globalThis.PointerEvent): void => {
      pointerRef.current = { x: move.clientX, y: move.clientY }
      track(move.clientX, move.clientY)
    }
    window.addEventListener("pointermove", onMove)
    window.addEventListener("pointerup", endDrag, { once: true })
    window.addEventListener("pointercancel", endDrag, { once: true })
    window.addEventListener("blur", endDrag, { once: true })
    scrollFrameRef.current = window.requestAnimationFrame(autoScrollStep)
    detachRef.current = () => {
      window.removeEventListener("pointermove", onMove)
      window.removeEventListener("pointerup", endDrag)
      window.removeEventListener("pointercancel", endDrag)
      window.removeEventListener("blur", endDrag)
    }
  }

  function trackResize(x: number, y: number, axis: ResizeAxis): void {
    const current = resizeRef.current
    const bounds = resizeBoundsRef.current
    if (current === null || bounds === null)
      return

    const dw = axis === "y"
      ? 0
      : Math.round((x - current.startX) / current.colStep)
    const dh = axis === "x"
      ? 0
      : Math.round((y - current.startY) / current.rowStep)
    const w = Math.min(Math.max(current.startW + dw, bounds.min.w), bounds.max.w)
    const h = Math.min(Math.max(current.startH + dh, bounds.min.h), bounds.max.h)
    if (w === current.w && h === current.h)
      return

    current.w = w
    current.h = h
    setResizePreview({ id: current.id, w, h })
  }

  function endResize(): void {
    resizeDetachRef.current?.()
    resizeDetachRef.current = null
    const current = resizeRef.current
    resizeRef.current = null
    resizeBoundsRef.current = null
    setResizingId(null)
    setResizePreview(null)
    if (current !== null && (current.w !== current.startW || current.h !== current.startH))
      state.setSpan(current.id, current.w, current.h)
  }

  function startResize(event: ReactPointerEvent<HTMLElement>, id: string, axis: ResizeAxis): void {
    event.preventDefault()
    event.stopPropagation()
    const grid = gridRef.current
    const node = nodeOf(grid, id)
    const placement = state.placements.find(item => item.id === id)
    if (grid === null || node === null || placement === undefined)
      return

    const style = getComputedStyle(grid)
    const gapX = Number.parseFloat(style.columnGap) || 0
    const gapY = Number.parseFloat(style.rowGap) || 0
    const rect = node.getBoundingClientRect()
    const entry = state.entries.get(keyOf(placement.pluginId, placement.widgetId))

    resizeBoundsRef.current = {
      min: entry?.min ?? DEFAULT_WIDGET_MIN,
      max: entry?.max ?? DEFAULT_WIDGET_MAX,
    }
    resizeRef.current = {
      id,
      startX: event.clientX,
      startY: event.clientY,
      startW: placement.w,
      startH: placement.h,
      w: placement.w,
      h: placement.h,
      colStep: (rect.width - (placement.w - 1) * gapX) / placement.w + gapX,
      rowStep: (rect.height - (placement.h - 1) * gapY) / placement.h + gapY,
    }
    setResizingId(id)

    const onMove = (move: globalThis.PointerEvent): void => {
      trackResize(move.clientX, move.clientY, axis)
    }
    window.addEventListener("pointermove", onMove)
    window.addEventListener("pointerup", endResize, { once: true })
    window.addEventListener("pointercancel", endResize, { once: true })
    window.addEventListener("blur", endResize, { once: true })
    resizeDetachRef.current = () => {
      window.removeEventListener("pointermove", onMove)
      window.removeEventListener("pointerup", endResize)
      window.removeEventListener("pointercancel", endResize)
      window.removeEventListener("blur", endResize)
    }
  }

  return (
    <ul ref={gridRef} className={styles.grid}>
      {state.placements.map((placement) => {
        const shown = resizePreview !== null && resizePreview.id === placement.id
          ? { ...placement, w: resizePreview.w, h: resizePreview.h }
          : placement
        return (
          <WidgetCard
            key={placement.id}
            placement={shown}
            entry={state.entries.get(keyOf(placement.pluginId, placement.widgetId))}
            editable={state.editing}
            refreshToken={refreshes[placement.id] ?? 0}
            dragging={drag?.id === placement.id}
            offset={drag?.id === placement.id
              ? { dx: drag.dx, dy: drag.dy }
              : undefined}
            actions={{
              onMode: (group, option) => state.setMode(placement.id, group, option),
              onResizeStart: (event, axis) => startResize(event, placement.id, axis),
              onRemove: () => state.remove(placement.id),
              onMove: delta => state.move(placement.id, delta),
              onRefresh: () => setRefreshes(current => ({
                ...current,
                [placement.id]: (current[placement.id] ?? 0) + 1,
              })),
              onDragStart: event => startDrag(event, placement.id),
            }}
          />
        )
      })}
    </ul>
  )
}
