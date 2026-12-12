import { createBridge } from "@iotabox/bridge"
import { log } from "@/logger"

const bridge = createBridge()

const VERSION_TIMEOUT_MS = 5000
const MIN_VERSION: readonly [number, number] = [1, 5]
const MAX_MAJOR = 2

export const PI_RANGE = `>=${MIN_VERSION.join(".")} <${MAX_MAJOR}`

export interface PiProbe {
  available: boolean
  path: string | null
  version: string | null
  supported: boolean
  reason: string | null
}

function parseVersion(text: string): [number, number, number] | null {
  const found = /(\d+)\.(\d+)\.(\d+)/u.exec(text)
  if (found === null)
    return null

  return [
    Number(found[1]),
    Number(found[2]),
    Number(found[3]),
  ]
}

function supported(version: readonly [number, number, number]): boolean {
  if (version[0] >= MAX_MAJOR)
    return false
  if (version[0] > MIN_VERSION[0])
    return true
  return version[1] >= MIN_VERSION[1]
}

/** 探测系统已安装的 pi, 返回路径与版本, 不启动会话 */
export async function probePi(): Promise<PiProbe> {
  const path = await bridge.process.which("pi")
  if (path === null) {
    return {
      available: false,
      path: null,
      version: null,
      supported: false,
      reason: "未找到 pi, 请先安装",
    }
  }

  try {
    const result = await bridge.process.exec(path, ["--version"], { timeout: VERSION_TIMEOUT_MS })
    if (result.code !== 0) {
      const detail = result.stderr.trim().slice(0, 200)
      return {
        available: true,
        path,
        version: null,
        supported: false,
        reason: `pi --version 退出码 ${result.code}${detail === ""
          ? ""
          : `: ${detail}`}`,
      }
    }

    const parsed = parseVersion(result.stdout)
    if (parsed === null) {
      return {
        available: true,
        path,
        version: null,
        supported: false,
        reason: "无法解析 pi 版本",
      }
    }

    const version = parsed.join(".")
    if (!supported(parsed)) {
      return {
        available: true,
        path,
        version,
        supported: false,
        reason: `pi ${version} 不在支持范围 ${PI_RANGE} 内`,
      }
    }

    return {
      available: true,
      path,
      version,
      supported: true,
      reason: null,
    }
  }
  catch (error) {
    log.warn("probe pi failed", error)
    return {
      available: true,
      path,
      version: null,
      supported: false,
      reason: "探测 pi 版本失败",
    }
  }
}
