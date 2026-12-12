import type { Plugin } from "vite"
import { fileURLToPath } from "node:url"
import { HOST_MODULES } from "@iotabox/plugin-build"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

const SHARED_DIR = "src/runtime/shared"

function sharedInputs(): Record<string, string> {
  const entries = HOST_MODULES.map(item => [
    `shared/${item.entry}`,
    fileURLToPath(new URL(`./${SHARED_DIR}/${item.entry}.ts`, import.meta.url)),
  ] as const)

  return Object.fromEntries(entries)
}

/** 注入插件 import map, 使外部插件的裸标识符指向宿主模块实例 */
function sharedImportMap(): Plugin {
  let dev = false

  return {
    name: "iotabox-shared-import-map",
    configResolved(config) {
      dev = config.command === "serve"
    },
    transformIndexHtml: {
      order: "pre",
      handler(html) {
        const imports = Object.fromEntries(HOST_MODULES.map(item => [
          item.specifier,
          dev
            ? `/${SHARED_DIR}/${item.entry}.ts`
            : `/shared/${item.entry}.js`,
        ]))
        const tag = `<script type="importmap">${JSON.stringify({ imports }, null, 2)}</script>`
        return html.replace(/(\n\s*)<\/head>/u, (_, gap: string) => `\n${gap.slice(1)}  ${tag}\n${gap.slice(1)}</head>`)
      },
    },
  }
}

export default defineConfig({
  plugins: [
    react(),
    sharedImportMap(),
  ],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
    dedupe: ["react", "react-dom"],
  },
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
  },
  build: {
    target: "es2022",
    rolldownOptions: {
      preserveEntrySignatures: "exports-only",
      input: {
        main: fileURLToPath(new URL("./index.html", import.meta.url)),
        ...sharedInputs(),
      },
      output: {
        entryFileNames: chunk => (chunk.name.startsWith("shared/")
          ? `${chunk.name}.js`
          : "assets/[name]-[hash].js"),
      },
    },
  },
})
