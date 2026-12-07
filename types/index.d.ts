/** How full the context window is, in whole percent, 0 to 100. */
export type Filled = number

declare module 'claude-code' {
  interface PluginState {
    'celestial-flow': { filled: Filled }
  }
}
