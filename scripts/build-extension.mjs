import process from "node:process"
import { fileURLToPath } from "node:url"
import { build } from "esbuild"

const root = fileURLToPath(new URL("../", import.meta.url))

const result = await build({
  entryPoints: [`${root}/packages/pi-extension/src/index.ts`],
  outfile: `${root}/packages/pi-extension/dist/index.mjs`,
  bundle: true,
  format: "esm",
  platform: "node",
  target: "node20",
  packages: "external",
  logLevel: "info",
})

if (result.errors.length > 0)
  process.exit(1)
