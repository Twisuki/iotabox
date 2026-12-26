import { ICON_NAMES as ICONS } from "@iotabox/icons"
import { CAPABILITIES, HIGH_RISK_CAPABILITIES } from "@iotabox/types"

const SHAPE = `The module default-exports one definition object; the host reads it when the plugin loads:
  { hooks?: InstanceHooks, ui?: ViewComponent | null, widget?: WidgetEntry[] }
  Anything you export outside the default is ignored.
  The host reads a serializable descriptor (widget metadata) and runs your views and hooks inside a sandboxed iframe.
  The iframe has its own window/document; it has no access to the host DOM or localStorage. Use ctx for all host capabilities.
  Values crossing the ctx boundary must be structured-cloneable (no functions or DOM nodes in payloads).

Decide the shape first:
  Needs a persistent view (shows content and stays open while the user interacts with it) -> ui: ({ ctx }) => <View />, and manifest ui: true
  Needs home page widgets -> widget: [{ id, name, icon?, chrome?, min?, max?, interval?, modes?, actions?, view }], one entry per widget; manifest ui may stay false
  Does one thing (calls another plugin, starts or stops instances, sends notifications, writes data) -> only hooks.onInit, manifest ui: false, call ctx.self.stop() when done
  A shape without ui needs no view: the user starts it from the plugin list or a widget and it exits right after.
  "Click once to do something" in a request usually means the hooks-only shape; do not build a view for it.`

const WIDGET = `Home page widgets:
  Add "widget" to the definition object; manifest ui may stay false:
    widget: [{ id, name, icon?, chrome?, min?, max?, interval?, modes?, actions?, view }]
    id          lowercase letters, digits and hyphens, unique within the plugin
    name        header title
    icon        icon name, defaults to the plugin icon
    chrome      "card" (default) or "immersive" (transparent header, no content padding)
    min / max   WidgetSpan { w, h } on a 12-column grid, 1..12; default 2x2 and 12x12; new placements default 6x2 clamped to min/max
    interval    ms between automatic remounts; lower bound 30000 (1000 with ui:fast-refresh)
    modes       [{ id, title, options: [{ id, title }] }]; ids lowercase letters, digits and hyphens; first option is default; selected values arrive in ctx.self.args as { modes: { [groupId]: optionId }, config }
    actions     [{ id, title, icon?, enabled?, run(ctx) }]; with icon -> header button, without icon -> three-dot menu; run uses the widget instance ctx and does NOT remount the widget, update store yourself
    view        (props: { ctx, size: WidgetSpan }) => ReactNode; size changes on resize re-render only (no instance restart); use it or CSS container queries
  The host card already renders header + content; your view fills the content box (width/height 100%, min-height 0).
  Use ctx.store.instance (capability store:instance) for per-placement persisted state and ctx.store.plugin for shared plugin data.`

const PLUGIN_LAYOUT = `Plugin view layout:
  A plugin tab gets the full tab area with no outer padding; add your own padding (e.g. space-5) on your root element.
  Use the Scroll component from @iotabox/ui for scrollable areas (direction / scrollbar props) instead of raw overflow: auto.
  UI runs inside the plugin iframe: Dialog / Popover / Tooltip are clipped to the iframe viewport, so use ctx.alert / ctx.notify for host-level dialogs and notifications.
  Host global keyboard shortcuts do not fire while focus is inside the iframe.`

const FILE_LAYOUT = `Layout (relative to the agent workspace):
  <id>/manifest.json        required
  <id>/src/index.tsx        required; default-export the definition object (ui / widget / hooks)
  <id>/<id>.module.css      optional; the style file must be named <id>.module.css
Build output goes to <id>/dist as a self-contained IIFE (no import statements) produced by iotabox_plugin_build and installed by iotabox_plugin_install.`

const MANIFEST_FIELDS = `manifest fields:
  id            required; lowercase letters, digits and hyphens, dots allowed as separators
  name          required; display name
  version       required; semantic version
  hostApi       required; "^<host version>" or "*"
  entry         optional; defaults to index.js
  ui            optional; whether the plugin needs a tab view
  multiInstance optional; false means a singleton
  capabilities  optional; requested interfaces, see below
  icon          optional; host chrome icon name from the icon list; unknown values fall back to plugin.puzzle
  autostart     optional; whether it starts together with the host`

const API_CAPABILITIES = `Common APIs and the capability each needs (calling one without declaring it rejects with EPERM, which looks like a silently failing plugin):
  ctx.self.stop / abort, ctx.log, ctx.paths    granted by default, no declaration needed
  ctx.toast(text)                              toast
  ctx.notify                                   notify
  ctx.alert                                    alert
  ctx.instances.start                          instances:start
  ctx.instances.stop                           instances:stop
  ctx.process.which / ctx.process.exec         process:exec
  ctx.process.spawn                            process:spawn
  ctx.process.open                             process:open
  ctx.task.create                              task:control
  ctx.ui.setTitle / setBadge / focus / close   ui:control
  widget interval below 30s                    ui:fast-refresh
  ctx.store.plugin                             store:plugin
  ctx.store.instance                           store:instance
  ctx.fs.*                                     fs:data / fs:temp / fs:cwd / fs:abs respectively
  ctx.net.http.fetch                           net:http
  ctx.net.ws.connect                           net:ws`

const TYPES = `Types and sources:
  @iotabox/types only exists at compile time and is erased by the build; there is no .d.ts of it in the workspace.
  Read the interface list in this guide when you need a signature; do not search the filesystem for type declarations and never scan the whole disk.`

const BUILD_RULES = `Build:
  esbuild ships with the host; do not install dependencies or change the build configuration.
  Import react, react-dom, react/jsx-runtime, react-dom/client, @iotabox/types, @iotabox/ui and @iotabox/icons normally in source; the build maps them to the runtime injected by the host (globalThis.__iotabox), so never bundle them or list them in dependencies.
  Other packages (e.g. @tabler/icons-react) may be listed in dependencies and are bundled into the artifact.
  CSS Module class names are renamed to <id>_<class>, so the file must be named <id>.module.css or styles from different plugins collide.
  A failed build returns the esbuild stderr; fix the source as the message says.
  Building neither installs nor asks the user, so you can run it repeatedly until it passes; installing is a separate step that asks the user to confirm the manifest and capabilities.
  Every build clears <id>/dist before writing, so you never need to clean it; read files under dist when you need to inspect the artifact.`

const LAUNCHER = `Starting external programs:
  The iotabox_launch tool is always available; parameters: command, args, cwd, env, name.
  The equivalent API in plugin code: ctx.instances.start("launcher", { command, args?, cwd?, env?, name? }).
  Startup is asynchronous: a successful call only means the request was handed over, and the outcome comes back as a notification, so do not poll the process.
  Use ctx.process.which when you need to resolve a command path.`

/** 生成给 agent 看的插件开发指南 */
export function pluginGuide(hostVersion: string): string {
  const capabilities = CAPABILITIES.map((name) => {
    const risk = HIGH_RISK_CAPABILITIES.includes(name)
      ? " [high risk]"
      : ""
    return `  ${name.padEnd(20)}${risk}`
  }).join("\n")

  return [
    `iotabox plugin guide (host ${hostVersion})`,
    "",
    SHAPE,
    "",
    WIDGET,
    "",
    PLUGIN_LAYOUT,
    "",
    FILE_LAYOUT,
    "",
    MANIFEST_FIELDS,
    "",
    API_CAPABILITIES,
    "",
    TYPES,
    "",
    BUILD_RULES,
    "",
    LAUNCHER,
    "",
    "availability list:",
    capabilities,
    "",
    `Icons: ${ICONS.join(", ")}`,
    "",
    "Workflow: create the skeleton with iotabox_plugin_template (ui: false by default, pass ui: true when it needs a tab view, widget: true when it needs a home page widget), edit src/index.tsx and manifest.json, call iotabox_plugin_build until it compiles, then install it with iotabox_plugin_install.",
  ].join("\n")
}
