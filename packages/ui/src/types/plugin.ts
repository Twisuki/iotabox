import type { Context } from "@iotabox/types"
import type { ReactNode } from "react"

export type PluginComponent = (props: { ctx: Context }) => ReactNode
