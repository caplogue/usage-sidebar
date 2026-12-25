import { expect, test } from 'claude-code/testing'

// データの置き場：USAGE_SIDEBAR_DIR があればそれ、無ければホームの .claude/pcw
async function pathsRead($: any, on: any, env: Record<string, string | undefined>) {
  const paths: string[] = []
  on('env.get', (_: any, e: any) => ({ value: env[e.name] }))
  on('fs.read', (_: any, e: any) => {
    // エンジンが OS の書き方に直した道を、/ 区切りにそろえて比べる
    paths.push(String(e.path).replace(/\\/g, '/'))
    throw new Error('ENOENT')
  })
  on('clock.now', () => ({ value: 1_766_620_800_000 }))
  on('clock.every', () => ({ value: undefined }))
  on('session.usage', () => {
    throw new Error('no answer yet')
  })
  on('session.model', () => ({ value: 'claude-opus-5-5' }))
  on('command.register', () => ({ value: { command: 'usage-pane' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.start', (_: any, e: any) => ({ cwd: e.cwd }))
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  return paths
}

test('ホームの .claude/pcw を読む（Windows の区切りは / に直す）', async ($, on) => {
  const paths = await pathsRead($, on, { USERPROFILE: 'C:\\Users\\someone' })
  expect(paths.map(p => p.slice(p.indexOf('/Users/')))).toEqual([
    '/Users/someone/.claude/pcw/usage.json',
    '/Users/someone/.claude/pcw/api-mode.json',
    '/Users/someone/.claude/pcw/credit.json',
  ])
})

test('USERPROFILE が無ければ HOME', async ($, on) => {
  const paths = await pathsRead($, on, { HOME: '/home/someone' })
  expect(paths[0]?.endsWith('/home/someone/.claude/pcw/usage.json')).toBe(true)
})

test('USAGE_SIDEBAR_DIR があればそこ', async ($, on) => {
  const paths = await pathsRead($, on, { USAGE_SIDEBAR_DIR: '/tmp/usage', HOME: '/home/someone' })
  expect(paths[0]?.endsWith('/tmp/usage/usage.json')).toBe(true)
})
