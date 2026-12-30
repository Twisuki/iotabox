import type { CSSProperties, ReactNode } from "react"
import { createContext, use, useEffect, useLayoutEffect, useRef } from "react"
import { createPortal } from "react-dom"
import { cx } from "../lib/cx"
import { useOverlayHost } from "../lib/overlay"
import styles from "./popover.module.css"
import { Scroll } from "./scroll"

const VIEWPORT_MARGIN = 8
const TRIGGER_GAP = 4

/** 面板的嵌套层级属性, 用来判断点击落在哪一层面板内 */
const DEPTH_ATTRIBUTE = "data-popover-depth"

/** 嵌套 Popover 的层级, 由外层下发 */
const DepthContext = createContext(0)

/** 面板所在容器的层级: 0 为页面, 1 为模态框 (Dialog) 内, 决定 z-index 的基准 */
export const LayerContext = createContext(0)

/** 返回事件目标所在面板的层级, 不在任何面板内时为 -1 */
function depthOf(target: EventTarget | null): number {
  if (!(target instanceof Element))
    return -1
  const layer = target.closest(`[${DEPTH_ATTRIBUTE}]`)
  if (layer === null)
    return -1
  return Number(layer.getAttribute(DEPTH_ATTRIBUTE) ?? -1)
}

export interface PopoverProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  trigger: ReactNode
  align?: "start" | "end"
  width?: number
  /** 宿主容器与触发器一起撑满父级宽度 */
  fill?: boolean
  children?: ReactNode
}

export function Popover({ open, onOpenChange, trigger, align = "end", width, fill, children }: Readonly<PopoverProps>): ReactNode {
  const depth = use(DepthContext)
  const layer = use(LayerContext)
  const rootRef = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const ready = useOverlayHost(open)
  const visible = open && ready

  useEffect(() => {
    if (!open)
      return

    const onPointerDown = (event: PointerEvent): void => {
      const target = event.target as Node
      const insideTrigger = rootRef.current?.contains(target) === true
      const insidePanel = panelRef.current?.contains(target) === true
      if (insideTrigger || insidePanel)
        return

      if (depthOf(event.target) > depth)
        return

      onOpenChange(false)
    }

    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape")
        onOpenChange(false)
    }

    // 点进沙箱 iframe 时父文档收不到 pointerdown, 但父窗口会失焦
    const onBlur = (): void => {
      onOpenChange(false)
    }

    document.addEventListener("pointerdown", onPointerDown)
    document.addEventListener("keydown", onKeyDown)
    window.addEventListener("blur", onBlur)

    return () => {
      document.removeEventListener("pointerdown", onPointerDown)
      document.removeEventListener("keydown", onKeyDown)
      window.removeEventListener("blur", onBlur)
    }
  }, [open, onOpenChange, depth])

  useLayoutEffect(() => {
    if (!visible)
      return

    const trigger = rootRef.current
    const panel = panelRef.current
    if (trigger === null || panel === null)
      return

    const place = (): void => {
      const anchor = trigger.getBoundingClientRect()
      // 用布局尺寸而非 getBoundingClientRect: 后者含展开动画的 scale(0.98), 会把宽度算小
      const panelWidth = panel.offsetWidth
      const panelHeight = panel.offsetHeight
      const left = Math.min(
        Math.max(align === "end"
          ? anchor.right - panelWidth
          : anchor.left, VIEWPORT_MARGIN),
        window.innerWidth - panelWidth - VIEWPORT_MARGIN,
      )
      const below = anchor.bottom + TRIGGER_GAP
      const above = anchor.top - TRIGGER_GAP - panelHeight
      const top = below + panelHeight > window.innerHeight - VIEWPORT_MARGIN && above > VIEWPORT_MARGIN
        ? above
        : below

      panel.style.left = `${left}px`
      panel.style.top = `${top}px`
    }

    place()
    window.addEventListener("resize", place)
    window.addEventListener("scroll", place, true)

    return () => {
      window.removeEventListener("resize", place)
      window.removeEventListener("scroll", place, true)
    }
  }, [visible, align, width])

  const zBase = layer === 0
    ? `var(--iotabox-z-popover) + ${depth}`
    : `var(--iotabox-z-modal) + ${layer + depth}`
  const panelStyle: CSSProperties = {
    zIndex: `calc(${zBase})`,
    ...(width === undefined
      ? {}
      : { width, minWidth: width }),
  }

  return (
    <DepthContext value={depth + 1}>
      <div className={cx(styles.popover, fill === true && styles.popoverFill)} ref={rootRef}>
        <div className={styles.popoverTrigger} onClick={() => onOpenChange(!open)}>
          {trigger}
        </div>
        {createPortal(
          <div
            ref={panelRef}
            className={cx(styles.popoverPanel, visible === true && styles.popoverOpen)}
            style={panelStyle}
            {...{ [DEPTH_ATTRIBUTE]: depth }}
          >
            <Scroll grow className={styles.panelScroll}>{children}</Scroll>
          </div>,
          document.body,
        )}
      </div>
    </DepthContext>
  )
}
