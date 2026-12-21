import { createHash } from 'node:crypto'
import { total } from './prices.js'

const digest = (parts) =>
  createHash('sha256').update(JSON.stringify(parts)).digest('hex')
export function attachSession(ctx, url) {
  ctx.on('llm-pi-ai/request-headers', (request, headers, next) => {
    if (
      request.provider === 'openrouter' &&
      request.baseURL === url &&
      request.sessionId
    ) {
      headers.set(
        'x-dsh-route-session',
        digest([request.sessionId, request.purpose || 'chat']),
      )
    }
    return next()
  })
}
export function scopeFor(session, ref, model) {
  return session ? digest([session, ref, model]) : null
}
export function candidates(rows, request) {
  return rows.filter(
    (r) =>
      r.active &&
      (!request.tools?.length || r.params?.includes('tools')) &&
      (!r.limit ||
        r.limit >= (request.max_tokens ?? request.max_completion_tokens ?? 0)),
  )
}
// Only the previous endpoint may benefit from its warm prefix.
// Once idle, discount no input until a new usage report arrives.
export function plan(rows, w, previous, now = Date.now()) {
  if (!rows.length) return []
  if (w.strategy === 'session') {
    return previous
      ? rows.filter((r) => r.tag === previous.tag)
      : rows.slice(0, 1)
  }
  if (w.strategy === 'price') return rows
  if (!previous) return rows.slice(0, 3)
  const input =
    previous.input > 0 && previous.output >= 0 && previous.output != null
      ? (100 * previous.input) / (previous.input + previous.output)
      : w.input
  const hit =
    now - previous.t > 300000
      ? 0
      : previous.input > 0 && previous.cached != null
        ? Math.min(100, (100 * Math.max(0, previous.cached)) / previous.input)
        : w.hit
  const cost = (r) => total(r, { input, hit: r.tag === previous.tag ? hit : 0 })
  const ordered = [...rows].sort((a, b) => cost(a) - cost(b))
  const current = ordered.find((r) => r.tag === previous.tag)
  // Ignore small differences from estimation error and avoid churn on ties.
  if (current && cost(ordered[0]) >= cost(current) * 0.95)
    return [current, ...ordered.filter((r) => r !== current)].slice(0, 3)
  return ordered.slice(0, 3)
}

export function sessionDigest(id) {
  return digest([id, 'chat'])
}
// Compare the displayed tariff, then independently check what the router would do.
// The lower tariff is not a promise of savings after a cache miss.
export function priceNote({
  rows,
  w,
  id,
  selected,
  previous,
  request = {},
  now = Date.now(),
}) {
  if (selected !== id && !selected.startsWith(id + '@')) return null
  const manual = selected === id ? w.pin : selected.slice(id.length + 1)
  if (!manual && w.strategy === 'price') return null
  const tag = manual || previous?.tag
  if (!tag) return null
  const available = candidates(rows, request)
  const current = available.find((r) => r.tag === tag)
  const best = available[0]
  if (
    !current ||
    !best ||
    best.cost >= current.cost ||
    best.cost.toFixed(4) === current.cost.toFixed(4)
  )
    return null
  if (!manual && plan(available, w, previous, now)[0]?.tag !== tag) return null
  const reason = manual
    ? '手动指定'
    : w.strategy === 'session'
      ? '会话锁定'
      : '考虑缓存和切换门槛，暂不切换'
  return {
    tag,
    best: best.tag,
    price: best.cost,
    current: current.cost,
    reason,
  }
}
