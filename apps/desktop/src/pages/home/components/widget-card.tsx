import type { WidgetPlacement } from "@iotabox/types"
import type { CSSProperties, PointerEvent, ReactNode } from "react"
import type { CatalogWidget } from "../lib/catalog"
import type { WidgetActionDescriptor } from "@/runtime/sandbox/descriptor"
import { Icon } from "@iotabox/icons"
import { cx, Empty, IconButton, Widget, WidgetActions, WidgetContent, WidgetHeader } from "@iotabox/ui"
import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from "react"
import { CSS, useDraggable, useDroppable } from "@/lib/dnd"
import { runWidgetAction, scheduleWidgetLayout, widgetActionEnabled } from "@/runtime/host"
import { resolveModes } from "../lib/modes"
import styles from "./widget-card.module.css"
import { WidgetHost } from "./widget-host"
import { WidgetMenu } from "./widget-menu"

export type ResizeAxis = "x" | "y" | "both"

export interface CardHandlers {
  onMode: (group: string, option: string) => void
  onResizeStart: (event: PointerEvent<HTMLElement>, axis: ResizeAxis) => void
  onRemove: () => void
  onMove: (delta: number) => void
  onRefresh: () => void
}

export interface CardProps {
  placement: WidgetPlacement
  entry: CatalogWidget | undefined
  editable: boolean
  /** 拖拽重排后抵消布局位移的额外偏移 */
  dragExtra?: { x: number, y: number }
  /** 主动刷新计数, 变化时只重建小组件实例, 卡片与菜单保持挂载 */
  refreshToken: number
  actions: CardHandlers
}

export function WidgetCard({ placement, entry, editable, dragExtra, refreshToken, actions }: Readonly<CardProps>): ReactNode {
  const [instanceId, setInstanceId] = useState<string | null>(null)
  const [actionEnabled, setActionEnabled] = useState<Record<string, boolean>>({})
  const immersive = entry?.chrome === "immersive"
  const menuActions = (entry?.actions ?? []).filter(action => action.icon === undefined)
  const headerActions = (entry?.actions ?? []).flatMap(action => action.icon === undefined
    ? []
    : [
        {
          action,
          icon: action.icon,
        },
      ])
  const modes = useMemo(
    () => resolveModes(entry?.modes, placement.modes),
    [entry?.modes, placement.modes],
  )
  const { listeners: dragListeners, setNodeRef: setDragNodeRef, transform, isDragging } = useDraggable({
    id: placement.id,
    disabled: !editable,
  })
  const { setNodeRef: setDropNodeRef } = useDroppable({
    id: placement.id,
    disabled: !editable,
  })
  const setNodeRef = useCallback((node: HTMLLIElement | null) => {
    setDragNodeRef(node)
    setDropNodeRef(node)
  }, [setDragNodeRef, setDropNodeRef])
  const dragPointerDown = dragListeners?.onPointerDown as ((event: PointerEvent<HTMLDivElement>) => void) | undefined

  useLayoutEffect(() => {
    scheduleWidgetLayout()
  })

  useEffect(() => {
    const list = entry?.actions ?? []
    if (instanceId === null || list.length === 0)
      return
    let cancelled = false
    void Promise.all(list.map(async action => [action.id, await widgetActionEnabled(instanceId, action.id)] as const))
      .then((pairs) => {
        if (!cancelled)
          setActionEnabled(Object.fromEntries(pairs))
      })
    return () => {
      cancelled = true
    }
  }, [instanceId, entry?.actions])

  function runAction(action: WidgetActionDescriptor): void {
    if (instanceId === null)
      return
    void runWidgetAction(instanceId, action.id).catch(() => undefined)
  }

  const offsetTransform = transform === null || transform === undefined
    ? undefined
    : CSS.Translate.toString({
        ...transform,
        x: transform.x + (dragExtra?.x ?? 0),
        y: transform.y + (dragExtra?.y ?? 0),
      })

  return (
    <li
      ref={setNodeRef}
      data-widget-id={placement.id}
      className={cx(
        styles.card,
        editable && styles.editable,
        isDragging && styles.dragging,
      )}
      style={{
        gridColumn: `span ${placement.w}`,
        gridRow: `span ${placement.h}`,
        transform: offsetTransform,
      }}
    >
      <Widget
        variant={immersive
          ? "immersive"
          : "card"}
        className={styles.frame}
        style={{
          "--widget-cols": placement.w,
          "--widget-rows": placement.h,
          ...(isDragging
            ? {
                borderColor: "var(--iotabox-color-primary)",
                boxShadow: "var(--iotabox-shadow-md)",
              }
            : {}),
        } as CSSProperties}
      >
        <WidgetHeader
          icon={entry?.icon === undefined
            ? undefined
            : <Icon name={entry.icon} />}
          title={placement.title ?? entry?.name ?? placement.widgetId}
          onPointerDown={editable
            ? (event) => {
                dragPointerDown?.(event)
              }
            : undefined}
          actions={(
            <WidgetActions>
              {headerActions.map(({ action, icon }) => (
                <IconButton
                  key={action.id}
                  size="sm"
                  label={action.title}
                  disabled={instanceId === null || actionEnabled[action.id] === false}
                  onClick={() => runAction(action)}
                >
                  <Icon name={icon} />
                </IconButton>
              ))}
              <WidgetMenu
                entry={entry}
                editable={editable}
                menuActions={menuActions}
                isDisabled={actionId => instanceId === null || actionEnabled[actionId] === false}
                modes={modes}
                actions={{
                  onMode: actions.onMode,
                  onRefresh: actions.onRefresh,
                  onMove: actions.onMove,
                  onRemove: actions.onRemove,
                  onAction: runAction,
                }}
              />
            </WidgetActions>
          )}
        />
        <WidgetContent>
          {entry === undefined
            ? <Empty title="小组件不可用" description="所属插件未启用或已移除" />
            : (
                <WidgetHost
                  placement={placement}
                  entry={entry}
                  modes={modes}
                  refreshToken={refreshToken}
                  onInstance={setInstanceId}
                />
              )}
        </WidgetContent>
      </Widget>

      {editable
        ? (
            <>
              <span
                className={cx(styles.handle, styles.handleRight)}
                onPointerDown={(event) => {
                  event.currentTarget.setPointerCapture(event.pointerId)
                  actions.onResizeStart(event, "x")
                }}
              />
              <span
                className={cx(styles.handle, styles.handleBottom)}
                onPointerDown={(event) => {
                  event.currentTarget.setPointerCapture(event.pointerId)
                  actions.onResizeStart(event, "y")
                }}
              />
              <span
                className={cx(styles.handle, styles.handleCorner)}
                onPointerDown={(event) => {
                  event.currentTarget.setPointerCapture(event.pointerId)
                  actions.onResizeStart(event, "both")
                }}
              />
            </>
          )
        : null}
    </li>
  )
}
