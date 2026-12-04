import type { Row } from '../types'

// Pure: who to stop, mute and wake for 一鍵停工／復工 (docs/decisions/0001-stop-resume-sequence.md)

// blocked is a turn waiting on a dialog: it runs on once answered, so it counts as busy
const BUSY = new Set(['working', 'blocked'])
const busy = (r: Row) => r.agent != null && BUSY.has(r.agent)
const targets = (rows: Row[], self: string) => rows.filter(r => !r.offline && r.name !== self)

// steps 1-4: busy members get a stop post and are muted later; the rest are muted at once, unwoken
export function planStop(rows: Row[], self: string): { notify: string[]; mute: string[] } {
  const live = targets(rows, self)
  return { notify: live.filter(busy).map(r => r.name), mute: live.filter(r => !busy(r)).map(r => r.name) }
}

// step 5: muting before the stop post is delivered would hold it until the resume;
// a member gone or offline is dropped instead, since mute on it fails (member_not_found) every time
export function settle(rows: Row[], waiting: string[]): { mute: string[]; drop: string[] } {
  const mute: string[] = [], drop: string[] = []
  for (const name of waiting) {
    const r = rows.find(x => x.name === name)
    if (!r || r.offline) drop.push(name)
    else if (!busy(r) && r.pendingNudges === 0) mute.push(name)
  }
  return { mute, drop }
}

export const resumeTargets = (rows: Row[], self: string) => targets(rows, self).map(r => r.name)
