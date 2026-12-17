import type { Host } from "@iotabox/core"
import { bridge } from "./state"

/** Stops instance-scoped processes when their owning instance starts stopping */
export function trackProcesses(host: Host): void {
  host.subscribe((event) => {
    const stopping = event.type === "stop"
      || (event.type === "update" && (event.info.state === "stopping" || event.info.state === "failed"))
    if (!stopping)
      return
    void bridge.process.stopOwner(event.info.instanceId).catch(() => undefined)
  })
}
