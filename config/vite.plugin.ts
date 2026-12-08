import { defineConfig } from "vite"

export interface PluginBuildOptions {
  entry?: string
}

export function pluginConfig(options: PluginBuildOptions = {}) {
  return defineConfig({
    build: {
      lib: {
        entry: options.entry ?? "src/index.tsx",
        formats: ["es"],
        fileName: "index",
      },
      rollupOptions: {
        external: [
          "react",
          "react-dom",
          "react/jsx-runtime",
          "@iotabox/types",
          "@iotabox/ui",
          "@iotabox/icons",
        ],
      },
      outDir: "dist",
      emptyOutDir: true,
    },
  })
}
