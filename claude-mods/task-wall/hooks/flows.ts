import type { Row } from '../types'
import { planStop, resumeTargets } from './stop.ts'
import { buildWall, errorCode, type Run } from './wall.ts'

// S-15: the stop, resume and handoff flows, shared by the mod's wall (as the manager) and the tab's wall pane (as the human)
// io.cli runs `herdr-synapse <args> --json` for this team, io.herdr runs `herdr <args>`, io.toast tells the person
export type Io = {
  cli: (args: string[]) => Promise<Run>
  herdr: (args: string[]) => Promise<Run | undefined>
  toast: (text: string) => void
}
export type Awaiting = Map<string, { phase: 'reply' | 'clearing'; seq: number; polls?: number; resent?: number; told?: boolean }>
// a queued clear is held while the member's pane is focused (5 min max) and is replaced by any post to it meanwhile,
// e.g. the operator's "Seen" answer from the asks popup (herdr-synapse _add_pending, seen 2026-11-13); re-send it after ~6 min of polls
const RECLEAR_POLLS = 72
const MAX_RECLEARS = 2

export const STOP_TEXT = '急件・停工：馬上收尾手上這一步（存好進度、記下做到哪），然後停下，task 改成『暫停中』，等復工通知'
export const RESUME_TEXT = '復工：取消先前的停工通知，繼續手上的工作'
// the handoff mod on the member's side starts its handoff on a request post that opens with 交接請求：; keep the two in step
export const HANDOFF_TEXT = '交接請求：請寫交接摘要、清空對話後接手。裝了 handoff mod 的 Claude 會自動做完，讀到這則時已交接過就不用再做；沒有的話，照交接規則把交接寫到團隊資料夾的 artifacts/<你的名字>-handoff.md，寫完用 --kind handoff 回覆這則，不用自己清空，任務牆會幫你換新 session'
// S-13: what the new session of a member without the handoff mod is asked first
const pickUp = (name: string) => `交接接手：你是剛換新的 session。先讀團隊資料夾的 artifacts/${name}-handoff.md 最上方的接手摘要，照它接續開發；有不清楚的地方問 manager`

export const trimTeam = (name: string, team: string) => name.replace(`${team}-`, '')
const retryIn = (r: Run) => { try { return JSON.parse(r.stderr).retry_in_s as number | undefined } catch { return undefined } }

// 一鍵停工 (ADR 0001): a stop post to each busy member on its own, an interrupt or, in cooldown, an urgent one; the rest muted at once
// returns who was told and how, or nothing when who failed; self is never stopped (the human is no row, so the pane stops everyone)
export async function stopTeam(io: Io, team: string, self: string): Promise<Record<string, 'interrupt' | 'urgent'> | undefined> {
  // plan from a fresh who: the wall may be a poll old, and muting a member that just started work would not stop it
  const fresh = await io.cli(['who'])
  if (fresh.exitCode !== 0) return void io.toast(`停工失敗：${errorCode(fresh)}`)
  const rows = buildWall(JSON.parse(fresh.stdout), { team, work: [] }, {}, 0).wall.rows
  const { notify, mute } = planStop(rows, self)
  const sent: Record<string, 'interrupt' | 'urgent'> = {}
  for (const name of notify) {
    let r = await io.cli(['post', STOP_TEXT, '--to', name, '--kind', 'note', '--interrupt'])
    let via: 'interrupt' | 'urgent' = 'interrupt'
    if (r.exitCode !== 0 && errorCode(r) === 'interrupt_cooldown') {
      io.toast(`${trimTeam(name, team)} 插話冷卻中（${retryIn(r) ?? '?'} 秒），改發 urgent，這一輪結束後才會收到`)
      r = await io.cli(['post', STOP_TEXT, '--to', name, '--kind', 'note', '--urgent'])
      via = 'urgent'
    }
    if (r.exitCode === 0) sent[name] = via
    else io.toast(`通知 ${trimTeam(name, team)} 停工失敗：${errorCode(r)}`)
  }
  for (const name of mute) {
    const r = await io.cli(['mute', name])
    if (r.exitCode !== 0) io.toast(`靜音 ${trimTeam(name, team)} 失敗：${errorCode(r)}`)
  }
  return sent
}

// 一鍵復工: unmute first, or the wake-up post itself would be held; false when the unmute failed
export async function resumeTeam(io: Io, rows: Row[], self: string): Promise<boolean> {
  const u = await io.cli(['unmute', '--all'])
  if (u.exitCode !== 0) {
    io.toast(`復工失敗：${errorCode(u)}`)
    return false
  }
  const wake = resumeTargets(rows, self)
  if (wake.length) {
    const r = await io.cli(['post', RESUME_TEXT, '--to', wake.join(','), '--kind', 'note'])
    if (r.exitCode !== 0) io.toast(`通知復工失敗：${errorCode(r)}`)
  }
  return true
}

// 交接: a plain post, so the notifier hands it over once the member is idle and no turn is cut short
export async function askHandoff(io: Io, awaiting: Awaiting, name: string, kind: string, team: string) {
  const r = await io.cli(['post', HANDOFF_TEXT, '--to', name, '--kind', 'request', '--no-wait'])
  io.toast(r.exitCode === 0 ? `已請 ${trimTeam(name, team)} 交接，它這一輪做完就會開始` : `請 ${trimTeam(name, team)} 交接失敗：${errorCode(r)}`)
  // a Claude member's handoff mod clears and picks up on its own; any other kind is cleared from here once it replies
  if (r.exitCode === 0 && kind !== 'claude') awaiting.set(name, { phase: 'reply', seq: JSON.parse(r.stdout).seq })
}

// S-13: handoff reply → clear (the notifier types /new, then briefs the new session) → once cleared, ask it to pick up from the file
// the pick-up post waits for context_cleared: a post while the /new is queued replaces the notifier's queued clear (herdr-synapse _add_pending)
export async function followHandoffs(io: Io, awaiting: Awaiting, team: string) {
  for (const [name, w] of [...awaiting]) {
    const reply = w.phase === 'reply'
    const r = await io.cli(reply
      ? ['board', '--from', name, '--kind', 'handoff', '--since', String(w.seq)]
      : ['board', '--from', 'system', '--kind', 'system', '--since', String(w.seq)])
    if (r.exitCode !== 0) continue
    let posts: { event?: string; member?: string }[] = []
    try { posts = JSON.parse(r.stdout).posts ?? [] } catch {}
    const who = trimTeam(name, team)
    if (!posts.some(p => reply || (p.event === 'context_cleared' && p.member === name))) {
      if (reply) continue
      // Codex shows its worktree menu before the clear completes (context_cleared only follows the answer, seen 2026-11-13)
      if (await currentWorktree(io, name, who, !w.told)) w.told = true
      if ((w.polls = (w.polls ?? 0) + 1) < RECLEAR_POLLS) continue
      w.polls = 0
      if ((w.resent ?? 0) >= MAX_RECLEARS) {
        awaiting.delete(name)
        io.toast(`${who} 一直沒換成新 session，請到它的視窗看看，或再按一次交接`)
        continue
      }
      w.resent = (w.resent ?? 0) + 1
      const c = await io.cli(['clear', name, '--yes', '--reason', '交接完成，換新 session 接手'])
      io.toast(c.exitCode === 0 ? `${who} 還沒換新 session，已重送清空（它的視窗被選中時會等）` : `${who} 重送清空失敗：${errorCode(c)}`)
      continue
    }
    if (reply) {
      const c = await io.cli(['clear', name, '--yes', '--reason', '交接完成，換新 session 接手'])
      if (c.exitCode !== 0) {
        awaiting.delete(name)
        io.toast(`${who} 已交接，但換新 session 失敗：${errorCode(c)}`)
        continue
      }
      awaiting.set(name, { phase: 'clearing', seq: JSON.parse(c.stdout).record_seq })
      io.toast(`${who} 已交接，正在換新 session`)
    } else {
      awaiting.delete(name)
      await currentWorktree(io, name, who, !w.told)
      const p = await io.cli(['post', pickUp(name), '--to', name, '--kind', 'request', '--no-wait'])
      io.toast(p.exitCode === 0 ? `${who} 已換新 session，已請它照交接檔接續` : `${who} 已換新 session，但請它接續失敗：${errorCode(p)}`)
    }
  }
}

// S-13: Codex's /new first asks where the new conversation runs, and nothing reaches the new session until someone answers;
// its worktrees feature is `removed` (always on), so no config turns the menu off. Answer the default: the current worktree.
// shortcut: matches Codex 0.167.1's menu text; a reworded menu is left alone and the toast says to pick by hand
const WORKTREE_MENU = 'Where should the new conversation run?'
// true when the menu waits on another line (told once by toast when tell is set)
async function currentWorktree(io: Io, name: string, who: string, tell = true): Promise<boolean> {
  const w = await io.cli(['who'])
  let pane: string | undefined
  try { pane = JSON.parse(w.stdout).members.find((m: { name: string }) => m.name === name)?.pane_id } catch {}
  if (!pane) return false
  const screen = await io.herdr(['pane', 'read', pane])
  if (!screen?.stdout.includes(WORKTREE_MENU)) return false
  // Enter takes the highlighted line; press it only while that line is the current worktree
  if (!/›\s*1\. Use current Git worktree/.test(screen.stdout)) {
    if (tell) io.toast(`${who} 的新 session 在問要用哪個 worktree，請到它的視窗選「Use current Git worktree」`)
    return true
  }
  await io.herdr(['pane', 'send-keys', pane, 'enter'])
  return false
}
