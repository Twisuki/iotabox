import type { AgentAccess } from "@iotabox/types"
import type { AgentPaths, LiveSession } from "./state"
import { createBridge } from "@iotabox/bridge"
import { DEFAULT_TITLE } from "./state"

export const bridge = createBridge()

export const DEFAULT_APPEND_PROMPT = "You are running inside the iotabox toolbox; the current working directory is your workspace."
const BRIDGE_TOOLS = [
  "iotabox_plugins",
  "iotabox_instances",
  "iotabox_start_instance",
  "iotabox_stop_instance",
  "iotabox_notify",
  "iotabox_guide",
  "iotabox_plugin_template",
  "iotabox_plugin_build",
  "iotabox_plugin_install",
  "iotabox_set_plugin",
  "iotabox_remove_plugin",
  "iotabox_rescan_plugins",
  "iotabox_tabs",
  "iotabox_focus_tab",
  "iotabox_close_tab",
  "iotabox_task_create",
  "iotabox_task_update",
  "iotabox_task_finish",
  "iotabox_toast",
  "iotabox_launch",
  "iotabox_store_get",
  "iotabox_store_set",
]
const TOOLSETS: Record<AgentAccess, string[]> = {
  read: ["read", "ls", "grep", "find"],
  write: [
    "read",
    "ls",
    "grep",
    "find",
    "edit",
    "write",
  ],
  exec: [
    "read",
    "ls",
    "grep",
    "find",
    "edit",
    "write",
    "bash",
  ],
}
export const DIALOG_METHODS = new Set(["select", "confirm", "input", "editor"])

let cachedPaths: AgentPaths | null = null
let promptWritten = ""

export async function resolvePaths(): Promise<AgentPaths> {
  if (cachedPaths !== null)
    return cachedPaths

  const host = await bridge.host.paths()
  const port = await bridge.agent.bridgePort().catch(() => 0)
  cachedPaths = {
    agent: host.agent,
    sessions: `${host.agent}/sessions`,
    workspace: `${host.agent}/workspace`,
    prompt: `${host.agent}/prompt.txt`,
    index: `${host.agent}/index.json`,
    extension: host.extension,
    bridge: port === 0
      ? ""
      : `http://127.0.0.1:${port}/rpc`,
  }
  return cachedPaths
}

export async function exists(path: string): Promise<boolean> {
  return bridge.fs.stat(path).then(() => true, () => false)
}

export async function writePromptFile(appendPrompt: string): Promise<string | null> {
  const text = appendPrompt.trim()
  if (text === "")
    return null

  const target = await resolvePaths()
  if (promptWritten !== text) {
    await bridge.fs.writeText(target.prompt, `${text}\n`)
    promptWritten = text
  }
  return target.prompt
}

export function spawnArgs(target: AgentPaths, session: LiveSession, promptPath: string | null, resume: boolean): string[] {
  const args = [
    "--mode",
    "rpc",
    "--session-dir",
    target.sessions,
  ]

  if (session.ephemeral)
    args.push("--no-session")
  else if (resume && session.sessionFile !== null)
    args.push("--session", session.sessionFile)

  if (session.owner !== null) {
    args.push("--tools", [
      ...TOOLSETS[session.access],
      ...BRIDGE_TOOLS,
    ].join(","))
  }

  if (target.extension !== "")
    args.push("--extension", target.extension)
  if (promptPath !== null)
    args.push("--append-system-prompt", promptPath)
  if (session.title !== DEFAULT_TITLE)
    args.push("--name", session.title)

  return args
}
