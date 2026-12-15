import type { Context, PluginDefinition } from "@iotabox/types"
import type { ReactNode } from "react"
import { Button, Empty, Flex, Spinner, Text } from "@iotabox/ui"
import { useState } from "react"
import { useToday } from "./hooks/use-today"
import { useTodos } from "./hooks/use-todos"
import { countsOf, INBOX_ID } from "./lib/model"
import { ListsSection, STARRED_VIEW } from "./sections/lists"
import { PageSection } from "./sections/page"
import styles from "./todo.module.css"

function Todo({ ctx }: Readonly<{ ctx: Context }>): ReactNode {
  const todos = useTodos(ctx)
  const today = useToday()
  const [selected, setSelected] = useState<string>(INBOX_ID)

  if (todos.data === null) {
    return (
      <Flex align="center" justify="center" className={styles.state}>
        {todos.error === null
          ? (
              <Flex align="center" gap={2}>
                <Spinner />
                <Text tone="muted">加载中</Text>
              </Flex>
            )
          : (
              <Flex direction="column" align="center" gap={3}>
                <Empty title="加载待办失败" description={todos.error} />
                <Button onClick={() => void todos.reload()}>重试</Button>
              </Flex>
            )}
      </Flex>
    )
  }

  const data = todos.data
  const counts = countsOf(data.items, today)
  const activeId = selected === STARRED_VIEW || data.lists.some(list => list.id === selected)
    ? selected
    : INBOX_ID

  return (
    <div className={styles.page}>
      <ListsSection
        lists={data.lists}
        counts={counts}
        selected={activeId}
        onSelect={setSelected}
        onAddList={todos.addList}
      />
      <div className={styles.content}>
        <PageSection
          data={data}
          selected={activeId}
          today={today}
          onAdd={todos.add}
          onPatch={todos.patch}
          onToggle={todos.toggle}
          onMove={todos.move}
          onRemove={todos.remove}
          onRenameList={todos.renameList}
          onSetListColor={todos.setListColor}
          onRemoveList={todos.removeList}
        />
      </div>
    </div>
  )
}

export default { ui: Todo } satisfies PluginDefinition
