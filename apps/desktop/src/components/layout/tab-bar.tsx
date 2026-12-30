import type { ReactNode, PointerEvent as ReactPointerEvent } from "react"
import type { TabView } from "@/stores/workbench"
import { Icon } from "@iotabox/icons"
import { cx, IconButton, Scroll, Text } from "@iotabox/ui"
import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { PluginIcon } from "@/components/plugin-icon"
import { useWorkbench } from "@/hooks/workbench"
import { openPage } from "@/runtime/host"
import styles from "./tab-bar.module.css"

const DRAG_THRESHOLD = 4
const FLIP_DURATION = 180
const CLOSE_SELECTOR = "[aria-label=\"关闭标签\"]"

interface DragPending {
  id: string
  startX: number
  startY: number
  ids: string[]
}

interface DragState {
  id: string
  ids: string[]
  grabOffset: number
  pointerY: number
}

function itemNodes(list: HTMLDivElement | null): HTMLElement[] {
  return [
    ...list?.querySelectorAll<HTMLElement>("[data-tab-id]") ?? [],
  ]
}

function itemNode(list: HTMLDivElement | null, id: string): HTMLElement | null {
  return itemNodes(list).find(node => node.dataset.tabId === id) ?? null
}

function captureRects(list: HTMLDivElement | null): Map<string, DOMRect> {
  const rects = new Map<string, DOMRect>()
  for (const node of itemNodes(list)) {
    const id = node.dataset.tabId
    if (id !== undefined)
      rects.set(id, node.getBoundingClientRect())
  }
  return rects
}

export function TabBar({ className }: Readonly<{ className?: string }>): ReactNode {
  const { tabs, activeTabId, sidebarCollapsed, select, close, moveTab } = useWorkbench()
  const [dragId, setDragId] = useState<string | null>(null)
  const [previewIds, setPreviewIds] = useState<string[] | null>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const pendingRef = useRef<DragPending | null>(null)
  const dragRef = useRef<DragState | null>(null)
  const detachRef = useRef<(() => void) | null>(null)
  const flipRef = useRef<Map<string, DOMRect> | null>(null)
  const suppressClickRef = useRef(false)

  let ordered: readonly TabView[] = tabs
  if (previewIds !== null) {
    const byId = new Map(tabs.map(tab => [tab.id, tab]))
    const list: TabView[] = []
    for (const id of previewIds) {
      const tab = byId.get(id)
      if (tab === undefined)
        continue
      list.push(tab)
      byId.delete(id)
    }
    for (const tab of tabs) {
      if (byId.has(tab.id))
        list.push(tab)
    }
    ordered = list
  }

  function updateDragTransform(pointerY: number): void {
    const current = dragRef.current
    const list = listRef.current
    if (current === null || list === null)
      return
    const node = itemNode(list, current.id)
    if (node === null)
      return
    const listRect = list.getBoundingClientRect()
    const layoutTop = listRect.top - list.scrollTop + node.offsetTop
    const raw = pointerY - current.grabOffset - layoutTop
    const min = -node.offsetTop
    const max = Math.max(list.scrollHeight - node.offsetHeight - node.offsetTop, 0)
    const offset = Math.min(Math.max(raw, min), max)
    node.style.transform = `translateY(${offset}px)`
  }

  function track(pointerY: number): void {
    const current = dragRef.current
    const list = listRef.current
    if (current === null || list === null)
      return
    current.pointerY = pointerY
    updateDragTransform(pointerY)

    const listRect = list.getBoundingClientRect()
    const contentY = pointerY - listRect.top + list.scrollTop
    const others = current.ids.filter(id => id !== current.id)
    let insert = others.length
    for (const [index, id] of others.entries()) {
      const node = itemNode(list, id)
      if (node === null)
        continue
      if (contentY < node.offsetTop + node.offsetHeight / 2) {
        insert = index
        break
      }
    }

    const from = current.ids.indexOf(current.id)
    if (from === -1 || insert === from)
      return
    const next = [...current.ids]
    next.splice(from, 1)
    next.splice(insert, 0, current.id)
    flipRef.current = captureRects(list)
    current.ids = next
    setPreviewIds(next)
  }

  function finishDrag(): void {
    detachRef.current?.()
    detachRef.current = null
    pendingRef.current = null
    const current = dragRef.current
    dragRef.current = null
    const list = listRef.current
    for (const node of itemNodes(list)) {
      if (node.style.transform !== "")
        node.style.transform = ""
    }
    setDragId(null)
    setPreviewIds(null)
    if (current === null)
      return
    suppressClickRef.current = true
    window.setTimeout(() => {
      suppressClickRef.current = false
    }, 0)
    const index = current.ids.indexOf(current.id)
    if (index >= 0)
      moveTab(current.id, index)
  }

  function startPending(event: ReactPointerEvent<HTMLDivElement>, id: string): void {
    if (event.button !== 0)
      return
    if (event.target instanceof Element && event.target.closest(CLOSE_SELECTOR) !== null)
      return
    const list = listRef.current
    if (list === null)
      return

    pendingRef.current = {
      id,
      startX: event.clientX,
      startY: event.clientY,
      ids: tabs.map(tab => tab.id),
    }

    const onMove = (move: globalThis.PointerEvent): void => {
      const pending = pendingRef.current
      if (pending === null)
        return
      if (dragRef.current === null) {
        const dx = move.clientX - pending.startX
        const dy = move.clientY - pending.startY
        if (Math.hypot(dx, dy) < DRAG_THRESHOLD)
          return
        const node = itemNode(listRef.current, pending.id)
        if (node === null)
          return
        const rect = node.getBoundingClientRect()
        dragRef.current = {
          id: pending.id,
          ids: pending.ids,
          grabOffset: move.clientY - rect.top,
          pointerY: move.clientY,
        }
        setDragId(pending.id)
        setPreviewIds(pending.ids)
        move.preventDefault()
        updateDragTransform(move.clientY)
        return
      }
      move.preventDefault()
      track(move.clientY)
    }

    const onEnd = (): void => {
      finishDrag()
    }

    window.addEventListener("pointermove", onMove, { passive: false })
    window.addEventListener("pointerup", onEnd, { once: true })
    window.addEventListener("pointercancel", onEnd, { once: true })
    window.addEventListener("blur", onEnd, { once: true })
    detachRef.current = () => {
      window.removeEventListener("pointermove", onMove)
      window.removeEventListener("pointerup", onEnd)
      window.removeEventListener("pointercancel", onEnd)
      window.removeEventListener("blur", onEnd)
    }
  }

  useLayoutEffect(() => {
    const before = flipRef.current
    if (before !== null) {
      flipRef.current = null
      const list = listRef.current
      for (const node of itemNodes(list)) {
        const id = node.dataset.tabId ?? ""
        if (id === dragRef.current?.id)
          continue
        const previous = before.get(id)
        if (previous === undefined)
          continue
        const next = node.getBoundingClientRect()
        const dy = previous.top - next.top
        if (Math.abs(dy) < 0.5)
          continue
        node.animate([
          { transform: `translateY(${dy}px)` },
          { transform: "none" },
        ], {
          duration: FLIP_DURATION,
          easing: "ease",
        })
      }
    }
    if (dragRef.current !== null)
      updateDragTransform(dragRef.current.pointerY)
  })

  useEffect(() => () => {
    detachRef.current?.()
  }, [])

  return (
    <aside
      className={cx(styles.sidebar, className)}
      onClickCapture={(event) => {
        if (!suppressClickRef.current)
          return
        suppressClickRef.current = false
        event.preventDefault()
        event.stopPropagation()
      }}
    >
      <Scroll ref={listRef} grow className={styles.bar}>
        {ordered.map(tab => (
          <div
            key={tab.id}
            data-tab-id={tab.id}
            className={cx(
              styles.item,
              tab.id === activeTabId && styles.active,
              tab.id === dragId && styles.dragging,
            )}
            onPointerDown={event => startPending(event, tab.id)}
          >
            <button className={styles.label} type="button" title={tab.title} onClick={() => select(tab.id)}>
              <PluginIcon
                pluginId={tab.kind === "plugin"
                  ? tab.pluginId
                  : undefined}
                name={tab.icon}
                className={styles.icon}
              />
              {sidebarCollapsed
                ? null
                : (
                    <>
                      <Text truncate>{tab.title}</Text>
                      {tab.badge === null
                        ? null
                        : <span className={styles.badge}>{tab.badge}</span>}
                    </>
                  )}
            </button>
            {sidebarCollapsed
              ? null
              : (
                  <IconButton
                    label="关闭标签"
                    size="sm"
                    className={styles.close}
                    onClick={() => close(tab.id)}
                  >
                    <Icon name="action.close" />
                  </IconButton>
                )}
          </div>
        ))}
      </Scroll>

      <button
        className={styles.newTab}
        type="button"
        title="新标签页"
        onClick={() => openPage("new-tab")}
      >
        <Icon name="action.plus" className={styles.newTabIcon} />
        {sidebarCollapsed
          ? null
          : <Text truncate>新标签页</Text>}
      </button>
    </aside>
  )
}
