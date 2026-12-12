// 单文件实现: 该模块由插件在 vite.config.ts 中同步加载, Node 直接执行, 因此只能依赖原生 js 包.

import type { OutputBundle, OutputOptions } from "rolldown"
import type { Plugin, UserConfig } from "vite"
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { basename, join, resolve } from "node:path"
import process from "node:process"
import { validRange } from "semver"

/** 内联 React 实现的特征串, 出现即视为宿主模块被打进产物 */
const INLINED_MARKERS = [
  "react.transitional.element",
  "react.element",
]

const ID_PATTERN = /^[a-z][a-z0-9-]*(?:\.[a-z][a-z0-9-]*)*$/
const ENTRY_PATTERN = /^[\w.-]+\.js$/
const MANIFEST_FILE = "manifest.json"
const STYLE_FILE = "index.css"

/** 插件与宿主共享的模块, 由 import map 映射到宿主实例 */
export interface HostModule {
  /** 插件侧裸标识符 */
  specifier: string
  /** 宿主共享入口的文件名 */
  entry: string
}

export const HOST_MODULES = [
  {
    specifier: "react",
    entry: "react",
  },
  {
    specifier: "react/jsx-runtime",
    entry: "jsx-runtime",
  },
  {
    specifier: "react-dom",
    entry: "react-dom",
  },
  {
    specifier: "react-dom/client",
    entry: "react-dom-client",
  },
  {
    specifier: "@iotabox/types",
    entry: "types",
  },
  {
    specifier: "@iotabox/ui",
    entry: "ui",
  },
  {
    specifier: "@iotabox/icons",
    entry: "icons",
  },
] as const satisfies readonly HostModule[]

/** 插件构建的 external 列表 */
export const HOST_EXTERNALS: string[] = HOST_MODULES.map(item => item.specifier)

export interface PluginBuildOptions {
  /** 入口文件, 默认 src/index.tsx */
  entry?: string
  /** 清单文件, 相对包根, 默认 manifest.json */
  manifest?: string
}

interface PackageJson {
  dependencies?: Record<string, string>
  peerDependencies?: Record<string, string>
}

function readJson(path: string): unknown {
  return JSON.parse(readFileSync(path, "utf8"))
}

function chunkCodes(bundle: OutputBundle): string {
  return Object.values(bundle)
    .filter(item => item.type === "chunk")
    .map(item => item.code)
    .join("\n")
}

function renameStyles(outDir: string, bundle: OutputBundle): void {
  const styles = Object.values(bundle).filter(item => item.type === "asset" && item.fileName.endsWith(".css"))
  for (const style of styles) {
    if (style.type !== "asset")
      continue
    const source = join(outDir, style.fileName)
    if (basename(source) === STYLE_FILE)
      continue
    writeFileSync(join(outDir, STYLE_FILE), style.source)
    rmSync(source, { force: true })
  }
}

/** 共享模块所属的包名 */
function packageOf(specifier: string): string {
  const parts = specifier.split("/")
  return specifier.startsWith("@")
    ? parts.slice(0, 2).join("/")
    : (parts[0] ?? specifier)
}

function assertPeerDependencies(root: string, code: string): string[] {
  const pkgPath = join(root, "package.json")
  if (!existsSync(pkgPath))
    return []

  const pkg = readJson(pkgPath) as PackageJson
  const dependencies = pkg.dependencies ?? {}
  const peerDependencies = pkg.peerDependencies ?? {}
  const errors: string[] = []
  const seen = new Set<string>()

  for (const item of HOST_MODULES) {
    if (!code.includes(`"${item.specifier}"`))
      continue

    const name = packageOf(item.specifier)
    if (seen.has(name))
      continue
    seen.add(name)

    if (name in dependencies)
      errors.push(`宿主包 ${name} 不得写进 dependencies, 否则会被构建进产物`)
    if (!(name in peerDependencies))
      errors.push(`宿主包 ${name} 需声明在 peerDependencies (范围 "*")`)
  }

  return errors
}

function assertNoInlinedHost(code: string): string[] {
  const markers = INLINED_MARKERS.filter(marker => code.includes(marker))
  if (markers.length === 0)
    return []
  return [`产物内联了 React 实现, 请检查 externals 与依赖 (命中: ${markers.join(", ")})`]
}

function writeManifest(root: string, file: string, outDir: string): void {
  const source = join(root, file)
  if (!existsSync(source))
    throw new Error(`缺少清单文件: ${source}`)

  const raw = readJson(source) as Record<string, unknown>
  if (typeof raw !== "object" || raw === null)
    throw new Error("清单必须是对象")

  const id = raw.id
  if (typeof id !== "string" || !ID_PATTERN.test(id))
    throw new Error(`清单 id 非法: ${String(id)}`)

  const hostApi = raw.hostApi
  if (typeof hostApi !== "string" || validRange(hostApi) === null)
    throw new Error(`清单 hostApi 非法: ${String(hostApi)}`)

  let entry = "index.js"
  if (typeof raw.entry === "string")
    entry = raw.entry
  if (!ENTRY_PATTERN.test(entry))
    throw new Error(`清单 entry 需为同级 js 文件名: ${entry}`)
  if (!existsSync(join(outDir, entry)))
    throw new Error(`清单声明的入口不存在: ${entry}`)

  writeFileSync(join(outDir, MANIFEST_FILE), `${JSON.stringify(raw, null, 2)}\n`)
}

function artifactPlugin(manifestFile: string): Plugin {
  const root = process.cwd()

  return {
    name: "iotabox-plugin-artifact",
    apply: "build",
    writeBundle(outputOptions: OutputOptions, bundle: OutputBundle) {
      const outDir = outputOptions.dir ?? resolve(root, "dist")
      const code = chunkCodes(bundle)
      const errors: string[] = []

      renameStyles(outDir, bundle)
      errors.push(...assertPeerDependencies(root, code))
      errors.push(...assertNoInlinedHost(code))

      try {
        writeManifest(root, manifestFile, outDir)
      }
      catch (error) {
        errors.push(error instanceof Error
          ? error.message
          : String(error))
      }

      if (errors.length > 0)
        this.error(errors.map(item => `- ${item}`).join("\n"))
    },
  }
}

/** 插件构建的唯一入口, 产物可直接作为可安装单元 */
export function pluginConfig(options: PluginBuildOptions = {}): UserConfig {
  return {
    build: {
      target: "es2022",
      outDir: "dist",
      emptyOutDir: true,
      cssCodeSplit: false,
      lib: {
        entry: options.entry ?? "src/index.tsx",
        formats: ["es"],
        fileName: "index",
      },
      rolldownOptions: {
        external: [...HOST_EXTERNALS],
      },
    },
    plugins: [
      artifactPlugin(options.manifest ?? MANIFEST_FILE),
    ],
  }
}
