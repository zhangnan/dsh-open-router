import { reasoningProfile } from './reasoning.js'
import { attachSession, scopeFor, plan, candidates } from './strategy.js'
import { activityService, usageTap } from './activity.js'
import { createServer } from 'node:http'
import { randomUUID } from 'node:crypto'
import { pipeline } from 'node:stream/promises'
import { model, ranked, weights, appName } from './prices.js'
import { dashboard } from './dashboard.js'
export const name = 'flash-router'
export const inject = ['piAiProviders', 'credentials', 'webServer']
import { selectedKey } from './keys.js'

export function attributionHeaders(value) {
  return {
    'HTTP-Referer': 'http://localhost',
    // Fetch accepts byte strings. Preserve UTF-8 bytes for Chinese names.
    'X-OpenRouter-Title': Buffer.from(appName(value)).toString('latin1'),
  }
}

export function route(body, rows, selected = model) {
  const model = selected,
    prefix = model + '@'
  const auto = body.model === model
  if (!auto && !body.model?.startsWith(prefix)) throw Error('未知模型')
  const tag = auto ? null : body.model.slice(prefix.length)
  const eligible = candidates(rows, body).filter((r) => auto || r.tag === tag)
  if (!eligible.length) throw Error('指定端点不可用或不支持请求参数')
  const order = eligible.map((r) => r.tag)
  // Prefix matches also include descendants. Exclude siblings of the selected route.
  const ignore = rows
    .filter(
      (r) =>
        !order.includes(r.tag) && order.some((t) => r.tag.startsWith(t + '/')),
    )
    .map((r) => r.tag)
  return {
    ...body,
    model,
    provider: {
      ...(auto ? { sort: 'price' } : { order, allow_fallbacks: false }),
      only: order,
      ...(ignore.length ? { ignore } : {}),
    },
  }
}
function profile(url, rows, w, fx, selected, modelName, metadata) {
  const { efforts, defaultLevel } = reasoningProfile(selected, metadata)
  const prefix = selected + '@'
  const active = rows.filter((r) => r.active)
  const windowSize = Math.min(...active.map((r) => r.context || 8192), 1048576)
  const cap = Math.min(...active.map((r) => r.limit || 32768), 32768)
  const entry = (id, name, contextWindow = 1048576, maxTokens = 32768) => ({
    id,
    name,
    contextWindow,
    maxTokens,
    input: ['text'],
    reasoningEfforts: efforts,
  })
  const best = rows.find((r) => r.active && (!w.pin || r.tag === w.pin))
  const price = (r) =>
    fx ? '¥' + (r.cost * fx.rates.CNY).toFixed(4) + '/M' : '汇率待更新'
  const label = (r) => r.tag + ' · ' + price(r)
  const title = best
    ? price(best) + ' · ' + best.tag
    : w.pin
      ? w.pin + ' 不可用'
      : '更新中'
  return {
    displayName: 'OpenRouter · ' + modelName,
    api: 'openai-completions',
    baseURL: url,
    apiKeyEnv: selectedKey(),
    ...(defaultLevel ? { reasoning: defaultLevel } : {}),
    compat: {
      thinkingFormat: 'openrouter',
      supportsStore: false,
      supportsDeveloperRole: false,
      supportsUsageInStreaming: true,
      maxTokensField: 'max_tokens',
    },
    models: [
      entry(selected, title, windowSize, cap),
      ...rows
        .filter((r) => r.active)
        .map((r) =>
          entry(
            prefix + r.tag,
            label(r),
            r.context,
            Math.min(32768, r.limit || 32768),
          ),
        ),
    ],
  }
}
export async function apply(ctx) {
  const path = '/' + randomUUID() + '/v1'
  let registration, last
  function publish() {
    if (closed || !selectedKey()) return
    const fx = ui.rate()
    const w = weights()
    const { list, id } = ui.state()
    const modelName =
      list[0]?.model_name?.trim() ||
      (id === model ? 'DeepSeek: DeepSeek V4.1 Flash 1214' : id)
    const next = profile(
      url,
      ranked(list, w),
      w,
      fx,
      id,
      modelName,
      ui.reasoningFor(id),
    )
    const sig = JSON.stringify(next)
    if (!registration)
      registration = ctx.piAiProviders.register('openrouter', next)
    else if (sig !== last) registration.replace(next)
    if (sig !== last) ctx.emit('llm/models-updated', 'openrouter')
    last = sig
  }
  const server = createServer(async (req, res) => {
    const stop = new AbortController()
    res.on('close', () => stop.abort())
    try {
      if (
        req.method !== 'POST' ||
        req.url !== path + '/chat/completions' ||
        req.headers.origin
      )
        return res.writeHead(404).end()
      const ref = selectedKey()
      if (!ref) return res.writeHead(401).end()
      const key = (await ctx.credentials.resolve(ref))?.value
      if (!key || req.headers.authorization !== 'Bearer ' + key)
        return res.writeHead(401).end()
      const chunks = []
      let size = 0
      for await (const part of req) {
        if ((size += part.length) > 64000000) return res.writeHead(413).end()
        chunks.push(part)
      }
      const s = ui.state()
      await ui.refresh(s)
      if (s !== ui.state()) return res.writeHead(409).end()
      const { id: model, list } = s,
        prefix = model + '@'
      const request = JSON.parse(Buffer.concat(chunks))
      const w = weights()
      if (request.model === model && w.pin) request.model = prefix + w.pin
      const auto = request.model === model
      const session = req.headers['x-dsh-route-session']
      const scope = auto ? scopeFor(session, ref, model) : null
      const rows = ranked(list, w)
      const available = candidates(rows, request)
      const locked = auto && w.strategy === 'session'
      const store = history.store
      let previous = store.previous(scope)
      if (locked && scope && !previous && available.length)
        previous = store.reserve(scope, available[0].tag)
      const choices = auto
        ? plan(available, w, previous)
        : available.filter((r) => request.model === prefix + r.tag)
      if (!choices.length) {
        const message = locked
          ? '会话锁定的端点不可用或不支持当前请求，请在 OpenRouter 路由中切换策略。'
          : '没有可用端点支持当前请求。'
        return res
          .writeHead(400, { 'content-type': 'application/json' })
          .end(JSON.stringify({ error: { message } }))
      }
      let upstream, tag
      // Price mode delegates ordering and retries to OpenRouter in one request.
      const byPrice = auto && w.strategy === 'price'
      const attempts = byPrice ? [request] : choices.map((r) => ({
        ...request, model: prefix + r.tag,
      }))
      for (const attempt of attempts) {
        tag = byPrice ? undefined : attempt.model.slice(prefix.length)
        const body = route(attempt, rows, model)
        if (body.stream)
          body.stream_options = { ...body.stream_options, include_usage: true }
        upstream = await fetch(
          'https://openrouter.ai/api/v1/chat/completions',
          {
            method: 'POST',
            headers: {
              ...attributionHeaders(w.appName),
              authorization: 'Bearer ' + key,
              'content-type': 'application/json',
            },
            body: JSON.stringify(body),
            signal: stop.signal,
            redirect: 'error',
          },
        )
        if (
          ![404, 429, 502, 503, 504].includes(upstream.status) ||
          attempt === attempts.at(-1)
        )
          break
        await upstream.body?.cancel()
      }
      res.writeHead(upstream.status, {
        'content-type':
          upstream.headers.get('content-type') || 'application/json',
      })
      if (upstream.ok)
        await pipeline(
          upstream.body,
          usageTap((u, p) => {
            if (byPrice && p) {
              const matches = list.filter((e) =>
                (e.provider_name === p || e.tag === p) &&
                available.some((r) => r.tag === e.tag),
              )
              if (matches.length === 1) tag = matches[0].tag
            }
            store.remember(scope, tag, u)
            store.rememberNeeds(scopeFor(session, ref, model), request)
            store.record(ref, model, u, p || tag || 'OpenRouter')
          }),
          res,
        )
      else await pipeline(upstream.body, res)
    } catch (err) {
      if (res.headersSent) return res.destroy()
      res.writeHead(503, { 'content-type': 'application/json' }).end(
        JSON.stringify({
          error: {
            message: 'OpenRouter 报价刷新失败、配置无效或所选端点不可用',
          },
        }),
      )
    }
  })
  await new Promise((ok, fail) =>
    server.once('error', fail).listen(0, '127.0.0.1', ok),
  )
  const url = 'http://127.0.0.1:' + server.address().port + path
  let closed = false
  ctx.on('dispose', () => {
    closed = true
    clearInterval(timer)
    server.close()
    server.closeAllConnections()
  })
  attachSession(ctx, url)
  const history = activityService(ctx)
  const ui = dashboard(ctx, publish, history)
  const timer = setInterval(() => void ui.tick(), 30500).unref()
  publish()
  void ui.tick()
}
