import type { ContextMenuItem } from "@iotabox/ui"
import type { EditableText } from "@/runtime/clipboard"
import { useCallback, useEffect, useState } from "react"
import { cutEditable, editableOf, pasteEditable, selectAll, writeClipboard } from "@/runtime/clipboard"

interface TextMenuState {
  x: number
  y: number
  items: ContextMenuItem[]
}

function editableItems(edit: EditableText): ContextMenuItem[] {
  const hasSelection = edit.selection.length > 0
  return [
    {
      id: "cut",
      label: "剪切",
      disabled: edit.readonly || !hasSelection,
      onSelect: () => {
        void cutEditable(edit).catch(() => undefined)
      },
    },
    {
      id: "copy",
      label: "复制",
      disabled: !hasSelection,
      onSelect: () => {
        void writeClipboard(edit.selection).catch(() => undefined)
      },
    },
    {
      id: "paste",
      label: "粘贴",
      disabled: edit.readonly,
      onSelect: () => {
        void pasteEditable(edit).catch(() => undefined)
      },
    },
    { id: "separator", separator: true },
    {
      id: "select-all",
      label: "全选",
      onSelect: () => selectAll(edit.element),
    },
  ]
}

function selectableItems(selection: string): ContextMenuItem[] {
  return [
    {
      id: "copy",
      label: "复制",
      disabled: selection.length === 0,
      onSelect: () => {
        void writeClipboard(selection).catch(() => undefined)
      },
    },
  ]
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

/** 发布构建的文本右键菜单: 可编辑元素给出编辑项, 可选中区域给出复制 */
export function useTextMenu(): { menu: TextMenuState | null, close: () => void } {
  const [menu, setMenu] = useState<TextMenuState | null>(null)

  useEffect(() => {
    if (!import.meta.env.PROD)
      return

    const onContextMenu = (event: MouseEvent): void => {
      const target = event.target instanceof Element
        ? event.target
        : event.target instanceof Node
          ? event.target.parentElement
          : null
      if (target === null)
        return

      const edit = editableOf(target)
      if (edit !== null) {
        event.preventDefault()
        setMenu({
          x: event.clientX,
          y: event.clientY,
          items: editableItems(edit),
        })
        return
      }

      if (!isSelectable(target))
        return
      event.preventDefault()
      const selection = window.getSelection()?.toString() ?? ""
      setMenu({
        x: event.clientX,
        y: event.clientY,
        items: selectableItems(selection),
      })
    }

    document.addEventListener("contextmenu", onContextMenu, true)
    return () => document.removeEventListener("contextmenu", onContextMenu, true)
  }, [])

  const close = useCallback(() => {
    setMenu(null)
  }, [])

  return { menu, close }
}
