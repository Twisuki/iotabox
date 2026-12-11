import { createBridge } from "@iotabox/bridge"

const bridge = createBridge()

export function getWindowGeometry(): Promise<{ width: number, height: number, maximized: boolean }> {
  return bridge.window.geometry()
}

export function minimizeWindow(): Promise<void> {
  return bridge.window.minimize()
}

export function toggleFullscreenWindow(): Promise<void> {
  return bridge.window.toggleFullscreen()
}

export function toggleMaximizeWindow(): Promise<void> {
  return bridge.window.toggleMaximize()
}

export function closeWindow(): Promise<void> {
  return bridge.window.close()
}
