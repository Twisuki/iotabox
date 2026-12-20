import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { ErrorBoundary } from "@/components/error-boundary"
import { initRuntime } from "@/runtime/host"
import { installNativeBehaviors } from "@/runtime/native"
import { App } from "./app"
import "./styles/global.css"

installNativeBehaviors()

void initRuntime().finally(() => {
  const container = document.querySelector("#root")
  if (!container)
    throw new Error("root element is missing")

  createRoot(container).render(
    <StrictMode>
      <ErrorBoundary
        onClose={() => window.location.reload()}
        closeLabel="重新加载"
      >
        <App />
      </ErrorBoundary>
    </StrictMode>,
  )
})
