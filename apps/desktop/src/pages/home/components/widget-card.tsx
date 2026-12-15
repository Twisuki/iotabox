import type { Context, WidgetAction, WidgetEntry, WidgetPlacement } from "@iotabox/types"
import type { CSSProperties, PointerEvent, ReactNode } from "react"
import { Icon } from "@iotabox/icons"
import { cx, Empty, IconButton, Widget, WidgetActions, WidgetContent, WidgetHeader } from "@iotabox/ui"
import { useMemo, useState } from "react"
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
  entry: WidgetEntry | undefined
  editable: boolean
  dragging: boolean
  /** 拖动时相对起点的位移 */
  offset?: { dx: number, dy: number }
  /** 主动刷新计数, 变化时只重建小组件实例, 卡片与菜单保持挂载 */
  refreshToken: number
  actions: CardHandlers
}

export function WidgetCard({ placement, entry, editable, dragging, offset, refreshToken, actions }: Readonly<CardProps>): ReactNode {
  const [ctx, setCtx] = useState<Context | null>(null)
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

  function runAction(action: WidgetAction): void {
    if (ctx === null)
      return
    void Promise.resolve()
      .then(() => action.run(ctx))
      .catch(() => undefined)
      .finally(actions.onRefresh)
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
          title={entry?.name ?? placement.widgetId}
          onPointerDown={editable
            ? actions.onDragStart
            : undefined}
          actions={(
            <WidgetActions>
              {headerActions.map(({ action, icon }) => (
                <IconButton
                  key={action.id}
                  size="sm"
                  label={action.title}
                  disabled={ctx === null || action.enabled?.(ctx) === false}
                  onClick={() => runAction(action)}
                >
                  <Icon name={icon} />
                </IconButton>
              ))}
              <WidgetMenu
                entry={entry}
                ctx={ctx}
                editable={editable}
                menuActions={menuActions}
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
                  onContext={setCtx}
                />
              )}
        </WidgetContent>
      </Widget>

      {editable
        ? (
            <>
              <span
                className={cx(styles.handle, styles.handleRight)}
                onPointerDown={event => actions.onResizeStart(event, "x")}
              />
              <span
                className={cx(styles.handle, styles.handleBottom)}
                onPointerDown={event => actions.onResizeStart(event, "y")}
              />
              <span
                className={cx(styles.handle, styles.handleCorner)}
                onPointerDown={event => actions.onResizeStart(event, "both")}
              />
            </>
          )
        : null}
    </li>
  )
}
