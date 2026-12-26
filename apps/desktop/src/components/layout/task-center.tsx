import type { ReactNode } from "react"
import type { TaskView } from "@/stores/workbench"
import { Icon } from "@iotabox/icons"
import { colorClass, cx, Empty, IconButton, List, ListItem, Progress, Scroll, Text } from "@iotabox/ui"
import { useState } from "react"
import { useWorkbench } from "@/hooks/workbench"
import { closeTask, taskPhaseColor } from "@/runtime/tasks"
import styles from "./task-center.module.css"

function primaryTask(tasks: readonly TaskView[]): TaskView | undefined {
  return tasks.find(task => task.phase === "failed")
    ?? tasks.find(task => task.phase === "closing")
    ?? tasks.find(task => task.phase === "live")
    ?? tasks[0]
}

interface MergedProgress {
  value?: number
}

function mergeProgress(tasks: readonly TaskView[]): MergedProgress | null {
  const active = tasks.filter(task => (task.phase === "live" || task.phase === "closing") && task.progress !== null)
  if (active.length === 0)
    return null

  const values: number[] = []
  for (const task of active) {
    const value = task.progress?.value
    if (value === undefined)
      return {}
    values.push(value)
  }

  return { value: values.reduce((sum, value) => sum + value, 0) / values.length }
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
  const merged = mergeProgress(tasks)

  if (tasks.length === 0 && !open)
    return null

  return (
    <>
      {current === undefined || tasks.length === 0
        ? null
        : (
            <button className={styles.trigger} type="button" onClick={() => setOpen(true)}>
              <span className={cx(styles.state, colorClass[taskPhaseColor[current.phase]])} />
              <Text size="sm" className={styles.title}>{current.title}</Text>
              {running === 0
                ? null
                : <Text size="sm" tone="muted">{running}</Text>}
              {merged === null
                ? null
                : <Progress value={merged.value} className={styles.merged} />}
            </button>
          )}

      {open
        ? (
            <div className={styles.panel} role="dialog" aria-label="任务">
              <header className={styles.panelHeader}>
                <Text strong>任务</Text>
                <IconButton label="关闭任务面板" size="sm" onClick={() => setOpen(false)}>
                  <Icon name="action.close" />
                </IconButton>
              </header>
              {tasks.length === 0
                ? (
                    <div className={styles.panelEmpty}>
                      <Empty title="暂无任务" />
                    </div>
                  )
                : (
                    <Scroll className={styles.panelBody}>
                      <List gap={1}>
                        {tasks.map(task => <TaskRow key={task.id} task={task} />)}
                      </List>
                    </Scroll>
                  )}
            </div>
          )
        : null}
    </>
  )
}
