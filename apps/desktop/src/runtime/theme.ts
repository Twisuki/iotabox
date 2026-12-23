import type { ThemePrimary, ThemeSettings } from "@iotabox/types"
import type { ColorMode, HueSlots, Palette } from "@iotabox/ui"
import { createPalette } from "@iotabox/ui"
import { log } from "@/logger"
import { notifyThemeChange } from "./sandbox/theme"

const LIGHT_QUERY = "(prefers-color-scheme: light)"

const SLOT_SUFFIX: Record<keyof HueSlots, string> = {
  base: "",
  hover: "-hover",
  active: "-active",
  on: "-on",
  soft: "-soft",
  border: "-border",
  text: "-text",
}

export const DEFAULT_PRIMARY: ThemePrimary = { hue: 300 }

let theme: ThemeSettings = { source: "system", primary: DEFAULT_PRIMARY }
let media: MediaQueryList | null = null

function resolved(): ColorMode {
  if (theme.source === "system") {
    return window.matchMedia(LIGHT_QUERY).matches
      ? "light"
      : "dark"
  }

  return theme.source
}

function readBackgrounds(): { bg: string, surface: string } | undefined {
  const style = getComputedStyle(document.documentElement)
  const bg = style.getPropertyValue("--iotabox-color-bg").trim()
  const surface = style.getPropertyValue("--iotabox-color-surface").trim()

  if (bg === "" || surface === "")
    return undefined

  return { bg, surface }
}

function writePalette(mode: ColorMode): void {
  const palette: Palette = createPalette({
    mode,
    primary: theme.primary,
    backgrounds: readBackgrounds(),
  })

  for (const [hue, slots] of Object.entries(palette)) {
    for (const [slot, value] of Object.entries(slots))
      document.documentElement.style.setProperty(`--iotabox-color-${hue}${SLOT_SUFFIX[slot as keyof HueSlots]}`, value)
  }
}

function apply(): void {
  const mode = resolved()
  document.documentElement.dataset.theme = mode

  try {
    writePalette(mode)
  }
  catch (error) {
    log.warn("generate palette failed, fallback to static colors", error)
  }

  notifyThemeChange()
}

function watch(): void {
  if (media !== null)
    return

  media = window.matchMedia(LIGHT_QUERY)
  media.addEventListener("change", () => {
    if (theme.source === "system")
      apply()
  })
}

export function applyTheme(next: ThemeSettings): void {
  theme = next
  watch()
  apply()
}

export function applyPrimary(primary: ThemePrimary): void {
  theme = { ...theme, primary }
  apply()
}
