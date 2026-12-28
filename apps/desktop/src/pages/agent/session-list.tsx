import type { ReactNode } from "react"
import type { AgentSessionView } from "@/stores/agent"
import { Icon } from "@iotabox/icons"
import { Button, cx, Divider, Flex, List, ListItem, Scroll, Text } from "@iotabox/ui"
import styles from "./agent.module.css"

function statusClass(session: AgentSessionView): string | undefined {
  if (session.status === "running")
    return styles.statusRunning
  if (session.status === "starting")
    return styles.statusStarting
  if (session.status === "stopped")
    return styles.statusStopped
  return undefined
}

export function SessionPicker({ sessions, activeId, creating, importing, actionsFixed = false, onSelect, onCreate, onImport }: Readonly<{
  sessions: AgentSessionView[]
  activeId: string | null
  creating: boolean
  importing: boolean
  actionsFixed?: boolean
  onSelect: (id: string) => void
  onCreate: () => void
  onImport: () => void
}>): ReactNode {
  const list = sessions.length === 0
    ? <Text size="sm" tone="muted" className={styles.pickerEmpty}>没有会话</Text>
    : (
        <List gap={1}>
          {sessions.map(session => (
            <ListItem
              key={session.id}
              dense
              icon={<span className={cx(styles.statusDot, statusClass(session))} />}
              title={session.title}
              selected={session.id === activeId}
              onClick={() => onSelect(session.id)}
            />
          ))}
        </List>
      )

  return (
    <div className={styles.picker}>
      {actionsFixed
        ? <Scroll maxHeight={280}>{list}</Scroll>
        : list}

      <Divider />

      <Flex gap={2}>
        <Button
          className={styles.pickerAction}
          variant="ghost"
          size="sm"
          loading={creating}
          icon={<Icon name="action.plus" />}
          onClick={onCreate}
        >
          新建会话
        </Button>
        <Button
          className={styles.pickerAction}
          variant="ghost"
          size="sm"
          loading={importing}
          icon={<Icon name="action.upload" />}
          onClick={onImport}
        >
          导入会话
        </Button>
      </Flex>
    </div>
  )
}
