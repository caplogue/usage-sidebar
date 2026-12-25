import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { Credit, Usage } from '../types'

// 使用量のサイドパネル：メインの画面の横に、細いパネルを分けて出す。
// 中身：週の%・更新・API の残高・週次制限対応モード・モデル名。
// データの置き場（既定 ~/.claude/pcw）の usage.json・api-mode.json・credit.json を 30 秒おきに読む（形は README）。
const PANE = 'usage-sidebar'

/** データの置き場。環境変数 USAGE_SIDEBAR_DIR があればそれ、無ければホームの .claude/pcw */
async function dataDir($: any): Promise<string> {
  const set = await $.env.get('USAGE_SIDEBAR_DIR')
  if (set) return set
  const home = (await $.env.get('USERPROFILE')) ?? (await $.env.get('HOME')) ?? '~'
  return `${home.replace(/\\/g, '/')}/.claude/pcw`
}
const usage = atom({ plugin: 'usage-sidebar', key: 'usage' } as const, null, { shape: 'usage-3' })

/** credit.json（API の残高。形は README）→ 表示する残高。期限の過ぎたクレジットは数えない */
export function creditOf(d: any, now: number): Credit | null {
  if (typeof d?.paid !== 'number' || typeof d?.at !== 'number' || !Array.isArray(d.promo)) return null
  const live = d.promo.filter((p: any) => p.expires * 1000 > now)
  const sum = (k: string) => live.reduce((n: number, p: any) => n + Number(p[k]), 0)
  return {
    left: sum('left'),
    granted: sum('granted'),
    expires: live.length ? Math.max(...live.map((p: any) => p.expires * 1000)) : null,
    paid: d.paid,
    at: d.at * 1000,
    error: d.error ?? null,
  }
}

async function json($: any, path: string) {
  try {
    return JSON.parse(await $.fs.read(path))
  } catch {
    return null
  }
}

const pad = (n: number) => String(n).padStart(2, '0')
const md = (ms: number) => {
  const d = new Date(ms)
  return `${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

// 'claude-opus-5-5' → 'Opus 5.5'。すでに表示名ならそのまま
export function modelName(id: string): string {
  const m = /^claude-([a-z]+)-(\d+)(?:-(\d+))?/.exec(id || '')
  if (!m) return id || ''
  const name = m[1] ?? ''
  return `${name.charAt(0).toUpperCase()}${name.slice(1)} ${m[2]}${m[3] && m[3].length < 3 ? '.' + m[3] : ''}`
}

async function load($: any) {
    const now = await $.clock.now()
    const DIR = await dataDir($)
    // 使用率はこのセッションの Claude Code から直に取り、usage.json に書く（ほかの道具が読めるように）。
    // ステータスラインのスクリプトは使わない＝入力欄の下に 1 行の空白を残さないため
    let u = await json($, `${DIR}/usage.json`)
    try {
      const { rateLimits } = await $.session.usage()
      const wk = rateLimits.find((r: any) => r.kind === 'seven_day')
      const f5 = rateLimits.find((r: any) => r.kind === 'five_hour')
      if (wk && wk.resetsAt) {
        const fresh = {
          pct: wk.percentUsed,
          resets_at: Math.round(Date.parse(wk.resetsAt) / 1000),
          five: f5 ? f5.percentUsed : null,
        }
        if (!u || u.pct !== fresh.pct || u.resets_at !== fresh.resets_at || u.five !== fresh.five) {
          const at = new Date(now + 9 * 3600_000).toISOString().replace('T', ' ').slice(0, 19)
          u = { ...fresh, at }
          await $.fs.write(`${DIR}/usage.json`, JSON.stringify(u))
        }
      }
    } catch {
      // まだ API の返事が無い＝前に書いた usage.json のまま
    }
    const mode = await json($, `${DIR}/api-mode.json`)
    const resetsAt = typeof u?.resets_at === 'number' ? u.resets_at : null
    const credit = creditOf(await json($, `${DIR}/credit.json`), now)
    let model = ''
    try {
      model = modelName(await $.session.model())
    } catch {
      // 取れなければ出さない
    }
    const next: Usage = {
      model,
      five: typeof u?.five === 'number' ? u.five : null,
      pct: typeof u?.pct === 'number' ? u.pct : null,
      resetsAt,
      credit,
      apiMode: !!mode?.until && now < Number(mode.until) * 1000,
      at: now,
    }
    await update($, usage, () => next)
}

// 地はメインと同じに見せる＝塗らずに透かす（transparent）。文字は明るい色
const BG = 'transparent'
const FG = '#e6edf3'
const SUB = '#9aa7b4'
const TRACK = '#2c3542'
const OPEN = { id: PANE, title: '使用量', columns: 27, backgroundColor: BG } as const

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'usage-pane', description: '使用量のサイドパネルを開く' })
    await load($)
    $.clock.every(30_000, () => load($))
    void $.ui.open(OPEN)
    return next(e)
  })

  // 使用率・コンテキストが動いたらすぐ読み直す
  on('session.measure', async ($, e, next) => {
    const r = await next(e)
    await load($)
    return r
  })

  on('command.run', { command: 'usage-pane' }, async $ => {
    await load($)
    const r = await $.ui.open(OPEN)
    return { text: r.isPlaced ? '使用量のパネルを開きました。' : `使用量のパネルを開けませんでした（${(r as any).reason ?? ''}）` }
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text } = $.ui.resolve(e)
    const u = await read($, usage)
    if (!u) return <Text color={SUB}>読み込み中…</Text>
    const bar = (pct: number, color: string) => (
      <Box width="100%" height={1} backgroundColor={TRACK}>
        <Box width={`${Math.max(1, Math.min(100, Math.round(pct)))}%`} height={1} backgroundColor={color} />
      </Box>
    )
    const wk = u.pct
    const wkColor = wk == null ? SUB : wk >= 85 ? '#ff6b6b' : wk >= 70 ? '#ffd166' : '#5bd88a'
    const c = u.credit
    const leftPct = c && c.granted > 0 ? (c.left / c.granted) * 100 : 0
    const leftColor = leftPct <= 15 ? '#ff6b6b' : '#5fafff'
    // 3 時間おきに読む＝7 時間を超えて古い・読めていないときは黄色で知らせる
    const stale = !!c && (!!c.error || u.at - c.at > 7 * 3600_000)
    return (
      // 左に 3 桁あけて、メインの文との間に 5 mm ほどの余白（区切りの線は Claude Code が描く）
      <Box flexDirection="column" gap={1} paddingLeft={3}>
        {u.apiMode && <Text color="#5fafff" bold>週次制限対応モード</Text>}
        <Box flexDirection="column">
          <Text color={FG} bold>サブスク 週</Text>
          {/* 中身は 1 桁さげる */}
          <Box flexDirection="column" paddingLeft={1}>
            <Text color={wkColor} bold>{wk == null ? '—' : `${wk.toFixed(0)}%`}</Text>
            {wk != null && bar(wk, wkColor)}
            <Text color={SUB}>更新 {u.resetsAt ? md(u.resetsAt * 1000) : '—'}</Text>
          </Box>
        </Box>
        <Box flexDirection="column">
          <Text color={FG} bold>API 残高</Text>
          <Box flexDirection="column" paddingLeft={1}>
            {!c && <Text color={SUB}>残高 —</Text>}
            {c && <Text color={leftColor} bold>無料枠 残り ${c.left.toFixed(2)}</Text>}
            {c && c.left > 0 && bar(leftPct, leftColor)}
            {c && <Text color={SUB}>付与 ${c.granted.toFixed(2)}</Text>}
            {c && <Text color={SUB}>期限 {c.expires ? md(c.expires) : '—'}</Text>}
            {c && <Text color={FG}>購入分 ${c.paid.toFixed(2)}</Text>}
            {c && <Text color={stale ? '#ffd166' : SUB}>確認 {md(c.at)}</Text>}
            {c?.error === 'login' && <Text color="#ffd166">Console 要ログイン</Text>}
          </Box>
        </Box>
        <Text color={SUB}>読込 {md(u.at).slice(6)}</Text>
        {u.model && <Text color={FG}>{u.model}{u.five != null ? `  5h ${Math.round(u.five)}%` : ''}</Text>}
      </Box>
    )
  })
}
