import type { On } from 'claude-code'
import { expect, test } from 'claude-code/testing'

const PROPS = {
  hasSurvey: false,
  isWorking: false,
  maxRows: 10,
  bodyColumns: 100,
  scroll: { offset: 0, bodyRows: 10 },
  view: {},
}

// stands for the engine beneath the plugin: its own (empty) band, and the turn's answer
const engine = (on: On) => {
  on('ui.render', { component: 'AbovePrompt' }, () => ({ type: 'Box', children: [] }))
  on('turn.complete', ($, e) => ({ text: e.answer }))
}

const DONE = { answer: 'ok', durationMs: 1, isAborted: false, turnId: 't1', reason: 'answer' } as const

for (const surface of ['terminal', 'desktop'] as const) {
  test(`${surface}: hidden before the first turn, then one line with ≥80% in red`, async ($, on) => {
    engine(on)
    on('session.usage', () => ({
      value: {
        startedAt: 0,
        context: { tokens: 170_000, window: 200_000, percent: 85 },
        rateLimits: [
          { kind: 'five_hour', percentUsed: 31.4, resetsAt: '2026-10-12T06:00:00Z' },
          { kind: 'seven_day', percentUsed: 12 },
        ],
      },
    }))

    const ui = await $.ui.mount({ plugin: 'usage-band', surface, component: 'AbovePrompt', props: PROPS })
    expect(await ui.find({ type: 'Text', text: /^context/ })).toBeUndefined()

    await $.turn.complete(DONE)

    expect((await ui.find({ type: 'Box' }))?.text).toMatch(
      /^context ▰{9}▱ 85% {3}5h ▰{3}▱{7} 31% ↻\d\d:00 {3}週 ▰▱{9} 12%$/,
    )
    expect((await ui.find({ type: 'Text', text: ' 85%' }))?.props.color).toBe('error')
    expect((await ui.find({ type: 'Text', text: ' 31%' }))?.props.color).toBeUndefined()
  })
}

test('off a subscription only context shows', async ($, on) => {
  engine(on)
  on('session.usage', () => ({ value: { startedAt: 0, context: { window: 1_000_000 }, rateLimits: [] } }))
  const ui = await $.ui.mount({ plugin: 'usage-band', surface: 'terminal', component: 'AbovePrompt', props: PROPS })
  await $.turn.complete(DONE)

  expect((await ui.find({ type: 'Box' }))?.text).toBe('context ▱▱▱▱▱▱▱▱▱▱ –')
})

test('climbs on every step of a turn against the auto-compact threshold, re-read at the turn after a compaction', async ($, on) => {
  engine(on)
  on('session.usage', ($, e) => ({
    value: {
      startedAt: 0,
      context: {
        tokens: 80_000,
        window: 200_000,
        percent: 40,
        ...(e.breakdown ? { breakdown: { autoCompactThreshold: 160_000 } } : {}),
      },
      rateLimits: [],
    } as never,
  }))
  const usage = { model: 'm', input_tokens: 1_000, output_tokens: 10, cache_read_input_tokens: 140_000, cache_creation_input_tokens: 3_000 }
  on('turn.step', async function* ($, e) {
    return { turnId: e.turnId, index: e.index, answer: '', toolUses: [], stopReason: 'tool_use', usage }
  })
  const msg = { role: 'user', text: 'summary', toolUses: [] } as const
  on('session.compact', () => ({ messages: [msg] }))
  const ui = await $.ui.mount({ plugin: 'usage-band', surface: 'terminal', component: 'AbovePrompt', props: PROPS })
  const band = async () => (await ui.find({ type: 'Box' }))?.text

  await $.turn.complete(DONE)
  expect(await band()).toBe('context ▰▰▰▰▰▱▱▱▱▱ 50%')

  // mid-turn, no turn.complete yet: 144k of the 160k threshold
  const step = $.turn.step({ turnId: 't2', index: 0, model: 'm', messageCount: 3 })
  for await (const _ of step);
  expect(await band()).toBe('context ▰▰▰▰▰▰▰▰▰▱ 90%')
  expect((await ui.find({ type: 'Text', text: ' 90%' }))?.props.color).toBe('error')

  // after a compaction the turn's end re-reads the session's own figure
  await $.session.compact({ trigger: 'auto', messages: [msg] } as never)
  await $.turn.complete(DONE)
  expect(await band()).toBe('context ▰▰▰▰▰▱▱▱▱▱ 50%')
})

test('a tool finishing past 80% of the threshold tells the model once to wrap up, again after it dropped back', async ($, on) => {
  engine(on)
  let tokens = 120_000
  on('session.usage', ($, e) => ({
    value: {
      startedAt: 0,
      context: { tokens, window: 200_000, ...(e.breakdown ? { breakdown: { autoCompactThreshold: 160_000 } } : {}) },
      rateLimits: [],
    } as never,
  }))
  on('tool.call', () => ({ result: 'ok' }) as never)
  const at = async (n: number) => ((tokens = n), await $.turn.complete(DONE))
  const tool = async (agentId?: string) =>
    ((await $.tool.call({ tool: 'Read', file_path: 'x', ...(agentId ? { agentId } : {}) } as never)) as { context?: string[] }).context

  await at(120_000) // 75%
  expect(await tool()).toBeUndefined()
  await at(136_000) // 85%
  expect(await tool('sub-1')).toBeUndefined() // a subagent's call is never told
  expect((await tool())?.[0]).toMatch(/85%.*docs\/current-task-state\.md/)
  expect(await tool()).toBeUndefined()
  await at(40_000)
  expect(await tool()).toBeUndefined()
  await at(136_000)
  expect(await tool()).toHaveLength(1)
})
