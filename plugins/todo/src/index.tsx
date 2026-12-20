import type { Context, PluginDefinition, WidgetArgs } from "@iotabox/types"
import type { ReactNode } from "react"
import { Button, Empty, Flex, Spinner, Text } from "@iotabox/ui"
import { useState } from "react"
import { useToday } from "./hooks/use-today"
import { useTodos } from "./hooks/use-todos"
import { countsOf, INBOX_ID } from "./lib/model"
import { CALENDAR_WIDGET_STORE, LIST_WIDGET_STORE } from "./lib/widget"
import { ListsSection, STARRED_VIEW } from "./sections/lists"
import { PageSection } from "./sections/page"
import styles from "./todo.module.css"
import { TodoCalendarWidget } from "./widgets/calendar"
import { TodoListWidget } from "./widgets/list"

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
                <Empty title="加载待办失败" description={todos.error} selectable />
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

export default {
  ui: Todo,
  widget: [
    {
      id: "list",
      name: "待办列表",
      icon: "content.todo",
      modes: [
        {
          id: "group",
          title: "分组",
          options: [
            { id: "date", title: "按日期" },
            { id: "list", title: "按清单" },
          ],
        },
      ],
      actions: [
        {
          id: "add",
          title: "添加待办",
          icon: "action.plus",
          run: ctx => ctx.store.instance.set(LIST_WIDGET_STORE.add, Date.now()),
        },
        {
          id: "pick-list",
          title: "选择清单",
          enabled: (ctx) => {
            const args = ctx.self.args as Partial<WidgetArgs> | null
            return args?.modes?.group === "list"
          },
          run: ctx => ctx.store.instance.set(LIST_WIDGET_STORE.picker, Date.now()),
        },
      ],
      view: TodoListWidget,
    },
    {
      id: "calendar",
      name: "日历",
      icon: "content.clock",
      min: {
        w: 4,
        h: 3,
      },
      modes: [
        {
          id: "week-start",
          title: "周起始",
          options: [
            { id: "mon", title: "周一" },
            { id: "sun", title: "周日" },
          ],
        },
      ],
      actions: [
        {
          id: "add",
          title: "添加待办",
          icon: "action.plus",
          run: ctx => ctx.store.instance.set(CALENDAR_WIDGET_STORE.add, Date.now()),
        },
        {
          id: "jump",
          title: "打开待办",
          icon: "nav.external-link",
          run: ctx => ctx.ui.focus(),
        },
      ],
      view: TodoCalendarWidget,
    },
  ],
} satisfies PluginDefinition
