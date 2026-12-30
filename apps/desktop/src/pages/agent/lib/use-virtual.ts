import type { RefObject } from "react"
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"

const OVERSCAN = 600
const GAP = 16
const STICK_THRESHOLD = 32

export interface VirtualEntry {
  id: string
}

export interface VirtualWindow {
  start: number
  end: number
  topSpacer: number
  bottomSpacer: number
  rowRef: (id: string) => (node: HTMLElement | null) => void
  onScroll: () => void
}

function lowerBound(values: readonly number[], target: number): number {
  let low = 0
  let high = values.length
  while (low < high) {
    const mid = (low + high) >> 1
    const value = values[mid]
    if (value !== undefined && value < target)
      low = mid + 1
    else
      high = mid
  }
  return low
}

/** 变高消息列表虚拟滚动的可视窗口、上下占位高度与贴底状态 */
export function useVirtualList<T extends VirtualEntry>(
  items: readonly T[],
  estimateOf: (item: T) => number,
  scrollRef: RefObject<HTMLDivElement | null>,
): VirtualWindow {
  const heightsRef = useRef(new Map<string, number>())
  const rowsRef = useRef(new Map<string, HTMLElement>())
  const callbacksRef = useRef(new Map<string, (node: HTMLElement | null) => void>())
  const observerRef = useRef<ResizeObserver | null>(null)
  const frameRef = useRef<number | null>(null)
  const pinFrameRef = useRef<number | null>(null)
  const stickRef = useRef(true)
  const pinTopRef = useRef<number | null>(null)
  const visibleRef = useRef(false)
  const [version, setVersion] = useState(0)
  const [range, setRange] = useState(() => ({
    start: Math.max(items.length - 30, 0),
    end: items.length,
  }))

  const pinBottom = useCallback((element: HTMLDivElement): void => {
    element.scrollTop = element.scrollHeight
    pinTopRef.current = element.scrollTop
    if (pinFrameRef.current !== null)
      return
    pinFrameRef.current = requestAnimationFrame(() => {
      pinFrameRef.current = null
      pinTopRef.current = null
    })
  }, [])

  useEffect(() => {
    const observer = new ResizeObserver((entries) => {
      let changed = false
      for (const entry of entries) {
        const node = entry.target as HTMLElement
        const id = node.dataset.virtualId
        if (id === undefined)
          continue
        const height = entry.borderBoxSize?.[0]?.blockSize ?? node.getBoundingClientRect().height
        if (height <= 0)
          continue
        const previous = heightsRef.current.get(id)
        if (previous === undefined || Math.abs(previous - height) > 0.5) {
          heightsRef.current.set(id, height)
          changed = true
        }
      }
      if (changed)
        setVersion(value => value + 1)
    })
    observerRef.current = observer
    for (const node of rowsRef.current.values())
      observer.observe(node)

    return () => {
      observer.disconnect()
      observerRef.current = null
      if (frameRef.current !== null)
        cancelAnimationFrame(frameRef.current)
      if (pinFrameRef.current !== null)
        cancelAnimationFrame(pinFrameRef.current)
    }
  }, [])

  const registerRow = useCallback((id: string, node: HTMLElement | null) => {
    const previous = rowsRef.current.get(id)
    if (previous === node)
      return
    if (previous !== undefined) {
      observerRef.current?.unobserve(previous)
      rowsRef.current.delete(id)
    }
    if (node !== null) {
      node.dataset.virtualId = id
      rowsRef.current.set(id, node)
      observerRef.current?.observe(node)
    }
  }, [])

  const rowRef = useCallback((id: string) => {
    let callback = callbacksRef.current.get(id)
    if (callback === undefined) {
      callback = (node: HTMLElement | null) => registerRow(id, node)
      callbacksRef.current.set(id, callback)
    }
    return callback
  }, [registerRow])

  const offsets = useMemo(() => {
    void version
    const list: number[] = []
    let total = 0
    for (let index = 0; index < items.length; index += 1) {
      list.push(total)
      const item = items[index]
      if (item === undefined)
        continue
      const height = heightsRef.current.get(item.id) ?? estimateOf(item)
      total += height + (index < items.length - 1
        ? GAP
        : 0)
    }
    list.push(total)
    return list
  }, [estimateOf, items, version])

  const update = useCallback(() => {
    const element = scrollRef.current
    if (element === null || element.clientHeight === 0)
      return
    const top = element.scrollTop
    const bottom = top + element.clientHeight
    const visible = lowerBound(offsets, top - OVERSCAN)
    const tail = lowerBound(offsets, bottom + OVERSCAN)
    const last = Math.max(items.length - 1, 0)
    const start = Math.min(Math.max(visible - 1, 0), last)
    const end = Math.max(Math.min(tail + 2, items.length), Math.min(start + 1, items.length))
    setRange(previous => previous.start === start && previous.end === end
      ? previous
      : { start, end })
  }, [items.length, offsets, scrollRef])

  const resync = useCallback(() => {
    const element = scrollRef.current
    if (element === null || element.clientHeight === 0)
      return
    visibleRef.current = true
    if (stickRef.current)
      pinBottom(element)
    update()
  }, [pinBottom, scrollRef, update])

  useLayoutEffect(resync, [resync])

  useLayoutEffect(() => {
    const element = scrollRef.current
    const visible = element !== null && element.clientHeight > 0
    if (visible && !visibleRef.current)
      resync()
    visibleRef.current = visible
  })

  const onScroll = useCallback(() => {
    const element = scrollRef.current
    if (element !== null && element.clientHeight > 0) {
      const pinned = pinTopRef.current
      const self = pinned !== null && Math.abs(element.scrollTop - pinned) < 1
      if (!self)
        stickRef.current = element.scrollHeight - element.scrollTop - element.clientHeight < STICK_THRESHOLD
    }
    if (frameRef.current !== null)
      return
    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = null
      update()
    })
  }, [scrollRef, update])

  const start = Math.min(range.start, items.length)
  const end = Math.min(Math.max(range.end, start), items.length)
  const topSpacer = start > 0
    ? Math.max((offsets[start] ?? 0) - GAP, 0)
    : 0
  const bottomSpacer = end < items.length
    ? (offsets[items.length] ?? 0) - (offsets[end] ?? 0)
    : 0

  return {
    start,
    end,
    topSpacer,
    bottomSpacer,
    rowRef,
    onScroll,
  }
}
