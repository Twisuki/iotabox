import type { PageContext } from "@/runtime/page-context"

export function messageOf(error: unknown): string {
  return error instanceof Error
    ? error.message
    : String(error)
}

export async function notifyError(page: PageContext, title: string, error: unknown): Promise<void> {
  await page.notify({
    level: "error",
    title,
    body: messageOf(error),
  })
}
