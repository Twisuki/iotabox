import type { Host } from "@iotabox/core"
import { bridge } from "./state"

/** Cancels instance-owned in-flight network operations when their instance starts stopping */
export function trackNet(host: Host): void {
  host.subscribe((event) => {
    const stopping = event.type === "stop"
      || (event.type === "update" && (event.info.state === "stopping" || event.info.state === "failed"))
    if (!stopping)
      return
    void bridge.net.cancelOwner(event.info.instanceId).catch(() => undefined)
  })
}
