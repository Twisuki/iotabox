import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { initRuntime } from "@/runtime/host"
import { App } from "./app"
import "./styles/global.css"

void initRuntime().finally(() => {
  const container = document.querySelector("#root")
  if (!container)
    throw new Error("root element is missing")

  createRoot(container).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
})
