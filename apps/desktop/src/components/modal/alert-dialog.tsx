import type { ReactNode } from "react"
import { Button, Flex, Text } from "@iotabox/ui"
import { useWorkbench } from "@/hooks/workbench"
import { resolveAlert } from "@/runtime/host"
import styles from "./alert-dialog.module.css"

export function AlertDialog(): ReactNode {
  const { alerts } = useWorkbench()
  const alert = alerts.at(0)

  if (alert === undefined)
    return null

  return (
    <div className={styles.overlay}>
      <div className={styles.dialog}>
        <Text variant="subtitle">{alert.title}</Text>
        {alert.body === undefined
          ? null
          : <Text tone="muted">{alert.body}</Text>}
        <Flex gap={2} justify="end">
          <Button onClick={() => resolveAlert(alert.id, false)}>{alert.cancelText}</Button>
          <Button
            variant={alert.danger ? "danger" : "primary"}
            onClick={() => resolveAlert(alert.id, true)}
          >
            {alert.confirmText}
          </Button>
        </Flex>
      </div>
    </div>
  )
}
