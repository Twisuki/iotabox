import type { ErrorInfo, ReactNode } from "react"
import { Button, Empty, Flex } from "@iotabox/ui"
import { Component } from "react"
import styles from "./error-boundary.module.css"

export interface ErrorBoundaryProps {
  children: ReactNode
  onError?: (error: Error) => void
  onClose?: () => void
  closeLabel?: string
}

interface ErrorBoundaryState {
  error: Error | null
}

/** 兜底渲染错误, 内容区与宿主外壳各用一层 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  override state: ErrorBoundaryState = { error: null }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error }
  }

  override componentDidCatch(error: Error, _info: ErrorInfo): void {
    this.props.onError?.(error)
  }

  private readonly reset = (): void => {
    this.setState({ error: null })
  }

  override render(): ReactNode {
    const { error } = this.state
    if (error === null)
      return this.props.children

    return (
      <div className={styles.fallback}>
        <Empty title="页面出错" description={error.message} selectable />
        <Flex gap={2}>
          <Button onClick={this.reset}>重试</Button>
          {this.props.onClose === undefined
            ? null
            : (
                <Button color="red" onClick={this.props.onClose}>
                  {this.props.closeLabel ?? "关闭标签"}
                </Button>
              )}
        </Flex>
      </div>
    )
  }
}
