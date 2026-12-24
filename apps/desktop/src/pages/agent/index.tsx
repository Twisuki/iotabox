import type { ReactNode } from "react"
import { Icon } from "@iotabox/icons"
import { Button, Empty, Flex, IconButton, Spinner, Text } from "@iotabox/ui"
import { useAgent } from "@/hooks/agent"
import styles from "./agent.module.css"
import { Composer } from "./composer"
import { SessionList } from "./session-list"
import { SessionMenu } from "./session-menu"
import { TranscriptView } from "./transcript"
import { UiRequestDialog } from "./ui-request"

export function AgentPage(): ReactNode {
  const agent = useAgent()
  const activeId = agent.active?.id ?? null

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
      <Flex justify="center" align="center" className={styles.state}>
        <Spinner />
      </Flex>
    )
  }

  if (!agent.probe.supported) {
    return (
      <Flex justify="center" align="center" className={styles.state}>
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
      <div className={styles.nav}>
        <SessionList
          sessions={agent.sessions}
          activeId={agent.active?.id ?? null}
          creating={agent.creating}
          importing={agent.importing}
          onSelect={agent.select}
          onCreate={() => void agent.create()}
          onImport={() => void agent.importFile()}
          onDelete={id => void agent.remove(id)}
          onClone={agent.clone}
          onExport={agent.exportHtml}
          onTakeover={agent.takeover}
        />
      </div>

      <div className={styles.content}>
        <header className={styles.contentHeader}>
          <div className={styles.chatTitle}>
            <Text strong>{agent.active?.title ?? "未选择会话"}</Text>
            {agent.active === null
              ? null
              : <span className={styles.chatPath}>{agent.active.cwd}</span>}
          </div>

          {activeId === null
            ? null
            : (
                <Flex gap={1} align="center">
                  <SessionMenu
                    title={agent.active?.title ?? ""}
                    model={agent.active?.model ?? null}
                    modelOptions={modelOptions}
                    thinking={agent.runtime?.thinking ?? "off"}
                    levels={levels}
                    autoCompaction={agent.runtime?.autoCompaction ?? true}
                    autoRetry={agent.runtime?.autoRetry ?? true}
                    busy={agent.busy}
                    onRename={agent.rename}
                    onModel={agent.chooseModel}
                    onThinking={agent.chooseThinking}
                    onRefresh={() => void agent.reload()}
                    onToggleAutoCompaction={agent.toggleAutoCompaction}
                    onToggleAutoRetry={agent.toggleAutoRetry}
                    onCompact={agent.compact}
                  />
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
                  key={activeId ?? "none"}
                  items={agent.messages}
                  cwd={agent.active?.cwd ?? null}
                  onRegenerate={agent.regenerate}
                  onEdit={agent.editUser}
                  onFork={agent.fork}
                />
                <Composer
                  busy={agent.busy}
                  commands={agent.runtime?.commands ?? []}
                  usage={agent.runtime?.usage ?? null}
                  model={agent.active?.model ?? null}
                  queueText={agent.queueText}
                  onSend={agent.send}
                  onStop={agent.interrupt}
                  onTakeQueue={agent.takeQueue}
                />
              </div>
            )}
      </div>

      <UiRequestDialog request={agent.request} onAnswer={agent.answer} onCancel={agent.cancel} />
    </div>
  )
}
