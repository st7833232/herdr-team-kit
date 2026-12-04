import { expect, test } from 'claude-code/testing'
import { buildWall, fullHeadline, gate, isBackground, parseReport, plainTitle, postHeadline, settledSince, snap, type Item, type WhoMember } from './wall'
import who from '../tests/fixtures/who'
import work from '../tests/fixtures/work'

test('BR-4: [n/m] counts only at the start of the headline', async () => {
  expect(parseReport('[5/9] fetch 原語')).toEqual({ n: 5, m: 9 })
  expect(parseReport('[ 0 / 3 ]x')).toEqual({ n: 0, m: 3 })
  expect(parseReport('fetch [5/9]')).toBeUndefined()
  expect(parseReport('[0/0] x')).toBeUndefined()
  expect(parseReport('[10/9] x')).toBeUndefined()
  expect(parseReport(null)).toBeUndefined()
})

const run = (exitCode: number, out: unknown, err = '') => ({ exitCode, stdout: out === '' ? '' : JSON.stringify(out), stderr: err })

test('BR-5: who is looking decides what the wall shows', async () => {
  expect(gate(undefined, undefined)).toEqual({ kind: 'outside' })
  expect(gate('0', undefined)).toEqual({ kind: 'outside' })
  expect(gate('1', run(3, '', '{"code": "not_a_member", "message": "x"}'))).toEqual({ kind: 'not-member', code: 'not_a_member' })
  expect(gate('1', run(1, '', 'Traceback …'))).toEqual({ kind: 'not-member', code: 'exit 1' })
  expect(gate('1', run(0, { team: 't', name: 'boss', manager: true }))).toEqual({ kind: 'member', role: 'manager', team: 't', name: 'boss' })
  expect(gate('1', run(0, { team: 't', name: 'dev', manager: false }))).toEqual({ kind: 'member', role: 'member', team: 't', name: 'dev' })
  expect(gate('1', { exitCode: 0, stdout: 'not json', stderr: '' })).toEqual({ kind: 'not-member', code: 'bad output' })
})

const NOW = Date.parse('2026-10-12T06:10:00Z')

test('BR-1/2: real webhtv-dev data, one row per agent member still on the team', async () => {
  const { wall } = buildWall(who, work, {}, NOW)
  expect(wall.team).toBe('webhtv-dev')
  expect(wall.rows.map(r => r.name)).toEqual([
    'webhtv-dev-claude-dev', 'webhtv-dev-claude-manager', 'webhtv-dev-codex-reviewer-2',
  ])
  const dev = wall.rows[0]!
  // two in_progress: the one claimed last is what the headline shows (W-48)
  expect(dev.now).toEqual({ id: 'W-48', title: 'QIST-GATE-BEILEHU：BeiLeHu 唯讀資料閘門', status: 'in_progress', progress: { kind: 'stage', step: 2 } })
  expect(dev.nowMore).toBe(1)
  // BR-9: the member view lists the other live item with its status
  expect(dev.others.map(o => [o.id, o.status])).toEqual([['W-37', 'in_progress']])
  // assigned: ready first, then by number; two shown
  expect(dev.next.map(i => i.id)).toEqual(['W-39', 'W-49'])
  expect(dev.nextMore).toBe(11)
  expect(dev.contextPct).toBe(32.4)
  const manager = wall.rows[1]!
  expect([manager.manager, manager.now, manager.next]).toEqual([true, undefined, []])
  // the reviewer who left owns no work, so it is not on the wall
  expect(wall.rows.map(r => r.name)).not.toContain('webhtv-dev-codex-reviewer')
  expect(wall.rows.every(r => !r.offline)).toBe(true)
  expect(wall.open).toEqual([])
  expect([wall.canStop, wall.muted]).toEqual([true, false])
})

test('a member who left shows only while it still owns unfinished work', async () => {
  const gone = member('gone', { status: 'left' })
  const rowsWith = (items: Item[]) => buildWall(...team([member('a'), gone], items), {}, NOW).wall.rows.map(r => [r.name, r.offline])
  expect(rowsWith([])).toEqual([['a', false]])
  expect(rowsWith([item('W-1', 'done', 'gone'), item('W-2', 'cancelled', 'gone')])).toEqual([['a', false]])
  expect(rowsWith([item('W-3', 'assigned', 'gone')])).toEqual([['a', false], ['gone', true]])
  expect(rowsWith([item('W-4', 'in_review', 'gone')])).toEqual([['a', false], ['gone', true]])
})

const member = (name: string, over: Partial<WhoMember> = {}): WhoMember => ({
  name, role: 'dev', kind: 'claude', status: 'active', agent_status: 'idle', last_headline: null,
  muted_until: null, pending_nudges: 0, manager: false, last_seen_at: null, context: null, ...over,
})
const item = (id: string, status: string, owner: string | null, over: Partial<Item> = {}): Item => ({
  id, title: id, status, owner, ready: true, waiting_on: [], updated_at: '2026-10-12T00:00:00Z', attempt: null, ...over,
})
const team = (members: WhoMember[], items: Item[], daemon = { alive: true }, source = 'who.json') =>
  [{ team: 't', source, daemon, members }, { team: 't', work: items }] as const

test('BR-3: open work without an owner, ready or waiting', async () => {
  const [w, k] = team([member('a')], [item('W-9', 'open', null, { ready: false, waiting_on: ['W-2'] }), item('W-3', 'open', null), item('W-4', 'done', null)])
  expect(buildWall(w, k, {}, NOW).wall.open).toEqual([
    { id: 'W-3', title: 'W-3', ready: true, waitingOn: [] },
    { id: 'W-9', title: 'W-9', ready: false, waitingOn: ['W-2'] },
  ])
})

test('BR-1/4: stage bar, settled items, and a report kept while the item stays', async () => {
  const [w, k] = team(
    [member('rev'), member('bad'), member('dev', { last_headline: '[5/9] fetch 原語' })],
    [item('W-1', 'in_review', 'rev'), item('W-2', 'failed', 'bad'), item('W-3', 'in_progress', 'dev')],
  )
  const first = buildWall(w, k, {}, NOW)
  expect(first.wall.rows.map(r => r.now?.progress)).toEqual([
    { kind: 'stage', step: 3 }, { kind: 'settled' }, { kind: 'report', n: 5, m: 9, at: NOW },
  ])
  // headline replaced (30 min fallback, a post): the report stays with W-3
  w.members[2]!.last_headline = '⇢ 回報 #812'
  const later = buildWall(w, k, first.cache, NOW + 60_000)
  expect(later.wall.rows[2]!.now?.progress).toEqual({ kind: 'report', n: 5, m: 9, at: NOW })
  // a different item now: the old report no longer applies
  k.work[2]!.status = 'done'
  k.work.push(item('W-4', 'in_progress', 'dev'))
  const moved = buildWall(w, k, later.cache, NOW + 120_000)
  expect(moved.wall.rows[2]!.now?.progress).toEqual({ kind: 'stage', step: 2 })
  expect(moved.cache).toEqual({})
})

test('AC-013 and muted: notifier down disables stop; any live muted member means muted', async () => {
  const down = team([member('a')], [], { alive: false })
  expect(buildWall(down[0], down[1], {}, NOW).wall.canStop).toBe(false)
  const stale = team([member('a')], [], { alive: true }, 'fallback')
  expect(buildWall(stale[0], stale[1], {}, NOW).wall.canStop).toBe(false)
  const muted = team([member('a', { muted_until: 'indefinite' }), member('gone', { status: 'left' })], [])
  expect(buildWall(muted[0], muted[1], {}, NOW).wall.muted).toBe(true)
  const onlyGone = team([member('a'), member('gone', { status: 'left', muted_until: 'indefinite' })], [])
  expect(buildWall(onlyGone[0], onlyGone[1], {}, NOW).wall.muted).toBe(false)
})

test('review fixes: ordering, live work first, all stages, timed mutes, odd input', async () => {
  // W-10 after W-9 (numeric, not string order); claimed_at wins over updated_at
  const [w, k] = team([member('a'), member('b'), member('c'), member('d')], [
    item('W-10', 'assigned', 'a'), item('W-9', 'assigned', 'a'),
    item('W-5', 'in_progress', 'b', { updated_at: '2026-10-12T05:00:00Z', attempt: { claimed_at: '2026-10-12T01:00:00Z' } }),
    item('W-6', 'in_progress', 'b', { updated_at: '2026-10-12T01:00:00Z', attempt: { claimed_at: '2026-10-12T02:00:00Z' } }),
    item('W-7', 'partial', 'c', { attempt: { claimed_at: '2026-10-12T09:00:00Z' } }),
    item('W-8', 'blocked', 'c', { attempt: { claimed_at: '2026-10-12T01:00:00Z' } }),
    item('W-11', 'changes_requested', 'd', { updated_at: 'not a date' }),
  ])
  const rows = buildWall(w, k, {}, NOW).wall.rows
  expect(rows[0]!.next.map(i => i.id)).toEqual(['W-9', 'W-10'])
  expect(rows[1]!.now?.id).toBe('W-6')
  // a settled item claimed later does not hide live work
  expect([rows[2]!.now?.id, rows[2]!.now?.progress]).toEqual(['W-8', { kind: 'stage', step: 2 }])
  expect(rows[3]!.now?.progress).toEqual({ kind: 'stage', step: 2 })
  const settled = team([member('a')], [item('W-1', 'partial', 'a')])
  expect(buildWall(settled[0], settled[1], {}, NOW).wall.rows[0]!.now?.progress).toEqual({ kind: 'settled' })
  // a timed mute is someone's own choice, not a stop
  const timed = team([member('a', { muted_until: '2026-10-12T07:00:00Z' })], [])
  expect(buildWall(timed[0], timed[1], {}, NOW).wall.muted).toBe(false)
  // no daemon block at all
  const bare = { team: 't', source: 'who.json', members: [] } as unknown as Parameters<typeof buildWall>[0]
  expect(buildWall(bare, { team: 't', work: [] }, {}, NOW).wall.canStop).toBe(false)
  expect(gate('1', undefined)).toEqual({ kind: 'not-member', code: 'no answer' })
})

test('BR-4: a report keeps the time it was first seen while it does not change', async () => {
  const [w, k] = team([member('dev', { last_headline: '[5/9] x' })], [item('W-3', 'in_progress', 'dev')])
  const first = buildWall(w, k, {}, NOW)
  const same = buildWall(w, k, first.cache, NOW + 600_000)
  expect(same.wall.rows[0]!.now?.progress).toEqual({ kind: 'report', n: 5, m: 9, at: NOW })
  w.members[0]!.last_headline = '[6/9] x'
  const moved = buildWall(w, k, same.cache, NOW + 900_000)
  expect(moved.wall.rows[0]!.now?.progress).toEqual({ kind: 'report', n: 6, m: 9, at: NOW + 900_000 })
})

test('BR-12: [背景] counts at the start or right after [n/m]', async () => {
  expect(isBackground('[背景] 跑 e2e')).toBe(true)
  expect(isBackground('[5/9][背景] 跑 e2e')).toBe(true)
  expect(isBackground('[ 5 / 9 ] [背景]x')).toBe(true)
  expect(isBackground('跑 e2e [背景]')).toBe(false)
  expect(isBackground('[背景][5/9] x')).toBe(true)
  expect(parseReport('[背景][5/9] x')).toBeUndefined()
  expect(isBackground(null)).toBe(false)
})

test('BR-12: [背景] is kept per item like a report, and a new report sets or clears it', async () => {
  const [w, k] = team([member('dev', { last_headline: '[背景] 跑 e2e' })], [item('W-3', 'in_progress', 'dev')])
  const first = buildWall(w, k, {}, NOW)
  // no [n/m] yet: the stage bar stays
  expect(first.wall.rows[0]!.now).toMatchObject({ background: true, progress: { kind: 'stage', step: 2 } })
  w.members[0]!.last_headline = 'W-3: 標題'
  const kept = buildWall(w, k, first.cache, NOW + 60_000)
  expect(kept.wall.rows[0]!.now?.background).toBe(true)
  w.members[0]!.last_headline = '[2/4] 前景'
  const cleared = buildWall(w, k, kept.cache, NOW + 120_000)
  expect(cleared.wall.rows[0]!.now?.background).toBeUndefined()
  expect(cleared.wall.rows[0]!.now?.progress).toEqual({ kind: 'report', n: 2, m: 4, at: NOW + 120_000 })
  // only bg toggles: the report keeps its time
  w.members[0]!.last_headline = '[2/4][背景] 又背景'
  const again = buildWall(w, k, cleared.cache, NOW + 180_000)
  expect(again.wall.rows[0]!.now).toMatchObject({ background: true, progress: { kind: 'report', n: 2, m: 4, at: NOW + 120_000 } })
  // another item: the mark does not follow
  w.members[0]!.last_headline = 'W-4: 標題'
  expect(buildWall(w, { ...k, work: [item('W-4', 'in_progress', 'dev')] }, again.cache, NOW).wall.rows[0]!.now?.background).toBeUndefined()
})

test('BR-11: plainTitle drops a leading code and its colon, nothing else', async () => {
  expect(plainTitle('QIST-GATE-BEILEHU：BeiLeHu 唯讀資料閘門')).toBe('BeiLeHu 唯讀資料閘門')
  expect(plainTitle('W2-INTEGRATE：把 TuXiaoBei commit 18e758d5 併回本機 ios-poc')).toBe('把 TuXiaoBei commit 18e758d5 併回本機 ios-poc')
  expect(plainTitle('GULU-STAGE1: js.host 1.4 九個原語實作')).toBe('js.host 1.4 九個原語實作')
  // not a code: lowercase, CJK, or nothing after the colon
  expect(plainTitle('Fix: login')).toBe('Fix: login')
  expect(plainTitle('修正：登入')).toBe('修正：登入')
  expect(plainTitle('ABC：')).toBe('ABC：')
  expect(plainTitle('進行中')).toBe('進行中')
  // a code has a separator and a letter: a bare word or a time is not one
  expect(plainTitle('API：重構 auth')).toBe('API：重構 auth')
  expect(plainTitle('10:30 開會前完成')).toBe('10:30 開會前完成')
  expect(plainTitle('TEST-A：測試用進行中項目')).toBe('測試用進行中項目')
})

test('BR-13: settledSince finds new settle stamps and the items that left work list', async () => {
  const at = (id: string, status: string, settled: string | null, owner = 'dev') =>
    ({ id, title: id, status, owner, ready: false, waiting_on: [], updated_at: '', attempt: null, attempts: [{ owner, settled_at: settled }] })
  const prev = snap({ team: 't', work: [
    at('W-1', 'in_progress', null), at('W-2', 'changes_requested', 'old'), at('W-3', 'in_progress', null),
    at('W-4', 'in_review', 'x'), at('W-5', 'failed', 'y'), at('W-6', 'assigned', null), at('W-7', 'partial', 'z'),
  ] })
  const now = snap({ team: 't', work: [
    at('W-1', 'failed', 'a'), at('W-2', 'in_review', 'new'), at('W-6', 'assigned', null), at('W-7', 'partial', 'z'),
  ] })
  expect(settledSince(prev, now)).toEqual({
    settled: [{ id: 'W-1', title: 'W-1', owner: 'dev', status: 'failed' }, { id: 'W-2', title: 'W-2', owner: 'dev', status: 'in_review' }],
    // in_review and failed leave by a review or a close, not by the owner's settle
    gone: ['W-3'],
  })
  // a reopen starts a new attempt with no stamp: nothing to tell
  expect(settledSince(now, snap({ team: 't', work: [at('W-1', 'in_progress', null)] })).settled).toEqual([])
  // the fixture has no attempts: the owner and no stamp
  expect(snap(work)['W-37']).toEqual({ status: 'in_progress', owner: 'webhtv-dev-claude-dev', title: 'GULU-STAGE1：js.host 1.4 九個原語實作（無 adapter）', settled: null })
})

test('BR-14: fullHeadline takes the first whole text the cut headline starts', async () => {
  const text = '等使用者：團隊規則 knowledge 要先\n  寫進 charter   再通知'
  const whole = '等使用者：團隊規則 knowledge 要先 寫進 charter 再通知'
  expect(fullHeadline('等使用者：團隊規則 know…', [text])).toBe(whole)
  expect(fullHeadline('等使用者：團隊規則 know...', [text])).toBe(whole)
  // the task is stale, the post matches
  expect(fullHeadline('Manager：W-119 現在 rea…', [text, 'Manager：W-119 現在 ready，請認領'])).toBe('Manager：W-119 現在 ready，請認領')
  // nothing matches, not cut, nothing to read, or only an ellipsis
  expect(fullHeadline('✓ W-12 done: 修好登入…', [text])).toBe('✓ W-12 done: 修好登入…')
  expect(fullHeadline('等使用者', [text])).toBe('等使用者')
  expect(fullHeadline('等使用者：團隊規則 know…', [undefined, 3])).toBe('等使用者：團隊規則 know…')
  expect(fullHeadline('…', [text])).toBe('…')
})

test('BR-14: postHeadline puts the kind glyph the daemon uses before the text', async () => {
  expect(postHeadline({ kind: 'done', text: 'W-12 done: 修好登入' })).toBe('✓ W-12 done: 修好登入')
  expect(postHeadline({ kind: 'request', text: 'W-1 for you' })).toBe('→ W-1 for you')
  expect(postHeadline({ kind: 'note', text: 'Manager：好' })).toBe('Manager：好')
  expect(postHeadline(undefined)).toBeUndefined()
  expect(postHeadline({ kind: 'note' })).toBeUndefined()
})
