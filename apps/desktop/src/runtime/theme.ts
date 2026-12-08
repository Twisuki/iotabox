import type { ThemeSource } from "@iotabox/types"

const LIGHT_QUERY = "(prefers-color-scheme: light)"

let source: ThemeSource = "system"
let media: MediaQueryList | null = null

function resolved(): "light" | "dark" {
  if (source === "system") {
    return window.matchMedia(LIGHT_QUERY).matches
      ? "light"
      : "dark"
  }

  return source
}

function apply(): void {
  document.documentElement.dataset.theme = resolved()
}

export function applyThemeSource(next: ThemeSource): void {
  source = next

  if (media === null) {
    media = window.matchMedia(LIGHT_QUERY)
    media.addEventListener("change", () => {
      if (source === "system")
        apply()
    })
  }

  apply()
}
