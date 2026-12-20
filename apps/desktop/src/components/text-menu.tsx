import type { ReactNode } from "react"
import { ContextMenu } from "@iotabox/ui"
import { useTextMenu } from "@/hooks/text-menu"

export function TextMenu(): ReactNode {
  const { menu, close } = useTextMenu()
  if (menu === null)
    return null

  return (
    <ContextMenu
      open
      x={menu.x}
      y={menu.y}
      items={menu.items}
      onOpenChange={(open) => {
        if (!open)
          close()
      }}
    />
  )
}
