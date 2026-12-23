const EDITABLE_SELECTOR = "input, textarea, [contenteditable]"
const TEXT_INPUT_TYPES = new Set([
  "text",
  "search",
  "url",
  "tel",
  "password",
  "email",
])
const CONTENT_EDITABLE = "[contenteditable]:not([contenteditable=\"false\"])"

interface EditableText {
  element: HTMLElement
  readonly: boolean
  selection: string
}

interface MenuItem {
  label: string
  disabled?: boolean
  run: () => void
}

type Field = HTMLInputElement | HTMLTextAreaElement

function editableField(element: Field): EditableText {
  const start = element.selectionStart ?? 0
  const end = element.selectionEnd ?? 0
  return {
    element,
    readonly: element.readOnly || element.disabled,
    selection: element.value.slice(start, end),
  }
}

function editableOf(element: Element): EditableText | null {
  if (element instanceof HTMLInputElement) {
    if (!TEXT_INPUT_TYPES.has(element.type))
      return null
    return editableField(element)
  }
  if (element instanceof HTMLTextAreaElement)
    return editableField(element)
  const host = element.closest<HTMLElement>(CONTENT_EDITABLE)
  if (host === null)
    return null
  return {
    element: host,
    readonly: !host.isContentEditable,
    selection: window.getSelection()?.toString() ?? "",
  }
}

function isSelectable(element: Element): boolean {
  for (let node: Element | null = element; node !== null; node = node.parentElement) {
    const value = getComputedStyle(node).getPropertyValue("user-select")
    if (value === "text" || value === "all")
      return true
    if (value === "none")
      return false
  }
  return false
}

function setFieldValue(element: Field, value: string): void {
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
    setFieldValue(element, element.value.slice(0, start) + element.value.slice(end))
    element.setSelectionRange(start, start)
    return
  }
  window.getSelection()?.deleteFromDocument()
}

function pasteInto(edit: EditableText, text: string): void {
  const element = edit.element
  if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) {
    const start = element.selectionStart ?? element.value.length
    const end = element.selectionEnd ?? element.value.length
    const caret = start + text.length
    setFieldValue(element, element.value.slice(0, start) + text + element.value.slice(end))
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

function selectAll(element: HTMLElement): void {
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

function writeClipboard(text: string): Promise<void> {
  return navigator.clipboard.writeText(text)
}

function readClipboard(): Promise<string> {
  return navigator.clipboard.readText()
}

let menu: HTMLDivElement | null = null
let cleanupMenu: (() => void) | null = null

function closeMenu(): void {
  cleanupMenu?.()
  cleanupMenu = null
  menu?.remove()
  menu = null
}

function showMenu(x: number, y: number, items: MenuItem[]): void {
  closeMenu()
  const panel = document.createElement("div")
  panel.className = "iotabox-sandbox-menu"
  for (const item of items) {
    const button = document.createElement("button")
    button.type = "button"
    button.textContent = item.label
    button.disabled = item.disabled === true
    button.addEventListener("click", () => {
      closeMenu()
      item.run()
    })
    panel.appendChild(button)
  }
  document.body.appendChild(panel)
  const rect = panel.getBoundingClientRect()
  panel.style.left = `${Math.min(Math.max(x, 8), Math.max(8, window.innerWidth - rect.width - 8))}px`
  panel.style.top = `${Math.min(Math.max(y, 8), Math.max(8, window.innerHeight - rect.height - 8))}px`
  menu = panel

  const onPointerDown = (event: PointerEvent): void => {
    if (panel.contains(event.target as Node))
      return
    closeMenu()
  }
  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === "Escape")
      closeMenu()
  }
  const onDismiss = (): void => {
    closeMenu()
  }
  document.addEventListener("pointerdown", onPointerDown, true)
  document.addEventListener("keydown", onKeyDown, true)
  window.addEventListener("blur", onDismiss)
  window.addEventListener("resize", onDismiss)
  window.addEventListener("scroll", onDismiss, true)
  cleanupMenu = () => {
    document.removeEventListener("pointerdown", onPointerDown, true)
    document.removeEventListener("keydown", onKeyDown, true)
    window.removeEventListener("blur", onDismiss)
    window.removeEventListener("resize", onDismiss)
    window.removeEventListener("scroll", onDismiss, true)
  }
}

function editableItems(edit: EditableText): MenuItem[] {
  const hasSelection = edit.selection.length > 0
  return [
    {
      label: "剪切",
      disabled: edit.readonly || !hasSelection,
      run: () => {
        void writeClipboard(edit.selection).then(() => {
          deleteSelection(edit)
        }).catch(() => undefined)
      },
    },
    {
      label: "复制",
      disabled: !hasSelection,
      run: () => {
        void writeClipboard(edit.selection).catch(() => undefined)
      },
    },
    {
      label: "粘贴",
      disabled: edit.readonly,
      run: () => {
        void readClipboard().then(text => pasteInto(edit, text)).catch(() => undefined)
      },
    },
    {
      label: "全选",
      run: () => {
        selectAll(edit.element)
      },
    },
  ]
}

/** 安装 iframe 内的选中/拖拽限制, 发布构建接管右键菜单为自建菜单 */
export function installIframeNativeBehaviors(production: boolean): void {
  document.addEventListener("dragstart", (event) => {
    const target = event.target
    if (!(target instanceof Element) || target.closest(EDITABLE_SELECTOR) === null)
      event.preventDefault()
  })

  if (!production)
    return

  document.addEventListener("contextmenu", (event) => {
    const target = event.target instanceof Element
      ? event.target
      : null
    if (target === null)
      return
    if (target.closest("[data-native-menu]") !== null)
      return
    event.preventDefault()
    closeMenu()

    const edit = editableOf(target)
    if (edit !== null) {
      showMenu(event.clientX, event.clientY, editableItems(edit))
      return
    }
    if (!isSelectable(target))
      return
    const selection = window.getSelection()?.toString() ?? ""
    showMenu(event.clientX, event.clientY, [
      {
        label: "复制",
        disabled: selection.length === 0,
        run: () => {
          void writeClipboard(selection).catch(() => undefined)
        },
      },
    ])
  }, true)
}
