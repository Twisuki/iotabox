import { log } from "@/logger"
import { flushSnapshot } from "../snapshot"
import { bridge } from "./state"

async function flushBeforeExit(): Promise<void> {
  await flushSnapshot().catch((error: unknown) => {
    log.warn("flush snapshot failed", error)
  })
}

export async function restartHost(): Promise<void> {
  await flushBeforeExit()
  await bridge.host.restart()
}

export async function quitHost(): Promise<void> {
  await flushBeforeExit()
  await bridge.host.quit()
}
