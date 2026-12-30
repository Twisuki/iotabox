import { useEffect, useRef, useState } from "react"

interface OverlayHost {
  begin: () => Promise<void>
  end: () => void
}

function overlayHost(): OverlayHost | null {
  const host = (globalThis as typeof globalThis & { __iotaboxOverlayHost?: OverlayHost }).__iotaboxOverlayHost
  return host ?? null
}

/** 浮层打开前等待宿主表面就绪, 仅在沙箱运行时注入时生效 */
export function useOverlayHost(open: boolean): boolean {
  const hasHost = overlayHost() !== null
  const sequenceRef = useRef(0)
  const [confirmed, setConfirmed] = useState(-1)

  useEffect(() => {
    if (!open)
      return
    const host = overlayHost()
    if (host === null) {
      const sequence = sequenceRef.current + 1
      sequenceRef.current = sequence
      void Promise.resolve().then(() => setConfirmed(sequence))
      return () => {
        sequenceRef.current += 1
      }
    }

    let cancelled = false
    const sequence = sequenceRef.current + 1
    sequenceRef.current = sequence
    void host.begin().then(() => {
      if (!cancelled)
        setConfirmed(sequence)
    })

    return () => {
      cancelled = true
      sequenceRef.current += 1
      host.end()
    }
  }, [open])

  if (!hasHost)
    return open
  return open && confirmed === sequenceRef.current
}
