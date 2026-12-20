import type { HostInfo, HostSettings, HostSettingsPatch, PluginInfo } from "@iotabox/types"
import type { ReactNode } from "react"
import type { Section } from "./sections"
import type { PageContext } from "@/runtime/page-context"
import { Button, Empty, Flex, Scroll, Spinner, Text } from "@iotabox/ui"
import { useCallback, useEffect, useState } from "react"
import { AboutPage } from "./about"
import { AgentSettingsPage } from "./agent"
import { SectionNav } from "./components/section-nav"
import { GeneralPage } from "./general"
import { KeyboardPage } from "./keyboard"
import { messageOf, notifyError } from "./lib"
import { PluginsPage } from "./plugins"
import { sectionMeta } from "./sections"
import styles from "./settings.module.css"

export function SettingsPage({ page }: Readonly<{ page: PageContext }>): ReactNode {
  const [section, setSection] = useState<Section>("general")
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
      <Flex justify="center" align="center" className={styles.state}>
        {error === null
          ? (
              <Flex align="center" gap={2}>
                <Spinner />
                <Text tone="muted">加载中</Text>
              </Flex>
            )
          : (
              <Flex direction="column" align="center" gap={3}>
                <Empty title="加载设置失败" description={error} selectable />
                <Button onClick={() => void load()}>重试</Button>
              </Flex>
            )}
      </Flex>
    )
  }

  const meta = sectionMeta(section)

  return (
    <div className={styles.page}>
      <SectionNav active={section} onChange={setSection} />

      <section className={styles.content}>
        <header className={styles.contentHeader}>
          <Text strong>{meta.label}</Text>
          <Text size="sm" tone="muted">{meta.description}</Text>
        </header>

        <Scroll grow className={styles.contentBody}>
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
        </Scroll>
      </section>
    </div>
  )
}
