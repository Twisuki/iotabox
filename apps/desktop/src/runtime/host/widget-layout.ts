import { setWidgetFrameRect, widgetSlotEntries } from "../sandbox/surface"
import { sessionOf } from "./sessions"

interface WidgetCardRect {
  x: number
  y: number
  width: number
  height: number
}

const promoted = new Set<string>()
const lastCard = new Map<string, string>()
let homeElement: HTMLElement | null = null
let observer: ResizeObserver | null = null
let frame: number | null = null

/** 设置主页根节点, 作为所有小组件坐标的参考面 */
export function setWidgetHomeElement(element: HTMLElement | null): void {
  homeElement = element
  observer?.disconnect()
  observer = null
  if (element !== null) {
    observer = new ResizeObserver(() => {
      scheduleWidgetLayout()
    })
    observer.observe(element)
  }
  scheduleWidgetLayout()
}

export function scheduleWidgetLayout(): void {
  if (frame !== null)
    return
  frame = requestAnimationFrame(() => {
    frame = null
    syncWidgetLayout()
  })
}

/** 同步所有小组件 iframe 容器与卡片内容的相对位置 */
export function syncWidgetLayout(): void {
  const home = homeElement
  if (home === null)
    return
  const homeRect = home.getBoundingClientRect()
  if (homeRect.width <= 0 || homeRect.height <= 0)
    return

  for (const [instanceId, slot] of widgetSlotEntries()) {
    const slotRect = slot.getBoundingClientRect()
    const card: WidgetCardRect = {
      x: slotRect.left - homeRect.left,
      y: slotRect.top - homeRect.top,
      width: slotRect.width,
      height: slotRect.height,
    }

    if (!promoted.has(instanceId)) {
      setWidgetFrameRect(instanceId, {
        left: card.x,
        top: card.y,
        width: card.width,
        height: card.height,
      }, false)
      continue
    }

    setWidgetFrameRect(instanceId, {
      left: 0,
      top: 0,
      width: homeRect.width,
      height: homeRect.height,
    }, true)

    const key = `${card.x},${card.y},${card.width},${card.height}`
    if (lastCard.get(instanceId) === key)
      continue
    lastCard.set(instanceId, key)
    sessionOf(instanceId)?.sendEvent("widget.layout", {
      promoted: true,
      card,
    })
  }
}

/** 浮层打开时把对应小组件 iframe 提升为主页主内容区大小 */
export function promoteWidget(instanceId: string): void {
  if (promoted.has(instanceId))
    return
  for (const active of [
    ...promoted,
  ]) {
    if (active !== instanceId)
      demoteWidget(active)
  }
  promoted.add(instanceId)
  syncWidgetLayout()
}

/** 浮层关闭后恢复卡片内 iframe */
export function demoteWidget(instanceId: string): void {
  if (!promoted.has(instanceId))
    return
  promoted.delete(instanceId)
  lastCard.delete(instanceId)
  syncWidgetLayout()
  sessionOf(instanceId)?.sendEvent("widget.layout", { promoted: false })
}

export function releaseWidgetLayout(instanceId: string): void {
  promoted.delete(instanceId)
  lastCard.delete(instanceId)
}
