import { expect, test } from 'claude-code/testing'
import type { Row } from '../types'
import { planStop, resumeTargets, settle } from './stop'

const row = (name: string, agent: string | null, over: Partial<Row> = {}): Row => ({
  name, kind: 'claude', manager: false, offline: false, agent, headline: null, lastSeen: null, mutedUntil: null, pendingNudges: 0,
  nowMore: 0, others: [], next: [], nextMore: 0, later: [], ...over,
})
const ROWS = [
  row('boss', 'idle', { manager: true }),
  row('a', 'working'),
  row('b', 'blocked'),
  row('c', 'idle'),
  row('d', null, { offline: true }),
]

test('ADR 0001 steps 1-4: busy members (working or blocked) get a stop post, the rest are muted at once; never self, never offline', async () => {
  expect(planStop(ROWS, 'boss')).toEqual({ notify: ['a', 'b'], mute: ['c'] })
})

test('ADR 0001 step 5: a notified member is muted once it is not busy and its stop post was delivered', async () => {
  const none = { mute: [], drop: [] }
  expect(settle([row('a', 'working')], ['a'])).toEqual(none)
  expect(settle([row('a', 'blocked')], ['a'])).toEqual(none)
  expect(settle([row('a', 'idle', { pendingNudges: 1 })], ['a'])).toEqual(none)
  expect(settle([row('a', 'idle')], ['a'])).toEqual({ mute: ['a'], drop: [] })
  expect(settle([row('a', 'done')], ['a'])).toEqual({ mute: ['a'], drop: [] })
})

test('step 5: a member gone from the roster or offline is dropped, never muted (mute would fail with member_not_found forever)', async () => {
  expect(settle([], ['a'])).toEqual({ mute: [], drop: ['a'] })
  expect(settle([row('a', null, { offline: true })], ['a'])).toEqual({ mute: [], drop: ['a'] })
})

test('resume wakes every live member but self', async () => {
  expect(resumeTargets(ROWS, 'boss')).toEqual(['a', 'b', 'c'])
})
