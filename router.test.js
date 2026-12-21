import test from 'node:test'
import assert from 'node:assert/strict'
import { ranked, model, total } from './prices.js'
import { route, attributionHeaders } from './index.js'

const endpoints = ['a', 'b', 'b/us', 'c'].map((tag, i) => ({
  tag,
  status: 0,
  supported_parameters: ['tools'],
  pricing: {
    prompt: (1 + i) / 1e6,
    completion: (10 - i) / 1e6,
    input_cache_read: (4 - i) / 1e6,
  },
}))
const rows = (input, hit = 0) => ranked(endpoints, { input, hit })
test('输入、输出和缓存比例改变最优线路', () => {
  assert.equal(rows(90)[0].tag, 'a')
  assert.equal(rows(10)[0].tag, 'c')
  assert.equal(rows(90, 100)[0].tag, 'c')
  assert.equal(
    total({ prompt: 1, read: 0.02, output: 4 }, { input: 90, hit: 0 }).toFixed(
      4,
    ),
    '1.3000',
  )
})
test('手动模式锁定并排除子线路', () => {
  assert.deepEqual(route({ model: model + '@b' }, rows(90)).provider, {
    order: ['b'],
    only: ['b'],
    ignore: ['b/us'],
    allow_fallbacks: false,
  })
  assert.throws(() => route({ model: model + '@missing' }, rows(90)))
})
test('不可用和超出输出限制的线路不参与自动选择', () => {
  const r = rows(90)
  r[0].active = false
  r[1].limit = 10
  assert.deepEqual(route({ model, max_tokens: 11 }, r).provider.only, [
    'b/us',
    'c',
  ])
})
import { performanceRows } from './market.js'
test('另一模型的请求保持上游模型 ID，拒绝跨模型端点', () => {
  const other = 'openai/gpt-4o-mini'
  assert.equal(route({ model: other + '@b' }, rows(90), other).model, other)
  assert.throws(() => route({ model }, rows(90), other))
})
test('按端点 ID 绑定性能数据，拒绝错配', () => {
  const entry = JSON.stringify({
    id: 'a',
    provider_slug: 'test/fp8',
    stats: { endpoint_id: 'a', p50_latency: 123, p50_throughput: 32 },
  })
  assert.equal(performanceRows(entry)['test/fp8'].speed, 32)
  assert.throws(() =>
    performanceRows(entry.replace('endpoint_id":"a', 'endpoint_id":"b')),
  )
})

test('应用名称默认值、空白回退、中文和请求头校验', () => {
  const title = (value) => attributionHeaders(value)['X-OpenRouter-Title']
  assert.equal(attributionHeaders()['HTTP-Referer'], 'http://localhost')
  assert.equal(title(), 'DSH')
  assert.equal(title('   '), 'DSH')
  assert.equal(title('  My App  '), 'My App')
  assert.equal(Buffer.from(title('中文应用'), 'latin1').toString(), '中文应用')
  assert.throws(() => title('DSH\r\nX-Test: 1'))
  assert.throws(() => title('a'.repeat(101)))
})

test('实时最低价交由 OpenRouter 排序，保留全部合格端点，排除不支持工具的子线路', () => {
  const r = rows(90)
  const request = { model, tools: [{}] }
  assert.deepEqual(route(request, r).provider, {
    sort: 'price', only: ['a', 'b', 'b/us', 'c'],
  })
  r[2].params = []
  assert.deepEqual(route(request, r).provider, {
    sort: 'price', only: ['a', 'b', 'c'], ignore: ['b/us'],
  })
})
