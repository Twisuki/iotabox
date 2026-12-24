import type { ReactNode } from "react"
import { Icon } from "@iotabox/icons"
import { IconButton, List, ListItem, Popover } from "@iotabox/ui"
import { useState } from "react"
import { openPage } from "@/runtime/host"

const PAGES = [
  { id: "home", title: "主页", icon: "plugin.house" },
  { id: "agent", title: "Agent", icon: "content.message" },
  { id: "settings", title: "设置", icon: "plugin.settings" },
] as const

export function PagesMenu(): ReactNode {
  const [open, setOpen] = useState(false)

  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      align="end"
      width={160}
      trigger={(
        <IconButton label="更多页面">
          <Icon name="action.dots" />
        </IconButton>
      )}
    >
      <List gap={1}>
        {PAGES.map(page => (
          <ListItem
            key={page.id}
            dense
            icon={<Icon name={page.icon} />}
            title={page.title}
            onClick={() => {
              setOpen(false)
              openPage(page.id)
            }}
          />
        ))}
      </List>
    </Popover>
  )
}
