---
"@iotabox/types": minor
---

toast API 收紧为纯文本: `ctx.toast(text: string): Promise<void>`, 移除 ToastOptions / ToastHandle 与级别 / 超时 / 手动关闭, NotifyOptions 独立
