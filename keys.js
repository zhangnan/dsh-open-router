import { randomUUID } from 'node:crypto'
import { weights, saveWeights } from './prices.js'
const entries = () => [
  ...(weights().keys || []).filter((k) =>
    /^OPENROUTER_FLASH_[A-Fa-f0-9]{32}$/.test(k.ref),
  ),
]
export function selectedKey() {
  const w = weights()
  return entries().find((k) => k.ref === w.key)?.ref
}
async function query(path, key) {
  const r = await fetch('https://openrouter.ai/api/v1/' + path, {
    headers: { authorization: 'Bearer ' + key },
    signal: AbortSignal.timeout(8000),
    redirect: 'error',
  })
  if (!r.ok) throw Error('HTTP ' + r.status)
  return (await r.json()).data
}
export async function keyAction(ctx, action, publish) {
  const value = async (ref) => (await ctx.credentials.resolve(ref))?.value
  if (action) {
    const { name, secret, ref } = action
    let entry = entries().find((k) => k.ref === ref)
    const token = entry ? await value(entry.ref) : secret?.trim()
    if (!token?.startsWith('sk-or-')) throw Error()
    const meta = await query('key', token)
    if (!meta || meta.is_management_key) throw Error()
    if (!entry) {
      if (!name?.trim() || name.length > 32 || name.includes('sk-or-'))
        throw Error()
      entry = {
        ref: 'OPENROUTER_FLASH_' + randomUUID().replaceAll('-', ''),
        name: name.trim(),
      }
      await ctx.credentials.set(entry.ref, token)
    }
    const keys = entries()
    if (!keys.some((k) => k.ref === entry.ref)) keys.push(entry)
    saveWeights({ ...weights(), keys, key: entry.ref })
    publish()
  }
  const ref = selectedKey(),
    token = ref ? await value(ref) : undefined
  const keys = await Promise.all(
    entries().map(async (k) => ({
      ...k,
      suffix: (await value(k.ref))?.slice(-4),
    })),
  )
  const [info, credits] = token
    ? await Promise.all(
        ['key', 'credits'].map((p) => query(p, token).catch(() => null)),
      )
    : []
  const b = info?.effective_budget
  return {
    ref,
    keys,
    valid: !!info,
    balance: credits ? credits.total_credits - credits.total_usage : null,
    limit: info?.limit,
    remaining: info?.limit_remaining,
    reset: info?.limit_reset,
    expires: info?.expires_at,
    daily: info?.usage_daily,
    weekly: info?.usage_weekly,
    monthly: info?.usage_monthly,
    usage: info?.usage,
    budget: b?.remaining_usd,
    resets: b?.resets_at,
    free: info?.free_model_daily_requests,
    at: Date.now(),
  }
}
