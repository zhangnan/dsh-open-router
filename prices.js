import { readFileSync, writeFileSync, renameSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
export const model = 'deepseek/deepseek-v4.1-flash-1214'
const settings = join(
  process.env.DSH_HOME || join(homedir(), '.dsh'),
  'profiles/web/flash-prices.json',
)
export function appName(value = '') {
  if (typeof value !== 'string' || value.length > 100 || /[\x00-\x1f\x7f]/.test(value))
    throw Error('应用名称不能超过 100 个字符或包含控制字符')
  return value.trim() || 'DSH'
}
export function weights() {
  try {
    return validate(JSON.parse(readFileSync(settings, 'utf8')))
  } catch (e) {
    if (e.code === 'ENOENT') return { input: 90, hit: 0 }
    throw e
  }
}
function validate(w) {
  if (![w.input, w.hit].every((x) => Number.isFinite(x) && x >= 0 && x <= 100))
    throw Error('请输入 0 到 100 的百分数')
  return w
}
export function total({ prompt, read, output }, { input, hit }) {
  return (
    ((prompt * (1 - hit / 100) + (read * hit) / 100) * input) / 100 +
    output * (1 - input / 100)
  )
}
export function ranked(endpoints, w, fx = 1) {
  return endpoints
    .map((e) => {
      const p = e.pricing
      const row = {
        tag: e.tag,
        prompt: p.prompt * 1e6 * fx,
        read: (p.input_cache_read ?? p.prompt) * 1e6 * fx,
        output: p.completion * 1e6 * fx,
        active: e.status === 0,
        limit: e.max_completion_tokens,
        params: e.supported_parameters,
        context: e.context_length,
      }
      row.cost = total(row, w)
      row.active &&=
        [p.prompt, p.completion, row.read].every(
          (v) => v != null && v !== '' && Number.isFinite(+v) && +v >= 0,
        ) && !Number(p.request)
      return row
    })
    .sort((a, b) => a.cost - b.cost)
}
async function get(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(8000) })
  if (!res.ok) throw Error('HTTP ' + res.status)
  return res.json()
}
export async function catalog(modelId = model) {
  const list = (
    await get('https://openrouter.ai/api/v1/models/' + modelId + '/endpoints')
  ).data.endpoints
  if (!list?.length) throw Error('无端点报价')
  return list
}
export async function exchange() {
  return (await import('./market.js')).spot()
}
export function saveWeights(w) {
  const tmp = settings + '.' + process.pid + '.' + Date.now()
  writeFileSync(tmp, JSON.stringify(validate(w)), { mode: 0o600, flag: 'wx' })
  renameSync(tmp, settings)
}
export async function report(list, w) {
  const fx = await exchange()
  const rows = ranked(list, w, fx.rates.CNY)
  const ds = [1, 2].map((n) => ({
    tag: 'DeepSeek 官方' + (n === 1 ? '空闲' : '高峰'),
    prompt: n,
    read: 0.02 * n,
    output: 4 * n,
    active: true,
  }))
  const lines = [
    '# DeepSeek V4.1 Flash 1214 价格表',
    '',
    new Date().toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' }) +
      ' 北京时间 · 1 美元 = ' +
      fx.rates.CNY +
      ' 元（' +
      fx.date +
      '）',
    '',
    '每百万总 token 的人民币估价，输入占 ' +
      w.input +
      '%，输入缓存命中 ' +
      w.hit +
      '%，其余为输出。各单项按每百万对应 token 计价。负数表示比官方便宜。',
    '',
    '| 端点 | 未命中输入 | 命中输入 | 输出 | 综合 | 较官方空闲 | 较官方高峰 |',
    '|---|---:|---:|---:|---:|---:|---:|',
  ]
  for (const r of [...ds, ...rows]) {
    const cost = total(r, w)
    lines.push(
      '| ' +
        r.tag +
        (r.active ? '' : '（不参与自动）') +
        ' | ' +
        [r.prompt, r.read, r.output, cost]
          .map((x) => x.toFixed(4))
          .join(' | ') +
        ' | ' +
        ds
          .map((d) => ((cost / total(d, w) - 1) * 100).toFixed(1) + '%')
          .join(' | ') +
        ' |',
    )
  }
  return (
    lines.join('\n') +
    '\n\n[OpenRouter 端点](https://openrouter.ai/api/v1/models/' +
    model +
    '/endpoints) · [汇率](https://finance.sina.com.cn/money/forex/hq/USDCNY.shtml) · [官方价格](https://api-docs.deepseek.com/zh-cn/quick_start/pricing)（2026-12-15 核对，工作日 9–12、14–18 点为高峰，中国法定节假日除外）。未计充值及换汇手续费，缺少缓存价按未命中计。'
  )
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const [input, hit] = process.argv.slice(2)
  const w =
    input === undefined
      ? weights()
      : validate({ ...weights(), input: Number(input), hit: Number(hit) })
  const result = await report(await catalog(), w)
  if (input !== undefined) {
    const tmp = settings + '.' + process.pid
    writeFileSync(tmp, JSON.stringify(w), { mode: 0o600, flag: 'wx' })
    renameSync(tmp, settings)
  }
  console.log(result)
}
