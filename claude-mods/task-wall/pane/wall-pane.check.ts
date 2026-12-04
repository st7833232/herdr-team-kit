// S-14: node --test pane/wall-pane.check.ts (not *.test.ts: claude plugin test loads those as mod tests) (Node ≥ 23 runs the .ts as is)
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildWall } from '../hooks/wall.ts'
import who from '../tests/fixtures/who.ts'
import work from '../tests/fixtures/work.ts'
import { clip, ctxCode, hit, pick, press, render, rowsOf, width, type Action, type Ui } from './wall-pane.ts'

const members = [
  { name: 'human', kind: 'human', pane_id: null },
  { name: 't-manager', kind: 'claude', pane_id: 'w1:p4', manager: true },
  { name: 't-dev', kind: 'claude', pane_id: 'w1:p2' },
  { name: 't-codex', kind: 'codex', pane_id: 'w1:p3' },
  { name: 't-elsewhere', kind: 'claude', pane_id: 'w1:p7' },
]
const panes = (focused: string) => ['w1:p2', 'w1:p3', 'w1:p4', 'w1:p9', 'w1:p7'].map(id => ({ pane_id: id, tab_id: id === 'w1:p7' ? 'w1:t5' : 'w1:t2', focused: id === focused }))
const ui = (more: Partial<Ui> = {}): Ui => ({ halting: {}, asking: new Set(), ...more })
const plain = (s: string) => s.replace(/\x1b\[[0-9;]*m/g, '')
const { wall } = buildWall(who, work, {}, Date.parse('2026-10-12T06:10:00Z'))
const text = (name: string, u = ui()) => render(wall, name, 0, u).map(l => plain(l.text)).join('\n')

test('BR-16: the wall shows the member in the focused pane of its tab, codex too', () => {
  assert.equal(pick(panes('w1:p2'), members, 'w1:p9', undefined), 't-dev')
  assert.equal(pick(panes('w1:p3'), members, 'w1:p9', 't-dev'), 't-codex')
})

test('BR-16: clicking the wall itself or a pane that is no member keeps the last one; the manager to start', () => {
  assert.equal(pick(panes('w1:p9'), members, 'w1:p9', 't-dev'), 't-dev')
  assert.equal(pick(panes('w1:p9'), members, 'w1:p9', undefined), 't-manager')
  // a focused member pane in another tab is not this tab's choice
  assert.equal(pick(panes('w1:p7'), members, 'w1:p9', 't-codex'), 't-codex')
})

test('BR-16: the manager sees every member and open work, a member only its own work', () => {
  const boss = text('webhtv-dev-claude-manager')
  for (const name of ['claude-dev', 'claude-manager', 'codex-reviewer-2']) assert.match(boss, new RegExp(`[◆●✕] ${name}`))
  assert.match(boss, /─ 待排 \d+/)
  const dev = text('webhtv-dev-claude-dev')
  assert.match(dev, /看：claude-dev/)
  assert.match(dev, /─ claude-dev 的工作/)
  assert.doesNotMatch(dev, /[◆●] claude-manager/)
  assert.match(dev, /─ 待排 \d+/)
  assert.match(text('nobody'), /名單裡找不到 nobody/)
})

test('S-15: one stop button, a handoff on every live member (the manager too), digits in team order in both views', () => {
  const lines = render(wall, 'webhtv-dev-claude-manager', 0, ui())
  const actions = lines.flatMap(l => l.action ? [l.action] : [])
  assert.deepEqual(actions.filter(a => a.kind !== 'handoff'), [{ kind: 'stop', key: 's' }])
  const live = wall.rows.filter(r => !r.offline)
  assert.deepEqual(actions.filter(a => a.kind === 'handoff').map(a => a.key), live.slice(0, 9).map((_, n) => String(n + 1)))
  assert.ok(actions.some(a => a.kind === 'handoff' && a.name === 'webhtv-dev-claude-manager'))
  // the member view keeps that member's digit
  const n = live.findIndex(r => r.name === 'webhtv-dev-claude-dev') + 1
  const dev = render(wall, 'webhtv-dev-claude-dev', 0, ui()).flatMap(l => l.action?.kind === 'handoff' ? [l.action] : [])
  assert.deepEqual(dev.map(a => a.key), [String(n)])
})

test('S-15: halting turns the button to resume and the row note to the stop progress; acting disables it; asking greys the handoff', () => {
  const halting = { 'webhtv-dev-claude-dev': 'interrupt' as const }
  const lines = render(wall, 'webhtv-dev-claude-manager', 0, ui({ halting }))
  assert.ok(lines.some(l => l.action?.kind === 'resume' && l.action.key === 'r'))
  assert.match(lines.map(l => plain(l.text)).join('\n'), /claude-dev  已通知（插話），等停下/)
  assert.ok(!render(wall, 'webhtv-dev-claude-manager', 0, ui({ acting: 'stop' })).some(l => l.action && l.action.kind !== 'handoff'))
  // S-16: while resume restarts members onto a new CLI the wall says so and offers no stop/resume
  assert.ok(!render(wall, 'webhtv-dev-claude-manager', 0, ui({ acting: 'upgrade' })).some(l => l.action && l.action.kind !== 'handoff'))
  assert.match(text('webhtv-dev-claude-manager', ui({ acting: 'upgrade' })), /⏳ 換版中…/)
  const asking = render(wall, 'webhtv-dev-claude-manager', 0, ui({ asking: new Set(['webhtv-dev-claude-dev']) }))
  assert.ok(!asking.some(l => l.action?.kind === 'handoff' && l.action.name === 'webhtv-dev-claude-dev'))
  assert.match(asking.map(l => plain(l.text)).join('\n'), /正在請它交接/)
})

test('S-15: resume arms, y or the same button runs, anything else disarms; stop and 交接 run at once', () => {
  const resume: Action = { kind: 'resume', key: 'r' }
  const stop: Action = { kind: 'stop', key: 's' }
  const hand: Action = { kind: 'handoff', key: '2', name: 'x', agent: 'codex' }
  assert.deepEqual(press(undefined, { key: 'y' }), {})
  assert.deepEqual(press(undefined, { key: 'r', action: resume }), { pending: resume })
  assert.deepEqual(press(resume, { key: 'y' }), { run: resume })
  assert.deepEqual(press(resume, { action: resume }), { run: resume })
  assert.deepEqual(press(resume, { key: 'n' }), {})
  assert.match(text('webhtv-dev-claude-manager', ui({ pending: resume })), /確認：.*按 y 執行/)
  assert.deepEqual(press(undefined, { key: 's', action: stop }), { run: stop })
  assert.deepEqual(press(undefined, { key: '2', action: hand }), { run: hand })
  assert.deepEqual(press(resume, { key: '2', action: hand }), { run: hand })
})

test('S-15: a click finds its line after wide characters wrap; ctx colours at 50 and 80', () => {
  assert.equal(width('ab中文\x1b[32mc\x1b[0m'), 7)
  // 10 columns: the 12-column line takes two rows, so row 3 is the third line
  assert.deepEqual(rowsOf([{ text: 'x' }, { text: '一二三四五六' }, { text: 'y' }], 10), [0, 1, 1, 2])
  assert.equal(ctxCode(49.4), 32)
  assert.equal(ctxCode(49.6), 33)
  assert.equal(ctxCode(80), 31)
})

test('2026-11-12: an idle headline from a post is （閒置） and one grey line cut to the width; the member own task stays whole', () => {
  const idle = wall.rows.find(r => !r.now && r.headline)!
  const long = '報到：在線，已跑 orient 與 ack。角色：唯讀審查與驗收，問題回報給 Manager。目前狀態：待命，尚無審查任務。'
  const w = { ...wall, rows: wall.rows.map(r => r === idle ? { ...r, headline: long } : r) }
  const shown = (fromPost: Set<string>) => render(w, 'webhtv-dev-claude-manager', 0, ui({ fromPost, columns: 30 })).map(l => l.text)
  const post = shown(new Set([idle.name]))
  const at = post.findIndex(l => l.includes('最後回報：'))
  assert.equal(post[at - 1], '  （閒置）')
  assert.ok(post[at]!.startsWith('\x1b[90m'))
  assert.ok(width(post[at]!) <= 30 && plain(post[at]!).endsWith('…'))
  assert.ok(shown(new Set()).includes(`  ${long}`))
  assert.equal(clip('一二三', 10), '一二三')
})

test('2026-11-12: a button looks like one, reversed only under the mouse; a click or hover counts only on the button', () => {
  const lines = render(wall, 'webhtv-dev-claude-manager', 0, ui())
  assert.equal(plain(lines.find(l => l.action?.kind === 'stop')!.text), '[ s ⏸ 一鍵停工 ]')
  assert.ok(!lines.some(l => l.text.includes('\x1b[7m')))
  const hovered = render(wall, 'webhtv-dev-claude-manager', 0, ui({ hover: 'stop:s' }))
  assert.ok(hovered.find(l => l.action?.kind === 'stop')!.text.startsWith('\x1b[7m'))
  assert.equal(hovered.filter(l => l.text.includes('\x1b[7m')).length, 1)
  // the stop button is screen row 2 from column 1; one column past its end is no button
  assert.deepEqual(hit(lines, 200, 1, 2), { kind: 'stop', key: 's' })
  assert.equal(hit(lines, 200, width('[ s ⏸ 一鍵停工 ]') + 1, 2), undefined)
  // a handoff button counts from its own first column, not from the member's name
  const i = lines.findIndex(l => l.action?.kind === 'handoff')
  const row = rowsOf(lines, 200).indexOf(i) + 1
  assert.equal(hit(lines, 200, 1, row), undefined)
  assert.equal(hit(lines, 200, lines[i]!.at!, row), undefined)
  assert.deepEqual(hit(lines, 200, lines[i]!.at! + 1, row), lines[i]!.action)
  // a button pushed onto the second row of a wrapped line
  const a: Action = { kind: 'handoff', key: '1', name: 'x', agent: 'claude' }
  assert.deepEqual(hit([{ text: `${'x'.repeat(15)}[ 1 交接 ]`, action: a, at: 15 }], 10, 6, 2), a)
})
