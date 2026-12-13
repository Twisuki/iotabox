import type { ToolSpec } from "../types"
import { SPECS as instanceSpecs } from "./instance"
import { SPECS as outputSpecs } from "./output"
import { SPECS as pluginSpecs } from "./plugin"
import { SPECS as sessionSpecs } from "./session"
import { SPECS as storeSpecs } from "./store"
import { SPECS as taskSpecs } from "./task"

export const SPECS: ToolSpec[] = [
  ...pluginSpecs,
  ...instanceSpecs,
  ...sessionSpecs,
  ...storeSpecs,
  ...taskSpecs,
  ...outputSpecs,
]

export const NAMES = SPECS.map(spec => spec.name)
