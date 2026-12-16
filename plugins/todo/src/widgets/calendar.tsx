import type { Context, WidgetArgs, WidgetSpan } from "@iotabox/types"
import type { ReactNode } from "react"
import type { ListColor, TodoItem } from "../lib/model"
import { Icon } from "@iotabox/icons"
import { Checkbox, cx, IconButton, Scroll, Text } from "@iotabox/ui"
import { useEffect, useState } from "react"
import { ItemDialog } from "../components/item-dialog"
import { useToday } from "../hooks/use-today"
import { useTodos } from "../hooks/use-todos"
import { INBOX_ID, itemsOfDay } from "../lib/model"
import { CALENDAR_WIDGET_STORE } from "../lib/widget"
import styles from "./calendar.module.css"

interface DayMark {
  hasOpen: boolean
  color: ListColor | null
}

const WEEKDAYS_MONDAY = ["一", "二", "三", "四", "五", "六", "日"]
const WEEKDAYS_SUNDAY = ["日", "一", "二", "三", "四", "五", "六"]
const GRID_CELLS = 42
const WIDE_MIN_SPAN = 6
const STACKED_MIN_ROWS = 4
const DAY_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/u

function pad(value: number): string {
  return String(value).padStart(2, "0")
}

function keyOf(year: number, month: number, day: number): string {
  return `${year}-${pad(month + 1)}-${pad(day)}`
}

function parseKey(key: string): { year: number, month: number, day: number } {
  const [year, month, day] = key.split("-")
  return {
    year: Number(year ?? 0),
    month: Number(month ?? 1) - 1,
    day: Number(day ?? 1),
  }
}

function marksOf(items: readonly TodoItem[], listColor: ReadonlyMap<string, ListColor | null>): Map<string, DayMark> {
  const marks = new Map<string, DayMark>()
  for (const item of items) {
    if (item.due === null || item.done)
      continue
    const mark = marks.get(item.due) ?? { hasOpen: false, color: null }
    if (!mark.hasOpen) {
      mark.hasOpen = true
      mark.color = listColor.get(item.listId) ?? null
    }
    marks.set(item.due, mark)
  }
  return marks
}

function dotStyle(color: ListColor | null): { background: string } | undefined {
  return color === null
    ? undefined
    : { background: `var(--iotabox-color-${color})` }
}

export function TodoCalendarWidget({ ctx, size }: Readonly<{ ctx: Context, size: WidgetSpan }>): ReactNode {
  const todos = useTodos(ctx)
  const today = useToday()
  const [cursor, setCursor] = useState(() => {
    const { year, month } = parseKey(today)
    return { year, month }
  })
  const [selected, setSelected] = useState(today)
  const [addOpen, setAddOpen] = useState(false)

  useEffect(() => {
    let active = true

    void ctx.store.instance.get<unknown>(CALENDAR_WIDGET_STORE.selected).then((value) => {
      if (!active || typeof value !== "string" || !DAY_KEY_PATTERN.test(value))
        return
      setSelected(value)
      const parts = parseKey(value)
      setCursor({ year: parts.year, month: parts.month })
    }).catch(() => undefined)
    void ctx.store.instance.get<unknown>(CALENDAR_WIDGET_STORE.add).then((value) => {
      if (active && value !== null && value !== undefined)
        setAddOpen(true)
    }).catch(() => undefined)

    const stop = ctx.store.instance.watch(CALENDAR_WIDGET_STORE.add, (value) => {
      if (value !== null && value !== undefined)
        setAddOpen(true)
    })

    return () => {
      active = false
      stop()
    }
  }, [ctx])

  const data = todos.data
  const lists = data?.lists ?? []
  const wide = size.w >= WIDE_MIN_SPAN
  const stacked = !wide && size.h >= STACKED_MIN_ROWS

  const args = ctx.self.args as Partial<WidgetArgs> | null
  const sundayStart = args?.modes?.["week-start"] === "sun"
  const weekdays = sundayStart
    ? WEEKDAYS_SUNDAY
    : WEEKDAYS_MONDAY

  const firstDay = new Date(cursor.year, cursor.month, 1)
  const leading = sundayStart
    ? firstDay.getDay()
    : (firstDay.getDay() + 6) % 7
  const start = new Date(cursor.year, cursor.month, 1 - leading)
  const cells = Array.from({ length: GRID_CELLS }, (_, index) => {
    const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + index)
    return {
      date,
      key: keyOf(date.getFullYear(), date.getMonth(), date.getDate()),
      day: date.getDate(),
      current: date.getMonth() === cursor.month && date.getFullYear() === cursor.year,
    }
  })

  const listColor = new Map(lists.map(list => [list.id, list.color]))
  const marks = marksOf(data?.items ?? [], listColor)
  const dayItems = data === null
    ? []
    : itemsOfDay(data.items, selected)
  const selectedParts = parseKey(selected)

  const shift = (delta: number): void => {
    const next = new Date(cursor.year, cursor.month + delta, 1)
    setCursor({
      year: next.getFullYear(),
      month: next.getMonth(),
    })
  }

  const pick = (date: Date, key: string, current: boolean): void => {
    setSelected(key)
    void ctx.store.instance.set(CALENDAR_WIDGET_STORE.selected, key).catch(() => undefined)
    if (!current) {
      setCursor({
        year: date.getFullYear(),
        month: date.getMonth(),
      })
    }
  }

  const closeAdd = (): void => {
    setAddOpen(false)
    void ctx.store.instance.set(CALENDAR_WIDGET_STORE.add, null).catch(() => undefined)
  }

  return (
    <div className={cx(styles.widget, wide && styles.wide, stacked && styles.stacked)}>
      <section className={styles.calendarPanel}>
        <div className={styles.header}>
          <IconButton label="上个月" size="sm" onClick={() => shift(-1)}>
            <Icon name="nav.chevron-left" />
          </IconButton>
          <Text size="sm" strong className={styles.monthLabel}>
            {cursor.year}
            {" "}
            年
            {" "}
            {cursor.month + 1}
            {" "}
            月
          </Text>
          <IconButton label="下个月" size="sm" onClick={() => shift(1)}>
            <Icon name="nav.chevron-right" />
          </IconButton>
        </div>

        <div className={styles.weekdays}>
          {weekdays.map(day => (
            <Text key={day} size="sm" tone="muted" className={styles.weekday}>{day}</Text>
          ))}
        </div>

        <div className={styles.grid}>
          {cells.map((cell) => {
            const mark = marks.get(cell.key)
            const isToday = cell.key === today
            const isSelected = cell.key === selected
            return (
              <button
                key={cell.key}
                type="button"
                className={cx(
                  styles.cell,
                  !cell.current && styles.other,
                  isToday && styles.today,
                  isSelected && styles.selected,
                )}
                onClick={() => pick(cell.date, cell.key, cell.current)}
              >
                <span className={styles.day}>{cell.day}</span>
                {mark === undefined
                  ? null
                  : (
                      <span
                        className={cx(styles.dot, mark.color === null && styles.dotMuted)}
                        style={dotStyle(mark.color)}
                      />
                    )}
              </button>
            )
          })}
        </div>
      </section>

      {wide || stacked
        ? (
            <section className={styles.dayPanel}>
              <Text size="sm" strong>
                {selectedParts.month + 1}
                {" "}
                月
                {" "}
                {selectedParts.day}
                {" "}
                日
              </Text>
              <Scroll grow className={styles.dayScroll}>
                {dayItems.length === 0
                  ? <Text size="sm" tone="muted">无日程</Text>
                  : dayItems.map(item => (
                      <div key={item.id} className={styles.dayItem}>
                        <Checkbox
                          checked={item.done}
                          onChange={checked => todos.toggle(item.id, checked)}
                        />
                        <Text size="sm" truncate className={cx(styles.dayTitle, item.done && styles.dayDone)}>
                          {item.title}
                        </Text>
                        {item.time === null
                          ? null
                          : <Text size="sm" tone="muted">{item.time}</Text>}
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
                      </div>
                    ))}
              </Scroll>
            </section>
          )
        : null}

      {addOpen
        ? (
            <ItemDialog
              title="添加待办"
              initial={{
                title: "",
                listId: INBOX_ID,
                due: selected,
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
    </div>
  )
}
