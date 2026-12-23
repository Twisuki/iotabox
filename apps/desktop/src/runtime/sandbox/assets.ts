export interface SandboxAssets {
  runtimeJs: string
  runtimeCss: string
  bootstrapJs: string
}

let cached: Promise<SandboxAssets> | null = null

async function fetchText(url: string): Promise<string> {
  const response = await fetch(url)
  if (!response.ok)
    throw new Error(`load sandbox asset failed: ${url} (${response.status})`)
  return response.text()
}

/** 读取构建产物里的沙箱运行时, 样式与引导脚本, 结果缓存 */
export function loadSandboxAssets(): Promise<SandboxAssets> {
  cached ??= Promise.all([
    fetchText("/sandbox-runtime.js"),
    fetchText("/sandbox-runtime.css"),
    fetchText("/sandbox-bootstrap.js"),
  ]).then(([runtimeJs, runtimeCss, bootstrapJs]) => ({
    runtimeJs,
    runtimeCss,
    bootstrapJs,
  }))
  return cached
}
