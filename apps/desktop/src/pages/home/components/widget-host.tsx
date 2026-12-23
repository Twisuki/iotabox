import type { Context, WidgetPlacement, WidgetSpan, WidgetViewComponent } from "@iotabox/types"
import type { ReactNode } from "react"
import type { CatalogWidget } from "../lib/catalog"
import type { BuiltinWidgetProps } from "@/widgets"
import { Button, Flex, Spinner, Text } from "@iotabox/ui"
import { useEffect, useRef, useState } from "react"
import { ErrorBoundary } from "@/components/error-boundary"
import { closeWidget, getInstance, openWidget } from "@/runtime/host"
import { BUILTIN_PLUGIN_ID } from "@/widgets"
import styles from "./widget-host.module.css"

interface Mounted {
  ctx: Context
  view: WidgetViewComponent
}

interface MountProps {
  placement: WidgetPlacement
  entry: CatalogWidget
  modes: Record<string, string>
  onContext?: (ctx: Context | null) => void
  onInstance?: (instanceId: string | null) => void
  onRetry: () => void
}

function messageOf(error: unknown): string {
  return error instanceof Error
    ? error.message
    : String(error)
}

function WidgetMount({ placement, entry, modes, onContext, onInstance, onRetry }: Readonly<MountProps>): ReactNode {
  const [mounted, setMounted] = useState<Mounted | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [visible, setVisible] = useState(true)
  const [token, setToken] = useState(0)
  const frameRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let cancelled = false

    openWidget(placement.pluginId, entry.id, placement.id, modes, placement.config).then((instanceId) => {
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
      setMounted({
        ctx: instance.ctx,
        view: instance.view as WidgetViewComponent,
      })
      onInstance?.(instanceId)
      onContext?.(instance.ctx)
    }).catch((caught: unknown) => {
      if (!cancelled)
        setError(messageOf(caught))
    })

    return () => {
      cancelled = true
      onContext?.(null)
      onInstance?.(null)
      void closeWidget(placement.id).catch(() => undefined)
    }
  }, [
    placement.pluginId,
    placement.id,
    placement.config,
    modes,
    entry.id,
    onContext,
    onInstance,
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

  const size: WidgetSpan = {
    w: placement.w,
    h: placement.h,
  }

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
            <View key={token} ctx={mounted.ctx} view={mounted.view} size={size} />
          </ErrorBoundary>
        )

  return (
    <div ref={frameRef} className={styles.frame}>
      {content}
    </div>
  )
}

function View({ ctx, view, size }: Readonly<{ ctx: Context, view: WidgetViewComponent, size: WidgetSpan }>): ReactNode {
  const Component = view as (props: { ctx: Context, size: WidgetSpan }) => ReactNode
  return <Component ctx={ctx} size={size} />
}

/** 内置小组件不接实例, 直接用宿主组件渲染, 只把摆放与模式传进去 */
function BuiltinMount({ placement, entry, modes }: Readonly<{ placement: WidgetPlacement, entry: CatalogWidget, modes: Record<string, string> }>): ReactNode {
  const frameRef = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(true)
  const [token, setToken] = useState(0)
  const View = entry.view as unknown as (props: BuiltinWidgetProps) => ReactNode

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

  return (
    <div ref={frameRef} className={styles.frame}>
      <ErrorBoundary key={token}>
        <View placement={placement} modes={modes} />
      </ErrorBoundary>
    </div>
  )
}

/** 挂载一个小组件实例; 失败、主动重试或外部刷新时整体重建, 顺手停掉旧实例 */
export function WidgetHost({ placement, entry, modes, refreshToken, onContext, onInstance }: Readonly<{
  placement: WidgetPlacement
  entry: CatalogWidget
  modes: Record<string, string>
  refreshToken?: number
  onContext?: (ctx: Context | null) => void
  onInstance?: (instanceId: string | null) => void
}>): ReactNode {
  const [attempt, setAttempt] = useState(0)

  if (placement.pluginId === BUILTIN_PLUGIN_ID)
    return <BuiltinMount key={refreshToken ?? 0} placement={placement} entry={entry} modes={modes} />

  return (
    <WidgetMount
      key={`${attempt}-${refreshToken ?? 0}`}
      placement={placement}
      entry={entry}
      modes={modes}
      onContext={onContext}
      onInstance={onInstance}
      onRetry={() => setAttempt(value => value + 1)}
    />
  )
}
