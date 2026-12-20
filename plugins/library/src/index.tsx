import type { Context, PluginDefinition } from "@iotabox/types"
import type { ReactNode } from "react"
import { Icon } from "@iotabox/icons"
import { Button, Empty, Flex, Heading, IconButton, Scroll, Spinner, Text } from "@iotabox/ui"
import { GroupSection } from "./components/group-section"
import { resolveView } from "./config"
import { useLibraryConfig } from "./hooks/use-library-config"
import styles from "./library.module.css"

function Library({ ctx }: Readonly<{ ctx: Context }>): ReactNode {
  const home = useLibraryConfig(ctx)

  if (home.config === null || home.catalog === null) {
    return (
      <Scroll grow className={styles.page}>
        <Flex direction="column" gap={4}>
          <Heading level={1}>插件库</Heading>
          {home.error === null
            ? (
                <Flex align="center" justify="center" gap={2}>
                  <Spinner />
                  <Text tone="muted">加载中</Text>
                </Flex>
              )
            : (
                <Flex direction="column" gap={3}>
                  <Empty title="加载插件库失败" description={home.error} selectable />
                  <Flex justify="center">
                    <Button onClick={() => void home.reload()}>重试</Button>
                  </Flex>
                </Flex>
              )}
        </Flex>
      </Scroll>
    )
  }

  const visible = home.catalog.filter(plugin => plugin.id !== ctx.self.pluginId)
  const views = resolveView(home.config, visible)
  const groups = home.config.groups

  return (
    <Scroll grow className={styles.page}>
      <Flex direction="column" gap={4}>
        <Flex align="center" justify="between" gap={3}>
          <Heading level={1}>插件库</Heading>
          <IconButton label="新建分组" onClick={home.createGroup}>
            <Icon name="action.plus" />
          </IconButton>
        </Flex>

        {visible.length === 0
          ? <Empty title="没有可用插件" description="在设置里启用插件后回到这里" />
          : (
              <Flex direction="column" gap={5}>
                {views.map(view => (
                  <GroupSection
                    key={view.id}
                    view={view}
                    groups={groups}
                    locked={home.locked}
                    onLaunch={home.launch}
                    onAssign={home.assign}
                    onMove={home.moveGroup}
                    onRename={home.renameGroup}
                    onSetDefault={home.setDefaultGroup}
                    onDelete={group => void home.removeGroup(group)}
                  />
                ))}
              </Flex>
            )}
      </Flex>
    </Scroll>
  )
}

export default { ui: Library } satisfies PluginDefinition
