export interface PluginTemplateInput {
  id: string
  name: string
  hostApi: string
  /** true 生成带界面的插件, false 生成长驻服务的插件骨架 */
  ui?: boolean
  /** true 生成带主页小组件的插件骨架 (manifest ui 保持 false) */
  widget?: boolean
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
  return `import type { Context, PluginDefinition } from "@iotabox/types"

async function run(ctx: Context): Promise<void> {
  await ctx.toast({ level: "success", title: "${name} started" })
  await ctx.self.stop()
}

export default {
  hooks: {
    onInit: run,
  },
} satisfies PluginDefinition
`
}

function componentOf({ id, name }: PluginTemplateInput): string {
  return `import type { Context, PluginDefinition } from "@iotabox/types"
import type { ReactNode } from "react"
import { Button, Flex, Panel } from "@iotabox/ui"
import styles from "../${id}.module.css"

function Plugin({ ctx }: Readonly<{ ctx: Context }>): ReactNode {
  return (
    <Flex direction="column" gap={4}>
      <Panel title="${name}">
        <Flex direction="column" gap={3} className={styles.body}>
          <Button onClick={() => void ctx.toast({ level: "success", title: "from ${name}" })}>
            Send a toast
          </Button>
          <span className={styles.note}>Call host APIs through ctx; see iotabox_guide for the full contract</span>
        </Flex>
      </Panel>
    </Flex>
  )
}

export default { ui: Plugin } satisfies PluginDefinition
`
}

function widgetOf({ id, name }: PluginTemplateInput): string {
  return `import type { Context, PluginDefinition, WidgetSpan } from "@iotabox/types"
import type { ReactNode } from "react"
import { Button, Flex, Text } from "@iotabox/ui"
import styles from "../${id}.module.css"

function Widget({ ctx, size }: Readonly<{ ctx: Context, size: WidgetSpan }>): ReactNode {
  return (
    <Flex direction="column" align="center" justify="center" gap={2} className={styles.body}>
      <Text strong>${name}</Text>
      <Text size="sm" tone="muted">{size.w} x {size.h}</Text>
      <Button
        size="sm"
        variant="outline"
        onClick={() => void ctx.toast({ level: "success", title: "${name}" })}
      >
        Send a toast
      </Button>
    </Flex>
  )
}

export default {
  widget: [
    {
      id: "main",
      name: "${name}",
      icon: "plugin.puzzle",
      view: Widget,
    },
  ],
} satisfies PluginDefinition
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

This is a headless service plugin skeleton (\`ui: false\` in the manifest).

- It starts when clicked in the plugin list or on the home card, does its work in \`hooks.onInit\`, and calls \`ctx.self.stop()\` when finished.
- Use this shape for plugins that only call other plugins (for example launcher) or do background work; do not build a view.
- Declare extra capabilities in \`capabilities\` of \`manifest.json\`; \`iotabox_guide\` lists the capability each ctx API needs.
- For example \`ctx.process.which\` or \`ctx.process.exec\` needs \`process:exec\`, otherwise the call rejects with EPERM.
- Host version is ${hostApi}; keep \`hostApi\` at \`^${hostApi}\`.
- Call the \`iotabox_guide\` tool for the full contract (capability list, icon list, build rules).
- When done, call \`iotabox_plugin_build\` with directory \`${id}\` to compile, then \`iotabox_plugin_install\` to install.
`
}

function widgetGuideOf({ id, hostApi }: PluginTemplateInput): string {
  return `# ${id}

This is an iotabox home page widget skeleton (\`ui: false\` in the manifest, \`widget\` in the definition).

- \`widget: [{ id, name, icon?, chrome?, min?, max?, interval?, modes?, actions?, view }]\`; \`view\` receives \`{ ctx, size }\` where \`size\` is the current 12-column grid span.
- \`min\` / \`max\` are \`{ w, h }\` spans (1..12); defaults are 2x2 and 12x12. \`modes\` are menu radio groups whose selection arrives in \`ctx.self.args.modes\`; \`actions\` with an \`icon\` become header buttons, others go into the three-dot menu. Actions do not remount the widget.
- Store per-placement state in \`ctx.store.instance\` (capability \`store:instance\`) and shared plugin data in \`ctx.store.plugin\`.
- Use the \`Scroll\` component from \`@iotabox/ui\` for scrollable content.
- The widget view runs in a sandboxed iframe: no host DOM or localStorage; use \`ctx\` for host capabilities and \`ctx.alert\` for host-level dialogs.
- Host version is ${hostApi}; keep \`hostApi\` at \`^${hostApi}\`.
- Call the \`iotabox_guide\` tool for the full contract (capability list, icon list, build rules).
- When done, call \`iotabox_plugin_build\` with directory \`${id}\` to compile, then \`iotabox_plugin_install\` to install.
`
}

function guideOf({ id, hostApi }: PluginTemplateInput): string {
  return `# ${id}

This is an iotabox plugin skeleton.

- Edit name / capabilities / icon in \`manifest.json\`. Host version is ${hostApi}; keep \`hostApi\` at \`^${hostApi}\`.
- Edit \`src/index.tsx\`; the default export renders the tab content and uses host APIs through \`ctx\`.
- The plugin runs in a sandboxed iframe: your \`window\` / \`document\` belong to the iframe, there is no host DOM or localStorage; use \`ctx\` for host capabilities, and \`ctx.alert\` / \`ctx.notify\` for host-level dialogs and notifications.
- Keep \`icon\` in \`manifest.json\` (icon list name); the host chrome only reads that field.
- Put styles in \`${id}.module.css\` and keep the file name, since class names get the \`${id}_\` prefix.
- Call the \`iotabox_guide\` tool for the full contract (capability list, icon list, build rules).
- When done, call \`iotabox_plugin_build\` with directory \`${id}\` to compile, then \`iotabox_plugin_install\` to install.
`
}

/** 生成插件骨架文件, 供宿主写入 agent 工作区 */
export function createPluginFiles(input: PluginTemplateInput): PluginTemplateFile[] {
  if (!ID_PATTERN.test(input.id))
    throw new Error(`Invalid plugin id: ${input.id}`)

  const manifest = {
    path: `${input.id}/manifest.json`,
    content: manifestOf(input),
  }

  if (input.widget === true) {
    return [
      manifest,
      {
        path: `${input.id}/src/index.tsx`,
        content: widgetOf(input),
      },
      {
        path: `${input.id}/${input.id}.module.css`,
        content: styleOf(),
      },
      {
        path: `${input.id}/AGENTS.md`,
        content: widgetGuideOf(input),
      },
    ]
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
