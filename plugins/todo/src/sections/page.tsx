import type { ReactNode } from "react"
import type { DragEndEvent } from "../lib/dnd"
import type { ListColor, TodoCounts, TodoData, TodoInput, TodoPatch } from "../lib/model"
import { Icon } from "@iotabox/icons"
import { cx, Empty, Flex, IconButton, Input, Popover, Scroll, Text } from "@iotabox/ui"
import { useState } from "react"
import { DateInput } from "../components/date-input"
import { ItemRow } from "../components/item-row"
import { ColorDot } from "../components/list-color"
import { ListDialog } from "../components/list-dialog"
import { arrayMove, closestCenter, DndContext, restrictToVerticalAxis, SortableContext, useListSensors, verticalListSortingStrategy } from "../lib/dnd"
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

export function PageSection({ data, counts, selected, today, onSelect, onAdd, onPatch, onToggle, onMove, onRemove, onAddList, onRenameList, onSetListColor, onRemoveList }: Readonly<PageSectionProps>): ReactNode {
  const [draftTitle, setDraftTitle] = useState("")
  const [draftDue, setDraftDue] = useState("")
  const [doneOpen, setDoneOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)
  const [creatingList, setCreatingList] = useState(false)
  const [renaming, setRenaming] = useState(false)
  const sensors = useListSensors()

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

  function handleDragEnd(event: DragEndEvent): void {
    const { active, over } = event
    if (over === null || active.id === over.id)
      return
    const done = active.data.current?.done === true
    if ((over.data.current?.done === true) !== done)
      return
    const source = (done ? groups.done : groups.active).map(item => item.id)
    const oldIndex = source.indexOf(String(active.id))
    const newIndex = source.indexOf(String(over.id))
    if (oldIndex < 0 || newIndex < 0)
      return
    const next = arrayMove(source, oldIndex, newIndex)
    const index = next.indexOf(String(active.id))
    onMove(String(active.id), next[index + 1] ?? null)
  }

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

      <Scroll grow className={styles.body}>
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
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                modifiers={[restrictToVerticalAxis]}
                onDragEnd={handleDragEnd}
              >
                {groups.active.length === 0
                  ? null
                  : (
                      <SortableContext items={groups.active.map(item => item.id)} strategy={verticalListSortingStrategy}>
                        <ul className={styles.list}>
                          {groups.active.map(item => (
                            <ItemRow
                              key={item.id}
                              item={item}
                              lists={data.lists}
                              today={today}
                              onPatch={patch => onPatch(item.id, patch)}
                              onToggle={done => onToggle(item.id, done)}
                              onRemove={() => onRemove(item.id)}
                            />
                          ))}
                        </ul>
                      </SortableContext>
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
                              <SortableContext items={groups.done.map(item => item.id)} strategy={verticalListSortingStrategy}>
                                <ul className={styles.list}>
                                  {groups.done.map(item => (
                                    <ItemRow
                                      key={item.id}
                                      item={item}
                                      lists={data.lists}
                                      today={today}
                                      onPatch={patch => onPatch(item.id, patch)}
                                      onToggle={done => onToggle(item.id, done)}
                                      onRemove={() => onRemove(item.id)}
                                    />
                                  ))}
                                </ul>
                              </SortableContext>
                            )
                          : null}
                      </section>
                    )}
              </DndContext>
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
