import type { ReactNode, PointerEvent as ReactPointerEvent } from "react"
import type { ListColor, TodoCounts, TodoData, TodoInput, TodoPatch } from "../lib/model"
import { Icon } from "@iotabox/icons"
import { cx, Empty, Flex, IconButton, Input, Popover, Scroll, Text } from "@iotabox/ui"
import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { DateInput } from "../components/date-input"
import { ItemRow } from "../components/item-row"
import { ColorDot } from "../components/list-color"
import { ListDialog } from "../components/list-dialog"
import { INBOX_ID, INBOX_NAME, plainGroups } from "../lib/model"
import { ListMenu, STARRED_VIEW } from "./lists"
import styles from "./page.module.css"

export interface PageSectionProps {
  data: TodoData
  counts: TodoCounts
  selected: string
  today: string
  onSelect: (id: string) => void
  onAdd: (input: TodoInput) => void
  onPatch: (id: string, patch: TodoPatch) => void
  onToggle: (id: string, done?: boolean) => void
  onMove: (id: string, beforeId: string | null) => void
  onRemove: (id: string) => void
  onAddList: (name: string, color: ListColor | null) => void
  onRenameList: (id: string, name: string) => void
  onSetListColor: (id: string, color: ListColor | null) => void
  onRemoveList: (id: string) => void
}

interface DragState {
  id: string
  ids: string[]
  done: boolean
}

function captureRects(root: HTMLElement | null): Map<string, DOMRect> {
  const rects = new Map<string, DOMRect>()
  for (const node of root?.querySelectorAll<HTMLElement>("[data-item-id]") ?? []) {
    const id = node.dataset.itemId
    if (id !== undefined)
      rects.set(id, node.getBoundingClientRect())
  }
  return rects
}

export function PageSection({ data, counts, selected, today, onSelect, onAdd, onPatch, onToggle, onMove, onRemove, onAddList, onRenameList, onSetListColor, onRemoveList }: Readonly<PageSectionProps>): ReactNode {
  const [draftTitle, setDraftTitle] = useState("")
  const [draftDue, setDraftDue] = useState("")
  const [doneOpen, setDoneOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)
  const [creatingList, setCreatingList] = useState(false)
  const [renaming, setRenaming] = useState(false)
  const [dragId, setDragId] = useState<string | null>(null)
  const [previewIds, setPreviewIds] = useState<string[] | null>(null)

  const bodyRef = useRef<HTMLDivElement>(null)
  const activeListRef = useRef<HTMLUListElement>(null)
  const doneListRef = useRef<HTMLUListElement>(null)
  const dragRef = useRef<DragState | null>(null)
  const detachRef = useRef<(() => void) | null>(null)
  const flipRef = useRef<Map<string, DOMRect> | null>(null)

  const starred = selected === STARRED_VIEW
  const activeList = starred
    ? null
    : data.lists.find(list => list.id === selected) ?? null
  const title = starred
    ? "已收藏"
    : (activeList?.name ?? INBOX_NAME)
  const visible = starred
    ? data.items.filter(item => item.star)
    : data.items.filter(item => item.listId === selected)
  const groups = plainGroups(visible)
  const orderMap = previewIds === null
    ? null
    : new Map(previewIds.map((id, index) => [id, index]))
  const activeItems = orderMap === null
    ? groups.active
    : [...groups.active].sort((a, b) => (orderMap.get(a.id) ?? 0) - (orderMap.get(b.id) ?? 0))
  const doneItems = orderMap === null
    ? groups.done
    : [...groups.done].sort((a, b) => (orderMap.get(a.id) ?? 0) - (orderMap.get(b.id) ?? 0))
  const addListId = starred
    ? INBOX_ID
    : selected

  const submit = (): void => {
    if (draftTitle.trim() === "")
      return
    onAdd({
      title: draftTitle,
      listId: addListId,
      due: draftDue === ""
        ? null
        : draftDue,
    })
    setDraftTitle("")
  }

  function track(y: number): void {
    const current = dragRef.current
    const list = current?.done === true
      ? doneListRef.current
      : activeListRef.current
    if (current === null || list === null)
      return

    const nodes = [
      ...list.querySelectorAll<HTMLElement>("[data-item-id]"),
    ]
    let insert = nodes.length
    for (const [index, node] of nodes.entries()) {
      const rect = node.getBoundingClientRect()
      if (y < rect.top + rect.height / 2) {
        insert = index
        break
      }
    }

    const from = current.ids.indexOf(current.id)
    if (from === -1)
      return
    if (from < insert)
      insert -= 1
    if (insert === from)
      return

    const next = [...current.ids]
    next.splice(from, 1)
    next.splice(insert, 0, current.id)
    current.ids = next
    flipRef.current = captureRects(bodyRef.current)
    setPreviewIds(next)
  }

  function endDrag(): void {
    detachRef.current?.()
    detachRef.current = null
    const current = dragRef.current
    dragRef.current = null
    setDragId(null)
    setPreviewIds(null)
    if (current === null)
      return

    const index = current.ids.indexOf(current.id)
    if (index === -1)
      return
    const nextId = current.ids[index + 1] ?? null
    onMove(current.id, nextId)
  }

  function startDrag(event: ReactPointerEvent<HTMLElement>, id: string, done: boolean): void {
    if (event.button !== 0)
      return
    event.preventDefault()

    const source = done
      ? groups.done
      : groups.active
    const current: DragState = {
      id,
      ids: source.map(item => item.id),
      done,
    }
    dragRef.current = current
    setDragId(id)
    setPreviewIds(current.ids)

    const handleMove = (move: globalThis.PointerEvent): void => {
      track(move.clientY)
    }
    window.addEventListener("pointermove", handleMove)
    window.addEventListener("pointerup", endDrag, { once: true })
    window.addEventListener("pointercancel", endDrag, { once: true })
    detachRef.current = () => {
      window.removeEventListener("pointermove", handleMove)
      window.removeEventListener("pointerup", endDrag)
      window.removeEventListener("pointercancel", endDrag)
    }
  }

  useLayoutEffect(() => {
    const before = flipRef.current
    if (before === null)
      return

    flipRef.current = null
    for (const node of bodyRef.current?.querySelectorAll<HTMLElement>("[data-item-id]") ?? []) {
      const id = node.dataset.itemId ?? ""
      const previous = before.get(id)
      if (previous === undefined)
        continue

      const next = node.getBoundingClientRect()
      const dy = previous.top - next.top
      if (dy === 0)
        continue

      node.animate([
        { transform: `translateY(${dy}px)` },
        { transform: "none" },
      ], {
        duration: 180,
        easing: "ease",
      })
    }
  })

  useEffect(() => () => {
    detachRef.current?.()
  }, [])

  return (
    <section className={styles.section}>
      <header className={styles.header}>
        <Popover
          open={menuOpen}
          onOpenChange={setMenuOpen}
          align="start"
          width={220}
          trigger={(
            <button className={styles.trigger} type="button" title={title}>
              {starred
                ? <Icon name="action.star" className={styles.triggerIcon} />
                : <ColorDot color={activeList?.color ?? null} />}
              <Text strong truncate className={styles.triggerTitle}>{title}</Text>
              <Icon name="nav.chevron-down" className={styles.triggerCaret} />
            </button>
          )}
        >
          <ListMenu
            lists={data.lists}
            counts={counts}
            selected={selected}
            onSelect={(id) => {
              setMenuOpen(false)
              onSelect(id)
            }}
            onCreate={() => {
              setMenuOpen(false)
              setCreatingList(true)
            }}
          />
        </Popover>

        <span className={styles.spacer} />

        {activeList === null
          ? null
          : (
              <Popover
                open={moreOpen}
                onOpenChange={setMoreOpen}
                align="end"
                width={160}
                trigger={(
                  <IconButton label="更多">
                    <Icon name="action.dots" />
                  </IconButton>
                )}
              >
                <div className={styles.menu}>
                  <button
                    type="button"
                    className={styles.menuItem}
                    onClick={() => {
                      setMoreOpen(false)
                      setRenaming(true)
                    }}
                  >
                    编辑清单
                  </button>
                  <button
                    type="button"
                    className={cx(styles.menuItem, styles.menuDanger)}
                    disabled={activeList.id === INBOX_ID}
                    onClick={() => {
                      setMoreOpen(false)
                      onRemoveList(activeList.id)
                    }}
                  >
                    删除清单
                  </button>
                </div>
              </Popover>
            )}
      </header>

      <Scroll grow className={styles.body} ref={bodyRef}>
        {visible.length === 0
          ? (
              <Flex align="center" justify="center" className={styles.empty}>
                <Empty
                  title={starred
                    ? "没有已收藏的待办"
                    : "没有待办"}
                  description={starred
                    ? "给待办点亮星标后会出现在这里"
                    : "在下方输入框记下第一条"}
                />
              </Flex>
            )
          : (
              <>
                {activeItems.length === 0
                  ? null
                  : (
                      <ul className={styles.list} ref={activeListRef}>
                        {activeItems.map(item => (
                          <ItemRow
                            key={item.id}
                            item={item}
                            lists={data.lists}
                            today={today}
                            dragging={dragId === item.id}
                            onPatch={patch => onPatch(item.id, patch)}
                            onToggle={done => onToggle(item.id, done)}
                            onRemove={() => onRemove(item.id)}
                            onDragStart={event => startDrag(event, item.id, false)}
                          />
                        ))}
                      </ul>
                    )}

                {groups.done.length === 0
                  ? null
                  : (
                      <section className={styles.doneGroup}>
                        <button
                          className={styles.groupToggle}
                          type="button"
                          onClick={() => setDoneOpen(!doneOpen)}
                        >
                          <Icon name="nav.chevron-right" className={cx(styles.chevron, doneOpen && styles.chevronOpen)} />
                          <Text size="sm" strong>已完成</Text>
                          <Text size="sm" tone="muted">{groups.done.length}</Text>
                        </button>

                        {doneOpen
                          ? (
                              <ul className={styles.list} ref={doneListRef}>
                                {doneItems.map(item => (
                                  <ItemRow
                                    key={item.id}
                                    item={item}
                                    lists={data.lists}
                                    today={today}
                                    dragging={dragId === item.id}
                                    onPatch={patch => onPatch(item.id, patch)}
                                    onToggle={done => onToggle(item.id, done)}
                                    onRemove={() => onRemove(item.id)}
                                    onDragStart={event => startDrag(event, item.id, true)}
                                  />
                                ))}
                              </ul>
                            )
                          : null}
                      </section>
                    )}
              </>
            )}
      </Scroll>

      <div className={styles.addBar}>
        <Input
          value={draftTitle}
          placeholder="添加待办…"
          onChange={setDraftTitle}
          onKeyDown={(key) => {
            if (key === "Enter")
              submit()
          }}
        />
        <div className={styles.addDate}>
          <DateInput value={draftDue} label="到期日" onChange={setDraftDue} />
        </div>
        <IconButton
          className={styles.addButton}
          label="添加"
          variant="solid"
          color="primary"
          disabled={draftTitle.trim() === ""}
          onClick={submit}
        >
          <Icon name="action.plus" />
        </IconButton>
      </div>

      {creatingList
        ? (
            <ListDialog
              open
              title="新建清单"
              initialName=""
              initialColor={null}
              confirmText="创建"
              onCancel={() => setCreatingList(false)}
              onConfirm={(name, color) => {
                onAddList(name, color)
                setCreatingList(false)
              }}
            />
          )
        : null}

      {activeList === null || !renaming
        ? null
        : (
            <ListDialog
              open
              title="编辑清单"
              initialName={activeList.name}
              initialColor={activeList.color}
              confirmText="保存"
              nameDisabled={activeList.id === INBOX_ID}
              onCancel={() => setRenaming(false)}
              onConfirm={(name, color) => {
                if (activeList.id !== INBOX_ID)
                  onRenameList(activeList.id, name)
                if (color !== activeList.color)
                  onSetListColor(activeList.id, color)
                setRenaming(false)
              }}
            />
          )}
    </section>
  )
}
