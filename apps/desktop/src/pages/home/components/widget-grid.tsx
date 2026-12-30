import type { WidgetSpan } from "@iotabox/types"
import type { ReactNode, PointerEvent as ReactPointerEvent } from "react"
import type { HomeState } from "../hooks/home"
import type { ResizeAxis } from "./widget-card"
import type { CollisionDetection, DragEndEvent, DragOverEvent, DragStartEvent } from "@/lib/dnd"
import { DEFAULT_WIDGET_MAX, DEFAULT_WIDGET_MIN } from "@iotabox/types"
import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { closestCenter, DndContext, pointerWithin, usePointerSensors } from "@/lib/dnd"
import { scheduleWidgetLayout } from "@/runtime/host"
import styles from "../home.module.css"
import { keyOf } from "../lib/catalog"
import { WidgetCard } from "./widget-card"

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

const collisionDetection: CollisionDetection = (args) => {
  const containers = args.droppableContainers.filter(container => container.id !== args.active.id)
  const within = pointerWithin({
    ...args,
    droppableContainers: containers,
  })
  if (within.length > 0)
    return within
  return closestCenter({
    ...args,
    droppableContainers: containers,
  })
}

/** 网格流 + dnd-kit 拖拽重排: 卡片跟随指针, 悬停即换位, 换位用 FLIP 过渡 */
export function WidgetGrid({ state }: Readonly<{ state: HomeState }>): ReactNode {
  const [dragId, setDragId] = useState<string | null>(null)
  const [dragExtra, setDragExtra] = useState({ x: 0, y: 0 })
  const [resizingId, setResizingId] = useState<string | null>(null)
  const [resizePreview, setResizePreview] = useState<{ id: string, w: number, h: number } | null>(null)
  const [refreshes, setRefreshes] = useState<Record<string, number>>({})
  const sensors = usePointerSensors()
  const gridRef = useRef<HTMLUListElement>(null)
  const flipRef = useRef<Map<string, DOMRect> | null>(null)
  const dragStartLayoutRef = useRef<{ left: number, top: number } | null>(null)
  const resizeRef = useRef<ResizeState | null>(null)
  const resizeBoundsRef = useRef<{ min: WidgetSpan, max: WidgetSpan } | null>(null)
  const resizeDetachRef = useRef<(() => void) | null>(null)

  useEffect(() => () => {
    resizeDetachRef.current?.()
  }, [])

  useLayoutEffect(() => {
    scheduleWidgetLayout()
  })

  useLayoutEffect(() => {
    const before = flipRef.current
    if (before !== null) {
      flipRef.current = null
      for (const node of gridRef.current?.querySelectorAll<HTMLElement>("[data-widget-id]") ?? []) {
        const id = node.dataset.widgetId ?? ""
        const previous = before.get(id)
        if (previous === undefined || id === dragId || id === resizingId)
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
    }
  })

  useLayoutEffect(() => {
    if (dragId === null || dragStartLayoutRef.current === null)
      return
    const node = nodeOf(gridRef.current, dragId)
    if (node === null)
      return
    const next = {
      x: dragStartLayoutRef.current.left - node.offsetLeft,
      y: dragStartLayoutRef.current.top - node.offsetTop,
    }
    if (next.x !== dragExtra.x || next.y !== dragExtra.y)
      setDragExtra(next)
  }, [
    dragExtra.x,
    dragExtra.y,
    dragId,
    resizingId,
    state.placements,
  ])

  function handleDragStart(event: DragStartEvent): void {
    const id = String(event.active.id)
    const node = nodeOf(gridRef.current, id)
    if (node === null)
      return
    dragStartLayoutRef.current = {
      left: node.offsetLeft,
      top: node.offsetTop,
    }
    setDragExtra({ x: 0, y: 0 })
    setDragId(id)
  }

  function handleDragOver(event: DragOverEvent): void {
    const { active, over } = event
    if (over === null || active.id === over.id)
      return
    const from = state.placements.findIndex(item => item.id === String(active.id))
    const to = state.placements.findIndex(item => item.id === String(over.id))
    if (from < 0 || to < 0 || from === to)
      return
    flipRef.current = cardsOf(gridRef.current)
    state.reorder(from, to)
  }

  function handleDragEnd(_event: DragEndEvent): void {
    flipRef.current = cardsOf(gridRef.current)
    dragStartLayoutRef.current = null
    setDragId(null)
    setDragExtra({ x: 0, y: 0 })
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
    <DndContext
      sensors={sensors}
      collisionDetection={collisionDetection}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
      onDragCancel={handleDragEnd}
    >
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
              dragExtra={placement.id === dragId
                ? dragExtra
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
              }}
            />
          )
        })}
      </ul>
    </DndContext>
  )
}
