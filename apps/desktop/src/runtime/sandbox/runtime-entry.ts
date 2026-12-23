import * as icons from "@iotabox/icons"
import * as types from "@iotabox/types"
import * as ui from "@iotabox/ui"
import * as React from "react"
import * as ReactDOM from "react-dom"
import * as ReactDOMClient from "react-dom/client"
import * as jsxRuntime from "react/jsx-runtime"

const runtime = {
  react: React,
  jsxRuntime,
  reactDom: ReactDOM,
  reactDomClient: ReactDOMClient,
  types,
  ui,
  icons,
}

;(globalThis as typeof globalThis & { __iotabox?: typeof runtime }).__iotabox = runtime
