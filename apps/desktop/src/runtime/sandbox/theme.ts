const listeners = new Set<(css: string) => void>()

/** 沙箱 iframe 的基础样式, 与宿主全局样式保持一致 */
export const SANDBOX_BASE_CSS = `*{box-sizing:border-box;scrollbar-width:none}*::-webkit-scrollbar{width:0;height:0}html,body{height:100%;margin:0}#root{display:flex;flex-direction:column;height:100%;min-height:0}html{user-select:none;-webkit-user-select:none;cursor:default}input,textarea,[contenteditable]{user-select:text;-webkit-user-select:text;cursor:text}img,svg,a{-webkit-user-drag:none}body{overflow:hidden;background:transparent;color:var(--iotabox-color-text);font-family:var(--iotabox-font-family);font-size:var(--iotabox-font-size-md)}button{font:inherit}:focus-visible{outline:var(--iotabox-focus-ring-width) solid var(--iotabox-color-primary-text);outline-offset:var(--iotabox-focus-ring-offset)}svg.tabler-icon{width:var(--iotabox-icon-size);height:var(--iotabox-icon-size);stroke-width:var(--iotabox-icon-stroke)}.iotabox-sandbox-menu{position:fixed;z-index:2147483647;display:flex;flex-direction:column;gap:2px;min-width:160px;padding:4px;border:1px solid var(--iotabox-color-border,#2a2f3a);border-radius:6px;background:var(--iotabox-color-surface,#171a21);box-shadow:var(--iotabox-shadow-md,0 8px 24px rgb(0 0 0 / 35%))}.iotabox-sandbox-menu button{display:flex;align-items:center;width:100%;padding:6px 10px;border:0;border-radius:4px;background:transparent;color:var(--iotabox-color-text,#e6e8ec);font:inherit;font-size:var(--iotabox-font-size-sm,13px);text-align:left;cursor:default}.iotabox-sandbox-menu button:hover:not(:disabled){background:var(--iotabox-color-hover,#232833)}.iotabox-sandbox-menu button:disabled{opacity:.45}`

function collectNames(): Set<string> {
  const names = new Set<string>()
  for (const sheet of [...document.styleSheets]) {
    let rules: CSSRuleList
    try {
      rules = sheet.cssRules
    }
    catch {
      continue
    }
    for (const rule of [...rules]) {
      if (!(rule instanceof CSSStyleRule))
        continue
      for (const property of [...rule.style]) {
        if (property.startsWith("--iotabox-"))
          names.add(property)
      }
    }
  }
  for (const property of [...document.documentElement.style]) {
    if (property.startsWith("--iotabox-"))
      names.add(property)
  }
  return names
}

/** 采集宿主当前生效的 --iotabox-* 变量为 CSS 文本 */
export function collectThemeCss(): string {
  const computed = getComputedStyle(document.documentElement)
  const mode = document.documentElement.dataset.theme === "light"
    ? "light"
    : "dark"
  const declarations = [
    ...collectNames(),
  ]
    .map(name => `${name}:${computed.getPropertyValue(name).trim()};`)
    .join("")
  return `:root{color-scheme:${mode};${declarations}}`
}

export function subscribeTheme(listener: (css: string) => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function notifyThemeChange(): void {
  const css = collectThemeCss()
  for (const listener of [...listeners])
    listener(css)
}
