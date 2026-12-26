import type { PluginInfo } from "@iotabox/types"
import type { ReactNode } from "react"
import type { PageContext } from "@/runtime/page-context"
import type { InstanceView } from "@/stores/workbench"
import { Empty, Flex, Input, Scroll, Text } from "@iotabox/ui"
import { useState } from "react"
import { useWorkbenchStore } from "@/stores/workbench"
import { InstanceRow } from "./components/instance-row"
import { useInstances } from "./hooks/use-instances"
import styles from "./instances.module.css"
import { KIND_LABEL, kindOf, STATE_META } from "./lib"

function matches(instance: InstanceView, name: string, keyword: string): boolean {
  const query = keyword.toLowerCase()
  return name.toLowerCase().includes(query)
    || instance.instanceId.toLowerCase().includes(query)
    || instance.pluginId.toLowerCase().includes(query)
    || KIND_LABEL[kindOf(instance)].includes(query)
    || STATE_META[instance.state].label.includes(query)
}

function filterInstances(instances: readonly InstanceView[], plugins: readonly PluginInfo[], keyword: string): InstanceView[] {
  const trimmed = keyword.trim()
  if (trimmed === "")
    return [...instances]

  const names = new Map(plugins.map(plugin => [plugin.id, plugin.name]))
  return instances.filter(instance => matches(instance, names.get(instance.pluginId) ?? instance.pluginId, trimmed))
}

export function InstanceManagerPage({ page }: Readonly<{ page: PageContext }>): ReactNode {
  const instances = useWorkbenchStore(state => state.instances)
  const plugins = useWorkbenchStore(state => state.plugins)
  const { locate, restart, stop } = useInstances(page)
  const [keyword, setKeyword] = useState("")

  const visible = filterInstances(instances, plugins, keyword)
  const pluginOf = (id: string): PluginInfo | undefined => plugins.find(plugin => plugin.id === id)

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Input value={keyword} onChange={setKeyword} placeholder="搜索实例" />
        <Text size="sm" tone="muted" className={styles.count}>
          {instances.length}
          {" "}
          个实例
        </Text>
      </header>

      <Scroll grow className={styles.body}>
        {instances.length === 0
          ? (
              <Flex align="center" justify="center" className={styles.empty}>
                <Empty title="没有运行中的实例" description="启动插件或添加主页小组件后, 实例会出现在这里" />
              </Flex>
            )
          : visible.length === 0
            ? (
                <Flex align="center" justify="center" className={styles.empty}>
                  <Empty title="没有匹配的实例" description="换个关键词试试" />
                </Flex>
              )
            : (
                <ul className={styles.list}>
                  {visible.map((instance) => {
                    const plugin = pluginOf(instance.pluginId)
                    const name = plugin?.name ?? instance.pluginId
                    return (
                      <InstanceRow
                        key={instance.instanceId}
                        instance={instance}
                        plugin={plugin}
                        onLocate={() => locate(instance)}
                        onRestart={() => void restart(instance, name)}
                        onStop={() => void stop(instance, name)}
                      />
                    )
                  })}
                </ul>
              )}
      </Scroll>
    </div>
  )
}
