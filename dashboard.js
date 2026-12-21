import { scopeFor, sessionDigest, priceNote } from './strategy.js'
import { selectedKey, keyAction } from './keys.js'
import { performanceData, spot } from './market.js'
import { model, catalog, ranked, weights, saveWeights, appName } from './prices.js'
export function dashboard(ctx, publish, history) {
  async function keyInfo(action) {
    const result = await keyAction(ctx, action, publish)
    try {
      history.store.snapshot(result)
    } catch {
      result.historyError = true
    }
    return result
  }
  let fx,
    fxChecked = 0,
    fxJob,
    models = [],
    reasoning = new Map(),
    modelsTime = 0,
    modelJob
  const state = (id) => ({ id, list: [], updated: 0, stats: {}, statsTime: 0 })
  let current = state(weights().model || model)
  async function refresh(s = current, force = false) {
    if (!force && Date.now() - s.updated < 30000) return
    s.pending ??= catalog(s.id)
      .then((list) => {
        s.list = list
        s.updated = Date.now()
        if (s === current) publish()
      })
      .finally(() => (s.pending = null))
    await s.pending
  }
  async function tick(force = false) {
    if (force || Date.now() - fxChecked >= 29000) {
      fxJob ??= spot()
        .then((v) => {
          fx = v
          fxChecked = Date.now()
          publish()
        })
        .catch(() => {})
        .finally(() => (fxJob = null))
    }
    void directory(force).catch(() => {})
    await Promise.all([fxJob, refresh(current, force).catch(() => {})])
  }
  function perf(s, force) {
    if (!force && Date.now() - s.statsTime < 60000) return
    s.perfJob ??= performanceData(s.id)
      .then((data) => {
        s.stats = data
        s.statsTime = Date.now()
      })
      .catch(() => {})
      .finally(() => (s.perfJob = null))
    return s.perfJob
  }
  async function directory(force = false) {
    if (!force && Date.now() - modelsTime < 900000) return
    modelJob ??= fetch('https://openrouter.ai/api/v1/models', {
      signal: AbortSignal.timeout(10000),
    })
      .then((r) => r.json())
      .then(({ data }) => {
        if (!Array.isArray(data) || !data.length) throw Error('模型目录不可用')
        reasoning = new Map(data.map((m) => [m.id, m.reasoning]))
        models = data
          .filter(
            (m) =>
              m.architecture?.input_modalities?.includes('text') &&
              m.architecture?.output_modalities?.includes('text') &&
              !m.id.endsWith(':batch') &&
              m.id.includes('/'),
          )
          .map(({ id, name }) => ({ id, name }))
        modelsTime = Date.now()
        publish()
      })
      .finally(() => (modelJob = null))
    await modelJob
  }
  ctx.effect(() =>
    ctx.webServer.register({
      kind: 'exact',
      auth: 'required',
      path: '/flash-router/market',
      handler: async (req, res, peer) => {
        function send(code, obj) {
          res
            .writeHead(code, {
              'Content-Type': 'application/json',
              'Cache-Control': 'no-store',
            })
            .end(JSON.stringify(obj))
        }
        if (peer?.principal.kind !== 'owner')
          return send(403, { error: '仅限本机所有者' })
        try {
          if (req.method === 'POST') {
            if (
              req.headers['x-flash-router'] !== '1' ||
              req.headers['sec-fetch-site'] === 'cross-site'
            )
              return send(403, { error: '请求来源无效' })
            let body = ''
            req.setEncoding('utf8')
            for await (const part of req) {
              body += part
              if (body.length > 2048) throw Error()
            }
            if (req.headers['x-flash-view'] === 'app-name') {
              const value = JSON.parse(body).appName
              if (typeof value !== 'string') return send(400, { error: '请输入应用名称' })
              let name
              try {
                name = appName(value)
              } catch (e) {
                return send(400, { error: e.message })
              }
              saveWeights({ ...weights(), appName: name })
              return send(200, { appName: name })
            }
            if (req.headers['x-flash-view'] === 'price-note') {
              const { sessionId, selected, dismiss } = JSON.parse(body)
              if (
                typeof sessionId !== 'string' ||
                !sessionId.length ||
                typeof selected !== 'string'
              )
                return send(400, {})
              const session = sessionDigest(sessionId),
                store = history.store
              if (dismiss === true) store.mute(session)
              if (store.isMuted(session)) return send(200, { muted: true })
              const ref = selectedKey(),
                { id, list, updated } = current
              if (!ref || !fx || Date.now() - updated > 65000)
                return send(200, { note: null })
              const scope = scopeFor(session, ref, id),
                w = weights()
              const note = priceNote({
                rows: ranked(list, w, fx.rates.CNY),
                w,
                id,
                selected,
                previous: store.previous(scope),
                request: store.needs(scope),
              })
              return send(200, { note })
            }
            if (req.headers['x-flash-view'] === 'activity') {
              try {
                return send(200, await history.activity(JSON.parse(body)))
              } catch (e) {
                return send(400, {
                  error: /^(请|官方|当前|连接)/.test(e.message)
                    ? e.message
                    : '趋势数据暂时不可用，请重试。',
                })
              }
            }
            if (req.headers['x-flash-view'] === 'keys') {
              try {
                return send(200, await keyInfo(JSON.parse(body)))
              } catch {
                return send(400, {
                  error: '密钥验证或保存失败，请检查密钥和名称',
                })
              }
            }
            const {
              input,
              hit,
              pin,
              model: id,
              strategy = weights().strategy || 'smart',
            } = JSON.parse(body)
            if (!['smart', 'session', 'price'].includes(strategy)) throw Error()
            const previous = current
            if (
              id !== current.id &&
              id !== model &&
              !models.some((m) => m.id === id)
            )
              throw Error()
            const s = id === current.id ? current : state(id)
            await refresh(s)
            const valid = ranked(s.list, { input, hit }).filter(
              (e) => e.active && (!pin || e.tag === pin),
            )
            if (!valid.length || previous !== current)
              return send(409, { error: '模型或端点不可用，请刷新后重试' })
            saveWeights({ ...weights(), input, hit, pin, strategy, model: id })
            current = s
            publish()
            void perf(s, false)
          } else if (req.method === 'GET') {
            const force = req.headers['x-flash-refresh'] === '1'
            const mode = req.headers['x-flash-view']
            if (mode === 'keys') return send(200, await keyInfo(null))
            if (mode === 'models') {
              await directory()
              return send(200, models)
            }
            if (mode === 'performance') await perf(current, force)
            else await tick(force)
          } else return send(405, {})
          const { id, list, updated, stats, statsTime } = current,
            w = weights()
          const info = new Map(list.map((e) => [e.tag, e]))
          const rows = ranked(list, w, fx?.rates.CNY ?? 1).map((r) => {
            const e = info.get(r.tag)
            const v = {
              ...r,
              up5: e.uptime_last_5m,
              up30: e.uptime_last_30m,
              up24: e.uptime_last_1d,
              quant: e.quantization,
              tier: e.service_tier,
              cache: e.supports_implicit_caching,
              provider: e.provider_name,
              ...stats[r.tag],
            }
            if (!fx)
              Object.assign(v, {
                prompt: null,
                read: null,
                output: null,
                cost: null,
              })
            return v
          })
          send(200, {
            rows,
            updated,
            fx,
            fxChecked,
            statsTime,
            w: {
              appName: appName(w.appName),
              strategy: w.strategy || 'smart',
              input: w.input,
              hit: w.hit,
              pin: w.pin || '',
              model: id,
            },
          })
        } catch {
          send(400, { error: '请求失败，请检查模型、计价比例和端点状态' })
        }
      },
    }),
  )
  return {
    tick,
    reasoningFor: (id) => reasoning.get(id),
    rate: () => fx,
    state: () => current,
    refresh,
  }
}
