import type { ReactNode } from "react"
import type { DragEndEvent } from "@/lib/dnd"
import type { TabView } from "@/stores/workbench"
import { Icon } from "@iotabox/icons"
import { cx, IconButton, Scroll, Text } from "@iotabox/ui"
import { useRef } from "react"
import { PluginIcon } from "@/components/plugin-icon"
import { useWorkbench } from "@/hooks/workbench"
import { closestCenter, CSS, DndContext, restrictToVerticalAxis, SortableContext, useListSensors, useSortable, verticalListSortingStrategy } from "@/lib/dnd"
import { openPage } from "@/runtime/host"
import styles from "./tab-bar.module.css"

function SortableTabItem({ tab, active, collapsed, onSelect, onClose }: Readonly<{
  tab: TabView
  active: boolean
  collapsed: boolean
  onSelect: () => void
  onClose: () => void
}>): ReactNode {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: tab.id })

  return (
    <div
      ref={setNodeRef}
      data-tab-id={tab.id}
      className={cx(styles.item, active && styles.active, isDragging && styles.dragging)}
      style={{
        transform: CSS.Translate.toString(transform),
        transition,
      }}
      {...attributes}
      {...listeners}
    >
      <button className={styles.label} type="button" title={tab.title} onClick={onSelect}>
        <PluginIcon
          pluginId={tab.kind === "plugin"
            ? tab.pluginId
            : undefined}
          name={tab.icon}
          className={styles.icon}
        />
        {collapsed
          ? null
          : (
              <>
                <Text truncate>{tab.title}</Text>
                {tab.badge === null
                  ? null
                  : <span className={styles.badge}>{tab.badge}</span>}
              </>
            )}
      </button>
      {collapsed
        ? null
        : (
            <span
              className={styles.closeWrap}
              onPointerDown={event => event.stopPropagation()}
            >
              <IconButton
                label="关闭标签"
                size="sm"
                className={styles.close}
                onClick={onClose}
              >
                <Icon name="action.close" />
              </IconButton>
            </span>
          )}
    </div>
  )
}

export function TabBar({ className }: Readonly<{ className?: string }>): ReactNode {
  const { tabs, activeTabId, sidebarCollapsed, select, close, moveTab } = useWorkbench()
  const sensors = useListSensors()
  const suppressClickRef = useRef(false)

  function suppressClick(): void {
    suppressClickRef.current = true
    window.setTimeout(() => {
      suppressClickRef.current = false
    }, 0)
  }

  function handleDragEnd(event: DragEndEvent): void {
    suppressClick()
    const { active, over } = event
    if (over === null || active.id === over.id)
      return
    const target = tabs.findIndex(tab => tab.id === over.id)
    if (target < 0)
      return
    moveTab(String(active.id), target)
  }

  return (
    <aside
      className={cx(styles.sidebar, className)}
      onClickCapture={(event) => {
        if (!suppressClickRef.current)
          return
        suppressClickRef.current = false
        event.preventDefault()
        event.stopPropagation()
      }}
    >
      <Scroll grow className={styles.bar}>
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          modifiers={[restrictToVerticalAxis]}
          onDragEnd={handleDragEnd}
          onDragCancel={suppressClick}
        >
          <SortableContext items={tabs.map(tab => tab.id)} strategy={verticalListSortingStrategy}>
            {tabs.map(tab => (
              <SortableTabItem
                key={tab.id}
                tab={tab}
                active={tab.id === activeTabId}
                collapsed={sidebarCollapsed}
                onSelect={() => select(tab.id)}
                onClose={() => close(tab.id)}
              />
            ))}
          </SortableContext>
        </DndContext>
      </Scroll>

      <button
        className={styles.newTab}
        type="button"
        title="新标签页"
        onClick={() => openPage("new-tab")}
      >
        <Icon name="action.plus" className={styles.newTabIcon} />
        {sidebarCollapsed
          ? null
          : <Text truncate>新标签页</Text>}
      </button>
    </aside>
  )
}
