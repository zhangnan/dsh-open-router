const React = require('react')
const { useEffect, useState, useRef } = React
const initial = 'deepseek/deepseek-v4.1-flash-1214'
const currency = (v) => (Number.isFinite(v) ? '¥' + v.toFixed(4) : '—')
const clock = (t) =>
  t
    ? new Date(t).toLocaleTimeString('zh-CN', {
        hour12: false,
        timeZone: 'Asia/Shanghai',
      })
    : '—'
const date = (t) =>
  t ? new Date(t).toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' }) : '—'
async function api(view = '', data, force = false) {
  const r = await fetch('/flash-router/market', {
    method: data ? 'POST' : 'GET',
    keepalive: view === 'price-note' && data?.dismiss === true,
    cache: 'no-store',
    headers: {
      'X-Flash-Router': '1',
      'X-Flash-View': view,
      'X-Flash-Refresh': force ? '1' : '0',
      'Content-Type': 'application/json',
    },
    body: data ? JSON.stringify(data) : undefined,
  })
  const result = await r.json()
  if (!r.ok) throw Error(result.error || '请求失败')
  return result
}
const tabs = {
  报价: [
    ['prompt', '输入'],
    ['read', '缓存读'],
    ['output', '输出'],
  ],
  性能: [
    ['lat', 'P50 ms'],
    ['tail', 'P95 ms'],
    ['speed', 'tok/s'],
    ['count', '请求数'],
  ],
  可用率: [
    ['up5', '5 分钟'],
    ['up30', '30 分钟'],
    ['up24', '24 小时'],
  ],
  规格: [
    ['quant', '量化'],
    ['context', '上下文'],
    ['limit', '输出上限'],
    ['tools', '工具'],
  ],
}
function Panel() {
  const [expanded, expand] = useState(false)
  const [data, set] = useState(),
    [keys, K] = useState(),
    [models, M] = useState([]),
    [q, Q] = useState(''),
    [show, S] = useState(false),
    [draft, D] = useState(),
    [nameDraft, setNameDraft] = useState(),
    [tab, T] = useState('报价'),
    [sort, O] = useState(['cost', 1]),
    [msg, N] = useState(''),
    [busy, B] = useState(false),
    [filter, F] = useState(''),
    [adding, A] = useState(false),
    [err, E] = useState(''),
    [now, Time] = useState(Date.now())
  const revision = useRef(0),
    pending = useRef(false)
  async function load(force = false) {
    if (pending.current && !force) return
    pending.current = true
    const rev = revision.current
    if (force) B(true)
    try {
      const d = await api('', null, force)
      if (rev !== revision.current) return
      set(d)
      E('')
      Time(Date.now())
      const p = await api('performance', null, force)
      if (rev === revision.current) set(p)
    } catch {
      E('行情暂时无法更新，请重试')
    } finally {
      pending.current = false
      if (force) B(false)
    }
  }
  async function account(action) {
    const rev = action ? ++revision.current : revision.current
    if (action) {
      B(true)
      N('正在验证密钥…')
    }
    try {
      const v = await api('keys', action)
      if (rev === revision.current) K(v)
      if (action) {
        N('密钥已更新，下次请求生效')
        A(false)
        load()
      }
    } catch (e) {
      if (action) N(e.message)
      else K(null)
    } finally {
      if (action) B(false)
    }
  }
  useEffect(() => {
    load()
    account()
    api('models')
      .then(M)
      .catch(() => N('模型目录加载失败，请刷新'))
    const timer = setInterval(() => {
      if (!document.hidden) {
        load()
        account()
      }
    }, 30000)
    const time = setInterval(() => Time(Date.now()), 5000)
    return () => {
      clearInterval(timer)
      clearInterval(time)
      revision.current++
    }
  }, [])
  async function saveName(e) {
    e.preventDefault()
    if (busy || nameDraft == null) return
    B(true)
    revision.current++
    try {
      const { appName } = await api('app-name', { appName: nameDraft })
      revision.current++
      set((d) => ({ ...d, w: { ...d.w, appName } }))
      setNameDraft(undefined)
      N('应用名称已保存，下次请求生效')
    } catch (e) {
      N(e.message)
    } finally {
      B(false)
    }
  }
  async function save(patch) {
    B(true)
    N('正在更新…')
    revision.current++
    try {
      const d = await api('', { ...data.w, ...patch })
      set(d)
      D(null)
      S(false)
      Q('')
      F('')
      N('已生效 · 下次请求使用新设置')
      B(false)
      load()
    } catch (e) {
      N(e.message)
      B(false)
    }
  }
  if (!data)
    return (
      <section className="orx">
        {err || '正在获取 OpenRouter 行情…'}
        {err && <button onClick={() => load(true)}>重试</button>}
      </section>
    )
  const { w, fx, rows, updated, statsTime } = data
  const modes = { smart: '智能省钱', session: '会话锁定', price: '实时最低价' }
  const chosen =
    models.find((m) => m.id === w.model)?.name ||
    (w.model === initial ? 'DeepSeek: DeepSeek V4.1 Flash 1214' : w.model)
  const rate = fx?.rates.CNY
  const money = (v) => (v == null || !rate ? '—' : currency(v * rate))
  const candidates = rows.filter((r) => r.active)
  const best = candidates[0],
    active = w.pin ? candidates.find((r) => r.tag === w.pin) : best
  const isDS = /^~?deepseek\//.test(w.model)
  const kind =
    isDS && w.model.includes('-flash')
      ? 'Flash'
      : isDS && w.model.includes('-pro')
        ? 'Pro'
        : null
  const official =
    kind === 'Flash'
      ? { name: 'V4.1 Flash 1214', id: initial, miss: 1, hit: 0.02, out: 4 }
      : kind === 'Pro'
        ? {
            name: 'V4 Pro 0813',
            id: 'deepseek/deepseek-v4-pro-0813',
            miss: 4.5,
            hit: 0.15,
            out: 13.5,
          }
        : null
  const ds = official
    ? (w.input / 100) *
        (official.miss * (1 - w.hit / 100) + (official.hit * w.hit) / 100) +
      (1 - w.input / 100) * official.out
    : 0
  const columns = [['cost', '综合价'], ...tabs[tab]]
  const [field, dir] = sort
  const val = (r, k) =>
    k === 'tools' ? (r.params?.includes('tools') ? '支持' : '—') : r[k]
  const visible = rows
    .filter((r) =>
      (r.tag + ' ' + r.provider).toLowerCase().includes(filter.toLowerCase()),
    )
    .sort((a, b) => {
      const x = val(a, field),
        y = val(b, field)
      return x == null
        ? 1
        : y == null
          ? -1
          : dir * (typeof x === 'string' ? x.localeCompare(y) : x - y)
    })
  const fmt = (r, k) => {
    const x = val(r, k)
    return x == null
      ? '—'
      : k === 'cost' || tab === '报价'
        ? currency(x)
        : k.startsWith('up')
          ? Number(x).toFixed(2) + '%'
          : typeof x === 'number'
            ? Math.round(x).toLocaleString('en-US')
            : x
  }
  const values = draft || w
  const card = (label, v, sub) => (
    <div className="orcard">
      <small>{label}</small>
      <strong>{v}</strong>
      {sub && <small>{sub}</small>}
    </div>
  )
  return (
    <section className="orx">
      <div className="orline">
        <b style={{ fontSize: 18 }}>OpenRouter 路由</b>
        <button
          disabled={busy}
          onClick={() => {
            load(true)
            account()
            if (!models.length)
              api('models')
                .then(M)
                .catch(() => {})
          }}
        >
          {busy ? '更新中…' : '↻ 刷新'}
        </button>
      </div>
      <div className="ormeta">
        行情 {clock(updated)} · 30 秒自动刷新 ·{' '}
        {fx
          ? 'USD/CNY ' + rate.toFixed(5) + ' · ' + fx.date + ' 北京时间'
          : '汇率暂不可用'}
      </div>
      {(err ||
        !updated ||
        now - updated > 75000 ||
        !fx ||
        now - fx.time > 300000 ||
        now - data.fxChecked > 75000) && (
        <div className="orwarn">
          {err || '报价或汇率延迟，休市时沿用最近行情。请核对时间。'}
        </div>
      )}
      <button className="orwide" onClick={() => S(!show)}>
        <b>{chosen}</b>
        <span>切换模型 ▾</span>
      </button>
      {show && (
        <div className="orbox">
          <input
            autoFocus
            value={q}
            onChange={(e) => Q(e.target.value)}
            placeholder={'搜索 ' + models.length + ' 个文本模型或模型 ID'}
          />
          <div style={{ maxHeight: 195, overflow: 'auto' }}>
            {[
              {
                name: '默认 · DeepSeek: DeepSeek V4.1 Flash 1214',
                id: initial,
              },
              ...models.filter((m) => m.id !== initial),
            ]
              .filter((m) =>
                (m.name + ' ' + m.id).toLowerCase().includes(q.toLowerCase()),
              )
              .map((m) => (
                <button
                  className="oritem"
                  disabled={busy}
                  key={m.id}
                  onClick={() => save({ model: m.id, pin: '' })}
                >
                  {m.name}
                  <small>{m.id}</small>
                </button>
              ))}
          </div>
          <small>
            切换会更新此插件在会话中的模型列表，清除手动锁定。原会话请重新选模型。
          </small>
        </div>
      )}
      {isDS && (
        <div className="orofficial">
          <div className="orline">
            <b>DeepSeek 官方{official ? ' · ' + official.name : ''}</b>
            <a
              href="https://api-docs.deepseek.com/zh-cn/quick_start/pricing"
              target="_blank"
              rel="noreferrer"
            >
              元 / 百万 token ↗
            </a>
          </div>
          {official ? (
            <>
              {w.model !== official.id && (
                <small>当前型号无独立官方报价，下表仅供同系列参考。</small>
              )}
              <table>
                <thead>
                  <tr>
                    <th>时段</th>
                    <th>输入未命中</th>
                    <th>缓存命中</th>
                    <th>输出</th>
                    <th>综合价</th>
                  </tr>
                </thead>
                <tbody>
                  {[1, 2].map((n) => (
                    <tr key={n}>
                      <td>{n === 1 ? '空闲' : '高峰'}</td>
                      {[official.miss, official.hit, official.out].map(
                        (v, i) => (
                          <td key={i}>¥{(v * n).toFixed(2)}</td>
                        ),
                      )}
                      <td>
                        <b>{currency(ds * n)}</b>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <small>
                北京时间工作日 09–12 点、14–18
                点为高峰，中国法定节假日除外。价格核对于 2026-12-15。
              </small>
            </>
          ) : (
            <small>暂无同款官方报价</small>
          )}
        </div>
      )}
      <div className="orpolicy">
        <div className="orline">
          <b>路由策略</b>
          <div className="orchoices">
            {Object.entries(modes).map(([key, label]) => (
              <button
                key={key}
                disabled={busy}
                aria-pressed={!w.pin && w.strategy === key}
                onClick={() => save({ strategy: key, pin: '' })}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <small>
          {w.pin
            ? '手动锁定至 ' + w.pin + '。选择上方策略可解除。'
            : w.strategy === 'session'
              ? '每个会话沿用上次自动路由的端点，新会话按报价选择。锁定端点不可用时暂停，切换策略可解除。'
              : w.strategy === 'price'
                ? '由 OpenRouter 按价格从低到高尝试可用端点。面板按配置比例估算，实际选择可能不同。'
                : '根据上一轮用量估算缓存收益。切换端点按无缓存计，预计节省超过 5% 才切换。'}
        </small>
        <small>
          策略适用于所有会话的主模型选项。参考价按配置比例计算，单独指定的端点优先。
        </small>
      </div>
      <div className="orgrid">
        {card(
          w.pin ? '手动锁定' : '最低参考价',
          currency(active?.cost),
          active?.tag || '暂无可用端点',
        )}
        {card('可用端点', candidates.length + ' / ' + rows.length)}
        {card(
          '最低输入价',
          currency(
            candidates.length && fx
              ? Math.min(...candidates.map((r) => r.prompt))
              : null,
          ),
          '未命中 · 元 / 百万 token',
        )}
      </div>
      <details onToggle={(e) => expand(e.currentTarget.open)}>
        <summary>
          密钥与余额 ·{' '}
          {keys === undefined
            ? '读取中'
            : keys?.ref
              ? '已配置'
              : keys
                ? '未配置，点击添加'
                : '读取失败'}
        </summary>
        <div className="orbox">
          <div className="orline">
            {!!keys?.keys.length && (
              <select
                aria-label="选择密钥"
                disabled={busy}
                value={keys?.ref || ''}
                onChange={(e) => account({ ref: e.target.value })}
              >
                {keys?.keys.map((k) => (
                  <option key={k.ref} value={k.ref}>
                    {k.name} · •••• {k.suffix || '未配置'}
                  </option>
                ))}
              </select>
            )}
            <button onClick={() => A(!adding)}>
              {adding ? '取消' : '+ 添加密钥'}
            </button>
          </div>
          {adding && (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                const f = e.currentTarget
                account({
                  name: f.elements.alias.value,
                  secret: f.elements.secret.value,
                })
                f.elements.secret.value = ''
              }}
            >
              <input
                name="alias"
                placeholder="密钥别名"
                maxLength="32"
                required
              />
              <input
                name="secret"
                type="password"
                autoComplete="new-password"
                placeholder="OpenRouter API Key"
                required
              />
              <button disabled={busy} className="orprimary">
                验证并启用
              </button>
            </form>
          )}
          {keys?.valid ? (
            <>
              <div className="orgrid">
                {card('账户余额', money(keys.balance))}
                {card(
                  '密钥限额',
                  keys.limit == null ? '未设限额' : money(keys.limit),
                )}
                {card(
                  '密钥剩余',
                  keys.remaining == null ? '未设限额' : money(keys.remaining),
                )}
                {card('今日用量', money(keys.daily))}
                {card('本周用量', money(keys.weekly))}
                {card('本月用量', money(keys.monthly))}
              </div>
              <small>
                累计 {money(keys.usage)} · 有效预算剩余 {money(keys.budget)} ·
                重置周期{' '}
                {{ daily: '每日', weekly: '每周', monthly: '每月' }[
                  keys.reset
                ] || '未设置'}{' '}
                · 下次重置 {date(keys.resets)} · 到期{' '}
                {keys.expires ? date(keys.expires) : '未设置'} ·
                免费请求今日剩余 {keys.free?.remaining ?? '—'} · 更新于{' '}
                {clock(keys.at)}
              </small>
            </>
          ) : (
            <small>
              {keys === undefined
                ? '正在读取额度…'
                : keys && !keys.ref
                  ? '无需密钥即可查看行情。添加并验证密钥后即可在会话中使用路由。'
                  : '密钥或账户暂不可用'}
            </small>
          )}
          {expanded && (
            <Trends key={keys?.ref || 'empty'} rate={rate} account={keys} />
          )}
        </div>
      </details>
      <details>
        <summary>应用名称　{w.appName}</summary>
        <form className="orbox" onSubmit={saveName}>
          <div className="orline">
            <input
              aria-label="应用名称"
              style={{ flex: 1, minWidth: 0 }}
              placeholder="DSH"
              maxLength={100}
              disabled={busy}
              value={nameDraft ?? w.appName}
              onChange={(e) => setNameDraft(e.target.value)}
            />
            <button type="submit" disabled={busy || nameDraft == null}>保存名称</button>
          </div>
          <small>随对话请求发送给 OpenRouter。清空后保存可恢复默认名称 DSH。</small>
        </form>
      </details>
      <details>
        <summary>计价参数与路由　{w.pin || modes[w.strategy]}</summary>
        <div className="orbox">
          <div className="orline">
            {[
              ['input', '输入占比'],
              ['hit', '输入缓存命中率'],
            ].map(([k, label]) => (
              <label key={k}>
                {label}{' '}
                <input
                  aria-label={label}
                  type="number"
                  min="0"
                  max="100"
                  value={values[k]}
                  onChange={(e) => D({ ...values, [k]: e.target.value })}
                />
                %
              </label>
            ))}
            <button
              disabled={
                busy || !draft || values.input === '' || values.hit === ''
              }
              onClick={() => save({ input: +values.input, hit: +values.hit })}
            >
              应用
            </button>
          </div>
          <small>
            综合价按输入、缓存读与输出占比加权。智能省钱首轮使用这里的比例，后续优先参考实际用量。
          </small>
        </div>
      </details>
      {msg && (
        <div role="status" className="ormeta">
          {msg}
        </div>
      )}
      <div className="orline orbar">
        <div>
          {Object.keys(tabs).map((t) => (
            <button
              key={t}
              aria-pressed={tab === t}
              onClick={() => {
                T(t)
                if (field !== 'cost' && field !== 'tag') O(['cost', 1])
              }}
            >
              {t}
            </button>
          ))}
        </div>
        <input
          placeholder={'搜索 ' + rows.length + ' 个端点'}
          value={filter}
          onChange={(e) => F(e.target.value)}
        />
      </div>
      <div className="orline">
        <small>
          {tab !== '报价' && '综合价按元 / 百万 token 计 · '}
          {tab === '性能'
            ? '近 30 分钟 · 延迟与中位吞吐 · ' +
              clock(statsTime) +
              (now - statsTime > 120000 ? '（数据延迟或缺失）' : '')
            : tab === '报价'
              ? '人民币 / 百万 token · 点击列名排序'
              : tab === '规格'
                ? '上下文与输出上限单位为 token'
                : '各时间段请求成功率'}
        </small>
        <button disabled={!w.pin || busy} onClick={() => save({ pin: '' })}>
          {w.pin ? '解除手动锁定' : modes[w.strategy]}
        </button>
      </div>
      <div className="ortable">
        <table>
          <thead>
            <tr>
              {[['tag', '供应商'], ...columns].map(([k, l]) => (
                <th key={k}>
                  <button onClick={() => O([k, k === field ? -dir : 1])}>
                    {l}
                    {field === k ? (dir > 0 ? ' ↑' : ' ↓') : ''}
                  </button>
                </th>
              ))}
              <th>路由</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((r) => (
              <tr key={r.tag} className={active === r ? 'oractive' : ''}>
                <td title={r.provider}>
                  {r.tag}
                  {!r.active && ' · 不可用'}
                </td>
                {columns.map(([k]) => (
                  <td key={k}>{fmt(r, k)}</td>
                ))}
                <td>
                  <button
                    disabled={busy || !r.active}
                    onClick={() => save({ pin: w.pin === r.tag ? '' : r.tag })}
                  >
                    {w.pin === r.tag ? '解锁' : '锁定'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!visible.length && <p>暂无匹配的端点</p>}
      </div>
      <small>
        价格取自
        OpenRouter，按新浪财经在岸美元兑人民币买卖均价换算，不含充值手续费。性能取自模型页，缺失值显示为
        —。
      </small>
    </section>
  )
}
function RouteIcon({ size = 18 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3 12h4c5 0 4-7 9-7h5m-4-3 4 3-4 3M7 12c5 0 4 7 9 7h5m-4-3 4 3-4 3" />
    </svg>
  )
}
function MarketPage() {
  return (
    <main className="or-market-page">
      <Panel />
    </main>
  )
}
function PriceDock({ session, routeSession, directory, openRoutes }) {
  const state = React.useSyncExternalStore(
    (fn) => directory.subscribe(fn),
    () => directory.getSnapshot(),
  )
  const selected =
    state.current?.provider === 'openrouter' ? state.current.model : null
  if (!selected || session.blank || session.running || session.removed)
    return null
  return (
    <PriceNote
      key={JSON.stringify([routeSession, selected])}
      sessionId={routeSession}
      selected={selected}
      catalog={state.groups}
      openRoutes={openRoutes}
    />
  )
}
const dismissed = new Set()
function PriceNote({ sessionId, selected, catalog, openRoutes }) {
  const [note, setNote] = useState(null)
  const [muted, setMuted] = useState(() => dismissed.has(sessionId))
  useEffect(() => {
    if (muted || dismissed.has(sessionId)) return
    let live = true,
      checking = false
    const check = async () => {
      if (document.hidden || checking) return
      checking = true
      try {
        const result = await api('price-note', { sessionId, selected })
        if (!live) return
        if (result.muted) {
          dismissed.add(sessionId)
          setMuted(true)
        } else setNote(result.note)
      } catch {
        if (live) setNote(null)
      } finally {
        checking = false
      }
    }
    check()
    const timer = setInterval(check, 30000)
    document.addEventListener('visibilitychange', check)
    return () => {
      live = false
      clearInterval(timer)
      document.removeEventListener('visibilitychange', check)
    }
  }, [sessionId, selected, catalog, muted])
  if (!note || muted || dismissed.has(sessionId)) return null
  function close() {
    dismissed.add(sessionId)
    setMuted(true)
    api('price-note', { sessionId, selected, dismiss: true }).catch(() => {})
  }
  return (
    <aside className="or-price-note" role="note" aria-label="会话价格提示">
      <svg
        width="15"
        height="15"
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M2 5l6 6 4-4 6 7m-6 0h6V8" />
      </svg>
      <span>
        {note.reason} · 当前 {note.tag} {currency(note.current)}，{note.best}{' '}
        参考价更低，为 {currency(note.price)} / 百万 token。
      </span>
      <button type="button" onClick={openRoutes}>
        查看路由
      </button>
      <button
        type="button"
        className="or-note-close"
        title="本次会话不再提示"
        aria-label="本次会话不再提示"
        onMouseDown={(e) => e.preventDefault()}
        onClick={close}
      >
        ×
      </button>
    </aside>
  )
}

const plugin = {
  inject: ['slots'],
  apply(ctx) {
    const id = 'flash-router'
    ctx.inject(['slots', 'modelDirectories', 'layout'], (scope) => {
      scope.slots.inject('conversation.input.dock', () =>
        scope.slots.register(
          {
            name: 'conversation.input.dock',
            id: 'flash-router-price-note',
            order: 25,
            inject: (sessionId) => ({
              routeSession: String(sessionId),
              directory: scope.modelDirectories.directoryFor(sessionId).store,
              openRoutes: () => scope.layout.selectPanel(id),
            }),
          },
          PriceDock,
        ),
      )
    })
    ctx.slots.inject('sidebar.panellist', () =>
      ctx.slots.register(
        { name: 'sidebar.panellist', id, order: 20, label: 'OpenRouter 路由' },
        RouteIcon,
      ),
    )
    ctx.slots.inject('main', () =>
      ctx.slots.register({ name: 'main', key: id }, MarketPage),
    )
  },
}

export default plugin
