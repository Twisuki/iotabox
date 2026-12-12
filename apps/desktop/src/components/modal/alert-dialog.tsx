import type { ReactNode } from "react"
import { Button, Dialog } from "@iotabox/ui"
import { useWorkbench } from "@/hooks/workbench"
import { resolveAlert } from "@/runtime/host"

export function AlertDialog(): ReactNode {
  const { alerts } = useWorkbench()
  const alert = alerts.at(0)

  if (alert === undefined)
    return null

  return (
    <Dialog
      open
      title={alert.title}
      description={alert.body}
      overlayClose={false}
      onClose={() => resolveAlert(alert.id, false)}
      footer={(
        <>
          <Button onClick={() => resolveAlert(alert.id, false)}>{alert.cancelText}</Button>
          <Button
            color={alert.danger ? "red" : "primary"}
            onClick={() => resolveAlert(alert.id, true)}
          >
            {alert.confirmText}
          </Button>
        </>
      )}
    />
  )
}
