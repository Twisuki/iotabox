import type { Context } from "@iotabox/types"
import { useEffect, useState } from "react"

export interface DebugState {
  count: number
  peers: number
  bump: () => void
}

export function useDebugState(ctx: Context): DebugState {
  const [count, setCount] = useState(0)
  const [peers, setPeers] = useState(0)

  useEffect(() => {
    let mounted = true

    void ctx.store.plugin.get<number>("count").then((value) => {
      if (mounted && typeof value === "number")
        setCount(value)
    })

    const stop = ctx.store.plugin.watch("count", (value) => {
      if (typeof value === "number")
        setCount(value)
    })

    void ctx.registry.selfPlugin().then((instances) => {
      if (mounted)
        setPeers(instances.length)
    })

    return () => {
      mounted = false
      stop()
    }
  }, [ctx])

  const bump = (): void => {
    const next = count + 1
    setCount(next)
    void ctx.store.plugin.set("count", next)
    void ctx.tab.setTitle(`调试 ${next}`)
  }

  return { count, peers, bump }
}
