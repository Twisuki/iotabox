export interface TaskProgress {
  /** 0 到 1, 省略表示不确定进度 */
  value?: number
  /** 进度旁的文字 */
  label?: string
}

export interface TaskOptions {
  title: string
  detail?: string
  progress?: TaskProgress
  /** 用户点关闭时调用, 用于取消真实工作 */
  onClose?: () => void | Promise<void>
}

export interface TaskHandle {
  readonly id: string
  setTitle: (title: string) => void
  setDetail: (detail: string | null) => void
  setProgress: (progress: TaskProgress | null) => void
  finish: () => void
  fail: (detail?: string) => void
  remove: () => void
}

export interface TaskApi {
  create: (options: TaskOptions) => Promise<TaskHandle>
}
