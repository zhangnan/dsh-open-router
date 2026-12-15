import { mkdtempSync, mkdirSync, rmSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'
test('模拟验证新增、切换与无效密钥回滚，不在设置或接口中暴露完整值', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'or-test-'))
  const old = process.env.DSH_HOME
  process.env.DSH_HOME = dir
  mkdirSync(join(dir, 'profiles/web'), { recursive: true })
  t.after(() => {
    rmSync(dir, { recursive: true, force: true })
    if (old) process.env.DSH_HOME = old
    else delete process.env.DSH_HOME
  })
  const { selectedKey, keyAction } = await import('./keys.js')
  const store = new Map([['OPENROUTER_API_KEY', 'sk-or-demo0001']])
  const ctx = {
    credentials: {
      resolve: async (ref) => ({ value: store.get(ref) }),
      set: async (ref, v) => store.set(ref, v),
    },
  }
  t.mock.method(globalThis, 'fetch', async (url, opts) => ({
    ok: !opts.headers.authorization.endsWith('invalid'),
    json: async () => ({
      data: { total_credits: 12, total_usage: 3, limit: 2 },
    }),
  }))
  assert.equal(selectedKey(), undefined)
  const blank = await keyAction(ctx, null, () => {})
  assert.deepEqual(blank.keys, [])
  assert.equal(blank.balance, null)
  assert.equal(globalThis.fetch.mock.callCount(), 0)
  const first = await keyAction(
    ctx,
    { name: '测试', secret: 'sk-or-mock0001' },
    () => {},
  )
  const secret = 'sk-or-mock0002'
  const row = await keyAction(ctx, { name: '备用', secret }, () => {})
  assert.equal(row.balance, 9)
  assert.equal(store.get(selectedKey()), secret)
  assert.ok(!JSON.stringify(row).includes(secret))
  assert.ok(
    !readFileSync(join(dir, 'profiles/web/flash-prices.json'), 'utf8').includes(
      secret,
    ),
  )
  await assert.rejects(
    keyAction(ctx, { name: '无效', secret: 'sk-or-invalid' }, () => {}),
  )
  assert.equal(store.get(selectedKey()), secret)
  await keyAction(ctx, { ref: first.ref }, () => {})
  assert.equal(selectedKey(), first.ref)
})
