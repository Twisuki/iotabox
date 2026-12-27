import type { SelectOption } from "@iotabox/ui"
import type { ReactNode } from "react"
import { Icon } from "@iotabox/icons"
import { Box, Button, Checkbox, cx, Dialog, Empty, Field, Flex, IconButton, Input, List, ListItem, Popover, Scroll, Select, Text } from "@iotabox/ui"
import { useCallback, useEffect, useId, useState } from "react"
import styles from "./agent.module.css"

export interface SessionMenuProps {
  title: string
  model: string | null
  modelOptions: readonly SelectOption[]
  thinking: string
  levels: readonly string[]
  autoCompaction: boolean
  autoRetry: boolean
  busy: boolean
  owned: boolean
  onRename: (title: string) => void
  onModel: (value: string) => void
  onThinking: (value: string) => void
  onRefresh: () => void
  onToggleAutoCompaction: (enabled: boolean) => void
  onToggleAutoRetry: (enabled: boolean) => void
  onCompact: () => void
  onClone: () => void
  onRestart: () => void
  onExport: () => void
  onTakeover: () => void
  onRemove: () => void
}

function ToggleRow({ title, description, checked, onChange }: Readonly<{
  title: string
  description: string
  checked: boolean
  onChange: (checked: boolean) => void
}>): ReactNode {
  return (
    <Flex align="center" justify="between" gap={3} className={styles.sessionToggle}>
      <Flex direction="column" gap={1}>
        <Text>{title}</Text>
        <Text size="sm" tone="muted">{description}</Text>
      </Flex>
      <Checkbox checked={checked} onChange={onChange} />
    </Flex>
  )
}

function ActionRow({ icon, title, disabled, danger, onClick }: Readonly<{
  icon: string
  title: string
  disabled?: boolean
  danger?: boolean
  onClick: () => void
}>): ReactNode {
  return (
    <button
      type="button"
      className={cx(styles.sessionActionRow, danger === true && styles.sessionActionDanger)}
      disabled={disabled}
      onClick={onClick}
    >
      <Icon name={icon} />
      {title}
    </button>
  )
}

function ModelPicker({ model, options, onSelect }: Readonly<{
  model: string | null
  options: readonly SelectOption[]
  onSelect: (value: string) => void
}>): ReactNode {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const inputId = useId()
  const current = options.find(option => option.value === model)

  useEffect(() => {
    if (!open)
      return
    requestAnimationFrame(() => {
      document.getElementById(inputId)?.focus()
    })
  }, [open, inputId])

  const keyword = query.trim().toLowerCase()
  const filtered = keyword === ""
    ? options
    : options.filter(option => option.label.toLowerCase().includes(keyword))

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (!next)
          setQuery("")
      }}
      align="start"
      width={400}
      fill
      trigger={(
        <button className={styles.modelTrigger} type="button">
          <Text truncate className={styles.modelTriggerLabel}>{current?.label ?? "选择模型"}</Text>
          <Icon name="nav.chevron-down" className={styles.modelTriggerCaret} />
        </button>
      )}
    >
      <Flex direction="column" gap={2} className={styles.modelPicker}>
        <Input id={inputId} value={query} onChange={setQuery} placeholder="搜索模型" />
        <Scroll maxHeight={240}>
          {filtered.length === 0
            ? <Empty title="没有匹配的模型" />
            : (
                <List gap={1}>
                  {filtered.map(option => (
                    <ListItem
                      key={option.value}
                      dense
                      title={option.label}
                      selected={option.value === model}
                      onClick={() => {
                        onSelect(option.value)
                        setOpen(false)
                      }}
                    />
                  ))}
                </List>
              )}
        </Scroll>
      </Flex>
    </Popover>
  )
}

export function SessionMenu({ title, model, modelOptions, thinking, levels, autoCompaction, autoRetry, busy, owned, onRename, onModel, onThinking, onRefresh, onToggleAutoCompaction, onToggleAutoRetry, onCompact, onClone, onRestart, onExport, onTakeover, onRemove }: Readonly<SessionMenuProps>): ReactNode {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState(title)
  const close = useCallback(() => setOpen(false), [])

  function pick(action: () => void): void {
    setOpen(false)
    action()
  }

  return (
    <>
      <IconButton
        label="会话设置"
        onClick={() => {
          setDraft(title)
          setOpen(true)
        }}
      >
        <Icon name="action.dots" />
      </IconButton>

      <Dialog
        open={open}
        title="会话设置"
        width={460}
        onClose={close}
        footer={(
          <Flex justify="end">
            <Button color="primary" onClick={close}>完成</Button>
          </Flex>
        )}
      >
        <Flex direction="column" gap={4}>
          <Flex direction="column" gap={3}>
            <Field label="名称">
              <Flex gap={2} align="center">
                <Box grow>
                  <Input
                    value={draft}
                    placeholder="会话名称"
                    onChange={setDraft}
                    onKeyDown={(key) => {
                      if (key === "Enter")
                        onRename(draft.trim())
                    }}
                  />
                </Box>
                <IconButton label="保存名称" onClick={() => onRename(draft.trim())}>
                  <Icon name="action.check" />
                </IconButton>
              </Flex>
            </Field>

            <Field label="模型">
              <Flex gap={2} align="center">
                <Box grow>
                  <ModelPicker model={model} options={modelOptions} onSelect={onModel} />
                </Box>
                <IconButton label="刷新模型列表" onClick={onRefresh}>
                  <Icon name="nav.refresh" />
                </IconButton>
              </Flex>
            </Field>

            {levels.length <= 1
              ? null
              : (
                  <Field label="思考强度">
                    <Select
                      value={thinking}
                      options={levels.map(level => ({ value: level, label: level }))}
                      onChange={onThinking}
                    />
                  </Field>
                )}
          </Flex>

          <div className={styles.sessionGroup}>
            <ToggleRow
              title="自动压缩上下文"
              description="上下文接近上限时自动压缩历史"
              checked={autoCompaction}
              onChange={onToggleAutoCompaction}
            />
            <ToggleRow
              title="自动重试"
              description="请求失败时自动重试"
              checked={autoRetry}
              onChange={onToggleAutoRetry}
            />
          </div>

          <div className={styles.sessionGroup}>
            <ActionRow icon="action.compress" title="压缩上下文" disabled={busy} onClick={() => pick(onCompact)} />
            <ActionRow icon="action.copy" title="克隆会话" onClick={() => pick(onClone)} />
            <ActionRow icon="nav.refresh" title="重启会话" disabled={busy} onClick={() => pick(onRestart)} />
            <ActionRow icon="action.download" title="导出 HTML" onClick={() => pick(onExport)} />
            {owned
              ? <ActionRow icon="action.unlock" title="接管为宿主会话" onClick={() => pick(onTakeover)} />
              : null}
            <ActionRow icon="action.trash" title="移除会话" danger onClick={() => pick(onRemove)} />
          </div>
        </Flex>
      </Dialog>
    </>
  )
}
