import type { HostInfo, HostPathKind } from "@iotabox/types"
import type { ReactNode } from "react"
import type { PageContext } from "@/runtime/page-context"
import { Button, Flex, List, ListItem, Panel } from "@iotabox/ui"
import { notifyError } from "./lib"

const PATH_ROWS: Array<{ key: HostPathKind, title: string, pick: (info: HostInfo) => string }> = [
  {
    key: "root",
    title: "根目录",
    pick: info => info.paths.root,
  },
  {
    key: "data",
    title: "数据目录",
    pick: info => info.paths.data,
  },
  {
    key: "plugins",
    title: "插件目录",
    pick: info => info.paths.plugins,
  },
  {
    key: "logs",
    title: "日志目录",
    pick: info => info.paths.logs,
  },
  {
    key: "temp",
    title: "临时目录",
    pick: info => info.paths.temp,
  },
  {
    key: "agent",
    title: "Agent 目录",
    pick: info => info.paths.agent,
  },
  {
    key: "workspace",
    title: "Agent 工作区",
    pick: info => info.paths.workspace,
  },
]

export function AboutPage({ page, info }: Readonly<{
  page: PageContext
  info: HostInfo
}>): ReactNode {
  const openPath = (kind: HostPathKind): void => {
    void page.host.openPath(kind).catch((caught: unknown) => notifyError(page, "打开目录失败", caught))
  }

  const restart = (): void => {
    void page.alert({
      level: "warn",
      title: "重启工具箱",
      body: "实例与 agent 会话都会中断, 重启后按快照恢复",
      confirmText: "重启",
      danger: true,
    }).then((confirmed) => {
      if (confirmed)
        void page.host.restart()
    })
  }

  const quit = (): void => {
    void page.alert({
      level: "warn",
      title: "退出工具箱",
      body: "所有实例与窗口都会关闭",
      confirmText: "退出",
      danger: true,
    }).then((confirmed) => {
      if (confirmed)
        void page.host.quit()
    })
  }

  return (
    <Flex direction="column" gap={4}>
      <Panel title="版本与路径">
        <List dividers>
          <ListItem title="版本" description={info.version} />
          <ListItem title="标识" description={info.identifier} />
          {PATH_ROWS.map(row => (
            <ListItem
              key={row.key}
              title={row.title}
              description={row.pick(info)}
              selectableDescription
              actions={<Button size="sm" variant="outline" onClick={() => openPath(row.key)}>打开</Button>}
            />
          ))}
        </List>
      </Panel>

      <Panel title="操作">
        <Flex justify="end" gap={2}>
          <Button onClick={restart}>重启工具箱</Button>
          <Button color="red" onClick={quit}>退出工具箱</Button>
        </Flex>
      </Panel>
    </Flex>
  )
}
