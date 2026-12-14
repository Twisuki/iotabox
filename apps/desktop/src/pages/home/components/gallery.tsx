import type { ReactNode } from "react"
import type { CatalogEntry } from "../lib/catalog"
import { Dialog, Empty, Flex, Text } from "@iotabox/ui"
import styles from "./gallery.module.css"

interface Group {
  name: string
  items: CatalogEntry[]
}

function groupOf(items: readonly CatalogEntry[]): Group[] {
  const groups = new Map<string, Group>()

  for (const item of items) {
    const existing = groups.get(item.pluginId)
    if (existing === undefined) {
      groups.set(item.pluginId, {
        name: item.pluginName,
        items: [item],
      })
    }
    else {
      existing.items.push(item)
    }
  }

  return [
    ...groups.values(),
  ]
}

export function Gallery({ open, items, onAdd, onClose }: Readonly<{
  open: boolean
  items: readonly CatalogEntry[]
  onAdd: (item: CatalogEntry) => void
  onClose: () => void
}>): ReactNode {
  return (
    <Dialog open={open} title="添加小组件" width={420} onClose={onClose}>
      {items.length === 0
        ? <Empty title="没有可用的小组件" description="启用带小组件的插件后再打开这里" />
        : (
            <Flex direction="column" gap={4}>
              {groupOf(items).map(group => (
                <Flex key={group.name} direction="column" gap={2}>
                  <Text size="sm" tone="muted">{group.name}</Text>
                  {group.items.map(item => (
                    <button
                      key={item.entry.id}
                      type="button"
                      className={styles.item}
                      onClick={() => onAdd(item)}
                    >
                      <span className={styles.name}>{item.entry.name}</span>
                      <span className={styles.meta}>{item.entry.sizes.join(" / ")}</span>
                    </button>
                  ))}
                </Flex>
              ))}
            </Flex>
          )}
    </Dialog>
  )
}
