import type { HostInfo, HostSettings, HostSettingsPatch, PluginInfo } from "@iotabox/types"
import type { ReactNode } from "react"
import type { PageContext } from "@/runtime/page-context"
import { Box, Button, Empty, Flex, Heading, List, ListItem, Panel, Spinner, Text } from "@iotabox/ui"
import { useCallback, useEffect, useState } from "react"
import { AboutPage } from "./about"
import { AgentSettingsPage } from "./agent"
import { GeneralPage } from "./general"
import { KeyboardPage } from "./keyboard"
import { messageOf, notifyError } from "./lib"
import { PluginsPage } from "./plugins"
import styles from "./settings.module.css"

const PAGES = [
  { id: "general", label: "通用" },
  { id: "agent", label: "Agent" },
  { id: "keyboard", label: "快捷键" },
  { id: "plugins", label: "插件" },
  { id: "about", label: "关于" },
] as const

type Page = (typeof PAGES)[number]["id"]

export function SettingsPage({ page }: Readonly<{ page: PageContext }>): ReactNode {
  const [section, setSection] = useState<Page>("general")
  const [settings, setSettings] = useState<HostSettings | null>(null)
  const [plugins, setPlugins] = useState<PluginInfo[] | null>(null)
  const [info, setInfo] = useState<HostInfo | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async (): Promise<void> => {
    try {
      const [nextSettings, nextPlugins, nextInfo] = await Promise.all([
        page.host.settings(),
        page.host.plugins(),
        page.host.info(),
      ])
      setSettings(nextSettings)
      setPlugins(nextPlugins)
      setInfo(nextInfo)
      setError(null)
    }
    catch (caught) {
      setError(messageOf(caught))
      await notifyError(page, "加载设置失败", caught)
    }
  }, [page])

  const patch = useCallback((next: HostSettingsPatch): void => {
    void page.host.patchSettings(next)
      .then(updated => setSettings(updated))
      .catch((caught: unknown) => notifyError(page, "保存设置失败", caught))
  }, [page])

  const togglePlugin = useCallback((id: string, enabled: boolean): void => {
    void page.host.setPluginEnabled(id, enabled)
      .then(() => load())
      .catch((caught: unknown) => notifyError(page, "切换插件状态失败", caught))
  }, [page, load])

  useEffect(() => {
    void load()
  }, [load])

  if (settings === null || plugins === null || info === null) {
    return (
      <Flex direction="column" gap={4} className={styles.page}>
        <Heading level={1}>设置</Heading>
        {error === null
          ? (
              <Flex align="center" justify="center" gap={2}>
                <Spinner />
                <Text tone="muted">加载中</Text>
              </Flex>
            )
          : (
              <Flex direction="column" gap={3}>
                <Empty title="加载设置失败" description={error} />
                <Flex justify="center">
                  <Button onClick={() => void load()}>重试</Button>
                </Flex>
              </Flex>
            )}
      </Flex>
    )
  }

  return (
    <Flex direction="column" gap={4} className={styles.page}>
      <Heading level={1}>设置</Heading>

      <Flex gap={4} align="start" wrap>
        <Box width={160}>
          <Panel padding={2}>
            <List gap={1}>
              {PAGES.map(item => (
                <ListItem
                  key={item.id}
                  title={item.label}
                  selected={item.id === section}
                  onClick={() => setSection(item.id)}
                />
              ))}
            </List>
          </Panel>
        </Box>

        <Box grow>
          {section === "general"
            ? <GeneralPage settings={settings} plugins={plugins} onPatch={patch} />
            : null}
          {section === "agent"
            ? <AgentSettingsPage page={page} settings={settings} onPatch={patch} />
            : null}
          {section === "keyboard"
            ? <KeyboardPage page={page} settings={settings} onPatch={patch} />
            : null}
          {section === "plugins"
            ? <PluginsPage page={page} plugins={plugins} onToggle={togglePlugin} />
            : null}
          {section === "about"
            ? <AboutPage page={page} info={info} />
            : null}
        </Box>
      </Flex>
    </Flex>
  )
}
