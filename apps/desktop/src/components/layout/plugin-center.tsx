import type { PluginInfo } from "@iotabox/types"
import type { ReactNode } from "react"
import { Icon } from "@iotabox/icons"
import { Divider, Flex, IconButton, List, ListItem, Popover, Text } from "@iotabox/ui"
import { useState } from "react"
import { PluginIcon } from "@/components/plugin-icon"
import { usePluginAdmin, usePluginInstall } from "@/hooks/plugins"
import { useWorkbench } from "@/hooks/workbench"
import styles from "./plugin-center.module.css"

function statusOf(plugin: PluginInfo): string | undefined {
  if (plugin.error !== undefined)
    return plugin.error
  if (plugin.sourceError !== undefined)
    return plugin.sourceError
  if (!plugin.enabled)
    return "已禁用"
  if (plugin.updateAvailable === true)
    return "可更新"
  return undefined
}

export function PluginCenter(): ReactNode {
  const { plugins, open: openPlugin } = useWorkbench()
  const { update, remove } = usePluginAdmin()
  const { start: startInstall } = usePluginInstall()
  const [open, setOpen] = useState(false)

  const builtins = plugins.filter(plugin => plugin.source === "builtin")
  const externals = plugins.filter(plugin => plugin.source === "external")

  const renderItem = (plugin: PluginInfo): ReactNode => (
    <ListItem
      key={plugin.id}
      icon={<PluginIcon pluginId={plugin.id} name={plugin.icon} />}
      title={plugin.name}
      description={statusOf(plugin)}
      onClick={plugin.loaded && plugin.enabled
        ? () => {
            openPlugin(plugin.id)
            setOpen(false)
          }
        : undefined}
      actions={plugin.source === "external"
        ? (
            <Flex gap={1}>
              {plugin.updateAvailable === true
                ? (
                    <IconButton label="更新" size="sm" onClick={() => void update(plugin)}>
                      <Icon name="action.download" />
                    </IconButton>
                  )
                : null}
              <IconButton label="移除" size="sm" color="red" onClick={() => void remove(plugin)}>
                <Icon name="action.trash" />
              </IconButton>
            </Flex>
          )
        : undefined}
    />
  )

  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      align="end"
      width={260}
      trigger={(
        <IconButton label="插件">
          <Icon name="shell.plugins" />
        </IconButton>
      )}
    >
      <Flex direction="column" gap={3}>
        <Flex direction="column" gap={1}>
          <Text size="sm" tone="muted" className={styles.groupLabel}>内置</Text>
          <List>{builtins.map(renderItem)}</List>
        </Flex>

        {externals.length === 0
          ? null
          : (
              <Flex direction="column" gap={1}>
                <Text size="sm" tone="muted" className={styles.groupLabel}>外部</Text>
                <List>{externals.map(renderItem)}</List>
              </Flex>
            )}

        <Divider />

        <List>
          <ListItem
            dense
            icon={<Icon name="action.upload" />}
            title="导入插件"
            onClick={() => {
              setOpen(false)
              startInstall()
            }}
          />
        </List>
      </Flex>
    </Popover>
  )
}
