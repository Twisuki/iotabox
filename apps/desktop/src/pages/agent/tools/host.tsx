import type { ReactNode } from "react"
import type { Meta, Presenter, Summary, ToolContext } from "./types"
import { Code, Hint, Section } from "./components"
import { argRows, argsOf, prettyJson, str } from "./parse"
import styles from "./tools.module.css"

interface HostTool {
  title: string
  /** 目标参数键, 缺省按 TARGET_FALLBACK_KEYS 取 */
  target?: string
}

const HOST_TOOLS: Record<string, HostTool> = {
  iotabox_instances: { title: "实例列表" },
  iotabox_start_instance: { title: "启动实例", target: "plugin" },
  iotabox_stop_instance: { title: "停止实例", target: "instance" },
  iotabox_notify: { title: "通知", target: "title" },
  iotabox_toast: { title: "轻提示", target: "title" },
  iotabox_launch: { title: "启动程序", target: "command" },
  iotabox_guide: { title: "读取指南" },
  iotabox_plugins: { title: "插件列表" },
  iotabox_set_plugin: { title: "设置插件", target: "plugin" },
  iotabox_remove_plugin: { title: "移除插件", target: "plugin" },
  iotabox_rescan_plugins: { title: "重扫插件" },
  iotabox_plugin_template: { title: "创建插件模板", target: "id" },
  iotabox_plugin_build: { title: "构建插件", target: "dir" },
  iotabox_plugin_install: { title: "安装插件", target: "dir" },
  iotabox_tabs: { title: "标签列表" },
  iotabox_focus_tab: { title: "切换标签", target: "tab" },
  iotabox_close_tab: { title: "关闭标签", target: "tab" },
  iotabox_store_get: { title: "读取存储", target: "key" },
  iotabox_store_set: { title: "写入存储", target: "key" },
  iotabox_task_create: { title: "创建任务", target: "title" },
  iotabox_task_update: { title: "更新任务", target: "task" },
  iotabox_task_finish: { title: "完成任务", target: "task" },
}

const TARGET_FALLBACK_KEYS = ["plugin", "instance", "id", "name"]

function targetOf(tool: HostTool, args: Record<string, unknown> | null): string | null {
  if (args === null)
    return null
  if (tool.target !== undefined)
    return str(args[tool.target])
  for (const key of TARGET_FALLBACK_KEYS) {
    const value = str(args[key])
    if (value !== null)
      return value
  }
  return null
}

function hostSummary(ctx: ToolContext): Summary | null {
  const tool = HOST_TOOLS[ctx.name]
  if (tool === undefined)
    return null

  const meta: Meta[] = []
  if (ctx.result?.isError === true)
    meta.push({ text: "失败", tone: "danger" })

  return {
    icon: "plugin.puzzle",
    title: tool.title,
    target: targetOf(tool, argsOf(ctx)),
    meta,
  }
}

function HostBody({ ctx }: Readonly<{ ctx: ToolContext }>): ReactNode {
  const rows = argRows(argsOf(ctx))
  const raw = ctx.result?.text ?? ""
  const isError = ctx.result?.isError === true

  return (
    <div className={styles.stack}>
      {rows.length === 0
        ? null
        : (
            <Section label="参数">
              <div className={styles.kv}>
                {rows.map(row => (
                  <div key={row.key} className={styles.kvRow}>
                    <span className={styles.kvKey}>{row.key}</span>
                    <span className={styles.kvValue}>{row.value}</span>
                  </div>
                ))}
              </div>
            </Section>
          )}
      {raw.trim() === ""
        ? (ctx.phase === "done"
            ? <Hint>无输出</Hint>
            : null)
        : (
            <Section label="结果">
              <Code text={prettyJson(raw)} tone={isError ? "error" : undefined} />
            </Section>
          )}
    </div>
  )
}

export const hostPresenter: Presenter = {
  summary: hostSummary,
  body: HostBody,
}
