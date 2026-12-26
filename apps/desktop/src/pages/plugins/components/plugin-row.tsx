import type { PluginInfo } from "@iotabox/types"
import type { ReactNode } from "react"
import { Icon } from "@iotabox/icons"
import { Badge, Checkbox, IconButton, Text } from "@iotabox/ui"
import { PluginIcon } from "@/components/plugin-icon"
import styles from "./plugin-row.module.css"

export function PluginRow({ plugin, onToggle, onUpdate, onRemove }: Readonly<{
  plugin: PluginInfo
  onToggle: (enabled: boolean) => void
  onUpdate: () => void
  onRemove: () => void
}>): ReactNode {
  const error = plugin.error ?? plugin.sourceError
  const meta = error ?? `${plugin.id} · ${plugin.version}`

  return (
    <li className={styles.row}>
      <span className={styles.icon}>
        <PluginIcon pluginId={plugin.id} name={plugin.icon} />
      </span>

      <div className={styles.main}>
        <div className={styles.titleRow}>
          <Text strong truncate className={styles.name}>{plugin.name}</Text>
          <Badge color="neutral">
            {plugin.source === "builtin"
              ? "内置"
              : "外部"}
          </Badge>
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
      </div>

      <div className={styles.actions}>
        {plugin.updateAvailable === true
          ? (
              <IconButton label="更新" size="sm" onClick={onUpdate}>
                <Icon name="action.download" />
              </IconButton>
            )
          : null}
        {plugin.source === "external"
          ? (
              <IconButton label="卸载" size="sm" color="red" onClick={onRemove}>
                <Icon name="action.trash" />
              </IconButton>
            )
          : null}
        <Checkbox
          checked={plugin.enabled}
          disabled={!plugin.loaded}
          onChange={onToggle}
        />
      </div>
    </li>
  )
}
