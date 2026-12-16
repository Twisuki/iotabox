import { Transcript } from "../chat"
import { probePi } from "../probe"
import { hasIndexLoaded, markIndexLoaded, readIndex } from "./index-file"
import { startAgentLifecycle } from "./lifecycle"
import { KEEP_SESSIONS, live, store, viewOf } from "./state"

export async function initializeAgent(): Promise<void> {
  if (hasIndexLoaded())
    return

  markIndexLoaded()
  const [probe, stored] = await Promise.all([
    probePi(),
    readIndex(),
  ])
  store().setProbe(probe)

  for (const entry of stored.slice(0, KEEP_SESSIONS)) {
    live.set(entry.id, {
      ...entry,
      starting: false,
      status: "stopped",
      owner: null,
      token: "",
      access: "exec",
      ephemeral: false,
      subscribers: new Set(),
      client: null,
      transcript: new Transcript(),
      timer: null,
    })
  }

  store().setSessions([
    ...live.values(),
  ]
    .map(viewOf)
    .sort((left, right) => right.lastActiveAt - left.lastActiveAt))

  startAgentLifecycle()
}

/** 重新探测 pi */

export * from "./commands"
export * from "./duplicate"
export * from "./import"
export * from "./sessions"
