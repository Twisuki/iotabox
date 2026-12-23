const listeners = new Set<(css: string) => void>()

/** 沙箱 iframe 的基础样式, 与宿主全局样式保持一致 */
export const SANDBOX_BASE_CSS = `*{box-sizing:border-box;scrollbar-width:none}*::-webkit-scrollbar{width:0;height:0}html,body,#root{height:100%;margin:0}body{overflow:hidden;background:transparent;color:var(--iotabox-color-text);font-family:var(--iotabox-font-family);font-size:var(--iotabox-font-size-md)}button{font:inherit}:focus-visible{outline:var(--iotabox-focus-ring-width) solid var(--iotabox-color-primary-text);outline-offset:var(--iotabox-focus-ring-offset)}svg.tabler-icon{width:var(--iotabox-icon-size);height:var(--iotabox-icon-size);stroke-width:var(--iotabox-icon-stroke)}`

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
