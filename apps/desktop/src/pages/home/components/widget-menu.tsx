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
  onMode: (mode: string) => void
  onRefresh: () => void
  onMove: (delta: number) => void
  onRemove: () => void
  onAction: (action: WidgetAction) => void
}

export interface WidgetMenuProps {
  placement: WidgetPlacement
  entry: WidgetEntry | undefined
  ctx: Context | null
  /** 当前生效的模式 id, 没有声明 modes 时为 null */
  mode: string | null
  actions: MenuHandlers
}

/** 卡片菜单: 顶部单选 (尺寸 / 模式), 底部列表操作 (插件动作在前, 宿主操作在后) */
export function WidgetMenu({ placement, entry, ctx, mode, actions }: Readonly<WidgetMenuProps>): ReactNode {
  const [open, setOpen] = useState(false)
  const widgetActions = entry?.actions ?? []
  const modes = entry?.modes ?? []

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
          : entry === undefined
            ? null
            : (
                <div className={styles.choices}>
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
                  {modes.length === 0
                    ? null
                    : (
                        <div className={styles.chips}>
                          {modes.map(item => (
                            <button
                              key={item.id}
                              type="button"
                              className={cx(styles.chip, item.id === mode && styles.chipActive)}
                              onClick={() => pick(() => actions.onMode(item.id))}
                            >
                              {item.title}
                            </button>
                          ))}
                        </div>
                      )}
                </div>
              )}

        {open === false
          ? null
          : (
              <>
                {widgetActions.length === 0
                  ? null
                  : (
                      <div className={styles.section}>
                        {widgetActions.map(action => (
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
                  <MenuItem title="前移" onClick={() => pick(() => actions.onMove(-1))} />
                  <MenuItem title="后移" onClick={() => pick(() => actions.onMove(1))} />
                  <MenuItem title="移除" onClick={() => pick(actions.onRemove)} />
                </div>
              </>
            )}
      </div>
    </Popover>
  )
}
