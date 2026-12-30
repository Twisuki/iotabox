import type { WidgetPlacement } from "@iotabox/types"
import type { ReactNode } from "react"
import type { CatalogWidget } from "../lib/catalog"
import type { BuiltinWidgetProps } from "@/widgets"
import { widgetInstanceId } from "@iotabox/core"
import { Button, Flex, Spinner, Text } from "@iotabox/ui"
import { useEffect, useRef, useState } from "react"
import { ErrorBoundary } from "@/components/error-boundary"
import { closeWidget, openWidget, setWidgetSize } from "@/runtime/host"
import { registerWidgetSlot, setWidgetFrameReady, unregisterWidgetSlot } from "@/runtime/sandbox/surface"
import { BUILTIN_PLUGIN_ID } from "@/widgets"
import styles from "./widget-host.module.css"

interface MountProps {
  placement: WidgetPlacement
  entry: CatalogWidget
  modes: Record<string, string>
  onInstance?: (instanceId: string | null) => void
}

function messageOf(error: unknown): string {
  return error instanceof Error
    ? error.message
    : String(error)
}

function WidgetMount({ placement, entry, modes, onInstance }: Readonly<MountProps>): ReactNode {
  const [error, setError] = useState<string | null>(null)
  const [ready, setReady] = useState(false)
  const [visible, setVisible] = useState(true)
  const [token, setToken] = useState(0)
  const frameRef = useRef<HTMLDivElement>(null)
  const slotRef = useRef<HTMLDivElement>(null)
  const instanceId = widgetInstanceId(placement.id)

  useEffect(() => {
    const slot = slotRef.current
    if (slot === null)
      return
    let cancelled = false
    registerWidgetSlot(instanceId, slot)
    setWidgetFrameReady(instanceId, false)
    setReady(false)
    setError(null)
    openWidget(placement.pluginId, entry.id, placement.id, modes, placement.config).then(() => {
      if (cancelled)
        return
      setReady(true)
      setWidgetFrameReady(instanceId, true)
      onInstance?.(instanceId)
    }).catch((caught: unknown) => {
      if (!cancelled)
        setError(messageOf(caught))
    })
    return () => {
      cancelled = true
      onInstance?.(null)
      setWidgetFrameReady(instanceId, false)
      unregisterWidgetSlot(instanceId, slot)
      void closeWidget(placement.id).catch(() => undefined)
    }
  }, [
    placement.pluginId,
    placement.id,
    placement.config,
    modes,
    entry.id,
    onInstance,
    instanceId,
    token,
  ])

  useEffect(() => {
    if (!ready)
      return
    setWidgetSize(instanceId, placement.w, placement.h)
  }, [
    ready,
    instanceId,
    placement.w,
    placement.h,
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

  return (
    <div ref={frameRef} className={styles.frame}>
      <div ref={slotRef} className={styles.slot} />
      {error !== null
        ? (
            <Flex direction="column" align="center" justify="center" gap={2} className={styles.overlay}>
              <Text size="sm" tone="muted">{error}</Text>
              <Button size="sm" variant="outline" onClick={() => setToken(value => value + 1)}>重试</Button>
            </Flex>
          )
        : ready === false
          ? (
              <Flex justify="center" align="center" className={styles.overlay}>
                <Spinner size="sm" />
              </Flex>
            )
          : null}
    </div>
  )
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
export function WidgetHost({ placement, entry, modes, refreshToken, onInstance }: Readonly<{
  placement: WidgetPlacement
  entry: CatalogWidget
  modes: Record<string, string>
  refreshToken?: number
  onInstance?: (instanceId: string | null) => void
}>): ReactNode {
  if (placement.pluginId === BUILTIN_PLUGIN_ID)
    return <BuiltinMount key={refreshToken ?? 0} placement={placement} entry={entry} modes={modes} />

  return (
    <WidgetMount
      key={refreshToken ?? 0}
      placement={placement}
      entry={entry}
      modes={modes}
      onInstance={onInstance}
    />
  )
}
