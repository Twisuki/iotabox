import type { PointerEvent, ReactNode } from "react"
import type { HomeState } from "../hooks/home"
import { useRef, useState } from "react"
import styles from "../home.module.css"
import { keyOf } from "../lib/catalog"
import { WidgetCard } from "./widget-card"

/** 网格流 + 指针拖拽重排; 拖拽只改顺序, 位置由网格自动流决定 */
export function WidgetGrid({ state }: Readonly<{ state: HomeState }>): ReactNode {
  const [dragging, setDragging] = useState<string | null>(null)
  const [refreshes, setRefreshes] = useState<Record<string, number>>({})
  const dragIndexRef = useRef(-1)

  function startDrag(event: PointerEvent<HTMLButtonElement>, id: string): void {
    event.currentTarget.setPointerCapture(event.pointerId)
    dragIndexRef.current = state.placements.findIndex(item => item.id === id)
    setDragging(id)
  }

  function moveDrag(event: PointerEvent<HTMLButtonElement>): void {
    if (dragging === null)
      return

    const node = document.elementFromPoint(event.clientX, event.clientY)
    const overId = node?.closest("[data-widget-id]")?.getAttribute("data-widget-id") ?? null
    if (overId === null || overId === dragging)
      return

    const to = state.placements.findIndex(item => item.id === overId)
    if (to < 0 || to === dragIndexRef.current)
      return

    state.reorder(dragIndexRef.current, to)
    dragIndexRef.current = to
  }

  function endDrag(): void {
    setDragging(null)
    dragIndexRef.current = -1
  }

  return (
    <ul className={styles.grid}>
      {state.placements.map(placement => (
        <WidgetCard
          key={`${placement.id}-${refreshes[placement.id] ?? 0}`}
          placement={placement}
          entry={state.entries.get(keyOf(placement.pluginId, placement.widgetId))}
          editable={state.editing}
          dragging={dragging === placement.id}
          actions={{
            onResize: size => state.resize(placement.id, size),
            onRemove: () => state.remove(placement.id),
            onMove: delta => state.move(placement.id, delta),
            onRefresh: () => setRefreshes(current => ({
              ...current,
              [placement.id]: (current[placement.id] ?? 0) + 1,
            })),
            onDragStart: event => startDrag(event, placement.id),
            onDragMove: moveDrag,
            onDragEnd: endDrag,
          }}
        />
      ))}
    </ul>
  )
}
