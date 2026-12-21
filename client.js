window.__ModuleLoader__.load({id:"dsh-open-router",factory:require=>{const module={exports:{}};
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);
var stdin_exports = {};
__export(stdin_exports, {
  default: () => stdin_default
});
module.exports = __toCommonJS(stdin_exports);
const React = require("react");
const { useEffect, useState, useRef } = React;
const initial = "deepseek/deepseek-v4.1-flash-1214";
const currency = (v) => Number.isFinite(v) ? "\xA5" + v.toFixed(4) : "\u2014";
const clock = (t) => t ? new Date(t).toLocaleTimeString("zh-CN", {
  hour12: false,
  timeZone: "Asia/Shanghai"
}) : "\u2014";
const date = (t) => t ? new Date(t).toLocaleString("zh-CN", { timeZone: "Asia/Shanghai" }) : "\u2014";
async function api(view = "", data, force = false) {
  const r = await fetch("/flash-router/market", {
    method: data ? "POST" : "GET",
    keepalive: view === "price-note" && data?.dismiss === true,
    cache: "no-store",
    headers: {
      "X-Flash-Router": "1",
      "X-Flash-View": view,
      "X-Flash-Refresh": force ? "1" : "0",
      "Content-Type": "application/json"
    },
    body: data ? JSON.stringify(data) : void 0
  });
  const result = await r.json();
  if (!r.ok) throw Error(result.error || "\u8BF7\u6C42\u5931\u8D25");
  return result;
}
const tabs = {
  \u62A5\u4EF7: [
    ["prompt", "\u8F93\u5165"],
    ["read", "\u7F13\u5B58\u8BFB"],
    ["output", "\u8F93\u51FA"]
  ],
  \u6027\u80FD: [
    ["lat", "P50 ms"],
    ["tail", "P95 ms"],
    ["speed", "tok/s"],
    ["count", "\u8BF7\u6C42\u6570"]
  ],
  \u53EF\u7528\u7387: [
    ["up5", "5 \u5206\u949F"],
    ["up30", "30 \u5206\u949F"],
    ["up24", "24 \u5C0F\u65F6"]
  ],
  \u89C4\u683C: [
    ["quant", "\u91CF\u5316"],
    ["context", "\u4E0A\u4E0B\u6587"],
    ["limit", "\u8F93\u51FA\u4E0A\u9650"],
    ["tools", "\u5DE5\u5177"]
  ]
};
function Panel() {
  const [expanded, expand] = useState(false);
  const [data, set] = useState(), [keys, K] = useState(), [models, M] = useState([]), [q, Q] = useState(""), [show, S] = useState(false), [draft, D] = useState(), [nameDraft, setNameDraft] = useState(), [tab, T] = useState("\u62A5\u4EF7"), [sort, O] = useState(["cost", 1]), [msg, N] = useState(""), [busy, B] = useState(false), [filter, F] = useState(""), [adding, A] = useState(false), [err, E] = useState(""), [now, Time] = useState(Date.now());
  const revision = useRef(0), pending = useRef(false);
  async function load(force = false) {
    if (pending.current && !force) return;
    pending.current = true;
    const rev = revision.current;
    if (force) B(true);
    try {
      const d = await api("", null, force);
      if (rev !== revision.current) return;
      set(d);
      E("");
      Time(Date.now());
      const p = await api("performance", null, force);
      if (rev === revision.current) set(p);
    } catch {
      E("\u884C\u60C5\u6682\u65F6\u65E0\u6CD5\u66F4\u65B0\uFF0C\u8BF7\u91CD\u8BD5");
    } finally {
      pending.current = false;
      if (force) B(false);
    }
  }
  async function account(action) {
    const rev = action ? ++revision.current : revision.current;
    if (action) {
      B(true);
      N("\u6B63\u5728\u9A8C\u8BC1\u5BC6\u94A5\u2026");
    }
    try {
      const v = await api("keys", action);
      if (rev === revision.current) K(v);
      if (action) {
        N("\u5BC6\u94A5\u5DF2\u66F4\u65B0\uFF0C\u4E0B\u6B21\u8BF7\u6C42\u751F\u6548");
        A(false);
        load();
      }
    } catch (e) {
      if (action) N(e.message);
      else K(null);
    } finally {
      if (action) B(false);
    }
  }
  useEffect(() => {
    load();
    account();
    api("models").then(M).catch(() => N("\u6A21\u578B\u76EE\u5F55\u52A0\u8F7D\u5931\u8D25\uFF0C\u8BF7\u5237\u65B0"));
    const timer = setInterval(() => {
      if (!document.hidden) {
        load();
        account();
      }
    }, 3e4);
    const time = setInterval(() => Time(Date.now()), 5e3);
    return () => {
      clearInterval(timer);
      clearInterval(time);
      revision.current++;
    };
  }, []);
  async function saveName(e) {
    e.preventDefault();
    if (busy || nameDraft == null) return;
    B(true);
    revision.current++;
    try {
      const { appName } = await api("app-name", { appName: nameDraft });
      revision.current++;
      set((d) => ({ ...d, w: { ...d.w, appName } }));
      setNameDraft(void 0);
      N("\u5E94\u7528\u540D\u79F0\u5DF2\u4FDD\u5B58\uFF0C\u4E0B\u6B21\u8BF7\u6C42\u751F\u6548");
    } catch (e2) {
      N(e2.message);
    } finally {
      B(false);
    }
  }
  async function save(patch) {
    B(true);
    N("\u6B63\u5728\u66F4\u65B0\u2026");
    revision.current++;
    try {
      const d = await api("", { ...data.w, ...patch });
      set(d);
      D(null);
      S(false);
      Q("");
      F("");
      N("\u5DF2\u751F\u6548 \xB7 \u4E0B\u6B21\u8BF7\u6C42\u4F7F\u7528\u65B0\u8BBE\u7F6E");
      B(false);
      load();
    } catch (e) {
      N(e.message);
      B(false);
    }
  }
  if (!data)
    return /* @__PURE__ */ React.createElement("section", { className: "orx" }, err || "\u6B63\u5728\u83B7\u53D6 OpenRouter \u884C\u60C5\u2026", err && /* @__PURE__ */ React.createElement("button", { onClick: () => load(true) }, "\u91CD\u8BD5"));
  const { w, fx, rows, updated, statsTime } = data;
  const modes = { smart: "\u667A\u80FD\u7701\u94B1", session: "\u4F1A\u8BDD\u9501\u5B9A", price: "\u5B9E\u65F6\u6700\u4F4E\u4EF7" };
  const chosen = models.find((m) => m.id === w.model)?.name || (w.model === initial ? "DeepSeek: DeepSeek V4.1 Flash 1214" : w.model);
  const rate = fx?.rates.CNY;
  const money = (v) => v == null || !rate ? "\u2014" : currency(v * rate);
  const candidates = rows.filter((r) => r.active);
  const best = candidates[0], active = w.pin ? candidates.find((r) => r.tag === w.pin) : best;
  const isDS = /^~?deepseek\//.test(w.model);
  const kind = isDS && w.model.includes("-flash") ? "Flash" : isDS && w.model.includes("-pro") ? "Pro" : null;
  const official = kind === "Flash" ? { name: "V4.1 Flash 1214", id: initial, miss: 1, hit: 0.02, out: 4 } : kind === "Pro" ? {
    name: "V4 Pro 0813",
    id: "deepseek/deepseek-v4-pro-0813",
    miss: 4.5,
    hit: 0.15,
    out: 13.5
  } : null;
  const ds = official ? w.input / 100 * (official.miss * (1 - w.hit / 100) + official.hit * w.hit / 100) + (1 - w.input / 100) * official.out : 0;
  const columns = [["cost", "\u7EFC\u5408\u4EF7"], ...tabs[tab]];
  const [field, dir] = sort;
  const val = (r, k) => k === "tools" ? r.params?.includes("tools") ? "\u652F\u6301" : "\u2014" : r[k];
  const visible = rows.filter(
    (r) => (r.tag + " " + r.provider).toLowerCase().includes(filter.toLowerCase())
  ).sort((a, b) => {
    const x = val(a, field), y = val(b, field);
    return x == null ? 1 : y == null ? -1 : dir * (typeof x === "string" ? x.localeCompare(y) : x - y);
  });
  const fmt = (r, k) => {
    const x = val(r, k);
    return x == null ? "\u2014" : k === "cost" || tab === "\u62A5\u4EF7" ? currency(x) : k.startsWith("up") ? Number(x).toFixed(2) + "%" : typeof x === "number" ? Math.round(x).toLocaleString("en-US") : x;
  };
  const values = draft || w;
  const card = (label, v, sub) => /* @__PURE__ */ React.createElement("div", { className: "orcard" }, /* @__PURE__ */ React.createElement("small", null, label), /* @__PURE__ */ React.createElement("strong", null, v), sub && /* @__PURE__ */ React.createElement("small", null, sub));
  return /* @__PURE__ */ React.createElement("section", { className: "orx" }, /* @__PURE__ */ React.createElement("div", { className: "orline" }, /* @__PURE__ */ React.createElement("b", { style: { fontSize: 18 } }, "OpenRouter \u8DEF\u7531"), /* @__PURE__ */ React.createElement(
    "button",
    {
      disabled: busy,
      onClick: () => {
        load(true);
        account();
        if (!models.length)
          api("models").then(M).catch(() => {
          });
      }
    },
    busy ? "\u66F4\u65B0\u4E2D\u2026" : "\u21BB \u5237\u65B0"
  )), /* @__PURE__ */ React.createElement("div", { className: "ormeta" }, "\u884C\u60C5 ", clock(updated), " \xB7 30 \u79D2\u81EA\u52A8\u5237\u65B0 \xB7", " ", fx ? "USD/CNY " + rate.toFixed(5) + " \xB7 " + fx.date + " \u5317\u4EAC\u65F6\u95F4" : "\u6C47\u7387\u6682\u4E0D\u53EF\u7528"), (err || !updated || now - updated > 75e3 || !fx || now - fx.time > 3e5 || now - data.fxChecked > 75e3) && /* @__PURE__ */ React.createElement("div", { className: "orwarn" }, err || "\u62A5\u4EF7\u6216\u6C47\u7387\u5EF6\u8FDF\uFF0C\u4F11\u5E02\u65F6\u6CBF\u7528\u6700\u8FD1\u884C\u60C5\u3002\u8BF7\u6838\u5BF9\u65F6\u95F4\u3002"), /* @__PURE__ */ React.createElement("button", { className: "orwide", onClick: () => S(!show) }, /* @__PURE__ */ React.createElement("b", null, chosen), /* @__PURE__ */ React.createElement("span", null, "\u5207\u6362\u6A21\u578B \u25BE")), show && /* @__PURE__ */ React.createElement("div", { className: "orbox" }, /* @__PURE__ */ React.createElement(
    "input",
    {
      autoFocus: true,
      value: q,
      onChange: (e) => Q(e.target.value),
      placeholder: "\u641C\u7D22 " + models.length + " \u4E2A\u6587\u672C\u6A21\u578B\u6216\u6A21\u578B ID"
    }
  ), /* @__PURE__ */ React.createElement("div", { style: { maxHeight: 195, overflow: "auto" } }, [
    {
      name: "\u9ED8\u8BA4 \xB7 DeepSeek: DeepSeek V4.1 Flash 1214",
      id: initial
    },
    ...models.filter((m) => m.id !== initial)
  ].filter(
    (m) => (m.name + " " + m.id).toLowerCase().includes(q.toLowerCase())
  ).map((m) => /* @__PURE__ */ React.createElement(
    "button",
    {
      className: "oritem",
      disabled: busy,
      key: m.id,
      onClick: () => save({ model: m.id, pin: "" })
    },
    m.name,
    /* @__PURE__ */ React.createElement("small", null, m.id)
  ))), /* @__PURE__ */ React.createElement("small", null, "\u5207\u6362\u4F1A\u66F4\u65B0\u6B64\u63D2\u4EF6\u5728\u4F1A\u8BDD\u4E2D\u7684\u6A21\u578B\u5217\u8868\uFF0C\u6E05\u9664\u624B\u52A8\u9501\u5B9A\u3002\u539F\u4F1A\u8BDD\u8BF7\u91CD\u65B0\u9009\u6A21\u578B\u3002")), isDS && /* @__PURE__ */ React.createElement("div", { className: "orofficial" }, /* @__PURE__ */ React.createElement("div", { className: "orline" }, /* @__PURE__ */ React.createElement("b", null, "DeepSeek \u5B98\u65B9", official ? " \xB7 " + official.name : ""), /* @__PURE__ */ React.createElement(
    "a",
    {
      href: "https://api-docs.deepseek.com/zh-cn/quick_start/pricing",
      target: "_blank",
      rel: "noreferrer"
    },
    "\u5143 / \u767E\u4E07 token \u2197"
  )), official ? /* @__PURE__ */ React.createElement(React.Fragment, null, w.model !== official.id && /* @__PURE__ */ React.createElement("small", null, "\u5F53\u524D\u578B\u53F7\u65E0\u72EC\u7ACB\u5B98\u65B9\u62A5\u4EF7\uFF0C\u4E0B\u8868\u4EC5\u4F9B\u540C\u7CFB\u5217\u53C2\u8003\u3002"), /* @__PURE__ */ React.createElement("table", null, /* @__PURE__ */ React.createElement("thead", null, /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("th", null, "\u65F6\u6BB5"), /* @__PURE__ */ React.createElement("th", null, "\u8F93\u5165\u672A\u547D\u4E2D"), /* @__PURE__ */ React.createElement("th", null, "\u7F13\u5B58\u547D\u4E2D"), /* @__PURE__ */ React.createElement("th", null, "\u8F93\u51FA"), /* @__PURE__ */ React.createElement("th", null, "\u7EFC\u5408\u4EF7"))), /* @__PURE__ */ React.createElement("tbody", null, [1, 2].map((n) => /* @__PURE__ */ React.createElement("tr", { key: n }, /* @__PURE__ */ React.createElement("td", null, n === 1 ? "\u7A7A\u95F2" : "\u9AD8\u5CF0"), [official.miss, official.hit, official.out].map(
    (v, i) => /* @__PURE__ */ React.createElement("td", { key: i }, "\xA5", (v * n).toFixed(2))
  ), /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("b", null, currency(ds * n))))))), /* @__PURE__ */ React.createElement("small", null, "\u5317\u4EAC\u65F6\u95F4\u5DE5\u4F5C\u65E5 09\u201312 \u70B9\u300114\u201318 \u70B9\u4E3A\u9AD8\u5CF0\uFF0C\u4E2D\u56FD\u6CD5\u5B9A\u8282\u5047\u65E5\u9664\u5916\u3002\u4EF7\u683C\u6838\u5BF9\u4E8E 2026-12-15\u3002")) : /* @__PURE__ */ React.createElement("small", null, "\u6682\u65E0\u540C\u6B3E\u5B98\u65B9\u62A5\u4EF7")), /* @__PURE__ */ React.createElement("div", { className: "orpolicy" }, /* @__PURE__ */ React.createElement("div", { className: "orline" }, /* @__PURE__ */ React.createElement("b", null, "\u8DEF\u7531\u7B56\u7565"), /* @__PURE__ */ React.createElement("div", { className: "orchoices" }, Object.entries(modes).map(([key, label]) => /* @__PURE__ */ React.createElement(
    "button",
    {
      key,
      disabled: busy,
      "aria-pressed": !w.pin && w.strategy === key,
      onClick: () => save({ strategy: key, pin: "" })
    },
    label
  )))), /* @__PURE__ */ React.createElement("small", null, w.pin ? "\u624B\u52A8\u9501\u5B9A\u81F3 " + w.pin + "\u3002\u9009\u62E9\u4E0A\u65B9\u7B56\u7565\u53EF\u89E3\u9664\u3002" : w.strategy === "session" ? "\u6BCF\u4E2A\u4F1A\u8BDD\u6CBF\u7528\u4E0A\u6B21\u81EA\u52A8\u8DEF\u7531\u7684\u7AEF\u70B9\uFF0C\u65B0\u4F1A\u8BDD\u6309\u62A5\u4EF7\u9009\u62E9\u3002\u9501\u5B9A\u7AEF\u70B9\u4E0D\u53EF\u7528\u65F6\u6682\u505C\uFF0C\u5207\u6362\u7B56\u7565\u53EF\u89E3\u9664\u3002" : w.strategy === "price" ? "\u7531 OpenRouter \u6309\u4EF7\u683C\u4ECE\u4F4E\u5230\u9AD8\u5C1D\u8BD5\u53EF\u7528\u7AEF\u70B9\u3002\u9762\u677F\u6309\u914D\u7F6E\u6BD4\u4F8B\u4F30\u7B97\uFF0C\u5B9E\u9645\u9009\u62E9\u53EF\u80FD\u4E0D\u540C\u3002" : "\u6839\u636E\u4E0A\u4E00\u8F6E\u7528\u91CF\u4F30\u7B97\u7F13\u5B58\u6536\u76CA\u3002\u5207\u6362\u7AEF\u70B9\u6309\u65E0\u7F13\u5B58\u8BA1\uFF0C\u9884\u8BA1\u8282\u7701\u8D85\u8FC7 5% \u624D\u5207\u6362\u3002"), /* @__PURE__ */ React.createElement("small", null, "\u7B56\u7565\u9002\u7528\u4E8E\u6240\u6709\u4F1A\u8BDD\u7684\u4E3B\u6A21\u578B\u9009\u9879\u3002\u53C2\u8003\u4EF7\u6309\u914D\u7F6E\u6BD4\u4F8B\u8BA1\u7B97\uFF0C\u5355\u72EC\u6307\u5B9A\u7684\u7AEF\u70B9\u4F18\u5148\u3002")), /* @__PURE__ */ React.createElement("div", { className: "orgrid" }, card(
    w.pin ? "\u624B\u52A8\u9501\u5B9A" : "\u6700\u4F4E\u53C2\u8003\u4EF7",
    currency(active?.cost),
    active?.tag || "\u6682\u65E0\u53EF\u7528\u7AEF\u70B9"
  ), card("\u53EF\u7528\u7AEF\u70B9", candidates.length + " / " + rows.length), card(
    "\u6700\u4F4E\u8F93\u5165\u4EF7",
    currency(
      candidates.length && fx ? Math.min(...candidates.map((r) => r.prompt)) : null
    ),
    "\u672A\u547D\u4E2D \xB7 \u5143 / \u767E\u4E07 token"
  )), /* @__PURE__ */ React.createElement("details", { onToggle: (e) => expand(e.currentTarget.open) }, /* @__PURE__ */ React.createElement("summary", null, "\u5BC6\u94A5\u4E0E\u4F59\u989D \xB7", " ", keys === void 0 ? "\u8BFB\u53D6\u4E2D" : keys?.ref ? "\u5DF2\u914D\u7F6E" : keys ? "\u672A\u914D\u7F6E\uFF0C\u70B9\u51FB\u6DFB\u52A0" : "\u8BFB\u53D6\u5931\u8D25"), /* @__PURE__ */ React.createElement("div", { className: "orbox" }, /* @__PURE__ */ React.createElement("div", { className: "orline" }, !!keys?.keys.length && /* @__PURE__ */ React.createElement(
    "select",
    {
      "aria-label": "\u9009\u62E9\u5BC6\u94A5",
      disabled: busy,
      value: keys?.ref || "",
      onChange: (e) => account({ ref: e.target.value })
    },
    keys?.keys.map((k) => /* @__PURE__ */ React.createElement("option", { key: k.ref, value: k.ref }, k.name, " \xB7 \u2022\u2022\u2022\u2022 ", k.suffix || "\u672A\u914D\u7F6E"))
  ), /* @__PURE__ */ React.createElement("button", { onClick: () => A(!adding) }, adding ? "\u53D6\u6D88" : "+ \u6DFB\u52A0\u5BC6\u94A5")), adding && /* @__PURE__ */ React.createElement(
    "form",
    {
      onSubmit: (e) => {
        e.preventDefault();
        const f = e.currentTarget;
        account({
          name: f.elements.alias.value,
          secret: f.elements.secret.value
        });
        f.elements.secret.value = "";
      }
    },
    /* @__PURE__ */ React.createElement(
      "input",
      {
        name: "alias",
        placeholder: "\u5BC6\u94A5\u522B\u540D",
        maxLength: "32",
        required: true
      }
    ),
    /* @__PURE__ */ React.createElement(
      "input",
      {
        name: "secret",
        type: "password",
        autoComplete: "new-password",
        placeholder: "OpenRouter API Key",
        required: true
      }
    ),
    /* @__PURE__ */ React.createElement("button", { disabled: busy, className: "orprimary" }, "\u9A8C\u8BC1\u5E76\u542F\u7528")
  ), keys?.valid ? /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { className: "orgrid" }, card("\u8D26\u6237\u4F59\u989D", money(keys.balance)), card(
    "\u5BC6\u94A5\u9650\u989D",
    keys.limit == null ? "\u672A\u8BBE\u9650\u989D" : money(keys.limit)
  ), card(
    "\u5BC6\u94A5\u5269\u4F59",
    keys.remaining == null ? "\u672A\u8BBE\u9650\u989D" : money(keys.remaining)
  ), card("\u4ECA\u65E5\u7528\u91CF", money(keys.daily)), card("\u672C\u5468\u7528\u91CF", money(keys.weekly)), card("\u672C\u6708\u7528\u91CF", money(keys.monthly))), /* @__PURE__ */ React.createElement("small", null, "\u7D2F\u8BA1 ", money(keys.usage), " \xB7 \u6709\u6548\u9884\u7B97\u5269\u4F59 ", money(keys.budget), " \xB7 \u91CD\u7F6E\u5468\u671F", " ", { daily: "\u6BCF\u65E5", weekly: "\u6BCF\u5468", monthly: "\u6BCF\u6708" }[keys.reset] || "\u672A\u8BBE\u7F6E", " ", "\xB7 \u4E0B\u6B21\u91CD\u7F6E ", date(keys.resets), " \xB7 \u5230\u671F", " ", keys.expires ? date(keys.expires) : "\u672A\u8BBE\u7F6E", " \xB7 \u514D\u8D39\u8BF7\u6C42\u4ECA\u65E5\u5269\u4F59 ", keys.free?.remaining ?? "\u2014", " \xB7 \u66F4\u65B0\u4E8E", " ", clock(keys.at))) : /* @__PURE__ */ React.createElement("small", null, keys === void 0 ? "\u6B63\u5728\u8BFB\u53D6\u989D\u5EA6\u2026" : keys && !keys.ref ? "\u65E0\u9700\u5BC6\u94A5\u5373\u53EF\u67E5\u770B\u884C\u60C5\u3002\u6DFB\u52A0\u5E76\u9A8C\u8BC1\u5BC6\u94A5\u540E\u5373\u53EF\u5728\u4F1A\u8BDD\u4E2D\u4F7F\u7528\u8DEF\u7531\u3002" : "\u5BC6\u94A5\u6216\u8D26\u6237\u6682\u4E0D\u53EF\u7528"), expanded && /* @__PURE__ */ React.createElement(Trends, { key: keys?.ref || "empty", rate, account: keys }))), /* @__PURE__ */ React.createElement("details", null, /* @__PURE__ */ React.createElement("summary", null, "\u5E94\u7528\u540D\u79F0\u3000", w.appName), /* @__PURE__ */ React.createElement("form", { className: "orbox", onSubmit: saveName }, /* @__PURE__ */ React.createElement("div", { className: "orline" }, /* @__PURE__ */ React.createElement(
    "input",
    {
      "aria-label": "\u5E94\u7528\u540D\u79F0",
      style: { flex: 1, minWidth: 0 },
      placeholder: "DSH",
      maxLength: 100,
      disabled: busy,
      value: nameDraft ?? w.appName,
      onChange: (e) => setNameDraft(e.target.value)
    }
  ), /* @__PURE__ */ React.createElement("button", { type: "submit", disabled: busy || nameDraft == null }, "\u4FDD\u5B58\u540D\u79F0")), /* @__PURE__ */ React.createElement("small", null, "\u968F\u5BF9\u8BDD\u8BF7\u6C42\u53D1\u9001\u7ED9 OpenRouter\u3002\u6E05\u7A7A\u540E\u4FDD\u5B58\u53EF\u6062\u590D\u9ED8\u8BA4\u540D\u79F0 DSH\u3002"))), /* @__PURE__ */ React.createElement("details", null, /* @__PURE__ */ React.createElement("summary", null, "\u8BA1\u4EF7\u53C2\u6570\u4E0E\u8DEF\u7531\u3000", w.pin || modes[w.strategy]), /* @__PURE__ */ React.createElement("div", { className: "orbox" }, /* @__PURE__ */ React.createElement("div", { className: "orline" }, [
    ["input", "\u8F93\u5165\u5360\u6BD4"],
    ["hit", "\u8F93\u5165\u7F13\u5B58\u547D\u4E2D\u7387"]
  ].map(([k, label]) => /* @__PURE__ */ React.createElement("label", { key: k }, label, " ", /* @__PURE__ */ React.createElement(
    "input",
    {
      "aria-label": label,
      type: "number",
      min: "0",
      max: "100",
      value: values[k],
      onChange: (e) => D({ ...values, [k]: e.target.value })
    }
  ), "%")), /* @__PURE__ */ React.createElement(
    "button",
    {
      disabled: busy || !draft || values.input === "" || values.hit === "",
      onClick: () => save({ input: +values.input, hit: +values.hit })
    },
    "\u5E94\u7528"
  )), /* @__PURE__ */ React.createElement("small", null, "\u7EFC\u5408\u4EF7\u6309\u8F93\u5165\u3001\u7F13\u5B58\u8BFB\u4E0E\u8F93\u51FA\u5360\u6BD4\u52A0\u6743\u3002\u667A\u80FD\u7701\u94B1\u9996\u8F6E\u4F7F\u7528\u8FD9\u91CC\u7684\u6BD4\u4F8B\uFF0C\u540E\u7EED\u4F18\u5148\u53C2\u8003\u5B9E\u9645\u7528\u91CF\u3002"))), msg && /* @__PURE__ */ React.createElement("div", { role: "status", className: "ormeta" }, msg), /* @__PURE__ */ React.createElement("div", { className: "orline orbar" }, /* @__PURE__ */ React.createElement("div", null, Object.keys(tabs).map((t) => /* @__PURE__ */ React.createElement(
    "button",
    {
      key: t,
      "aria-pressed": tab === t,
      onClick: () => {
        T(t);
        if (field !== "cost" && field !== "tag") O(["cost", 1]);
      }
    },
    t
  ))), /* @__PURE__ */ React.createElement(
    "input",
    {
      placeholder: "\u641C\u7D22 " + rows.length + " \u4E2A\u7AEF\u70B9",
      value: filter,
      onChange: (e) => F(e.target.value)
    }
  )), /* @__PURE__ */ React.createElement("div", { className: "orline" }, /* @__PURE__ */ React.createElement("small", null, tab !== "\u62A5\u4EF7" && "\u7EFC\u5408\u4EF7\u6309\u5143 / \u767E\u4E07 token \u8BA1 \xB7 ", tab === "\u6027\u80FD" ? "\u8FD1 30 \u5206\u949F \xB7 \u5EF6\u8FDF\u4E0E\u4E2D\u4F4D\u541E\u5410 \xB7 " + clock(statsTime) + (now - statsTime > 12e4 ? "\uFF08\u6570\u636E\u5EF6\u8FDF\u6216\u7F3A\u5931\uFF09" : "") : tab === "\u62A5\u4EF7" ? "\u4EBA\u6C11\u5E01 / \u767E\u4E07 token \xB7 \u70B9\u51FB\u5217\u540D\u6392\u5E8F" : tab === "\u89C4\u683C" ? "\u4E0A\u4E0B\u6587\u4E0E\u8F93\u51FA\u4E0A\u9650\u5355\u4F4D\u4E3A token" : "\u5404\u65F6\u95F4\u6BB5\u8BF7\u6C42\u6210\u529F\u7387"), /* @__PURE__ */ React.createElement("button", { disabled: !w.pin || busy, onClick: () => save({ pin: "" }) }, w.pin ? "\u89E3\u9664\u624B\u52A8\u9501\u5B9A" : modes[w.strategy])), /* @__PURE__ */ React.createElement("div", { className: "ortable" }, /* @__PURE__ */ React.createElement("table", null, /* @__PURE__ */ React.createElement("thead", null, /* @__PURE__ */ React.createElement("tr", null, [["tag", "\u4F9B\u5E94\u5546"], ...columns].map(([k, l]) => /* @__PURE__ */ React.createElement("th", { key: k }, /* @__PURE__ */ React.createElement("button", { onClick: () => O([k, k === field ? -dir : 1]) }, l, field === k ? dir > 0 ? " \u2191" : " \u2193" : ""))), /* @__PURE__ */ React.createElement("th", null, "\u8DEF\u7531"))), /* @__PURE__ */ React.createElement("tbody", null, visible.map((r) => /* @__PURE__ */ React.createElement("tr", { key: r.tag, className: active === r ? "oractive" : "" }, /* @__PURE__ */ React.createElement("td", { title: r.provider }, r.tag, !r.active && " \xB7 \u4E0D\u53EF\u7528"), columns.map(([k]) => /* @__PURE__ */ React.createElement("td", { key: k }, fmt(r, k))), /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement(
    "button",
    {
      disabled: busy || !r.active,
      onClick: () => save({ pin: w.pin === r.tag ? "" : r.tag })
    },
    w.pin === r.tag ? "\u89E3\u9501" : "\u9501\u5B9A"
  )))))), !visible.length && /* @__PURE__ */ React.createElement("p", null, "\u6682\u65E0\u5339\u914D\u7684\u7AEF\u70B9")), /* @__PURE__ */ React.createElement("small", null, "\u4EF7\u683C\u53D6\u81EA OpenRouter\uFF0C\u6309\u65B0\u6D6A\u8D22\u7ECF\u5728\u5CB8\u7F8E\u5143\u5151\u4EBA\u6C11\u5E01\u4E70\u5356\u5747\u4EF7\u6362\u7B97\uFF0C\u4E0D\u542B\u5145\u503C\u624B\u7EED\u8D39\u3002\u6027\u80FD\u53D6\u81EA\u6A21\u578B\u9875\uFF0C\u7F3A\u5931\u503C\u663E\u793A\u4E3A \u2014\u3002"));
}
function RouteIcon({ size = 18 }) {
  return /* @__PURE__ */ React.createElement(
    "svg",
    {
      width: size,
      height: size,
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: "1.8",
      strokeLinecap: "round",
      strokeLinejoin: "round",
      "aria-hidden": "true"
    },
    /* @__PURE__ */ React.createElement("path", { d: "M3 12h4c5 0 4-7 9-7h5m-4-3 4 3-4 3M7 12c5 0 4 7 9 7h5m-4-3 4 3-4 3" })
  );
}
function MarketPage() {
  return /* @__PURE__ */ React.createElement("main", { className: "or-market-page" }, /* @__PURE__ */ React.createElement(Panel, null));
}
function PriceDock({ session, routeSession, directory, openRoutes }) {
  const state = React.useSyncExternalStore(
    (fn) => directory.subscribe(fn),
    () => directory.getSnapshot()
  );
  const selected = state.current?.provider === "openrouter" ? state.current.model : null;
  if (!selected || session.blank || session.running || session.removed)
    return null;
  return /* @__PURE__ */ React.createElement(
    PriceNote,
    {
      key: JSON.stringify([routeSession, selected]),
      sessionId: routeSession,
      selected,
      catalog: state.groups,
      openRoutes
    }
  );
}
const dismissed = /* @__PURE__ */ new Set();
function PriceNote({ sessionId, selected, catalog, openRoutes }) {
  const [note, setNote] = useState(null);
  const [muted, setMuted] = useState(() => dismissed.has(sessionId));
  useEffect(() => {
    if (muted || dismissed.has(sessionId)) return;
    let live = true, checking = false;
    const check = async () => {
      if (document.hidden || checking) return;
      checking = true;
      try {
        const result = await api("price-note", { sessionId, selected });
        if (!live) return;
        if (result.muted) {
          dismissed.add(sessionId);
          setMuted(true);
        } else setNote(result.note);
      } catch {
        if (live) setNote(null);
      } finally {
        checking = false;
      }
    };
    check();
    const timer = setInterval(check, 3e4);
    document.addEventListener("visibilitychange", check);
    return () => {
      live = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [sessionId, selected, catalog, muted]);
  if (!note || muted || dismissed.has(sessionId)) return null;
  function close() {
    dismissed.add(sessionId);
    setMuted(true);
    api("price-note", { sessionId, selected, dismiss: true }).catch(() => {
    });
  }
  return /* @__PURE__ */ React.createElement("aside", { className: "or-price-note", role: "note", "aria-label": "\u4F1A\u8BDD\u4EF7\u683C\u63D0\u793A" }, /* @__PURE__ */ React.createElement(
    "svg",
    {
      width: "15",
      height: "15",
      viewBox: "0 0 20 20",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: "1.5",
      strokeLinecap: "round",
      strokeLinejoin: "round",
      "aria-hidden": "true"
    },
    /* @__PURE__ */ React.createElement("path", { d: "M2 5l6 6 4-4 6 7m-6 0h6V8" })
  ), /* @__PURE__ */ React.createElement("span", null, note.reason, " \xB7 \u5F53\u524D ", note.tag, " ", currency(note.current), "\uFF0C", note.best, " ", "\u53C2\u8003\u4EF7\u66F4\u4F4E\uFF0C\u4E3A ", currency(note.price), " / \u767E\u4E07 token\u3002"), /* @__PURE__ */ React.createElement("button", { type: "button", onClick: openRoutes }, "\u67E5\u770B\u8DEF\u7531"), /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      className: "or-note-close",
      title: "\u672C\u6B21\u4F1A\u8BDD\u4E0D\u518D\u63D0\u793A",
      "aria-label": "\u672C\u6B21\u4F1A\u8BDD\u4E0D\u518D\u63D0\u793A",
      onMouseDown: (e) => e.preventDefault(),
      onClick: close
    },
    "\xD7"
  ));
}
const plugin = {
  inject: ["slots"],
  apply(ctx) {
    const id = "flash-router";
    ctx.inject(["slots", "modelDirectories", "layout"], (scope) => {
      scope.slots.inject(
        "conversation.input.dock",
        () => scope.slots.register(
          {
            name: "conversation.input.dock",
            id: "flash-router-price-note",
            order: 25,
            inject: (sessionId) => ({
              routeSession: String(sessionId),
              directory: scope.modelDirectories.directoryFor(sessionId).store,
              openRoutes: () => scope.layout.selectPanel(id)
            })
          },
          PriceDock
        )
      );
    });
    ctx.slots.inject(
      "sidebar.panellist",
      () => ctx.slots.register(
        { name: "sidebar.panellist", id, order: 20, label: "OpenRouter \u8DEF\u7531" },
        RouteIcon
      )
    );
    ctx.slots.inject(
      "main",
      () => ctx.slots.register({ name: "main", key: id }, MarketPage)
    );
  }
};
var stdin_default = plugin;
const charts = {
  spend: "\u652F\u51FA",
  tokens: "Token \u7528\u91CF",
  requests: "\u8BF7\u6C42\u6B21\u6570",
  balance: "\u8D26\u6237\u4F59\u989D",
  remaining: "\u5BC6\u94A5\u5269\u4F59"
};
const palette = [
  "#3678ed",
  "#159e89",
  "#9161dc",
  "#dc8735",
  "#cf5784",
  "#66849c"
];
const ranges = { hour: "1 \u5C0F\u65F6", day: "1 \u5929", month: "30 \u5929", year: "12 \u4E2A\u6708" };
const groups = {
  model: "\u6A21\u578B",
  provider: "\u4F9B\u5E94\u5546",
  api_key_id: "\u5BC6\u94A5",
  user: "\u521B\u5EFA\u8005"
};
function formatBucket(ms, unit) {
  const s = new Date(ms).toISOString();
  return unit === "minute" ? s.slice(11, 16) : unit === "hour" ? s.slice(5, 10) + " " + s.slice(11, 16) : unit === "day" ? s.slice(5, 10) : s.slice(0, 7);
}
function csvExport(rows) {
  const quote = (x) => '"' + String(x ?? "").replace(/^[=+@\-\t\r]/, "'$&").replaceAll('"', '""') + '"';
  const blob = new Blob(
    ["\uFEFF" + rows.map((r) => r.map(quote).join(",")).join("\r\n")],
    { type: "text/csv;charset=utf-8" }
  );
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "OpenRouter-" + (/* @__PURE__ */ new Date()).toISOString().slice(0, 10) + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1e3);
}
function Trends({ rate, account }) {
  const [period, P] = useState("day"), [group, G] = useState("model"), [metric, V] = useState("spend"), [session, C] = useState(""), [dialog, D] = useState(false);
  const [data, S] = useState(null), [error, E] = useState(""), [busy, B] = useState(false), [hover, H] = useState(null), [focus, F] = useState(""), [version, R] = useState(0), [connErr, CE] = useState(""), [connecting, CB] = useState(false);
  const cloud = !!session;
  const funds = metric === "balance" || metric === "remaining";
  const money = (v) => v == null || !rate ? "\u2014" : "\xA5" + (v * rate).toLocaleString("zh-CN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: v * rate < 1e-4 ? 8 : 4
  });
  const fmt = (v, k = metric) => v == null ? "\u2014" : ["spend", "balance", "remaining", "byok", "credits"].includes(k) ? money(v) : Number(v).toLocaleString("zh-CN");
  const reset = () => {
    H(null);
    F("");
  };
  const select = (k) => {
    V(k);
    reset();
  };
  useEffect(() => {
    if (!session) return;
    return () => {
      api("activity", { op: "disconnect", session }).catch(() => {
      });
    };
  }, [session]);
  useEffect(() => {
    let live = true, polling = false;
    S(null);
    E("");
    reset();
    async function refresh() {
      if (polling) return;
      polling = true;
      B(true);
      try {
        const r = await api("activity", { period, group, session });
        if (live) {
          S({ ...r, at: Date.now() });
          E("");
        }
      } catch (e) {
        if (live) E(e.message);
      } finally {
        polling = false;
        if (live) B(false);
      }
    }
    refresh();
    const timer = setInterval(
      () => {
        if (!document.hidden) refresh();
      },
      cloud ? 6e4 : 3e4
    );
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [period, group, session, version]);
  async function connect(e) {
    e.preventDefault();
    const input = e.currentTarget.elements.analyticsKey;
    const secret = input.value;
    input.value = "";
    CB(true);
    CE("");
    try {
      const v = await api("activity", { op: "connect", secret });
      G("model");
      select("spend");
      C(v.session);
      D(false);
    } catch (e2) {
      CE(e2.message);
    } finally {
      CB(false);
    }
  }
  const { times = [], rows = [], unit = "hour" } = data || {};
  const list = funds ? data?.funds || [] : rows;
  const sum = (arr, k) => arr.some((r) => r[k] != null) ? arr.reduce((a, r) => a + (r[k] ?? 0), 0) : null;
  const index = new Map(times.map((t, i) => [t, i]));
  const series = /* @__PURE__ */ new Map();
  function aggregate(k) {
    const vals2 = times.map(() => null);
    for (const r of ["balance", "remaining"].includes(k) ? data?.funds || [] : rows) {
      const i = index.get(r.bucket);
      if (i == null || r[k] == null) continue;
      vals2[i] = (vals2[i] || 0) + r[k];
    }
    return vals2;
  }
  const totals = aggregate(metric);
  for (const r of list) {
    const i = index.get(r.bucket);
    if (i == null || r[metric] == null) continue;
    const l = funds ? charts[metric] : r.label;
    if (!series.has(l))
      series.set(l, { label: l, values: times.map(() => null), total: 0 });
    const s = series.get(l);
    s.values[i] = (s.values[i] ?? 0) + r[metric];
    s.total += r[metric];
  }
  const ranked = [...series.values()].sort((a, b) => b.total - a.total);
  const grand = sum(rows, metric);
  const chosen = series.get(focus);
  const stack = chosen ? [chosen] : ranked.slice(0, 5);
  if (!chosen && ranked.length > 5)
    stack.push({
      label: "\u5176\u4ED6",
      values: times.map(
        (_, i) => ranked.slice(5).reduce((a, r) => a + (r.values[i] || 0), 0)
      )
    });
  const color = (j) => chosen ? palette[ranked.indexOf(chosen) % palette.length] : palette[j];
  const vals = chosen ? chosen.values : totals;
  const numericVals = vals.filter((v) => v != null);
  const high = Math.max(...numericVals), low = Math.min(...numericVals);
  const margin = Math.max(
    (high - low) * 0.1,
    Math.abs(high) * 2e-3,
    1e-8
  );
  const max = funds && numericVals.length ? high + margin : Math.max(0, ...numericVals);
  const min = funds && numericVals.length ? low - margin : Math.min(0, ...numericVals);
  const span = max - min || 1;
  const y = (v) => 100 * (max - v) / span;
  const has = vals.some((n) => n != null);
  const unitLabel = { minute: "\u5206\u949F", hour: "\u5C0F\u65F6", day: "\u5929", month: "\u6708" }[unit];
  const tokenBreak = [
    ["input", "\u8F93\u5165"],
    ["output", "\u8F93\u51FA"],
    ["reasoning", "\u5176\u4E2D\u63A8\u7406"],
    ["cached", "\u5176\u4E2D\u7F13\u5B58\u8BFB\u53D6"]
  ];
  const numeric = (x) => x == null || !rate ? "" : Number((x * rate).toFixed(10));
  const exportData = () => csvExport(
    funds ? [
      ["\u65F6\u95F4 UTC", "\u4F59\u989D\uFF08\u5143\uFF09", "\u5BC6\u94A5\u5269\u4F59\uFF08\u5143\uFF09"],
      ...list.map((r) => [
        new Date(r.at).toISOString(),
        numeric(r.balance),
        numeric(r.remaining)
      ])
    ] : [
      [
        "\u65F6\u95F4 UTC",
        groups[group],
        "\u652F\u51FA\uFF08\u5143\uFF09",
        "Token",
        "\u8BF7\u6C42",
        "\u8F93\u5165",
        "\u8F93\u51FA",
        "\u63A8\u7406",
        "\u7F13\u5B58\u8BFB\u53D6",
        "\u6C47\u7387"
      ],
      ...rows.filter((r) => !chosen || r.label === focus).map((r) => [
        new Date(r.bucket).toISOString(),
        r.label,
        numeric(r.spend),
        r.tokens,
        r.requests,
        r.input,
        r.output,
        r.reasoning,
        r.cached,
        rate
      ])
    ]
  );
  return /* @__PURE__ */ React.createElement("div", { className: "ort" }, /* @__PURE__ */ React.createElement("div", { className: "orline" }, /* @__PURE__ */ React.createElement("b", null, "\u7528\u91CF\u8D8B\u52BF"), /* @__PURE__ */ React.createElement("div", { className: "otbuttons" }, /* @__PURE__ */ React.createElement("button", { disabled: busy, onClick: () => R(version + 1) }, busy ? "\u8F7D\u5165\u4E2D\u2026" : "\u21BB \u66F4\u65B0"), /* @__PURE__ */ React.createElement("button", { disabled: !list.length || !rate, onClick: exportData }, "\u5BFC\u51FA CSV"), /* @__PURE__ */ React.createElement(
    "button",
    {
      onClick: () => {
        if (cloud) {
          C("");
          G("model");
          select("spend");
        } else D(!dialog);
      }
    },
    cloud ? "\u65AD\u5F00\u5B98\u65B9\u5206\u6790" : dialog ? "\u53D6\u6D88\u8FDE\u63A5" : "\u8FDE\u63A5\u5B98\u65B9\u5206\u6790"
  ))), dialog && /* @__PURE__ */ React.createElement("form", { className: "otconnect", onSubmit: connect }, /* @__PURE__ */ React.createElement("b", null, "\u67E5\u770B OpenRouter \u5B98\u65B9\u5386\u53F2"), /* @__PURE__ */ React.createElement("small", null, "\u8BF7\u4F7F\u7528\u5177\u6709\u5206\u6790\u8BFB\u53D6\u6743\u9650\u7684", /* @__PURE__ */ React.createElement(
    "a",
    {
      target: "_blank",
      rel: "noreferrer",
      href: "https://openrouter.ai/settings/management-keys"
    },
    "\u53EA\u8BFB\u7BA1\u7406\u5BC6\u94A5"
  ), "\u3002\u67E5\u8BE2\u53EF\u80FD\u6DB5\u76D6\u6574\u4E2A\u7EC4\u7EC7\u3002\u5BC6\u94A5\u4EC5\u4FDD\u5B58\u5728\u670D\u52A1\u5185\u5B58\u4E2D\uFF0C\u6700\u957F\u4E00\u5C0F\u65F6\uFF0C\u53EF\u968F\u65F6\u65AD\u5F00\uFF0C\u4E0D\u7528\u4E8E\u63A8\u7406\u3002"), /* @__PURE__ */ React.createElement("div", { className: "orline" }, /* @__PURE__ */ React.createElement(
    "input",
    {
      type: "password",
      name: "analyticsKey",
      autoComplete: "new-password",
      required: true,
      placeholder: "\u7BA1\u7406\u5BC6\u94A5\uFF08\u53EF\u9009\uFF09"
    }
  ), /* @__PURE__ */ React.createElement("button", { className: "orprimary", disabled: connecting }, connecting ? "\u9A8C\u8BC1\u4E2D\u2026" : "\u9A8C\u8BC1\u5E76\u8FDE\u63A5")), connErr && /* @__PURE__ */ React.createElement("div", { className: "orwarn", role: "alert" }, connErr)), /* @__PURE__ */ React.createElement("div", { className: "ottools" }, /* @__PURE__ */ React.createElement("div", { className: "otseg" }, Object.entries(ranges).map(([k, label]) => /* @__PURE__ */ React.createElement("button", { key: k, "aria-pressed": period === k, onClick: () => P(k) }, label))), !funds && /* @__PURE__ */ React.createElement("label", null, "\u6309", " ", /* @__PURE__ */ React.createElement(
    "select",
    {
      "aria-label": "\u8D8B\u52BF\u5206\u7EC4",
      value: group,
      onChange: (e) => G(e.target.value)
    },
    Object.entries(groups).filter(([k]) => cloud || k !== "user").map(([k, v]) => /* @__PURE__ */ React.createElement("option", { value: k, key: k }, v))
  ), " ", "\u5206\u7EC4")), /* @__PURE__ */ React.createElement("small", null, cloud ? "\u5B98\u65B9\u5206\u6790 \xB7 \u7BA1\u7406\u5BC6\u94A5\u6388\u6743\u8303\u56F4" : funds ? "\u672C\u5730\u91C7\u6837 \xB7 \u5F53\u524D\u5BC6\u94A5\u5173\u8054\u8D26\u6237" : group === "api_key_id" ? "\u672C\u5730\u7EDF\u8BA1 \xB7 \u6B64\u63D2\u4EF6\u5168\u90E8\u5BC6\u94A5" : "\u672C\u5730\u7EDF\u8BA1 \xB7 \u5F53\u524D\u5BC6\u94A5\u901A\u8FC7\u672C\u63D2\u4EF6\u5B8C\u6210\u7684\u8BF7\u6C42", " ", "\xB7 UTC \xB7 ", data ? "\u66F4\u65B0\u4E8E " + clock(data.at) + " \u5317\u4EAC\u65F6\u95F4" : "\u7B49\u5F85\u6570\u636E"), error && /* @__PURE__ */ React.createElement("div", { className: "orwarn", role: "alert" }, error), data?.partial && /* @__PURE__ */ React.createElement("div", { className: "orwarn" }, "\u5B98\u65B9\u7ED3\u679C\u6709\u622A\u65AD\u6216\u8FC7\u6EE4\u8B66\u544A\uFF0C\u5408\u8BA1\u53EF\u80FD\u4E0D\u5B8C\u6574\u3002"), account?.historyError && /* @__PURE__ */ React.createElement("div", { className: "orwarn" }, "\u4F59\u989D\u5FEB\u7167\u5199\u5165\u5931\u8D25\u3002"), /* @__PURE__ */ React.createElement("div", { className: "otcards" }, Object.entries(charts).filter(([k]) => !cloud || !["balance", "remaining"].includes(k)).map(([k, title], j) => {
    const v = aggregate(k), peak = Math.max(...v.map((x) => x || 0), 1e-12);
    const total = ["balance", "remaining"].includes(k) ? v.filter((x) => x != null).at(-1) : sum(rows, k);
    return /* @__PURE__ */ React.createElement(
      "button",
      {
        key: k,
        "aria-pressed": metric === k,
        style: { "--tint": palette[j] },
        onClick: () => select(k)
      },
      /* @__PURE__ */ React.createElement("span", null, title),
      /* @__PURE__ */ React.createElement("strong", null, k === "remaining" && account?.valid && account.limit == null ? "\u672A\u8BBE\u9650\u989D" : fmt(total, k)),
      /* @__PURE__ */ React.createElement("div", { "aria-hidden": "true" }, v.map((x, i) => /* @__PURE__ */ React.createElement(
        "i",
        {
          key: i,
          style: {
            height: x == null ? 0 : Math.max(5, 100 * x / peak) + "%"
          }
        }
      )))
    );
  })), /* @__PURE__ */ React.createElement("div", { className: "orline" }, /* @__PURE__ */ React.createElement("b", null, charts[metric], " \xB7 \u6BCF", unitLabel), chosen && /* @__PURE__ */ React.createElement("button", { onClick: () => F("") }, focus, " \xD7"), /* @__PURE__ */ React.createElement("small", null, ["spend", "balance", "remaining"].includes(metric) ? "\u4EBA\u6C11\u5E01 \xB7 \u6309\u5F53\u524D\u6C47\u7387\u6362\u7B97" : metric === "tokens" ? "\u8F93\u5165 + \u8F93\u51FA\uFF08\u542B\u63A8\u7406\uFF09" : "\u6B21")), !has ? /* @__PURE__ */ React.createElement("div", { className: "otempty" }, busy ? "\u6B63\u5728\u52A0\u8F7D\u7EDF\u8BA1\u2026" : error ? "\u67E5\u8BE2\u6682\u4E0D\u53EF\u7528" : !account?.ref && !cloud ? "\u6DFB\u52A0\u63A8\u7406\u5BC6\u94A5\u540E\u5F00\u59CB\u672C\u5730\u7EDF\u8BA1\uFF0C\u6216\u8FDE\u63A5\u5B98\u65B9\u5206\u6790\u67E5\u770B\u5386\u53F2\u3002" : metric === "remaining" && account?.limit == null ? "\u5F53\u524D\u5BC6\u94A5\u672A\u8BBE\u7F6E\u9650\u989D\u3002" : funds ? "\u6B64\u8303\u56F4\u6682\u65E0\u4F59\u989D\u5FEB\u7167\u3002" : "\u6B64\u8303\u56F4\u6682\u65E0\u5DF2\u4E0A\u62A5\u7684\u7528\u91CF\u3002", " ") : /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { className: "otplot" }, /* @__PURE__ */ React.createElement("div", { className: "otaxis" }, [max, (max + min) / 2, min].map((v, i) => /* @__PURE__ */ React.createElement("span", { key: i }, fmt(v)))), /* @__PURE__ */ React.createElement(
    "div",
    {
      className: "otgraph",
      tabIndex: 0,
      role: "slider",
      "aria-label": charts[metric] + "\u8D8B\u52BF\uFF0C\u5DE6\u53F3\u952E\u67E5\u770B",
      "aria-valuemin": 0,
      "aria-valuemax": times.length - 1,
      "aria-valuenow": hover ?? times.length - 1,
      "aria-valuetext": formatBucket(times[hover ?? times.length - 1], unit) + " " + fmt(vals[hover ?? times.length - 1]),
      onKeyDown: (e) => {
        if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) {
          e.preventDefault();
          H(
            e.key === "Home" ? 0 : e.key === "End" ? times.length - 1 : Math.max(
              0,
              Math.min(
                times.length - 1,
                (hover ?? times.length - 1) + (e.key === "ArrowRight" ? 1 : -1)
              )
            )
          );
        } else if (e.key === "Escape") H(null);
      },
      onPointerMove: (e) => {
        const b = e.currentTarget.getBoundingClientRect();
        H(
          Math.max(
            0,
            Math.min(
              times.length - 1,
              Math.floor((e.clientX - b.x) / b.width * times.length)
            )
          )
        );
      },
      onPointerLeave: () => H(null),
      onBlur: () => H(null)
    },
    times.map((t, i) => /* @__PURE__ */ React.createElement(
      "div",
      {
        key: t,
        className: "otcol " + (hover === i ? "othot" : ""),
        onClick: () => H(i)
      },
      !funds && stack.map((s, j) => /* @__PURE__ */ React.createElement(
        "i",
        {
          key: j,
          style: {
            background: color(j),
            height: (s.values[i] ? 100 * s.values[i] / span : 0) + "%"
          }
        }
      ))
    )),
    funds && /* @__PURE__ */ React.createElement(
      "svg",
      {
        className: "otline",
        viewBox: "0 0 100 100",
        preserveAspectRatio: "none"
      },
      vals.map(
        (v, i) => v == null ? null : /* @__PURE__ */ React.createElement("g", { key: i }, i > 0 && vals[i - 1] != null && /* @__PURE__ */ React.createElement(
          "line",
          {
            x1: 100 * (i - 0.5) / times.length,
            x2: 100 * (i + 0.5) / times.length,
            y1: y(vals[i - 1]),
            y2: y(v),
            stroke: palette[0],
            strokeWidth: "2",
            vectorEffect: "non-scaling-stroke"
          }
        ), /* @__PURE__ */ React.createElement(
          "ellipse",
          {
            cx: 100 * (i + 0.5) / times.length,
            cy: y(v),
            rx: ".45",
            ry: "1.65",
            fill: palette[0]
          }
        ))
      )
    ),
    [0, 0.5, 1].map((p) => /* @__PURE__ */ React.createElement(
      "small",
      {
        key: p,
        style: {
          left: 100 * p + "%",
          transform: "translateX(-" + 100 * p + "%)"
        }
      },
      formatBucket(
        times[Math.round((times.length - 1) * p)],
        unit
      )
    )),
    hover != null && times[hover] && /* @__PURE__ */ React.createElement(
      "div",
      {
        className: "ottip",
        style: hover > times.length / 2 ? {
          right: (times.length - hover) / times.length * 100 + "%"
        } : { left: (hover + 1) / times.length * 100 + "%" }
      },
      /* @__PURE__ */ React.createElement("b", null, formatBucket(times[hover], unit), " UTC"),
      /* @__PURE__ */ React.createElement("div", null, charts[metric], "\u3000", fmt(vals[hover])),
      !funds && stack.map(
        (s, j) => s.values[hover] > 0 && /* @__PURE__ */ React.createElement("div", { key: j }, /* @__PURE__ */ React.createElement("i", { style: { background: color(j) } }), s.label, "\u3000", fmt(s.values[hover]))
      )
    )
  )), !funds && /* @__PURE__ */ React.createElement("div", { className: "otlegend" }, stack.map((s, j) => /* @__PURE__ */ React.createElement(
    "button",
    {
      key: j,
      disabled: !series.has(s.label),
      "aria-pressed": focus === s.label,
      onClick: () => F(focus === s.label ? "" : s.label)
    },
    /* @__PURE__ */ React.createElement("i", { style: { background: color(j) } }),
    s.label
  ))), metric === "tokens" && /* @__PURE__ */ React.createElement("div", { className: "otdetail" }, tokenBreak.map(([k, v]) => /* @__PURE__ */ React.createElement("span", { key: k }, v, " ", /* @__PURE__ */ React.createElement("b", null, fmt(
    sum(
      rows.filter((r) => !chosen || r.label === focus),
      k
    ),
    "tokens"
  ))))), metric === "spend" && cloud && /* @__PURE__ */ React.createElement("div", { className: "otdetail" }, "\u5E73\u53F0\u6263\u8D39 ", money(sum(rows, "credits")), " \xB7 \u81EA\u5E26\u5BC6\u94A5\u4F30\u7B97", " ", money(sum(rows, "byok"))), !funds && /* @__PURE__ */ React.createElement("details", null, /* @__PURE__ */ React.createElement("summary", null, "\u67E5\u770B", groups[group], "\u660E\u7EC6 \xB7 ", ranked.length, " \u9879"), /* @__PURE__ */ React.createElement("div", { className: "otlist" }, ranked.map((s) => /* @__PURE__ */ React.createElement(
    "button",
    {
      key: s.label,
      onClick: () => F(focus === s.label ? "" : s.label)
    },
    /* @__PURE__ */ React.createElement("span", null, s.label),
    /* @__PURE__ */ React.createElement("meter", { min: "0", max: grand || 1, value: s.total }),
    /* @__PURE__ */ React.createElement("b", null, fmt(s.total))
  ))))), /* @__PURE__ */ React.createElement("small", null, cloud ? "\u5B98\u65B9\u652F\u51FA\u5305\u542B\u81EA\u5E26\u5BC6\u94A5\u7684\u4F30\u7B97\u8D39\u7528\u3002" : "\u672C\u5730\u8BB0\u5F55\u81EA\u542F\u7528\u540E\u5F00\u59CB\uFF0C\u4F59\u989D\u6309\u9762\u677F\u6253\u5F00\u65F6\u7684\u5FEB\u7167\u5C55\u793A\uFF0C\u4E0D\u8865\u9F50\u7A7A\u7F3A\u3002", rows.some((r) => r.missingTokens || r.missingCost) ? " \u90E8\u5206\u54CD\u5E94\u7F3A\u5C11\u7528\u91CF\u6216\u8D39\u7528\uFF0C\u5408\u8BA1\u4EC5\u542B\u5DF2\u4E0A\u62A5\u6570\u636E\u3002" : ""));
}

const pluginEntry=module.exports.default;const apply=pluginEntry.apply;pluginEntry.apply=ctx=>{ctx.effect(()=>{const style=document.createElement('style');style.textContent=".orx {\n  --line: color-mix(in srgb, currentColor 12%, transparent);\n  --wash: color-mix(in srgb, currentColor 4%, transparent);\n  --blue: #3975e8;\n  font:\n    13px/1.55 system-ui,\n    sans-serif;\n  font-variant-numeric: tabular-nums;\n  padding: 8px 3px 28px;\n  min-width: 0;\n  width: 100%;\n  box-sizing: border-box;\n  overflow: auto;\n  max-height: 100%;\n}\n.orx * {\n  box-sizing: border-box;\n}\n.orx button,\n.orx select,\n.orx input {\n  font: inherit;\n  color: inherit;\n  border: 1px solid var(--line);\n  border-radius: 8px;\n  padding: 5px 9px;\n  background: transparent;\n  min-width: 0;\n}\n.orx button,\n.orx summary {\n  cursor: pointer;\n}\n.orx button:disabled {\n  opacity: 0.55;\n  cursor: default;\n}\n.orx button:hover:not(:disabled),\n.orx button[aria-pressed='true'],\n.orx .oractive {\n  background: #4a87fa19;\n  color: var(--blue);\n}\n.orx small,\n.ormeta {\n  font-size: 12px;\n  opacity: 0.72;\n  display: block;\n}\n.ormeta {\n  margin: 6px 0 10px;\n}\n.orwarn {\n  color: #c67c16;\n  font-size: 12px;\n}\n.orline,\n.orwide {\n  display: flex;\n  gap: 6px;\n  align-items: center;\n  justify-content: space-between;\n  flex-wrap: wrap;\n}\n.orx .orwide {\n  width: 100%;\n  padding: 10px;\n  text-align: left;\n}\n.orwide span,\n.orx td button {\n  color: var(--blue);\n}\n.orgrid {\n  display: grid;\n  grid-template-columns: repeat(3, minmax(0, 1fr));\n  gap: 7px;\n  margin: 10px 0;\n}\n.orcard {\n  padding: 10px 12px;\n  background: var(--wash);\n  border-radius: 10px;\n  overflow-wrap: anywhere;\n}\n.orcard:first-child {\n  background: #4886ff16;\n}\n.orcard:first-child strong {\n  color: var(--blue);\n}\n.orcard strong {\n  font-size: clamp(15px, 1.4vw, 20px);\n  display: block;\n  letter-spacing: -0.5px;\n}\n.orbox {\n  padding: 10px;\n  border: 1px solid var(--line);\n  border-radius: 10px;\n  margin: 6px 0;\n}\n.orbox form {\n  display: grid;\n  gap: 6px;\n  margin: 8px 0;\n}\n.orbox > input,\n.oritem {\n  width: 100%;\n  text-align: left;\n}\n.orx .oritem {\n  border: 0;\n}\n.orx details {\n  padding: 8px 0;\n  border-bottom: 1px solid var(--line);\n}\n.orx label input {\n  width: 68px;\n}\n.orx select {\n  max-width: 70%;\n}\n.orbar {\n  margin: 14px 0 7px;\n}\n.orbar input {\n  width: 138px;\n}\n.orbar button,\n.orx th button,\n.orx td button {\n  border: none;\n}\n.orbar button {\n  padding: 6px 10px;\n}\n.ortable {\n  max-height: 390px;\n  overflow: auto;\n  margin: 5px 0 10px;\n}\n.orx table {\n  font-size: 12px;\n  width: 100%;\n  border-collapse: separate;\n  border-spacing: 0;\n  text-align: right;\n  white-space: nowrap;\n}\n.orx th,\n.orx td {\n  padding: 6px 4px;\n  border-bottom: 1px solid var(--line);\n  text-align: right;\n}\n.orx th {\n  position: sticky;\n  top: 0;\n  background: var(--dsw-alias-bg-base, Canvas);\n  z-index: 1;\n}\n.orx th button,\n.orx td button {\n  padding: 3px 1px;\n}\n.orx th:first-child,\n.orx td:first-child {\n  text-align: left;\n  white-space: normal;\n  overflow-wrap: anywhere;\n  min-width: 96px;\n  max-width: 160px;\n}\n.orx tr:hover {\n  background: var(--wash);\n}\n.orx .orprimary {\n  background: var(--blue);\n  color: white;\n}\n.orbox .orline + small {\n  margin-top: 8px;\n}\n\n.or-market-page {\n  width: 100%;\n  height: 100%;\n  min-width: 0;\n  min-height: 0;\n  overflow: auto;\n  box-sizing: border-box;\n  padding: clamp(16px, 3vw, 44px);\n}\n.or-market-page .orx {\n  margin: 0 auto;\n  max-width: 1100px;\n  max-height: none;\n  overflow: visible;\n  font-size: 14px;\n}\n.or-market-page .orgrid {\n  gap: 12px;\n  margin: 16px 0;\n}\n.or-market-page .orcard {\n  padding: 14px 16px;\n}\n.or-market-page .orcard strong {\n  font-size: 23px;\n}\n.or-market-page .ortable {\n  max-height: max(360px, 54vh);\n}\n.or-market-page table {\n  font-size: 13px;\n}\n.or-market-page .orx :is(td, th) {\n  padding: 8px;\n}\n.or-market-page .orx td:first-child {\n  max-width: 235px;\n}\n.or-market-page .orbar input {\n  width: min(220px, 100%);\n}\n@media (max-width: 580px) {\n  .or-market-page .orcard {\n    padding: 8px;\n  }\n  .or-market-page .orcard strong {\n    font-size: 16px;\n  }\n  .or-market-page .orgrid {\n    gap: 5px;\n  }\n}\n.orofficial {\n  margin-top: 12px;\n  padding: 12px 15px;\n  border: 1px solid var(--line);\n  border-radius: 12px;\n  overflow-x: auto;\n}\n.orofficial a {\n  font-size: 12px;\n  color: var(--blue);\n}\n.orofficial table {\n  margin: 5px 0 9px;\n}\n.orofficial tbody td:last-child {\n  color: var(--blue);\n}\n.orofficial small {\n  white-space: normal;\n}\n.orx .ortable {\n  container-type: inline-size;\n  --or-name: clamp(105px, 24cqi, 212px);\n  --or-base: var(--dsw-alias-bg-base, Canvas);\n  isolation: isolate;\n}\n.orx .ortable tr > :is(th, td):nth-child(-n + 2) {\n  position: sticky;\n  z-index: 1;\n  background: var(--or-base);\n}\n.orx .ortable tr > :is(th, td):first-child {\n  left: 0;\n  min-width: var(--or-name);\n  width: var(--or-name);\n  max-width: var(--or-name);\n  box-sizing: border-box;\n}\n.orx .ortable tr > :is(th, td):nth-child(2) {\n  left: var(--or-name);\n  min-width: 87px;\n  font-weight: 600;\n  border-right: 1px solid var(--line);\n  padding-right: 12px;\n}\n.orx .ortable tr.oractive > td:nth-child(-n + 2) {\n  background: color-mix(in srgb, var(--blue) 10%, var(--or-base));\n}\n.orx .ortable thead tr > th {\n  z-index: 2;\n}\n.orx .ortable thead tr > th:nth-child(-n + 2) {\n  z-index: 3;\n}\n.ort {\n  margin-top: 18px;\n  border-top: 1px solid var(--line);\n  padding: 18px 2px 4px;\n  container-type: inline-size;\n}\n.ort > .orline > b {\n  font-size: 15px;\n}\n.ort .otbuttons,\n.ort .otseg,\n.ort .ottools,\n.ort .otlegend,\n.ort .otdetail {\n  display: flex;\n  align-items: center;\n  gap: 6px;\n  flex-wrap: wrap;\n}\n.ort .ottools {\n  justify-content: space-between;\n  margin: 16px 0 7px;\n}\n.ort .ottools select {\n  max-width: none;\n}\n.ort .otseg {\n  background: var(--wash);\n  border-radius: 10px;\n  padding: 3px;\n}\n.ort .otseg button,\n.ort .otlegend button {\n  border: 0;\n}\n.ort .otseg button[aria-pressed='true'] {\n  background: var(--dsw-alias-bg-base, Canvas);\n  box-shadow: 0 1px 5px #0001;\n  color: var(--blue);\n}\n.ort .otcards {\n  display: grid;\n  grid-template-columns: repeat(auto-fit, minmax(135px, 1fr));\n  margin: 14px 0 20px;\n  gap: 9px;\n}\n.ort .otcards button {\n  text-align: left;\n  padding: 12px;\n  background: var(--wash);\n  border: 1px solid transparent;\n  border-radius: 12px;\n  overflow-wrap: anywhere;\n}\n.ort .otcards button[aria-pressed='true'] {\n  background: color-mix(in srgb, var(--tint) 7%, transparent);\n  color: inherit;\n  border-color: var(--tint);\n}\n.ort .otcards span {\n  font-size: 12px;\n  opacity: 0.77;\n}\n.ort .otcards strong {\n  display: block;\n  font-size: clamp(15px, 2cqi, 20px);\n  margin: 3px 0 10px;\n  letter-spacing: -0.4px;\n}\n.ort .otcards div {\n  display: flex;\n  height: 30px;\n  gap: 2px;\n  align-items: flex-end;\n  border-bottom: 1px solid var(--line);\n}\n.ort .otcards i {\n  flex: 1;\n  background: var(--tint);\n  border-radius: 2px 2px 0 0;\n  opacity: 0.8;\n}\n.otplot {\n  display: flex;\n  gap: 10px;\n  margin: 20px 8px 35px 0;\n  height: 180px;\n}\n.otaxis {\n  display: flex;\n  flex-direction: column;\n  justify-content: space-between;\n  text-align: right;\n  font-size: 11px;\n  opacity: 0.65;\n  margin: -8px 0;\n}\n.otgraph {\n  position: relative;\n  flex: 1;\n  display: flex;\n  min-width: 0;\n  border-block: 1px dashed var(--line);\n  cursor: crosshair;\n  outline-offset: 4px;\n  background: linear-gradient(\n    transparent calc(50% - 0.5px),\n    var(--line) 50%,\n    transparent calc(50% + 0.5px)\n  );\n}\n.otgraph > small {\n  position: absolute;\n  bottom: -25px;\n  white-space: nowrap;\n  font-size: 11px;\n}\n.otcol {\n  flex: 1;\n  display: flex;\n  justify-content: flex-start;\n  flex-direction: column-reverse;\n  align-items: center;\n  min-width: 0;\n}\n.otcol i {\n  width: 76%;\n  max-width: 42px;\n}\n.otcol i:last-child {\n  border-radius: 3px 3px 0 0;\n}\n.othot {\n  background: #487af01a;\n}\n.otline {\n  position: absolute;\n  inset: 0;\n  width: 100%;\n  height: 100%;\n  pointer-events: none;\n  overflow: visible;\n}\n.ottip {\n  pointer-events: none;\n  position: absolute;\n  top: 4px;\n  z-index: 2;\n  background: #17243b;\n  color: white;\n  font-size: 12px;\n  max-width: 48%;\n  word-break: break-word;\n  padding: 9px 12px;\n  border-radius: 9px;\n  box-shadow: 0 4px 16px #0002;\n}\n.otlegend i,\n.ottip i {\n  display: inline-block;\n  width: 9px;\n  height: 9px;\n  border-radius: 3px;\n  margin-right: 6px;\n}\n.ort .otlegend button {\n  font-size: 12px;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n  overflow: hidden;\n  max-width: 100%;\n}\n.ort .otdetail {\n  background: var(--wash);\n  border-radius: 8px;\n  padding: 10px;\n  justify-content: space-around;\n  margin: 8px 0;\n  font-size: 12px;\n}\n.ort .otconnect {\n  padding: 13px;\n  background: var(--wash);\n  border-radius: 10px;\n}\n.ort .otconnect input {\n  flex: 1;\n}\n.ort a {\n  color: var(--blue);\n}\n.ort .otlist {\n  overflow: auto;\n  max-height: 255px;\n}\n.ort .otlist button {\n  display: grid;\n  grid-template-columns: 1.5fr 1fr minmax(90px, auto);\n  align-items: center;\n  gap: 12px;\n  border: 0;\n  width: 100%;\n  text-align: left;\n  overflow-wrap: anywhere;\n}\n.ort meter {\n  width: 100%;\n  min-width: 0;\n}\n.ort .otlist b {\n  text-align: right;\n}\n.ort > small:last-child {\n  margin-top: 12px;\n}\n.otempty {\n  display: grid;\n  place-items: center;\n  text-align: center;\n  min-height: 112px;\n  padding: 12px;\n  border: 1px dashed var(--line);\n  border-radius: 10px;\n  margin-top: 10px;\n  font-size: 13px;\n  opacity: 0.75;\n}\n@container (max-width:510px) {\n  .ort .otcards {\n    grid-template-columns: repeat(2, minmax(0, 1fr));\n  }\n  .ort .otcards button {\n    padding: 9px;\n  }\n  .ort .otseg {\n    gap: 1px;\n  }\n  .ort .otseg button {\n    font-size: 12px;\n    padding: 5px 7px;\n  }\n  .ort .otplot {\n    height: 155px;\n  }\n  .ort .ottip {\n    font-size: 10px;\n    padding: 5px;\n    max-height: 150px;\n    overflow: auto;\n  }\n}\n.ort .otcards button:hover:not([aria-pressed='true']) {\n  background: var(--wash);\n  color: inherit;\n  border-color: var(--line);\n}\n.ort .otcards button:focus-visible,\n.ort .otgraph:focus-visible {\n  outline: 2px solid var(--blue);\n  outline-offset: 2px;\n}\n.ort .otcards i {\n  min-width: 0;\n}\n.ort .otcards div {\n  gap: 1px;\n}\n.ort .otcards button {\n  min-width: 0;\n}\n.orpolicy {\n  margin: 14px 0 8px;\n  padding: 12px 14px;\n  border: 1px solid var(--line);\n  border-radius: 12px;\n}\n.orpolicy small {\n  margin-top: 6px;\n}\n.orchoices {\n  display: flex;\n  flex-wrap: wrap;\n  gap: 3px;\n  background: var(--wash);\n  padding: 3px;\n  border-radius: 10px;\n}\n.orx .orchoices button {\n  border: 0;\n  font-size: 13px;\n}\n.orx .orchoices button[aria-pressed='true'] {\n  font-weight: 600;\n  background: var(--dsw-alias-bg-base, Canvas);\n  color: var(--blue);\n  box-shadow: 0 1px 4px #0001;\n}\n.or-price-note {\n  display: flex;\n  gap: 7px;\n  align-items: center;\n  max-width: 100%;\n  padding: 4px 8px;\n  color: color-mix(in srgb, currentColor 76%, transparent);\n  font:\n    12px/1.5 system-ui,\n    sans-serif;\n  font-variant-numeric: tabular-nums;\n  background: color-mix(in srgb, #4984df 6%, transparent);\n  border-radius: 9px;\n  margin: 0 0 5px;\n}\n.or-price-note svg {\n  color: #5984ca;\n  flex: none;\n}\n.or-price-note span {\n  flex: 1;\n  overflow-wrap: anywhere;\n  min-width: 0;\n}\n.or-price-note button {\n  border: 0;\n  padding: 4px;\n  cursor: pointer;\n  font: inherit;\n  white-space: nowrap;\n  color: #3975db;\n  background: transparent;\n  border-radius: 6px;\n}\n.or-price-note .or-note-close {\n  font-size: 18px;\n  line-height: 18px;\n  padding: 4px 7px;\n  color: inherit;\n}\n.or-price-note button:hover {\n  background: color-mix(in srgb, currentColor 9%, transparent);\n}\n";document.head.append(style);return ()=>style.remove()});apply(ctx)};return pluginEntry}})