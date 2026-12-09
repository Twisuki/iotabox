import { defineConfig } from "tsdown"

export default defineConfig({
  entry: ["src/index.tsx"],
  format: ["esm"],
  outExtensions: () => ({ js: ".js", dts: ".d.ts" }),
  dts: true,
})
