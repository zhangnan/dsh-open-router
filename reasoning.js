// DSH's off level maps to OpenRouter's reasoning.effort="none".
const levels = ['none', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max']
const fallback = {
  mandatory: false,
  supported_efforts: ['none', 'low', 'high', 'max'],
  default_effort: 'high',
}
const official = new Set([
  'deepseek/deepseek-v4.1-flash-1214',
  'deepseek/deepseek-v4-pro-0813',
])
export function reasoningProfile(id, metadata) {
  const info = metadata ?? (official.has(id) ? fallback : null)
  const allowed = new Set(info?.supported_efforts || [])
  if (info?.mandatory) allowed.delete('none')
  const efforts = {}
  for (const value of levels) {
    if (!allowed.has(value)) continue
    if (value === 'none') efforts.off = null
    else efforts[value] = value
  }
  if (!Object.keys(efforts).some((k) => k !== 'off')) return { efforts: false }
  const preferred =
    info.default_enabled === false || info.default_effort === 'none'
      ? 'off'
      : info.default_effort
  return {
    efforts,
    defaultLevel: Object.hasOwn(efforts, preferred) ? preferred : undefined,
  }
}
