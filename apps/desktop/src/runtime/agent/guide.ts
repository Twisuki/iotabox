import { ICON_NAMES as ICONS } from "@iotabox/icons"
import { CAPABILITIES, HIGH_RISK_CAPABILITIES } from "@iotabox/types"

const SHAPE = `Decide the shape first:
  Needs a persistent view (shows content and stays open while the user interacts with it) -> ui: true, default-export a React component
  Does one thing (calls another plugin, starts or stops instances, sends notifications, writes data) -> ui: false, do the work in hooks.onInit and call ctx.self.stop() when done
  A ui: false plugin needs no entry point of its own: the user starts it from the plugin list or the home card and it exits right after.
  "Click once to do something" in a request usually means the second shape; do not build a view for it.`

const FILE_LAYOUT = `Layout (relative to the agent workspace):
  <id>/manifest.json        required
  <id>/src/index.tsx        required; default-export a React component when ui is true
  <id>/<id>.module.css      optional; the style file must be named <id>.module.css
Build output goes to <id>/dist, produced by iotabox_plugin_build and installed by iotabox_plugin_install.`

const MANIFEST_FIELDS = `manifest fields:
  id            required; lowercase letters, digits and hyphens, dots allowed as separators
  name          required; display name
  version       required; semantic version
  hostApi       required; "^<host version>" or "*"
  entry         optional; defaults to index.js
  ui            optional; whether the plugin needs a tab view
  multiInstance optional; false means a singleton
  capabilities  optional; requested interfaces, see below
  icon          optional; taken from the icon list, unknown values fall back to plugin.puzzle
  autostart     optional; whether it starts together with the host`

const API_CAPABILITIES = `Common APIs and the capability each needs (calling one without declaring it rejects with EPERM, which looks like a silently failing plugin):
  ctx.self.stop / abort, ctx.log, ctx.paths    granted by default, no declaration needed
  ctx.toast                                    toast
  ctx.notify                                   notify
  ctx.alert                                    alert
  ctx.instances.start                          instances:start
  ctx.instances.stop                           instances:stop
  ctx.process.which / ctx.process.exec         process:exec
  ctx.process.spawn                            process:spawn
  ctx.process.open                             process:open
  ctx.task.create                              task:control
  ctx.tab.setTitle / setBadge / focus / close  tab:control
  ctx.store.plugin                             store:plugin
  ctx.store.instance                           store:instance
  ctx.fs.*                                     fs:data / fs:temp / fs:cwd / fs:abs respectively`

const TYPES = `Types and sources:
  @iotabox/types only exists at compile time and is erased by the build; there is no .d.ts of it in the workspace.
  Read the interface list in this guide when you need a signature; do not search the filesystem for type declarations and never scan the whole disk.`

const BUILD_RULES = `Build:
  esbuild ships with the host; do not install dependencies or change the build configuration.
  Keep these bare specifiers external and out of dependencies: react, react-dom, react/jsx-runtime, react-dom/client, @iotabox/types, @iotabox/ui, @iotabox/icons.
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
    "Workflow: create the skeleton with iotabox_plugin_template (ui: false by default, pass ui: true when it needs a view), edit src/index.tsx and manifest.json, call iotabox_plugin_build until it compiles, then install it with iotabox_plugin_install.",
  ].join("\n")
}
