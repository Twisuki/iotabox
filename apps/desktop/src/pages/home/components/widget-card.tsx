import type { Context, WidgetAction, WidgetEntry, WidgetPlacement, WidgetSize } from "@iotabox/types"
import type { PointerEvent, ReactNode } from "react"
import { Icon } from "@iotabox/icons"
import { cx, Empty } from "@iotabox/ui"
import { useMemo, useState } from "react"
import { resolveModes } from "../lib/modes"
import styles from "./widget-card.module.css"
import { WidgetHost } from "./widget-host"
import { WidgetMenu } from "./widget-menu"

export interface CardHandlers {
  onResize: (size: WidgetSize) => void
  onMode: (group: string, option: string) => void
  onRemove: () => void
  onMove: (delta: number) => void
  onRefresh: () => void
  onDragStart: (event: PointerEvent<HTMLButtonElement>) => void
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
  const [width, height] = placement.size.split("x").map(Number)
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
      className={cx(styles.card, dragging && styles.dragging)}
      style={{
        gridColumn: `span ${width ?? 2}`,
        gridRow: `span ${height ?? 2}`,
        transform: offset === undefined
          ? undefined
          : `translate(${offset.dx}px, ${offset.dy}px)`,
      }}
    >
      <div className={styles.body}>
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
      </div>

      {editable
        ? (
            <div className={styles.tools}>
              <button
                type="button"
                className={styles.grip}
                aria-label="拖动排序"
                onPointerDown={actions.onDragStart}
              >
                <Icon name="action.grip" />
              </button>
              <WidgetMenu
                placement={placement}
                entry={entry}
                ctx={ctx}
                modes={modes}
                actions={{
                  onResize: actions.onResize,
                  onMode: actions.onMode,
                  onRefresh: actions.onRefresh,
                  onMove: actions.onMove,
                  onRemove: actions.onRemove,
                  onAction: runAction,
                }}
              />
            </div>
          )
        : null}
    </li>
  )
}
