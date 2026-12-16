import type { ReactNode } from "react"
import { Icon } from "@iotabox/icons"
import { cx, Scroll, Text } from "@iotabox/ui"
import { openPage } from "@/runtime/host"
import { useAgentStore } from "@/stores/agent"
import styles from "./session.module.css"

const STATUS_LABELS: Record<string, string> = {
  starting: "启动中",
  idle: "空闲",
  running: "运行中",
  stopped: "已停止",
}

/** 内置 Agent 会话状态: 只读展示探测结果与会话列表 */
export function SessionWidget(): ReactNode {
  const probe = useAgentStore(state => state.probe)
  const sessions = useAgentStore(state => state.sessions)
  const activeId = useAgentStore(state => state.activeId)

  const running = sessions.filter(session => session.status === "running").length
  const status = probe === null
    ? "检测中"
    : probe.supported
      ? "pi 可用"
      : "pi 不可用"

  return (
    <div className={styles.widget}>
      <div className={styles.summary}>
        <button
          type="button"
          className={styles.head}
          onClick={() => openPage("agent")}
        >
          <Icon name="content.message" />
          <Text strong truncate>{status}</Text>
        </button>
        <Text size="sm" tone="muted">
          {running}
          {" "}
          运行中 /
          {" "}
          {sessions.length}
          {" "}
          个会话
        </Text>
      </div>

      <Scroll grow className={styles.scroll}>
        {sessions.length === 0
          ? <Text size="sm" tone="muted">还没有会话</Text>
          : sessions.map(session => (
              <div
                key={session.id}
                className={cx(styles.item, session.id === activeId && styles.active)}
              >
                <span className={cx(styles.dot, session.status === "running" && styles.running)} />
                <Text truncate className={styles.title}>{session.title}</Text>
                <Text size="sm" tone="muted">{STATUS_LABELS[session.status] ?? session.status}</Text>
              </div>
            ))}
      </Scroll>
    </div>
  )
}
