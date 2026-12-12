import type { ReactNode } from "react"
import { Icon } from "@iotabox/icons"
import { Box, Button, Empty, Field, Flex, IconButton, Input, Panel, Popover, Select, Spinner, Text } from "@iotabox/ui"
import { useState } from "react"
import styles from "@/components/agent/agent.module.css"
import { Composer } from "@/components/agent/composer"
import { SessionList } from "@/components/agent/session-list"
import { TranscriptView } from "@/components/agent/transcript"
import { UiRequestDialog } from "@/components/agent/ui-request"
import { useAgent } from "@/hooks/agent"

const LIST_WIDTH = 240

export function AgentPage(): ReactNode {
  const agent = useAgent()
  const [editing, setEditing] = useState(false)
  const [titleDraft, setTitleDraft] = useState("")

  const models = agent.runtime?.models ?? []
  const levels = agent.runtime?.levels ?? []
  const modelOptions = models.map(model => ({
    value: `${model.provider ?? ""}/${model.id}`,
    label: model.provider === undefined
      ? (model.name ?? model.id)
      : `${model.provider} / ${model.name ?? model.id}`,
  }))

  if (agent.probe === null) {
    return (
      <Flex justify="center" align="center" className={styles.page}>
        <Spinner />
      </Flex>
    )
  }

  if (!agent.probe.supported) {
    return (
      <Flex justify="center" align="center" className={styles.page}>
        <Flex direction="column" align="center" gap={3}>
          <Empty
            icon={<Icon name="content.message" />}
            title="无法使用 pi"
            description={agent.probe.reason ?? "未检测到可用的 pi"}
          />
          <Button variant="soft" onClick={agent.retry}>重新检测</Button>
        </Flex>
      </Flex>
    )
  }

  return (
    <div className={styles.page}>
      <div className={styles.columns}>
        <Box width={LIST_WIDTH} className={styles.column}>
          <Panel padding={2} className={styles.fill}>
            <SessionList
              sessions={agent.sessions}
              activeId={agent.active?.id ?? null}
              creating={agent.creating}
              onSelect={agent.select}
              onCreate={() => void agent.create()}
              onDelete={id => void agent.remove(id)}
              onClone={agent.clone}
              onExport={agent.exportHtml}
              onTakeover={agent.takeover}
            />
          </Panel>
        </Box>

        <Box grow className={styles.column}>
          <div className={styles.card}>
            <header className={styles.cardHeader}>
              <div className={styles.chatTitle}>
                <Text strong>{agent.active?.title ?? "未选择会话"}</Text>
                {agent.active === null
                  ? null
                  : <span className={styles.chatPath}>{agent.active.cwd}</span>}
              </div>

              {agent.active === null
                ? null
                : (
                    <Flex gap={1} align="center">
                      <Popover
                        open={editing}
                        onOpenChange={(open) => {
                          setEditing(open)
                          if (open) {
                            setTitleDraft(agent.active?.title ?? "")
                            void agent.reload()
                          }
                        }}
                        trigger={(
                          <IconButton label="会话设置">
                            <Icon name="action.dots" />
                          </IconButton>
                        )}
                        width={300}
                      >
                        <div className={styles.editor}>
                          <Field label="名称">
                            <Flex gap={2} align="center">
                              <Box grow>
                                <Input
                                  value={titleDraft}
                                  placeholder="会话名称"
                                  onChange={setTitleDraft}
                                  onKeyDown={(key) => {
                                    if (key === "Enter")
                                      agent.rename(titleDraft)
                                  }}
                                />
                              </Box>
                              <IconButton label="保存名称" onClick={() => agent.rename(titleDraft)}>
                                <Icon name="action.check" />
                              </IconButton>
                            </Flex>
                          </Field>

                          <Field label="模型">
                            <Flex gap={2} align="center">
                              <Box grow>
                                <Select
                                  value={agent.active.model ?? ""}
                                  options={modelOptions}
                                  placeholder="选择模型"
                                  onChange={agent.chooseModel}
                                />
                              </Box>
                              <IconButton label="刷新模型列表" onClick={() => void agent.reload()}>
                                <Icon name="nav.refresh" />
                              </IconButton>
                            </Flex>
                          </Field>
                          {levels.length <= 1
                            ? null
                            : (
                                <Field label="思考强度">
                                  <Select
                                    value={agent.runtime?.thinking ?? "off"}
                                    options={levels.map(level => ({ value: level, label: level }))}
                                    onChange={agent.chooseThinking}
                                  />
                                </Field>
                              )}
                        </div>
                      </Popover>
                      {agent.busy
                        ? (
                            <IconButton label="中断" onClick={agent.interrupt}>
                              <Icon name="action.pause" />
                            </IconButton>
                          )
                        : null}
                    </Flex>
                  )}
            </header>

            {agent.active === null
              ? (
                  <Flex justify="center" align="center" className={styles.emptyPanel}>
                    <Empty title="未选择会话" description="在左侧新建或选择一个会话" />
                  </Flex>
                )
              : (
                  <div className={styles.chatBody}>
                    <TranscriptView
                      items={agent.messages}
                      onRegenerate={agent.regenerate}
                      onEdit={agent.editUser}
                    />
                    <Composer
                      busy={agent.busy}
                      commands={agent.runtime?.commands ?? []}
                      onSend={agent.send}
                      onStop={agent.interrupt}
                    />
                  </div>
                )}
          </div>
        </Box>
      </div>

      <UiRequestDialog request={agent.request} onAnswer={agent.answer} onCancel={agent.cancel} />
    </div>
  )
}
