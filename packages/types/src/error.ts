export const CONTEXT_ERROR_CODES = [
  "ENOENT",
  "EPERM",
  "EINVAL",
  "ETIMEDOUT",
  "EABORTED",
  "EUNAVAILABLE",
  "EREMOTE",
] as const

export type ContextErrorCode = (typeof CONTEXT_ERROR_CODES)[number]

export class ContextError extends Error {
  readonly code: ContextErrorCode
  override readonly cause: unknown

  constructor(code: ContextErrorCode, message: string, cause?: unknown) {
    super(message)
    this.name = "ContextError"
    this.code = code
    this.cause = cause
  }
}
