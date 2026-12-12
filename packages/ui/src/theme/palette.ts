export type ColorMode = "light" | "dark"

export interface PrimaryColor {
  /** 主色相, 0-360 */
  hue: number
  /** chroma 上限, 缺省用默认上限 */
  chroma?: number
}

export interface HueSlots {
  /** 实心填充 */
  base: string
  /** 实心悬停 */
  hover: string
  /** 实心按下 */
  active: string
  /** 实心上的字 */
  on: string
  /** 浅底 (alpha) */
  soft: string
  /** 描边 (alpha) */
  border: string
  /** 彩色文字 */
  text: string
}

/** 固定色相的 hue, 与设计文档一致 */
export const FIXED_HUES = {
  red: 25,
  orange: 55,
  yellow: 95,
  green: 150,
  blue: 255,
  violet: 300,
} as const

export type FixedHueName = keyof typeof FIXED_HUES

export type Palette = Record<"primary" | FixedHueName, HueSlots>

export interface PaletteOptions {
  mode: ColorMode
  primary: PrimaryColor
  /** 中性背景色, 用于对比度约束, 缺省按模式取内置值 */
  backgrounds?: { bg: string, surface: string }
}

const DEG = Math.PI / 180

const DEFAULT_CHROMA_CAP = 0.19
const BASE_LIGHTNESS: Record<ColorMode, number> = { light: 0.67, dark: 0.74 }
const SOFT_ALPHA = 0.12
const BORDER_ALPHA = 0.35
const HOVER_SHIFT = 0.05
const ACTIVE_SHIFT = 0.09
const TEXT_SHIFT_LIMIT = 0.3
const TEXT_CONTRAST = 4.6
const TEXT_MIN_CONTRAST = 4.5
const GAMUT_MARGIN = 0.98

const DEFAULT_BACKGROUNDS: Record<ColorMode, { bg: string, surface: string }> = {
  light: { bg: "#f6f7f9", surface: "#ffffff" },
  dark: { bg: "#0f1115", surface: "#171a21" },
}

const ON_CANDIDATES = ["#ffffff", "#0f1115"] as const

type Rgb = [number, number, number]

function toLinear(value: number): number {
  return value <= 0.04045
    ? value / 12.92
    : ((value + 0.055) / 1.055) ** 2.4
}

function toEncoded(value: number): number {
  const clamped = Math.min(Math.max(value, 0), 1)
  return clamped <= 0.0031308
    ? clamped * 12.92
    : 1.055 * clamped ** (1 / 2.4) - 0.055
}

function oklchToLinear(l: number, c: number, hue: number): Rgb {
  const a = c * Math.cos(hue * DEG)
  const b = c * Math.sin(hue * DEG)
  const lc = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const mc = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const sc = (l - 0.0894841775 * a - 1.291485548 * b) ** 3

  return [
    4.0767416621 * lc - 3.3077115913 * mc + 0.2309699292 * sc,
    -1.2684380046 * lc + 2.6097574011 * mc - 0.3413193965 * sc,
    -0.0041960863 * lc - 0.7034186147 * mc + 1.707614701 * sc,
  ]
}

function inGamut(rgb: Rgb): boolean {
  return rgb.every(value => value >= -0.0001 && value <= 1.0001)
}

function maxChroma(l: number, hue: number): number {
  let low = 0
  let high = 0.4

  for (let i = 0; i < 24; i++) {
    const mid = (low + high) / 2
    if (inGamut(oklchToLinear(l, mid, hue)))
      low = mid
    else
      high = mid
  }

  return low
}

function chromaAt(l: number, hue: number, cap: number): number {
  return Math.min(cap, maxChroma(l, hue) * GAMUT_MARGIN)
}

function luminance(rgb: Rgb): number {
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]
}

function hueToSrgb(l: number, c: number, hue: number): Rgb {
  return oklchToLinear(l, c, hue).map(channel => toEncoded(channel)) as Rgb
}

function solveL(target: number, hue: number, cap: number): { l: number, c: number } {
  let low = 0.05
  let high = 1

  for (let i = 0; i < 32; i++) {
    const mid = (low + high) / 2
    if (luminance(oklchToLinear(mid, chromaAt(mid, hue, cap), hue)) < target)
      low = mid
    else
      high = mid
  }

  const l = (low + high) / 2
  return {
    l,
    c: chromaAt(l, hue, cap),
  }
}

function parseHex(color: string): Rgb {
  const value = color.trim().replace("#", "")
  const full = value.length === 3
    ? value.split("").map(char => char + char).join("")
    : value

  if (!/^[\da-f]{6}$/i.test(full))
    throw new Error(`invalid hex color: ${color}`)

  return [
    Number.parseInt(full.slice(0, 2), 16) / 255,
    Number.parseInt(full.slice(2, 4), 16) / 255,
    Number.parseInt(full.slice(4, 6), 16) / 255,
  ]
}

function toHex(rgb: Rgb): string {
  return `#${rgb.map(channel => Math.round(channel * 255).toString(16).padStart(2, "0")).join("")}`
}

function toAlpha(rgb: Rgb, alpha: number): string {
  const channels = rgb.map(channel => Math.round(channel * 255)).join(" ")
  return `rgb(${channels} / ${Math.round(alpha * 100)}%)`
}

function composite(foreground: Rgb, alpha: number, background: Rgb): Rgb {
  return foreground.map((value, index) => value * alpha + (background[index] ?? 0) * (1 - alpha)) as Rgb
}

function srgbLuminance(rgb: Rgb): number {
  return luminance(rgb.map(toLinear) as Rgb)
}

function contrast(a: number, b: number): number {
  const high = Math.max(a, b)
  const low = Math.min(a, b)
  return (high + 0.05) / (low + 0.05)
}

function minContrast(rgb: Rgb, backgrounds: Rgb[]): number {
  const value = srgbLuminance(rgb)
  return Math.min(...backgrounds.map(background => contrast(value, srgbLuminance(background))))
}

function requiredTextLuminance(mode: ColorMode, backgrounds: Rgb[]): number {
  const values = backgrounds.map(srgbLuminance)

  if (mode === "light")
    return Math.min(...values.map(value => (value + 0.05) / TEXT_CONTRAST - 0.05))

  return Math.max(...values.map(value => TEXT_CONTRAST * (value + 0.05) - 0.05))
}

function pickOn(base: Rgb): string {
  const baseLuminance = srgbLuminance(base)
  let best: string = ON_CANDIDATES[0]
  let bestContrast = contrast(srgbLuminance(parseHex(best)), baseLuminance)

  for (const candidate of ON_CANDIDATES.slice(1)) {
    const value = contrast(srgbLuminance(parseHex(candidate)), baseLuminance)
    if (value > bestContrast) {
      best = candidate
      bestContrast = value
    }
  }

  return best
}

function createHueSlots(hue: number, mode: ColorMode, cap: number, backgrounds: Rgb[]): HueSlots {
  const l = BASE_LIGHTNESS[mode]
  const c = chromaAt(l, hue, cap)
  const direction = mode === "light"
    ? -1
    : 1

  const shift = (amount: number): string => {
    const nextL = Math.min(Math.max(l + direction * amount, 0.05), 1)
    return toHex(hueToSrgb(nextL, chromaAt(nextL, hue, cap), hue))
  }

  const baseRgb = hueToSrgb(l, c, hue)
  const backgroundSet = [
    ...backgrounds,
    ...backgrounds.map(background => composite(baseRgb, SOFT_ALPHA, background)),
  ]

  const target = requiredTextLuminance(mode, backgroundSet)
  const solved = solveL(target, hue, cap)
  const distance = solved.l - l
  const limited = Math.sign(distance) === direction
    ? Math.min(Math.abs(distance), TEXT_SHIFT_LIMIT) * direction
    : 0
  let textL = Math.min(Math.max(l + limited, 0.05), 1)

  for (let i = 0; i < 16; i++) {
    const candidate = hueToSrgb(textL, chromaAt(textL, hue, cap), hue)
    if (minContrast(candidate, backgroundSet) >= TEXT_MIN_CONTRAST)
      break
    textL = Math.min(Math.max(textL + direction * 0.004, 0.05), 1)
  }

  return {
    base: toHex(baseRgb),
    hover: shift(HOVER_SHIFT),
    active: shift(ACTIVE_SHIFT),
    on: pickOn(baseRgb),
    soft: toAlpha(baseRgb, SOFT_ALPHA),
    border: toAlpha(baseRgb, BORDER_ALPHA),
    text: toHex(hueToSrgb(textL, chromaAt(textL, hue, cap), hue)),
  }
}

/** 生成主色与六个固定色相在当前模式下的七个槽位 */
export function createPalette(options: PaletteOptions): Palette {
  const { mode, primary } = options
  const cap = primary.chroma ?? DEFAULT_CHROMA_CAP
  const backgrounds = options.backgrounds ?? DEFAULT_BACKGROUNDS[mode]
  const parsed = [
    parseHex(backgrounds.bg),
    parseHex(backgrounds.surface),
  ]

  const entries = Object.entries(FIXED_HUES).map(([name, hue]) => [
    name,
    createHueSlots(hue, mode, cap, parsed),
  ] as const)

  return {
    primary: createHueSlots(primary.hue, mode, cap, parsed),
    ...Object.fromEntries(entries),
  } as Palette
}

/** 单个色相在当前模式下的七个槽位, 用于设置页的色块与色阶预览 */
export function hueSlots(hue: number, mode: ColorMode, chroma?: number): HueSlots {
  return createHueSlots(hue, mode, chroma ?? DEFAULT_CHROMA_CAP, [
    parseHex(DEFAULT_BACKGROUNDS[mode].bg),
    parseHex(DEFAULT_BACKGROUNDS[mode].surface),
  ])
}

/** 只取某个色相在当前模式下的实心色 */
export function hueBaseColor(hue: number, mode: ColorMode, chroma?: number): string {
  return hueSlots(hue, mode, chroma).base
}
