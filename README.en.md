# dsh-open-router

[简体中文](README.md) · **English** · [Download v1.7.0](https://github.com/zhangnan/dsh-open-router/releases/tag/v1.7.0)

Compare OpenRouter providers by estimated cost in CNY, latency and uptime in the dsh Web sidebar. Automatically pick an inexpensive endpoint or keep a conversation on one provider to preserve its prompt cache.

## Install

Use Node.js with `node:sqlite` (tested on Node 24) and dsh `>=0.3.0-rc.2 <0.4.0`. If you installed the earlier `dsh-flash-router` package, remove it in the plugin manager first to prevent duplicate registration. Download the release archive and run this once in your download directory.

```sh
dsh plugin --profile web add -w ./dsh-open-router-1.7.0.tgz
```

Restart dsh Web. Open **OpenRouter 路由** in the sidebar or pin it again from **更多**. Public quotes work without a key. To chat, add your OpenRouter key under **密钥与余额**, then choose an entry in the OpenRouter group in the chat model picker. The UI is in Chinese. Changes apply to the next request and leave any reply in progress alone.

## Full dashboard

This screenshot includes the official comparison, routing controls, balance, usage, pricing settings and the entire provider table. Account and usage data are simulated. Market prices are a snapshot. [See the full page with details collapsed](docs/routing.png).

![Full routing dashboard with usage charts and pricing controls expanded](docs/dashboard.png)

## App name

Open **应用名称** and save a name to send with the next chat request in `X-OpenRouter-Title`. Saving a blank name restores the default, `DSH`. The plugin sends `http://localhost` as `HTTP-Referer`.

## Models and reasoning

The default is DeepSeek V4.1 Flash 1214. Use **切换模型** to search OpenRouter text chat models by name or ID. The panel manages one model at a time. Switching clears the manual pin and leaves existing chats and the default chat model unchanged. Select the new model in the chat picker.

The reasoning menu uses the same capabilities for manual and automatic routes. DeepSeek V4.1 Flash 1214 and V4 Pro 0813 offer Off, Low, High and Max with High as the default. Off maps to `none`. Other models use `reasoning.supported_efforts` in the [model catalog](https://openrouter.ai/api/v1/models). Required reasoning hides Off. Undeclared levels are omitted. Endpoint support can vary. See [DeepSeek thinking mode](https://api-docs.deepseek.com/guides/thinking_mode) and [OpenRouter reasoning](https://openrouter.ai/docs/guides/best-practices/reasoning-tokens).

## Routing

- **智能省钱 — Smart savings** is the default. New chats start with configured token weights. Later decisions use the previous request's input share and cache hits when available. A new endpoint is priced as a cache miss. The cache estimate expires after five minutes. An available endpoint only changes when estimated savings exceed 5%. These heuristics cannot guarantee actual savings.
- **会话锁定 — Session lock** retains the endpoint across restarts by conversation, model, key and request purpose. An unavailable locked endpoint raises an error. Requests without a session ID use the current estimate.
- **实时最低价 — Lowest price** passes eligible endpoints in `provider.only` and sets [`provider.sort` to `"price"`](https://openrouter.ai/docs/guides/routing/provider-selection). OpenRouter tries the lowest price first and handles fallback. Local estimates use your configured weights and may differ. Smart savings can try up to three candidates on selected upstream errors (404, 429, 502, 503, 504). Streaming replies are never replayed once started.
- **锁定** pins the main entry to one endpoint. Choose **恢复自动** or a strategy to clear the pin. A specific provider entry in the chat picker always targets that endpoint. Strategies affect the main entry across conversations. Tool support, context limits, caching and tiered rates vary.

A quiet notice appears above the composer if a cheaper eligible endpoint exists and the current strategy retains a costlier one. It uses local quotes and the previous tool and output requirements, without a model call. It stays hidden while generating, when quotes are stale or equal, or when automatic switching is possible. Close it to mute the conversation across restarts, model changes and key changes.

## Prices and performance

The default estimate assumes 90% input and 0% cached input. Adjust both in **计价参数与路由**. The blended price per million total tokens weights uncached input, cached input and output. Missing cache rates use ordinary input prices. The chat picker shows a reference price. Actual session costs depend on usage.

Sort quotes, performance, uptime and specifications by column. Provider and blended cost remain visible. Quotes refresh about every 30 seconds, public performance statistics every minute and the model catalog every 15 minutes. Performance typically covers a rolling 30-minute window. Missing statistics show a dash. Use **刷新** for a manual refresh. CNY estimates use the midpoint of Sina Finance's onshore USD/CNY bid and ask, carrying the last quote during closures. Times use Beijing time. Funding and conversion fees are excluded.

DeepSeek Flash and Pro show the selected family's official comparison only. Reference rates were checked on 2026-12-15 and are maintained manually. Peak hours are 09:00–12:00 and 14:00–18:00 on working days excluding Chinese public holidays. The official account is excluded from routing.

## Keys and usage

No default key is bundled or selected from the environment. Use **添加密钥** and **验证并启用** to store an inference key in dsh's local credential service. The panel identifies it by alias and last four characters. The active key applies to the Web profile. Organization budgets may further restrict the account balance and key limit.

Select spend, tokens, requests, balance or remaining allowance for one hour, one day, 30 days or 12 months in UTC. Hover or use the arrow keys on a focused chart. Click a legend or detail row to filter and click again to clear. Check group names and costs before sharing CSV exports.

- Local history starts on installation and refreshes every 30 seconds. Model and provider groups cover this plugin's requests for the selected key. Key grouping spans recorded keys. Balance snapshots are taken while the panel is open. Gaps are left empty. Reasoning tokens count toward output.
- Optional **连接官方分析** uses a separate read-only management key for authorized history across apps. Group by model, key, provider or creator. Official analytics refresh every minute and convert historical spend at the current exchange rate, including estimated BYOK costs. The key stays in memory for up to an hour or until disconnected and is never used for inference.
- The Web profile's `flash-activity.sqlite` stores session digests, routes, timestamps, credential references, models, providers, usage, costs and balance snapshots. It excludes raw session IDs, messages and key values. Daily cleanup on write removes records older than 366 days. Distribute only the plugin archive.

[Endpoint API](https://openrouter.ai/api/v1/models/deepseek/deepseek-v4.1-flash-1214/endpoints) · [Performance](https://openrouter.ai/deepseek/deepseek-v4.1-flash-1214) · [Routing](https://openrouter.ai/docs/guides/routing/provider-selection) · [Limits](https://openrouter.ai/docs/api_reference/limits) · [Analytics](https://openrouter.ai/docs/api/api-reference/analytics/query-analytics-data) · [DeepSeek pricing](https://api-docs.deepseek.com/quick_start/pricing)

## Development

The archive includes the built UI. In a source checkout, run `npm install` and `npm test`. After JSX or CSS changes, run `npm run build` to regenerate `client.js`, then `npm pack --ignore-scripts`. Keep personal dsh profiles, credentials and databases out of Git.
