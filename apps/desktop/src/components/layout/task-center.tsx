import type { ReactNode } from "react"
import type { TaskView } from "@/stores/workbench"
import { Icon } from "@iotabox/icons"
import { colorClass, cx, Empty, IconButton, List, ListItem, Popover, Progress, Text } from "@iotabox/ui"
import { useState } from "react"
import { useWorkbench } from "@/hooks/workbench"
import { closeTask, taskPhaseColor } from "@/runtime/tasks"
import styles from "./task-center.module.css"

function primaryTask(tasks: TaskView[]): TaskView | undefined {
  return tasks.find(task => task.phase === "failed")
    ?? tasks.find(task => task.phase === "closing")
    ?? tasks.find(task => task.phase === "live")
    ?? tasks[0]
}

function TaskRow({ task }: Readonly<{ task: TaskView }>): ReactNode {
  const progress = task.progress
  const label = progress?.label

  return (
    <ListItem
      revealActions
      titleWidth="calc(var(--iotabox-space-unit) * 30)"
      icon={<span className={cx(styles.state, colorClass[taskPhaseColor[task.phase]])} />}
      title={task.title}
      tooltip={task.title}
      side={(
        <div className={styles.progress}>
          {task.detail === null && label === undefined
            ? null
            : (
                <div className={styles.progressLine}>
                  {task.detail === null
                    ? null
                    : (
                        <Text size="sm" tone="muted" truncate className={styles.progressText} title={task.detail}>
                          {task.detail}
                        </Text>
                      )}
                  {label === undefined
                    ? null
                    : <Text size="sm" tone="muted" className={styles.progressLabel}>{label}</Text>}
                </div>
              )}
          {progress === null
            ? null
            : <Progress value={progress.value} />}
        </div>
      )}
      actions={(
        <IconButton
          label="关闭任务"
          size="sm"
          disabled={task.phase === "closing"}
          onClick={() => closeTask(task.id)}
        >
          <Icon name="action.close" />
        </IconButton>
      )}
    />
  )
}

export function TaskCenter(): ReactNode {
  const { tasks } = useWorkbench()
  const [open, setOpen] = useState(false)
  const current = primaryTask(tasks)
  const running = tasks.filter(task => task.phase === "live" || task.phase === "closing").length

  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      align="end"
      width={440}
      trigger={(
        <div className={styles.summary}>
          <Icon name="shell.instances" className={styles.icon} />
          {current === undefined
            ? (
                <Text size="sm" tone="muted" truncate className={styles.title}>
                  暂无任务
                </Text>
              )
            : (
                <div className={styles.main}>
                  <div className={styles.titleRow}>
                    <span className={cx(styles.state, colorClass[taskPhaseColor[current.phase]])} />
                    <Text size="sm" truncate className={styles.title}>{current.title}</Text>
                    {running === 0
                      ? null
                      : <span className={styles.count}>{running}</span>}
                  </div>
                  {current.progress === null
                    ? null
                    : <Progress value={current.progress.value} />}
                </div>
              )}
          <Icon
            name={open
              ? "nav.chevron-down"
              : "nav.chevron-left"}
            className={styles.chevron}
          />
        </div>
      )}
    >
      {tasks.length === 0
        ? <Empty title="暂无任务" />
        : (
            <List gap={1}>
              {tasks.map(task => <TaskRow key={task.id} task={task} />)}
            </List>
          )}
    </Popover>
  )
}
