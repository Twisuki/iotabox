import type { PluginInfo } from "@iotabox/types"
import type { ReactNode } from "react"
import type { PageContext } from "@/runtime/page-context"
import { Button, Checkbox, List, ListItem, Panel } from "@iotabox/ui"
import { notifyError } from "./lib"

export function PluginsPage({ page, plugins, onToggle }: Readonly<{
  page: PageContext
  plugins: PluginInfo[]
  onToggle: (id: string, enabled: boolean) => void
}>): ReactNode {
  const openPath = (): void => {
    void page.host.openPath("plugins").catch((caught: unknown) => notifyError(page, "打开目录失败", caught))
  }

  return (
    <Panel
      title="已安装"
      actions={<Button size="sm" onClick={openPath}>打开插件目录</Button>}
    >
      <List dividers>
        {plugins.map(plugin => (
          <ListItem
            key={plugin.id}
            title={plugin.name}
            description={`${plugin.id} · ${plugin.version} · ${plugin.source}`}
            actions={(
              <Checkbox
                checked={plugin.enabled}
                onChange={enabled => onToggle(plugin.id, enabled)}
              />
            )}
          />
        ))}
      </List>
    </Panel>
  )
}
