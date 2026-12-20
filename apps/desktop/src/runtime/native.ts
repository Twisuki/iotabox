const EDITABLE_SELECTOR = "input, textarea, [contenteditable]"

function isEditable(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && target.closest(EDITABLE_SELECTOR) !== null
}

/** 安装桌面端原生行为: 禁止从非编辑区域拖出内容 */
export function installNativeBehaviors(): void {
  document.addEventListener("dragstart", (event) => {
    if (!isEditable(event.target))
      event.preventDefault()
  })
}
