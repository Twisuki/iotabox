import type { ReactNode } from "react"
import type { PageContext } from "@/runtime/page-context"
import { Button, Divider, Empty, Flex, List, ListItem, Panel, Spinner, Text } from "@iotabox/ui"
import { useCredentials } from "../hooks/use-credentials"
import { CredentialDialog } from "./credential-dialog"
import { SettingRow } from "./setting-row"

function statusOf(provider: string, active: string[] | null): string {
  if (active === null)
    return "状态未知"
  return active.includes(provider)
    ? "可用"
    : "未生效"
}

export function CredentialPanel({ page }: Readonly<{ page: PageContext }>): ReactNode {
  const { snapshot, error, adding, setAdding, save, remove, openDir } = useCredentials(page)

  return (
    <Panel
      title="凭据"
      actions={<Button size="sm" onClick={() => setAdding(true)}>添加凭据</Button>}
    >
      <Flex direction="column" gap={3}>
        {error === null
          ? null
          : <Text size="sm" color="red">{error}</Text>}

        {snapshot === null
          ? (
              <Flex justify="center">
                <Spinner />
              </Flex>
            )
          : snapshot.entries.length === 0
            ? <Empty title="还没有凭据" description="添加 API key 后, 会话里即可选择该 provider 的模型" />
            : (
                <List dividers>
                  {snapshot.entries.map(item => (
                    <ListItem
                      key={item.provider}
                      title={item.provider}
                      description={`${item.kind === "key"
                        ? "API key"
                        : item.kind} · ${statusOf(item.provider, snapshot.active)}`}
                      actions={(
                        <Button size="sm" variant="outline" color="red" onClick={() => remove(item.provider)}>
                          移除
                        </Button>
                      )}
                    />
                  ))}
                </List>
              )}

        <Divider />

        <SettingRow title="pi 配置目录" description={snapshot?.dir ?? "未解析到 pi 的 agent 目录"}>
          <Flex justify="end">
            <Button size="sm" variant="outline" onClick={openDir}>打开</Button>
          </Flex>
        </SettingRow>

        <Text size="sm" tone="muted">
          这里只写入 API key. 需要浏览器跳转的 OAuth 登录 (订阅类账号) 请在终端运行 pi 后用 /login.
        </Text>
        <Text size="sm" tone="muted">
          改动凭据会关闭现有 agent 进程, 新会话生效.
        </Text>
      </Flex>

      <CredentialDialog
        open={adding}
        onClose={() => setAdding(false)}
        onSave={save}
      />
    </Panel>
  )
}
