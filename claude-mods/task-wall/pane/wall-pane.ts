// S-14 / BR-16: the tab's one task wall, in its own shell pane; it shows the member whose pane the person last clicked.
// A shell pane is the human (operator) to herdr-synapse: `who` and `work list` with --team read, `me` does not (tested 2026-11-12).
// Run: node ~/claude-mods/task-wall/pane/wall-pane.ts --team <team>, in a pane labelled task-wall (members then skip their own wall).
// S-15: 一鍵停工／復工 (the whole team, the manager too) and 交接 per member, by hotkey or a click on the button's line, each
// confirmed with y; the same flows as the mod's wall (hooks/flows.ts), and this pane's poll carries on their later steps.
// shortcut: no claim or assign, no settle toasts (BR-13); the manager opens the mod's wall with /task-wall for those.
import { execFile } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { promisify } from 'node:util'
import type { ReportCache, Row, Wall } from '../types/index.d.ts'
import { askHandoff, followHandoffs, resumeTeam, stopTeam, type Awaiting, type Io } from '../hooks/flows.ts'
import { settle } from '../hooks/stop.ts'
import { buildWall, errorCode, fullHeadline, plainTitle, postHeadline, progressText, STAGE_LABEL, type Who, type Work } from '../hooks/wall.ts'

type Pane = { pane_id: string; tab_id: string; focused?: boolean }
type Member = { name: string; kind: string; pane_id?: string | null; manager?: boolean }
export type Action = { kind: 'stop' | 'resume'; key: string } | { kind: 'handoff'; key: string; name: string; agent: string }
// at: the display column the line's button starts on, so a click or hover counts only on the button itself
export type Line = { text: string; action?: Action; at?: number }
// fromPost: idle members whose headline is their last post, not a task they set; columns: the pane's width
export type Ui = {
  halting: Record<string, 'interrupt' | 'urgent'>; acting?: 'stop' | 'upgrade' | 'resume'; asking: Set<string>; pending?: Action; message?: string
  fromPost?: Set<string>; columns?: number; hover?: string
}

// the member to show: the one in the focused pane of this tab; the wall itself or a non-member pane keeps the last one; the manager to start
export function pick(panes: Pane[], members: Member[], self: string | undefined, last: string | undefined): string | undefined {
  const tab = panes.find(p => p.pane_id === self)?.tab_id
  const focused = panes.find(p => p.focused && (!tab || p.tab_id === tab))
  const shown = focused && members.find(m => m.kind !== 'human' && m.pane_id === focused.pane_id)
  return shown?.name ?? last ?? members.find(m => m.manager)?.name
}

const short = (name: string, team: string) => name.replace(`${team}-`, '')
const paint = (code: number | string, text: string) => `\x1b[${code}m${text}\x1b[0m`
// the mod's ctx colours, judged on the shown (rounded) number: 80 % red, 50 % yellow, else green
export const ctxCode = (pct: number) => Math.round(pct) >= 80 ? 31 : Math.round(pct) >= 50 ? 33 : 32
// the second word after a member's name: its stop progress, offline, muted, or the coloured ctx
function note(r: Row, ui: Ui): string {
  const via = ui.halting[r.name]
  if (via) return `${via === 'urgent' ? '冷卻中改 urgent' : '已通知（插話）'}，等停下${r.pendingNudges > 0 ? '・等投遞' : ''}`
  if (r.offline) return '離線'
  if (r.mutedUntil === 'indefinite') return '⏸ 已靜音'
  return r.contextPct != null ? paint(ctxCode(r.contextPct), `ctx ${Math.round(r.contextPct)}%`) : ''
}
const LABEL: Record<Action['kind'], string> = { stop: '⏸ 一鍵停工', resume: '▶ 一鍵復工', handoff: '交接' }
// 2026-11-12 使用者：按鈕要看得出是按鈕，滑鼠在按鈕上才反白: a bracketed bold cyan label, reversed only under the mouse
export const buttonId = (a: Action) => `${a.kind}:${a.key}`
const label = (a: Action) => `[ ${a.key} ${LABEL[a.kind]} ]`
const button = (a: Action, hover?: string) => paint(hover === buttonId(a) ? 7 : '1;36', label(a))
const ask = (a: Action, team: string) => a.kind === 'handoff' ? `請 ${short(a.name, team)} 交接（寫交接摘要、清空對話後接手）` : `${LABEL[a.kind].slice(2)}全隊`

function work(r: Row, now: number, all: boolean, ui: Ui): string[] {
  const out: string[] = []
  if (r.now) {
    out.push(`  ▶ ${r.now.id} ${plainTitle(r.now.title)}${r.now.background ? ' · 背景執行' : ''}`)
    out.push(`    ${progressText(r.now.progress, r.now.status, now)}`)
  } else if (r.headline && ui.fromPost?.has(r.name)) {
    // 2026-11-12 使用者選「只顯示（閒置）＋灰字最後回報」: a finished report is no task, so it stays one grey line
    out.push('  （閒置）', paint(90, clip(`  最後回報：${r.headline}`, ui.columns ?? 80)))
  } else out.push(`  ${r.offline ? '' : r.headline ?? '（閒置）'}`)
  if (all) for (const o of r.others) out.push(`  · ${o.id} ${plainTitle(o.title)}  ${STAGE_LABEL[o.status] ?? o.status}`)
  else if (r.nowMore) out.push(`    +${r.nowMore} 項進行中`)
  ;[...r.next, ...(all ? r.later : [])].forEach((i, n) => out.push(`  ${n === 0 ? '準備做：' : '　　　　'}${i.id} ${plainTitle(i.title)}${i.ready ? '' : '（等）'}`))
  if (!all && r.nextMore) out.push(`  …還有 ${r.nextMore} 項`)
  return out
}

// the wall for one member: the manager sees the whole team (BR-11), a member its own work (BR-9); both see open work.
// A button's line carries its action and where the button starts (hit finds it under the mouse); hotkeys are the same actions.
export function render(wall: Wall, name: string | undefined, now: number, ui: Ui): Line[] {
  const t = (text: string): Line => ({ text })
  const me = wall.rows.find(r => r.name === name)
  const halted = Object.keys(ui.halting).length > 0
  const live = wall.rows.filter(r => !r.offline)
  // digits follow the team's order, the same in both views
  const handoff = (r: Row): Action | undefined => {
    const n = live.indexOf(r)
    return n >= 0 && n < 9 ? { kind: 'handoff', key: String(n + 1), name: r.name, agent: r.kind } : undefined
  }
  const nameLine = (head: string, r: Row): Line => {
    const a = !r.offline && !ui.asking.has(r.name) ? handoff(r) : undefined
    const before = `${head}  ${note(r, ui)}`
    if (!a) return { text: `${before}${ui.asking.has(r.name) ? '  正在請它交接…' : ''}` }
    return { text: `${before}  ${button(a, ui.hover)}`, action: a, at: width(before) + 2 }
  }
  const status = !wall.canStop ? 'notifier 未執行' : ui.acting ? `⏳ ${{ stop: '停工', upgrade: '換版', resume: '復工' }[ui.acting]}中…` : halted ? '⏳ 停工中' : wall.muted ? '⏸ 靜音中' : '● 運作中'
  const toggle: Action | undefined = !wall.canStop || ui.acting ? undefined : wall.muted || halted ? { kind: 'resume', key: 'r' } : { kind: 'stop', key: 's' }
  const lines: Line[] = [t(`${status} · ${wall.team} · 看：${me ? short(me.name, wall.team) : '—'}`)]
  lines.push(toggle ? { text: button(toggle, ui.hover), action: toggle, at: 0 } : t(ui.acting ? '（完成前無法再按）' : '（notifier 沒在跑，停工／復工停用）'))
  lines.push(t('（點其他 pane 切換）'))
  if (!me) lines.push(t(name ? `名單裡找不到 ${name}` : '團隊沒有 manager，點一位成員的 pane'))
  else if (me.manager) {
    for (const r of wall.rows) lines.push(nameLine(`${r.offline ? '✕' : r.manager ? '◆' : '●'} ${short(r.name, wall.team)}`, r), ...work(r, now, false, ui).map(t))
  } else lines.push(nameLine(`─ ${short(me.name, wall.team)} 的工作`, me), ...work(me, now, true, ui).map(t))
  lines.push(t(''), t(`─ 待排 ${wall.open.length}`))
  if (!wall.open.length) lines.push(t('  沒有待排工作。'))
  for (const i of wall.open) lines.push(t(`  ${i.id} ${plainTitle(i.title)}  ${i.ready ? '可開始' : `等 ${i.waitingOn.join('、')}`}`))
  if (ui.pending) lines.push(t(''), t(paint(33, `確認：${ask(ui.pending, wall.team)}？按 y 執行，其他鍵取消`)))
  if (ui.message) lines.push(t(''), t(ui.message))
  return lines
}

// S-15: a key or a click first arms its action; y (or the same button again) runs the armed one; anything else disarms
// 交接 and 停工 run at once, no y (2026-11-13 使用者：「按下交接不需要再問我是否確認 一律執行」「一鍵停工也不需要按 y 確認」)
export function press(pending: Action | undefined, input: { key?: string; action?: Action }): { pending?: Action; run?: Action } {
  if (input.action?.kind === 'handoff' || input.action?.kind === 'stop') return { run: input.action }
  const same = (a?: Action, b?: Action) => !!a && !!b && a.kind === b.kind && a.key === b.key
  if (pending && (input.key === 'y' || same(pending, input.action))) return { run: pending }
  return input.action ? { pending: input.action } : {}
}

// display columns: wide (CJK, full-width, emoji) characters take two, colour codes none
// shortcut: East Asian Width by ranges, not the full table; a symbol the terminal draws differently can shift a click one row
const wide = (c: number) => (c >= 0x1100 && c <= 0x115f) || (c >= 0x2e80 && c <= 0xa4cf && c !== 0x303f) || (c >= 0xac00 && c <= 0xd7a3)
  || (c >= 0xf900 && c <= 0xfaff) || (c >= 0xfe30 && c <= 0xfe4f) || (c >= 0xff00 && c <= 0xff60) || (c >= 0xffe0 && c <= 0xffe6)
  || c === 0x23f3 || c === 0x23f8 || (c >= 0x1f300 && c <= 0x1faff) || (c >= 0x20000 && c <= 0x3fffd)
export const width = (s: string) => [...s.replace(/\x1b\[[0-9;]*m/g, '')].reduce((n, ch) => n + (wide(ch.codePointAt(0)!) ? 2 : 1), 0)
// one line cut to the pane's width with an ellipsis (only the grey last-report line is cut; titles wrap, BR-11)
export function clip(s: string, columns: number): string {
  let w = 0, out = ''
  for (const ch of s) {
    const cw = wide(ch.codePointAt(0)!) ? 2 : 1
    if (w + cw > columns - 1) return `${out}…`
    out += ch; w += cw
  }
  return s
}
// which line each screen row (from 1) shows, once long lines wrap at the pane's width
export const rowsOf = (lines: Line[], columns: number) => lines.flatMap((l, i) => Array<number>(Math.max(1, Math.ceil(width(l.text) / columns))).fill(i))
// the button under the mouse at column x, row y (both from 1, as the terminal reports them)
// shortcut: a button is taken to sit whole on one row; a name line long enough to break inside its button misses by a column or two
export function hit(lines: Line[], columns: number, x: number, y: number): Action | undefined {
  const rows = rowsOf(lines, columns)
  const i = rows[y - 1]
  const l = i === undefined ? undefined : lines[i]
  if (!l?.action || l.at === undefined) return undefined
  const col = (y - 1 - rows.indexOf(i!)) * columns + x - 1
  return col >= l.at && col < l.at + width(label(l.action)) ? l.action : undefined
}

async function main() {
  const team = process.argv[process.argv.indexOf('--team') + 1]
  if (!process.argv.includes('--team') || !team) throw new Error('用法：node wall-pane.ts --team <team>')
  const run = (cmd: string, args: string[]) => promisify(execFile)(cmd, args, { maxBuffer: 16 << 20 })
    .then(r => ({ exitCode: 0, stdout: r.stdout, stderr: r.stderr }))
    .catch(e => ({ exitCode: typeof e.code === 'number' ? e.code : -1, stdout: String(e.stdout ?? ''), stderr: String(e.stderr ?? e.message) }))
  const self = process.env.HERDR_PANE_ID
  let wall: Wall | undefined, members: Member[] = [], cache: ReportCache = {}, at = 0
  let shown: string | undefined, error = '', drawn = '', lines: Line[] = []
  const ui: Ui = { halting: {}, asking: new Set() }
  let messageUntil = 0
  const awaiting: Awaiting = new Map()
  const io: Io = {
    cli: args => run('herdr-synapse', [...args, '--team', team, '--json']),
    herdr: args => run('herdr', args),
    toast: text => { ui.message = text; messageUntil = Date.now() + 8_000; draw() },
  }
  const draw = () => {
    if (ui.message && Date.now() > messageUntil) delete ui.message
    ui.columns = process.stdout.columns || 80
    lines = [...(wall ? render(wall, shown, at, ui) : [{ text: '讀取中…' }]), ...(error ? [{ text: '' }, { text: `更新失敗：${error}` }] : []),
      { text: '' }, { text: `更新 ${new Date(at || Date.now()).toLocaleTimeString('zh-TW', { hour12: false })}` }]
    const text = lines.map(l => l.text).join('\n')
    if (text !== drawn) process.stdout.write(`\x1b[H\x1b[2J${drawn = text}`)
  }
  // BR-14 as the mod's fullHeadlines does it: an idle member's 24-column cut → its task text or, past 30 minutes, its last post
  // (board without --new moves no cursor); the post is looked up again only when the cut headline changes.
  // Returns the members whose headline is not their own task (a headline the task text does not start with), so render greys it.
  let tasksDir: string | null | undefined
  const posts = new Map<string, { cut: string; full: string }>()
  const full = async (rows: Row[]) => {
    const fromPost = new Set<string>()
    for (const r of rows) {
      const cut = r.headline
      if (r.now || !cut) continue
      if (tasksDir === undefined) {
        const d = await run('herdr-synapse', ['doctor', '--no-probe', '--no-fix', '--json'])
        try {
          const { state_root, slug } = JSON.parse(d.stdout)
          tasksDir = typeof state_root?.path === 'string' && typeof slug === 'string' ? `${state_root.path}/sessions/${slug}/teams/${team}/tasks` : null
        } catch { tasksDir = null }
      }
      const task = tasksDir ? await readFile(`${tasksDir}/${r.name}.json`, 'utf8').then(JSON.parse).catch(() => undefined) : undefined
      const stem = cut.replace(/(…|\.\.\.)$/, '')
      const own = typeof task?.text === 'string' ? task.text.split(/\s+/).filter(Boolean).join(' ') : ''
      if (own && own.startsWith(stem)) { r.headline = own; continue }
      fromPost.add(r.name)
      if (stem === cut) continue
      if (posts.get(r.name)?.cut !== cut) {
        const b = await io.cli(['board', '--from', r.name, '--last', '1'])
        let post
        try { post = JSON.parse(b.stdout).posts?.[0] } catch {}
        posts.set(r.name, { cut, full: fullHeadline(cut, [postHeadline(post)]) })
      }
      r.headline = posts.get(r.name)!.full
    }
    return fromPost
  }
  const data = async () => {
    const [who, list] = await Promise.all([io.cli(['who']), io.cli(['work', 'list'])])
    const failed = [who, list].find(r => r.exitCode !== 0)
    if (failed) return void (error = errorCode(failed))
    const w: Who & { members: Member[] } = JSON.parse(who.stdout)
    at = Date.now()
    const built = buildWall(w, JSON.parse(list.stdout) as Work, cache, at)
    ui.fromPost = await full(built.wall.rows)
    wall = built.wall; cache = built.cache; members = w.members; error = ''
    await followHandoffs(io, awaiting, team)
    // ADR 0001 step 5: mute each notified member once it settled and got the stop post; never while a stop or resume runs
    if (!ui.acting && Object.keys(ui.halting).length) {
      const { mute, drop } = settle(wall.rows, Object.keys(ui.halting))
      const done = [...drop]
      for (const name of mute) if (!ui.acting && (await io.cli(['mute', name])).exitCode === 0) done.push(name)
      if (!ui.acting) ui.halting = Object.fromEntries(Object.entries(ui.halting).filter(([name]) => !done.includes(name)))
    }
  }
  const focus = async () => {
    const r = await run('herdr', ['pane', 'list'])
    if (r.exitCode === 0) shown = pick(JSON.parse(r.stdout).result.panes, members, self, shown)
  }
  let busy = false, tick = 0
  const loop = async (refresh = false) => {
    if (busy) return
    busy = true
    try {
      if (refresh || tick++ % 5 === 0) await data()
      await focus()
    } catch (e) { error = String(e) }
    finally { busy = false; draw() }
  }
  // the human is no row, so stop and resume reach every live member, the manager too (2026-11-12 使用者選「全隊都停」)
  const act = async (a: Action) => {
    if (a.kind === 'handoff') {
      ui.asking.add(a.name); draw()
      try { await askHandoff(io, awaiting, a.name, a.agent, team) } finally { ui.asking.delete(a.name) }
    } else if (!ui.acting && wall) {
      ui.acting = a.kind; draw()
      try {
        if (a.kind === 'stop') {
          const sent = await stopTeam(io, team, 'human')
          if (sent) ui.halting = sent
        } else {
          // let a poll already muting finish first, then clear the list, so no mute lands after the unmute
          while (busy) await new Promise(r => setTimeout(r, 50))
          ui.halting = {}
          // S-16: the team is muted and idle now, the one safe moment to restart members onto a new claude/codex; a failure never blocks the resume
          ui.acting = 'upgrade'; draw()
          const up = await run('herdr-upgrade', ['--team', team])
          io.toast(up.stdout.trim().split('\n').pop() || `換版失敗：${up.stderr.trim().split('\n').pop() ?? up.exitCode}`)
          ui.acting = 'resume'; draw()
          await resumeTeam(io, wall.rows, 'human')
        }
      } finally { delete ui.acting }
    }
    while (busy) await new Promise(r => setTimeout(r, 50))
    await loop(true)
  }
  const input = (key?: string, action?: Action) => {
    const next = press(ui.pending, { ...(key ? { key } : {}), ...(action ? { action } : {}) })
    ui.pending = next.pending
    if (next.run) void act(next.run)
    draw()
  }
  // raw keys and SGR mouse reports (`ESC [ < b ; x ; y M`): b 0 is a left press, b with 32 set a move; Ctrl+C quits
  process.stdin.setRawMode?.(true)
  process.stdin.setEncoding('utf8')
  process.stdin.on('data', (chunk: string) => {
    if (chunk.includes('\x03')) return quit()
    const reports = [...chunk.matchAll(/\x1b\[<(\d+);(\d+);(\d+)([mM])/g)]
    for (const [, b, x, y, kind] of reports) {
      const under = hit(lines, process.stdout.columns || 80, Number(x), Number(y))
      if (Number(b) & 32) {
        const id = under && buttonId(under)
        if (id !== ui.hover) { ui.hover = id; draw() }
      } else if (kind === 'M' && b === '0') input(undefined, under)
    }
    if (reports.length) return
    const key = chunk.length === 1 ? chunk : undefined
    input(key, key ? lines.find(l => l.action?.key === key)?.action : undefined)
  })
  const quit = () => { process.stdout.write('\x1b[?1003l\x1b[?1000l\x1b[?1006l\x1b[?25h\n'); process.exit(0) }
  process.on('SIGINT', quit)
  // no cursor blinking in the wall; ask the terminal for clicks and, for the hover, every mouse move (1003)
  process.stdout.write('\x1b[?25l\x1b[?1000h\x1b[?1003h\x1b[?1006h')
  await loop()
  setInterval(() => void loop(), 1_000)
}

if (import.meta.main) await main()
