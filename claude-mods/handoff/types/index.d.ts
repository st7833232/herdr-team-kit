export type Phase = 'idle' | 'writing' | 'updating' | 'clearing'

declare module 'claude-code' {
  interface PluginState {
    handoff: { percent: number | null; phase: Phase; block: string | null }
  }
}
