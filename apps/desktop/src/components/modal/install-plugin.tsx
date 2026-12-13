import type { ReactNode } from "react"
import { Icon } from "@iotabox/icons"
import { capabilityLabel, HIGH_RISK_CAPABILITIES } from "@iotabox/types"
import { Button, Checkbox, cx, Dialog, Flex, IconButton, List, ListItem, Scroll, Text } from "@iotabox/ui"
import { useState } from "react"
import { usePluginInstall } from "@/hooks/plugins"
import styles from "./install-plugin.module.css"

const PLACEHOLDER = "—"

export function InstallPluginDialog(): ReactNode {
  const { request, busy, pick, dismiss, accept } = usePluginInstall()
  const [copy, setCopy] = useState(false)

  if (request === null)
    return null

  const selected = request.phase === "confirm"
  const installing = selected && request.variant === "install"
  const updating = selected && request.variant === "install" && request.action === "update"
  const dir = selected
    ? request.dir
    : undefined
  const manifest = selected
    ? request.manifest
    : undefined
  const capabilities = manifest?.capabilities ?? []

  return (
    <Dialog
      open
      title={installing
        ? (updating
            ? "更新插件"
            : "安装插件")
        : "导入插件"}
      width={440}
      overlayClose={false}
      onClose={busy
        ? undefined
        : dismiss}
      footer={(
        <>
          <Button onClick={dismiss} disabled={busy}>取消</Button>
          <Button
            color="primary"
            disabled={!selected}
            loading={busy}
            onClick={() => void accept(copy)}
          >
            {installing
              ? (updating
                  ? "更新"
                  : "安装")
              : "导入"}
          </Button>
        </>
      )}
    >
      <Flex direction="column" gap={3}>
        <List dividers>
          <ListItem
            className={styles.compactItem}
            title="目录"
            description={dir ?? PLACEHOLDER}
            actions={installing
              ? undefined
              : (
                  <IconButton label="选择插件目录" size="sm" onClick={() => void pick()} disabled={busy}>
                    <Icon name="action.upload" />
                  </IconButton>
                )}
          />
          <ListItem className={styles.compactItem} title="名称" description={manifest?.name ?? PLACEHOLDER} />
          <ListItem className={styles.compactItem} title="标识" description={manifest?.id ?? PLACEHOLDER} />
          <ListItem className={styles.compactItem} title="版本" description={manifest?.version ?? PLACEHOLDER} />
          <ListItem className={styles.compactItem} title="hostApi" description={manifest?.hostApi ?? PLACEHOLDER} />
        </List>

        {capabilities.length === 0
          ? null
          : (
              <Flex direction="column" gap={1}>
                <Text size="sm" tone="muted">申请的能力</Text>
                <Scroll maxHeight={160}>
                  <List dividers>
                    {capabilities.map(item => (
                      <ListItem
                        key={item}
                        className={styles.compactItem}
                        icon={<span className={cx(styles.capDot, HIGH_RISK_CAPABILITIES.includes(item) && styles.capDotDanger)} />}
                        title={`${item}(${capabilityLabel(item)})`}
                        description={HIGH_RISK_CAPABILITIES.includes(item)
                          ? "高风险能力"
                          : undefined}
                      />
                    ))}
                  </List>
                </Scroll>
              </Flex>
            )}

        {installing
          ? null
          : (
              <Checkbox
                checked={copy}
                onChange={setCopy}
                label="复制到插件目录"
              />
            )}
      </Flex>
    </Dialog>
  )
}
