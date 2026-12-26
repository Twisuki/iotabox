import type { PluginInfo } from "@iotabox/types"
import type { ReactNode } from "react"
import type { InstanceView } from "@/stores/workbench"
import { Icon } from "@iotabox/icons"
import { Badge, IconButton, List, ListItem, Popover, Text, Tooltip } from "@iotabox/ui"
import { useState } from "react"
import { PluginIcon } from "@/components/plugin-icon"
import { KIND_LABEL, kindOf, STATE_META } from "../lib"
import styles from "./instance-row.module.css"

export function InstanceRow({ instance, plugin, onLocate, onRestart, onStop }: Readonly<{
  instance: InstanceView
  plugin: PluginInfo | undefined
  onLocate: () => void
  onRestart: () => void
  onStop: () => void
}>): ReactNode {
  const [menuOpen, setMenuOpen] = useState(false)
  const kind = kindOf(instance)
  const state = STATE_META[instance.state]
  const name = plugin?.name ?? instance.pluginId
  const stopVisible = kind !== "widget"

  return (
    <li className={styles.row}>
      <span className={styles.icon}>
        <PluginIcon pluginId={instance.pluginId} name={plugin?.icon} />
      </span>

      <div className={styles.nameWrap}>
        <Text strong truncate title={name}>{name}</Text>
      </div>

      <Tooltip content={instance.instanceId} className={styles.description}>
        <Text size="sm" tone="muted" mono truncate className={styles.descriptionText}>
          {instance.instanceId}
        </Text>
      </Tooltip>

      <Badge color="neutral" className={styles.kind}>{KIND_LABEL[kind]}</Badge>
      <Badge color={state.color} className={styles.state}>{state.label}</Badge>

      <Popover
        open={menuOpen}
        onOpenChange={setMenuOpen}
        align="end"
        width={160}
        trigger={(
          <IconButton label="实例操作" size="sm">
            <Icon name="action.dots" />
          </IconButton>
        )}
      >
        <List gap={1}>
          {instance.hasTab
            ? (
                <ListItem
                  dense
                  title="定位标签页"
                  onClick={() => {
                    setMenuOpen(false)
                    onLocate()
                  }}
                />
              )
            : null}
          <ListItem
            dense
            title="重启"
            onClick={() => {
              setMenuOpen(false)
              onRestart()
            }}
          />
          {stopVisible
            ? (
                <ListItem
                  dense
                  title={<Text color="red">结束任务</Text>}
                  onClick={() => {
                    setMenuOpen(false)
                    onStop()
                  }}
                />
              )
            : null}
        </List>
      </Popover>
    </li>
  )
}
