import type { NewTabConfig } from "./types"
import { createBridge } from "@iotabox/bridge"
import { normalizeConfig } from "./normalize"

const bridge = createBridge()

const STORE_FILE = "new-tab"

/** 读取并归一化新标签页配置 */
export async function readConfig(): Promise<NewTabConfig> {
  const value = await bridge.store.read(STORE_FILE).catch(() => ({}))
  return normalizeConfig(value)
}

/** 持久化新标签页配置 */
export function writeConfig(config: NewTabConfig): Promise<void> {
  return bridge.store.write(STORE_FILE, config as unknown as Record<string, unknown>)
}
