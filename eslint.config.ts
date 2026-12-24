import antfu from "@antfu/eslint-config"

export default antfu({
  typescript: true,
  react: true,
  markdown: false,
  stylistic: {
    quotes: "double",
  },
  formatters: true,
}, {
  rules: {
    "react/naming-convention-context-name": "off",
  },
}, {
  files: ["packages/ui/**", "packages/icons/**"],
  rules: {
    "react-refresh/only-export-components": "off",
  },
}, {
  files: ["apps/desktop/src/pages/agent/tools/**"],
  rules: {
    "react-refresh/only-export-components": "off",
  },
}, {
  files: ["plugins/*/src/index.tsx"],
  rules: {
    "react-refresh/only-export-components": "off",
  },
})
