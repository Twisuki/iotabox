import type { Context, SpawnHandle } from "@iotabox/types"

export const PROCESS_DEMO_SCRIPT = [
  "const readline = require('node:readline');",
  "const rl = readline.createInterface({ input: process.stdin });",
  "console.log('READY {\"ok\":true}');",
  "console.error('demo stderr line');",
  "rl.on('line', (line) => {",
  "  if (line === 'exit') { console.log('bye'); process.exit(0); }",
  "  console.log('echo: ' + line);",
  "});",
].join("\n")

export async function readLines(stream: ReadableStream<Uint8Array>, onLine: (line: string) => void): Promise<void> {
  const reader = stream.getReader()
  const decoder = new TextDecoder()
  let rest = ""

  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done)
        break
      rest += decoder.decode(value, { stream: true })
      const lines = rest.split(/\r?\n/)
      rest = lines.pop() ?? ""
      for (const line of lines) {
        if (line !== "")
          onLine(line)
      }
    }
    const tail = (rest + decoder.decode()).trim()
    if (tail !== "")
      onLine(tail)
  }
  finally {
    reader.releaseLock()
  }
}

export async function spawnDemo(ctx: Context, append: (line: string) => void): Promise<SpawnHandle> {
  const handle = await ctx.process.spawn("node", ["-e", PROCESS_DEMO_SCRIPT], {
    stdin: true,
    stdout: true,
    stderr: true,
  })
  append(`spawn ${handle.id} pid=${handle.pid}`)
  handle.onExit((exit) => {
    append(`exit ${exit.reason} code=${String(exit.code)} signal=${String(exit.signal)} tail=${exit.stderrTail.join(" | ")}`)
  })
  if (handle.stdout !== null)
    void readLines(handle.stdout, line => append(`out: ${line}`))
  if (handle.stderr !== null)
    void readLines(handle.stderr, line => append(`err: ${line}`))
  return handle
}

export async function runExec(ctx: Context, append: (line: string) => void): Promise<void> {
  try {
    const result = await ctx.process.exec("node", ["-e", "console.log('exec ok')"])
    append(`exec code=${result.code} stdout=${result.stdout.trim()} stderr=${result.stderr.trim()}`)
  }
  catch (error) {
    append(`exec 失败: ${String(error)}`)
  }
}
