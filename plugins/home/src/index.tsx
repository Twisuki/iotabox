import type { Context, PluginInfo } from "@iotabox/types"
import type { ReactNode } from "react"
import type { HomeConfig, HomeGroup, HomeGroupView } from "./config"
import { Badge, Box, Button, cx, Divider, Empty, Flex, Heading, IconButton, Input, List, ListItem, Popover, Spinner, Text } from "@iotabox/ui"
import { IconChevronDown, IconChevronUp, IconDots, IconPlus } from "@tabler/icons-react"
import { useCallback, useEffect, useRef, useState } from "react"
import { assignPlugin, CONFIG_STORE_KEY, createGroup, deleteGroup, moveGroup, normalizeConfig, renameGroup, resolveView, setDefaultGroup } from "./config"
import { pluginIcon } from "./icons"
import styles from "./index.module.css"

function messageOf(error: unknown): string {
  return error instanceof Error
    ? error.message
    : String(error)
}

async function notifyError(ctx: Context, title: string, error: unknown): Promise<void> {
  await ctx.notify({
    level: "error",
    title,
    body: messageOf(error),
  })
}

function PluginCard({ plugin, groups, currentGroup, onLaunch, onAssign }: Readonly<{
  plugin: PluginInfo
  groups: readonly HomeGroup[]
  currentGroup: string
  onLaunch: () => void
  onAssign: (groupId: string) => void
}>): ReactNode {
  const [menuOpen, setMenuOpen] = useState(false)

  return (
    <div className={styles.card}>
      <button className={styles.cardMain} type="button" onClick={onLaunch}>
        <span className={styles.icon}>{pluginIcon(plugin.icon)}</span>
        <Text truncate>{plugin.name}</Text>
      </button>

      <div className={cx(styles.cardMenu, menuOpen && styles.cardMenuVisible)}>
        <Popover
          open={menuOpen}
          onOpenChange={setMenuOpen}
          align="end"
          width={180}
          trigger={(
            <IconButton label="更多">
              <IconDots />
            </IconButton>
          )}
        >
          <List>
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
    </div>
  )
}

function GroupSection({ view, groups, locked, onLaunch, onAssign, onMove, onRename, onSetDefault, onDelete }: Readonly<{
  view: HomeGroupView
  groups: readonly HomeGroup[]
  locked: boolean
  onLaunch: (pluginId: string) => void
  onAssign: (pluginId: string, groupId: string) => void
  onMove: (groupId: string, delta: number) => void
  onRename: (groupId: string, name: string) => void
  onSetDefault: (groupId: string) => void
  onDelete: (group: HomeGroup) => void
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
    onRename(groupId, draft)
    setRenaming(false)
  }

  const startRename = (): void => {
    setMenuOpen(false)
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
                    <Heading level={2} truncate>{view.name}</Heading>
                    {view.default
                      ? <Badge tone="muted">默认</Badge>
                      : null}
                  </Flex>
                )}

            {renaming
              ? null
              : (
                  <div className={cx(styles.groupActions, menuOpen && styles.groupActionsVisible)}>
                    <IconButton
                      label="上移分组"
                      disabled={locked || index <= 0}
                      onClick={() => onMove(groupId, -1)}
                    >
                      <IconChevronUp />
                    </IconButton>
                    <IconButton
                      label="下移分组"
                      disabled={locked || index === groups.length - 1}
                      onClick={() => onMove(groupId, 1)}
                    >
                      <IconChevronDown />
                    </IconButton>
                    <Popover
                      open={menuOpen}
                      onOpenChange={setMenuOpen}
                      align="end"
                      width={160}
                      trigger={(
                        <IconButton label="分组菜单">
                          <IconDots />
                        </IconButton>
                      )}
                    >
                      <List>
                        <ListItem title="重命名" onClick={startRename} />
                        {view.default
                          ? null
                          : (
                              <ListItem
                                title="设为默认"
                                onClick={() => {
                                  setMenuOpen(false)
                                  onSetDefault(groupId)
                                }}
                              />
                            )}
                        {view.default
                          ? null
                          : (
                              <ListItem
                                title={<Text tone="danger">删除分组</Text>}
                                onClick={() => {
                                  setMenuOpen(false)
                                  if (group !== null)
                                    onDelete(group)
                                }}
                              />
                            )}
                      </List>
                    </Popover>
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
                    onAssign={target => onAssign(plugin.id, target)}
                  />
                ))}
              </div>
            )}
      </Flex>
    </div>
  )
}

export default function Home({ ctx }: Readonly<{ ctx: Context }>): ReactNode {
  const [config, setConfig] = useState<HomeConfig | null>(null)
  const [catalog, setCatalog] = useState<PluginInfo[] | null>(null)
  const [locked, setLocked] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const latestConfigRef = useRef<HomeConfig | null>(null)
  const lockTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pendingScrollRef = useRef<string | null>(null)

  const applySnapshot = useCallback((value: unknown): HomeConfig => {
    const next = normalizeConfig(value)
    latestConfigRef.current = next
    setConfig(next)
    return next
  }, [])

  const reload = useCallback(async (): Promise<void> => {
    try {
      const [stored, plugins] = await Promise.all([
        ctx.store.plugin.get<unknown>(CONFIG_STORE_KEY),
        ctx.registry.plugins(),
      ])
      const next = applySnapshot(stored)

      if (JSON.stringify(next) !== JSON.stringify(stored)) {
        await ctx.store.plugin.set(CONFIG_STORE_KEY, next).catch((caught: unknown) => notifyError(ctx, "初始化主页配置失败", caught))
      }

      setCatalog(plugins)
      setError(null)
    }
    catch (caught) {
      setError(messageOf(caught))
      await notifyError(ctx, "加载主页失败", caught)
    }
  }, [ctx, applySnapshot])

  useEffect(() => {
    let active = true

    const stop = ctx.store.plugin.watch(CONFIG_STORE_KEY, (value) => {
      if (active)
        applySnapshot(value)
    })

    void reload()

    return () => {
      active = false
      stop()
    }
  }, [ctx, reload, applySnapshot])

  useEffect(() => {
    const groupId = pendingScrollRef.current
    if (groupId === null)
      return

    pendingScrollRef.current = null
    document.querySelector(`[data-group-id="${groupId}"]`)?.scrollIntoView({ block: "nearest" })
  }, [config])

  useEffect(() => () => {
    if (lockTimerRef.current !== null)
      clearTimeout(lockTimerRef.current)
  }, [])

  const commit = (update: (current: HomeConfig) => HomeConfig): void => {
    const current = latestConfigRef.current
    if (current === null)
      return

    void ctx.store.plugin.set(CONFIG_STORE_KEY, update(current))
      .catch((caught: unknown) => notifyError(ctx, "保存主页配置失败", caught))
  }

  const launch = (pluginId: string): void => {
    void ctx.instances.start(pluginId).catch((caught: unknown) => notifyError(ctx, "启动失败", caught))
  }

  if (config === null || catalog === null) {
    return (
      <Flex direction="column" gap={4}>
        <Heading level={1}>主页</Heading>
        {error === null
          ? (
              <Flex align="center" justify="center" gap={2}>
                <Spinner />
                <Text tone="muted">加载中</Text>
              </Flex>
            )
          : (
              <Flex direction="column" gap={3}>
                <Empty title="加载主页失败" description={error} />
                <Flex justify="center">
                  <Button onClick={() => void reload()}>重试</Button>
                </Flex>
              </Flex>
            )}
      </Flex>
    )
  }

  const visible = catalog.filter(plugin => plugin.id !== ctx.self.pluginId)
  const views = resolveView(config, visible)
  const groups = config.groups

  const move = (groupId: string, delta: number): void => {
    setLocked(true)
    if (lockTimerRef.current !== null)
      clearTimeout(lockTimerRef.current)
    lockTimerRef.current = setTimeout(setLocked, 400, false)

    commit(current => moveGroup(current, groupId, delta))
  }

  const assign = (pluginId: string, groupId: string): void => {
    commit(current => assignPlugin(current, pluginId, groupId))
  }

  const createNewGroup = (): void => {
    const current = latestConfigRef.current
    if (current === null)
      return

    const next = createGroup(current)
    pendingScrollRef.current = next.groups.at(-1)?.id ?? null
    commit(() => next)
  }

  const removeGroup = async (group: HomeGroup): Promise<void> => {
    const confirmed = await ctx.alert({
      level: "warn",
      title: `删除分组 ${group.name}`,
      body: "组内插件会回到默认分组",
      danger: true,
    })
    if (confirmed)
      commit(current => deleteGroup(current, group.id))
  }

  return (
    <Flex direction="column" gap={4}>
      <Flex align="center" justify="between" gap={3}>
        <Heading level={1}>主页</Heading>
        <IconButton label="新建分组" onClick={createNewGroup}>
          <IconPlus />
        </IconButton>
      </Flex>

      {visible.length === 0
        ? <Empty title="没有可用插件" description="在设置里启用插件后回到主页" />
        : (
            <Flex direction="column" gap={5}>
              {views.map(view => (
                <GroupSection
                  key={view.id}
                  view={view}
                  groups={groups}
                  locked={locked}
                  onLaunch={launch}
                  onAssign={assign}
                  onMove={move}
                  onRename={(groupId, name) => commit(current => renameGroup(current, groupId, name))}
                  onSetDefault={groupId => commit(current => setDefaultGroup(current, groupId))}
                  onDelete={group => void removeGroup(group)}
                />
              ))}
            </Flex>
          )}
    </Flex>
  )
}
