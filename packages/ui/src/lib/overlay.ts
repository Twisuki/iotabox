import { useEffect } from "react"

interface OverlayHost {
  begin: () => void
  end: () => void
}

function overlayHost(): OverlayHost | null {
  const host = (globalThis as typeof globalThis & { __iotaboxOverlayHost?: OverlayHost }).__iotaboxOverlayHost
  return host ?? null
}

/** 浮层打开期间通知宿主表面, 仅在沙箱运行时注入时生效 */
export function useOverlayHost(open: boolean): void {
  useEffect(() => {
    if (!open)
      return
    const host = overlayHost()
    if (host === null)
      return
    host.begin()
    return () => {
      host.end()
    }
  }, [open])
}
