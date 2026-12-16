import type { ReactNode } from "react"
import type { AgentSessionView } from "@/stores/agent"
import { Icon } from "@iotabox/icons"
import { cx, IconButton, List, ListItem, Popover, Spinner } from "@iotabox/ui"
import { useState } from "react"
import styles from "./agent.module.css"

function SessionItem({ session, active, onSelect, onDelete, onClone, onExport, onTakeover }: Readonly<{
  session: AgentSessionView
  active: boolean
  onSelect: (id: string) => void
  onDelete: (id: string) => void
  onClone: (id: string) => void
  onExport: (id: string) => void
  onTakeover: (id: string) => void
}>): ReactNode {
  const [open, setOpen] = useState(false)

  return (
    <ListItem
      icon={(
        <span className={cx(
          styles.statusDot,
          session.status === "running" && styles.statusRunning,
          session.status === "starting" && styles.statusStarting,
          session.status === "stopped" && styles.statusStopped,
        )}
        />
      )}
      title={session.title}
      dense
      selected={active}
      revealActions
      onClick={() => onSelect(session.id)}
      actions={(
        <span
          onClick={(event) => {
            event.stopPropagation()
          }}
        >
          <Popover
            open={open}
            onOpenChange={setOpen}
            trigger={(
              <IconButton size="sm" label="会话操作">
                <Icon name="action.dots" />
              </IconButton>
            )}
          >
            <button
              type="button"
              className={styles.menuItem}
              onClick={() => {
                setOpen(false)
                onClone(session.id)
              }}
            >
              <Icon name="action.copy" />
              克隆会话
            </button>
            <button
              type="button"
              className={styles.menuItem}
              onClick={() => {
                setOpen(false)
                onExport(session.id)
              }}
            >
              <Icon name="action.download" />
              导出 HTML
            </button>
            {session.owned
              ? (
                  <button
                    type="button"
                    className={styles.menuItem}
                    onClick={() => {
                      setOpen(false)
                      onTakeover(session.id)
                    }}
                  >
                    <Icon name="action.unlock" />
                    接管为宿主会话
                  </button>
                )
              : null}
            <button
              type="button"
              className={styles.menuItem}
              onClick={() => {
                setOpen(false)
                onDelete(session.id)
              }}
            >
              <Icon name="action.trash" />
              移除会话
            </button>
          </Popover>
        </span>
      )}
    />
  )
}

export function SessionList({ sessions, activeId, creating, importing, onSelect, onCreate, onImport, onDelete, onClone, onExport, onTakeover }: Readonly<{
  sessions: AgentSessionView[]
  activeId: string | null
  creating: boolean
  importing: boolean
  onSelect: (id: string) => void
  onCreate: () => void
  onImport: () => void
  onDelete: (id: string) => void
  onClone: (id: string) => void
  onExport: (id: string) => void
  onTakeover: (id: string) => void
}>): ReactNode {
  return (
    <div className={styles.listBody}>
      <List className={styles.sessionList}>
        <ListItem
          dense
          icon={creating
            ? <Spinner size="sm" />
            : <Icon name="action.plus" />}
          title="新建会话"
          onClick={creating
            ? undefined
            : onCreate}
        />
        <ListItem
          dense
          icon={importing
            ? <Spinner size="sm" />
            : <Icon name="action.upload" />}
          title="导入会话"
          onClick={importing
            ? undefined
            : onImport}
        />
      </List>

      <div className={styles.sessionScroll}>
        <List className={styles.sessionList}>
          {sessions.map(session => (
            <SessionItem
              key={session.id}
              session={session}
              active={session.id === activeId}
              onSelect={onSelect}
              onDelete={onDelete}
              onClone={onClone}
              onExport={onExport}
              onTakeover={onTakeover}
            />
          ))}
        </List>
      </div>
    </div>
  )
}
