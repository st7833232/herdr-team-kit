import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'
import type { Usage } from '../types'

const usage = atom({ plugin: 'usage-band', key: 'usage' } as const, null)
const warned = atom({ plugin: 'usage-band', key: 'warned' } as const, false)

const RED_AT = 80
// 100% = auto-compaction runs (the whole window when it is off)
const pctOf = (u: Usage) => (u.tokens === undefined ? undefined : Math.round((u.tokens / (u.threshold ?? u.window)) * 100))
const WRAP_UP = (pct: number) =>
  `[usage-band] context 已用到自動壓縮門檻的 ${pct}%。做完目前這一步就停下，不要開始新的步驟：` +
  '用 context-compact-prep 更新 docs/current-task-state.md，然後提醒使用者開新 session，開場只要說「讀 docs/current-task-state.md 接手」。'

const CELLS = 10
const pad = (n: number) => String(n).padStart(2, '0')
const hhmm = (iso: string) => {
  const d = new Date(iso)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export const register: Register = on => {
  // the threshold needs a (local) breakdown, so it is read once a turn, not every step
  on('turn.complete', async ($, e, next) => {
    const result = await next(e)
    if (!e.agentId) {
      const { context, rateLimits } = await $.session.usage({ breakdown: 'summary' })
      const threshold = context.breakdown?.autoCompactThreshold
      await update($, usage, () => ({ tokens: context.tokens, window: context.window, threshold, rateLimits }))
    }
    return result
  })

  // every model response inside a turn, so the band climbs before auto-compaction cuts in mid-turn
  on('turn.step', async function* ($, e, next) {
    const result = yield* next(e)
    if (!e.agentId) {
      const { context, rateLimits } = await $.session.usage()
      const u = result.usage
      // the step's own usage, in case the session's figures are only updated after this returns
      const tokens = u ? u.input_tokens + u.cache_read_input_tokens + u.cache_creation_input_tokens : context.tokens
      await update($, usage, prev => ({ tokens, window: context.window, threshold: prev?.threshold, rateLimits }))
    }
    return result
  })

  // No session.compact hook: managed seats (cc-plugin-sec-default) skip it, and turn.step/turn.complete refresh the figures anyway.

  // the model never sees the band: once per crossing of the red line, a tool's result tells it to wrap up.
  // tool.call, not classic.PostToolUse: managed seats skip every classic.* hook; `context` is the same reminder.
  on('tool.call', async ($, e, next) => {
    const result = await next(e)
    if (e.agentId || result.deny !== undefined) {
      return result
    }
    const u = await read($, usage)
    const pct = u ? pctOf(u) : undefined
    const isOver = pct !== undefined && pct >= RED_AT
    if (isOver === (await read($, warned))) {
      return result
    }
    await update($, warned, () => isOver)
    return isOver ? { ...result, context: [...(result.context ?? []), WRAP_UP(pct)] } : result
  })
    // a failed write must not cost the tool's result
    .catch(($, e, next) => next(e))

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const u = await read($, usage)
    if (e.props.hasSurvey || u === null) {
      return next(e)
    }

    const { Box, Text } = $.ui.resolve(e)
    // another plugin's band (handoff) stacks under this one instead of being hidden by it
    const below = await next(e)
    const five = u.rateLimits.find(r => r.kind === 'five_hour')
    const week = u.rateLimits.find(r => r.kind === 'seven_day')

    const items: { label: string; pct?: number; tail?: string }[] = [{ label: 'context', pct: pctOf(u) }]
    if (five) {
      items.push({ label: '5h', pct: Math.round(five.percentUsed), tail: five.resetsAt && `↻${hhmm(five.resetsAt)}` })
    }
    if (week) {
      items.push({ label: '週', pct: Math.round(week.percentUsed) })
    }

    return (
      <Box flexDirection="column">
        <Box>
          {items.flatMap((it, i) => {
          const isRed = (it.pct ?? 0) >= RED_AT
          const color = isRed ? 'error' : undefined
          const full = Math.min(CELLS, Math.max(0, Math.round(((it.pct ?? 0) / 100) * CELLS)))
          return [
            ...(i ? [<Text>{'   '}</Text>] : []),
            <Text color={color} dimColor={!isRed}>{`${it.label} `}</Text>,
            <Text color={color}>{'▰'.repeat(full)}</Text>,
            <Text color={color} dimColor={!isRed}>{'▱'.repeat(CELLS - full)}</Text>,
            <Text color={color}>{` ${it.pct === undefined ? '–' : `${it.pct}%`}`}</Text>,
            ...(it.tail ? [<Text color={color} dimColor={!isRed}>{` ${it.tail}`}</Text>] : []),
          ]
        })}
        </Box>
        {below}
      </Box>
    )
  })
}
