/* =====================================================
   tarotReading.js — 解牌页面 + 历史记录侧边栏
   - 解牌页：TarotReading.open(牌, { record: 历史记录 })
   - 解读完成后可「保存记录」；记录显示在抽牌页右侧的侧边栏里
   - 点侧边栏里的记录，会回到当时的解牌页
   - 依赖：aiConfig.js（window.AI）、tarotPrompt.js
   ===================================================== */
(function () {
  'use strict';

  var HISTORY_KEY = 'tarotHistory_v1';
  var records = [];

  /* ---------- 样式（自带） ---------- */
  var st = document.createElement('style');
  st.textContent = [
    /* 解牌页 */
    '.tr-page{position:absolute;inset:0;background:var(--paper);z-index:900;overflow-y:auto;padding:0 20px 40px;box-sizing:border-box;color:#111;scrollbar-width:none;}',
    '.tr-page::-webkit-scrollbar{display:none;}',
    '.screen:has(.tr-page) > :not(.tr-page){visibility:hidden;}',
    '.tr-nav{position:relative;display:flex;align-items:center;height:56px;margin-top:35px;}',
    '.tr-back{font-size:15px;font-weight:600;padding:6px 14px;border-radius:16px;background:var(--fill);cursor:pointer;}',
    '.tr-nav-title{position:absolute;left:0;right:0;text-align:center;font-size:17px;font-weight:700;pointer-events:none;}',
    '.tr-label{font-size:13px;color:#666;margin:20px 0 8px;}',
    '.tr-label i{font-style:normal;color:#aaa;}',
    '.tr-cards{display:flex;flex-wrap:wrap;gap:12px;}',
    '.tr-card{width:62px;text-align:center;}',
    '.tr-img{width:62px;height:100px;border-radius:6px;background-size:cover;background-position:center;border:1px solid var(--line);}',
    '.tr-img.rev{transform:rotate(180deg);}',
    '.tr-cname{font-size:11px;margin-top:4px;line-height:1.4;}',
    '.tr-cname span{color:#999;}',
    '.tr-input{width:100%;box-sizing:border-box;padding:12px 14px;border:none;outline:none;border-radius:14px;background:var(--fill);font-size:15px;color:#111;font-family:inherit;resize:none;line-height:1.5;display:block;}',
    '.tr-btn{margin-top:24px;text-align:center;padding:14px 0;border-radius:18px;font-size:16px;font-weight:600;background:#111;color:#fff;cursor:pointer;}',
    '.tr-btn.disabled{opacity:.5;pointer-events:none;}',
    '.tr-loading{margin-top:24px;text-align:center;font-size:14px;color:#888;}',
        '.tr-text{margin-top:24px;padding:18px;background:var(--fill);border-radius:18px;font-size:15px;line-height:1.85;word-break:break-word;}',
    '.tr-text .tr-h{font-weight:700;font-size:16px;margin:14px 0 4px;}',
    '.tr-text .tr-h:first-child{margin-top:0;}',
    '.tr-text .tr-li{display:flex;gap:8px;}',
    '.tr-text .tr-dot{color:#999;flex:none;}',
    '.tr-text .tr-hr{height:1px;background:var(--line);margin:14px 0;}',
    '.tr-text .tr-gap{height:8px;}',
    '.tr-text .tr-quote{border-left:3px solid var(--line-strong);padding-left:10px;color:#666;}',
    '.tr-text i{font-style:italic;color:#666;}',
    '.tr-save{margin-left:auto;font-size:15px;font-weight:600;padding:6px 14px;border-radius:16px;background:#111;color:#fff;cursor:pointer;z-index:2;}',
    '.tr-save.off{background:var(--fill);color:#bbb;pointer-events:none;}',
    '.tr-save.done{background:var(--fill);color:#999;pointer-events:none;}',
    '.tr-err{margin-top:24px;font-size:13px;line-height:1.6;color:#d93025;white-space:pre-wrap;word-break:break-all;}',
    /* 侧边栏（在抽牌页里） */
    '.th-handle{position:absolute;right:0;top:50%;margin-top:-34px;width:20px;height:68px;border-radius:12px 0 0 12px;background:rgba(17,17,17,.88);color:#fff;display:flex;align-items:center;justify-content:center;font-size:18px;cursor:pointer;z-index:30;}',
    '.th-mask{position:absolute;inset:0;background:rgba(0,0,0,.28);opacity:0;pointer-events:none;transition:opacity .3s;z-index:40;}',
    '.th-mask.open{opacity:1;pointer-events:auto;}',
    '.th-panel{position:absolute;top:0;right:0;bottom:0;width:82%;background:var(--paper);z-index:41;transform:translateX(100%);transition:transform .35s ease;box-shadow:-8px 0 30px rgba(0,0,0,.12);display:flex;flex-direction:column;padding-top:50px;box-sizing:border-box;}',
    '.th-panel.open{transform:translateX(0);}',
    '.th-head{display:flex;align-items:center;justify-content:space-between;padding:0 20px 12px;}',
    '.th-title{font-size:18px;font-weight:700;color:#111;}',
    '.th-close{width:30px;height:30px;border-radius:50%;background:var(--fill);color:#111;display:flex;align-items:center;justify-content:center;font-size:18px;cursor:pointer;}',
    '.th-list{flex:1;overflow-y:auto;padding:4px 16px 30px;scrollbar-width:none;}',
    '.th-list::-webkit-scrollbar{display:none;}',
    '.th-item{position:relative;background:var(--fill);border-radius:18px;padding:14px 40px 14px 16px;margin-bottom:12px;cursor:pointer;color:#111;}',
    '.th-item:active{background:var(--fill-press);}',
    '.th-date{font-size:12px;color:#999;}',
    '.th-q{font-size:15px;font-weight:600;margin-top:4px;line-height:1.45;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;}',
    '.th-cards{font-size:12px;color:#777;margin-top:6px;line-height:1.5;}',
    '.th-del{position:absolute;top:8px;right:8px;width:26px;height:26px;border-radius:50%;color:#aaa;display:flex;align-items:center;justify-content:center;font-size:17px;}',
    '.th-empty{text-align:center;color:#aaa;font-size:13px;line-height:1.8;margin-top:80px;}'
  ].join('');
  document.head.appendChild(st);

  /* ---------- 小工具 ---------- */
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
   // 行内：**加粗**、*斜体*（文字已经转义过）
  function inline(s) {
    return s
      .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
      .replace(/(^|[^*])\*([^*\s][^*]*?)\*(?!\*)/g, '$1<i>$2</i>');
  }
  // 把 AI 返回的 markdown 变成排版：标题、列表、分隔线、引用、加粗、斜体
  function fmt(text) {
    var out = [];
    esc(text).replace(/\r/g, '').split('\n').forEach(function (raw) {
      var line = raw.trim(), m;
      if (!line) {
        if (out.length && out[out.length - 1] !== '<div class="tr-gap"></div>') out.push('<div class="tr-gap"></div>');
      } else if (/^(-{3,}|\*{3,}|_{3,})$/.test(line)) {
        out.push('<div class="tr-hr"></div>');
      } else if ((m = line.match(/^#{1,6}\s*(.+)$/))) {
        out.push('<div class="tr-h">' + inline(m[1]) + '</div>');
      } else if ((m = line.match(/^[*\-•]\s+(.+)$/))) {
        out.push('<div class="tr-li"><span class="tr-dot">•</span><span>' + inline(m[1]) + '</span></div>');
      } else if ((m = line.match(/^&gt;\s?(.+)$/))) {
        out.push('<div class="tr-quote">' + inline(m[1]) + '</div>');
      } else {
        out.push('<div>' + inline(line) + '</div>');
      }
    });
    return out.join('');
  }
  function dateStr(t) {
    var d = new Date(t);
    return d.getFullYear() + '/' + (d.getMonth() + 1) + '/' + d.getDate();
  }
  function cardLine(cards) {
    return cards.map(function (c) {
      return window.tarotCardName(c.index).cn + '(' + (c.reversed ? '逆位' : '正位') + ')';
    }).join('，');
  }

  /* ---------- 历史记录：存取 ---------- */
  var store = {
    get: function (k) {
      if (window.localforage) return window.localforage.getItem(k);
      try { return Promise.resolve(JSON.parse(localStorage.getItem(k))); }
      catch (e) { return Promise.resolve(null); }
    },
    set: function (k, v) {
      if (window.localforage) return window.localforage.setItem(k, v).catch(function () {});
      try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {}
      return Promise.resolve();
    }
  };
  function persist() { store.set(HISTORY_KEY, JSON.parse(JSON.stringify(records))); }
  function loadHistory() {
    return store.get(HISTORY_KEY)
      .then(function (v) { records = Array.isArray(v) ? v : []; })
      .catch(function () {});
  }
  function saveRecord(rec) {
    var i = -1;
    records.forEach(function (r, k) { if (r.id === rec.id) i = k; });
    if (i > -1) records[i] = rec; else records.unshift(rec);
    persist();
  }
  function removeRecord(id) {
    records = records.filter(function (r) { return String(r.id) !== String(id); });
    persist();
  }

  /* ---------- 侧边栏 ---------- */
  var panel = null, mask = null;

  function renderList() {
    if (!panel) return;
    var box = panel.querySelector('.th-list');
    if (!records.length) {
      box.innerHTML = '<div class="th-empty">还没有保存的记录<br>解牌后点「保存记录」，就会出现在这里</div>';
      return;
    }
    box.innerHTML = records.map(function (r) {
      return '<div class="th-item" data-id="' + r.id + '">' +
        '<div class="th-del" data-del="' + r.id + '">×</div>' +
        '<div class="th-date">' + dateStr(r.time) + '</div>' +
        '<div class="th-q">Q: ' + esc(r.question) + '</div>' +
        '<div class="th-cards">' + esc(cardLine(r.cards)) + '</div>' +
        '</div>';
    }).join('');
  }
  function openPanel() {
    renderList();
    panel.classList.add('open');
    mask.classList.add('open');
  }
  function closePanel() {
    if (panel) panel.classList.remove('open');
    if (mask) mask.classList.remove('open');
  }

  function mountSidebar() {
    var page = document.querySelector('.tarot-page');
    if (!page) return false;
    if (page.querySelector('.th-handle')) return true;

    var handle = document.createElement('div');
    handle.className = 'th-handle';
    handle.dataset.th = 'open';
    handle.textContent = '‹';

    mask = document.createElement('div');
    mask.className = 'th-mask';
    mask.dataset.th = 'close';

    panel = document.createElement('div');
    panel.className = 'th-panel';
    panel.innerHTML =
      '<div class="th-head"><div class="th-title">解牌记录</div><div class="th-close" data-th="close">›</div></div>' +
      '<div class="th-list"></div>';

    page.appendChild(handle);
    page.appendChild(mask);
    page.appendChild(panel);

    page.addEventListener('click', function (e) {
      var del = e.target.closest('[data-del]');
      if (del) {
        if (confirm('删除这条记录？')) { removeRecord(del.dataset.del); renderList(); }
        return;
      }
      var item = e.target.closest('.th-item');
      if (item) {
        var rec = records.filter(function (r) { return String(r.id) === item.dataset.id; })[0];
        if (rec) { closePanel(); open(rec.cards, { record: rec }); }
        return;
      }
      var t = e.target.closest('[data-th]');
      if (!t) return;
      if (t.dataset.th === 'open') openPanel();
      else closePanel();
    });
    return true;
  }

  /* ---------- 解牌页 ---------- */
  function close() {
    var p = document.querySelector('.tr-page');
    if (p) p.remove();
  }

  // 顶部「保存」按钮的三种状态：off 还没有结果 / ready 可以保存 / done 已保存
  function setSave(p, mode) {
    var b = p.querySelector('.tr-save');
    b.className = 'tr-save' + (mode === 'ready' ? '' : ' ' + mode);
    b.textContent = mode === 'done' ? '已保存 ✓' : '保存';
  }

  function showResult(p, state, saved) {
    p.querySelector('.tr-result').innerHTML = '<div class="tr-text">' + fmt(state.text) + '</div>';
    setSave(p, saved ? 'done' : 'ready');
  }

  function run(p, cards, btn, state) {
    var result = p.querySelector('.tr-result');
    var q = p.querySelector('[data-f="q"]').value.trim();
    var bg = p.querySelector('[data-f="bg"]').value.trim();
    var it = p.querySelector('[data-f="it"]').value.trim();

    if (!q) {
      result.innerHTML = '<div class="tr-err">先写下你的问题吧</div>';
      return;
    }
    if (!window.AI || !window.AI.isConfigured()) {
      result.innerHTML = '<div class="tr-err">还没有设置 AI 接口，请先到「设置 → AI 接口设置」填写并保存</div>';
      return;
    }

    var msg = window.buildTarotMessage({ question: q, cards: cards, background: bg, intuition: it });
    btn.classList.add('disabled');
    setSave(p, 'off');
    result.innerHTML = '<div class="tr-loading">正在解读，请稍等…</div>';
    result.scrollIntoView({ behavior: 'smooth', block: 'start' });

    window.AI.chat([
      { role: 'system', content: window.TAROT_PROMPT },
      { role: 'user', content: msg }
    ]).then(function (text) {
      state.text = text;
      showResult(p, state, false);
      btn.textContent = '重新解读';
    }).catch(function (err) {
      result.innerHTML = '<div class="tr-err">' + esc(err.message) + '</div>';
      setSave(p, 'off');
    }).then(function () {
      btn.classList.remove('disabled');
    });
  }

  function save(p, cards, state, btn) {
    var rec = {
      id: state.id || Date.now(),
      time: state.time || Date.now(),
      question: p.querySelector('[data-f="q"]').value.trim(),
      background: p.querySelector('[data-f="bg"]').value.trim(),
      intuition: p.querySelector('[data-f="it"]').value.trim(),
      cards: cards.map(function (c) { return { index: c.index, reversed: !!c.reversed }; }),
      result: state.text
    };
    saveRecord(rec);
    state.id = rec.id;
    state.time = rec.time;
    setSave(p, 'done');
    renderList();
  }

  function open(cards, opts) {
    close();
    var screen = document.querySelector('.screen');
    if (!screen || !cards || !cards.length) return;
    var rec = opts && opts.record;
    var state = { id: rec ? rec.id : null, time: rec ? rec.time : null, text: rec ? rec.result : '' };

    var thumbs = cards.map(function (c) {
      var n = window.tarotCardName(c.index);
      return '<div class="tr-card">' +
        '<div class="tr-img' + (c.reversed ? ' rev' : '') + '" style="background-image:url(./images/' + c.index + '.jpeg)"></div>' +
        '<div class="tr-cname">' + esc(n.cn) + '<br><span>' + (c.reversed ? '逆位' : '正位') + '</span></div>' +
        '</div>';
    }).join('');

    var p = document.createElement('div');
    p.className = 'tr-page';
    p.innerHTML =
      '<div class="tr-nav">' +
        '<div class="tr-back" data-tr="close">‹ 返回</div>' +
        '<div class="tr-nav-title">解牌</div>' +
        '<div class="tr-save off" data-tr="save">保存</div>' +
      '</div>' +
      '<div class="tr-label">你抽到的牌（' + cards.length + ' 张）</div>' +
      '<div class="tr-cards">' + thumbs + '</div>' +
      '<div class="tr-label">你的问题</div>' +
      '<textarea class="tr-input" data-f="q" rows="3" placeholder="想问什么？写得越具体越好"></textarea>' +
      '<div class="tr-label">背景 <i>（选填）</i></div>' +
      '<textarea class="tr-input" data-f="bg" rows="2" placeholder="没有可以不填"></textarea>' +
      '<div class="tr-label">我的直觉 <i>（选填，翻牌时的第一感觉或联想）</i></div>' +
      '<textarea class="tr-input" data-f="it" rows="3" placeholder="例如：第一张让我觉得……"></textarea>' +
      '<div class="tr-btn" data-tr="go">' + (rec ? '重新解读' : '开始解读') + '</div>' +
      '<div class="tr-result"></div>';
    screen.appendChild(p);

    if (rec) {
      p.querySelector('[data-f="q"]').value = rec.question || '';
      p.querySelector('[data-f="bg"]').value = rec.background || '';
      p.querySelector('[data-f="it"]').value = rec.intuition || '';
      showResult(p, state, true);
    }

    p.addEventListener('click', function (e) {
      var el = e.target.closest('[data-tr]');
      if (!el) return;
      var act = el.dataset.tr;
      if (act === 'close') close();
      else if (act === 'go') run(p, cards, el, state);
      else if (act === 'save') save(p, cards, state, el);
    });
  }

  window.TarotReading = { open: open, close: close };

  /* ---------- 启动：等塔罗页渲染出来后挂上侧边栏 ---------- */
  (function waitForPage(n) {
    if (mountSidebar()) { loadHistory().then(renderList); return; }
    if (n > 100) return;
    setTimeout(function () { waitForPage(n + 1); }, 100);
  })(0);
})();