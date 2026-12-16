import type { ReactNode } from "react"
import type { ListColor, TodoCounts, TodoList } from "../lib/model"
import { Icon } from "@iotabox/icons"
import { cx, Scroll, Text } from "@iotabox/ui"
import { useState } from "react"
import { ColorDot } from "../components/list-color"
import { ListDialog } from "../components/list-dialog"
import styles from "./lists.module.css"

export const STARRED_VIEW = "starred"

export interface ListsSectionProps {
  lists: readonly TodoList[]
  counts: TodoCounts
  selected: string
  onSelect: (id: string) => void
  onAddList: (name: string, color: ListColor | null) => void
}

export function ListsSection({ lists, counts, selected, onSelect, onAddList }: Readonly<ListsSectionProps>): ReactNode {
  const [creating, setCreating] = useState(false)

  return (
    <nav className={styles.nav}>
      <Scroll grow className={styles.body}>
        <div className={cx(styles.row, selected === STARRED_VIEW && styles.rowActive)}>
          <button className={styles.starView} type="button" onClick={() => onSelect(STARRED_VIEW)}>
            <span className={styles.viewIcon}>
              <Icon name="action.star" />
            </span>
            <Text truncate className={cx(styles.name, styles.starLabel)}>已收藏</Text>
          </button>
          <Text size="sm" tone="muted">{counts.starred}</Text>
        </div>

        {lists.map(list => (
          <div key={list.id} className={cx(styles.row, selected === list.id && styles.rowActive)}>
            <span className={styles.dotSlot}>
              <ColorDot color={list.color} />
            </span>
            <button
              className={styles.main}
              type="button"
              onClick={() => onSelect(list.id)}
            >
              <Text truncate className={styles.name}>{list.name}</Text>
            </button>
            <Text size="sm" tone="muted">{counts.byList[list.id] ?? 0}</Text>
          </div>
        ))}

        <button
          className={cx(styles.row, styles.addButton)}
          type="button"
          onClick={() => setCreating(true)}
        >
          <span className={styles.addIcon}>
            <Icon name="action.plus" />
          </span>
          <Text truncate className={styles.addLabel}>新建清单</Text>
        </button>
      </Scroll>

      {creating
        ? (
            <ListDialog
              open
              title="新建清单"
              initialName=""
              initialColor={null}
              confirmText="创建"
              onCancel={() => setCreating(false)}
              onConfirm={(name, color) => {
                onAddList(name, color)
                setCreating(false)
              }}
            />
          )
        : null}
    </nav>
  )
}
