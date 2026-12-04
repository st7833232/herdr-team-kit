import type { Gate, Progress, ReportCache, Row, Wall } from '../types'

// Pure: turns `herdr-synapse who/work list/me --json` output into the wall's rows (spec docs/specs/features/task-wall.md)

// BR-4: only at the start, since the CLI cuts last_headline to 24 columns
export function parseReport(headline: string | null | undefined): { n: number; m: number } | undefined {
  const hit = /^\[\s*(\d+)\s*\/\s*(\d+)\s*\]/.exec(headline ?? '')
  if (!hit) return undefined
  const n = Number(hit[1]), m = Number(hit[2])
  return m > 0 && n <= m ? { n, m } : undefined
}

// BR-12: [背景] at the start, or right after [n/m]
export const isBackground = (headline: string | null | undefined) => /^(?:\[\s*\d+\s*\/\s*\d+\s*\]\s*)?\[背景\]/.test(headline ?? '')

export type Run = { exitCode: number; stdout: string; stderr: string }

// the CLI prints its error as one JSON object on stderr; anything else is reported by exit code
export function errorCode(r: Run): string {
  try {
    const code = JSON.parse(r.stderr)?.code
    if (typeof code === 'string') return code
  } catch {}
  return `exit ${r.exitCode}`
}

// BR-5
export function gate(herdrEnv: string | undefined, me: Run | undefined): Gate {
  if (herdrEnv !== '1') return { kind: 'outside' }
  if (!me || me.exitCode !== 0) return { kind: 'not-member', code: me ? errorCode(me) : 'no answer' }
  try {
    const { team, name, manager } = JSON.parse(me.stdout)
    return { kind: 'member', role: manager ? 'manager' : 'member', team, name }
  } catch {
    return { kind: 'not-member', code: 'bad output' }
  }
}

export type WhoMember = {
  name: string; role: string | null; kind: string; status: string; agent_status: string | null
  last_headline: string | null; muted_until: string | null; pending_nudges: number; manager: boolean
  last_seen_at: string | null; context: { percent: number } | null
}
export type Who = { team: string; source: string; daemon: { alive: boolean }; members: WhoMember[] }
export type Item = {
  id: string; title: string; status: string; owner: string | null; ready: boolean; waiting_on: string[]
  updated_at: string; attempt: { claimed_at: string } | null
  attempts?: { owner: string | null; settled_at: string | null }[]
}
export type Work = { team: string; work: Item[] }

// BR-13: each item as one poll saw it, and the items `work done` settled since the poll before
export type Snap = Record<string, { status: string; owner: string | null; title: string; settled: string | null }>
export type Settled = { id: string; title: string; owner: string; status: string }

export const snap = (work: Work): Snap => Object.fromEntries(work.work.map(i => {
  const last = i.attempts?.[i.attempts.length - 1]
  return [i.id, { status: i.status, owner: last?.owner ?? i.owner, title: i.title, settled: last?.settled_at ?? null }]
}))

// in_review, failed and partial leave the list by a review, close or cancel, never by the owner's `work done`
const SETTLE_SHOWN = new Set(['in_review', 'failed', 'partial'])

// gone: items that left the list (done or cancelled, which `work list` drops) for the caller to look up with `work show`
export function settledSince(prev: Snap, now: Snap): { settled: Settled[]; gone: string[] } {
  const settled: Settled[] = [], gone: string[] = []
  for (const [id, was] of Object.entries(prev)) {
    const is = now[id]
    if (!is) { if (!SETTLE_SHOWN.has(was.status)) gone.push(id) }
    else if (is.settled && is.settled !== was.settled && is.owner) settled.push({ id, title: is.title, owner: is.owner, status: is.status })
  }
  return { settled, gone }
}


// BR-4 stage bar out of 4 (assigned=1 is 準備做, which draws no bar); failed/partial are settled and draw no bar (BR-1)
const STAGE: Record<string, number> = { in_progress: 2, blocked: 2, changes_requested: 2, in_review: 3 }
const SETTLED = new Set(['failed', 'partial'])
const ACTIVE = new Set(['in_progress', 'blocked', 'changes_requested', 'in_review', ...SETTLED])
const SHOWN_NEXT = 2

const num = (id: string) => Number(id.slice(2))
const claimed = (i: Item) => Date.parse(i.attempt?.claimed_at ?? i.updated_at) || 0

export function buildWall(who: Who, work: Work, cache: ReportCache, now: number): { wall: Wall; cache: ReportCache } {
  const reports: ReportCache = {}
  // a member who left stays on the wall only while it still owns unfinished work, so that work can be reassigned
  const owns = (name: string) => work.work.some(i => i.owner === name && (ACTIVE.has(i.status) || i.status === 'assigned'))
  const rows = who.members.filter(m => m.kind !== 'human' && (m.status !== 'left' || owns(m.name))).map((m): Row => {
    const mine = work.work.filter(i => i.owner === m.name)
    // BR-1: live work before settled, then the item claimed last is the one being worked on
    const active = mine.filter(i => ACTIVE.has(i.status))
      .sort((a, b) => Number(SETTLED.has(a.status)) - Number(SETTLED.has(b.status)) || claimed(b) - claimed(a))
    const next = mine.filter(i => i.status === 'assigned')
      .sort((a, b) => Number(b.ready) - Number(a.ready) || num(a.id) - num(b.id))
    const cur = active[0]
    let progress: Progress | undefined
    let background = false
    if (cur) {
      const parsed = parseReport(m.last_headline)
      const bg = isBackground(m.last_headline)
      const old = cache[m.name]?.id === cur.id ? cache[m.name] : undefined
      // a report keeps the time it was first seen until n/m changes; a new report also sets or clears [背景] (BR-12)
      const kept = parsed || bg
        ? { id: cur.id, ...parsed, at: old && old.n === parsed?.n && old.m === parsed?.m ? old.at : now, ...(bg ? { bg } : {}) }
        : old
      if (kept) reports[m.name] = kept
      progress = SETTLED.has(cur.status) ? { kind: 'settled' }
        : kept?.m ? { kind: 'report', n: kept.n!, m: kept.m, at: kept.at }
        : { kind: 'stage', step: STAGE[cur.status]! }
      background = kept?.bg === true
    }
    return {
      name: m.name, kind: m.kind, manager: m.manager, offline: m.status === 'left', agent: m.agent_status, headline: m.last_headline,
      ...(m.context ? { contextPct: m.context.percent } : {}),
      lastSeen: m.last_seen_at, mutedUntil: m.muted_until, pendingNudges: m.pending_nudges,
      ...(cur && progress ? { now: { id: cur.id, title: cur.title, status: cur.status, progress, ...(background ? { background } : {}) } } : {}),
      nowMore: Math.max(0, active.length - 1),
      others: active.slice(1).map(i => ({ id: i.id, title: i.title, status: i.status })),
      next: next.slice(0, SHOWN_NEXT).map(i => ({ id: i.id, title: i.title, ready: i.ready })),
      later: next.slice(SHOWN_NEXT).map(i => ({ id: i.id, title: i.title, ready: i.ready })),
      nextMore: Math.max(0, next.length - SHOWN_NEXT),
    }
  })
  // BR-3
  const open = work.work.filter(i => i.status === 'open' && !i.owner).sort((a, b) => num(a.id) - num(b.id))
    .map(i => ({ id: i.id, title: i.title, ready: i.ready, waitingOn: i.waiting_on }))
  return {
    wall: {
      team: who.team, rows, open,
      // AC-013: muted_until and delivery are only trustworthy with the notifier up
      canStop: who.daemon?.alive === true && who.source === 'who.json',
      // a timed mute is a member's own choice; only an indefinite one is a stop (spec Edge Case 2)
      muted: rows.some(r => !r.offline && r.mutedUntil === 'indefinite'),
    },
    cache: reports,
  }
}

// BR-14: herdr-synapse cuts last_headline to 24 columns and an ellipsis, from the member's task or, past 30 minutes,
// its last post; the first whole text the cut headline starts is the one shown
export function fullHeadline(cut: string, texts: unknown[]): string {
  const stem = cut.replace(/(…|\.\.\.)$/, '')
  if (!stem || stem === cut) return cut
  for (const t of texts) {
    const text = typeof t === 'string' ? t.split(/\s+/).filter(Boolean).join(' ') : ''
    if (text.startsWith(stem)) return text
  }
  return cut
}

// the glyph herdr-synapse's daemon.task_headline puts before a post's headline
const GLYPH: Record<string, string> = { request: '→', done: '✓', blocked: '!', question: '?' }
export function postHeadline(post: { kind?: unknown; text?: unknown } | undefined): string | undefined {
  if (typeof post?.text !== 'string') return undefined
  const glyph = GLYPH[String(post.kind)]
  return glyph ? `${glyph} ${post.text}` : post.text
}

const BAR = 20
const bar = (done: number) => '█'.repeat(Math.round(done * BAR)) + '░'.repeat(BAR - Math.round(done * BAR))
export const STAGE_LABEL: Record<string, string> = {
  in_progress: '執行中', blocked: '卡住', changes_requested: '退回修改', in_review: '審查中', failed: '失敗', partial: '部分完成',
}

// BR-4: shared by the mod's wall and the tab's wall pane (S-14)
export function progressText(p: Progress, status: string, now: number): string {
  if (p.kind === 'settled') return `⚠ ${status === 'failed' ? '失敗' : '部分完成'}，待處理`
  if (p.kind === 'report') {
    const ago = Math.floor((now - p.at) / 60_000)
    return `${p.n}/${p.m} ${bar(p.n / p.m)}${ago > 0 ? ` ${ago} 分鐘前回報` : ''}`
  }
  // the label leads, so a narrow pane cuts the bar, never the number
  return `${STAGE_LABEL[status] ?? status} ${p.step}/4 ${bar(p.step / 4)}`
}

// BR-11: only for display; "QIST-GATE-BEILEHU：BeiLeHu 唯讀資料閘門" → "BeiLeHu 唯讀資料閘門"
// a code has a letter and a separator (QIST-GATE, W2-INTEGRATE), so "API：…" and "10:30 …" stay as they are
export function plainTitle(title: string): string {
  const hit = /^(?=[A-Z0-9_.-]*[A-Z])[A-Z0-9]+(?:[-_.][A-Z0-9]+)+\s*[：:]\s*(\S[\s\S]*)$/.exec(title)
  return hit ? hit[1]! : title
}
