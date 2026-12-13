export interface PluginTemplateInput {
  id: string
  name: string
  hostApi: string
  /** true 生成带界面的插件, false 生成长驻服务的插件骨架 */
  ui?: boolean
}

export interface PluginTemplateFile {
  path: string
  content: string
}

const ID_PATTERN = /^[a-z][a-z0-9-]*(?:\.[a-z][a-z0-9-]*)*$/u

function manifestOf({ id, name, hostApi, ui = false }: PluginTemplateInput): string {
  const manifest = {
    id,
    name,
    version: "0.0.0",
    hostApi: `^${hostApi}`,
    entry: "index.js",
    ui,
    capabilities: ui
      ? ["toast", "notify"]
      : ["instances:start", "toast", "notify"],
    icon: "plugin.puzzle",
  }
  return `${JSON.stringify(manifest, null, 2)}\n`
}

function serviceOf({ name }: PluginTemplateInput): string {
  return `import type { Context, InstanceHooks } from "@iotabox/types"

async function run(ctx: Context): Promise<void> {
  await ctx.toast({ level: "success", title: "${name} 被启动" })
  await ctx.self.stop()
}

export const hooks: InstanceHooks = {
  onInit: run,
}
`
}

function componentOf({ id, name }: PluginTemplateInput): string {
  return `import type { Context } from "@iotabox/types"
import type { ReactNode } from "react"
import { Button, Flex, Panel } from "@iotabox/ui"
import styles from "../${id}.module.css"

export default function Plugin({ ctx }: Readonly<{ ctx: Context }>): ReactNode {
  return (
    <Flex direction="column" gap={4}>
      <Panel title="${name}">
        <Flex direction="column" gap={3} className={styles.body}>
          <Button onClick={() => void ctx.toast({ level: "success", title: "来自 ${name}" })}>
            点我发一条提示
          </Button>
          <span className={styles.note}>通过 ctx 使用宿主能力, 完整契约见 iotabox_guide</span>
        </Flex>
      </Panel>
    </Flex>
  )
}
`
}

function styleOf(): string {
  return `.body {
  padding: var(--iotabox-space-1);
}

.note {
  font-size: var(--iotabox-font-size-sm);
  color: var(--iotabox-color-text-muted);
}
`
}

function serviceGuideOf({ id, hostApi }: PluginTemplateInput): string {
  return `# ${id}

这是一个无界面的服务型插件骨架 (manifest 里 \`ui: false\`).

- 它在插件列表与主页卡片上被点击时启动, 在 \`hooks.onInit\` 里做事, 收尾调用 \`ctx.self.stop()\`.
- 只转调别的插件 (例如 launcher) 或做后台工作的插件用这种形态, 不要做界面.
- 需要申请额外能力时改 \`manifest.json\` 的 \`capabilities\`, 每个 ctx 接口对应的能力见 \`iotabox_guide\`.
- 例如要用 \`ctx.process.which\` 或 \`ctx.process.exec\` 就得声明 \`process:exec\`, 否则调用会 reject EPERM.
- 宿主版本 ${hostApi}, \`hostApi\` 保持 \`^${hostApi}\`.
- 需要完整契约 (capability 清单, 图标清单, 构建规则) 时调用工具 \`iotabox_guide\`.
- 改完调用 \`iotabox_plugin_build\` 传目录 \`${id}\` 编译, 通过后再用 \`iotabox_plugin_install\` 安装.
`
}

function guideOf({ id, hostApi }: PluginTemplateInput): string {
  return `# ${id}

这是一个 iotabox 插件骨架.

- 修改 \`manifest.json\` 的 name / capabilities / icon. 宿主版本是 ${hostApi}, \`hostApi\` 保持 \`^${hostApi}\`.
- 修改 \`src/index.tsx\`, 默认导出的组件就是标签页内容, 通过 \`ctx\` 调用宿主能力.
- 样式写进 \`${id}.module.css\`, 文件名不要改, 类名会被加上 \`${id}_\` 前缀.
- 需要完整契约 (capability 清单, 图标清单, 构建规则) 时调用工具 \`iotabox_guide\`.
- 改完调用 \`iotabox_plugin_build\` 传目录 \`${id}\` 编译, 通过后立即用 \`iotabox_plugin_install\` 安装.
`
}

/** 生成插件骨架文件, 供宿主写入 agent 工作区 */
export function createPluginFiles(input: PluginTemplateInput): PluginTemplateFile[] {
  if (!ID_PATTERN.test(input.id))
    throw new Error(`插件 id 非法: ${input.id}`)

  const manifest = {
    path: `${input.id}/manifest.json`,
    content: manifestOf(input),
  }

  if (input.ui === true) {
    return [
      manifest,
      {
        path: `${input.id}/src/index.tsx`,
        content: componentOf(input),
      },
      {
        path: `${input.id}/${input.id}.module.css`,
        content: styleOf(),
      },
      {
        path: `${input.id}/AGENTS.md`,
        content: guideOf(input),
      },
    ]
  }

  return [
    manifest,
    {
      path: `${input.id}/src/index.tsx`,
      content: serviceOf(input),
    },
    {
      path: `${input.id}/AGENTS.md`,
      content: serviceGuideOf(input),
    },
  ]
}
