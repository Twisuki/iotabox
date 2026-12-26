import type { PluginInfo } from "@iotabox/types"
import type { ReactNode } from "react"
import type { NewTabGroup } from "../lib"
import { Icon } from "@iotabox/icons"
import { cx, IconButton, List, ListItem, Popover, Text } from "@iotabox/ui"
import { useState } from "react"
import { PluginIcon } from "@/components/plugin-icon"
import styles from "./plugin-card.module.css"

export function PluginCard({ plugin, groups, currentGroup, onLaunch, onAssign, onRemove }: Readonly<{
  plugin: PluginInfo
  groups: readonly NewTabGroup[]
  currentGroup: string
  onLaunch: () => void
  onAssign?: (groupId: string) => void
  onRemove?: () => void
}>): ReactNode {
  const [menuOpen, setMenuOpen] = useState(false)

  return (
    <div className={styles.card}>
      <button className={styles.cardMain} type="button" onClick={onLaunch}>
        <span className={styles.icon}><PluginIcon pluginId={plugin.id} name={plugin.icon} /></span>
        <Text truncate>{plugin.name}</Text>
      </button>

      {onRemove !== undefined
        ? (
            <div className={styles.cardMenu}>
              <IconButton label="移出最近使用" size="sm" onClick={onRemove}>
                <Icon name="action.close" />
              </IconButton>
            </div>
          )
        : onAssign === undefined
          ? null
          : (
              <div className={cx(styles.cardMenu, menuOpen && styles.cardMenuVisible)}>
                <Popover
                  open={menuOpen}
                  onOpenChange={setMenuOpen}
                  align="end"
                  width={180}
                  trigger={(
                    <IconButton label="更多">
                      <Icon name="action.dots" />
                    </IconButton>
                  )}
                >
                  <List gap={1}>
                    {groups.map(group => (
                      <ListItem
                        key={group.id}
                        title={group.name}
                        selected={currentGroup === group.id}
                        onClick={() => {
                          setMenuOpen(false)
                          onAssign(group.id)
                        }}
                      />
                    ))}
                  </List>
                </Popover>
              </div>
            )}
    </div>
  )
}
