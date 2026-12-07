import { useCallback, useEffect, useState } from "react"
import {
  closeWindow,
  getWindowGeometry,
  minimizeWindow,
  toggleMaximizeWindow,
} from "@/runtime/window"

const RESIZE_DEBOUNCE_MS = 150

export function useWindowControls() {
  const [maximized, setMaximized] = useState(false)

  const refresh = useCallback(() => {
    void getWindowGeometry()
      .then(geometry => setMaximized(geometry.maximized))
      .catch(() => undefined)
  }, [])

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined

    const onResize = (): void => {
      if (timer !== undefined)
        clearTimeout(timer)
      timer = setTimeout(refresh, RESIZE_DEBOUNCE_MS)
    }

    refresh()
    window.addEventListener("resize", onResize)

    return () => {
      if (timer !== undefined)
        clearTimeout(timer)
      window.removeEventListener("resize", onResize)
    }
  }, [refresh])

  const minimize = useCallback(() => {
    void minimizeWindow()
  }, [])

  const toggleMaximize = useCallback(() => {
    void toggleMaximizeWindow().then(refresh).catch(() => undefined)
  }, [refresh])

  const close = useCallback(() => {
    void closeWindow()
  }, [])

  return {
    maximized,
    minimize,
    toggleMaximize,
    close,
  }
}
