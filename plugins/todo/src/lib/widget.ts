/** 待办小组件在实例 store 里的键 */
export const LIST_WIDGET_STORE = {
  add: "todo-widget/add",
  picker: "todo-widget/picker",
  filter: "todo-widget/filter",
} as const

export const CALENDAR_WIDGET_STORE = {
  add: "todo-widget/calendar-add",
  selected: "todo-widget/calendar-selected",
} as const
