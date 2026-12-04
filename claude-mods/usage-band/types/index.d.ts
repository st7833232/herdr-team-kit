export type Usage = {
  // last API response's input side; absent before one, or right after a compaction
  tokens?: number
  window: number
  // where auto-compaction runs; absent when it is off
  threshold?: number
  rateLimits: { kind: string; percentUsed: number; resetsAt?: string }[]
}

declare module 'claude-code' {
  interface PluginState {
    // warned: the model has been told to wrap up since context last crossed the red line
    'usage-band': { usage: Usage | null; warned: boolean }
  }
}
