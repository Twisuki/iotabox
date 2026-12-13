import type { SelectOption } from "@iotabox/ui"
import type { ReactNode } from "react"
import { Icon } from "@iotabox/icons"
import { Box, Checkbox, Divider, Field, Flex, IconButton, Input, Popover, Select } from "@iotabox/ui"
import { useState } from "react"
import styles from "./agent.module.css"

function MenuAction({ icon, title, disabled, onClick }: Readonly<{
  icon: string
  title: string
  disabled?: boolean
  onClick: () => void
}>): ReactNode {
  return (
    <button
      type="button"
      className={styles.menuItem}
      disabled={disabled}
      onClick={onClick}
    >
      <Icon name={icon} />
      {title}
    </button>
  )
}

export interface SessionMenuProps {
  title: string
  model: string | null
  modelOptions: readonly SelectOption[]
  thinking: string
  levels: readonly string[]
  busy: boolean
  onRename: (title: string) => void
  onModel: (value: string) => void
  onThinking: (value: string) => void
  onRefresh: () => void
  onToggleAutoCompaction: (enabled: boolean) => void
  onToggleAutoRetry: (enabled: boolean) => void
  onCompact: () => void
}

export function SessionMenu({ title, model, modelOptions, thinking, levels, busy, onRename, onModel, onThinking, onRefresh, onToggleAutoCompaction, onToggleAutoRetry, onCompact }: Readonly<SessionMenuProps>): ReactNode {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState(title)
  const [autoCompaction, setAutoCompaction] = useState(true)
  const [autoRetry, setAutoRetry] = useState(true)

  function pick(action: () => void): void {
    setOpen(false)
    action()
  }

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (next)
          setDraft(title)
      }}
      width={300}
      trigger={(
        <IconButton label="会话菜单">
          <Icon name="action.dots" />
        </IconButton>
      )}
    >
      <div className={styles.menu}>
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
              <Select
                value={model ?? ""}
                options={modelOptions}
                placeholder="选择模型"
                onChange={onModel}
              />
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

        <Divider />

        <Flex direction="column" gap={2}>
          <Checkbox
            checked={autoCompaction}
            label="自动压缩上下文"
            onChange={(next) => {
              setAutoCompaction(next)
              onToggleAutoCompaction(next)
            }}
          />
          <Checkbox
            checked={autoRetry}
            label="自动重试"
            onChange={(next) => {
              setAutoRetry(next)
              onToggleAutoRetry(next)
            }}
          />
        </Flex>

        <Divider />

        <MenuAction icon="action.compress" title="压缩上下文" disabled={busy} onClick={() => pick(onCompact)} />
      </div>
    </Popover>
  )
}
