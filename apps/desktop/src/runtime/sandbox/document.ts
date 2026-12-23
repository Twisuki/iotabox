import { SANDBOX_BASE_CSS } from "./theme"

const SANDBOX_CSP = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; base-uri 'none'; form-action 'none'; frame-src 'none'; object-src 'none'"

export interface SandboxDocumentInput {
  runtimeJs: string
  runtimeCss: string
  bootstrapJs: string
  pluginJs: string
  pluginCss?: string | null
  themeCss: string
}

function escapeScript(code: string): string {
  return code.replace(/<\/script/giu, "<\\/script")
}

function escapeStyle(css: string): string {
  return css.replace(/<\/style/giu, "<\\/style")
}

/** 组装沙箱 iframe 的 srcdoc: CSP, 基础与主题样式, 运行时, 插件与引导脚本 */
export function buildSandboxDocument(input: SandboxDocumentInput): string {
  const style = [
    input.runtimeCss,
    input.pluginCss ?? "",
  ].filter(Boolean).join("\n")
  return [
    "<!doctype html>",
    "<html><head><meta charset=\"utf-8\">",
    `<meta http-equiv="Content-Security-Policy" content="${SANDBOX_CSP}">`,
    `<style>${escapeStyle(SANDBOX_BASE_CSS)}</style>`,
    `<style data-iotabox-theme>${escapeStyle(input.themeCss)}</style>`,
    `<style>${escapeStyle(style)}</style>`,
    "</head><body>",
    "<div id=\"root\"></div>",
    `<script>${escapeScript(input.runtimeJs)}</script>`,
    `<script>${escapeScript(input.pluginJs)}</script>`,
    `<script>${escapeScript(input.bootstrapJs)}</script>`,
    "</body></html>",
  ].join("")
}
