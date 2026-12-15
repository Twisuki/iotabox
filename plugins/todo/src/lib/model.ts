export const DATA_VERSION = 2
export const INBOX_ID = "inbox"
export const INBOX_NAME = "收集箱"
export const LIST_NAME_MAX = 20
export const MAX_ITEMS = 500
export const LIST_COLORS = [
  "red",
  "orange",
  "yellow",
  "green",
  "blue",
  "violet",
] as const

export type ListColor = (typeof LIST_COLORS)[number]

export interface TodoList {
  id: string
  name: string
  /** 色名, 取自 LIST_COLORS; null 表示无色点 */
  color: ListColor | null
}

export interface TodoItem {
  id: string
  /** 所属清单, 必填; 未知值归一化时落到 inbox */
  listId: string
  title: string
  done: boolean
  /** 到期日 YYYY-MM-DD; null 表示无日期 */
  due: string | null
  /** 到期时刻 HH:MM; null 表示全天 */
  time: string | null
  note: string
  /** 星标: 已收藏视图筛选 */
  star: boolean
  createdAt: number
  /** 完成时间; 未完成为 null */
  doneAt: number | null
}

export interface TodoData {
  version: typeof DATA_VERSION
  lists: TodoList[]
  items: TodoItem[]
}

export interface TodoInput {
  title: string
  listId?: string
  due?: string | null
  time?: string | null
  note?: string
  star?: boolean
}

export interface TodoPatch {
  title?: string
  listId?: string
  due?: string | null
  time?: string | null
  note?: string
  star?: boolean
}

export interface DayGroup {
  key: "overdue" | "today" | "upcoming" | "nodate" | "done"
  items: TodoItem[]
}

export interface ListGroup {
  list: TodoList
  items: TodoItem[]
}

export interface PlainGroups {
  active: TodoItem[]
  done: TodoItem[]
}

export interface TodoCounts {
  byList: Record<string, number>
  overdue: number
  today: number
  undone: number
  starred: number
}

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/
const TIME_PATTERN = /^(?:[01]\d|2[0-3]):[0-5]\d$/
const DAY_GROUP_ORDER: readonly DayGroup["key"][] = [
  "overdue",
  "today",
  "upcoming",
  "nodate",
  "done",
]

function defaultInbox(): TodoList {
  return {
    id: INBOX_ID,
    name: INBOX_NAME,
    color: null,
  }
}

function newId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
}

function normalizeDue(value: unknown): string | null {
  return typeof value === "string" && DATE_PATTERN.test(value)
    ? value
    : null
}

function normalizeTime(value: unknown): string | null {
  return typeof value === "string" && TIME_PATTERN.test(value)
    ? value
    : null
}

function normalizeColor(value: unknown): ListColor | null {
  return (LIST_COLORS as readonly unknown[]).includes(value)
    ? value as ListColor
    : null
}

function normalizeListName(value: unknown): string {
  if (typeof value !== "string")
    return ""
  return value.trim().slice(0, LIST_NAME_MAX)
}

function normalizeLists(value: unknown): TodoList[] {
  const lists: TodoList[] = []
  const seen = new Set<string>()

  if (Array.isArray(value)) {
    for (const entry of value) {
      if (typeof entry !== "object" || entry === null)
        continue

      const raw = entry as Record<string, unknown>
      const id = typeof raw.id === "string"
        ? raw.id.trim()
        : ""
      if (id === "" || seen.has(id))
        continue

      const name = id === INBOX_ID
        ? INBOX_NAME
        : normalizeListName(raw.name)
      if (name === "")
        continue

      seen.add(id)
      lists.push({
        id,
        name,
        color: normalizeColor(raw.color),
      })
    }
  }

  const inboxIndex = lists.findIndex(list => list.id === INBOX_ID)
  if (inboxIndex === -1) {
    lists.unshift(defaultInbox())
  }
  else if (inboxIndex > 0) {
    const [inbox] = lists.splice(inboxIndex, 1)
    if (inbox !== undefined)
      lists.unshift(inbox)
  }

  return lists
}

function normalizeItem(value: unknown, listIds: ReadonlySet<string>): TodoItem | null {
  if (typeof value !== "object" || value === null)
    return null

  const raw = value as Record<string, unknown>
  const id = typeof raw.id === "string"
    ? raw.id.trim()
    : ""
  const title = typeof raw.title === "string"
    ? raw.title.trim()
    : ""
  if (id === "" || title === "")
    return null

  const done = raw.done === true
  const listId = typeof raw.listId === "string" && listIds.has(raw.listId)
    ? raw.listId
    : INBOX_ID
  const due = normalizeDue(raw.due)

  return {
    id,
    listId,
    title,
    done,
    due,
    time: due === null
      ? null
      : normalizeTime(raw.time),
    note: typeof raw.note === "string"
      ? raw.note.trim()
      : "",
    star: raw.star === true,
    createdAt: typeof raw.createdAt === "number" && Number.isFinite(raw.createdAt)
      ? raw.createdAt
      : 0,
    doneAt: done && typeof raw.doneAt === "number" && Number.isFinite(raw.doneAt)
      ? raw.doneAt
      : null,
  }
}

function normalizeItems(value: unknown, listIds: ReadonlySet<string>): TodoItem[] {
  if (!Array.isArray(value))
    return []

  const items: TodoItem[] = []
  const seen = new Set<string>()
  for (const entry of value) {
    const item = normalizeItem(entry, listIds)
    if (item === null || seen.has(item.id))
      continue
    seen.add(item.id)
    items.push(item)
  }

  if (items.length <= MAX_ITEMS)
    return items

  const recent = new Set(
    [...items]
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, MAX_ITEMS)
      .map(item => item.id),
  )
  return items.filter(item => recent.has(item.id))
}

/** 读入时归一化: 丢弃残缺条目, 未知清单落 inbox, 补齐 inbox */
export function normalizeData(value: unknown): TodoData {
  const raw = typeof value === "object" && value !== null
    ? value as Record<string, unknown>
    : {}
  const lists = normalizeLists(raw.lists)
  const listIds = new Set(lists.map(list => list.id))

  return {
    version: DATA_VERSION,
    lists,
    items: normalizeItems(raw.items, listIds),
  }
}

function hasList(data: TodoData, id: string): boolean {
  return data.lists.some(list => list.id === id)
}

function validListId(data: TodoData, id: string | undefined): string {
  return id !== undefined && hasList(data, id)
    ? id
    : INBOX_ID
}

/** 构造条目, 默认值齐全; listId 由 addItem 校验 */
export function createItem(input: TodoInput): TodoItem {
  const due = normalizeDue(input.due)
  return {
    id: newId("t"),
    listId: input.listId ?? INBOX_ID,
    title: input.title.trim(),
    done: false,
    due,
    time: due === null
      ? null
      : normalizeTime(input.time),
    note: input.note?.trim() ?? "",
    star: input.star === true,
    createdAt: Date.now(),
    doneAt: null,
  }
}

export function addItem(data: TodoData, input: TodoInput): TodoData {
  const title = input.title.trim()
  if (title === "")
    return data

  const item = createItem({
    ...input,
    title,
    listId: validListId(data, input.listId),
  })
  return {
    ...data,
    items: [...data.items, item],
  }
}

export function patchItem(data: TodoData, id: string, patch: TodoPatch): TodoData {
  const target = data.items.find(item => item.id === id)
  if (target === undefined)
    return data

  const title = patch.title === undefined
    ? target.title
    : patch.title.trim()
  const listId = patch.listId === undefined
    ? target.listId
    : validListId(data, patch.listId)
  const due = patch.due === undefined
    ? target.due
    : normalizeDue(patch.due)
  let time = patch.time === undefined
    ? target.time
    : normalizeTime(patch.time)
  if (due === null)
    time = null

  return {
    ...data,
    items: data.items.map(item => (item.id === id
      ? {
          ...item,
          title: title === ""
            ? item.title
            : title,
          listId,
          due,
          time,
          note: patch.note === undefined
            ? item.note
            : patch.note.trim(),
          star: patch.star ?? item.star,
        }
      : item)),
  }
}

export function toggleItem(data: TodoData, id: string, done?: boolean): TodoData {
  const target = data.items.find(item => item.id === id)
  if (target === undefined)
    return data

  const next = done ?? !target.done
  if (next === target.done)
    return data

  const marked: TodoItem = {
    ...target,
    done: next,
    doneAt: next
      ? Date.now()
      : null,
  }
  const rest = data.items.filter(item => item.id !== id)
  if (!next) {
    return {
      ...data,
      items: [...rest, marked],
    }
  }

  const firstDone = rest.findIndex(item => item.done)
  const items = [...rest]
  items.splice(firstDone === -1
    ? items.length
    : firstDone, 0, marked)
  return { ...data, items }
}

export function removeItem(data: TodoData, id: string): TodoData {
  if (!data.items.some(item => item.id === id))
    return data

  return {
    ...data,
    items: data.items.filter(item => item.id !== id),
  }
}

/** 把条目挪到 beforeId 之前, beforeId 为 null 时放到末尾 */
export function moveItem(data: TodoData, id: string, beforeId: string | null): TodoData {
  const from = data.items.findIndex(item => item.id === id)
  if (from === -1)
    return data

  const item = data.items[from]
  if (item === undefined)
    return data

  const rest = data.items.filter(entry => entry.id !== id)
  const target = beforeId === null
    ? rest.length
    : rest.findIndex(entry => entry.id === beforeId)
  if (target === -1 || target === from)
    return data

  const items = [...rest]
  items.splice(target, 0, item)
  return { ...data, items }
}

export function clearDone(data: TodoData, listId?: string): TodoData {
  const items = data.items.filter(item => !(item.done && (listId === undefined || item.listId === listId)))
  if (items.length === data.items.length)
    return data
  return { ...data, items }
}

function listNameTaken(lists: readonly TodoList[], name: string, exceptId?: string): boolean {
  return lists.some(list => list.id !== exceptId && list.name === name)
}

export function addList(data: TodoData, name: string, color: ListColor | null = null): TodoData {
  const trimmed = normalizeListName(name)
  if (trimmed === "" || listNameTaken(data.lists, trimmed))
    return data

  return {
    ...data,
    lists: [
      ...data.lists,
      {
        id: newId("l"),
        name: trimmed,
        color: normalizeColor(color),
      },
    ],
  }
}

export function renameList(data: TodoData, id: string, name: string): TodoData {
  if (id === INBOX_ID || !hasList(data, id))
    return data

  const trimmed = normalizeListName(name)
  if (trimmed === "" || listNameTaken(data.lists, trimmed, id))
    return data

  return {
    ...data,
    lists: data.lists.map(list => (list.id === id
      ? { ...list, name: trimmed }
      : list)),
  }
}

export function setListColor(data: TodoData, id: string, color: ListColor | null): TodoData {
  if (!hasList(data, id))
    return data

  const next = normalizeColor(color)
  if (next === (data.lists.find(list => list.id === id)?.color ?? null))
    return data

  return {
    ...data,
    lists: data.lists.map(list => (list.id === id
      ? { ...list, color: next }
      : list)),
  }
}

export function removeList(data: TodoData, id: string): TodoData {
  if (id === INBOX_ID || !hasList(data, id))
    return data

  return {
    ...data,
    lists: data.lists.filter(list => list.id !== id),
    items: data.items.map(item => (item.listId === id
      ? { ...item, listId: INBOX_ID }
      : item)),
  }
}

/** 本地日历日的 YYYY-MM-DD */
export function dateKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${date.getFullYear()}-${month}-${day}`
}

function compareItems(a: TodoItem, b: TodoItem): number {
  if (a.done !== b.done) {
    return a.done
      ? 1
      : -1
  }
  if (a.star !== b.star) {
    return a.star
      ? -1
      : 1
  }
  if (a.done)
    return (b.doneAt ?? 0) - (a.doneAt ?? 0)

  const aDated = a.due !== null
  const bDated = b.due !== null
  if (aDated !== bDated) {
    return aDated
      ? -1
      : 1
  }
  if (aDated && bDated) {
    const byDue = (a.due ?? "").localeCompare(b.due ?? "")
    if (byDue !== 0)
      return byDue
    const byTime = (a.time ?? "").localeCompare(b.time ?? "")
    if (byTime !== 0)
      return byTime
  }
  return b.createdAt - a.createdAt
}

/** 未完成在前, 有日期按 due + time 升序, 无日期按创建时间倒序, 已完成最后; 星标同组置顶 */
export function sortItems(items: readonly TodoItem[]): TodoItem[] {
  return [...items].sort(compareItems)
}

/** 管理页的平铺顺序: 未完成与已完成都保持数组顺序 (拖拽排序) */
export function plainGroups(items: readonly TodoItem[]): PlainGroups {
  return {
    active: items.filter(item => !item.done),
    done: items.filter(item => item.done),
  }
}

export function groupByDay(items: readonly TodoItem[], today: string): DayGroup[] {
  const buckets: Record<DayGroup["key"], TodoItem[]> = {
    overdue: [],
    today: [],
    upcoming: [],
    nodate: [],
    done: [],
  }

  for (const item of items) {
    if (item.done) {
      buckets.done.push(item)
      continue
    }
    if (item.due === null)
      buckets.nodate.push(item)
    else if (item.due < today)
      buckets.overdue.push(item)
    else if (item.due === today)
      buckets.today.push(item)
    else
      buckets.upcoming.push(item)
  }

  return DAY_GROUP_ORDER.map(key => ({
    key,
    items: sortItems(buckets[key]),
  }))
}

export function groupByList(items: readonly TodoItem[], lists: readonly TodoList[]): ListGroup[] {
  return lists.map(list => ({
    list,
    items: sortItems(items.filter(item => item.listId === list.id)),
  }))
}

export function itemsOfDay(items: readonly TodoItem[], day: string): TodoItem[] {
  return sortItems(items.filter(item => item.due === day))
}

export function countsOf(items: readonly TodoItem[], today: string = dateKey(new Date())): TodoCounts {
  const byList: Record<string, number> = {}
  let overdue = 0
  let dueToday = 0
  let undone = 0
  let starred = 0

  for (const item of items) {
    if (item.done)
      continue
    undone += 1
    if (item.star)
      starred += 1
    byList[item.listId] = (byList[item.listId] ?? 0) + 1
    if (item.due !== null && item.due < today)
      overdue += 1
    else if (item.due === today)
      dueToday += 1
  }

  return {
    byList,
    overdue,
    today: dueToday,
    undone,
    starred,
  }
}
