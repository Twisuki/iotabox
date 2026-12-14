import type { Context, ViewComponent, WidgetEntry, WidgetPlacement } from "@iotabox/types"
import type { ReactNode } from "react"
import { Button, Flex, Spinner, Text } from "@iotabox/ui"
import { useEffect, useState } from "react"
import { ErrorBoundary } from "@/components/error-boundary"
import { closeWidget, getInstance, openWidget } from "@/runtime/host"
import styles from "./widget-host.module.css"

interface Mounted {
  ctx: Context
  view: ViewComponent
}

interface MountProps {
  placement: WidgetPlacement
  entry: WidgetEntry
  onRetry: () => void
}

function messageOf(error: unknown): string {
  return error instanceof Error
    ? error.message
    : String(error)
}

function WidgetMount({ placement, entry, onRetry }: Readonly<MountProps>): ReactNode {
  const [mounted, setMounted] = useState<Mounted | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [token, setToken] = useState(0)

  useEffect(() => {
    let cancelled = false

    openWidget(placement, entry.id).then((instanceId) => {
      const instance = getInstance(instanceId)
      if (cancelled || instance?.ui === undefined)
        return
      setMounted({ ctx: instance.ctx, view: instance.ui })
    }).catch((caught: unknown) => {
      if (!cancelled)
        setError(messageOf(caught))
    })

    return () => {
      cancelled = true
      void closeWidget(placement.id).catch(() => undefined)
    }
  }, [placement, entry.id])

  useEffect(() => {
    const interval = entry.interval
    if (interval === undefined)
      return

    const timer = setInterval(() => {
      setToken(value => value + 1)
    }, interval)

    return () => {
      clearInterval(timer)
    }
  }, [entry.interval])

  if (error !== null) {
    return (
      <Flex direction="column" align="center" justify="center" gap={2} className={styles.state}>
        <Text size="sm" tone="muted">{error}</Text>
        <Button size="sm" variant="outline" onClick={onRetry}>重试</Button>
      </Flex>
    )
  }

  if (mounted === null) {
    return (
      <Flex justify="center" align="center" className={styles.state}>
        <Spinner size="sm" />
      </Flex>
    )
  }

  const View = mounted.view as (props: { ctx: Context }) => ReactNode

  return (
    <div className={styles.frame}>
      <ErrorBoundary onError={caught => setError(caught.message)}>
        <View key={token} ctx={mounted.ctx} />
      </ErrorBoundary>
    </div>
  )
}

/** 挂载一个小组件实例; 失败或主动重试时整体重建, 顺手停掉旧实例 */
export function WidgetHost({ placement, entry }: Readonly<{ placement: WidgetPlacement, entry: WidgetEntry }>): ReactNode {
  const [attempt, setAttempt] = useState(0)

  return (
    <WidgetMount
      key={attempt}
      placement={placement}
      entry={entry}
      onRetry={() => setAttempt(value => value + 1)}
    />
  )
}
