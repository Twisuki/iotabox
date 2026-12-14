import type { WidgetEntry, WidgetPlacement, WidgetSize } from "@iotabox/types"
import type { PointerEvent, ReactNode } from "react"
import { Icon } from "@iotabox/icons"
import { cx, Empty, IconButton, Popover } from "@iotabox/ui"
import { useState } from "react"
import styles from "./widget-card.module.css"
import { WidgetHost } from "./widget-host"

export interface CardHandlers {
  onResize: (size: WidgetSize) => void
  onRemove: () => void
  onMove: (delta: number) => void
  onRefresh: () => void
  onDragStart: (event: PointerEvent<HTMLButtonElement>) => void
  onDragMove: (event: PointerEvent<HTMLButtonElement>) => void
  onDragEnd: () => void
}

export interface CardProps {
  placement: WidgetPlacement
  entry: WidgetEntry | undefined
  editable: boolean
  dragging: boolean
  actions: CardHandlers
}

function MenuItem({ title, disabled, onClick }: Readonly<{ title: string, disabled?: boolean, onClick: () => void }>): ReactNode {
  return (
    <button type="button" className={styles.menuItem} disabled={disabled === true} onClick={onClick}>
      {title}
    </button>
  )
}

export function WidgetCard({ placement, entry, editable, dragging, actions }: Readonly<CardProps>): ReactNode {
  const [menuOpen, setMenuOpen] = useState(false)
  const [width, height] = placement.size.split("x").map(Number)

  return (
    <li
      data-widget-id={placement.id}
      className={cx(styles.card, dragging && styles.dragging)}
      style={{
        gridColumn: `span ${width ?? 2}`,
        gridRow: `span ${height ?? 2}`,
      }}
    >
      <div className={styles.body}>
        {entry === undefined
          ? <Empty title="小组件不可用" description="所属插件未启用或已移除" />
          : <WidgetHost placement={placement} entry={entry} />}
      </div>

      {editable
        ? (
            <div className={styles.tools}>
              <button
                type="button"
                className={styles.grip}
                aria-label="拖动排序"
                onPointerDown={actions.onDragStart}
                onPointerMove={actions.onDragMove}
                onPointerUp={actions.onDragEnd}
                onPointerCancel={actions.onDragEnd}
              >
                <Icon name="action.grip" />
              </button>

              <Popover
                open={menuOpen}
                onOpenChange={setMenuOpen}
                trigger={(
                  <IconButton size="sm" label="小组件菜单">
                    <Icon name="action.dots" />
                  </IconButton>
                )}
              >
                <div className={styles.menu}>
                  {entry === undefined
                    ? null
                    : (
                        <div className={styles.sizes}>
                          {entry.sizes.map(size => (
                            <button
                              key={size}
                              type="button"
                              className={cx(styles.size, size === placement.size && styles.sizeActive)}
                              onClick={() => {
                                setMenuOpen(false)
                                actions.onResize(size)
                              }}
                            >
                              {size}
                            </button>
                          ))}
                        </div>
                      )}
                  <MenuItem
                    title="刷新"
                    onClick={() => {
                      setMenuOpen(false)
                      actions.onRefresh()
                    }}
                  />
                  <MenuItem
                    title="前移"
                    onClick={() => {
                      setMenuOpen(false)
                      actions.onMove(-1)
                    }}
                  />
                  <MenuItem
                    title="后移"
                    onClick={() => {
                      setMenuOpen(false)
                      actions.onMove(1)
                    }}
                  />
                  <MenuItem
                    title="移除"
                    onClick={() => {
                      setMenuOpen(false)
                      actions.onRemove()
                    }}
                  />
                </div>
              </Popover>
            </div>
          )
        : null}
    </li>
  )
}
