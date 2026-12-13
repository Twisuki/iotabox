import type { HostInfo, HostPathKind, HostSettings, HostSettingsPatch, KeyboardSettings, PluginInfo } from "@iotabox/types"
import type { SelectOption } from "@iotabox/ui"
import type { ReactNode } from "react"
import type { CredentialSnapshot } from "@/runtime/agent/credentials"
import type { PageContext } from "@/runtime/page-context"
import { Icon } from "@iotabox/icons"
import { Box, Button, Checkbox, cx, Dialog, Divider, Empty, Field, Flex, Heading, hueBaseColor, hueSlots, Input, List, ListItem, Panel, Select, Spinner, Text, TextArea } from "@iotabox/ui"
import { useCallback, useEffect, useMemo, useState } from "react"
import { acceleratorOf, isSafeAccelerator, setShortcutRecording } from "@/runtime/keyboard"
import { applyPrimary } from "@/runtime/theme"
import styles from "./pages.module.css"

const PAGES = [
  { id: "general", label: "通用" },
  { id: "agent", label: "Agent" },
  { id: "keyboard", label: "快捷键" },
  { id: "plugins", label: "插件" },
  { id: "about", label: "关于" },
] as const

type Page = (typeof PAGES)[number]["id"]

const THEME_OPTIONS: readonly SelectOption[] = [
  { value: "system", label: "跟随系统" },
  { value: "light", label: "浅色" },
  { value: "dark", label: "深色" },
]

const PRIMARY_PRESETS = [
  { label: "红", hue: 25 },
  { label: "橙", hue: 55 },
  { label: "黄", hue: 95 },
  { label: "绿", hue: 150 },
  { label: "蓝", hue: 255 },
  { label: "紫", hue: 300 },
] as const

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

const PREVIEW_SLOTS = [
  { slot: "soft", label: "浅底" },
  { slot: "border", label: "描边" },
  { slot: "base", label: "实心" },
  { slot: "hover", label: "悬停" },
  { slot: "active", label: "按下" },
  { slot: "text", label: "文字" },
  { slot: "on", label: "前景" },
] as const

const LOG_LEVEL_OPTIONS: readonly SelectOption[] = [
  { value: "debug", label: "debug" },
  { value: "info", label: "info" },
  { value: "warn", label: "warn" },
  { value: "error", label: "error" },
]

function messageOf(error: unknown): string {
  return error instanceof Error
    ? error.message
    : String(error)
}

async function notifyError(page: PageContext, title: string, error: unknown): Promise<void> {
  await page.notify({
    level: "error",
    title,
    body: messageOf(error),
  })
}

function SettingRow({ title, description, children }: Readonly<{ title: string, description?: string, children: ReactNode }>): ReactNode {
  return (
    <Flex align="center" justify="between" gap={4}>
      <Flex direction="column" gap={1}>
        <Text strong>{title}</Text>
        {description === undefined
          ? null
          : <Text size="sm" tone="muted">{description}</Text>}
      </Flex>
      <Box width={200}>{children}</Box>
    </Flex>
  )
}

function ShortcutInput({ value, onChange }: Readonly<{ value: string, onChange: (next: string) => void }>): ReactNode {
  const [recording, setRecording] = useState(false)

  const stop = (): void => {
    setRecording(false)
    setShortcutRecording(false)
  }

  return (
    <button
      className={cx(styles.shortcut, recording && styles.shortcutActive)}
      type="button"
      onClick={() => {
        setRecording(true)
        setShortcutRecording(true)
      }}
      onBlur={stop}
      onKeyDown={(event) => {
        if (!recording)
          return

        event.preventDefault()
        event.stopPropagation()

        if (event.key === "Escape") {
          stop()
          return
        }

        const accelerator = acceleratorOf(event)
        if (accelerator === null || !isSafeAccelerator(accelerator))
          return

        stop()
        onChange(accelerator)
      }}
    >
      {recording
        ? "按下组合键"
        : (value === ""
            ? "未设置"
            : value)}
    </button>
  )
}

function KeyboardPage({ settings, onChange }: Readonly<{
  settings: HostSettings
  onChange: (key: keyof KeyboardSettings, value: string) => void
}>): ReactNode {
  return (
    <Panel title="快捷键">
      <Flex direction="column" gap={4}>
        {SHORTCUT_ROWS.map(row => (
          <SettingRow key={row.key} title={row.title} description={row.description}>
            <ShortcutInput
              value={settings.keyboard[row.key]}
              onChange={value => onChange(row.key, value)}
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

function PrimaryPicker({ hue, onCommit }: Readonly<{ hue: number, onCommit: (hue: number) => void }>): ReactNode {
  const [draft, setDraft] = useState<number | null>(null)
  const [custom, setCustom] = useState(() => !PRIMARY_PRESETS.some(preset => preset.hue === hue))
  const current = draft ?? hue
  const mode = document.documentElement.dataset.theme === "light"
    ? "light"
    : "dark"

  const axis = useMemo(() => {
    const stops = Array.from({ length: 13 }, (_, index) => hueBaseColor(index * 30, mode))
    return `linear-gradient(to right, ${stops.join(", ")})`
  }, [mode])

  const presets = useMemo(
    () => PRIMARY_PRESETS.map(preset => ({
      ...preset,
      color: hueBaseColor(preset.hue, mode),
    })),
    [mode],
  )

  const slots = useMemo(() => hueSlots(current, mode), [current, mode])

  const preview = (next: number): void => {
    setDraft(next)
    applyPrimary({ hue: next })
  }

  const commit = (): void => {
    if (draft === null || draft === hue) {
      setDraft(null)
      return
    }

    const next = draft
    setDraft(null)
    onCommit(next)
  }

  const select = (next: number): void => {
    setCustom(false)
    setDraft(null)
    applyPrimary({ hue: next })
    onCommit(next)
  }

  return (
    <Flex direction="column" gap={3}>
      <Flex align="center" justify="between" gap={4}>
        <Flex direction="column" gap={1}>
          <Text strong>主色</Text>
          <Text size="sm" tone="muted">用于按钮, 选中态与焦点环, 其余界面保持中性色</Text>
        </Flex>
        <Text size="sm" mono tone="muted">
          {current}
          °
        </Text>
      </Flex>

      <Flex align="center" justify="between" gap={3} wrap>
        <Flex gap={2} wrap align="center">
          {presets.map(preset => (
            <button
              key={preset.hue}
              type="button"
              className={cx(styles.swatch, !custom && preset.hue === current && styles.swatchActive)}
              style={{
                background: preset.color,
              }}
              title={preset.label}
              aria-label={preset.label}
              onClick={() => select(preset.hue)}
            />
          ))}
          <button
            type="button"
            className={cx(styles.swatchCustom, custom && styles.swatchCustomActive)}
            title="自定义"
            aria-label="自定义"
            aria-pressed={custom}
            onClick={() => setCustom(true)}
          >
            <Icon name="action.pencil" />
          </button>
        </Flex>

        <div className={styles.preview} aria-hidden="true">
          {PREVIEW_SLOTS.map(item => (
            <span
              key={item.slot}
              className={styles.previewCell}
              style={{ background: slots[item.slot] }}
              title={item.label}
            />
          ))}
        </div>
      </Flex>

      {custom
        ? (
            <div className={styles.hueAxis} style={{ background: axis }}>
              <input
                className={styles.hueSlider}
                type="range"
                min={0}
                max={360}
                step={1}
                value={current}
                aria-label="主色相"
                aria-valuetext={`${current} 度`}
                onChange={event => preview(Number(event.target.value))}
                onPointerUp={commit}
                onKeyUp={commit}
                onBlur={commit}
              />
            </div>
          )
        : null}
    </Flex>
  )
}

function GeneralPage({ settings, plugins, onPatch, onToggleAutostart }: Readonly<{
  settings: HostSettings
  plugins: PluginInfo[]
  onPatch: (patch: HostSettingsPatch) => void
  onToggleAutostart: (id: string, checked: boolean) => void
}>): ReactNode {
  const autostartPlugins = plugins.filter(plugin => plugin.ui && plugin.enabled)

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

      <Panel title="Agent">
        <Flex direction="column" gap={4}>
          <SettingRow title="展开思考" description="会话里的思考内容默认展开, 每个块仍可单独切换">
            <Flex justify="end">
              <Checkbox
                checked={settings.agent?.expandThinking === true}
                onChange={expanded => onPatch({
                  agent: { expandThinking: expanded },
                })}
              />
            </Flex>
          </SettingRow>

          <Divider />

          <SettingRow title="展开工具调用" description="会话里的工具调用默认展开, 每个块仍可单独切换">
            <Flex justify="end">
              <Checkbox
                checked={settings.agent?.expandTools === true}
                onChange={expanded => onPatch({
                  agent: { expandTools: expanded },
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
        {autostartPlugins.length === 0
          ? <Empty title="没有可自启动的插件" />
          : (
              <Flex direction="column" gap={2}>
                {autostartPlugins.map(plugin => (
                  <Checkbox
                    key={plugin.id}
                    checked={settings.startup.autostart.includes(plugin.id)}
                    label={plugin.name}
                    onChange={checked => onToggleAutostart(plugin.id, checked)}
                  />
                ))}
                <Text size="sm" tone="muted">自启动在下次启动工具箱时生效</Text>
              </Flex>
            )}
      </Panel>
    </Flex>
  )
}

function AgentSettingsPage({ page, settings, onPatch }: Readonly<{
  page: PageContext
  settings: HostSettings
  onPatch: (patch: HostSettingsPatch) => void
}>): ReactNode {
  const [prompt, setPrompt] = useState(settings.agent?.appendPrompt ?? "")
  const [credentials, setCredentials] = useState<CredentialSnapshot | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [provider, setProvider] = useState("")
  const [secret, setSecret] = useState("")

  const load = useCallback(async (): Promise<void> => {
    try {
      setCredentials(await page.credentials.load())
      setError(null)
    }
    catch (caught) {
      setError(messageOf(caught))
    }
  }, [page])

  const probe = useCallback(async (): Promise<void> => {
    const active = await page.credentials.probe().catch(() => null)
    setCredentials(current => current === null
      ? current
      : { ...current, active })
  }, [page])

  const statusOf = (name: string): string => {
    if (credentials === null || credentials.active === null)
      return "状态未知"
    return credentials.active.includes(name)
      ? "可用"
      : "未生效"
  }

  const save = (): void => {
    void page.credentials.save(provider, secret)
      .then(async () => {
        setAdding(false)
        setProvider("")
        setSecret("")
        await load()
        await probe()
        await page.notify({
          level: "success",
          title: "已保存凭据",
          body: "现有 agent 进程已关闭, 新会话生效",
        })
      })
      .catch((caught: unknown) => page.notify({
        level: "error",
        title: "保存凭据失败",
        body: messageOf(caught),
      }))
  }

  const remove = (name: string): void => {
    void page.alert({
      level: "warn",
      title: `移除 ${name}`,
      body: "会删除 pi 的 auth.json 里的这条凭据",
      confirmText: "移除",
      danger: true,
    }).then(async (confirmed) => {
      if (!confirmed)
        return

      await page.credentials.remove(name)
      await load()
      await probe()
    }).catch((caught: unknown) => page.notify({
      level: "error",
      title: "移除凭据失败",
      body: messageOf(caught),
    }))
  }

  useEffect(() => {
    void load().then(probe)
  }, [load, probe])

  return (
    <Flex direction="column" gap={4}>
      <Panel title="会话展示">
        <Flex direction="column" gap={4}>
          <SettingRow title="展开思考" description="会话里的思考内容默认展开, 每个块仍可单独切换">
            <Flex justify="end">
              <Checkbox
                checked={settings.agent?.expandThinking === true}
                onChange={expanded => onPatch({
                  agent: { expandThinking: expanded },
                })}
              />
            </Flex>
          </SettingRow>

          <Divider />

          <SettingRow title="展开工具调用" description="会话里的工具调用默认展开, 每个块仍可单独切换">
            <Flex justify="end">
              <Checkbox
                checked={settings.agent?.expandTools === true}
                onChange={expanded => onPatch({
                  agent: { expandTools: expanded },
                })}
              />
            </Flex>
          </SettingRow>
        </Flex>
      </Panel>

      <Panel title="附加提示词">
        <Flex direction="column" gap={3}>
          <TextArea
            rows={6}
            mono
            value={prompt}
            placeholder="追加到 agent 系统提示词末尾的说明"
            onChange={setPrompt}
          />
          <Flex justify="end" gap={2}>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setPrompt(settings.agent?.appendPrompt ?? "")}
            >
              重置
            </Button>
            <Button
              size="sm"
              color="primary"
              onClick={() => onPatch({
                agent: { appendPrompt: prompt },
              })}
            >
              保存
            </Button>
          </Flex>
          <Text size="sm" tone="muted">对新拉起的 agent 进程生效</Text>
        </Flex>
      </Panel>

      <Panel
        title="凭据"
        actions={<Button size="sm" onClick={() => setAdding(true)}>添加凭据</Button>}
      >
        <Flex direction="column" gap={3}>
          {error === null
            ? null
            : <Text size="sm" color="red">{error}</Text>}

          {credentials === null
            ? (
                <Flex justify="center">
                  <Spinner />
                </Flex>
              )
            : credentials.entries.length === 0
              ? <Empty title="还没有凭据" description="添加 API key 后, 会话里即可选择该 provider 的模型" />
              : (
                  <List dividers>
                    {credentials.entries.map(item => (
                      <ListItem
                        key={item.provider}
                        title={item.provider}
                        description={`${item.kind === "key"
                          ? "API key"
                          : item.kind} · ${statusOf(item.provider)}`}
                        actions={(
                          <Button size="sm" variant="outline" color="red" onClick={() => remove(item.provider)}>
                            移除
                          </Button>
                        )}
                      />
                    ))}
                  </List>
                )}

          <Divider />

          <SettingRow title="pi 配置目录" description={credentials?.dir ?? "未解析到 pi 的 agent 目录"}>
            <Flex justify="end">
              <Button
                size="sm"
                variant="outline"
                onClick={() => void page.credentials.open().catch((caught: unknown) => page.notify({
                  level: "error",
                  title: "打开目录失败",
                  body: messageOf(caught),
                }))}
              >
                打开
              </Button>
            </Flex>
          </SettingRow>

          <Text size="sm" tone="muted">
            这里只写入 API key. 需要浏览器跳转的 OAuth 登录 (订阅类账号) 请在终端运行 pi 后用 /login.
          </Text>
          <Text size="sm" tone="muted">
            改动凭据会关闭现有 agent 进程, 新会话生效.
          </Text>
        </Flex>
      </Panel>

      <Dialog
        open={adding}
        title="添加凭据"
        width={420}
        onClose={() => setAdding(false)}
        footer={(
          <>
            <Button onClick={() => setAdding(false)}>取消</Button>
            <Button
              color="primary"
              disabled={provider.trim() === "" || secret.trim() === ""}
              onClick={save}
            >
              保存
            </Button>
          </>
        )}
      >
        <Flex direction="column" gap={3}>
          <Field label="Provider">
            <Input
              value={provider}
              mono
              placeholder="例如 anthropic, openai, openrouter"
              onChange={setProvider}
            />
          </Field>
          <Field label="API Key">
            <Input
              value={secret}
              mono
              placeholder="sk-..."
              onChange={setSecret}
            />
          </Field>
          <Text size="sm" tone="muted">
            写入 pi 的 auth.json. 自定义端点请先在 pi 的 models.json 里声明 provider.
          </Text>
        </Flex>
      </Dialog>
    </Flex>
  )
}

function PluginsPage({ plugins, onToggle, onOpenPath }: Readonly<{
  plugins: PluginInfo[]
  onToggle: (id: string, enabled: boolean) => void
  onOpenPath: (kind: HostPathKind) => void
}>): ReactNode {
  return (
    <Panel
      title="插件"
      actions={<Button size="sm" onClick={() => onOpenPath("plugins")}>打开插件目录</Button>}
    >
      <List dividers>
        {plugins.map(plugin => (
          <ListItem
            key={plugin.id}
            title={plugin.name}
            description={`${plugin.id} · ${plugin.version} · ${plugin.source}`}
            actions={(
              <Checkbox
                checked={plugin.enabled}
                onChange={enabled => onToggle(plugin.id, enabled)}
              />
            )}
          />
        ))}
      </List>
    </Panel>
  )
}

function AboutPage({ info, onOpenPath, onRestart, onQuit }: Readonly<{
  info: HostInfo
  onOpenPath: (kind: HostPathKind) => void
  onRestart: () => void
  onQuit: () => void
}>): ReactNode {
  const rows: Array<{ key: HostPathKind, title: string, path: string }> = [
    { key: "root", title: "根目录", path: info.paths.root },
    { key: "data", title: "数据目录", path: info.paths.data },
    { key: "plugins", title: "插件目录", path: info.paths.plugins },
    { key: "logs", title: "日志目录", path: info.paths.logs },
    { key: "temp", title: "临时目录", path: info.paths.temp },
    { key: "agent", title: "Agent 目录", path: info.paths.agent },
    { key: "workspace", title: "Agent 工作区", path: info.paths.workspace },
  ]

  return (
    <Flex direction="column" gap={4}>
      <Panel title="关于">
        <List dividers>
          <ListItem title="版本" description={info.version} />
          <ListItem title="标识" description={info.identifier} />
          {rows.map(row => (
            <ListItem
              key={row.key}
              title={row.title}
              description={row.path}
              actions={<Button size="sm" variant="outline" onClick={() => onOpenPath(row.key)}>打开</Button>}
            />
          ))}
        </List>
      </Panel>

      <Panel title="操作">
        <Flex justify="end" gap={2}>
          <Button onClick={onRestart}>重启工具箱</Button>
          <Button color="red" onClick={onQuit}>退出工具箱</Button>
        </Flex>
      </Panel>
    </Flex>
  )
}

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

  useEffect(() => {
    void load()
  }, [load])

  const patch = (next: HostSettingsPatch): void => {
    void page.host.patchSettings(next)
      .then(updated => setSettings(updated))
      .catch((caught: unknown) => notifyError(page, "保存设置失败", caught))
  }

  const toggleAutostart = (id: string, checked: boolean): void => {
    if (settings === null)
      return

    const autostart = checked
      ? [...settings.startup.autostart, id]
      : settings.startup.autostart.filter(item => item !== id)

    patch({
      startup: { autostart },
    })
  }

  const setShortcut = (key: keyof KeyboardSettings, value: string): void => {
    if (settings === null)
      return

    if (/^Ctrl\+[1-9]$/i.test(value) || value.toUpperCase() === "CTRL+R" || value.toUpperCase() === "CTRL+SHIFT+F") {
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

    patch({
      keyboard: { [key]: value } as Partial<KeyboardSettings>,
    })
  }

  const togglePlugin = (id: string, enabled: boolean): void => {
    void page.host.setPluginEnabled(id, enabled)
      .then(() => load())
      .catch((caught: unknown) => notifyError(page, "切换插件状态失败", caught))
  }

  const openPath = (kind: HostPathKind): void => {
    void page.host.openPath(kind).catch((caught: unknown) => notifyError(page, "打开目录失败", caught))
  }

  const restart = (): void => {
    void page.alert({
      level: "warn",
      title: "重启工具箱",
      body: "实例与 agent 会话都会中断, 重启后按快照恢复",
      confirmText: "重启",
      danger: true,
    }).then((confirmed) => {
      if (confirmed)
        void page.host.restart()
    })
  }

  const quit = (): void => {
    void page.alert({
      level: "warn",
      title: "退出工具箱",
      body: "所有实例与窗口都会关闭",
      confirmText: "退出",
      danger: true,
    }).then((confirmed) => {
      if (confirmed)
        void page.host.quit()
    })
  }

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
            ? (
                <GeneralPage
                  settings={settings}
                  plugins={plugins}
                  onPatch={patch}
                  onToggleAutostart={toggleAutostart}
                />
              )
            : null}
          {section === "agent"
            ? (
                <AgentSettingsPage
                  page={page}
                  settings={settings}
                  onPatch={patch}
                />
              )
            : null}
          {section === "keyboard"
            ? (
                <KeyboardPage
                  settings={settings}
                  onChange={setShortcut}
                />
              )
            : null}
          {section === "plugins"
            ? (
                <PluginsPage
                  plugins={plugins}
                  onToggle={togglePlugin}
                  onOpenPath={openPath}
                />
              )
            : null}
          {section === "about"
            ? (
                <AboutPage
                  info={info}
                  onOpenPath={openPath}
                  onRestart={restart}
                  onQuit={quit}
                />
              )
            : null}
        </Box>
      </Flex>
    </Flex>
  )
}
