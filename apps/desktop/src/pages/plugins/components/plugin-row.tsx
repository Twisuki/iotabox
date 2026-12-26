import type { PluginInfo } from "@iotabox/types"
import type { ReactNode } from "react"
import { Icon } from "@iotabox/icons"
import { Badge, IconButton, List, ListItem, Popover, Text, Tooltip } from "@iotabox/ui"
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
  const external = plugin.source === "external"
  const status = error !== undefined
    ? { label: "错误", color: "red" as const }
    : !plugin.loaded
        ? { label: "未加载", color: "neutral" as const }
        : plugin.enabled
          ? { label: "已启用", color: "green" as const }
          : { label: "已禁用", color: "neutral" as const }

  return (
    <li className={styles.row}>
      <span className={styles.icon}>
        <PluginIcon pluginId={plugin.id} name={plugin.icon} />
      </span>

      <div className={styles.nameWrap}>
        <Text strong truncate title={plugin.name}>{plugin.name}</Text>
      </div>

      <Tooltip content={error ?? plugin.id} className={styles.description}>
        <Text
          size="sm"
          tone={error === undefined
            ? "muted"
            : "default"}
          color={error === undefined
            ? undefined
            : "red"}
          truncate
          className={styles.descriptionText}
        >
          {error ?? plugin.id}
        </Text>
      </Tooltip>

      <Text size="sm" tone="muted" className={styles.version}>{plugin.version}</Text>

      <Badge color="neutral" className={styles.source}>
        {external
          ? "外部"
          : "内置"}
      </Badge>

      <Badge color={status.color} className={styles.status}>{status.label}</Badge>

      <span className={styles.update}>
        {plugin.updateAvailable === true
          ? <Badge color="primary" className={styles.updateBadge}>可更新</Badge>
          : null}
      </span>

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
