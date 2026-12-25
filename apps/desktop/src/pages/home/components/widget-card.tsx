import type { WidgetPlacement } from "@iotabox/types"
import type { CSSProperties, PointerEvent, ReactNode } from "react"
import type { CatalogWidget } from "../lib/catalog"
import type { WidgetActionDescriptor } from "@/runtime/sandbox/descriptor"
import { Icon } from "@iotabox/icons"
import { cx, Empty, IconButton, Widget, WidgetActions, WidgetContent, WidgetHeader } from "@iotabox/ui"
import { useEffect, useMemo, useState } from "react"
import { runWidgetAction, widgetActionEnabled } from "@/runtime/host"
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
  onDragStart: (event: PointerEvent<HTMLElement>) => void
}

export interface CardProps {
  placement: WidgetPlacement
  entry: CatalogWidget | undefined
  editable: boolean
  dragging: boolean
  /** 拖动时相对起点的位移 */
  offset?: { dx: number, dy: number }
  /** 主动刷新计数, 变化时只重建小组件实例, 卡片与菜单保持挂载 */
  refreshToken: number
  actions: CardHandlers
}

export function WidgetCard({ placement, entry, editable, dragging, offset, refreshToken, actions }: Readonly<CardProps>): ReactNode {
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

  return (
    <li
      data-widget-id={placement.id}
      className={cx(
        styles.card,
        editable && styles.editable,
        dragging && styles.dragging,
      )}
      style={{
        gridColumn: `span ${placement.w}`,
        gridRow: `span ${placement.h}`,
        transform: offset === undefined
          ? undefined
          : `translate(${offset.dx}px, ${offset.dy}px)`,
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
          ...(dragging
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
                event.currentTarget.setPointerCapture(event.pointerId)
                actions.onDragStart(event)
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
