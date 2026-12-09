import type { ReactNode } from "react"
import type { PluginInstallMode } from "@/runtime/plugins"
import type { ImportRequest } from "@/stores/workbench"
import { Badge, Button, Checkbox, Dialog, Flex, Text } from "@iotabox/ui"
import { useState } from "react"
import { usePluginImport } from "@/hooks/plugins"

const DANGEROUS = new Set([
  "fs:abs",
  "process:exec",
  "process:spawn",
  "process:open",
])

function ImportForm({ request, busy, onCancel, onConfirm }: Readonly<{
  request: ImportRequest
  busy: boolean
  onCancel: () => void
  onConfirm: (mode: PluginInstallMode) => void
}>): ReactNode {
  const [copy, setCopy] = useState(false)
  const { manifest } = request
  const capabilities = manifest.capabilities ?? []

  return (
    <Dialog
      open
      title="导入插件"
      description="插件与宿主同权限运行, 仅导入可信来源"
      width={420}
      onClose={busy
        ? undefined
        : onCancel}
      footer={(
        <>
          <Button onClick={onCancel} disabled={busy}>取消</Button>
          <Button
            variant="primary"
            loading={busy}
            onClick={() => onConfirm(copy
              ? "copied"
              : "linked")}
          >
            导入
          </Button>
        </>
      )}
    >
      <Flex direction="column" gap={3}>
        <Flex direction="column" gap={1}>
          <Text strong>{manifest.name}</Text>
          <Text size="sm" tone="muted">{`${manifest.id} / ${manifest.version} / hostApi ${manifest.hostApi}`}</Text>
          <Text size="sm" tone="muted" truncate>{request.dir}</Text>
        </Flex>

        <Flex direction="column" gap={1}>
          <Text size="sm" tone="muted">申请的能力</Text>
          {capabilities.length === 0
            ? <Text size="sm" tone="muted">无</Text>
            : (
                <Flex gap={1} wrap>
                  {capabilities.map(item => (
                    <Badge
                      key={item}
                      tone={DANGEROUS.has(item)
                        ? "danger"
                        : "default"}
                    >
                      {item}
                    </Badge>
                  ))}
                </Flex>
              )}
        </Flex>

        <Checkbox
          checked={copy}
          onChange={setCopy}
          label="复制到插件目录, 之后可一键更新"
        />
      </Flex>
    </Dialog>
  )
}

export function ImportPluginDialog(): ReactNode {
  const { request, busy, cancel, confirm } = usePluginImport()

  if (request === null)
    return null

  return (
    <ImportForm
      key={request.dir}
      request={request}
      busy={busy}
      onCancel={cancel}
      onConfirm={(mode) => {
        void confirm(mode)
      }}
    />
  )
}
