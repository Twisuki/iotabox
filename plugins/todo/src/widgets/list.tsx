import type { Context, WidgetArgs, WidgetSpan } from "@iotabox/types"
import type { ReactNode } from "react"
import type { TodoData, TodoItem } from "../lib/model"
import { Icon } from "@iotabox/icons"
import { Button, Checkbox, Dialog, Flex, IconButton, List, ListItem, Scroll, Text } from "@iotabox/ui"
import { useEffect, useState } from "react"
import { createPortal } from "react-dom"
import { ItemDialog } from "../components/item-dialog"
import { ColorDot } from "../components/list-color"
import { useToday } from "../hooks/use-today"
import { useTodos } from "../hooks/use-todos"
import { groupByDay, groupByList, INBOX_ID } from "../lib/model"
import { LIST_WIDGET_STORE } from "../lib/widget"
import styles from "./list.module.css"

interface WidgetSection {
  key: string
  title: string
  items: TodoItem[]
}

const DAY_LABELS: Record<string, string> = {
  overdue: "逾期",
  today: "今天",
  upcoming: "即将",
  nodate: "无日期",
}

function capacityOf(size: WidgetSpan): number {
  const base = size.w >= 4
    ? Math.round(size.h * 2.5)
    : Math.round(size.h * 1.5)
  return Math.max(3, base)
}

function dueLabelOf(item: TodoItem): string | null {
  if (item.due === null)
    return null
  if (item.time === null)
    return item.due.slice(5)
  return `${item.due.slice(5)} ${item.time}`
}

function buildSections(data: TodoData, mode: string, today: string, filterId: string | null): WidgetSection[] {
  const visible = data.items.filter(item => !item.done)
  if (mode === "list") {
    return groupByList(visible, data.lists)
      .filter(group => group.items.length > 0 && (filterId === null || group.list.id === filterId))
      .map(group => ({
        key: group.list.id,
        title: group.list.name,
        items: group.items,
      }))
  }

  return groupByDay(visible, today)
    .filter(group => group.key !== "done" && group.items.length > 0)
    .map(group => ({
      key: group.key,
      title: DAY_LABELS[group.key] ?? group.key,
      items: group.items,
    }))
}

export function TodoListWidget({ ctx, size }: Readonly<{ ctx: Context, size: WidgetSpan }>): ReactNode {
  const todos = useTodos(ctx)
  const today = useToday()
  const [addOpen, setAddOpen] = useState(false)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [filterId, setFilterId] = useState<string | null>(null)

  const args = ctx.self.args as Partial<WidgetArgs> | null
  const mode = args?.modes?.group === "list"
    ? "list"
    : "date"

  useEffect(() => {
    let active = true

    void ctx.store.instance.get<string | null>(LIST_WIDGET_STORE.filter).then((value) => {
      if (active && typeof value === "string" && value !== "")
        setFilterId(value)
    }).catch(() => undefined)
    void ctx.store.instance.get<unknown>(LIST_WIDGET_STORE.add).then((value) => {
      if (active && value !== null && value !== undefined)
        setAddOpen(true)
    }).catch(() => undefined)
    void ctx.store.instance.get<unknown>(LIST_WIDGET_STORE.picker).then((value) => {
      if (active && value !== null && value !== undefined)
        setPickerOpen(true)
    }).catch(() => undefined)

    const stopFilter = ctx.store.instance.watch(LIST_WIDGET_STORE.filter, (value) => {
      setFilterId(typeof value === "string" && value !== ""
        ? value
        : null)
    })
    const stopAdd = ctx.store.instance.watch(LIST_WIDGET_STORE.add, (value) => {
      if (value !== null && value !== undefined)
        setAddOpen(true)
    })
    const stopPicker = ctx.store.instance.watch(LIST_WIDGET_STORE.picker, (value) => {
      if (value !== null && value !== undefined)
        setPickerOpen(true)
    })

    return () => {
      active = false
      stopFilter()
      stopAdd()
      stopPicker()
    }
  }, [ctx])

  const data = todos.data
  const lists = data?.lists ?? []
  const activeFilter = mode === "list" && filterId !== null && lists.some(list => list.id === filterId)
    ? filterId
    : null
  const rawSections = data === null
    ? []
    : buildSections(data, mode, today, activeFilter)
  const total = rawSections.reduce((sum, section) => sum + section.items.length, 0)
  const capacity = capacityOf(size)
  const sections: WidgetSection[] = []
  let budget = capacity
  let shown = 0
  for (const section of rawSections) {
    if (budget <= 0)
      break
    const items = section.items.slice(0, budget)
    budget -= items.length
    shown += items.length
    if (items.length > 0)
      sections.push({ ...section, items })
  }
  const remaining = total - shown

  const closeAdd = (): void => {
    setAddOpen(false)
    void ctx.store.instance.set(LIST_WIDGET_STORE.add, null).catch(() => undefined)
  }

  const closePicker = (): void => {
    setPickerOpen(false)
    void ctx.store.instance.set(LIST_WIDGET_STORE.picker, null).catch(() => undefined)
  }

  const chooseList = (id: string | null): void => {
    setFilterId(id)
    void ctx.store.instance.set(LIST_WIDGET_STORE.filter, id).catch(() => undefined)
    closePicker()
  }

  return (
    <div className={styles.widget}>
      <Scroll grow className={styles.body}>
        {data === null
          ? null
          : total === 0
            ? <Text size="sm" tone="muted" className={styles.empty}>没有待办</Text>
            : sections.map(section => (
                <section key={section.key} className={styles.section}>
                  <Text size="sm" tone="muted" strong className={styles.sectionTitle}>{section.title}</Text>
                  <ul className={styles.list}>
                    {section.items.map((item) => {
                      const label = dueLabelOf(item)
                      const overdue = item.due !== null && item.due < today
                      return (
                        <li key={item.id} className={styles.row}>
                          <Checkbox
                            checked={item.done}
                            onChange={checked => todos.toggle(item.id, checked)}
                          />
                          <Text truncate className={styles.title}>{item.title}</Text>
                          {label === null
                            ? null
                            : (
                                <Text
                                  size="sm"
                                  tone="muted"
                                  color={overdue
                                    ? "red"
                                    : undefined}
                                  className={styles.due}
                                >
                                  {label}
                                </Text>
                              )}
                          <IconButton
                            className={styles.goButton}
                            label="前往待办页"
                            size="sm"
                            onClick={() => {
                              void ctx.ui.focus()
                            }}
                          >
                            <Icon name="nav.external-link" />
                          </IconButton>
                        </li>
                      )
                    })}
                  </ul>
                </section>
              ))}

        {remaining > 0
          ? (
              <Text size="sm" tone="muted" className={styles.more}>
                还有
                {remaining}
                {" "}
                条
              </Text>
            )
          : null}
      </Scroll>

      {addOpen
        ? (
            <ItemDialog
              title="添加待办"
              initial={{
                title: "",
                listId: INBOX_ID,
                due: null,
                time: null,
                note: "",
              }}
              lists={lists}
              confirmText="添加"
              onCancel={closeAdd}
              onConfirm={(draft) => {
                todos.add(draft)
                closeAdd()
              }}
            />
          )
        : null}

      {pickerOpen
        ? createPortal(
            <Dialog
              open
              title="选择清单"
              onClose={closePicker}
              footer={(
                <Flex justify="end" gap={2}>
                  <Button variant="ghost" onClick={closePicker}>关闭</Button>
                </Flex>
              )}
            >
              <List gap={1}>
                <ListItem
                  title="全部清单"
                  selected={activeFilter === null}
                  onClick={() => chooseList(null)}
                />
                {lists.map(list => (
                  <ListItem
                    key={list.id}
                    icon={<ColorDot color={list.color} />}
                    title={list.name}
                    selected={activeFilter === list.id}
                    onClick={() => chooseList(list.id)}
                  />
                ))}
              </List>
            </Dialog>,
            document.body,
          )
        : null}
    </div>
  )
}
