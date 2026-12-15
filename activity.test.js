import test from 'node:test'
import assert from 'node:assert/strict'
import { Readable, Writable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
test('流式透传、分片合并、用量去重与密钥隔离', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'or-usage-'))
  const orig = process.env.DSH_HOME
  process.env.DSH_HOME = dir
  const path = join(dir, 'profiles/web')
  mkdirSync(path, { recursive: true })
  const ref = 'OPENROUTER_FLASH_' + 'a'.repeat(32)
  writeFileSync(
    join(path, 'flash-prices.json'),
    JSON.stringify({
      input: 90,
      hit: 0,
      key: ref,
      keys: [{ ref, name: '示例' }],
    }),
  )
  const { ledger, usageTap, buckets, activityService } =
    await import('./activity.js')
  const store = ledger(':memory:')
  t.after(() => {
    store.close()
    rmSync(dir, { recursive: true, force: true })
    if (orig) process.env.DSH_HOME = orig
    else delete process.env.DSH_HOME
  })
  const raw =
    'data: {"provider":"测试","choices":[]}\r\n\ndata: {"usage":{"total_tokens":14,"cost":0.01,"completion_tokens_details":{"reasoning_tokens":4}}}\n\ndata: [DONE]\n\n'
  let output = []
  await pipeline(
    Readable.from([...Buffer.from(raw)].map((n) => Buffer.from([n]))),
    usageTap((u, p) => store.record(ref, 'test', u, p)),
    new Writable({
      write(chunk, enc, next) {
        output.push(chunk)
        next()
      },
    }),
  )
  assert.equal(Buffer.concat(output).toString(), raw)
  store.record('other', 'test', { total_tokens: 1 }, 'x')
  store.snapshot({ ref, at: Date.now(), balance: 7, remaining: 4 })
  for (const period of ['day', 'hour', 'month', 'year']) {
    const { rows, funds, times } = store.read(period, 'provider')
    assert.equal(rows.length, 1)
    assert.equal(rows[0].tokens, 14)
    assert.equal(rows[0].requests, 1)
    assert.equal(rows[0].reasoning, 4)
    assert.equal(rows[0].spend, 0.01)
    assert.equal(rows[0].label, '测试')
    assert.equal(funds[0].balance, 7)
    assert.ok(times.includes(rows[0].bucket))
  }
  assert.equal(store.read('day', 'api_key_id').rows.length, 2)
  const { times } = buckets('day')
  let end
  const service = activityService({ on: (_, cb) => (end = cb) })
  t.after(() => end())
  t.mock.method(globalThis, 'fetch', async (url, opts) => ({
    ok: true,
    json: async () => ({
      data: url.endsWith('meta')
        ? {
            metrics: [{ name: 'tokens_total' }],
            dimensions: [{ name: 'model' }],
            granularities: [{ name: 'hour' }],
          }
        : {
            data: [
              {
                date__hour: new Date(times[0]).toISOString(),
                tokens_total: '123',
                model: 'example',
              },
            ],
            metadata: { truncated: true },
          },
    }),
  }))
  const { session } = await service.activity({
    op: 'connect',
    secret: 'sk-or-synthetic',
  })
  const req = { session, period: 'day', group: 'model' }
  const result = await service.activity(req)
  assert.equal(result.rows[0].tokens, 123)
  assert.equal(result.partial, true)
  await service.activity({ op: 'disconnect', session })
  await assert.rejects(service.activity(req))
})
