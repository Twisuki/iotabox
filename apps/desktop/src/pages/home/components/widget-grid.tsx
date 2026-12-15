import type { ReactNode, PointerEvent as ReactPointerEvent } from "react"
import type { HomeState } from "../hooks/home"
import { useLayoutEffect, useRef, useState } from "react"
import styles from "../home.module.css"
import { keyOf } from "../lib/catalog"
import { WidgetCard } from "./widget-card"

interface DragState {
  id: string
  index: number
  dx: number
  dy: number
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
  const [refreshes, setRefreshes] = useState<Record<string, number>>({})
  const gridRef = useRef<HTMLUListElement>(null)
  const grabRef = useRef({ dx: 0, dy: 0 })
  const flipRef = useRef<Map<string, DOMRect> | null>(null)
  const lastMoveRef = useRef({ x: 0, y: 0 })
  const detachRef = useRef<(() => void) | null>(null)

  useLayoutEffect(() => {
    const before = flipRef.current
    if (before === null)
      return

    flipRef.current = null
    for (const node of gridRef.current?.querySelectorAll<HTMLElement>("[data-widget-id]") ?? []) {
      const id = node.dataset.widgetId ?? ""
      const previous = before.get(id)
      if (previous === undefined || id === drag?.id)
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

  function endDrag(): void {
    detachRef.current?.()
    detachRef.current = null
    flipRef.current = cardsOf(gridRef.current)
    dragRef.current = null
    setDrag(null)
  }

  function startDrag(event: ReactPointerEvent<HTMLButtonElement>, id: string): void {
    event.preventDefault()
    const rect = event.currentTarget.closest("[data-widget-id]")?.getBoundingClientRect()
    grabRef.current = {
      dx: event.clientX - (rect?.left ?? event.clientX),
      dy: event.clientY - (rect?.top ?? event.clientY),
    }
    lastMoveRef.current = { x: event.clientX, y: event.clientY }
    const next: DragState = {
      id,
      index: state.placements.findIndex(item => item.id === id),
      dx: 0,
      dy: 0,
    }
    dragRef.current = next
    setDrag(next)

    const onMove = (move: globalThis.PointerEvent): void => {
      track(move.clientX, move.clientY)
    }
    window.addEventListener("pointermove", onMove)
    window.addEventListener("pointerup", endDrag, { once: true })
    window.addEventListener("pointercancel", endDrag, { once: true })
    detachRef.current = () => {
      window.removeEventListener("pointermove", onMove)
      window.removeEventListener("pointerup", endDrag)
      window.removeEventListener("pointercancel", endDrag)
    }
  }

  return (
    <ul ref={gridRef} className={styles.grid}>
      {state.placements.map(placement => (
        <WidgetCard
          key={placement.id}
          placement={placement}
          entry={state.entries.get(keyOf(placement.pluginId, placement.widgetId))}
          editable={state.editing}
          refreshToken={refreshes[placement.id] ?? 0}
          dragging={drag?.id === placement.id}
          offset={drag?.id === placement.id
            ? { dx: drag.dx, dy: drag.dy }
            : undefined}
          actions={{
            onResize: size => state.resize(placement.id, size),
            onMode: (group, option) => state.setMode(placement.id, group, option),
            onRemove: () => state.remove(placement.id),
            onMove: delta => state.move(placement.id, delta),
            onRefresh: () => setRefreshes(current => ({
              ...current,
              [placement.id]: (current[placement.id] ?? 0) + 1,
            })),
            onDragStart: event => startDrag(event, placement.id),
          }}
        />
      ))}
    </ul>
  )
}
