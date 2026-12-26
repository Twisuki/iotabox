import type { PluginInfo } from "@iotabox/types"
import type { ReactNode } from "react"
import type { PageContext } from "@/runtime/page-context"
import { Icon } from "@iotabox/icons"
import { Empty, Flex, IconButton, Input, Scroll } from "@iotabox/ui"
import { useState } from "react"
import { usePluginAdmin, usePluginInstall } from "@/hooks/plugins"
import { useWorkbenchStore } from "@/stores/workbench"
import { PluginRow } from "./components/plugin-row"
import styles from "./plugins.module.css"

function messageOf(error: unknown): string {
  return error instanceof Error
    ? error.message
    : String(error)
}

function matches(plugin: PluginInfo, keyword: string): boolean {
  const query = keyword.toLowerCase()
  return plugin.name.toLowerCase().includes(query)
    || plugin.id.toLowerCase().includes(query)
    || plugin.version.toLowerCase().includes(query)
}

function filterPlugins(plugins: readonly PluginInfo[], keyword: string): PluginInfo[] {
  const trimmed = keyword.trim()
  if (trimmed === "")
    return [...plugins]
  return plugins.filter(plugin => matches(plugin, trimmed))
}

export function PluginManagerPage({ page }: Readonly<{ page: PageContext }>): ReactNode {
  const plugins = useWorkbenchStore(state => state.plugins)
  const { update, remove } = usePluginAdmin()
  const { start: startImport } = usePluginInstall()
  const [keyword, setKeyword] = useState("")

  const visible = filterPlugins(plugins, keyword)

  const toggle = (id: string, enabled: boolean): void => {
    void page.host.setPluginEnabled(id, enabled).catch((caught: unknown) => {
      page.notify({
        level: "error",
        title: "切换插件状态失败",
        body: messageOf(caught),
      })
    })
  }

  const openPath = (): void => {
    void page.host.openPath("plugins").catch((caught: unknown) => {
      page.notify({
        level: "error",
        title: "打开插件目录失败",
        body: messageOf(caught),
      })
    })
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Input value={keyword} onChange={setKeyword} placeholder="搜索插件" />
        <IconButton label="导入插件" variant="solid" color="primary" onClick={startImport}>
          <Icon name="action.plus" />
        </IconButton>
        <IconButton label="打开插件目录" onClick={openPath}>
          <Icon name="plugin.folder" />
        </IconButton>
      </header>

      <Scroll grow className={styles.body}>
        {plugins.length === 0
          ? (
              <Flex align="center" justify="center" className={styles.empty}>
                <Empty title="暂无插件" description="点击右上角导入插件, 或打开插件目录放入外部插件" />
              </Flex>
            )
          : visible.length === 0
            ? (
                <Flex align="center" justify="center" className={styles.empty}>
                  <Empty title="没有匹配的插件" description="换个关键词试试" />
                </Flex>
              )
            : (
                <ul className={styles.list}>
                  {visible.map(plugin => (
                    <PluginRow
                      key={plugin.id}
                      plugin={plugin}
                      onToggle={enabled => toggle(plugin.id, enabled)}
                      onUpdate={() => void update(plugin)}
                      onRemove={() => void remove(plugin)}
                    />
                  ))}
                </ul>
              )}
      </Scroll>
    </div>
  )
}
