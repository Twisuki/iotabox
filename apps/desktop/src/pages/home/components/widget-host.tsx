import type { Context, ViewComponent, WidgetEntry, WidgetPlacement } from "@iotabox/types"
import type { ReactNode } from "react"
import { Button, Flex, Spinner, Text } from "@iotabox/ui"
import { useEffect, useRef, useState } from "react"
import { ErrorBoundary } from "@/components/error-boundary"
import { closeWidget, getInstance, openWidget } from "@/runtime/host"
import { BUILTIN_PLUGIN_ID } from "@/runtime/widgets"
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
  const [visible, setVisible] = useState(true)
  const [token, setToken] = useState(0)
  const frameRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let cancelled = false

    openWidget(placement.pluginId, entry.id, placement.id, placement.config).then((instanceId) => {
      if (cancelled)
        return

      const instance = getInstance(instanceId)
      if (instance === undefined) {
        setError("实例没有起来, 重试一次")
        return
      }
      if (instance.view === undefined) {
        setError("插件没有提供这个小组件")
        return
      }
      setMounted({ ctx: instance.ctx, view: instance.view })
    }).catch((caught: unknown) => {
      if (!cancelled)
        setError(messageOf(caught))
    })

    return () => {
      cancelled = true
      void closeWidget(placement.id).catch(() => undefined)
    }
  }, [
    placement.pluginId,
    placement.id,
    placement.config,
    entry.id,
  ])

  useEffect(() => {
    const node = frameRef.current
    if (node === null)
      return

    const observer = new IntersectionObserver((records) => {
      const record = records[0]
      if (record !== undefined)
        setVisible(record.isIntersecting)
    })
    observer.observe(node)

    return () => {
      observer.disconnect()
    }
  }, [])

  useEffect(() => {
    const interval = entry.interval
    if (!visible || interval === undefined)
      return

    const timer = setInterval(() => {
      setToken(value => value + 1)
    }, interval)

    return () => {
      clearInterval(timer)
    }
  }, [entry.interval, visible])

  const content = error !== null
    ? (
        <Flex direction="column" align="center" justify="center" gap={2} className={styles.state}>
          <Text size="sm" tone="muted">{error}</Text>
          <Button size="sm" variant="outline" onClick={onRetry}>重试</Button>
        </Flex>
      )
    : mounted === null
      ? (
          <Flex justify="center" align="center" className={styles.state}>
            <Spinner size="sm" />
          </Flex>
        )
      : (
          <ErrorBoundary onError={caught => setError(caught.message)}>
            <View key={token} ctx={mounted.ctx} view={mounted.view} />
          </ErrorBoundary>
        )

  return (
    <div ref={frameRef} className={styles.frame}>
      {content}
    </div>
  )
}

function View({ ctx, view }: Readonly<{ ctx: Context, view: ViewComponent }>): ReactNode {
  const Component = view as (props: { ctx: Context }) => ReactNode
  return <Component ctx={ctx} />
}

/** 内置小组件不接实例, 直接用宿主组件渲染 */
function BuiltinMount({ entry }: Readonly<{ entry: WidgetEntry }>): ReactNode {
  const View = entry.view as () => ReactNode

  return (
    <div className={styles.frame}>
      <ErrorBoundary>
        <View />
      </ErrorBoundary>
    </div>
  )
}

/** 挂载一个小组件实例; 失败或主动重试时整体重建, 顺手停掉旧实例 */
export function WidgetHost({ placement, entry }: Readonly<{ placement: WidgetPlacement, entry: WidgetEntry }>): ReactNode {
  const [attempt, setAttempt] = useState(0)

  if (placement.pluginId === BUILTIN_PLUGIN_ID)
    return <BuiltinMount entry={entry} />

  return (
    <WidgetMount
      key={attempt}
      placement={placement}
      entry={entry}
      onRetry={() => setAttempt(value => value + 1)}
    />
  )
}
