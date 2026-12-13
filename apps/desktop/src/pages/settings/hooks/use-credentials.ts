import type { CredentialSnapshot } from "@/runtime/agent/credentials"
import type { PageContext } from "@/runtime/page-context"
import { useCallback, useEffect, useState } from "react"
import { messageOf } from "../lib"

export interface CredentialsState {
  snapshot: CredentialSnapshot | null
  error: string | null
  adding: boolean
  setAdding: (adding: boolean) => void
  save: (provider: string, key: string) => void
  remove: (provider: string) => void
  openDir: () => void
}

export function useCredentials(page: PageContext): CredentialsState {
  const [snapshot, setSnapshot] = useState<CredentialSnapshot | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)

  const load = useCallback(async (): Promise<void> => {
    try {
      setSnapshot(await page.credentials.load())
      setError(null)
    }
    catch (caught) {
      setError(messageOf(caught))
    }
  }, [page])

  const probe = useCallback(async (): Promise<void> => {
    const active = await page.credentials.probe().catch(() => null)
    setSnapshot(current => current === null
      ? current
      : { ...current, active })
  }, [page])

  const refresh = useCallback(async (): Promise<void> => {
    await load()
    await probe()
  }, [load, probe])

  const save = useCallback((provider: string, key: string): void => {
    void page.credentials.save(provider, key)
      .then(async () => {
        setAdding(false)
        await refresh()
        await page.notify({
          level: "success",
          title: "已保存凭据",
          body: "现有 agent 进程已关闭, 新会话生效",
        })
      })
      .catch((caught: unknown) => page.notify({
        level: "error",
        title: "保存凭据失败",
        body: messageOf(caught),
      }))
  }, [page, refresh])

  const remove = useCallback((provider: string): void => {
    void page.alert({
      level: "warn",
      title: `移除 ${provider}`,
      body: "会删除 pi 的 auth.json 里的这条凭据",
      confirmText: "移除",
      danger: true,
    }).then(async (confirmed) => {
      if (!confirmed)
        return

      await page.credentials.remove(provider)
      await refresh()
    }).catch((caught: unknown) => page.notify({
      level: "error",
      title: "移除凭据失败",
      body: messageOf(caught),
    }))
  }, [page, refresh])

  const openDir = useCallback((): void => {
    void page.credentials.open().catch((caught: unknown) => page.notify({
      level: "error",
      title: "打开目录失败",
      body: messageOf(caught),
    }))
  }, [page])

  useEffect(() => {
    void refresh()
  }, [refresh])

  return {
    snapshot,
    error,
    adding,
    setAdding,
    save,
    remove,
    openDir,
  }
}
