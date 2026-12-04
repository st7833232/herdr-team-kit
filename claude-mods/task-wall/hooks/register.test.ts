import type { On } from 'claude-code'
import { expect, mock, test, type Engine } from 'claude-code/testing'
import who from '../tests/fixtures/who'
import work from '../tests/fixtures/work'

const ME = { team: 'webhtv-dev', name: 'webhtv-dev-claude-manager', manager: true }
const ME_DEV = { team: 'webhtv-dev', name: 'webhtv-dev-claude-dev', manager: false }
const asMe = (me: object) => ({ exitCode: 0, stdout: JSON.stringify(me), stderr: '' })
const PANE_PROPS = {
  title: '任務牆', isFocused: false, bodyColumns: 120, placement: 'dock', scroll: { offset: 0, bodyRows: 30 }, view: {},
} as const
const OPEN = { command: 'task-wall', args: '', origin: { kind: 'composer' }, presentation: { isFullscreen: true, columns: 160 } } as const
const ok = (stdout: string, exitCode = 0, stderr = '') => ({ value: { exitCode, stdout, stderr, isStdoutTruncated: false, isStderrTruncated: false } })

// stands for herdr-synapse and the engine's panes beneath the plugin; counts every CLI call
function world(on: On, { env = { HERDR_ENV: '1' } as Record<string, string>, me = { exitCode: 0, stdout: JSON.stringify(ME), stderr: '' }, placed = true, alreadyOpen = false, denyOpen = false, actFail = false, takenBy = '', cooldown = false, ownState = false, muteDelay = false, slowPost = false, shows = {} as Record<string, unknown>, tasks = undefined as Record<string, unknown> | undefined, posts = {} as Record<string, unknown>, whoData = who as unknown, paneList = '' } = {}) {
  const calls: string[] = []
  let open = alreadyOpen
  let opens = 0
  const openArgs: unknown[] = []
  let failing = false
  let whoNow: unknown = whoData
  let workNow: unknown = work
  const toasts: string[] = []
  // S-13: what a filtered board read prints, by the exact command
  const boards = new Map<string, unknown[]>()
  // S-13: what `herdr pane read` shows of a member's pane
  let screen = ''
  const clock = mock.clock(on, { now: Date.parse('2026-10-12T06:10:00Z') })
  mock.env(on, env)
  on('process.run', async ($, e) => {
    const cmd = e.argv.slice(1).filter(a => a !== '--json').join(' ')
    calls.push(cmd)
    if (failing && cmd !== 'me') return ok('', 1, '{"code": "daemon_down"}')
    if (cmd === 'me' && me.exitCode === -1) return { deny: 'spawn herdr-synapse ENOENT' }
    if (cmd === 'me') return ok(me.stdout, me.exitCode, me.stderr)
    if (cmd === 'who') return ok(JSON.stringify(whoNow))
    if (cmd === 'work list') return ok(JSON.stringify(workNow))
    if (cmd.startsWith('work show ')) {
      const id = cmd.split(' ')[2]!
      // an item gone from work list: what `work show` says of it, null for a failing show
      if (id in shows) return shows[id] === null ? ok('', 1, '{"code": "no_such_work"}') : ok(JSON.stringify({ team: 'webhtv-dev', work: shows[id] }))
      const item = (workNow as { work: { id: string }[] }).work.find(i => i.id === id)
      return ok(JSON.stringify({ team: 'webhtv-dev', work: takenBy ? { ...item, status: 'in_progress', owner: takenBy } : item }))
    }
    // BR-14: with tasks given, doctor names the state root and each tasks/<member>.json reads back
    if (cmd === 'doctor --no-probe --no-fix' && tasks) return ok(JSON.stringify({ ok: true, slug: 'default', state_root: { path: '/state', source: 'xdg' } }))
    if (e.argv[0] === 'herdr') return cmd.startsWith('pane read ') ? ok(screen) : e.argv.join(' ') === 'herdr pane list' ? ok(paneList) : ok('')
    if (boards.has(cmd)) return ok(JSON.stringify({ team: 'webhtv-dev', posts: boards.get(cmd) }))
    if (cmd.startsWith('board --from ') && cmd.includes(' --since ')) return ok(JSON.stringify({ team: 'webhtv-dev', posts: [] }))
    // a member's newest post, as `board --from <name> --last 1` prints it
    if (cmd.startsWith('board --from ')) { const name = cmd.split(' ')[2]!; return ok(JSON.stringify({ team: 'webhtv-dev', posts: name in posts ? [posts[name]] : [] })) }
    if (cooldown && cmd.startsWith('post ') && cmd.endsWith('--interrupt')) return ok('', 1, '{"code": "interrupt_cooldown", "retry_in_s": 300}')
    if (muteDelay && cmd === 'mute webhtv-dev-claude-dev') {
      await clock.sleep(1_000)
      calls.push('mute took effect')
    }
    if (slowPost && cmd.startsWith('post ')) await clock.sleep(1_000)
    if (cmd.startsWith('post ')) return ok('{"seq": 100}')
    if (cmd.startsWith('clear ')) return ok('{"record_seq": 200}')
    if (/^(mute|unmute|task) /.test(cmd)) return ok('{}')
    if (/^work (claim|assign) /.test(cmd)) return actFail ? ok('', 1, '{"code": "work_taken"}') : ok('{}')
    return ok('', 2, 'unexpected')
  })
  on('ui.open', (_, e) => {
    openArgs.push(e)
    if (denyOpen) return { deny: 'blocked by another plugin' }
    open = true; opens++; return { value: { isPlaced: true as const } }
  })
  on('session.start', () => ({ cwd: '/x' }))
  // the session's $.state, held here so a test can wipe it the way /clear does (session.end reason clear)
  const state = new Map<string, unknown>()
  if (ownState) {
    const at = (e: unknown) => { const { plugin, key } = e as { plugin: string; key: string }; return `${plugin}/${key}` }
    on('state.get', (_, e) => ({ value: { value: state.get(at(e)), version: state.has(at(e)) ? 1 : 0 } }) as never)
    on('state.set', (_, e) => { state.set(at(e), (e as { value: unknown }).value); return { value: { isSet: true, version: 1 } } as never })
  }
  on('fs.read', (_, e) => {
    const name = /^\/state\/sessions\/default\/teams\/webhtv-dev\/tasks\/(.+)\.json$/.exec(e.path)?.[1]
    calls.push(`read ${name ?? e.path}`)
    return name && tasks && name in tasks ? { value: JSON.stringify(tasks[name]) } : { deny: 'ENOENT' }
  })
  on('ui.toast', (_, e) => { toasts.push(e.text); return { value: undefined } })
  on('command.register', (_, e) => ({ value: { command: e.name } }))
  on('ui.close', () => { open = false; return { value: undefined } })
  on('ui.panes', () => ({ value: open ? [{ id: 'task-wall', title: '任務牆', isShown: placed, isFocused: false, isPlaced: placed }] : [] }))
  // the test's $ cannot raise ui.close; a pane the person closed is gone from ui.panes, which the next poll sees
  return { calls, clock, close: () => { open = false }, fail: () => { failing = true }, setWho: (w: unknown) => { whoNow = w }, setWork: (w: unknown) => { workNow = w }, setBoard: (cmd: string, posts: unknown[]) => { boards.set(cmd, posts) }, setScreen: (text: string) => { screen = text }, opens: () => opens, toasts: () => toasts, openArgs: () => openArgs, wipeState: () => state.clear() }
}

test('AC-011: polls who and work list every 5 s while open, stops once closed', async ($, on) => {
  const { calls, clock, close } = world(on)
  await $.command.run(OPEN)
  // BR-14: an idle member's cut headline asks doctor for the tasks folder, once per open wall
  // and the two idle members' last posts, once each while their headlines stay the same
  expect(calls).toEqual(['me', 'who', 'work list', 'doctor --no-probe --no-fix', 'board --from webhtv-dev-claude-manager --last 1', 'board --from webhtv-dev-codex-reviewer-2 --last 1'])
  await clock.advance(10_000)
  expect(calls.length).toBe(10)
  close()
  await clock.advance(30_000)
  expect(calls.length).toBe(10)
  // the timer is really gone: opening again starts over at once instead of waiting on a stale timer
  await $.command.run(OPEN)
  expect(calls.slice(10)).toEqual(['me', 'who', 'work list', 'doctor --no-probe --no-fix', 'board --from webhtv-dev-claude-manager --last 1', 'board --from webhtv-dev-codex-reviewer-2 --last 1'])
})

test('AC-010: outside herdr, and not a member, show a notice and never poll', async ($, on) => {
  const outside = world(on, { env: {} })
  await $.command.run(OPEN)
  await outside.clock.advance(15_000)
  expect(outside.calls).toEqual([])
  const ui = await $.ui.mount({ plugin: 'task-wall', surface: 'terminal', component: 'Pane', requestId: 'task-wall', props: PANE_PROPS })
  expect(await ui.find({ type: 'Text', text: /不在 herdr 團隊內/ })).toBeDefined()
})

test('AC-010: a non-member pane gets the CLI error code, then no polling', async ($, on) => {
  const { calls, clock } = world(on, { me: { exitCode: 3, stdout: '', stderr: '{"code": "not_a_member"}' } })
  await $.command.run(OPEN)
  await clock.advance(15_000)
  expect(calls).toEqual(['me'])
  const ui = await $.ui.mount({ plugin: 'task-wall', surface: 'terminal', component: 'Pane', requestId: 'task-wall', props: PANE_PROPS })
  expect(await ui.find({ type: 'Text', text: /不是團隊成員.*not_a_member/ })).toBeDefined()
})

for (const surface of ['terminal', 'desktop'] as const) {
  test(`${surface}: AC-001 the wall draws each agent member with now, next and a stage bar`, async ($, on) => {
    world(on)
    await $.command.run(OPEN)
    const ui = await $.ui.mount({ plugin: 'task-wall', surface, component: 'Pane', requestId: 'task-wall', props: PANE_PROPS })
    expect(await ui.find({ type: 'Text', text: /任務牆 · webhtv-dev/ })).toBeDefined()
    // BR-11: the code prefix is dropped, and the now item may wrap
    // the manager sees +1 for claude-dev's second live item (W-37)
    expect(await ui.find({ type: 'Text', text: /^▶ W-48 BeiLeHu 唯讀資料閘門 \+1$/ })).toBeDefined()
    // the label leads, so a narrow pane cuts the bar, never the number
    expect(await ui.find({ type: 'Text', text: /^執行中 2\/4 █{10}░{10}$/ })).toBeDefined()
    expect([await ui.find({ type: 'Text', text: /^準備做：$/ }), await ui.find({ type: 'Text', text: /^W-39 受 Referer 保護海報的最小請求適配$/ })].every(Boolean)).toBe(true)
    expect((await ui.find({ key: 'more-webhtv-dev-claude-dev' }))?.props.label).toBe('…還有 11 項 ▸')
    // the reviewer who left owns no work, so it is not drawn
    expect(await ui.find({ type: 'Text', text: /離線/ })).toBeUndefined()
    expect(await ui.find({ type: 'Text', text: 'ctx 32%' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /沒有待排工作/ })).toBeDefined()
  })
}

test('Edge Case 6: a failing CLI keeps the last wall and says when it last worked', async ($, on) => {
  const { clock, fail } = world(on)
  await $.command.run(OPEN)
  fail()
  await clock.advance(5_000)
  const ui = await $.ui.mount({ plugin: 'task-wall', surface: 'terminal', component: 'Pane', requestId: 'task-wall', props: PANE_PROPS })
  const local = new Date(Date.parse('2026-10-12T06:10:00Z')).toLocaleTimeString('zh-TW', { hour12: false })
  expect(await ui.find({ type: 'Text', text: `更新失敗：daemon_down（上次成功 ${local}）` })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /W-48/ })).toBeDefined()
})

test('two opens at once start one timer, not two', async ($, on) => {
  const { calls, clock } = world(on)
  await Promise.all([$.command.run(OPEN), $.command.run(OPEN)])
  const before = calls.length
  await clock.advance(10_000)
  expect(calls.length - before).toBe(4)
})

test('BR-7: a pane not placed on screen runs no CLI until it is', async ($, on) => {
  const { calls, clock } = world(on, { placed: false })
  await $.command.run(OPEN)
  await clock.advance(15_000)
  expect(calls).toEqual(['me'])
})

test('BR-4 via polling: a [n/m] report survives the headline changing on the next poll', async ($, on) => {
  const { clock, setWho } = world(on)
  const withReport = (headline: string) => ({ ...who, members: who.members.map(m => m.name === 'webhtv-dev-claude-dev' ? { ...m, last_headline: headline } : m) })
  setWho(withReport('[5/9] BeiLeHu 閘門'))
  await $.command.run(OPEN)
  setWho(withReport('⇢ 回報 #812'))
  await clock.advance(5_000)
  const ui = await $.ui.mount({ plugin: 'task-wall', surface: 'terminal', component: 'Pane', requestId: 'task-wall', props: PANE_PROPS })
  expect(await ui.find({ type: 'Text', text: /^5\/9 █{11}░{9}/ })).toBeDefined()
})

test('BR-12 via polling: [背景] stays after the now item when the headline changes, kept before +N', async ($, on) => {
  const { clock, setWho } = world(on)
  const withHeadline = (headline: string) => ({ ...who, members: who.members.map(m => m.name === 'webhtv-dev-claude-dev' ? { ...m, last_headline: headline } : m) })
  setWho(withHeadline('[5/9][背景] 跑 e2e'))
  await $.command.run(OPEN)
  setWho(withHeadline('⇢ 回報 #812'))
  await clock.advance(5_000)
  const ui = await $.ui.mount({ plugin: 'task-wall', surface: 'terminal', component: 'Pane', requestId: 'task-wall', props: PANE_PROPS })
  expect(await ui.find({ type: 'Text', text: /^▶ W-48 BeiLeHu 唯讀資料閘門 · 背景執行 \+1$/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /^5\/9 █{11}░{9}/ })).toBeDefined()
  // a new report without the mark clears it
  setWho(withHeadline('[6/9] 前景'))
  await clock.advance(5_000)
  expect(await ui.find({ type: 'Text', text: /背景執行/ })).toBeUndefined()
})

test('odd input: an unparsable last_seen_at never shows NaN days', async ($, on) => {
  const { clock, setWho, setWork } = world(on)
  setWho({ ...who, members: who.members.map(m => m.status === 'left' ? { ...m, last_seen_at: 'garbage' } : m) })
  // a member who left is drawn only while it still owns unfinished work
  setWork({ ...work, work: [...work.work, { id: 'W-99', title: '留下的工作', status: 'assigned', owner: 'webhtv-dev-codex-reviewer', ready: true, waiting_on: [], updated_at: '2026-10-12T05:00:00Z', attempt: null }] })
  await $.command.run(OPEN)
  const ui = await $.ui.mount({ plugin: 'task-wall', surface: 'terminal', component: 'Pane', requestId: 'task-wall', props: PANE_PROPS })
  expect(await ui.find({ type: 'Text', text: /NaN/ })).toBeUndefined()
  expect(await ui.find({ type: 'Text', text: '離線' })).toBeDefined()
})

test('a missing herdr-synapse binary shows the reason, not a bare exit code', async ($, on) => {
  world(on, { me: { exitCode: -1, stdout: '', stderr: '' } })
  await $.command.run(OPEN)
  const ui = await $.ui.mount({ plugin: 'task-wall', surface: 'terminal', component: 'Pane', requestId: 'task-wall', props: PANE_PROPS })
  expect(await ui.find({ type: 'Text', text: /ENOENT/ })).toBeDefined()
})

test('after a reload with the wall up and me failing, the pane is taken over and says why instead of freezing', async ($, on) => {
  const { calls, clock, opens } = world(on, { alreadyOpen: true, me: { exitCode: 1, stdout: '', stderr: '{"code": "team_ambiguous"}' } })
  await $.session.start({ cwd: '/x', surface: 'terminal', isInteractive: true })
  await clock.advance(10_000)
  // reopening hands the pane's drawing to this module, so its writes redraw it (seen live in herdr, 2026-10-12)
  expect([opens(), calls]).toEqual([1, ['me']])
  const ui = await $.ui.mount({ plugin: 'task-wall', surface: 'terminal', component: 'Pane', requestId: 'task-wall', props: PANE_PROPS })
  expect(await ui.find({ type: 'Text', text: /不是團隊成員（team_ambiguous）/ })).toBeDefined()
})

test('AC-014: a member sees its own work and the open items, no teammates', async ($, on) => {
  world(on, { me: asMe(ME_DEV) })
  await $.command.run(OPEN)
  const ui = await $.ui.mount({ plugin: 'task-wall', surface: 'terminal', component: 'Pane', requestId: 'task-wall', props: PANE_PROPS })
  expect(await ui.find({ type: 'Text', text: /我：claude-dev/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /我的工作/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /^▶ W-48 BeiLeHu 唯讀資料閘門$/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /^執行中 2\/4 █{10}░{10}$/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /· W-37 .*執行中/ })).toBeDefined()
  expect([await ui.find({ type: 'Text', text: /^準備做：$/ }), await ui.find({ type: 'Text', text: /^W-39 受 Referer 保護海報的最小請求適配$/ })].every(Boolean)).toBe(true)
  expect((await ui.find({ key: 'more-webhtv-dev-claude-dev' }))?.props.label).toBe('…還有 11 項 ▸')
  expect(await ui.find({ type: 'Text', text: /待排（可認領）/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /claude-manager|codex-reviewer/ })).toBeUndefined()
})

test('BR-9: a member missing from who is said so, not shown as idle', async ($, on) => {
  world(on, { me: asMe({ ...ME_DEV, name: 'someone-else' }) })
  await $.command.run(OPEN)
  const ui = await $.ui.mount({ plugin: 'task-wall', surface: 'terminal', component: 'Pane', requestId: 'task-wall', props: PANE_PROPS })
  expect(await ui.find({ type: 'Text', text: /名單裡找不到 someone-else/ })).toBeDefined()
})

test('AC-015: a team member opens the wall at session start, asking me once', async ($, on) => {
  const { calls, clock, opens } = world(on, { me: asMe(ME_DEV) })
  await $.session.start({ cwd: '/x', surface: 'terminal', isInteractive: true })
  await clock.settle()
  expect(opens()).toBe(1)
  expect(calls).toEqual(['me', 'who', 'work list', 'doctor --no-probe --no-fix', 'board --from webhtv-dev-claude-manager --last 1', 'board --from webhtv-dev-codex-reviewer-2 --last 1'])
  // typing /task-wall afterwards neither asks me again nor starts a second timer
  await $.command.run(OPEN)
  await clock.advance(5_000)
  expect(calls).toEqual(['me', 'who', 'work list', 'doctor --no-probe --no-fix', 'board --from webhtv-dev-claude-manager --last 1', 'board --from webhtv-dev-codex-reviewer-2 --last 1', 'who', 'work list'])
})

// BR-16: the tab's wall pane is the one wall; a member in another tab still opens its own
test('BR-16: no auto-open when the member tab has a task-wall pane', async ($, on) => {
  const pane = (tab: string, id: string, label: string) => ({ pane_id: id, tab_id: tab, label })
  const list = (wallTab: string) => JSON.stringify({ result: { panes: [pane('w1:t2', 'w1:p2', 'team:x/claude-dev'), pane(wallTab, 'w1:p9', 'task-wall')] } })
  const here = world(on, { me: asMe(ME_DEV), env: { HERDR_ENV: '1', HERDR_PANE_ID: 'w1:p2' }, paneList: list('w1:t2') })
  await $.session.start({ cwd: '/x', surface: 'terminal', isInteractive: true })
  await here.clock.settle()
  expect(here.opens()).toBe(0)
  expect(here.calls).toEqual(['me', 'pane list'])
})

test('BR-16: a task-wall pane in another tab does not stop the auto-open', async ($, on) => {
  const pane = (tab: string, id: string, label: string) => ({ pane_id: id, tab_id: tab, label })
  const list = JSON.stringify({ result: { panes: [pane('w1:t2', 'w1:p2', 'team:x/claude-dev'), pane('w1:t3', 'w1:p9', 'task-wall')] } })
  const there = world(on, { me: asMe(ME_DEV), env: { HERDR_ENV: '1', HERDR_PANE_ID: 'w1:p2' }, paneList: list })
  await $.session.start({ cwd: '/x', surface: 'terminal', isInteractive: true })
  await there.clock.settle()
  expect(there.opens()).toBe(1)
})

test('AC-015: no auto-open for a non-member pane or outside herdr', async ($, on) => {
  const inside = world(on, { me: { exitCode: 3, stdout: '', stderr: '{"code": "not_a_member"}' } })
  await $.session.start({ cwd: '/x', surface: 'terminal', isInteractive: true })
  await inside.clock.advance(10_000)
  expect([inside.opens(), inside.calls]).toEqual([0, ['me']])
})

test('AC-015: outside herdr nothing runs at session start', async ($, on) => {
  const outside = world(on, { env: {} })
  await $.session.start({ cwd: '/x', surface: 'terminal', isInteractive: true })
  await outside.clock.advance(10_000)
  expect([outside.opens(), outside.calls]).toEqual([0, []])
})

test('BR-8: a headless run (claude -p inside a member pane) never auto-opens or polls', async ($, on) => {
  const { calls, clock, opens } = world(on, { me: asMe(ME_DEV) })
  await $.session.start({ cwd: '/x', surface: 'terminal', isInteractive: false })
  await clock.advance(10_000)
  expect([opens(), calls]).toEqual([0, []])
})

test('BR-8: an open refused by another plugin shows on the wall instead of an unhandled rejection', async ($, on) => {
  const { clock } = world(on, { me: asMe(ME_DEV), denyOpen: true })
  await $.session.start({ cwd: '/x', surface: 'terminal', isInteractive: true })
  await clock.settle()
  const ui = await $.ui.mount({ plugin: 'task-wall', surface: 'terminal', component: 'Pane', requestId: 'task-wall', props: PANE_PROPS })
  expect(await ui.find({ type: 'Text', text: /blocked by another plugin/ })).toBeDefined()
})

test('AC-014: the member view lists an in-review item, settled ones in warning, and the open items', async ($, on) => {
  const { setWork } = world(on, { me: asMe(ME_DEV) })
  const item = (id: string, status: string, owner: string | null, claimed: string) =>
    ({ id, title: id + ' 標題', status, owner, ready: true, waiting_on: [], updated_at: claimed, attempt: { claimed_at: claimed } })
  setWork({ team: 'webhtv-dev', work: [
    item('W-1', 'in_progress', 'webhtv-dev-claude-dev', '2026-10-12T05:00:00Z'),
    item('W-2', 'in_review', 'webhtv-dev-claude-dev', '2026-10-12T04:00:00Z'),
    item('W-3', 'failed', 'webhtv-dev-claude-dev', '2026-10-12T03:00:00Z'),
    item('W-9', 'open', null, '2026-10-12T01:00:00Z'),
  ] })
  await $.command.run(OPEN)
  const ui = await $.ui.mount({ plugin: 'task-wall', surface: 'terminal', component: 'Pane', requestId: 'task-wall', props: PANE_PROPS })
  expect(await ui.find({ type: 'Text', text: /· W-2 W-2 標題 +審查中/ })).toBeDefined()
  expect((await ui.find({ type: 'Text', text: /· W-3 W-3 標題 +失敗/ }))?.props.color).toBe('warning')
  expect(await ui.find({ type: 'Text', text: /W-9 W-9 標題 +可開始/ })).toBeDefined()
  // the status leads the title line, so a narrow dock cuts the team name, not the state
  expect(await ui.find({ type: 'Text', text: /^● 運作中 · 任務牆 · webhtv-dev · 我：claude-dev$/ })).toBeDefined()
})

const OPEN_WORK = { team: 'webhtv-dev', work: [
  { id: 'W-1', title: '進行中', status: 'in_progress', owner: 'webhtv-dev-claude-dev', ready: false, waiting_on: [], updated_at: '2026-10-12T05:00:00Z', attempt: { claimed_at: '2026-10-12T05:00:00Z' } },
  { id: 'W-8', title: '還不能開始', status: 'open', owner: null, ready: false, waiting_on: ['W-1'], updated_at: '2026-10-12T05:00:00Z', attempt: null },
  { id: 'W-9', title: '可以開始', status: 'open', owner: null, ready: true, waiting_on: [], updated_at: '2026-10-12T05:00:00Z', attempt: null },
  { id: 'W-10', title: '也可以開始', status: 'open', owner: null, ready: true, waiting_on: [], updated_at: '2026-10-12T05:00:00Z', attempt: null },
] }

test('AC-005: a member claims a ready open item with one press, then the wall refreshes', async ($, on) => {
  const { calls, setWork, toasts } = world(on, { me: asMe(ME_DEV) })
  setWork(OPEN_WORK)
  await $.command.run(OPEN)
  const ui = await $.ui.mount({ plugin: 'task-wall', surface: 'terminal', component: 'Pane', requestId: 'task-wall', props: PANE_PROPS })
  expect(await ui.find({ key: 'claim-W-8' })).toBeUndefined()
  expect(await ui.find({ key: 'assign-W-9' })).toBeUndefined()
  // keyboard: once /task-wall holds the keys, a claim's digit presses it (seen needed live, 2026-10-12)
  const claim = await ui.find({ key: 'claim-W-9' })
  expect([claim?.props.hotkey, claim?.props.autoFocus, claim?.props.label]).toEqual(['1', undefined, '1 認領'])
  // the second ready item gets the next digit
  expect((await ui.find({ key: 'claim-W-10' }))?.props.hotkey).toBe('2')
  // AC-009: a member never gets stop or resume
  expect([await ui.find({ key: 'stop' }), await ui.find({ key: 'resume' })]).toEqual([undefined, undefined])
  await ui.press({ key: 'claim-W-9' })
  expect(calls).toContain('work claim W-9')
  expect(calls.slice(-2)).toEqual(['who', 'work list'])
  expect(toasts()).toEqual(['已認領 W-9'])
})

test('AC-006/009: the manager assigns a ready open item to a live member; no claim button, no stop button yet', async ($, on) => {
  const { calls, setWork, toasts } = world(on)
  setWork(OPEN_WORK)
  await $.command.run(OPEN)
  const ui = await $.ui.mount({ plugin: 'task-wall', surface: 'terminal', component: 'Pane', requestId: 'task-wall', props: PANE_PROPS })
  expect(await ui.find({ key: 'claim-W-9' })).toBeUndefined()
  expect(await ui.find({ key: 'assign-W-8' })).toBeUndefined()
  const picker = await ui.find({ key: 'assign-W-9' })
  expect(picker?.props.autoFocus).toBeUndefined()
  // offline members are not offered
  expect(picker?.props.options).toEqual([
    { value: 'webhtv-dev-claude-dev', label: 'claude-dev' },
    { value: 'webhtv-dev-claude-manager', label: 'claude-manager' },
    { value: 'webhtv-dev-codex-reviewer-2', label: 'codex-reviewer-2' },
  ])
  await ui.select({ key: 'assign-W-9', value: 'webhtv-dev-claude-dev' })
  // re-checked right before assigning, so a stale wall never takes claimed work
  expect(calls.slice(-4, -2)).toEqual(['work show W-9', 'work assign W-9 webhtv-dev-claude-dev'])
  expect(toasts()).toEqual(['已指派 W-9 給 claude-dev'])
})

test('S-02: a refused claim says why in a toast', async ($, on) => {
  const { setWork, toasts } = world(on, { me: asMe(ME_DEV), actFail: true })
  setWork(OPEN_WORK)
  await $.command.run(OPEN)
  const ui = await $.ui.mount({ plugin: 'task-wall', surface: 'terminal', component: 'Pane', requestId: 'task-wall', props: PANE_PROPS })
  await ui.press({ key: 'claim-W-9' })
  expect(toasts()).toEqual(['認領 W-9 失敗：work_taken'])
})

test('S-02: /task-wall typed by the person hands the wall the keyboard and says so; auto-open never takes it', async ($, on) => {
  const { clock, openArgs } = world(on, { me: asMe(ME_DEV) })
  await $.session.start({ cwd: '/x', surface: 'terminal', isInteractive: true })
  await clock.settle()
  await $.command.run(OPEN)
  expect(openArgs()).toEqual([{ id: 'task-wall', title: '任務牆' }, { id: 'task-wall', title: '任務牆', focus: true }])
  const ui = await $.ui.mount({ plugin: 'task-wall', surface: 'terminal', component: 'Pane', requestId: 'task-wall', props: { ...PANE_PROPS, isFocused: true } })
  expect(await ui.find({ type: 'Text', text: /⌨ 鍵盤在牆上（Esc 返回）/ })).toBeDefined()
  await ui.redraw({ ...PANE_PROPS, isFocused: false })
  expect(await ui.find({ type: 'Text', text: /⌨/ })).toBeUndefined()
})

test('S-02: the manager never assigns work someone claimed after the wall last refreshed', async ($, on) => {
  const { calls, setWork, toasts } = world(on, { takenBy: 'webhtv-dev-codex-reviewer-2' })
  setWork(OPEN_WORK)
  await $.command.run(OPEN)
  const ui = await $.ui.mount({ plugin: 'task-wall', surface: 'terminal', component: 'Pane', requestId: 'task-wall', props: PANE_PROPS })
  await ui.select({ key: 'assign-W-9', value: 'webhtv-dev-claude-dev' })
  expect(calls.some(c => c.startsWith('work assign'))).toBe(false)
  expect(toasts()).toEqual(['W-9 已被 codex-reviewer-2 接走，沒有指派'])
})

const STOP = 'post 急件・停工：馬上收尾手上這一步（存好進度、記下做到哪），然後停下，task 改成『暫停中』，等復工通知 --to'
const live = (patch: Record<string, object>) => ({ ...who, members: who.members.map(m => patch[m.name] ? { ...m, ...patch[m.name] } : m) })
const mount = ($: Engine) =>
  $.ui.mount({ plugin: 'task-wall', surface: 'terminal', component: 'Pane', requestId: 'task-wall', props: PANE_PROPS })

test('交接: the manager asks each live teammate to hand off with a plain request post; none for itself or a member who left', async ($, on) => {
  const { calls, toasts } = world(on)
  await $.command.run(OPEN)
  const ui = await mount($)
  expect(await ui.find({ key: 'handoff-webhtv-dev-claude-manager' })).toBeUndefined()
  expect(await ui.find({ key: 'handoff-webhtv-dev-codex-reviewer' })).toBeUndefined()
  expect(await ui.find({ key: 'handoff-webhtv-dev-codex-reviewer-2' })).toBeDefined()
  await ui.press({ key: 'handoff-webhtv-dev-claude-dev' })
  const post = calls.find(c => c.startsWith('post '))!
  expect(post.startsWith('post 交接請求：')).toBe(true)
  expect(post.endsWith('--to webhtv-dev-claude-dev --kind request --no-wait')).toBe(true)
  expect(toasts()).toEqual(['已請 claude-dev 交接，它這一輪做完就會開始'])
})

test('交接: while the request posts the button is grey text, then comes back', async ($, on) => {
  const { clock } = world(on, { slowPost: true })
  await $.command.run(OPEN)
  const ui = await mount($)
  const pressed = ui.press({ key: 'handoff-webhtv-dev-claude-dev' })
  await clock.advance(500)
  expect(await ui.find({ key: 'handoff-webhtv-dev-claude-dev' })).toBeUndefined()
  expect(await ui.find({ type: 'Text', text: '正在請 claude-dev 交接…' })).toBeDefined()
  // another member's button stays
  expect(await ui.find({ key: 'handoff-webhtv-dev-codex-reviewer-2' })).toBeDefined()
  await clock.advance(1_000)
  await pressed
  expect(await ui.find({ key: 'handoff-webhtv-dev-claude-dev' })).toBeDefined()
})

test('交接: a double press sends one request post, not two', async ($, on) => {
  const { calls } = world(on)
  await $.command.run(OPEN)
  const ui = await mount($)
  await Promise.all([ui.press({ key: 'handoff-webhtv-dev-claude-dev' }), ui.press({ key: 'handoff-webhtv-dev-claude-dev' })])
  expect(calls.filter(c => c.startsWith('post 交接請求：'))).toHaveLength(1)
})

// S-13: codex-reviewer-2 as a Codex member, which has no handoff mod
const codexWho = { ...who, members: who.members.map(m => m.name === 'webhtv-dev-codex-reviewer-2' ? { ...m, kind: 'codex', pane_id: 'w1:p9' } : m) }
// Codex 0.167.1 right after /new, as `herdr pane read` printed it on 2026-11-12
const MENU = (pick: 1 | 2) => `  Where should the new conversation run?\n${pick === 1 ? '›' : ' '} 1. Use current Git worktree  Keep using the current working directory\n${pick === 2 ? '›' : ' '} 2. Create new Git worktree   Create a separate checkout of this repository in another directory\n  enter select · esc back`
const ENTER = 'pane send-keys w1:p9 enter'
const CLEARED_ME = [{ seq: 202, event: 'context_cleared', member: 'webhtv-dev-codex-reviewer-2' }]
// press 交接 for codex-reviewer-2, reply with its handoff, and let the clear land
async function renewed($: Engine, w: ReturnType<typeof world>) {
  await $.command.run(OPEN)
  const ui = await mount($)
  await ui.press({ key: 'handoff-webhtv-dev-codex-reviewer-2' })
  w.setBoard(REPLY, [{ seq: 101, kind: 'handoff' }])
  await w.clock.advance(5_000)
  w.setBoard(CLEARED, CLEARED_ME)
  await w.clock.advance(5_000)
}
const PICK_UP = 'post 交接接手'
const REPLY = 'board --from webhtv-dev-codex-reviewer-2 --kind handoff --since 100'
const CLEARED = 'board --from system --kind system --since 200'

test('S-13: a member without the handoff mod is cleared once it replies with its handoff, then asked to pick up once the /new landed', async ($, on) => {
  const { calls, clock, setBoard, setScreen, toasts } = world(on, { whoData: codexWho })
  await $.command.run(OPEN)
  const ui = await mount($)
  await ui.press({ key: 'handoff-webhtv-dev-codex-reviewer-2' })
  await clock.advance(5_000)
  expect(calls).toContain(REPLY)
  expect(calls.filter(c => c.startsWith('clear '))).toHaveLength(0)
  setBoard(REPLY, [{ seq: 101, kind: 'handoff' }])
  await clock.advance(5_000)
  expect(calls.filter(c => c.startsWith('clear '))).toEqual(['clear webhtv-dev-codex-reviewer-2 --yes --reason 交接完成，換新 session 接手'])
  // no pick-up while the /new is queued (a post then would replace the notifier's queued clear), nor for another member's clear
  setBoard(CLEARED, [{ seq: 201, event: 'context_cleared', member: 'webhtv-dev-claude-dev' }])
  await clock.advance(5_000)
  expect(calls.filter(c => c.startsWith(PICK_UP))).toHaveLength(0)
  setScreen(MENU(1))
  setBoard(CLEARED, [{ seq: 201, event: 'context_cleared', member: 'webhtv-dev-claude-dev' }, ...CLEARED_ME])
  await clock.advance(5_000)
  const pick = calls.filter(c => c.startsWith(PICK_UP))
  expect(pick).toHaveLength(1)
  // Codex's worktree menu is answered (current worktree) before the pick-up is posted
  expect(calls.indexOf(ENTER)).toBeGreaterThan(-1)
  expect(calls.indexOf(ENTER)).toBeLessThan(calls.indexOf(pick[0]!))
  expect(pick[0]!.includes('artifacts/webhtv-dev-codex-reviewer-2-handoff.md')).toBe(true)
  expect(pick[0]!.endsWith('--to webhtv-dev-codex-reviewer-2 --kind request --no-wait')).toBe(true)
  // once done it stops watching: no second clear or pick-up
  await clock.advance(15_000)
  expect(calls.filter(c => c.startsWith('clear ') || c.startsWith(PICK_UP))).toHaveLength(2)
  expect(toasts()).toEqual(['已請 codex-reviewer-2 交接，它這一輪做完就會開始', 'codex-reviewer-2 已交接，正在換新 session', 'codex-reviewer-2 已換新 session，已請它照交接檔接續'])
})

test('S-13: no worktree menu on screen, no key press; the pick-up is still posted', async ($, on) => {
  const w = world(on, { whoData: codexWho })
  w.setScreen('› Ask Codex to do anything')
  await renewed($, w)
  expect(w.calls).toContain('pane read w1:p9')
  expect(w.calls).not.toContain(ENTER)
  expect(w.toasts().filter(t => t.includes('worktree'))).toEqual([])
  expect(w.calls.filter(c => c.startsWith(PICK_UP))).toHaveLength(1)
})

test('S-13: the menu with another line highlighted is left alone and the manager is told to pick by hand', async ($, on) => {
  const w = world(on, { whoData: codexWho })
  w.setScreen(MENU(2))
  await renewed($, w)
  expect(w.calls).not.toContain(ENTER)
  expect(w.toasts()).toContain('codex-reviewer-2 的新 session 在問要用哪個 worktree，請到它的視窗選「Use current Git worktree」')
})

test('S-13: the worktree menu shown before context_cleared is answered while waiting, then the pick-up follows', async ($, on) => {
  const w = world(on, { whoData: codexWho })
  await $.command.run(OPEN)
  const ui = await mount($)
  await ui.press({ key: 'handoff-webhtv-dev-codex-reviewer-2' })
  w.setBoard(REPLY, [{ seq: 101, kind: 'handoff' }])
  await w.clock.advance(5_000)
  w.setScreen(MENU(1))
  await w.clock.advance(5_000)
  expect(w.calls).toContain(ENTER)
  expect(w.calls.filter(c => c.startsWith(PICK_UP))).toHaveLength(0)
  w.setScreen('› Ask Codex to do anything')
  w.setBoard(CLEARED, CLEARED_ME)
  await w.clock.advance(5_000)
  expect(w.calls.filter(c => c.startsWith(PICK_UP))).toHaveLength(1)
})

test('S-13: a menu on another line while waiting is told once, not every poll', async ($, on) => {
  const w = world(on, { whoData: codexWho })
  await $.command.run(OPEN)
  const ui = await mount($)
  await ui.press({ key: 'handoff-webhtv-dev-codex-reviewer-2' })
  w.setBoard(REPLY, [{ seq: 101, kind: 'handoff' }])
  await w.clock.advance(5_000)
  w.setScreen(MENU(2))
  await w.clock.advance(30_000)
  w.setBoard(CLEARED, CLEARED_ME)
  await w.clock.advance(5_000)
  expect(w.calls).not.toContain(ENTER)
  expect(w.toasts().filter(t => t.includes('worktree'))).toHaveLength(1)
})

test('S-13: a clear that never lands (replaced or held) is re-sent after ~6 min, twice at most, then the watch gives up', async ($, on) => {
  const { calls, clock, setBoard, toasts } = world(on, { whoData: codexWho })
  await $.command.run(OPEN)
  const ui = await mount($)
  await ui.press({ key: 'handoff-webhtv-dev-codex-reviewer-2' })
  setBoard(REPLY, [{ seq: 101, kind: 'handoff' }])
  await clock.advance(5_000)
  const clears = () => calls.filter(c => c.startsWith('clear ')).length
  expect(clears()).toBe(1)
  await clock.advance(350_000)
  expect(clears()).toBe(1)
  await clock.advance(15_000)
  expect(clears()).toBe(2)
  expect(toasts()).toContain('codex-reviewer-2 還沒換新 session，已重送清空（它的視窗被選中時會等）')
  await clock.advance(365_000)
  expect(clears()).toBe(3)
  await clock.advance(365_000)
  expect(clears()).toBe(3)
  expect(toasts().at(-1)).toBe('codex-reviewer-2 一直沒換成新 session，請到它的視窗看看，或再按一次交接')
  expect(calls.filter(c => c.startsWith(PICK_UP))).toHaveLength(0)
})

test('S-13: a re-sent clear that lands still gets the pick-up', async ($, on) => {
  const w = world(on, { whoData: codexWho })
  await $.command.run(OPEN)
  const ui = await mount($)
  await ui.press({ key: 'handoff-webhtv-dev-codex-reviewer-2' })
  w.setBoard(REPLY, [{ seq: 101, kind: 'handoff' }])
  await w.clock.advance(370_000)
  expect(w.calls.filter(c => c.startsWith('clear '))).toHaveLength(2)
  w.setBoard(CLEARED, CLEARED_ME)
  await w.clock.advance(5_000)
  expect(w.calls.filter(c => c.startsWith(PICK_UP))).toHaveLength(1)
})

test('S-13: a Claude member is left to its handoff mod: no watch for a reply, no clear', async ($, on) => {
  const { calls, clock } = world(on, { whoData: codexWho })
  await $.command.run(OPEN)
  const ui = await mount($)
  await ui.press({ key: 'handoff-webhtv-dev-claude-dev' })
  await clock.advance(15_000)
  expect(calls.filter(c => (c.startsWith('board ') && c.includes('--kind handoff')) || c.startsWith('clear '))).toHaveLength(0)
})

test('AC-007: stop interrupts the busy member, mutes the idle one at once, then mutes the busy one once it settled', async ($, on) => {
  const { calls, clock, setWho } = world(on)
  await $.command.run(OPEN)
  const ui = await mount($)
  expect(await ui.find({ key: 'resume' })).toBeUndefined()
  expect((await ui.find({ key: 'stop' }))?.props.hotkey).toBe('s')
  await ui.press({ key: 'stop' })
  // claude-dev is working, codex-reviewer-2 idle, codex-reviewer left, the manager is self
  expect(calls).toContain(`${STOP} webhtv-dev-claude-dev --kind note --interrupt`)
  expect(calls).toContain('mute webhtv-dev-codex-reviewer-2')
  expect(calls).toContain('task 暫停中：全隊停工')
  expect(calls.filter(c => c.startsWith('post') || c.startsWith('mute'))).toHaveLength(2)
  expect(await ui.find({ type: 'Text', text: /已通知（插話），等停下/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /^⏳ 停工中 · 任務牆/ })).toBeDefined()
  // still working: not muted yet
  await clock.advance(5_000)
  expect(calls).not.toContain('mute webhtv-dev-claude-dev')
  // settled but the stop post not delivered yet: still waiting
  setWho(live({ 'webhtv-dev-claude-dev': { agent_status: 'idle', pending_nudges: 1 } }))
  await clock.advance(5_000)
  expect(calls).not.toContain('mute webhtv-dev-claude-dev')
  setWho(live({ 'webhtv-dev-claude-dev': { agent_status: 'idle', pending_nudges: 0 } }))
  await clock.advance(5_000)
  expect(calls).toContain('mute webhtv-dev-claude-dev')
})

test('AC-012: an interrupt in cooldown falls back to an urgent post and says so', async ($, on) => {
  const { calls, clock, setWho, toasts } = world(on, { cooldown: true })
  await $.command.run(OPEN)
  const ui = await mount($)
  await ui.press({ key: 'stop' })
  expect(calls).toContain(`${STOP} webhtv-dev-claude-dev --kind note --urgent`)
  expect(toasts()).toEqual(['claude-dev 插話冷卻中（300 秒），改發 urgent，這一輪結束後才會收到'])
  expect(await ui.find({ type: 'Text', text: /冷卻中改 urgent，等停下/ })).toBeDefined()
  // step 5 holds on the urgent path too
  setWho(live({ 'webhtv-dev-claude-dev': { agent_status: 'idle', pending_nudges: 0 } }))
  await clock.advance(5_000)
  expect(calls).toContain('mute webhtv-dev-claude-dev')
})

test('AC-008: with members muted, resume unmutes all first, then wakes every live member', async ($, on) => {
  const { calls, setWho } = world(on)
  setWho(live({
    'webhtv-dev-claude-dev': { muted_until: 'indefinite' },
    'webhtv-dev-codex-reviewer-2': { muted_until: 'indefinite' },
  }))
  await $.command.run(OPEN)
  const ui = await mount($)
  expect(await ui.find({ key: 'stop' })).toBeUndefined()
  expect((await ui.find({ key: 'resume' }))?.props.hotkey).toBe('r')
  await ui.press({ key: 'resume' })
  const unmute = calls.indexOf('unmute --all')
  const wake = calls.indexOf('post 復工：取消先前的停工通知，繼續手上的工作 --to webhtv-dev-claude-dev,webhtv-dev-codex-reviewer-2 --kind note')
  expect(unmute).toBeGreaterThan(-1)
  expect(wake).toBeGreaterThan(unmute)
})

test('AC-013: with the notifier down there is neither stop nor resume', async ($, on) => {
  const { setWho } = world(on)
  setWho({ ...who, daemon: { alive: false } })
  await $.command.run(OPEN)
  const ui = await mount($)
  expect([await ui.find({ key: 'stop' }), await ui.find({ key: 'resume' })]).toEqual([undefined, undefined])
  expect(await ui.find({ type: 'Text', text: /notifier 未執行/ })).toBeDefined()
})

test('S-03: the wall shows a stop or resume at once, before its CLI calls finish', async ($, on) => {
  const { clock } = world(on, { slowPost: true })
  await $.command.run(OPEN)
  const ui = await mount($)
  const stopped = ui.press({ key: 'stop' })
  await clock.advance(500)
  expect(await ui.find({ type: 'Text', text: /^⏳ 停工中… · 任務牆/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /正在通知成員停工…/ })).toBeDefined()
  expect([await ui.find({ key: 'stop' }), await ui.find({ key: 'resume' })]).toEqual([undefined, undefined])
  await clock.advance(1_000)
  await stopped
  expect(await ui.find({ key: 'resume' })).toBeDefined()
  const resumed = ui.press({ key: 'resume' })
  await clock.advance(500)
  expect(await ui.find({ type: 'Text', text: /^⏳ 復工中… · 任務牆/ })).toBeDefined()
  await clock.advance(1_000)
  await resumed
  expect(await ui.find({ type: 'Text', text: /^● 運作中 · 任務牆/ })).toBeDefined()
})

test('S-03: a double press sends one stop post, not two', async ($, on) => {
  const { calls } = world(on)
  await $.command.run(OPEN)
  const ui = await mount($)
  await Promise.all([ui.press({ key: 'stop' }), ui.press({ key: 'stop' })])
  expect(calls.filter(c => c.startsWith(STOP))).toHaveLength(1)
})

test('S-03: resume mid-stop clears the waiting list, so nobody is muted after the resume', async ($, on) => {
  const { calls, clock, setWho } = world(on)
  await $.command.run(OPEN)
  const ui = await mount($)
  await ui.press({ key: 'stop' })
  // the stop is still waiting on claude-dev: resume works as a cancel
  await ui.press({ key: 'resume' })
  expect(calls).toContain('unmute --all')
  setWho(live({ 'webhtv-dev-claude-dev': { agent_status: 'idle', pending_nudges: 0 } }))
  await clock.advance(10_000)
  expect(calls).not.toContain('mute webhtv-dev-claude-dev')
})

test('S-03: stop plans from a fresh who, not the wall it last drew', async ($, on) => {
  const { calls, setWho } = world(on)
  await $.command.run(OPEN)
  const ui = await mount($)
  // codex-reviewer-2 started working after the last poll
  setWho(live({ 'webhtv-dev-codex-reviewer-2': { agent_status: 'working' } }))
  await ui.press({ key: 'stop' })
  expect(calls).toContain(`${STOP} webhtv-dev-codex-reviewer-2 --kind note --interrupt`)
  expect(calls).not.toContain('mute webhtv-dev-codex-reviewer-2')
})

test('after /clear wipes the session state, the wall comes back by the next poll instead of 載入中 for good', async ($, on) => {
  const { clock, wipeState } = world(on, { ownState: true })
  await $.command.run(OPEN)
  const ui = await mount($)
  expect(await ui.find({ type: 'Text', text: /任務牆 · webhtv-dev/ })).toBeDefined()
  wipeState()
  await clock.advance(5_000)
  await ui.redraw(PANE_PROPS)
  expect(await ui.find({ type: 'Text', text: /載入中/ })).toBeUndefined()
  expect(await ui.find({ type: 'Text', text: /任務牆 · webhtv-dev/ })).toBeDefined()
})

test('after /clear mid-stop, the waiting member is still muted once it settles', async ($, on) => {
  const { calls, clock, setWho, wipeState } = world(on, { ownState: true })
  await $.command.run(OPEN)
  const ui = await mount($)
  await ui.press({ key: 'stop' })
  wipeState()
  setWho(live({ 'webhtv-dev-claude-dev': { agent_status: 'idle', pending_nudges: 0 } }))
  await clock.advance(5_000)
  expect(calls).toContain('mute webhtv-dev-claude-dev')
})

test('a resume pressed while a poll is muting waits for it, so nobody stays muted after the resume', async ($, on) => {
  const { calls, clock, setWho } = world(on, { muteDelay: true })
  await $.command.run(OPEN)
  const ui = await mount($)
  await ui.press({ key: 'stop' })
  setWho(live({ 'webhtv-dev-claude-dev': { agent_status: 'idle', pending_nudges: 0 } }))
  await clock.advance(5_000) // the poll is now inside its mute, held for 1 s
  const pressing = ui.press({ key: 'resume' })
  await clock.advance(2_000)
  await pressing
  // the mute must land before the unmute, or the member stays muted after the resume
  const landed = calls.indexOf('mute took effect')
  expect(landed).toBeGreaterThan(-1)
  expect(calls.indexOf('unmute --all')).toBeGreaterThan(landed)
  await clock.advance(10_000)
  expect(calls.filter(c => c === 'mute webhtv-dev-claude-dev')).toHaveLength(1)
})

test('BR-11: the manager wall stacks each member: name line, then now, bar and next', async ($, on) => {
  world(on)
  await $.command.run(OPEN)
  const ui = await mount($)
  // name and its note sit on one line, no longer in a narrow left column
  expect(await ui.find({ type: 'Text', text: /^● claude-dev$/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /^ctx 32%$/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /^▶ W-48 BeiLeHu 唯讀資料閘門 \+1$/ })).toBeDefined()
})

test('ctx is green under 50%, yellow from 50%, red from 80% (on the rounded number)', async ($, on) => {
  const pct: Record<string, number> = { 'webhtv-dev-claude-dev': 49.4, 'webhtv-dev-claude-manager': 79.5, 'webhtv-dev-codex-reviewer-2': 50 }
  const whoData = { ...who, members: who.members.map(m => m.name in pct ? { ...m, context: { percent: pct[m.name]! } } : m) }
  world(on, { whoData })
  await $.command.run(OPEN)
  const ui = await mount($)
  expect((await ui.find({ type: 'Text', text: 'ctx 49%' }))?.props.color).toBe('success')
  expect((await ui.find({ type: 'Text', text: 'ctx 50%' }))?.props.color).toBe('warning')
  expect((await ui.find({ type: 'Text', text: 'ctx 80%' }))?.props.color).toBe('error')
})

test('BR-11: no title is ever cut: now, next and open items wrap in full', async ($, on) => {
  const { setWork } = world(on, { me: asMe(ME_DEV) })
  const long = (id: string) => `X-1：${id} ` + '很長的說明'.repeat(40) + '結尾'
  const base = { owner: 'webhtv-dev-claude-dev', ready: true, waiting_on: [], updated_at: '2026-10-12T05:00:00Z' }
  setWork({ team: 'webhtv-dev', work: [
    { ...base, id: 'W-1', title: long('W-1'), status: 'in_progress', attempt: { claimed_at: '2026-10-12T05:00:00Z' } },
    { ...base, id: 'W-2', title: long('W-2'), status: 'in_progress', attempt: { claimed_at: '2026-10-12T04:00:00Z' } },
    { ...base, id: 'W-3', title: long('W-3'), status: 'assigned', attempt: null },
    { ...base, id: 'W-4', title: long('W-4'), status: 'open', owner: null, attempt: null },
  ] })
  await $.command.run(OPEN)
  const ui = await mount($)
  for (const [id, text] of [['W-1', /^▶ W-1 W-1 (很長的說明){40}結尾$/], ['W-2', /^· W-2 W-2 (很長的說明){40}結尾   執行中$/], ['W-3', /^W-3 W-3 (很長的說明){40}結尾$/], ['W-4', /^W-4 W-4 (很長的說明){40}結尾   可開始$/]] as const) {
    const found = await ui.find({ type: 'Text', text })
    expect([id, found?.props.wrap]).toEqual([id, 'wrap'])
  }
})

test('…還有 N 項 expands to every next item and collapses back', async ($, on) => {
  world(on)
  await $.command.run(OPEN)
  const ui = await mount($)
  expect(await ui.find({ type: 'Text', text: /W-55/ })).toBeUndefined()
  await ui.press({ key: 'more-webhtv-dev-claude-dev' })
  expect(await ui.find({ type: 'Text', text: /W-55/ })).toBeDefined()
  expect((await ui.find({ key: 'more-webhtv-dev-claude-dev' }))?.props.label).toBe('▴ 收合')
  await ui.press({ key: 'more-webhtv-dev-claude-dev' })
  expect(await ui.find({ type: 'Text', text: /W-55/ })).toBeUndefined()
})

test('…還有 N 項 expands in the member view too', async ($, on) => {
  world(on, { me: asMe(ME_DEV) })
  await $.command.run(OPEN)
  const ui = await mount($)
  await ui.press({ key: 'more-webhtv-dev-claude-dev' })
  expect(await ui.find({ type: 'Text', text: /W-55/ })).toBeDefined()
})

test('Edge Case 1: a member who left but still owns work shows that work, so the manager can reassign it', async ($, on) => {
  const { setWho } = world(on)
  setWho(live({ 'webhtv-dev-claude-dev': { status: 'left', agent_status: null } }))
  await $.command.run(OPEN)
  const ui = await mount($)
  expect(await ui.find({ type: 'Text', text: /^✕ claude-dev$/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /^▶ W-48 BeiLeHu/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /^W-39 / })).toBeDefined()
})

test('BR-11: the manager keeps +N at the end of a long title', async ($, on) => {
  const { setWork } = world(on)
  const item = (id: string, title: string, claimed: string) => ({ id, title, status: 'in_progress', owner: 'webhtv-dev-claude-dev', ready: false, waiting_on: [], updated_at: claimed, attempt: { claimed_at: claimed } })
  setWork({ team: 'webhtv-dev', work: [item('W-1', 'X-1：' + '很長'.repeat(200), '2026-10-12T05:00:00Z'), item('W-2', 'two', '2026-10-12T04:00:00Z')] })
  await $.command.run(OPEN)
  const ui = await mount($)
  expect(await ui.find({ type: 'Text', text: /^▶ W-1 (很長){200} \+1$/ })).toBeDefined()
})

// BR-13: items as `work list` gives them, with the last attempt's settle stamp
const DEV = 'webhtv-dev-claude-dev', BOSS = 'webhtv-dev-claude-manager'
const item = (id: string, status: string, owner: string, settled: string | null = null) => ({
  id, title: `QIST-${id}：項目 ${id}`, status, owner, ready: false, waiting_on: [], updated_at: '2026-10-12T05:00:00Z',
  attempt: settled ? null : { claimed_at: '2026-10-12T05:00:00Z' }, attempts: [{ owner, settled_at: settled }],
})
const BEFORE = { team: 'webhtv-dev', work: [
  item('W-1', 'in_progress', DEV), item('W-2', 'in_progress', DEV), item('W-3', 'in_progress', BOSS),
  item('W-4', 'in_progress', DEV), item('W-5', 'blocked', DEV), item('W-6', 'in_progress', DEV), item('W-7', 'assigned', DEV),
] }
// W-1 sent to review, W-2 done, W-3 the manager's own failure, W-4 cancelled, W-5 work show fails, W-6 partial, W-7 untouched
const AFTER = { team: 'webhtv-dev', work: [
  item('W-1', 'in_review', DEV, '2026-10-12T06:10:03Z'), item('W-3', 'failed', BOSS, '2026-10-12T06:10:03Z'),
  item('W-6', 'partial', DEV, '2026-10-12T06:10:04Z'), item('W-7', 'assigned', DEV),
] }
const SHOWS = { 'W-2': item('W-2', 'done', DEV, '2026-10-12T06:10:02Z'), 'W-4': item('W-4', 'cancelled', DEV), 'W-5': null }

test('BR-13/AC-017: the manager gets a toast for each item a member settled since the last poll', async ($, on) => {
  const { calls, clock, setWork, toasts } = world(on, { shows: SHOWS })
  setWork(BEFORE)
  await $.command.run(OPEN)
  // the first poll only takes stock
  expect(toasts()).toEqual([])
  setWork(AFTER)
  await clock.advance(5_000)
  expect(calls.filter(c => c.startsWith('work show'))).toEqual(['work show W-2', 'work show W-4', 'work show W-5'])
  expect(toasts()).toEqual([
    '⧗ claude-dev 已送審 W-1：項目 W-1',
    '◐ claude-dev 部分完成 W-6：項目 W-6',
    '✓ claude-dev 完成 W-2：項目 W-2',
  ])
  // told once: the next poll sees nothing new
  await clock.advance(5_000)
  expect(toasts().length).toBe(3)
  const ui = await $.ui.mount({ plugin: 'task-wall', surface: 'terminal', component: 'Pane', requestId: 'task-wall', props: PANE_PROPS })
  expect(await ui.find({ type: 'Text', text: /更新失敗/ })).toBeUndefined()
})

test('BR-13: a member gets no settle toast and never looks items up', async ($, on) => {
  const { calls, clock, setWork, toasts } = world(on, { me: asMe(ME_DEV), shows: SHOWS })
  setWork(BEFORE)
  await $.command.run(OPEN)
  setWork(AFTER)
  await clock.advance(5_000)
  expect(toasts()).toEqual([])
  expect(calls.some(c => c.startsWith('work show'))).toBe(false)
})

test('BR-13: closing the wall drops the stock, so reopening tells nothing settled meanwhile', async ($, on) => {
  const { clock, close, setWork, toasts } = world(on, { shows: SHOWS })
  setWork(BEFORE)
  await $.command.run(OPEN)
  close()
  await clock.advance(5_000)
  setWork(AFTER)
  await $.command.run(OPEN)
  await clock.advance(5_000)
  expect(toasts()).toEqual([])
})

test('BR-14: an idle member shows its whole task text instead of the 24-column cut', async ($, on) => {
  // the manager row is idle with a cut headline in the fixture; the codex reviewer's task file is gone
  const full = '等 W-37 重審→push；W-48 也要 rebase 到 main 之後再重送'
  const { calls, clock } = world(on, { tasks: { 'webhtv-dev-claude-manager': { v: 1, headline: '等 W-37 重審→push；W-48…', text: full } } })
  await $.command.run(OPEN)
  const ui = await mount($)
  expect(await ui.find({ type: 'Text', text: full })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /W-48…$/ })).toBeUndefined()
  // the reviewer's file is missing: its cut headline stays as the CLI gave it
  expect(await ui.find({ type: 'Text', text: '等 W-37 補測試重交；其…' })).toBeDefined()
  // doctor once; the files every poll, so a new task shows within 5 s
  await clock.advance(5_000)
  expect(calls.filter(c => c.startsWith('doctor'))).toHaveLength(1)
  expect(calls.filter(c => c === 'read webhtv-dev-claude-manager')).toHaveLength(2)
})

test('BR-14: past 30 minutes the headline is the last post, whose whole text board gives without moving a cursor', async ($, on) => {
  const { calls, clock, setWho } = world(on, { tasks: {}, posts: {
    // a stale task file does not start the headline; the post does
    'webhtv-dev-claude-manager': { seq: 2076, kind: 'note', text: '等 W-37 重審→push；W-48 也已拍板，請立刻認領 W-119 開工。' },
    // a request's headline carries the → glyph
    'webhtv-dev-codex-reviewer-2': { seq: 2077, kind: 'request', text: '等 W-37 補測試重交；其餘照 #2051 處理' },
  } })
  await $.command.run(OPEN)
  const ui = await mount($)
  expect(await ui.find({ type: 'Text', text: '等 W-37 重審→push；W-48 也已拍板，請立刻認領 W-119 開工。' })).toBeDefined()
  // the reviewer's cut headline has no glyph, so the request does not start it: kept
  expect(await ui.find({ type: 'Text', text: '等 W-37 補測試重交；其…' })).toBeDefined()
  expect(calls.filter(c => c.startsWith('board')).every(c => !c.includes('--new'))).toBe(true)
  // unchanged headlines: no further board calls
  await clock.advance(10_000)
  expect(calls.filter(c => c.startsWith('board'))).toHaveLength(2)
  // a new post changes the headline: asked again
  setWho(live({ 'webhtv-dev-claude-manager': { last_headline: 'Manager：W-128 已開，請…' } }))
  await clock.advance(5_000)
  expect(calls.filter(c => c === 'board --from webhtv-dev-claude-manager --last 1')).toHaveLength(2)
})
