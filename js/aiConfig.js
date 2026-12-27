/* =====================================================
   aiConfig.js — AI 接口设置（OpenAI 兼容格式）
   - 设置页里点「AI 接口设置」会弹出配置页
   - 配置只保存在你自己浏览器的本地存储里
   - 对外提供 window.AI.chat(messages)，聊天界面直接调用它
   ===================================================== */
(function () {
  'use strict';

  const KEY = 'aiConfig_v1';
  const BUILTIN_URL = 'https://ai.lzy0304.xyz';

  /* ---------- 配置读写 ---------- */
  function getConfig() {
    const base = { baseUrl: '', apiKey: '', model: '' };
    try { return Object.assign(base, JSON.parse(localStorage.getItem(KEY)) || {}); }
    catch (e) { return base; }
  }
  function setConfig(c) {
    try { localStorage.setItem(KEY, JSON.stringify(c)); } catch (e) {}
  }
  function isConfigured() {
    const c = getConfig();
    return !!BUILTIN_URL || !!(c.baseUrl && c.apiKey && c.model);
  }

  /* ---------- 调用接口 ---------- */
  function endpoint(baseUrl) {
    let u = String(baseUrl || '').trim().replace(/\/+$/, '');
    u = u.replace(/\/chat\/completions$/, '');
    return u + '/chat/completions';
  }

  // messages 例子：[{ role: 'system', content: '你是…' }, { role: 'user', content: '你好' }]
  // extra 可选：额外参数，比如 { temperature: 0.8 }
  // cfgOverride 可选：临时用别的配置（"测试连接"用）
  async function chat(messages, extra, cfgOverride) {
    const c = cfgOverride || getConfig();
    const hasCustom = !!(c.baseUrl && c.apiKey && c.model);
    // 没填自己的接口、也不是"测试连接"时，用内置免费接口
    const useBuiltin = !hasCustom && !cfgOverride && !!BUILTIN_URL;
    if (!hasCustom && !useBuiltin) {
      throw new Error('还没有设置 AI 接口，请到「设置 → AI 接口设置」填写');
    }

    let url, body;
    const headers = { 'Content-Type': 'application/json' };
    if (useBuiltin) {
      url = BUILTIN_URL;
      body = Object.assign({ messages: messages }, extra || {});
    } else {
      const key = String(c.apiKey).trim();
      if (!/^[\x20-\x7E]+$/.test(key)) {
        throw new Error('密钥里有中文或特殊字符，请检查是不是多复制了内容');
      }
      url = endpoint(c.baseUrl);
      headers['Authorization'] = 'Bearer ' + key;
      body = Object.assign({ model: String(c.model).trim(), messages: messages }, extra || {});
    }

    let res;
    try {
      res = await fetch(url, { method: 'POST', headers: headers, body: JSON.stringify(body) });
    } catch (e) {
      throw new Error(useBuiltin
        ? '网络请求失败，请稍后再试；也可以在「设置 → AI 接口设置」填自己的 Key'
        : '网络请求失败：请检查接口地址是否正确、网络是否可用。如果地址没问题，可能是这个中转站不允许网页直接调用（跨域限制）');
    }

    let data = null;
    try { data = await res.json(); } catch (e) {}

    if (!res.ok) {
      if (useBuiltin && res.status === 429) {
        throw new Error('今天的免费次数用完了，明天再来；或到「设置 → AI 接口设置」填自己的 Key 继续用');
      }
      let msg = 'HTTP ' + res.status;
      if (data && data.error) msg = data.error.message || JSON.stringify(data.error);
      throw new Error('接口返回错误（' + res.status + '）：' + msg);
    }
    const choice = data && data.choices && data.choices[0];
    const text = choice && choice.message && choice.message.content;
    if (typeof text !== 'string') {
      throw new Error('接口返回的格式不认识，请确认是 OpenAI 兼容格式');
    }
    return text;
  }

  async function fetchModels(cfg) {
    const base = String(cfg.baseUrl || '').trim().replace(/\/+$/, '').replace(/\/chat\/completions$/, '');
    let res;
    try {
      res = await fetch(base + '/models', { headers: { 'Authorization': 'Bearer ' + String(cfg.apiKey).trim() } });
    } catch (e) {
      throw new Error('网络请求失败：请检查接口地址是否正确（也可能是跨域限制）');
    }
    let data = null;
    try { data = await res.json(); } catch (e) {}
    if (!res.ok) {
      const msg = data && data.error ? (data.error.message || JSON.stringify(data.error)) : 'HTTP ' + res.status;
      throw new Error('拉取失败（' + res.status + '）：' + msg);
    }
    const list = (data && (data.data || data.models)) || [];
    const ids = list.map(function (m) { return typeof m === 'string' ? m : (m.id || m.name); }).filter(Boolean);
    if (!ids.length) throw new Error('没有拉取到模型，这个接口可能不支持模型列表');
    return ids.sort();
  }

  /* ---------- 读网页：交给内置中转去读，返回网页正文（文字） ---------- */
  async function readUrl(pageUrl) {
    if (!BUILTIN_URL) throw new Error('没有配置内置接口，无法读取网页');
    let res;
    const ctl = new AbortController();
    const timer = setTimeout(function () { ctl.abort(); }, 35000);
    try {
      res = await fetch(BUILTIN_URL.replace(/\/+$/, '') + '/read', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: pageUrl }),
        signal: ctl.signal
      });
    } catch (e) {
      throw new Error('网络请求失败或超时');
    } finally { clearTimeout(timer); }
    let data = null;
    try { data = await res.json(); } catch (e) {}
    if (!res.ok) throw new Error((data && data.error && data.error.message) || ('HTTP ' + res.status));
    if (!data || typeof data.text !== 'string' || !data.text) throw new Error('没有读到内容');
    return { text: data.text, truncated: !!data.truncated };
  }

  window.AI = { getConfig: getConfig, setConfig: setConfig, isConfigured: isConfigured, chat: chat, readUrl: readUrl };

  /* ---------- 样式（自带，不用改 CSS 文件） ---------- */
  const st = document.createElement('style');
  st.textContent = [
    '.ai-page{position:absolute;inset:0;background:var(--paper);z-index:1000;overflow-y:auto;padding:0 20px 30px;box-sizing:border-box;color:#111;}',
    '.ai-nav{position:relative;display:flex;align-items:center;height:56px;margin-top:12px;}',
    '.ai-back{font-size:15px;font-weight:600;padding:6px 14px;border-radius:16px;background:var(--fill);cursor:pointer;}',
    '.ai-nav-title{position:absolute;left:0;right:0;text-align:center;font-size:17px;font-weight:700;pointer-events:none;}',
    '.ai-field{margin-top:18px;}',
    '.ai-label{display:flex;justify-content:space-between;font-size:13px;color:#666;margin-bottom:6px;}',
    '.ai-link{color:#111;font-weight:600;cursor:pointer;}',
    '.ai-input{width:100%;box-sizing:border-box;padding:12px 14px;border:none;outline:none;border-radius:14px;background:var(--fill);font-size:15px;color:#111;font-family:inherit;}',
    '.ai-tip{font-size:12px;color:#999;margin-top:6px;line-height:1.5;}',
    '.ai-actions{display:flex;gap:10px;margin-top:26px;}',
    '.ai-btn{flex:1;text-align:center;padding:12px 0;border-radius:16px;font-size:15px;font-weight:600;background:var(--fill);color:#111;cursor:pointer;}',
    '.ai-btn.primary{background:#111;color:#fff;}',
    '.ai-btn.disabled{opacity:.5;pointer-events:none;}',
    '.ai-refresh{width:26px;height:26px;border-radius:50%;background:var(--fill);color:#111;display:flex;align-items:center;justify-content:center;font-size:15px;cursor:pointer;line-height:1;}',
    '.ai-refresh.spin{animation:aiSpin .8s linear infinite;pointer-events:none;}',
    '@keyframes aiSpin{to{transform:rotate(360deg)}}',
    '.ai-status{margin-top:16px;font-size:13px;line-height:1.6;white-space:pre-wrap;word-break:break-all;}',
    '.ai-status.ok{color:#1a8f4c;}',
    '.ai-status.err{color:#d93025;}'
  ].join('');
  document.head.appendChild(st);

  /* ---------- 配置页 ---------- */
  function closePanel() {
    const p = document.querySelector('.ai-page');
    if (p) p.remove();
  }

  function readForm(p) {
    return {
      baseUrl: p.querySelector('[data-f="baseUrl"]').value.trim(),
      apiKey: p.querySelector('[data-f="apiKey"]').value.trim(),
      model: p.querySelector('[data-f="model"]').value.trim()
    };
  }
    function fillModels(p, list, selected) {
    const sel = p.querySelector('[data-f="model"]');
    const ids = list.slice();
    if (selected && ids.indexOf(selected) === -1) ids.unshift(selected);
    sel.innerHTML = '';
    if (!ids.length) { sel.innerHTML = '<option value="">请先点右上角 ↻ 拉取模型</option>'; return; }
    ids.forEach(function (id) {
      const o = document.createElement('option');
      o.value = id;
      o.textContent = id;
      sel.appendChild(o);
    });
    sel.value = selected && ids.indexOf(selected) > -1 ? selected : ids[0];
  }

  function setStatus(p, text, type) {
    const s = p.querySelector('.ai-status');
    s.textContent = text;
    s.className = 'ai-status' + (type ? ' ' + type : '');
  }

  function checkForm(p, cfg) {
    if (!cfg.baseUrl || !cfg.apiKey || !cfg.model) {
      setStatus(p, '三项都要填哦', 'err');
      return false;
    }
    if (!/^https?:\/\//i.test(cfg.baseUrl)) {
      setStatus(p, '接口地址要以 http:// 或 https:// 开头', 'err');
      return false;
    }
    return true;
  }

  function openPanel() {
    closePanel();
    const screen = document.querySelector('.screen');
    if (!screen) return;

    const p = document.createElement('div');
    p.className = 'ai-page';
    p.innerHTML =
      '<div class="ai-nav">' +
        '<div class="ai-back" data-ai="close">‹ 设置</div>' +
        '<div class="ai-nav-title">AI 接口设置</div>' +
        '</div>' +
        '<div class="ai-tip" style="margin-top:14px;font-size:13px;line-height:1.7;">默认已内置免费 AI，不用填写就能用。想用自己的模型时，才在下面填写，保存后会优先使用你自己的接口。<br><b data-ai-mode></b></div>' +
      '<div class="ai-field">' +
        '<div class="ai-label"><span>接口地址</span></div>' +
        '<input class="ai-input" data-f="baseUrl" placeholder="https://api.openai.com/v1" autocomplete="off" spellcheck="false">' +
        '<div class="ai-tip">一般以 /v1 结尾，不用写 /chat/completions</div>' +
      '</div>' +
      '<div class="ai-field">' +
        '<div class="ai-label"><span>API Key</span><span class="ai-link" data-ai="toggle">显示</span></div>' +
        '<input class="ai-input" data-f="apiKey" type="password" placeholder="sk-..." autocomplete="off" spellcheck="false">' +
      '</div>' +
            '<div class="ai-field">' +
        '<div class="ai-label"><span>选择模型</span><span class="ai-refresh" data-ai="refresh" title="拉取模型列表">↻</span></div>' +
        '<select class="ai-input" data-f="model"><option value="">请先点右上角 ↻ 拉取模型</option></select>' +
      '</div>' +
      '<div class="ai-actions">' +
        '<div class="ai-btn" data-ai="test">测试连接</div>' +
        '<div class="ai-btn primary" data-ai="save">保存</div>' +
      '</div>' +
      '<div class="ai-actions" style="margin-top:12px;"><div class="ai-btn" data-ai="builtin">清除自定义，改用内置接口</div></div>' +
      '<div class="ai-status"></div>';
    screen.appendChild(p);
        const cc = getConfig();
    p.querySelector('[data-ai-mode]').textContent = (cc.baseUrl && cc.apiKey && cc.model) ? '当前使用：你自己的接口' : '当前使用：内置免费接口';

    const c = getConfig();
    p.querySelector('[data-f="baseUrl"]').value = c.baseUrl;
    p.querySelector('[data-f="apiKey"]').value = c.apiKey;
    fillModels(p, c.model ? [c.model] : [], c.model);

    p.addEventListener('click', function (e) {
      const btn = e.target.closest('[data-ai]');
      if (!btn) return;
      const act = btn.dataset.ai;

      if (act === 'close') { closePanel(); return; }
      
      if (act === 'builtin') {
        setConfig({ baseUrl: '', apiKey: '', model: '' });
        setStatus(p, '已清除，现在使用内置免费接口 ✓', 'ok');
        setTimeout(closePanel, 700);
        return;
      }

      if (act === 'toggle') {
        const inp = p.querySelector('[data-f="apiKey"]');
        const show = inp.type === 'password';
        inp.type = show ? 'text' : 'password';
        btn.textContent = show ? '隐藏' : '显示';
        return;
      }
            if (act === 'refresh') {
        const url = p.querySelector('[data-f="baseUrl"]').value.trim();
        const key = p.querySelector('[data-f="apiKey"]').value.trim();
        if (!url || !key) { setStatus(p, '先填好接口地址和 Key，再拉取模型', 'err'); return; }
        const cur = p.querySelector('[data-f="model"]').value;
        btn.classList.add('spin');
        setStatus(p, '正在拉取模型列表…');
        fetchModels({ baseUrl: url, apiKey: key })
          .then(function (ids) { fillModels(p, ids, cur); setStatus(p, '✓ 拉取到 ' + ids.length + ' 个模型，请选择一个', 'ok'); })
          .catch(function (err) { setStatus(p, '✗ ' + err.message, 'err'); })
          .then(function () { btn.classList.remove('spin'); });
        return;
      }

      const cfg = readForm(p);

      if (act === 'save') {
        if (!checkForm(p, cfg)) return;
        setConfig(cfg);
        setStatus(p, '已保存 ✓', 'ok');
        setTimeout(closePanel, 600);
        return;
      }

      if (act === 'test') {
        if (!checkForm(p, cfg)) return;
        btn.classList.add('disabled');
        setStatus(p, '测试中，请稍等…');
        chat([{ role: 'user', content: '请只回复“连接成功”四个字' }], null, cfg)
          .then(function (text) { setStatus(p, '✓ 连接成功，模型回复：' + text.slice(0, 60), 'ok'); })
          .catch(function (err) { setStatus(p, '✗ ' + err.message, 'err'); })
          .then(function () { btn.classList.remove('disabled'); });
      }
    });
  }

  // 设置页里带 data-ai-settings 的那一项，点击就打开配置页
  document.addEventListener('click', function (e) {
    if (e.target.closest && e.target.closest('[data-ai-settings]')) openPanel();
  });
})();