import type { HostSettings, HostSettingsPatch, KeyboardSettings } from "@iotabox/types"
import type { ReactNode } from "react"
import type { PageContext } from "@/runtime/page-context"
import { Flex, Panel, Text } from "@iotabox/ui"
import { SettingRow } from "./components/setting-row"
import { ShortcutInput } from "./components/shortcut-input"

const SHORTCUT_ROWS = [
  { key: "toggleWindow", title: "显示/隐藏窗口", description: "系统级, 窗口隐藏到托盘后仍生效" },
  { key: "closeTab", title: "关闭标签", description: "关闭当前标签页" },
  { key: "nextTab", title: "下一个标签", description: "" },
  { key: "prevTab", title: "上一个标签", description: "" },
  { key: "toggleSidebar", title: "收起/展开标签栏", description: "" },
  { key: "openSettings", title: "打开设置", description: "" },
  { key: "reopenTab", title: "重新打开标签", description: "恢复最近关闭的标签" },
  { key: "reloadTab", title: "重启当前标签", description: "Ctrl+R 固定为别名" },
  { key: "toggleFullscreen", title: "切换全屏", description: "Ctrl+Shift+F 固定为别名" },
] as const

const RESERVED = /^Ctrl\+[1-9]$/iu

export function KeyboardPage({ page, settings, onPatch }: Readonly<{
  page: PageContext
  settings: HostSettings
  onPatch: (patch: HostSettingsPatch) => void
}>): ReactNode {
  const setShortcut = (key: keyof KeyboardSettings, value: string): void => {
    if (RESERVED.test(value) || value.toUpperCase() === "CTRL+R" || value.toUpperCase() === "CTRL+SHIFT+F") {
      void page.notify({
        level: "warn",
        title: "快捷键冲突",
        body: "该组合已被固定快捷键占用",
      })
      return
    }

    const conflict = SHORTCUT_ROWS.find(row => row.key !== key && settings.keyboard[row.key] === value)
    if (conflict !== undefined) {
      void page.notify({
        level: "warn",
        title: "快捷键冲突",
        body: `与「${conflict.title}」相同`,
      })
      return
    }

    onPatch({
      keyboard: { [key]: value } as Partial<KeyboardSettings>,
    })
  }

  return (
    <Panel title="快捷键">
      <Flex direction="column" gap={4}>
        {SHORTCUT_ROWS.map(row => (
          <SettingRow key={row.key} title={row.title} description={row.description}>
            <ShortcutInput
              value={settings.keyboard[row.key]}
              onChange={value => setShortcut(row.key, value)}
            />
          </SettingRow>
        ))}
        <Text size="sm" tone="muted">点击后按下组合键, Esc 取消; 至少包含一个修饰键, 或使用 F1 到 F24.</Text>
        <Text size="sm" tone="muted">Ctrl+1 到 Ctrl+9 固定为跳转到第 n 个标签; Ctrl+R 与 Ctrl+Shift+F 是不在此处配置的固定别名.</Text>
        <Text size="sm" tone="muted">Esc 统一用于关闭浮层与对话框, 不参与配置.</Text>
      </Flex>
    </Panel>
  )
}
