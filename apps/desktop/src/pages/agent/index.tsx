import type { ReactNode } from "react"
import { Icon } from "@iotabox/icons"
import { Button, cx, Empty, Flex, Popover, Scroll, Spinner, Text } from "@iotabox/ui"
import { useState } from "react"
import { useAgent } from "@/hooks/agent"
import styles from "./agent.module.css"
import { Composer } from "./composer"
import { SessionPicker } from "./session-list"
import { SessionMenu } from "./session-menu"
import { TranscriptView } from "./transcript"
import { UiRequestDialog } from "./ui-request"

export function AgentPage(): ReactNode {
  const agent = useAgent()
  const [sessionsOpen, setSessionsOpen] = useState(false)
  const activeId = agent.active?.id ?? null
  const active = agent.active
  const title = active?.title ?? "未选择会话"

  const models = agent.runtime?.models ?? []
  const levels = agent.runtime?.levels ?? []
  const modelOptions = models.map(model => ({
    value: `${model.provider ?? ""}/${model.id}`,
    label: model.provider === undefined
      ? (model.name ?? model.id)
      : `${model.provider} / ${model.name ?? model.id}`,
  }))

  const dotClass = active?.status === "running"
    ? styles.statusRunning
    : active?.status === "starting"
      ? styles.statusStarting
      : active?.status === "stopped"
        ? styles.statusStopped
        : undefined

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

  const picker = (
    <SessionPicker
      sessions={agent.sessions}
      activeId={activeId}
      creating={agent.creating}
      importing={agent.importing}
      onSelect={(id) => {
        setSessionsOpen(false)
        agent.select(id)
      }}
      onCreate={() => {
        setSessionsOpen(false)
        void agent.create()
      }}
      onImport={() => {
        setSessionsOpen(false)
        void agent.importFile()
      }}
    />
  )

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Popover
          open={sessionsOpen}
          onOpenChange={setSessionsOpen}
          align="start"
          width={260}
          trigger={(
            <button className={styles.trigger} type="button" title={title}>
              {active === null
                ? null
                : <span className={cx(styles.statusDot, dotClass)} />}
              <Text strong truncate className={styles.triggerTitle}>{title}</Text>
              <Icon name="nav.chevron-down" className={styles.triggerCaret} />
            </button>
          )}
        >
          {picker}
        </Popover>

        {active === null
          ? null
          : <span className={styles.path} title={active.cwd}>{active.cwd}</span>}

        <span className={styles.spacer} />

        {activeId === null || active === null
          ? null
          : (
              <SessionMenu
                title={active.title}
                model={active.model}
                modelOptions={modelOptions}
                thinking={agent.runtime?.thinking ?? "off"}
                levels={levels}
                autoCompaction={agent.runtime?.autoCompaction ?? true}
                autoRetry={agent.runtime?.autoRetry ?? true}
                busy={agent.busy}
                owned={active.owned}
                onRename={agent.rename}
                onModel={agent.chooseModel}
                onThinking={agent.chooseThinking}
                onRefresh={() => void agent.reload()}
                onToggleAutoCompaction={agent.toggleAutoCompaction}
                onToggleAutoRetry={agent.toggleAutoRetry}
                onCompact={agent.compact}
                onClone={() => agent.clone(activeId)}
                onExport={() => agent.exportHtml(activeId)}
                onTakeover={() => agent.takeover(activeId)}
                onRemove={() => void agent.remove(activeId)}
              />
            )}
      </header>

      {active === null
        ? (
            <Flex justify="center" align="center" className={styles.emptyPanel}>
              <div className={styles.welcome}>
                <div className={styles.welcomeHead}>
                  <Text strong>开始一个会话</Text>
                  <Text size="sm" tone="muted">选择已有会话继续, 或新建 / 导入</Text>
                </div>
                <Scroll maxHeight={280}>
                  {picker}
                </Scroll>
              </div>
            </Flex>
          )
        : (
            <div className={styles.chatBody}>
              <TranscriptView
                key={activeId ?? "none"}
                items={agent.messages}
                cwd={active.cwd}
                onRegenerate={agent.regenerate}
                onEdit={agent.editUser}
                onFork={agent.fork}
              />
              <Composer
                busy={agent.busy}
                commands={agent.runtime?.commands ?? []}
                usage={agent.runtime?.usage ?? null}
                model={active.model}
                thinking={agent.runtime?.thinking ?? null}
                queueText={agent.queueText}
                onSend={agent.send}
                onStop={agent.interrupt}
                onTakeQueue={agent.takeQueue}
              />
            </div>
          )}

      <UiRequestDialog request={agent.request} onAnswer={agent.answer} onCancel={agent.cancel} />
    </div>
  )
}
