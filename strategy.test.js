import assert from 'node:assert/strict'
import test from 'node:test'
import { plan, scopeFor, attachSession } from './strategy.js'
import { ledger } from './activity.js'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const old = { tag: 'old', prompt: 2, read: 0.1, output: 10 }
const sale = { tag: 'sale', prompt: 1, read: 0.1, output: 10 }
const rates = [sale, old]
const w = { input: 90, hit: 0 }
const prev = { tag: 'old', input: 100000, output: 100, cached: 90000, t: 100 }
test('默认模式优先复用缓存，降价超过冷启动成本才换，过期后按冷价计算', () => {
  assert.equal(plan(rates, w)[0], sale)
  assert.equal(plan(rates, w, prev, 110)[0], old)
  assert.equal(
    plan([{ ...sale, prompt: 0.05 }, old], w, prev, 110)[0].tag,
    'sale',
  )
  assert.equal(plan(rates, w, prev, 301000)[0], sale)
  assert.equal(plan(rates, { ...w, strategy: 'price' }, prev, 110)[0], sale)
  assert.equal(plan([sale], w, prev, 110)[0], sale)
})
test('价格优势不足 5% 不来回切换', () => {
  const before = { ...prev, cached: 0 }
  assert.equal(plan([{ ...sale, prompt: 1.95 }, old], w, before, 101)[0], old)
  assert.equal(
    plan([{ ...sale, prompt: 1.8 }, old], w, before, 101)[0].tag,
    'sale',
  )
})
test('会话锁定隔离不同会话、密钥和模型，重启后可恢复，不可用时不跨端点', () => {
  const folder = mkdtempSync(join(tmpdir(), 'route-test-'))
  const path = join(folder, 'state.db')
  const scope = scopeFor('one', 'ref', 'model')
  const lock = { ...w, strategy: 'session' }
  let db = ledger(path)
  try {
    assert.equal(db.reserve(scope, 'old').tag, 'old')
    assert.equal(db.reserve(scope, 'sale').tag, 'old')
    db.close()
    db = ledger(path)
    const entry = db.previous(scope)
    assert.deepEqual(plan(rates, lock, entry), [old])
    assert.deepEqual(plan([sale], lock, entry), [])
    for (const s of [
      scopeFor('two', 'ref', 'model'),
      scopeFor('one', 'ref2', 'model'),
      scopeFor('one', 'ref', 'model2'),
    ]) {
      assert.deepEqual(plan(rates, lock, db.previous(s)), [sale])
    }
  } finally {
    db.close()
    rmSync(folder, { recursive: true, force: true })
  }
})
test('会话标识不发往远端，辅助调用与主对话隔离', () => {
  let hook
  attachSession({ on: (event, f) => (hook = f) }, 'http://127.0.0.1/test')
  const get = (purpose, baseURL = 'http://127.0.0.1/test') => {
    const h = new Headers()
    hook(
      { provider: 'openrouter', baseURL, sessionId: 'chat-one', purpose },
      h,
      () => h,
    )
    return h.get('x-dsh-route-session')
  }
  assert.match(get(), /^[0-9a-f]{64}$/)
  assert.notEqual(get(), get('title'))
  assert.equal(get(null, 'https://example.com'), null)
})

import { priceNote, sessionDigest } from './strategy.js'
test('仅在有更低报价且路由会保留当前端点时提醒', () => {
  const args = {
    rows: rates.map((r) => ({ ...r, active: true, cost: r.prompt })),
    w,
    id: 'm',
    selected: 'm',
    previous: prev,
    now: 110,
  }
  assert.equal(priceNote(args).best, 'sale')
  assert.equal(priceNote({ ...args, previous: null }), null)
  assert.equal(priceNote({ ...args, w: { ...w, strategy: 'price' } }), null)
  assert.equal(priceNote({ ...args, previous: { ...prev, cached: 0 } }), null)
  assert.equal(priceNote({ ...args, selected: 'different' }), null)
  assert.equal(priceNote({ ...args, selected: 'm@sale' }), null)
  assert.equal(priceNote({ ...args, selected: 'm@old' }).reason, '手动指定')
  assert.equal(
    priceNote({ ...args, w: { ...w, pin: 'old' } }).reason,
    '手动指定',
  )
  assert.equal(
    priceNote({ ...args, w: { ...w, strategy: 'session' } }).reason,
    '会话锁定',
  )
  assert.equal(priceNote({ ...args, request: { tools: [{}] } }), null)
  assert.equal(
    priceNote({ ...args, rows: args.rows.map((r) => ({ ...r, cost: 1 })) }),
    null,
  )
})
test('关闭提示只影响该会话，重新打开数据库仍然有效', () => {
  const folder = mkdtempSync(join(tmpdir(), 'note-test-'))
  const path = join(folder, 'state.db')
  let db = ledger(path)
  try {
    const session = sessionDigest('one')
    assert.equal(db.isMuted(session), false)
    db.mute(session)
    db.mute(session)
    db.rememberNeeds('a', { tools: [{ name: 't' }], max_tokens: 2048 })
    db.close()
    db = ledger(path)
    assert.equal(db.isMuted(session), true)
    assert.equal(db.isMuted(sessionDigest('two')), false)
    assert.deepEqual(db.needs('a'), { tools: [true], max_tokens: 2048 })
  } finally {
    db.close()
    rmSync(folder, { recursive: true, force: true })
  }
})
