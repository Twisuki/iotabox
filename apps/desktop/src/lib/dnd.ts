import { KeyboardSensor, PointerSensor, useSensor, useSensors } from "@dnd-kit/core"
import { sortableKeyboardCoordinates } from "@dnd-kit/sortable"

export type { CollisionDetection, DragCancelEvent, DragEndEvent, DragOverEvent, DragStartEvent } from "@dnd-kit/core"
export { closestCenter, DndContext, PointerSensor, pointerWithin, useDraggable, useDroppable, useSensor, useSensors } from "@dnd-kit/core"
export { restrictToParentElement, restrictToVerticalAxis } from "@dnd-kit/modifiers"
export { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable"
export { CSS } from "@dnd-kit/utilities"

/** 仅指针传感器, 用于不需要键盘拖拽的网格 */
export function usePointerSensors(activationDistance = 4) {
  return useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: activationDistance },
    }),
  )
}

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
