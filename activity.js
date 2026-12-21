import { DatabaseSync } from 'node:sqlite'
import { join } from 'node:path'
import { homedir } from 'node:os'
import { chmodSync } from 'node:fs'
import { Transform } from 'node:stream'
import { StringDecoder } from 'node:string_decoder'
import { randomUUID } from 'node:crypto'
import { weights } from './prices.js'
import { selectedKey } from './keys.js'

const minute = 60000,
  day = 86400000
const periods = {
  hour: ['minute', 60, minute],
  day: ['hour', 24, 3600000],
  month: ['day', 30, day],
  year: ['month', 12, 0],
}
export function buckets(period, now = Date.now()) {
  if (!Object.hasOwn(periods, period)) throw Error('时间范围无效')
  const [unit, n, step] = periods[period]
  const d = new Date(now)
  const times = Array.from({ length: n }, (_, i) =>
    step
      ? Math.floor(now / step) * step - (n - 1 - i) * step
      : Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - n + 1 + i, 1),
  )
  return { unit, times }
}
// Inspect usage only. Forward every byte immediately, without saving response text.
export function usageTap(onUsage) {
  const decoder = new StringDecoder()
  let line = '',
    usage,
    provider,
    skipping = false
  function parse(s) {
    s = s.trim().replace(/^data:\s*/, '')
    if (!s.startsWith('{')) return
    try {
      const j = JSON.parse(s)
      if (typeof j.provider === 'string') provider = j.provider.slice(0, 100)
      if (j.usage && typeof j.usage === 'object') usage = j.usage
    } catch {}
  }
  return new Transform({
    transform(chunk, enc, cb) {
      const parts = decoder.write(chunk).split('\n')
      for (let i = 0; i < parts.length; i++) {
        if (!skipping) line += parts[i]
        if (line.length > 2097152) {
          line = ''
          skipping = true
        }
        if (i < parts.length - 1) {
          if (!skipping) parse(line)
          line = ''
          skipping = false
        }
      }
      cb(null, chunk)
    },
    flush(cb) {
      if (!skipping) parse(line + decoder.end())
      try {
        onUsage(usage, provider)
      } catch {
        console.warn('[flash-router] 用量未能写入本机')
      }
      cb()
    },
  })
}
const num = (v) => (v == null || !Number.isFinite(+v) ? null : +v)
export function ledger(
  file = join(
    process.env.DSH_HOME || join(homedir(), '.dsh'),
    'profiles/web/flash-activity.sqlite',
  ),
) {
  let db,
    lastClean = 0
  function open() {
    if (db) return db
    const store = new DatabaseSync(file)
    if (file !== ':memory:') chmodSync(file, 0o600)
    store.exec(`PRAGMA busy_timeout=1500;
   CREATE TABLE IF NOT EXISTS events(t INTEGER,ref TEXT,model TEXT,provider TEXT,spend REAL,tokens INTEGER,input INTEGER,output INTEGER,reasoning INTEGER,cached INTEGER);
   CREATE INDEX IF NOT EXISTS events_time ON events(t);
   CREATE TABLE IF NOT EXISTS muted_sessions(session TEXT PRIMARY KEY);
   CREATE TABLE IF NOT EXISTS route_needs(scope TEXT PRIMARY KEY,t INTEGER,tools INTEGER,cap INTEGER);
   CREATE TABLE IF NOT EXISTS routing(scope TEXT PRIMARY KEY,tag TEXT,t INTEGER,input INTEGER,output INTEGER,cached INTEGER);
   CREATE TABLE IF NOT EXISTS funds(t INTEGER,ref TEXT,balance REAL,remaining REAL,PRIMARY KEY(t,ref));`)
    db = store
    return db
  }
  function clean(t) {
    if (t - lastClean < day) return
    for (const name of ['events', 'funds', 'routing', 'route_needs'])
      open()
        .prepare('DELETE FROM ' + name + ' WHERE t<?')
        .run(t - 366 * day)
    lastClean = t
  }
  return {
    close() {
      db?.close()
      db = null
    },
    mute(session) {
      open()
        .prepare('INSERT OR IGNORE INTO muted_sessions(session) VALUES(?)')
        .run(session)
    },
    isMuted(session) {
      return !!open()
        .prepare('SELECT 1 FROM muted_sessions WHERE session=?')
        .get(session)
    },
    rememberNeeds(scope, request) {
      if (!scope) return
      open()
        .prepare('INSERT OR REPLACE INTO route_needs VALUES(?,?,?,?)')
        .run(
          scope,
          Date.now(),
          request.tools?.length ? 1 : 0,
          request.max_tokens ?? request.max_completion_tokens ?? 0,
        )
    },
    needs(scope) {
      const r = open()
        .prepare('SELECT tools,cap FROM route_needs WHERE scope=?')
        .get(scope)
      return r ? { tools: r.tools ? [true] : [], max_tokens: r.cap } : {}
    },
    previous(scope) {
      return scope
        ? open().prepare('SELECT * FROM routing WHERE scope=?').get(scope)
        : undefined
    },
    reserve(scope, tag) {
      open()
        .prepare('INSERT OR IGNORE INTO routing(scope,tag,t) VALUES(?,?,?)')
        .run(scope, tag, Date.now())
      return this.previous(scope)
    },
    remember(scope, tag, u, t = Date.now()) {
      if (!scope) return
      // An ambiguous upstream provider cannot safely seed a later session lock.
      if (!tag) {
        open().prepare('DELETE FROM routing WHERE scope=?').run(scope)
        return
      }
      open()
        .prepare(
          'INSERT OR REPLACE INTO routing(scope,tag,t,input,output,cached) VALUES(?,?,?,?,?,?)',
        )
        .run(
          scope,
          tag,
          t,
          num(u?.prompt_tokens),
          num(u?.completion_tokens),
          num(u?.prompt_tokens_details?.cached_tokens),
        )
    },
    record(ref, model, u, provider, t = Date.now()) {
      clean(t)
      open()
        .prepare('INSERT INTO events VALUES(?,?,?,?,?,?,?,?,?,?)')
        .run(
          t,
          ref,
          model,
          provider || '未知供应商',
          num(u?.cost),
          num(u?.total_tokens),
          num(u?.prompt_tokens),
          num(u?.completion_tokens),
          num(u?.completion_tokens_details?.reasoning_tokens),
          num(u?.prompt_tokens_details?.cached_tokens),
        )
    },
    snapshot(k) {
      if (!k.ref || k.balance == null) return
      clean(k.at)
      open()
        .prepare('INSERT OR REPLACE INTO funds VALUES(?,?,?,?)')
        .run(
          Math.floor(k.at / minute) * minute,
          k.ref,
          k.balance,
          k.remaining ?? null,
        )
    },
    read(period, group, now = Date.now()) {
      const { unit, times } = buckets(period, now)
      const ref = selectedKey()
      if (!ref) return { times, unit, rows: [], funds: [] }
      const names = new Map((weights().keys || []).map((k) => [k.ref, k.name]))
      const field = { model: 'model', api_key_id: 'ref', provider: 'provider' }[
        group
      ]
      if (!['model', 'api_key_id', 'provider'].includes(group)) throw Error()
      const expr =
        unit === 'month'
          ? "unixepoch(t/1000,'unixepoch','start of month')*1000"
          : 't/' + periods[period][2] + '*' + periods[period][2]
      const all = group === 'api_key_id'
      const rows = open()
        .prepare(
          `SELECT ${expr} AS bucket,${field} AS label,sum(spend) spend,sum(tokens) tokens,count(*) requests,sum(input) input,sum(output) output,sum(reasoning) reasoning,sum(cached) cached,count(*)-count(spend) missingCost,count(*)-count(tokens) missingTokens FROM events WHERE t>=? ${all ? '' : 'AND ref=?'} GROUP BY bucket,label ORDER BY bucket`,
        )
        .all(times[0], ...(all ? [] : [ref]))
      if (all) for (const r of rows) r.label = names.get(r.label) || '未命名'
      const funds = open()
        .prepare(
          `SELECT ${expr} AS bucket,balance,remaining,max(t) at FROM funds WHERE t>=? AND ref=? GROUP BY bucket ORDER BY bucket`,
        )
        .all(times[0], ref)
      return { unit, times, rows, funds }
    },
  }
}
const fields = {
  spend: 'total_usage',
  tokens: 'tokens_total',
  requests: 'request_count',
  input: 'tokens_prompt',
  output: 'tokens_completion',
  reasoning: 'reasoning_tokens',
  cached: 'cached_tokens',
  credits: 'credits_usage',
  byok: 'byok_usage',
}
async function analytics(key, body) {
  const r = await fetch(
    'https://openrouter.ai/api/v1/analytics/' + (body ? 'query' : 'meta'),
    {
      method: body ? 'POST' : 'GET',
      headers: {
        authorization: 'Bearer ' + key,
        'Content-Type': 'application/json',
      },
      body: body ? JSON.stringify(body) : undefined,
      redirect: 'error',
      signal: AbortSignal.timeout(16000),
    },
  )
  if (!r.ok)
    throw Error(
      [401, 403].includes(r.status)
        ? '请检查管理密钥以及分析、密钥或成员读取权限。'
        : '官方分析查询失败（' + r.status + '），请缩短范围或更换分组。',
    )
  return (await r.json()).data
}
export function activityService(ctx) {
  const store = ledger()
  const sessions = new Map()
  const expire = setInterval(() => {
    for (const [k, v] of sessions) if (v.until < Date.now()) sessions.delete(k)
  }, minute).unref()
  ctx.on('dispose', () => {
    clearInterval(expire)
    sessions.clear()
    store.close()
  })
  async function activity({ op, period, group, session, secret }) {
    if (op === 'connect') {
      if (typeof secret !== 'string' || !secret.trim().startsWith('sk-or-'))
        throw Error('请输入管理密钥')
      const meta = await analytics(secret.trim())
      const id = randomUUID()
      sessions.set(id, {
        key: secret.trim(),
        meta,
        until: Date.now() + 3600000,
      })
      return { session: id }
    }
    if (op === 'disconnect') {
      sessions.delete(session)
      return {}
    }
    if (!session) return store.read(period, group)
    const auth = sessions.get(session)
    if (!auth || auth.until < Date.now())
      throw Error('连接已过期，请重新连接管理密钥。')
    const { times, unit } = buckets(period)
    const has = (kind, name) => auth.meta[kind]?.some((f) => f.name === name)
    if (
      !has('granularities', unit) ||
      !['model', 'api_key_id', 'user', 'provider'].includes(group) ||
      !has('dimensions', group)
    )
      throw Error('当前权限或接口不支持此时间粒度或分组。')
    const metrics = Object.values(fields).filter((m) => has('metrics', m))
    const result = await analytics(auth.key, {
      metrics,
      dimensions: [group],
      granularity: unit,
      time_range: {
        start: new Date(times[0]).toISOString(),
        end: new Date().toISOString(),
      },
      limit: 10000,
    })
    const rows = result.data.map((row) => {
      const bucket = Date.parse(row['date__' + unit] ?? row.date)
      if (!Number.isFinite(bucket))
        throw Error('官方时间格式发生变化，无法显示趋势')
      return {
        bucket,
        label: String(row[group] ?? '未分类').replace(/sk-or-\S+/g, '已隐藏'),
        ...Object.fromEntries(
          Object.entries(fields).map(([k, v]) => [k, num(row[v])]),
        ),
      }
    })
    return {
      times,
      unit,
      rows,
      funds: [],
      partial: !!result.metadata?.truncated || !!result.warnings?.length,
    }
  }
  return { store, activity }
}
