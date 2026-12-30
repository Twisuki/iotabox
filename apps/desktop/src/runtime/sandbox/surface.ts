export interface SurfaceRect {
  left: number
  top: number
  width: number
  height: number
}

export interface WidgetFrameRect {
  left: number
  top: number
  width: number
  height: number
}

let layer: HTMLDivElement | null = null
const tabWrappers = new Map<string, HTMLDivElement>()
const hiddenContainers = new Map<string, HTMLDivElement>()
const widgetSlots = new Map<string, HTMLElement>()
const widgetFrames = new Map<string, HTMLDivElement>()
let widgetLayer: HTMLElement | null = null
let activeTabId: string | null = null
let layerRect: SurfaceRect | null = null

function ensureLayer(): HTMLDivElement {
  if (layer !== null)
    return layer
  const element = document.createElement("div")
  element.dataset.iotaboxSandbox = "tabs"
  element.style.cssText = "position:fixed;left:0;top:0;width:0;height:0;z-index:1;pointer-events:none"
  document.body.appendChild(element)
  layer = element
  return element
}

function applyLayerRect(): void {
  if (layer === null || layerRect === null)
    return
  layer.style.left = `${layerRect.left}px`
  layer.style.top = `${layerRect.top}px`
  layer.style.width = `${layerRect.width}px`
  layer.style.height = `${layerRect.height}px`
}

function updateTabVisibility(): void {
  for (const [id, wrapper] of tabWrappers) {
    const active = id === activeTabId
    wrapper.style.visibility = active
      ? "visible"
      : "hidden"
    wrapper.style.pointerEvents = active
      ? "auto"
      : "none"
  }
}

/** 同步插件标签页浮层的位置与尺寸, 对齐宿主内容区 */
export function setTabLayerRect(rect: SurfaceRect | null): void {
  layerRect = rect
  if (rect === null) {
    if (layer !== null) {
      layer.style.width = "0"
      layer.style.height = "0"
    }
    return
  }
  ensureLayer()
  applyLayerRect()
}

/** 切换当前显示的插件标签页 iframe */
export function setActiveSandboxTab(instanceId: string | null): void {
  activeTabId = instanceId
  updateTabVisibility()
}

/** 获取插件标签页的持久容器, 由稳定浮层承载 iframe */
export function tabContainer(instanceId: string): HTMLElement {
  const existing = tabWrappers.get(instanceId)
  if (existing !== undefined)
    return existing
  const wrapper = document.createElement("div")
  wrapper.dataset.iotaboxSandboxTab = instanceId
  wrapper.style.cssText = "position:absolute;inset:0;visibility:hidden;pointer-events:none;overflow:hidden"
  ensureLayer().appendChild(wrapper)
  tabWrappers.set(instanceId, wrapper)
  updateTabVisibility()
  return wrapper
}

/** 无界面插件的离屏容器 */
export function hiddenContainer(instanceId: string): HTMLElement {
  const existing = hiddenContainers.get(instanceId)
  if (existing !== undefined)
    return existing
  const element = document.createElement("div")
  element.dataset.iotaboxSandboxHidden = instanceId
  element.style.cssText = "position:fixed;left:0;top:0;width:1px;height:1px;opacity:0;pointer-events:none;z-index:-1;overflow:hidden"
  document.body.appendChild(element)
  hiddenContainers.set(instanceId, element)
  return element
}

/** 小组件在宿主卡片内预留的 iframe 槽位, 需在启动实例前注册 */
export function registerWidgetSlot(instanceId: string, element: HTMLElement): void {
  widgetSlots.set(instanceId, element)
}

export function unregisterWidgetSlot(instanceId: string, element?: HTMLElement): void {
  if (element === undefined || widgetSlots.get(instanceId) === element)
    widgetSlots.delete(instanceId)
}

export function widgetSlot(instanceId: string): HTMLElement | undefined {
  return widgetSlots.get(instanceId)
}

/** 注册主页 widget 表面层, 所有 widget iframe 的定位父容器 */
export function setWidgetLayer(element: HTMLElement | null): void {
  widgetLayer = element
  if (element === null)
    return
  for (const wrapper of widgetFrames.values()) {
    if (wrapper.parentElement !== element)
      element.appendChild(wrapper)
  }
}

/** 获取小组件 iframe 的常驻容器, 由表面层统一定位 */
export function widgetContainer(instanceId: string): HTMLElement {
  const existing = widgetFrames.get(instanceId)
  if (existing !== undefined)
    return existing
  const wrapper = document.createElement("div")
  wrapper.dataset.iotaboxWidgetFrame = instanceId
  wrapper.style.cssText = "position:absolute;left:0;top:0;width:0;height:0;overflow:visible;pointer-events:auto;z-index:5;visibility:hidden"
  widgetFrames.set(instanceId, wrapper)
  if (widgetLayer !== null)
    widgetLayer.appendChild(wrapper)
  return wrapper
}

/** 更新小组件 iframe 容器位置, promoted 时占满整个主页主内容区 */
export function setWidgetFrameRect(instanceId: string, rect: WidgetFrameRect, promoted: boolean): void {
  const wrapper = widgetFrames.get(instanceId)
  if (wrapper === undefined)
    return
  wrapper.style.left = `${rect.left}px`
  wrapper.style.top = `${rect.top}px`
  wrapper.style.width = `${rect.width}px`
  wrapper.style.height = `${rect.height}px`
  wrapper.style.zIndex = promoted
    ? "20"
    : "5"
}

export function setWidgetFrameReady(instanceId: string, ready: boolean): void {
  const wrapper = widgetFrames.get(instanceId)
  if (wrapper === undefined)
    return
  wrapper.style.visibility = ready
    ? "visible"
    : "hidden"
}

export function widgetSlotEntries(): Array<[string, HTMLElement]> {
  return [
    ...widgetSlots.entries(),
  ]
}

export function removeSurfaceContainer(instanceId: string): void {
  tabWrappers.get(instanceId)?.remove()
  tabWrappers.delete(instanceId)
  hiddenContainers.get(instanceId)?.remove()
  hiddenContainers.delete(instanceId)
  widgetFrames.get(instanceId)?.remove()
  widgetFrames.delete(instanceId)
}
