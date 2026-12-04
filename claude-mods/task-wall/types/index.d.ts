// who is looking (spec BR-5)
export type Gate =
  | { kind: 'outside' }
  | { kind: 'not-member'; code: string }
  | { kind: 'member'; role: 'manager' | 'member'; team: string; name: string }

export type Progress =
  | { kind: 'report'; n: number; m: number; at: number }
  | { kind: 'stage'; step: number }
  | { kind: 'settled' }
export type Row = {
  name: string; kind: string; manager: boolean; offline: boolean; agent: string | null; headline: string | null
  contextPct?: number; lastSeen: string | null; mutedUntil: string | null; pendingNudges: number
  now?: { id: string; title: string; status: string; progress: Progress; background?: true }; nowMore: number
  // the live items after `now` (BR-9 member view)
  others: { id: string; title: string; status: string }[]
  next: { id: string; title: string; ready: boolean }[]; nextMore: number
  // the next items beyond the two shown, for …還有 N 項 when expanded
  later: { id: string; title: string; ready: boolean }[]
}
export type Wall = {
  team: string; rows: Row[]; open: { id: string; title: string; ready: boolean; waitingOn: string[] }[]
  canStop: boolean; muted: boolean
}

// [n/m] and [背景] last parsed from a member's headline, kept while its current item stays the same (spec BR-4, BR-12)
export type Report = { id: string; n?: number; m?: number; at: number; bg?: true }
export type ReportCache = Record<string, Report>
// members sent a stop post and not muted yet, by how the post went (ADR 0001 steps 2-5)
export type Stopping = Record<string, 'interrupt' | 'urgent'>
// what the pane draws: who is looking, the last good wall, and the last failure
export type View = { gate?: Gate; wall?: Wall; at?: number; error?: string }

declare module 'claude-code' {
  interface PluginState {
    // expanded: members whose …還有 N 項 is open
    'task-wall': { reports: ReportCache; view: View; stopping: Stopping; expanded: string[] }
  }
}
