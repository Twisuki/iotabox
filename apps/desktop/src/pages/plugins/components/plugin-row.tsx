import type { PluginInfo } from "@iotabox/types"
import type { ReactNode } from "react"
import { Icon } from "@iotabox/icons"
import { Badge, IconButton, List, ListItem, Popover, Text } from "@iotabox/ui"
import { useState } from "react"
import { PluginIcon } from "@/components/plugin-icon"
import styles from "./plugin-row.module.css"

export function PluginRow({ plugin, onToggle, onUpdate, onRemove }: Readonly<{
  plugin: PluginInfo
  onToggle: (enabled: boolean) => void
  onUpdate: () => void
  onRemove: () => void
}>): ReactNode {
  const [menuOpen, setMenuOpen] = useState(false)
  const error = plugin.error ?? plugin.sourceError
  const meta = error ?? `${plugin.id} · ${plugin.version}`
  const external = plugin.source === "external"

  return (
    <li className={styles.row}>
      <span className={styles.icon}>
        <PluginIcon pluginId={plugin.id} name={plugin.icon} />
      </span>

      <Text strong truncate className={styles.name}>{plugin.name}</Text>

      <div className={styles.tags}>
        {external
          ? null
          : <Badge color="neutral">内置</Badge>}
        {error === undefined
          ? null
          : <Badge color="red">错误</Badge>}
        {plugin.loaded && !plugin.enabled
          ? <Badge color="neutral">已禁用</Badge>
          : null}
        {plugin.updateAvailable === true
          ? <Badge color="primary">可更新</Badge>
          : null}
      </div>

      <Text
        size="sm"
        tone={error === undefined
          ? "muted"
          : "default"}
        color={error === undefined
          ? undefined
          : "red"}
        truncate
        title={meta}
        className={styles.meta}
      >
        {meta}
      </Text>

      <Popover
        open={menuOpen}
        onOpenChange={setMenuOpen}
        align="end"
        width={160}
        trigger={(
          <IconButton label="插件操作" size="sm">
            <Icon name="action.dots" />
          </IconButton>
        )}
      >
        <List gap={1}>
          {plugin.loaded
            ? (
                <ListItem
                  dense
                  title={plugin.enabled
                    ? "禁用"
                    : "启用"}
                  onClick={() => {
                    setMenuOpen(false)
                    onToggle(!plugin.enabled)
                  }}
                />
              )
            : null}
          {plugin.updateAvailable === true
            ? (
                <ListItem
                  dense
                  title="更新"
                  onClick={() => {
                    setMenuOpen(false)
                    onUpdate()
                  }}
                />
              )
            : null}
          {external
            ? (
                <ListItem
                  dense
                  title={<Text color="red">卸载</Text>}
                  onClick={() => {
                    setMenuOpen(false)
                    onRemove()
                  }}
                />
              )
            : null}
        </List>
      </Popover>
    </li>
  )
}
