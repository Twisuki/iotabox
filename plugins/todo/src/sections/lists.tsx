import type { ReactNode } from "react"
import type { TodoCounts, TodoList } from "../lib/model"
import { Icon } from "@iotabox/icons"
import { Divider, List, ListItem, Text } from "@iotabox/ui"
import { ColorDot } from "../components/list-color"
import styles from "./lists.module.css"

export const STARRED_VIEW = "starred"

export interface ListMenuProps {
  lists: readonly TodoList[]
  counts: TodoCounts
  selected: string
  onSelect: (id: string) => void
  onCreate: () => void
}

export function ListMenu({ lists, counts, selected, onSelect, onCreate }: Readonly<ListMenuProps>): ReactNode {
  return (
    <div className={styles.menu}>
      <List gap={1}>
        <ListItem
          dense
          icon={<Icon name="action.star" />}
          title="已收藏"
          side={<Text size="sm" tone="muted" className={styles.count}>{counts.starred}</Text>}
          selected={selected === STARRED_VIEW}
          onClick={() => onSelect(STARRED_VIEW)}
        />
        {lists.map(list => (
          <ListItem
            key={list.id}
            dense
            icon={<ColorDot color={list.color} />}
            title={list.name}
            side={<Text size="sm" tone="muted" className={styles.count}>{counts.byList[list.id] ?? 0}</Text>}
            selected={selected === list.id}
            onClick={() => onSelect(list.id)}
          />
        ))}
      </List>
      <Divider />
      <List>
        <ListItem
          dense
          icon={<Icon name="action.plus" />}
          title="新建清单"
          onClick={onCreate}
        />
      </List>
    </div>
  )
}
