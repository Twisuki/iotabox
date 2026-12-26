import type { PluginInfo } from "@iotabox/types"
import type { ReactNode } from "react"
import type { PageContext } from "@/runtime/page-context"
import { Icon } from "@iotabox/icons"
import { Box, Button, Empty, Flex, Heading, IconButton, Input, Scroll, Spinner, Text } from "@iotabox/ui"
import { useState } from "react"
import { useWorkbenchStore } from "@/stores/workbench"
import { GroupSection } from "./components/group-section"
import { useNewTab } from "./hooks/use-new-tab"
import { RECENT_GROUP_ID, resolveView } from "./lib"
import styles from "./new-tab.module.css"

function matches(plugin: PluginInfo, keyword: string): boolean {
  const query = keyword.toLowerCase()
  return plugin.name.toLowerCase().includes(query) || plugin.id.toLowerCase().includes(query)
}

function filterPlugins(plugins: readonly PluginInfo[], keyword: string): PluginInfo[] {
  const trimmed = keyword.trim()
  if (trimmed === "")
    return [...plugins]
  return plugins.filter(plugin => matches(plugin, trimmed))
}

export function NewTabPage({ page }: Readonly<{ page: PageContext }>): ReactNode {
  const state = useNewTab(page)
  const plugins = useWorkbenchStore(value => value.plugins)
  const [keyword, setKeyword] = useState("")

  if (state.config === null) {
    return (
      <div className={styles.page}>
        <Scroll grow className={styles.body}>
          <Flex direction="column" gap={4}>
            <Heading level={1}>新标签页</Heading>
            {state.error === null
              ? (
                  <Flex align="center" justify="center" gap={2}>
                    <Spinner />
                    <Text tone="muted">加载中</Text>
                  </Flex>
                )
              : (
                  <Flex direction="column" gap={3}>
                    <Empty title="加载新标签页失败" description={state.error} selectable />
                    <Flex justify="center">
                      <Button onClick={() => void state.reload()}>重试</Button>
                    </Flex>
                  </Flex>
                )}
          </Flex>
        </Scroll>
      </div>
    )
  }

  const searching = keyword.trim() !== ""
  const catalog = filterPlugins(plugins, keyword)
  const views = resolveView(state.config, catalog).filter(view => !searching || view.plugins.length > 0)
  const recent = searching || state.config.recent.length === 0
    ? []
    : state.config.recent
        .map(id => plugins.find(plugin => plugin.id === id && plugin.enabled && plugin.ui === true))
        .filter((plugin): plugin is PluginInfo => plugin !== undefined)
  const available = plugins.some(plugin => plugin.enabled && plugin.ui === true)

  return (
    <div className={styles.page}>
      <Scroll grow className={styles.body}>
        <Flex direction="column" gap={5}>
          <Box>
            <Input value={keyword} onChange={setKeyword} placeholder="搜索插件" />
          </Box>

          {!available
            ? <Empty title="没有可用插件" description="在设置里启用带界面的插件后回到这里" />
            : searching && views.length === 0
              ? <Empty title="没有匹配的插件" description="换个关键词试试" />
              : (
                  <Flex direction="column" gap={5}>
                    {recent.length === 0
                      ? null
                      : (
                          <GroupSection
                            view={{
                              id: RECENT_GROUP_ID,
                              name: "最近使用",
                              plugins: recent,
                              default: false,
                            }}
                            groups={state.config.groups}
                            editable={false}
                            onLaunch={state.launch}
                            onRemove={state.removeRecent}
                          />
                        )}
                    {views.map(view => (
                      <GroupSection
                        key={view.id}
                        view={view}
                        groups={state.config?.groups ?? []}
                        reordering={state.locked}
                        onLaunch={state.launch}
                        onAssign={state.assign}
                        onMove={state.moveGroup}
                        onRename={state.renameGroup}
                        onSetDefault={state.setDefaultGroup}
                        onDelete={group => void state.removeGroup(group)}
                      />
                    ))}
                  </Flex>
                )}
        </Flex>
      </Scroll>

      <IconButton label="新建分组" variant="solid" color="primary" className={styles.addGroup} onClick={state.createGroup}>
        <Icon name="action.plus" />
      </IconButton>
    </div>
  )
}
