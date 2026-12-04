export type Night = boolean

declare module 'claude-code' {
  interface PluginState {
    'night-mode': { isOn: Night }
  }
}
