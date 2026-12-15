import type { Context, WidgetAction, WidgetEntry, WidgetPlacement, WidgetSize } from "@iotabox/types"
import type { ReactNode } from "react"
import { Icon } from "@iotabox/icons"
import { cx, IconButton, Popover } from "@iotabox/ui"
import { useState } from "react"
import styles from "./widget-menu.module.css"

function MenuItem({ title, disabled, onClick }: Readonly<{ title: string, disabled?: boolean, onClick: () => void }>): ReactNode {
  return (
    <button type="button" className={styles.menuItem} disabled={disabled === true} onClick={onClick}>
      {title}
    </button>
  )
}

export interface MenuHandlers {
  onResize: (size: WidgetSize) => void
  onMode: (group: string, option: string) => void
  onRefresh: () => void
  onMove: (delta: number) => void
  onRemove: () => void
  onAction: (action: WidgetAction) => void
}

export interface WidgetMenuProps {
  placement: WidgetPlacement
  entry: WidgetEntry | undefined
  ctx: Context | null
  editable: boolean
  /** 没有图标的插件动作, 有图标的已常驻在 header */
  menuActions: readonly WidgetAction[]
  /** 每组已解析的选中项 */
  modes: Record<string, string>
  actions: MenuHandlers
}

/** 卡片菜单: 顶部单选 (尺寸 / 模式), 底部列表操作 (插件动作在前, 宿主操作在后) */
export function WidgetMenu({ placement, entry, ctx, editable, menuActions, modes, actions }: Readonly<WidgetMenuProps>): ReactNode {
  const [open, setOpen] = useState(false)
  const modeGroups = entry?.modes ?? []

  function pick(run: () => void): void {
    run()
  }

  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      trigger={(
        <IconButton size="sm" label="小组件菜单">
          <Icon name="action.dots" />
        </IconButton>
      )}
    >
      <div className={styles.menu}>
        {open === false
          ? null
          : entry === undefined || (!editable && modeGroups.length === 0)
            ? null
            : (
                <div className={styles.choices}>
                  {editable
                    ? (
                        <div className={styles.chips}>
                          {entry.sizes.map(size => (
                            <button
                              key={size}
                              type="button"
                              className={cx(styles.chip, size === placement.size && styles.chipActive)}
                              onClick={() => pick(() => actions.onResize(size))}
                            >
                              {size}
                            </button>
                          ))}
                        </div>
                      )
                    : null}
                  {modeGroups.map(group => (
                    <div key={group.id} className={styles.group}>
                      <span className={styles.groupTitle}>{group.title}</span>
                      <div className={styles.chips}>
                        {group.options.map(option => (
                          <button
                            key={option.id}
                            type="button"
                            className={cx(styles.chip, option.id === modes[group.id] && styles.chipActive)}
                            onClick={() => pick(() => actions.onMode(group.id, option.id))}
                          >
                            {option.title}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}

        {open === false
          ? null
          : (
              <>
                {menuActions.length === 0
                  ? null
                  : (
                      <div className={styles.section}>
                        {menuActions.map(action => (
                          <MenuItem
                            key={action.id}
                            title={action.title}
                            disabled={ctx === null || action.enabled?.(ctx) === false}
                            onClick={() => pick(() => actions.onAction(action))}
                          />
                        ))}
                      </div>
                    )}

                <div className={styles.section}>
                  <MenuItem title="刷新" onClick={() => pick(actions.onRefresh)} />
                  {editable
                    ? (
                        <>
                          <MenuItem title="前移" onClick={() => pick(() => actions.onMove(-1))} />
                          <MenuItem title="后移" onClick={() => pick(() => actions.onMove(1))} />
                          <MenuItem title="移除" onClick={() => pick(actions.onRemove)} />
                        </>
                      )
                    : null}
                </div>
              </>
            )}
      </div>
    </Popover>
  )
}
