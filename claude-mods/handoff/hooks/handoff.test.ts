import type { On } from 'claude-code'
import { type Engine, expect, mock, test } from 'claude-code/testing'

const PROPS = {
  hasSurvey: false,
  isWorking: false,
  maxRows: 10,
  bodyColumns: 100,
  scroll: { offset: 0, bodyRows: 10 },
  view: {},
}

const SUMMARY = '# 交接摘要\n## 目前目標\n做 handoff mod'

// stands for the engine beneath the plugin, recording what the plugin asked of it
// cli: what other herdr-synapse commands print, by subcommand; me answers the rest
// installed: what `claude --version` prints; exits: whether /exit runs
const engine = (on: On, files: Record<string, string> = {}, me?: { exitCode: number; stdout: string }, cli: Record<string, unknown> = {}, installed = '2.1.0 (Claude Code)', exits = true) => {
  const calls: string[] = []
  const store: Record<string, unknown> = {}
  let session = 1
  mock.env(on, me ? { HERDR_ENV: '1' } : {})
  on('session.version', () => ({ value: { version: '2.1.0' } }) as never)
  on('store.get', ($, e) => ({ value: store[e.key] }))
  on('store.set', ($, e) => ((store[e.key] = e.value), { value: undefined }))
  on('store.delete', ($, e) => (delete store[e.key], { value: undefined }))
  on('process.run', ($, e) => {
    calls.push(`run ${e.argv.join(' ')}`)
    if (e.argv[0] === 'claude') {
      const stdout = e.argv[1] === '--version' ? installed : ''
      return { value: { exitCode: 0, stdout, stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
    }
    const out = e.argv[1]! in cli ? { exitCode: 0, stdout: JSON.stringify(cli[e.argv[1]!]) } : me ?? { exitCode: 1, stdout: '' }
    return { value: { ...out, stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
  })
  on('ui.render', { component: 'AbovePrompt' }, () => ({ type: 'Box', children: [] }))
  on('session.measure', ($, e) => ({ changed: e.changed }))
  on('turn.complete', ($, e) => ({ text: e.answer }))
  on('session.cwd', () => ({ value: '/proj' }))
  on('session.start', ($, e) => ({ cwd: e.cwd }))
  on('session.id', () => ({ value: `s${session}` }))
  on('fs.exists', ($, e) => ({ value: e.path in files }))
  on('fs.read', ($, e) => ({ value: files[e.path] ?? '' }))
  on('fs.write', ($, e) => ((files[e.path] = e.text), calls.push(`write ${e.path} ${e.text}`), { value: undefined }))
  on('command.run', ($, e) => {
    if (e.command === 'exit' && !exits) throw new Error('refused')
    if (e.command === 'clear') session++
    calls.push(`command ${e.command}`)
    return {}
  })
  on('prompt.submit', ($, e) => (calls.push(`submit ${e.origin?.kind === 'plugin' && e.origin.asUser ? 'asUser ' : ''}${e.text}`), { text: e.text }))
  return { calls, files, store, clock: mock.clock(on) }
}

const measure = ($: Engine, percent: number) =>
  $.session.measure({ context: { window: 200_000, percent }, rateLimits: [], changed: ['context'] })

const turn = (answer: string, reason: 'answer' | 'aborted' = 'answer') =>
  ({ answer, durationMs: 1, isAborted: reason === 'aborted', turnId: 't', reason }) as const

for (const surface of ['terminal', 'desktop'] as const) {
  test(`${surface}: button from 70%, then summary saved, /clear, summary sent`, async ($, on) => {
    const { calls, clock } = engine(on)
    const ui = await $.ui.mount({ plugin: 'handoff', surface, component: 'AbovePrompt', props: PROPS })

    await measure($, 69)
    expect(await ui.find({ type: 'Button' })).toBeUndefined()

    await measure($, 72)
    expect((await ui.find({ type: 'Text', text: /建議交接/ }))?.text).toBe('建議交接 ')

    await ui.press({ key: 'handoff' })
    expect(calls).toHaveLength(1)
    expect(calls[0]).toContain('submit 請寫一份交接摘要')
    expect(await ui.find({ type: 'Button' })).toBeUndefined()
    expect(await ui.find({ type: 'Text', text: '交接中：正在寫摘要…' })).toBeDefined()

    await $.turn.complete(turn(SUMMARY))
    await clock.settle()
    expect(calls.slice(1)).toEqual([
      `write /proj/docs/current-task-state.md <!-- handoff:s1 -->\n${SUMMARY}\n<!-- /handoff:s1 -->\n`,
      'run claude update',
      'run claude --version',
      'command clear',
      `submit asUser 接手上一段對話。交接摘要如下（已存於 /proj/docs/current-task-state.md）：\n\n${SUMMARY}`,
    ])
  })
}

test('an interrupted summary turn saves nothing and keeps the conversation', async ($, on) => {
  const { calls, clock } = engine(on)
  const ui = await $.ui.mount({ plugin: 'handoff', surface: 'terminal', component: 'AbovePrompt', props: PROPS })
  await measure($, 80)
  await ui.press({ key: 'handoff' })

  await $.turn.complete(turn('', 'aborted'))
  await clock.settle()

  expect(calls).toHaveLength(1)
  expect(await ui.find({ type: 'Button' })).toBeDefined()
})

test('no button while a turn runs', async ($, on) => {
  engine(on)
  const ui = await $.ui.mount({ plugin: 'handoff', surface: 'terminal', component: 'AbovePrompt', props: { ...PROPS, isWorking: true } })
  await measure($, 90)
  expect(await ui.find({ type: 'Button' })).toBeUndefined()
})

const FILE = '/proj/docs/current-task-state.md'
const handoff = async ($: Engine, ui: { press: (a: { key: string }) => Promise<unknown> }, clock: { settle: () => Promise<unknown> }, summary: string) => {
  await ui.press({ key: 'handoff' })
  await $.turn.complete(turn(summary))
  await clock.settle()
}

test("only this session's block changes; other sessions' blocks stay, and /clear keeps the block", async ($, on) => {
  const other = '# 共用\n\n<!-- handoff:other -->\n別人的交接\n<!-- /handoff:other -->\n'
  const { files, clock } = engine(on, { [FILE]: other })
  const ui = await $.ui.mount({ plugin: 'handoff', surface: 'terminal', component: 'AbovePrompt', props: PROPS })
  await measure($, 80)

  await handoff($, ui, clock, '# 交接摘要\n第一次')
  expect(files[FILE]).toBe(`${other}\n<!-- handoff:s1 -->\n# 交接摘要\n第一次\n<!-- /handoff:s1 -->\n`)

  // after /clear the session id is s2, yet the same block is rewritten in place
  await handoff($, ui, clock, '# 交接摘要\n第二次')
  expect(files[FILE]).toBe(`${other}\n<!-- handoff:s1 -->\n# 交接摘要\n第二次\n<!-- /handoff:s1 -->\n`)
})

const ME = JSON.stringify({ name: 'team-dev', team_dir: '/proj/.herdr-synapse/team' })
const OWN = '/proj/.herdr-synapse/team/artifacts/team-dev-handoff.md'

test('a herdr member adds to its own file in the team folder, keeps the earlier handoffs, and leaves the shared file alone', async ($, on) => {
  const shared = '# 共用\n'
  const { files, clock } = engine(on, { [FILE]: shared, [OWN]: '舊的交接\n' }, { exitCode: 0, stdout: ME })
  const ui = await $.ui.mount({ plugin: 'handoff', surface: 'terminal', component: 'AbovePrompt', props: PROPS })
  await measure($, 80)

  await handoff($, ui, clock, SUMMARY)
  expect(files[OWN]).toBe(`舊的交接\n\n---\n\n${SUMMARY}\n`)
  expect(files[FILE]).toBe(shared)
})

test('when herdr-synapse me fails, the handoff falls back to the shared file', async ($, on) => {
  const { files, clock } = engine(on, {}, { exitCode: 3, stdout: '' })
  const ui = await $.ui.mount({ plugin: 'handoff', surface: 'terminal', component: 'AbovePrompt', props: PROPS })
  await measure($, 80)

  await handoff($, ui, clock, SUMMARY)
  expect(files[FILE]).toBe(`<!-- handoff:s1 -->\n${SUMMARY}\n<!-- /handoff:s1 -->\n`)
  expect(OWN in files).toBe(false)
})

const WHO = { members: [{ name: 'team-lead', manager: true }, { name: 'team-dev', manager: false }, { name: 'team-qa', manager: false }] }
const asked = (from: string, seq: number) => ({ posts: [{ seq, from, kind: 'request', text: '交接請求：請寫交接摘要、清空對話後接手。' }] })
const NUDGE = '[herdr-team nudge] 1 new board post for team-dev (seq 7). Run: herdr-synapse board --new [n3]'
// the notifier types its nudge into the terminal, so it arrives as the composer's
const typed = (text: string) => ({ text, wait: false, origin: { kind: 'composer' } }) as const
const lastSubmit = (calls: string[]) => calls.filter(c => c.startsWith('submit ')).at(-1)

test("the manager's 交接請求 from task-wall turns its nudge into the summary prompt, then hands off once", async ($, on) => {
  const { calls, files, clock } = engine(on, {}, { exitCode: 0, stdout: ME }, { board: asked('team-lead', 7), who: WHO })
  const ui = await $.ui.mount({ plugin: 'handoff', surface: 'terminal', component: 'AbovePrompt', props: PROPS })
  await $.prompt.submit(typed(NUDGE))
  expect(lastSubmit(calls)).toContain('submit 請寫一份交接摘要')
  // found without moving the cursor, then only this request is marked read, so the herdr Stop hook does not hold the summary turn
  expect(calls).toContain('run herdr-synapse board --peek --kind request --json')
  expect(calls).toContain('run herdr-synapse board --new --thread 7 --json')
  expect(await ui.find({ type: 'Text', text: '交接中：正在寫摘要…' })).toBeDefined()
  await $.turn.complete(turn(SUMMARY))
  await clock.settle()
  expect(files[OWN]).toBe(`${SUMMARY}\n`)
  expect(calls).toContain('command clear')
  expect(lastSubmit(calls)).toContain('submit asUser 接手上一段對話')
  // the same request, still unread at the next nudge, starts no second handoff
  await $.prompt.submit(typed(NUDGE))
  expect(lastSubmit(calls)).toBe(`submit ${NUDGE}`)
})

test("a peer's 交接請求 is left to the agent; the nudge goes through as typed", async ($, on) => {
  const { calls, files } = engine(on, {}, { exitCode: 0, stdout: ME }, { board: asked('team-qa', 8), who: WHO })
  const ui = await $.ui.mount({ plugin: 'handoff', surface: 'terminal', component: 'AbovePrompt', props: PROPS })
  await $.prompt.submit(typed(NUDGE))
  expect(lastSubmit(calls)).toBe(`submit ${NUDGE}`)
  expect(await ui.find({ type: 'Text', text: /交接中/ })).toBeUndefined()
  expect(OWN in files).toBe(false)
  // left unread for the agent to read itself
  expect(calls.some(c => c.startsWith('run ') && c.includes('--new'))).toBe(false)
})

test('a last answer that is not the summary saves nothing and keeps the conversation', async ($, on) => {
  const { calls, files, clock } = engine(on, { [OWN]: '舊的交接\n' }, { exitCode: 0, stdout: ME }, { board: asked('team-lead', 7), who: WHO })
  const ui = await $.ui.mount({ plugin: 'handoff', surface: 'terminal', component: 'AbovePrompt', props: PROPS })
  await $.prompt.submit(typed(NUDGE))
  // what an agent says once something held the turn open after its summary
  await $.turn.complete(turn('Manager 又發了一次交接請求，交接已經做完了。'))
  await clock.settle()
  expect(files[OWN]).toBe('舊的交接\n')
  expect(calls).not.toContain('command clear')
  expect(await ui.find({ type: 'Text', text: /交接中/ })).toBeUndefined()
})

test('a prompt that is not a nudge never reads the board', async ($, on) => {
  const { calls } = engine(on, {}, { exitCode: 0, stdout: ME }, { board: asked('team-lead', 9), who: WHO })
  await $.prompt.submit(typed('繼續'))
  expect(calls).toEqual(['submit 繼續'])
})

const NEWER = '2.2.0 (Claude Code)'
const RESUMED = `submit asUser 接手上一段對話。交接摘要如下（已存於 ${FILE}）：\n\n${SUMMARY}`

test('a newer claude after the update: the handoff is kept for the next session and claude exits, no /clear', async ($, on) => {
  const { calls, store, clock } = engine(on, {}, undefined, {}, NEWER)
  const ui = await $.ui.mount({ plugin: 'handoff', surface: 'terminal', component: 'AbovePrompt', props: PROPS })
  await measure($, 80)
  await handoff($, ui, clock, SUMMARY)
  expect(calls.slice(-1)).toEqual(['command exit'])
  expect(store.resume).toEqual({ cwd: '/proj', path: FILE, summary: SUMMARY, block: 's1' })
})

test('the next session in that cwd sends the summary once and rewrites the same block', async ($, on) => {
  const { calls, store, files, clock } = engine(on)
  store.resume = { cwd: '/proj', path: FILE, summary: SUMMARY, block: 'old' }
  await $.session.start({ cwd: '/elsewhere', surface: 'terminal', isInteractive: true })
  await clock.settle()
  expect(calls.some(c => c.startsWith('submit'))).toBe(false)

  await $.session.start({ cwd: '/proj', surface: 'terminal', isInteractive: true })
  await clock.settle()
  expect(calls.filter(c => c.startsWith('submit'))).toEqual([RESUMED])
  expect(store.resume).toBeUndefined()

  const ui = await $.ui.mount({ plugin: 'handoff', surface: 'terminal', component: 'AbovePrompt', props: PROPS })
  await measure($, 80)
  await handoff($, ui, clock, SUMMARY)
  expect(files[FILE]).toContain('<!-- handoff:old -->')
})

test('when /exit is refused the handoff carries on in this process', async ($, on) => {
  const { calls, store, clock } = engine(on, {}, undefined, {}, NEWER, false)
  const ui = await $.ui.mount({ plugin: 'handoff', surface: 'terminal', component: 'AbovePrompt', props: PROPS })
  await measure($, 80)
  await handoff($, ui, clock, SUMMARY)
  expect(calls).toContain('command clear')
  expect(lastSubmit(calls)).toBe(RESUMED)
  expect(store.resume).toBeUndefined()
})

test('a herdr member with a newer claude does not exit', async ($, on) => {
  const { calls, clock } = engine(on, {}, { exitCode: 0, stdout: ME }, {}, NEWER)
  const ui = await $.ui.mount({ plugin: 'handoff', surface: 'terminal', component: 'AbovePrompt', props: PROPS })
  await measure($, 80)
  await handoff($, ui, clock, SUMMARY)
  expect(calls).not.toContain('command exit')
  expect(calls).toContain('command clear')
})
