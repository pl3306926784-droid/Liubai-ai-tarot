/* 小手机 AI 中转（Cloudflare Workers）
 * 作用：网页 → 这个中转 → 智谱 GLM。智谱的 Key 只存在 Cloudflare 的「密钥」里，网页拿不到。
 *
 * 需要配置（Cloudflare 后台 → 这个 Worker → Settings → Variables and Secrets）：
 *   ZHIPU_KEY     （必填，类型选 Secret）  智谱的 API Key
 *   MODEL         （可选，Text）           默认 glm-4-flash
 *   DAILY_LIMIT   （可选，Text）           每个访客每天最多几次，默认 40
 *   ALLOWED_ORIGINS（可选，Text）          允许调用的网页地址，逗号分隔；不填则不限制来源
 *   READ_LIMIT    （可选，Text）           每个访客每天最多读几次网页，默认 30
 *   JINA_KEY      （可选，Secret）         Jina 的免费 Key；不填也能用（有限速），读不到时会自动改用直接抓取
 *
 * 路径：POST /  聊天；POST /read  读网页（body: {"url":"https://..."}）
 * 可选绑定（Settings → Bindings → KV namespace，变量名填 RATE）：用来做「每人每天次数限制」。不绑定则不限次数。
 */

const UPSTREAM = 'https://open.bigmodel.cn/api/paas/v4/chat/completions';
const MAX_MESSAGES = 40;       // 一次最多带多少条消息
const MAX_CHARS = 24000;       // 所有消息加起来最多多少字（读网页时要放得下网页正文）
const MAX_OUT_TOKENS = 3000;   // 一次回复最多多少 token
const MAX_PAGE_CHARS = 6000;   // 读网页：最多返回多少字

/* ---------- 每人每天次数限制（绑定了 KV 才生效）。超限返回 true ---------- */
async function overLimit(env, request, prefix, limit) {
  if (!env.RATE) return false;
  const ip = request.headers.get('CF-Connecting-Ip') || request.headers.get('CF-Connecting-IP') || 'unknown';
  const day = new Date().toISOString().slice(0, 10);
  const k = prefix + ':' + day + ':' + ip;
  try {
    const used = parseInt(await env.RATE.get(k), 10) || 0;
    if (used >= limit) return true;
    await env.RATE.put(k, String(used + 1), { expirationTtl: 172800 });
  } catch (e) { /* 计数服务出问题时不影响正常使用 */ }
  return false;
}

/* ---------- 读网页 ---------- */
function checkUrl(raw) {
  let u;
  try { u = new URL(String(raw || '').trim()); } catch (e) { return null; }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
  if (u.username || u.password || String(raw).length > 2000) return null;
  const h = u.hostname.toLowerCase();
  if (h === 'localhost' || h.endsWith('.local') || h.endsWith('.internal') || h.indexOf(':') >= 0 || /^\d+\.\d+\.\d+\.\d+$/.test(h) || h.indexOf('.') < 0) return null;
  return u.toString();
}
function htmlToText(html) {
  let title = (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '';
  let t = html
    .replace(/<(script|style|noscript|svg|iframe|head)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<\/(p|div|li|tr|h[1-6]|section|article|blockquote)>|<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
    .replace(/[ \t\f\r]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  title = title.replace(/\s+/g, ' ').trim();
  return (title ? '标题：' + title + '\n\n' : '') + t;
}
async function timedFetch(url, opt, ms) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), ms);
  try { return await fetch(url, Object.assign({}, opt, { signal: ctl.signal })); }
  finally { clearTimeout(timer); }
}
async function readPage(url, env) {
  // 1) 先用 Jina Reader（转成干净的 Markdown）
  try {
    const headers = { 'Accept': 'text/plain', 'X-Return-Format': 'markdown' };
    if (env.JINA_KEY) headers['Authorization'] = 'Bearer ' + env.JINA_KEY;
    const r = await timedFetch('https://r.jina.ai/' + url, { headers: headers }, 20000);
    if (r.ok) {
      const t = (await r.text()).trim();
      if (t.length > 80) return { text: t, via: 'jina' };
    }
  } catch (e) { /* 失败就走下面的直接抓取 */ }
  // 2) 兜底：Worker 自己去抓，粗略去掉标签
  const r = await timedFetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; XiaoshoujiReader/1.0)', 'Accept': 'text/html,text/plain' }, redirect: 'follow' }, 15000);
  if (!r.ok) throw new Error('网页返回了 ' + r.status);
  const type = (r.headers.get('Content-Type') || '').toLowerCase();
  if (type && type.indexOf('text/') < 0 && type.indexOf('xml') < 0 && type.indexOf('json') < 0) throw new Error('这个链接不是网页文字（' + type.split(';')[0] + '）');
  const raw = (await r.text()).slice(0, 1500000);
  const t = type.indexOf('html') >= 0 || /^\s*</.test(raw) ? htmlToText(raw) : raw.trim();
  if (t.length < 30) throw new Error('没有读到正文，可能需要登录或网页是动态加载的');
  return { text: t, via: 'direct' };
}

function corsHeaders(request, env) {
  const origin = request.headers.get('Origin') || '';
  const allow = (env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
  const ok = allow.length === 0 || allow.includes(origin);
  return {
    'Access-Control-Allow-Origin': ok ? (allow.length ? origin : '*') : 'null',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin'
  };
}

function json(obj, status, cors) {
  return new Response(JSON.stringify(obj), {
    status: status,
    headers: Object.assign({ 'Content-Type': 'application/json; charset=utf-8' }, cors)
  });
}
const fail = (status, message, cors) => json({ error: { message: message } }, status, cors);

export default {
  async fetch(request, env) {
    const cors = corsHeaders(request, env);

    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (request.method !== 'POST') return fail(405, '只支持 POST', cors);

    const allow = (env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
    if (allow.length && !allow.includes(request.headers.get('Origin') || '')) {
      return fail(403, '这个来源没有被允许使用', cors);
    }

    /* ---- 读网页：POST /read ---- */
    if (new URL(request.url).pathname.replace(/\/+$/, '') === '/read') {
      let b;
      try { b = await request.json(); } catch (e) { return fail(400, '请求内容不是合法的 JSON', cors); }
      const url = checkUrl(b && b.url);
      if (!url) return fail(400, '这个网址不能读取（需要是公开的 http/https 网页）', cors);
      if (await overLimit(env, request, 'rd', parseInt(env.READ_LIMIT, 10) || 30)) return fail(429, '今天读网页的次数用完了', cors);
      try {
        const r = await readPage(url, env);
        const text = r.text.length > MAX_PAGE_CHARS ? r.text.slice(0, MAX_PAGE_CHARS) : r.text;
        return json({ url: url, text: text, truncated: r.text.length > MAX_PAGE_CHARS, via: r.via }, 200, cors);
      } catch (e) {
        return fail(502, (e && e.message) || '读取网页失败', cors);
      }
    }

    if (!env.ZHIPU_KEY) return fail(500, '服务端还没有配置 ZHIPU_KEY', cors);

    /* ---- 读取并检查请求 ---- */
    let body;
    try { body = await request.json(); } catch (e) { return fail(400, '请求内容不是合法的 JSON', cors); }
    const msgs = body && body.messages;
    if (!Array.isArray(msgs) || msgs.length === 0 || msgs.length > MAX_MESSAGES) {
      return fail(400, 'messages 不合法（1 到 ' + MAX_MESSAGES + ' 条）', cors);
    }
    let total = 0;
    for (const m of msgs) {
      if (!m || !['system', 'user', 'assistant'].includes(m.role) || typeof m.content !== 'string') {
        return fail(400, 'messages 里有不合法的消息', cors);
      }
      total += m.content.length;
    }
    if (total > MAX_CHARS) return fail(413, '内容太长了，请缩短后再试', cors);

    /* ---- 每人每天次数限制（绑定了 KV 才生效） ---- */
    if (await overLimit(env, request, 'rl', parseInt(env.DAILY_LIMIT, 10) || 40)) return fail(429, '今天的免费次数用完了', cors);

    /* ---- 转发给智谱：模型、长度由服务端决定，网页不能改 ---- */
    const payload = { model: env.MODEL || 'glm-4-flash', messages: msgs, stream: false };
    const t = Number(body.temperature);
    if (isFinite(t) && t >= 0 && t <= 1.5) payload.temperature = t;
    const mt = parseInt(body.max_tokens, 10);
    payload.max_tokens = mt > 0 ? Math.min(mt, MAX_OUT_TOKENS) : MAX_OUT_TOKENS;

    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 25000);
    let up;
    try {
      up = await fetch(UPSTREAM, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + env.ZHIPU_KEY },
        body: JSON.stringify(payload),
        signal: ctl.signal
      });
    } catch (e) {
      return fail(504, '上游模型响应超时，请稍后再试', cors);
    } finally {
      clearTimeout(timer);
    }

    const text = await up.text();
    return new Response(text, {
      status: up.status,
      headers: Object.assign({ 'Content-Type': 'application/json; charset=utf-8' }, cors)
    });
  }
};
