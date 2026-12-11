import type { KeyboardSettings } from "@iotabox/types"
import { createBridge } from "@iotabox/bridge"
import { DEFAULT_KEYBOARD } from "@iotabox/types"
import { log } from "@/logger"
import { useWorkbenchStore } from "@/stores/workbench"

const bridge = createBridge()

const MODIFIERS = ["Ctrl", "Alt", "Shift", "Win"] as const
const MODIFIER_KEYS = new Set(["Control", "Alt", "Shift", "Meta"])
const NAMED_KEYS = [
  "Tab",
  "Escape",
  "Enter",
  "Backspace",
  "Delete",
  "Insert",
  "Home",
  "End",
  "PageUp",
  "PageDown",
]
const KEY_ALIASES: Record<string, string> = {
  " ": "Space",
  "ArrowUp": "Up",
  "ArrowDown": "Down",
  "ArrowLeft": "Left",
  "ArrowRight": "Right",
}

export interface KeyEventLike {
  key: string
  ctrlKey: boolean
  altKey: boolean
  shiftKey: boolean
  metaKey: boolean
}

export interface KeyboardActions {
  closeTab: (tabId: string) => void
  toggleSidebar: () => void
  openSettings: () => void
  reopenTab: () => void
  reloadTab: (tabId: string) => void
  toggleFullscreen: () => void
}

let settings: KeyboardSettings = DEFAULT_KEYBOARD
let actions: KeyboardActions | null = null
let installed = false
let registered: string | null = null
let recording = false
let errorHandler: ((accelerator: string, error: unknown) => void) | null = null

/** 录制快捷键时暂停全局处理, 避免按下组合键立即触发动作 */
export function setShortcutRecording(value: boolean): void {
  recording = value
}

/** 把键盘事件转成宿主使用的加速键字符串, 只按下修饰键时返回 null */
export function acceleratorOf(event: KeyEventLike): string | null {
  if (MODIFIER_KEYS.has(event.key))
    return null

  const key = normalizeKey(event.key)
  if (key === null)
    return null

  const parts: string[] = []
  if (event.ctrlKey)
    parts.push("Ctrl")
  if (event.altKey)
    parts.push("Alt")
  if (event.shiftKey)
    parts.push("Shift")
  if (event.metaKey)
    parts.push("Win")
  parts.push(key)

  return parts.join("+")
}

/** 至少一个修饰键, 或单独的 F 功能键 */
export function isSafeAccelerator(accelerator: string): boolean {
  const parts = accelerator.split("+").map(part => part.trim()).filter(part => part !== "")
  const hasModifier = parts.some(part => (MODIFIERS as readonly string[]).includes(part))
  const key = parts.at(-1) ?? ""

  return hasModifier || /^F\d{1,2}$/.test(key)
}

export function configureKeyboardActions(next: KeyboardActions): void {
  actions = next
}

export function configureKeyboardErrorHandler(next: (accelerator: string, error: unknown) => void): void {
  errorHandler = next
}

export function applyKeyboard(next: KeyboardSettings): void {
  settings = next

  if (!installed) {
    installed = true
    window.addEventListener("keydown", onKeyDown)
  }

  if (next.toggleWindow === registered)
    return

  registered = next.toggleWindow
  void bridge.host.setHotkey(next.toggleWindow).catch((error: unknown) => {
    log.warn("register global hotkey failed", next.toggleWindow, error)
    errorHandler?.(next.toggleWindow, error)
  })
}

function normalizeKey(key: string): string | null {
  if (key.length === 1)
    return key.toUpperCase()
  if (/^F\d{1,2}$/.test(key))
    return key.toUpperCase()
  if (KEY_ALIASES[key] !== undefined)
    return KEY_ALIASES[key]
  return NAMED_KEYS.includes(key)
    ? key
    : null
}

function matches(accelerator: string, pressed: string): boolean {
  return accelerator.toUpperCase() === pressed.toUpperCase()
}

function cycle(step: number): void {
  const store = useWorkbenchStore.getState()
  const tabs = store.tabs
  if (tabs.length === 0)
    return

  const index = tabs.findIndex(tab => tab.id === store.activeTabId)
  const next = tabs[(index + step + tabs.length) % tabs.length]
  if (next !== undefined)
    store.selectTab(next.id)
}

function onKeyDown(event: KeyboardEvent): void {
  if (recording || event.isComposing)
    return

  const store = useWorkbenchStore.getState()
  const digit = /^[1-9]$/.test(event.key)
    ? Number(event.key)
    : null

  if (digit !== null && event.ctrlKey && !event.altKey && !event.shiftKey && !event.metaKey) {
    const tab = store.tabs[digit - 1]
    if (tab !== undefined) {
      event.preventDefault()
      store.selectTab(tab.id)
    }
    return
  }

  const pressed = acceleratorOf(event)
  if (pressed === null)
    return

  if (matches(settings.closeTab, pressed)) {
    if (store.activeTabId !== null) {
      event.preventDefault()
      actions?.closeTab(store.activeTabId)
    }
    return
  }

  if (matches(settings.nextTab, pressed)) {
    event.preventDefault()
    cycle(1)
    return
  }

  if (matches(settings.prevTab, pressed)) {
    event.preventDefault()
    cycle(-1)
    return
  }

  if (matches(settings.toggleSidebar, pressed)) {
    event.preventDefault()
    actions?.toggleSidebar()
    return
  }

  if (matches(settings.openSettings, pressed)) {
    event.preventDefault()
    actions?.openSettings()
    return
  }

  if (matches(settings.reopenTab, pressed)) {
    event.preventDefault()
    actions?.reopenTab()
    return
  }

  if (matches(settings.reloadTab, pressed) || matches("Ctrl+R", pressed)) {
    if (store.activeTabId !== null) {
      event.preventDefault()
      actions?.reloadTab(store.activeTabId)
    }
    return
  }

  if (matches(settings.toggleFullscreen, pressed) || matches("Ctrl+Shift+F", pressed)) {
    event.preventDefault()
    actions?.toggleFullscreen()
  }
}
