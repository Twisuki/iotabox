export type ThemeSource = "system" | "light" | "dark"

export interface ThemePrimary {
  /** 主色相, 0-360 */
  hue: number
  /** chroma 上限, 缺省由生成器按色域决定 */
  chroma?: number
}

export interface ThemeSettings {
  source: ThemeSource
  primary: ThemePrimary
}
