import type { HostSettings, HostSettingsPatch } from "@iotabox/types"
import type { ReactNode } from "react"
import type { PageContext } from "@/runtime/page-context"
import { Button, Checkbox, Divider, Flex, Panel, Text, TextArea } from "@iotabox/ui"
import { useState } from "react"
import { CredentialPanel } from "./components/credential-panel"
import { SettingRow } from "./components/setting-row"

export function AgentSettingsPage({ page, settings, onPatch }: Readonly<{
  page: PageContext
  settings: HostSettings
  onPatch: (patch: HostSettingsPatch) => void
}>): ReactNode {
  const [prompt, setPrompt] = useState(settings.agent?.appendPrompt ?? "")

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

      <CredentialPanel page={page} />
    </Flex>
  )
}
