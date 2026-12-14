export type Section = "general" | "agent" | "keyboard" | "plugins" | "about"

/** 侧栏顺序 */
export const SECTIONS: readonly Section[] = [
  "general",
  "agent",
  "keyboard",
  "plugins",
  "about",
]

const META: Record<Section, { label: string, description: string }> = {
  general: { label: "通用", description: "主题、日志与启动行为" },
  agent: { label: "Agent", description: "会话展示、提示词与凭据" },
  keyboard: { label: "快捷键", description: "窗口与标签的组合键" },
  plugins: { label: "插件", description: "已安装插件的启用状态" },
  about: { label: "关于", description: "版本、目录与退出" },
}

/** 返回栏目的标题与描述 */
export function sectionMeta(id: Section): { label: string, description: string } {
  return META[id]
}
