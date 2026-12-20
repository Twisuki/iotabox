import { bridge } from "@/runtime/host/state"

const TEXT_INPUT_TYPES = new Set([
  "text",
  "search",
  "url",
  "tel",
  "password",
  "email",
])
const CONTENT_EDITABLE = "[contenteditable]:not([contenteditable=\"false\"])"

export interface EditableText {
  element: HTMLElement
  readonly: boolean
  selection: string
}

type Field = HTMLInputElement | HTMLTextAreaElement

/** 查找目标所在的可编辑元素并读取当前选中文本 */
export function editableOf(element: Element): EditableText | null {
  if (element instanceof HTMLInputElement) {
    if (!TEXT_INPUT_TYPES.has(element.type))
      return null
    return fieldOf(element)
  }

  if (element instanceof HTMLTextAreaElement)
    return fieldOf(element)

  const host = element.closest<HTMLElement>(CONTENT_EDITABLE)
  if (host === null)
    return null
  return {
    element: host,
    readonly: !host.isContentEditable,
    selection: window.getSelection()?.toString() ?? "",
  }
}

function fieldOf(element: Field): EditableText {
  const start = element.selectionStart ?? 0
  const end = element.selectionEnd ?? 0
  return {
    element,
    readonly: element.readOnly || element.disabled,
    selection: element.value.slice(start, end),
  }
}

function setValue(element: Field, value: string): void {
  const proto = element instanceof HTMLTextAreaElement
    ? HTMLTextAreaElement.prototype
    : HTMLInputElement.prototype
  Object.getOwnPropertyDescriptor(proto, "value")?.set?.call(element, value)
  element.dispatchEvent(new Event("input", { bubbles: true }))
}

function deleteSelection(edit: EditableText): void {
  const element = edit.element
  if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) {
    const start = element.selectionStart ?? 0
    const end = element.selectionEnd ?? 0
    setValue(element, element.value.slice(0, start) + element.value.slice(end))
    element.setSelectionRange(start, start)
    return
  }
  window.getSelection()?.deleteFromDocument()
}

/** 复制文本到系统剪贴板 */
export async function writeClipboard(text: string): Promise<void> {
  await bridge.clipboard.writeText(text)
}

/** 剪切可编辑元素的选区 */
export async function cutEditable(edit: EditableText): Promise<void> {
  await writeClipboard(edit.selection)
  deleteSelection(edit)
}

/** 把剪贴板文本粘贴到可编辑元素的选区 */
export async function pasteEditable(edit: EditableText): Promise<void> {
  const text = await bridge.clipboard.readText()
  const element = edit.element
  if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) {
    const start = element.selectionStart ?? element.value.length
    const end = element.selectionEnd ?? element.value.length
    const caret = start + text.length
    setValue(element, element.value.slice(0, start) + text + element.value.slice(end))
    element.focus()
    element.setSelectionRange(caret, caret)
    return
  }

  element.focus()
  const selection = window.getSelection()
  if (selection === null || selection.rangeCount === 0) {
    element.append(text)
    return
  }
  const range = selection.getRangeAt(0)
  range.deleteContents()
  range.insertNode(document.createTextNode(text))
  range.collapse(false)
}

/** 全选可编辑元素内容 */
export function selectAll(element: HTMLElement): void {
  if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) {
    element.focus()
    element.select()
    return
  }
  const range = document.createRange()
  range.selectNodeContents(element)
  const selection = window.getSelection()
  selection?.removeAllRanges()
  selection?.addRange(range)
}
