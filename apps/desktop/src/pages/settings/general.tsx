import type { HostSettings, HostSettingsPatch, PluginInfo } from "@iotabox/types"
import type { SelectOption } from "@iotabox/ui"
import type { ReactNode } from "react"
import { Checkbox, Divider, Empty, Flex, Panel, Select, Text } from "@iotabox/ui"
import { PrimaryPicker } from "./components/primary-picker"
import { SettingRow } from "./components/setting-row"

const THEME_OPTIONS: readonly SelectOption[] = [
  { value: "system", label: "跟随系统" },
  { value: "light", label: "浅色" },
  { value: "dark", label: "深色" },
]

const LOG_LEVEL_OPTIONS: readonly SelectOption[] = [
  { value: "debug", label: "debug" },
  { value: "info", label: "info" },
  { value: "warn", label: "warn" },
  { value: "error", label: "error" },
]

const STARTUP_PAGE_OPTIONS: readonly SelectOption[] = [
  { value: "new-tab", label: "新标签页" },
  { value: "home", label: "主页" },
]

export function GeneralPage({ settings, plugins, onPatch }: Readonly<{
  settings: HostSettings
  plugins: PluginInfo[]
  onPatch: (patch: HostSettingsPatch) => void
}>): ReactNode {
  const autostartPlugins = plugins.filter(plugin => plugin.ui && plugin.enabled)

  const toggleAutostart = (id: string, checked: boolean): void => {
    const autostart = checked
      ? [...settings.startup.autostart, id]
      : settings.startup.autostart.filter(item => item !== id)
    onPatch({
      startup: { autostart },
    })
  }

  return (
    <Flex direction="column" gap={4}>
      <Panel title="外观">
        <Flex direction="column" gap={4}>
          <SettingRow title="主题" description="跟随系统时按系统深浅色切换">
            <Select
              value={settings.theme.source}
              options={THEME_OPTIONS}
              onChange={source => onPatch({
                theme: { source: source as HostSettings["theme"]["source"] },
              })}
            />
          </SettingRow>

          <Divider />

          <PrimaryPicker
            hue={settings.theme.primary.hue}
            onCommit={hue => onPatch({
              theme: {
                primary: { hue },
              },
            })}
          />

          <Divider />

          <SettingRow title="收起标签栏" description="与顶栏按钮共用同一状态">
            <Flex justify="end">
              <Checkbox
                checked={settings.layout.sidebarCollapsed}
                onChange={collapsed => onPatch({
                  layout: { sidebarCollapsed: collapsed },
                })}
              />
            </Flex>
          </SettingRow>
        </Flex>
      </Panel>

      <Panel title="日志">
        <SettingRow title="日志级别" description="低于该级别的日志不再写入文件">
          <Select
            value={settings.log.level}
            options={LOG_LEVEL_OPTIONS}
            onChange={level => onPatch({
              log: { level: level as HostSettings["log"]["level"] },
            })}
          />
        </SettingRow>
      </Panel>

      <Panel title="启动">
        <Flex direction="column" gap={4}>
          <SettingRow title="启动页" description="没有恢复标签页时打开该页面">
            <Select
              value={settings.startup.page}
              options={STARTUP_PAGE_OPTIONS}
              onChange={page => onPatch({
                startup: { page: page as HostSettings["startup"]["page"] },
              })}
            />
          </SettingRow>

          <Divider />

          {autostartPlugins.length === 0
            ? <Empty title="没有可自启动的插件" />
            : (
                <Flex direction="column" gap={2}>
                  {autostartPlugins.map(plugin => (
                    <Checkbox
                      key={plugin.id}
                      checked={settings.startup.autostart.includes(plugin.id)}
                      label={plugin.name}
                      onChange={checked => toggleAutostart(plugin.id, checked)}
                    />
                  ))}
                  <Text size="sm" tone="muted">自启动在下次启动工具箱时生效</Text>
                </Flex>
              )}
        </Flex>
      </Panel>
    </Flex>
  )
}
