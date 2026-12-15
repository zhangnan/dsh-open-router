export async function spot() {
  const response = await fetch('https://hq.sinajs.cn/list=fx_susdcny', {
    headers: { Referer: 'https://finance.sina.com.cn/' },
    signal: AbortSignal.timeout(6500),
  })
  if (!response.ok) throw Error('FX')
  const parts = (await response.text()).split('"')[1].split(',')
  const bid = Number(parts[1]),
    ask = Number(parts[2])
  const time = Date.parse(parts.at(-1) + 'T' + parts[0] + '+08:00')
  if (!(bid > 0 && ask >= bid && ask / bid < 1.05 && time > 0))
    throw Error('FX')
  return {
    rates: { CNY: (bid + ask) / 2 },
    date: parts.at(-1) + ' ' + parts[0],
    time,
    bid,
    ask,
  }
}
// Use only JSON data from the public page. Never run page scripts.
export function performanceRows(html) {
  const raw = html.replaceAll('\\"', '"')
  const data = {}
  for (const block of raw.split('{"id":"').slice(1)) {
    const slug = block.match(/"provider_slug":"([^"]+)"/)?.[1]
    const stats = block.match(/"stats":(\{"endpoint_id":"[^{}]+\})/)?.[1]
    if (!slug || !stats) continue
    try {
      const s = JSON.parse(stats)
      if (!block.startsWith(s.endpoint_id + '"')) continue
      data[slug] = {
        lat: s.p50_latency,
        tail: s.p95_latency,
        speed: s.p50_throughput,
        slow: s.p95_throughput,
        count: s.request_count,
        window: s.window_minutes,
      }
    } catch {}
  }
  if (!Object.keys(data).length) throw Error('暂无性能数据')
  return data
}
export async function performanceData(modelId) {
  const r = await fetch('https://openrouter.ai/' + modelId, {
    signal: AbortSignal.timeout(14000),
  })
  if (!r.ok) throw Error('性能数据不可用')
  return performanceRows(await r.text())
}
