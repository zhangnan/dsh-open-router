const charts = {
  spend: '支出',
  tokens: 'Token 用量',
  requests: '请求次数',
  balance: '账户余额',
  remaining: '密钥剩余',
}
const palette = [
  '#3678ed',
  '#159e89',
  '#9161dc',
  '#dc8735',
  '#cf5784',
  '#66849c',
]
const ranges = { hour: '1 小时', day: '1 天', month: '30 天', year: '12 个月' }
const groups = {
  model: '模型',
  provider: '供应商',
  api_key_id: '密钥',
  user: '创建者',
}
function formatBucket(ms, unit) {
  const s = new Date(ms).toISOString()
  return unit === 'minute'
    ? s.slice(11, 16)
    : unit === 'hour'
      ? s.slice(5, 10) + ' ' + s.slice(11, 16)
      : unit === 'day'
        ? s.slice(5, 10)
        : s.slice(0, 7)
}
function csvExport(rows) {
  const quote = (x) =>
    '"' +
    String(x ?? '')
      .replace(/^[=+@\-\t\r]/, "'$&")
      .replaceAll('"', '""') +
    '"'
  const blob = new Blob(
    ['\ufeff' + rows.map((r) => r.map(quote).join(',')).join('\r\n')],
    { type: 'text/csv;charset=utf-8' },
  )
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = 'OpenRouter-' + new Date().toISOString().slice(0, 10) + '.csv'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
function Trends({ rate, account }) {
  const [period, P] = useState('day'),
    [group, G] = useState('model'),
    [metric, V] = useState('spend'),
    [session, C] = useState(''),
    [dialog, D] = useState(false)
  const [data, S] = useState(null),
    [error, E] = useState(''),
    [busy, B] = useState(false),
    [hover, H] = useState(null),
    [focus, F] = useState(''),
    [version, R] = useState(0),
    [connErr, CE] = useState(''),
    [connecting, CB] = useState(false)

  const cloud = !!session
  const funds = metric === 'balance' || metric === 'remaining'
  const money = (v) =>
    v == null || !rate
      ? '—'
      : '¥' +
        (v * rate).toLocaleString('zh-CN', {
          minimumFractionDigits: 2,
          maximumFractionDigits: v * rate < 0.0001 ? 8 : 4,
        })
  const fmt = (v, k = metric) =>
    v == null
      ? '—'
      : ['spend', 'balance', 'remaining', 'byok', 'credits'].includes(k)
        ? money(v)
        : Number(v).toLocaleString('zh-CN')
  const reset = () => {
    H(null)
    F('')
  }
  const select = (k) => {
    V(k)
    reset()
  }
  useEffect(() => {
    if (!session) return
    return () => {
      api('activity', { op: 'disconnect', session }).catch(() => {})
    }
  }, [session])
  useEffect(() => {
    let live = true,
      polling = false
    S(null)
    E('')
    reset()
    async function refresh() {
      if (polling) return
      polling = true
      B(true)
      try {
        const r = await api('activity', { period, group, session })
        if (live) {
          S({ ...r, at: Date.now() })
          E('')
        }
      } catch (e) {
        if (live) E(e.message)
      } finally {
        polling = false
        if (live) B(false)
      }
    }
    refresh()
    const timer = setInterval(
      () => {
        if (!document.hidden) refresh()
      },
      cloud ? 60000 : 30000,
    )
    return () => {
      live = false
      clearInterval(timer)
    }
  }, [period, group, session, version])
  async function connect(e) {
    e.preventDefault()
    const input = e.currentTarget.elements.analyticsKey
    const secret = input.value
    input.value = ''
    CB(true)
    CE('')
    try {
      const v = await api('activity', { op: 'connect', secret })
      G('model')
      select('spend')
      C(v.session)
      D(false)
    } catch (e) {
      CE(e.message)
    } finally {
      CB(false)
    }
  }
  const { times = [], rows = [], unit = 'hour' } = data || {}
  const list = funds ? data?.funds || [] : rows
  const sum = (arr, k) =>
    arr.some((r) => r[k] != null)
      ? arr.reduce((a, r) => a + (r[k] ?? 0), 0)
      : null
  const index = new Map(times.map((t, i) => [t, i]))
  const series = new Map()
  function aggregate(k) {
    const vals = times.map(() => null)
    for (const r of ['balance', 'remaining'].includes(k)
      ? data?.funds || []
      : rows) {
      const i = index.get(r.bucket)
      if (i == null || r[k] == null) continue
      vals[i] = (vals[i] || 0) + r[k]
    }
    return vals
  }
  const totals = aggregate(metric)
  for (const r of list) {
    const i = index.get(r.bucket)
    if (i == null || r[metric] == null) continue
    const l = funds ? charts[metric] : r.label
    if (!series.has(l))
      series.set(l, { label: l, values: times.map(() => null), total: 0 })
    const s = series.get(l)
    s.values[i] = (s.values[i] ?? 0) + r[metric]
    s.total += r[metric]
  }
  const ranked = [...series.values()].sort((a, b) => b.total - a.total)
  const grand = sum(rows, metric)
  const chosen = series.get(focus)
  const stack = chosen ? [chosen] : ranked.slice(0, 5)
  if (!chosen && ranked.length > 5)
    stack.push({
      label: '其他',
      values: times.map((_, i) =>
        ranked.slice(5).reduce((a, r) => a + (r.values[i] || 0), 0),
      ),
    })
  const color = (j) =>
    chosen ? palette[ranked.indexOf(chosen) % palette.length] : palette[j]
  const vals = chosen ? chosen.values : totals
  const numericVals = vals.filter((v) => v != null)
  const high = Math.max(...numericVals),
    low = Math.min(...numericVals)
  const margin = Math.max(
    (high - low) * 0.1,
    Math.abs(high) * 0.002,
    0.00000001,
  )
  const max =
    funds && numericVals.length ? high + margin : Math.max(0, ...numericVals)
  const min =
    funds && numericVals.length ? low - margin : Math.min(0, ...numericVals)
  const span = max - min || 1
  const y = (v) => (100 * (max - v)) / span
  const has = vals.some((n) => n != null)
  const unitLabel = { minute: '分钟', hour: '小时', day: '天', month: '月' }[
    unit
  ]
  const tokenBreak = [
    ['input', '输入'],
    ['output', '输出'],
    ['reasoning', '其中推理'],
    ['cached', '其中缓存读取'],
  ]
  const numeric = (x) =>
    x == null || !rate ? '' : Number((x * rate).toFixed(10))
  const exportData = () =>
    csvExport(
      funds
        ? [
            ['时间 UTC', '余额（元）', '密钥剩余（元）'],
            ...list.map((r) => [
              new Date(r.at).toISOString(),
              numeric(r.balance),
              numeric(r.remaining),
            ]),
          ]
        : [
            [
              '时间 UTC',
              groups[group],
              '支出（元）',
              'Token',
              '请求',
              '输入',
              '输出',
              '推理',
              '缓存读取',
              '汇率',
            ],
            ...rows
              .filter((r) => !chosen || r.label === focus)
              .map((r) => [
                new Date(r.bucket).toISOString(),
                r.label,
                numeric(r.spend),
                r.tokens,
                r.requests,
                r.input,
                r.output,
                r.reasoning,
                r.cached,
                rate,
              ]),
          ],
    )
  return (
    <div className="ort">
      <div className="orline">
        <b>用量趋势</b>
        <div className="otbuttons">
          <button disabled={busy} onClick={() => R(version + 1)}>
            {busy ? '载入中…' : '↻ 更新'}
          </button>
          <button disabled={!list.length || !rate} onClick={exportData}>
            导出 CSV
          </button>
          <button
            onClick={() => {
              if (cloud) {
                C('')
                G('model')
                select('spend')
              } else D(!dialog)
            }}
          >
            {cloud ? '断开官方分析' : dialog ? '取消连接' : '连接官方分析'}
          </button>
        </div>
      </div>
      {dialog && (
        <form className="otconnect" onSubmit={connect}>
          <b>查看 OpenRouter 官方历史</b>
          <small>
            请使用具有分析读取权限的
            <a
              target="_blank"
              rel="noreferrer"
              href="https://openrouter.ai/settings/management-keys"
            >
              只读管理密钥
            </a>
            。查询可能涵盖整个组织。密钥仅保存在服务内存中，最长一小时，可随时断开，不用于推理。
          </small>
          <div className="orline">
            <input
              type="password"
              name="analyticsKey"
              autoComplete="new-password"
              required
              placeholder="管理密钥（可选）"
            />
            <button className="orprimary" disabled={connecting}>
              {connecting ? '验证中…' : '验证并连接'}
            </button>
          </div>
          {connErr && (
            <div className="orwarn" role="alert">
              {connErr}
            </div>
          )}
        </form>
      )}
      <div className="ottools">
        <div className="otseg">
          {Object.entries(ranges).map(([k, label]) => (
            <button key={k} aria-pressed={period === k} onClick={() => P(k)}>
              {label}
            </button>
          ))}
        </div>
        {!funds && (
          <label>
            按{' '}
            <select
              aria-label="趋势分组"
              value={group}
              onChange={(e) => G(e.target.value)}
            >
              {Object.entries(groups)
                .filter(([k]) => cloud || k !== 'user')
                .map(([k, v]) => (
                  <option value={k} key={k}>
                    {v}
                  </option>
                ))}
            </select>{' '}
            分组
          </label>
        )}
      </div>
      <small>
        {cloud
          ? '官方分析 · 管理密钥授权范围'
          : funds
            ? '本地采样 · 当前密钥关联账户'
            : group === 'api_key_id'
              ? '本地统计 · 此插件全部密钥'
              : '本地统计 · 当前密钥通过本插件完成的请求'}{' '}
        · UTC · {data ? '更新于 ' + clock(data.at) + ' 北京时间' : '等待数据'}
      </small>
      {error && (
        <div className="orwarn" role="alert">
          {error}
        </div>
      )}
      {data?.partial && (
        <div className="orwarn">官方结果有截断或过滤警告，合计可能不完整。</div>
      )}
      {account?.historyError && (
        <div className="orwarn">余额快照写入失败。</div>
      )}
      <div className="otcards">
        {Object.entries(charts)
          .filter(([k]) => !cloud || !['balance', 'remaining'].includes(k))
          .map(([k, title], j) => {
            const v = aggregate(k),
              peak = Math.max(...v.map((x) => x || 0), 1e-12)
            const total = ['balance', 'remaining'].includes(k)
              ? v.filter((x) => x != null).at(-1)
              : sum(rows, k)
            return (
              <button
                key={k}
                aria-pressed={metric === k}
                style={{ '--tint': palette[j] }}
                onClick={() => select(k)}
              >
                <span>{title}</span>
                <strong>
                  {k === 'remaining' && account?.valid && account.limit == null
                    ? '未设限额'
                    : fmt(total, k)}
                </strong>
                <div aria-hidden="true">
                  {v.map((x, i) => (
                    <i
                      key={i}
                      style={{
                        height:
                          x == null ? 0 : Math.max(5, (100 * x) / peak) + '%',
                      }}
                    />
                  ))}
                </div>
              </button>
            )
          })}
      </div>
      <div className="orline">
        <b>
          {charts[metric]} · 每{unitLabel}
        </b>
        {chosen && <button onClick={() => F('')}>{focus} ×</button>}
        <small>
          {['spend', 'balance', 'remaining'].includes(metric)
            ? '人民币 · 按当前汇率换算'
            : metric === 'tokens'
              ? '输入 + 输出（含推理）'
              : '次'}
        </small>
      </div>
      {!has ? (
        <div className="otempty">
          {busy
            ? '正在加载统计…'
            : error
              ? '查询暂不可用'
              : !account?.ref && !cloud
                ? '添加推理密钥后开始本地统计，或连接官方分析查看历史。'
                : metric === 'remaining' && account?.limit == null
                  ? '当前密钥未设置限额。'
                  : funds
                    ? '此范围暂无余额快照。'
                    : '此范围暂无已上报的用量。'}{' '}
        </div>
      ) : (
        <>
          <div className="otplot">
            <div className="otaxis">
              {[max, (max + min) / 2, min].map((v, i) => (
                <span key={i}>{fmt(v)}</span>
              ))}
            </div>
            <div
              className="otgraph"
              tabIndex={0}
              role="slider"
              aria-label={charts[metric] + '趋势，左右键查看'}
              aria-valuemin={0}
              aria-valuemax={times.length - 1}
              aria-valuenow={hover ?? times.length - 1}
              aria-valuetext={
                formatBucket(times[hover ?? times.length - 1], unit) +
                ' ' +
                fmt(vals[hover ?? times.length - 1])
              }
              onKeyDown={(e) => {
                if (
                  ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)
                ) {
                  e.preventDefault()
                  H(
                    e.key === 'Home'
                      ? 0
                      : e.key === 'End'
                        ? times.length - 1
                        : Math.max(
                            0,
                            Math.min(
                              times.length - 1,
                              (hover ?? times.length - 1) +
                                (e.key === 'ArrowRight' ? 1 : -1),
                            ),
                          ),
                  )
                } else if (e.key === 'Escape') H(null)
              }}
              onPointerMove={(e) => {
                const b = e.currentTarget.getBoundingClientRect()
                H(
                  Math.max(
                    0,
                    Math.min(
                      times.length - 1,
                      Math.floor(((e.clientX - b.x) / b.width) * times.length),
                    ),
                  ),
                )
              }}
              onPointerLeave={() => H(null)}
              onBlur={() => H(null)}
            >
              {times.map((t, i) => (
                <div
                  key={t}
                  className={'otcol ' + (hover === i ? 'othot' : '')}
                  onClick={() => H(i)}
                >
                  {!funds &&
                    stack.map((s, j) => (
                      <i
                        key={j}
                        style={{
                          background: color(j),
                          height:
                            (s.values[i] ? (100 * s.values[i]) / span : 0) +
                            '%',
                        }}
                      />
                    ))}
                </div>
              ))}
              {funds && (
                <svg
                  className="otline"
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                >
                  {vals.map((v, i) =>
                    v == null ? null : (
                      <g key={i}>
                        {i > 0 && vals[i - 1] != null && (
                          <line
                            x1={(100 * (i - 0.5)) / times.length}
                            x2={(100 * (i + 0.5)) / times.length}
                            y1={y(vals[i - 1])}
                            y2={y(v)}
                            stroke={palette[0]}
                            strokeWidth="2"
                            vectorEffect="non-scaling-stroke"
                          />
                        )}
                        <ellipse
                          cx={(100 * (i + 0.5)) / times.length}
                          cy={y(v)}
                          rx=".45"
                          ry="1.65"
                          fill={palette[0]}
                        />
                      </g>
                    ),
                  )}
                </svg>
              )}
              {[0, 0.5, 1].map((p) => (
                <small
                  key={p}
                  style={{
                    left: 100 * p + '%',
                    transform: 'translateX(-' + 100 * p + '%)',
                  }}
                >
                  {formatBucket(
                    times[Math.round((times.length - 1) * p)],
                    unit,
                  )}
                </small>
              ))}
              {hover != null && times[hover] && (
                <div
                  className="ottip"
                  style={
                    hover > times.length / 2
                      ? {
                          right:
                            ((times.length - hover) / times.length) * 100 + '%',
                        }
                      : { left: ((hover + 1) / times.length) * 100 + '%' }
                  }
                >
                  <b>{formatBucket(times[hover], unit)} UTC</b>
                  <div>
                    {charts[metric]}　{fmt(vals[hover])}
                  </div>
                  {!funds &&
                    stack.map(
                      (s, j) =>
                        s.values[hover] > 0 && (
                          <div key={j}>
                            <i style={{ background: color(j) }} />
                            {s.label}　{fmt(s.values[hover])}
                          </div>
                        ),
                    )}
                </div>
              )}
            </div>
          </div>
          {!funds && (
            <div className="otlegend">
              {stack.map((s, j) => (
                <button
                  key={j}
                  disabled={!series.has(s.label)}
                  aria-pressed={focus === s.label}
                  onClick={() => F(focus === s.label ? '' : s.label)}
                >
                  <i style={{ background: color(j) }} />
                  {s.label}
                </button>
              ))}
            </div>
          )}
          {metric === 'tokens' && (
            <div className="otdetail">
              {tokenBreak.map(([k, v]) => (
                <span key={k}>
                  {v}{' '}
                  <b>
                    {fmt(
                      sum(
                        rows.filter((r) => !chosen || r.label === focus),
                        k,
                      ),
                      'tokens',
                    )}
                  </b>
                </span>
              ))}
            </div>
          )}
          {metric === 'spend' && cloud && (
            <div className="otdetail">
              平台扣费 {money(sum(rows, 'credits'))} · 自带密钥估算{' '}
              {money(sum(rows, 'byok'))}
            </div>
          )}
          {!funds && (
            <details>
              <summary>
                查看{groups[group]}明细 · {ranked.length} 项
              </summary>
              <div className="otlist">
                {ranked.map((s) => (
                  <button
                    key={s.label}
                    onClick={() => F(focus === s.label ? '' : s.label)}
                  >
                    <span>{s.label}</span>
                    <meter min="0" max={grand || 1} value={s.total} />
                    <b>{fmt(s.total)}</b>
                  </button>
                ))}
              </div>
            </details>
          )}
        </>
      )}
      <small>
        {cloud
          ? '官方支出包含自带密钥的估算费用。'
          : '本地记录自启用后开始，余额按面板打开时的快照展示，不补齐空缺。'}
        {rows.some((r) => r.missingTokens || r.missingCost)
          ? ' 部分响应缺少用量或费用，合计仅含已上报数据。'
          : ''}
      </small>
    </div>
  )
}
