import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, Timer } from 'claude-code'

import type { Gate, Row, Stopping } from '../types'
import { askHandoff, followHandoffs, resumeTeam, stopTeam, trimTeam, type Awaiting, type Io } from './flows'
import { settle } from './stop'
import { buildWall, errorCode, fullHeadline, gate, plainTitle, postHeadline, progressText, settledSince, snap, STAGE_LABEL, type Run, type Snap, type Work } from './wall'

const PANE = 'task-wall'
const TITLE = '任務牆'
const POLL_MS = 5_000
const reports = atom({ plugin: 'task-wall', key: 'reports' } as const, {})
const view = atom({ plugin: 'task-wall', key: 'view' } as const, {})
const stopping = atom({ plugin: 'task-wall', key: 'stopping' } as const, {})
const expanded = atom({ plugin: 'task-wall', key: 'expanded' } as const, [])

// the module's own: a reload drops timers, and session.start (autoOpen) starts polling again
let timer: Timer | undefined
let busy = false
let again = false // a refresh asked for while a poll ran: run once more after it
// copies /clear cannot reach: it wipes the session's $.state (session.end reason clear, no session.start after)
// while this module and its timer live on; a reload does the opposite, so each read takes whichever is set
let looking: Gate | undefined
// one stop or resume at a time: a second press while one runs would send a second round of posts
let acting: 'stop' | 'resume' | undefined
let waitingFor: Stopping = {}
// members a 交接 request is being posted to (module-level like acting, so a reload never leaves one stuck)
const asking = new Set<string>()
// S-13: members without the handoff mod (kind ≠ claude) after a 交接 request: waiting for their handoff reply, then for the /new to land
// shortcut: module-level, so a reload forgets who is awaited and the member just keeps its old session; press 交接 again then
const awaiting: Awaiting = new Map()
// BR-13: work list as the last poll saw it; none until the open wall's first poll takes stock
let seen: Snap | undefined
// BR-14: the team's tasks folder, found once; null when doctor could not say
let tasksDir: string | null | undefined
// BR-14: what each member's last post made of a cut headline, so an unchanged headline costs no board call
// shortcut: a newer post whose first 24 columns match the one before keeps the older text; drop the cache if that shows up
const posts = new Map<string, { cut: string; full: string }>()
// the wall shows a press at once: a stop runs a CLI call per member before the waiting list first changes
function setActing($: EngineInterface, next: typeof acting) {
  acting = next
  $.ui.invalidate('ui.render')
}
async function setWaiting($: EngineInterface, next: Stopping) {
  waitingFor = next
  await update($, stopping, () => next)
}

const cli = ($: EngineInterface, args: string[]): Promise<Run> =>
  $.process.run(['herdr-synapse', ...args, '--json'])
    .catch(err => ({ exitCode: -1, stdout: '', stderr: JSON.stringify({ code: String(err) }) }))
const io = ($: EngineInterface): Io => ({
  cli: args => cli($, args),
  herdr: args => $.process.run(['herdr', ...args]).catch(() => undefined),
  toast: text => void $.ui.toast(text),
})

function stop() {
  timer?.cancel()
  timer = undefined
  // shortcut: settles while the wall is closed are never told; read the board's done posts if that matters
  seen = undefined
  tasksDir = undefined // reopening asks doctor again, in case it failed
  posts.clear()
}

// BR-7: who and work list, only while the pane is open and placed
async function poll($: EngineInterface) {
  if (busy) return void (again = true)
  busy = true
  try {
    const pane = (await $.ui.panes()).find(p => p.id === PANE)
    if (!pane) return stop()
    if (!pane.isPlaced) return
    const [who, work] = await Promise.all([cli($, ['who']), cli($, ['work', 'list'])])
    const failed = [who, work].find(r => r.exitCode !== 0)
    if (failed) return void (await update($, view, v => ({ ...v, error: errorCode(failed) })))
    const now = await $.clock.now()
    const items: Work = JSON.parse(work.stdout)
    const built = buildWall(JSON.parse(who.stdout), items, await read($, reports), now)
    await fullHeadlines($, built.wall.rows, built.wall.team)
    await update($, reports, () => built.cache)
    await update($, view, v => ({ gate: looking ?? v.gate, wall: built.wall, at: now }))
    await announce($, items)
    await followHandoffs(io($), awaiting, built.wall.team)
    // ADR 0001 step 5: mute each notified member once it settled and got the stop post;
    // never while a stop or resume runs, or a mute could land after the resume's unmute
    if (!acting) {
      const waiting = { ...(await read($, stopping)), ...waitingFor }
      const { mute, drop } = settle(built.wall.rows, Object.keys(waiting))
      const done = [...drop]
      for (const name of mute) {
        if (acting) break
        if ((await cli($, ['mute', name])).exitCode === 0) done.push(name)
      }
      if (!acting) await setWaiting($, Object.fromEntries(Object.entries(waiting).filter(([name]) => !done.includes(name))))
    }
  } catch (err) {
    await update($, view, v => ({ ...v, error: String(err) }))
  } finally {
    busy = false
    if (again) {
      again = false
      void poll($)
    }
  }
}

async function start($: EngineInterface, known?: Gate) {
  if (timer) return
  const env = await $.env.get('HERDR_ENV')
  const who = known ?? gate(env, env === '1' ? await cli($, ['me']) : undefined)
  looking = who
  await update($, view, v => ({ ...v, gate: who }))
  if (who.kind !== 'member' || timer) return // AC-010: a notice, no polling; or another start won the race
  timer = $.clock.every(POLL_MS, () => void poll($))
  await poll($)
}

// BR-14: an idle row shows the member's whole task text, not the CLI's 24-column cut
// shortcut: reads herdr-synapse's own tasks/<member>.json (no CLI prints a task's text); a changed layout falls back to the post or the cut headline
async function fullHeadlines($: EngineInterface, rows: Row[], team: string) {
  for (const r of rows) {
    const cut = r.headline
    if (r.now || !cut || !/(…|\.\.\.)$/.test(cut)) continue
    if (tasksDir === undefined) {
      // --no-probe and --no-fix: doctor would otherwise raise a test toast and touch the console pane
      const d = await cli($, ['doctor', '--no-probe', '--no-fix'])
      try {
        const { state_root, slug } = JSON.parse(d.stdout)
        tasksDir = typeof state_root?.path === 'string' && typeof slug === 'string' ? `${state_root.path}/sessions/${slug}/teams/${team}/tasks` : null
      } catch { tasksDir = null }
    }
    const task = tasksDir ? await $.fs.read(`${tasksDir}/${r.name}.json`).then(t => JSON.parse(String(t))).catch(() => undefined) : undefined
    r.headline = fullHeadline(cut, [task?.text])
    if (r.headline !== cut) continue
    // past 30 minutes the headline is the member's last post: board without --new reads it and moves no cursor
    const known = posts.get(r.name)
    if (known?.cut !== cut) {
      const b = await cli($, ['board', '--from', r.name, '--last', '1'])
      let post
      try { post = JSON.parse(b.stdout).posts?.[0] } catch {}
      posts.set(r.name, { cut, full: fullHeadline(cut, [postHeadline(post)]) })
    }
    r.headline = posts.get(r.name)!.full
  }
}

const SETTLE_WORDS: Record<string, string> = { done: '✓ {} 完成', in_review: '⧗ {} 已送審', failed: '✗ {} 失敗', partial: '◐ {} 部分完成' }

// BR-13: the manager hears of each item a member settled; done and cancelled both leave work list, so `work show` tells them apart
async function announce($: EngineInterface, work: Work) {
  const prev = seen
  const now = seen = snap(work)
  const g = looking ?? (await read($, view)).gate
  if (!prev || g?.kind !== 'member' || g.role !== 'manager') return
  const { settled, gone } = settledSince(prev, now)
  for (const id of gone) {
    const r = await cli($, ['work', 'show', id])
    if (r.exitCode !== 0) continue
    const item = snap({ team: work.team, work: [JSON.parse(r.stdout).work].filter(Boolean) })[id]
    if (item?.owner && item.settled && item.settled !== prev[id]!.settled) settled.push({ id, ...item, owner: item.owner })
  }
  for (const s of settled.filter(s => s.owner !== g.name && SETTLE_WORDS[s.status])) {
    $.ui.toast(`${SETTLE_WORDS[s.status]!.replace('{}', trimTeam(s.owner, work.team))} ${s.id}：${plainTitle(s.title)}`, { timeoutMs: 8_000 })
  }
}

// S-02: claim (member) or assign (manager), say how it went, then refresh at once
async function act($: EngineInterface, args: string[], done: string, failed: string) {
  const r = await cli($, ['work', ...args])
  $.ui.toast(r.exitCode === 0 ? done : `${failed}：${errorCode(r)}`)
  if (r.exitCode === 0) await poll($)
}

// 一鍵停工 (ADR 0001): a stop post to each busy member on its own, an interrupt or, in cooldown, an urgent one; the rest muted at once
async function stopAll($: EngineInterface) {
  const v = await read($, view)
  const g = v.gate ?? looking
  if (acting || g?.kind !== 'member' || !v.wall) return
  setActing($, 'stop')
  try {
    const sent = await stopTeam(io($), v.wall.team, g.name)
    if (!sent) return
    await cli($, ['task', '暫停中：全隊停工'])
    await setWaiting($, sent)
    await poll($)
  } finally {
    setActing($, undefined)
  }
}

// 一鍵復工: unmute first, or the wake-up post itself would be held
async function resumeAll($: EngineInterface) {
  const v = await read($, view)
  const g = v.gate ?? looking
  if (acting || g?.kind !== 'member' || !v.wall) return
  setActing($, 'resume')
  try {
    // let a poll already muting finish first, then clear the list, so no mute lands after the unmute
    while (busy) await $.clock.sleep(50)
    await setWaiting($, {})
    if (!(await resumeTeam(io($), v.wall.rows, g.name))) return
    await poll($)
  } finally {
    setActing($, undefined)
  }
}

// 交接: a plain post, so the notifier hands it over once the member is idle and no turn is cut short
// one request per member at a time: the button turns to grey text until the post comes back
async function handoff($: EngineInterface, name: string, kind: string, team: string) {
  if (asking.has(name)) return
  asking.add(name)
  $.ui.invalidate('ui.render')
  try {
    await askHandoff(io($), awaiting, name, kind, team)
  } finally {
    asking.delete(name)
    $.ui.invalidate('ui.render')
  }
}

// the wall can be up to one poll old: re-check the item so an assign never takes work someone just claimed
async function assign($: EngineInterface, id: string, to: string, team: string) {
  const shown = await cli($, ['work', 'show', id])
  if (shown.exitCode !== 0) return $.ui.toast(`指派 ${id} 失敗：${errorCode(shown)}`)
  const item = JSON.parse(shown.stdout).work as { status: string; owner: string | null }
  if (item.owner || item.status !== 'open') {
    $.ui.toast(item.owner ? `${id} 已被 ${item.owner.replace(`${team}-`, '')} 接走，沒有指派` : `${id} 已不是待排（${item.status}），沒有指派`)
    return void (await poll($))
  }
  await act($, ['assign', id, to], `已指派 ${id} 給 ${to.replace(`${team}-`, '')}`, `指派 ${id} 失敗`)
}

// BR-16: a pane labelled task-wall in this member's tab already shows the tab's one wall (pane/wall-pane.ts)
async function wallPaneInTab($: EngineInterface): Promise<boolean> {
  const me = await $.env.get('HERDR_PANE_ID')
  if (!me) return false
  const r = await $.process.run(['herdr', 'pane', 'list']).catch(() => undefined)
  try {
    const panes: { pane_id: string; tab_id: string; label?: string }[] = JSON.parse(r!.stdout).result.panes
    const tab = panes.find(p => p.pane_id === me)?.tab_id
    return !!tab && panes.some(p => p.tab_id === tab && p.label === PANE)
  } catch { return false }
}

// BR-8: a team member's session opens the wall on its own; this also hands a pane the old module drew to a reloaded one
async function autoOpen($: EngineInterface) {
  const env = await $.env.get('HERDR_ENV')
  if (env !== '1') return
  const who = gate(env, await cli($, ['me']))
  // a wall still up after a reload is taken over even when me fails, so it says why instead of freezing
  const up = (await $.ui.panes()).some(p => p.id === PANE)
  if (who.kind !== 'member' && !up) return
  if (!up && await wallPaneInTab($)) return
  await $.ui.open({ id: PANE, title: TITLE })
  await start($, who)
}

const clockTime = (ms: number) => new Date(ms).toLocaleTimeString('zh-TW', { hour12: false })
const daysSince = (iso: string | null, now: number) => {
  const days = iso ? Math.floor((now - Date.parse(iso)) / 86_400_000) : NaN
  return Number.isFinite(days) && days >= 0 ? ` ${days} 天` : ''
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'task-wall', description: '打開 herdr 團隊任務牆' })
    // only an interactive session: a `claude -p` inside a member pane would otherwise poll until it exits
    // not awaited: the first prompt need not wait on the CLI
    if (e.isInteractive) void autoOpen($).catch(err => update($, view, v => ({ ...v, error: String(err) })))
    return next(e)
  })

  on('command.run', { command: 'task-wall' }, async $ => {
    // typed by the person, so the wall takes the keyboard (Esc gives it back); auto-open never does
    await $.ui.open({ id: PANE, title: TITLE, focus: true })
    await start($)
    return { text: '任務牆已打開。' }
  })

  on('ui.close', async ($, e, next) => {
    if (e.id === PANE) stop()
    return next(e)
  }).catch(($, e, next) => next(e)) // never keep a pane open on our account

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const els = $.ui.resolve(e)
    const { Box, Text, Button } = els
    const Select = 'Select' in els ? els.Select : undefined // mobile has no Select: the manager assigns elsewhere there
    const v = await read($, view)
    const halting = { ...(await read($, stopping)), ...waitingFor }
    const opened = await read($, expanded)
    const g = v.gate ?? looking
    if (!g) return <Text dimColor>{v.error ? `無法開啟：${v.error}` : '載入中…'}</Text>
    if (g.kind === 'outside') return <Text dimColor>不在 herdr 團隊內（HERDR_ENV 不是 1），任務牆只能在 herdr 團隊成員的視窗使用。</Text>
    if (g.kind === 'not-member') return <Text dimColor>這個視窗不是團隊成員（{g.code}），看不到任務牆。</Text>
    const w = v.wall
    if (!w) return <Text dimColor>{v.error ? `讀取失敗：${v.error}` : '讀取中…'}</Text>
    const now = v.at ?? 0
    const live = w.rows.filter(r => !r.offline).length
    const halted = Object.keys(halting).length > 0
    const status = (!w.canStop ? 'notifier 未執行' : acting ? `⏳ ${acting === 'stop' ? '停工' : '復工'}中…` : halted ? '⏳ 停工中' : w.muted ? '⏸ 靜音中' : '● 運作中') + (e.props.isFocused ? ' · ⌨ 鍵盤在牆上（Esc 返回）' : '')
    // the second line under a member's name: its stop progress first, then offline, muted, or context use
    const note = (r: Row) => {
      const via = halting[r.name]
      if (via) return `${via === 'urgent' ? '冷卻中改 urgent' : '已通知（插話）'}，等停下${r.pendingNudges > 0 ? '・等投遞' : ''}`
      if (r.offline) return `離線${daysSince(r.lastSeen, now)}`
      if (r.mutedUntil === 'indefinite') return '⏸ 已靜音'
      return r.contextPct != null ? `ctx ${Math.round(r.contextPct)}%` : ''
    }
    // colors only the ctx note, judged on the shown (rounded) number
    const ctxColor = (r: Row) => {
      if (halting[r.name] || r.offline || r.mutedUntil === 'indefinite' || r.contextPct == null) return undefined
      const pct = Math.round(r.contextPct)
      return pct >= 80 ? 'error' : pct >= 50 ? 'warning' : 'success'
    }
    const short = (name: string) => name.replace(`${w.team}-`, '')
    const error = v.error && <Text color="error">更新失敗：{v.error}（上次成功 {clockTime(now)}）</Text>
    const role = g.role
    const assignees = w.rows.filter(r => !r.offline).map(r => ({ value: r.name, label: short(r.name) }))
    // only ready items get an action (BR-3): a member claims, the manager assigns
    // keyboard: once /task-wall holds the keys a claim's digit presses it; no autoFocus, so a stray Enter acts on nothing
    // ponytail: digits follow the ready order of the last poll, so one can shift when an earlier item changes; the toast names the item
    const ready = w.open.filter(i => i.ready).map(i => i.id)
    const digit = (id: string) => { const n = ready.indexOf(id); return n >= 0 && n < 9 ? String(n + 1) : undefined }
    const open = (
      <Box flexDirection="column">
        {w.open.length === 0 && <Text dimColor>沒有待排工作。</Text>}
        {w.open.map(i => (
          <Box key={i.id} flexDirection="row" columnGap={1}>
            <Box flexGrow={1}>
              <Text wrap="wrap" dimColor={!i.ready}>{i.id} {plainTitle(i.title)}   {i.ready ? '可開始' : `等 ${i.waitingOn.join('、')}`}</Text>
            </Box>
            {i.ready && role === 'member' && (
              <Button key={`claim-${i.id}`} label={digit(i.id) ? `${digit(i.id)} 認領` : '認領'}
                {...(digit(i.id) ? { hotkey: digit(i.id) } : {})}
                onPress={() => void act($, ['claim', i.id], `已認領 ${i.id}`, `認領 ${i.id} 失敗`)} />
            )}
            {i.ready && role === 'manager' && Select && (
              <Select key={`assign-${i.id}`} label="指派給…" options={assignees}
                onSelect={(who: string) => void assign($, i.id, who, w.team)} />
            )}
          </Box>
        ))}
      </Box>
    )

    // BR-11: an item's title is never cut, it wraps as long as it needs
    const toggle = (name: string) => update($, expanded, list => list.includes(name) ? list.filter(n => n !== name) : [...list, name])
    const work = (r: Row, idle: string) => {
      const isOpen = opened.includes(r.name)
      const next = isOpen ? [...r.next, ...r.later] : r.next
      // +N (the manager's count of further live items) ends the title; BR-12: the member's own [背景] mark goes before it
      const more = (r.now?.background ? ' · 背景執行' : '') + (r.nowMore && role === 'manager' ? ` +${r.nowMore}` : '')
      return [
        r.now && <Text key="now" wrap="wrap">▶ {r.now.id} {plainTitle(r.now.title)}{more}</Text>,
        !r.now && idle && <Text key="idle" dimColor wrap="wrap">{idle}</Text>,
        r.now && <Text key="bar" wrap="truncate" color={r.now.progress.kind === 'settled' ? 'warning' : undefined}>{progressText(r.now.progress, r.now.status, now)}</Text>,
        ...(role === 'member' ? r.others : []).map(o => <Text key={o.id} wrap="wrap" color={o.status === 'failed' || o.status === 'partial' ? 'warning' : undefined}>· {o.id} {plainTitle(o.title)}   {STAGE_LABEL[o.status] ?? o.status}</Text>),
        // the label in its own column, so a wrapped title stays under the title
        ...next.map((i, n) => (
          <Box key={i.id} flexDirection="row">
            <Text dimColor={!i.ready}>{n === 0 ? '準備做：' : '　　　　'}</Text>
            <Box flexGrow={1} flexShrink={1}><Text wrap="wrap" dimColor={!i.ready}>{i.id} {plainTitle(i.title)}</Text></Box>
          </Box>
        )),
        r.nextMore > 0 && <Button key={`more-${r.name}`} label={isOpen ? '▴ 收合' : `…還有 ${r.nextMore} 項 ▸`} onPress={() => void toggle(r.name)} />,
      ]
    }

    // BR-9: a member sees its own work and what it can claim, no teammates
    if (role === 'member') {
      const me = w.rows.find(r => r.name === g.name)
      return (
        <Box flexDirection="column">
          <Text bold wrap="truncate">{status} · 任務牆 · {w.team} · 我：{short(g.name)}</Text>
          {error}
          <Text bold>─ 我的工作</Text>
          {!me
            ? <Text color="warning">在 {w.team} 的名單裡找不到 {g.name}。</Text>
            : (
              <Box paddingLeft={2} flexDirection="column">
                {work(me, `目前沒有進行中的工作${me.headline ? `（${me.headline}）` : ''}`)}
              </Box>
            )}
          <Text bold>─ 待排（可認領）</Text>
          {open}
        </Box>
      )
    }

    // BR-11 stacked: the name line, then the work at full width under it
    const row = (r: Row) => (
      <Box key={r.name} flexDirection="column">
        <Box flexDirection="row" columnGap={2}>
          <Text bold={r.manager} wrap="truncate">{r.offline ? '✕' : r.manager ? '◆' : '●'} {short(r.name)}</Text>
          <Text color={ctxColor(r)} dimColor={!halting[r.name] && !ctxColor(r)} wrap="truncate">{note(r)}</Text>
          {!r.offline && r.name !== g.name && (asking.has(r.name)
            ? <Text dimColor>正在請 {short(r.name)} 交接…</Text>
            : <Button key={`handoff-${r.name}`} label="交接" onPress={() => void handoff($, r.name, r.kind, w.team)} />)}
        </Box>
        {/* Edge Case 1: a member who left is only here because it still owns work, so show that work */}
        <Box paddingLeft={2} flexDirection="column">{work(r, r.offline ? '' : r.headline ?? '（閒置）')}</Box>
      </Box>
    )
    return (
      // no blank rows: an inline pane is only as tall as the room above the prompt
      <Box flexDirection="column">
        <Text bold wrap="truncate">{status} · 任務牆 · {w.team} · {live} 人在線 · 待排 {w.open.length}</Text>
        {w.canStop && (
          // one press each; no autoFocus, so a stray Enter stops nothing
          acting
            ? <Text dimColor>{acting === 'stop' ? '正在通知成員停工…' : '正在復工…'}（完成前無法再按）</Text>
            : w.muted || halted
            ? <Button key="resume" label="r ▶ 一鍵復工" hotkey="r" onPress={() => void resumeAll($)} />
            : <Button key="stop" label="s ⏸ 一鍵停工" hotkey="s" onPress={() => void stopAll($)} />
        )}
        {error}
        <Box flexDirection="column">{w.rows.map(row)}</Box>
        <Text bold>待排工作（還沒有人認領）</Text>
        {open}
      </Box>
    )
  })
}
