import type { ReactNode } from "react"
import type { NewTabGroup, NewTabGroupView } from "../lib"
import { Icon } from "@iotabox/icons"
import { Badge, Box, cx, Divider, Flex, Heading, IconButton, Input, List, ListItem, Popover, Text } from "@iotabox/ui"
import { useState } from "react"
import styles from "./group-section.module.css"
import { PluginCard } from "./plugin-card"

export function GroupSection({ view, groups, editable = true, reordering, onLaunch, onAssign, onRemove, onMove, onRename, onSetDefault, onDelete }: Readonly<{
  view: NewTabGroupView
  groups: readonly NewTabGroup[]
  editable?: boolean
  reordering?: boolean
  onLaunch: (pluginId: string) => void
  onAssign?: (pluginId: string, groupId: string) => void
  onRemove?: (pluginId: string) => void
  onMove?: (groupId: string, delta: number) => void
  onRename?: (groupId: string, name: string) => void
  onSetDefault?: (groupId: string) => void
  onDelete?: (group: NewTabGroup) => void
}>): ReactNode {
  const [menuOpen, setMenuOpen] = useState(false)
  const [renaming, setRenaming] = useState(false)
  const [draft, setDraft] = useState(view.name)

  const groupId = view.id
  const group = groups.find(item => item.id === groupId) ?? null
  const index = group === null
    ? -1
    : groups.indexOf(group)

  const commitRename = (): void => {
    onRename?.(groupId, draft)
    setRenaming(false)
  }

  const startRename = (): void => {
    setDraft(view.name)
    setRenaming(true)
  }

  return (
    <div className={styles.group}>
      <Flex direction="column" gap={2}>
        <div className={styles.groupHeader} data-group-id={groupId}>
          <Flex align="center" justify="between" gap={2}>
            {renaming
              ? (
                  <Box grow>
                    <Input
                      value={draft}
                      autoFocus
                      onChange={setDraft}
                      onBlur={commitRename}
                      onKeyDown={(key) => {
                        if (key === "Enter")
                          commitRename()
                        if (key === "Escape")
                          setRenaming(false)
                      }}
                    />
                  </Box>
                )
              : (
                  <Flex align="center" gap={2}>
                    <Heading level={2} truncate>
                      {editable
                        ? (
                            <button className={styles.nameButton} type="button" title="点击重命名" onClick={startRename}>
                              {view.name}
                            </button>
                          )
                        : view.name}
                    </Heading>
                    {view.default
                      ? <Badge color="neutral">默认</Badge>
                      : null}
                  </Flex>
                )}

            {renaming || !editable
              ? null
              : (
                  <div className={cx(styles.groupActions, menuOpen && styles.groupActionsVisible)}>
                    <IconButton
                      label="上移分组"
                      disabled={reordering === true || index <= 0}
                      onClick={() => onMove?.(groupId, -1)}
                    >
                      <Icon name="nav.chevron-up" />
                    </IconButton>
                    <IconButton
                      label="下移分组"
                      disabled={reordering === true || index === groups.length - 1}
                      onClick={() => onMove?.(groupId, 1)}
                    >
                      <Icon name="nav.chevron-down" />
                    </IconButton>
                    {view.default
                      ? null
                      : (
                          <Popover
                            open={menuOpen}
                            onOpenChange={setMenuOpen}
                            align="end"
                            width={160}
                            trigger={(
                              <IconButton label="分组菜单">
                                <Icon name="action.dots" />
                              </IconButton>
                            )}
                          >
                            <List>
                              <ListItem
                                title="设为默认"
                                onClick={() => {
                                  setMenuOpen(false)
                                  onSetDefault?.(groupId)
                                }}
                              />
                              <ListItem
                                title={<Text color="red">删除分组</Text>}
                                onClick={() => {
                                  setMenuOpen(false)
                                  if (group !== null)
                                    onDelete?.(group)
                                }}
                              />
                            </List>
                          </Popover>
                        )}
                  </div>
                )}
          </Flex>
        </div>

        <Divider />

        {view.plugins.length === 0
          ? <Text size="sm" tone="muted">暂无插件</Text>
          : (
              <div className={styles.grid}>
                {view.plugins.map(plugin => (
                  <PluginCard
                    key={plugin.id}
                    plugin={plugin}
                    groups={groups}
                    currentGroup={groupId}
                    onLaunch={() => onLaunch(plugin.id)}
                    onAssign={editable && onAssign !== undefined
                      ? target => onAssign(plugin.id, target)
                      : undefined}
                    onRemove={onRemove === undefined
                      ? undefined
                      : () => onRemove(plugin.id)}
                  />
                ))}
              </div>
            )}
      </Flex>
    </div>
  )
}
