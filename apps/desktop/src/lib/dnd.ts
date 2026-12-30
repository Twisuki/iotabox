import { KeyboardSensor, PointerSensor, useSensor, useSensors } from "@dnd-kit/core"
import { sortableKeyboardCoordinates } from "@dnd-kit/sortable"

export type { DragCancelEvent, DragEndEvent, DragStartEvent } from "@dnd-kit/core"
export { closestCenter, DndContext } from "@dnd-kit/core"
export { restrictToParentElement, restrictToVerticalAxis } from "@dnd-kit/modifiers"
export { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable"
export { CSS } from "@dnd-kit/utilities"

/** 通用列表拖拽传感器: 4px 阈值避免点击误触, 支持键盘排序 */
export function useListSensors(activationDistance = 4) {
  return useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: activationDistance },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  )
}
