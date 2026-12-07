import { defineConfig } from "vite"

export function pluginConfig() {
  return defineConfig({
    build: {
      lib: {
        entry: "src/index.tsx",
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
        ],
      },
      outDir: "dist",
      emptyOutDir: true,
    },
  })
}
