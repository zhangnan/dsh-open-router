import test from 'node:test'
import assert from 'node:assert/strict'
import { reasoningProfile } from './reasoning.js'
const flash = 'deepseek/deepseek-v4.1-flash-1214'
test('Flash 1214 支持四档，目录不可用时保留官方能力', () => {
  const expected = {
    efforts: { off: null, low: 'low', high: 'high', max: 'max' },
    defaultLevel: 'high',
  }
  assert.deepEqual(reasoningProfile(flash), expected)
  assert.deepEqual(
    reasoningProfile(flash, {
      supported_efforts: ['max', 'high', 'low', 'none'],
      default_effort: 'high',
    }),
    expected,
  )
})
test('使用所选模型的最新元数据，保留 minimal、medium 和 xhigh', () => {
  const result = reasoningProfile(flash, {
    supported_efforts: ['minimal', 'low', 'medium', 'high', 'xhigh', 'none'],
    mandatory: true,
    default_effort: 'medium',
  })
  assert.deepEqual(Object.keys(result.efforts), [
    'minimal',
    'low',
    'medium',
    'high',
    'xhigh',
  ])
  assert.equal(result.defaultLevel, 'medium')
})
test('没有档位声明时不虚构强度，默认关闭时遵循上游设置', () => {
  assert.deepEqual(reasoningProfile('other/model', { mandatory: false }), {
    efforts: false,
  })
  assert.equal(
    reasoningProfile('other/model', {
      supported_efforts: ['none', 'high'],
      default_enabled: false,
      default_effort: 'high',
    }).defaultLevel,
    'off',
  )
})
