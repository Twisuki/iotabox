import type { ToolSpec } from "../types"
import { STRING } from "../schema"

export const SPECS: ToolSpec[] = [
  {
    name: "iotabox_plugins",
    bridge: "plugins.list",
    label: "iotabox plugins",
    description: "List installed iotabox plugins (id, name, version, source, enabled). A source of builtin means the plugin is compiled into the host and has no directory on disk, so do not look for it in the filesystem; confirm the plugin id here before starting it",
    parameters: { type: "object", properties: {}, additionalProperties: false },
  },

  {
    name: "iotabox_set_plugin",
    bridge: "plugins.setEnabled",
    label: "iotabox set plugin",
    description: "Enable or disable a plugin. Asks the user to confirm",
    parameters: {
      type: "object",
      properties: {
        plugin: { ...STRING, description: "Plugin id" },
        enabled: { type: "boolean", description: "Omitted means enabled" },
      },
      required: ["plugin"],
      additionalProperties: false,
    },
  },

  {
    name: "iotabox_remove_plugin",
    bridge: "plugins.remove",
    label: "iotabox remove plugin",
    description: "Remove an installed external plugin. Asks the user to confirm. Stops all of its instances and deletes the install record; builtin plugins cannot be removed",
    parameters: {
      type: "object",
      properties: {
        plugin: { ...STRING, description: "Plugin id" },
      },
      required: ["plugin"],
      additionalProperties: false,
    },
  },

  {
    name: "iotabox_rescan_plugins",
    bridge: "plugins.rescan",
    label: "iotabox rescan plugins",
    description: "Rescan the plugin directory. Asks the user to confirm",
    parameters: { type: "object", properties: {}, additionalProperties: false },
  },

  {
    name: "iotabox_plugin_template",
    bridge: "plugin.template",
    label: "iotabox plugin template",
    description: "Create a plugin skeleton in the agent workspace. Defaults to a headless service plugin (ui: false); pass ui: true for a plugin with a tab view, or widget: true for a plugin with a home page widget",
    parameters: {
      type: "object",
      properties: {
        id: { ...STRING, description: "Plugin id: lowercase letters, digits and hyphens" },
        name: { ...STRING, description: "Display name, defaults to the id" },
        ui: { type: "boolean", description: "true creates a plugin with a tab view" },
        widget: { type: "boolean", description: "true creates a plugin with a home page widget skeleton (manifest ui stays false)" },
      },
      required: ["id"],
      additionalProperties: false,
    },
  },

  {
    name: "iotabox_plugin_build",
    bridge: "plugin.build",
    label: "iotabox plugin build",
    description: "Compile the plugin in an agent workspace directory without installing it. The directory needs manifest.json and src/index.tsx, and style files must be named <id>.module.css. On failure it returns the esbuild stderr; call it again after fixing the source. Install the artifact with iotabox_plugin_install",
    parameters: {
      type: "object",
      properties: {
        dir: { ...STRING, description: "Directory name relative to the agent workspace" },
      },
      required: ["dir"],
      additionalProperties: false,
    },
  },

  {
    name: "iotabox_plugin_install",
    bridge: "plugin.install",
    label: "iotabox plugin install",
    description: "Install a compiled plugin into the host. Asks the user to confirm with a dialog that shows the manifest and requested capabilities; when the same id is already installed it updates instead and reloads instances. Compile with iotabox_plugin_build first",
    parameters: {
      type: "object",
      properties: {
        dir: { ...STRING, description: "Directory name relative to the agent workspace" },
      },
      required: ["dir"],
      additionalProperties: false,
    },
  },
]
