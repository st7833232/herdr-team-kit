import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

const percent = atom({ plugin: 'handoff', key: 'percent' } as const, null)
const phase = atom({ plugin: 'handoff', key: 'phase' } as const, 'idle')
// /clear gives the process a new session id; the block id stays so the next handoff rewrites the same block
const block = atom({ plugin: 'handoff', key: 'block' } as const, null)

const SHOW_AT = 70
const FILE = 'docs/current-task-state.md'
// task-wall's 交接 button posts a request that opens with this; the notifier then types a nudge line once the member is idle
const REQUEST = '交接請求：'
// the summary prompt's heading; a final answer without it is not the summary
const HEADING = '# 交接摘要'
const NUDGE = '[herdr-team nudge]'
// request posts already acted on; module-level so /clear keeps it
// shortcut: a reload forgets it, so a request still unread then would start a second handoff; persist it if that shows up
const handled = new Set<number>()
// $.store key: a handoff that quit to restart on a newer claude, picked up by the next session started in that cwd
const RESUME = 'resume'
type Resume = { cwd: string; path: string; summary: string; block: string }

// the installed claude's version after `claude update` when it is not the one running; undefined to carry on in this process
const newerClaude = async ($: EngineInterface) => {
  await $.process.run(['claude', 'update'], { timeoutMs: 180_000 }).catch(() => undefined)
  const r = await $.process.run(['claude', '--version']).catch(() => undefined)
  const installed = r?.exitCode === 0 ? /^\d+\.\d+\.\d+\S*/.exec(r.stdout.trim())?.[0] : undefined
  return installed && installed !== (await $.session.version()).version ? installed : undefined
}

const resumeText = (path: string, summary: string) => `接手上一段對話。交接摘要如下（已存於 ${path}）：\n\n${summary}`

// a herdr-synapse --json call inside a herdr team; undefined when outside one or it failed
const herdr = async ($: EngineInterface, args: string[]) => {
  if ((await $.env.get('HERDR_ENV')) !== '1') return undefined
  const r = await $.process.run(['herdr-synapse', ...args, '--json']).catch(() => undefined)
  if (!r || r.exitCode !== 0) return undefined
  try {
    return JSON.parse(r.stdout)
  } catch {
    return undefined
  }
}

// a herdr member hands off into its own file in the git-ignored team folder: a tracked file left dirty blocks the team's task guard
const memberFile = async ($: EngineInterface) => {
  const me = await herdr($, ['me'])
  return me?.team_dir && me.name ? `${me.team_dir}/artifacts/${me.name}-handoff.md` : undefined
}

// the seqs of unread 交接請求 from the team manager or the human; peek moves no read cursor, so a peer's request stays unread for the agent
const handoffAsked = async ($: EngineInterface): Promise<number[]> => {
  const board = await herdr($, ['board', '--peek', '--kind', 'request'])
  const asks = ((board?.posts ?? []) as { seq: number; from: string; text: string }[])
    .filter(p => typeof p.text === 'string' && p.text.startsWith(REQUEST) && !handled.has(p.seq))
  if (!asks.length) return []
  const who = await herdr($, ['who'])
  const managers = ((who?.members ?? []) as { name: string; manager: boolean }[]).filter(m => m.manager).map(m => m.name)
  // a peer's request is marked too, so it is not looked at again; only the manager or the human may clear this session
  asks.forEach(p => handled.add(p.seq))
  return asks.filter(p => p.from === 'human' || managers.includes(p.from)).map(p => p.seq)
}

const ASK = `請寫一份交接摘要，讓一個全新的對話可以直接接手目前的工作。
只輸出摘要本身（Markdown），不要寫檔、不要加前言或結語：系統會把你的回覆存檔、清空對話，再把摘要送進新對話。

# 交接摘要
## 目前目標
## 已完成
## 未完成
## 改過的檔案
（每個檔案寫完整路徑，附行號與改了什麼）
## 注意事項
（已驗證與未驗證的分界、做過的決定、風險、卡住的地方）`

// other sessions share the file, so only this session's marked block is replaced (appended when absent)
export const upsertBlock = (doc: string, id: string, body: string) => {
  const open = `<!-- handoff:${id} -->`
  const close = `<!-- /handoff:${id} -->`
  const text = `${open}\n${body}\n${close}`
  const start = doc.indexOf(open)
  const end = start < 0 ? -1 : doc.indexOf(close, start)
  if (end >= 0) {
    return doc.slice(0, start) + text + doc.slice(end + close.length)
  }
  return doc.trim() ? `${doc.trimEnd()}\n\n${text}\n` : `${text}\n`
}

export const register: Register = on => {
  // the first session after a handoff that quit for an update: restore the block id and send the summary
  on('session.start', async ($, e, next) => {
    const started = await next(e)
    const r = (await $.store.get(RESUME)) as Resume | undefined
    // shortcut: a marker whose cwd never starts a session again waits forever; add an age limit if stale resumes show up
    if (!e.isInteractive || r?.cwd !== e.cwd) return started
    await $.store.delete(RESUME)
    await update($, block, () => r.block)
    $.clock.after(0, async () => {
      await $.prompt.submit({ text: resumeText(r.path, r.summary), asUser: true }).catch(err => $.ui.toast(`沒有自動接手（${err}）。摘要在 ${r.path}`))
    })
    return started
  })

  // the manager's 交接 on task-wall: the nudge for its request post becomes the summary prompt, then the usual handoff runs
  on('prompt.submit', async ($, e, next) => {
    if (e.turnId || !e.text.startsWith(NUDGE) || (await read($, phase)) !== 'idle') {
      return next(e)
    }
    const seqs = await handoffAsked($)
    if (!seqs.length) {
      return next(e)
    }
    // the herdr Stop hook holds the summary turn open while the request is unread, and its last answer is then not the summary;
    // --thread marks just this post read and skips no other unread one
    for (const seq of seqs) {
      await herdr($, ['board', '--new', '--thread', String(seq)])
    }
    await update($, phase, () => 'writing')
    $.ui.toast('收到交接請求，開始交接')
    const sent = await next({ ...e, text: ASK })
    if (sent.drop !== undefined) {
      await update($, phase, () => 'idle')
    }
    return sent
  })

  on('session.measure', async ($, e, next) => {
    await update($, percent, () => e.context.percent ?? null)
    return next(e)
  })

  on('turn.complete', async ($, e, next) => {
    const result = await next(e)
    if (e.agentId || (await read($, phase)) !== 'writing') {
      return result
    }

    const summary = e.answer.trim()
    if (e.reason !== 'answer' || !summary.startsWith(HEADING)) {
      await update($, phase, () => 'idle')
      $.ui.toast('交接中止：最後的回覆不是交接摘要，對話沒有清空')
      return result
    }

    const own = await memberFile($)
    const path = own ?? `${await $.session.cwd()}/${FILE}`
    const id = (await read($, block)) ?? (await $.session.id())
    try {
      // shortcut: read-then-write is not locked; two sessions handing off in the same instant can lose one block
      const doc = (await $.fs.exists(path)) ? await $.fs.read(path) : ''
      // a member's own file keeps its earlier handoffs; the new one goes below them
      const appended = doc.trim() ? `${doc.trimEnd()}\n\n---\n\n${summary}\n` : `${summary}\n`
      await $.fs.write(path, own ? appended : upsertBlock(doc, id, summary))
      await update($, block, () => id)
    } catch (err) {
      await update($, phase, () => 'idle')
      $.ui.toast(`交接中止：存檔失敗（${err}），對話沒有清空`)
      return result
    }

    await update($, phase, () => 'updating')
    // the update, /clear and the new prompt wait for an idle session, so they run after this turn's hooks
    $.clock.after(0, async () => {
      try {
        const newer = await newerClaude($)
        // a herdr member stays up: its team expects the pane's session to carry on
        if (newer && !own) {
          await $.store.set(RESUME, { cwd: await $.session.cwd(), path, summary, block: id } satisfies Resume)
          const quit = await $.command.run({ command: 'exit' }).then(() => true, () => false)
          if (quit) return
          await $.store.delete(RESUME)
        }
        if (newer) $.ui.toast(`Claude 已更新到 ${newer}，重開 claude 後才會用新版`)
        await update($, phase, () => 'clearing')
        await $.command.run({ command: 'clear' })
        await $.prompt.submit({ text: resumeText(path, summary), asUser: true })
      } catch (err) {
        $.ui.toast(`交接沒有完成（${err}）。摘要已存於 ${path}`)
      } finally {
        await update($, phase, () => 'idle')
      }
    })
    return result
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey) {
      return next(e)
    }
    const p = await read($, phase)
    const pct = await read($, percent)
    if (p === 'idle' && (e.props.isWorking || (pct ?? 0) < SHOW_AT)) {
      return next(e)
    }

    const { Box, Button, Text } = $.ui.resolve(e)
    const below = await next(e)
    const start = async () => {
      await update($, phase, () => 'writing')
      const sent = await $.prompt.submit({ text: ASK })
      if (sent.drop !== undefined) {
        await update($, phase, () => 'idle')
        $.ui.toast(`交接中止：${sent.drop}`)
      }
    }

    return (
      <Box flexDirection="column">
        {p === 'idle' ? (
          <Box>
            <Text color="warning">建議交接 </Text>
            <Button key="handoff" label="交接" onPress={start} />
          </Box>
        ) : (
          <Text dimColor>{p === 'writing' ? '交接中：正在寫摘要…' : p === 'updating' ? '交接中：檢查 Claude 更新…' : '交接中：清空對話並送出摘要…'}</Text>
        )}
        {below}
      </Box>
    )
  })
}
