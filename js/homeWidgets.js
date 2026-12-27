/* =====================================================
   homeWidgets.js — 桌面上的三个内置组件
   1. 每日指引（widget-daily）  ：每天自动换一句话
   2. 最近一次解读（widget-recent）：读取塔罗页保存的最新记录，点一下回看
   3. 今日一张牌（widget-card） ：每天固定抽一张，点一下进入塔罗
   想改每日指引的句子：改下面的 LINES（每句建议 22 字以内）
   ===================================================== */
(function () {
  'use strict';

  var TAROT_KEY = 'tarotHistory_v1';

  /* ---------- 每日指引的句子（按日期轮换，不用联网） ---------- */
  var LINES = [
    '慢一点，也是一种往前走',
    '今天先照顾好自己',
    '不必一次想清楚所有事',
    '你比自己以为的更有力量',
    '把心事放轻一点',
    '好好吃饭，好好睡觉',
    '允许自己今天不完美',
    '小小的一步也算数',
    '先停一停，答案会浮上来',
    '你不需要立刻回答',
    '今天适合做一件小事',
    '情绪会过去，你还在这里',
    '别急，风会转向',
    '给自己留一点空白',
    '做不到的事，明天再说',
    '你已经走了很远',
    '相信直觉，也相信时间',
    '把担心写下来，它会变小',
    '今天，对自己温柔一点',
    '不被理解也没关系',
    '先做一个深呼吸',
    '慢慢来，比较快',
    '有些事，需要等一等',
    '你值得被好好对待',
    '试着少想一点，多做一点',
    '光会从缝隙里照进来',
    '此刻的你已经足够',
    '不用和昨天的自己比较',
    '今天适合整理，而不是决定',
    '先把手边的事做好',
    '愿你今天遇到一点小确幸',
    '犹豫的时候，先问问自己的心',
    '休息不是偷懒',
    '把重心放回自己身上',
    '一件一件来，不用着急',
    '如果累了，就停下来歇一歇',
    '变化正在悄悄发生',
    '今天的你，值得一次夸奖',
    '不确定的时候，先照顾好当下',
    '好运不会只来一次',
    '愿你被温柔以待',
    '内心的声音，值得被听见',
    '坦诚地面对自己，就是勇气',
    '今天不必赢，只需要不放弃',
    '把目光放远一点，脚步放轻一点',
    '有人也在想念着你',
    '先爱自己，再去爱世界',
    '没有白走的路',
    '今天适合开始一件小事',
    '保持好奇，保持柔软'
  ];

  /* ---------- 78 张牌的关键词（编号和 images 文件夹一致） ---------- */
  var KEYWORDS = [
    /* 0-21 大阿尔卡那 */
    ['出发', '自由'], ['行动', '创造'], ['直觉', '静观'], ['滋养', '丰盛'], ['秩序', '担当'], ['传统', '指引'],
    ['选择', '连结'], ['前进', '意志'], ['温柔', '勇气'], ['独处', '内省'], ['转机', '流动'], ['公平', '因果'],
    ['换位', '暂停'], ['结束', '重生'], ['平衡', '调和'], ['束缚', '欲望'], ['突变', '破局'], ['希望', '疗愈'],
    ['不安', '迷雾'], ['明朗', '喜悦'], ['觉醒', '回应'], ['圆满', '完成'],
    /* 22-35 权杖 */
    ['灵感', '起点'], ['规划', '抉择'], ['远望', '拓展'], ['庆祝', '安稳'], ['竞争', '摩擦'], ['认可', '胜利'], ['坚守', '防御'],
    ['迅速', '消息'], ['坚持', '戒备'], ['重担', '负荷'], ['好奇', '尝试'], ['冲劲', '热情'], ['自信', '魅力'], ['远见', '领导'],
    /* 36-49 圣杯 */
    ['情感', '新生'], ['默契', '互相'], ['友谊', '欢聚'], ['倦怠', '错过'], ['失落', '回望'], ['怀旧', '纯真'], ['幻想', '选择'],
    ['离开', '放下'], ['满足', '心愿'], ['幸福', '圆满'], ['敏感', '讯息'], ['浪漫', '邀约'], ['共情', '温柔'], ['成熟', '包容'],
    /* 50-63 宝剑 */
    ['清晰', '真相'], ['僵持', '回避'], ['心痛', '释怀'], ['休整', '暂停'], ['冲突', '代价'], ['过渡', '远行'], ['策略', '隐瞒'],
    ['受困', '自缚'], ['焦虑', '夜思'], ['触底', '终结'], ['求知', '警觉'], ['直接', '急躁'], ['独立', '坦率'], ['理性', '公正'],
    /* 64-77 星币 */
    ['机会', '落地'], ['平衡', '周转'], ['合作', '手艺'], ['守成', '抓紧'], ['匮乏', '求助'], ['给予', '互惠'], ['耐心', '等待'],
    ['专注', '精进'], ['自足', '享受'], ['传承', '安定'], ['务实', '学习'], ['稳健', '坚持'], ['照料', '踏实'], ['富足', '可靠']
  ];

  /* ---------- 小工具 ---------- */
  var store = {
    get: function (k) {
      if (window.localforage) return window.localforage.getItem(k);
      try { return Promise.resolve(JSON.parse(localStorage.getItem(k))); }
      catch (e) { return Promise.resolve(null); }
    }
  };
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  function body(id) {
    return document.querySelector('[data-id="' + id + '"] .hw-body');
  }
  // 今天是第几天（按本地日期算，换日期就换一句）
  function dayNumber() {
    var d = new Date();
    return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
  }
  // 今天抽到哪张牌：同一天固定，不同天看起来随机
  function todayCard() {
    var d = new Date();
    var k = d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
    var x = Math.imul(k ^ (k >>> 15), 2246822519) >>> 0;
    x = Math.imul(x ^ (x >>> 13), 3266489917) >>> 0;
    x = (x ^ (x >>> 16)) >>> 0;
    return x % 78;
  }
  function cardName(i) {
    try { return window.tarotCardName(i).cn; } catch (e) { return ''; }
  }
  function summaryOf(result) {
    if (window.Chat && window.Chat.oneLine) return window.Chat.oneLine(result);
    var s = String(result || '').replace(/[*#>`_]/g, '').trim();
    return s.length > 30 ? s.slice(0, 30) + '…' : s;
  }
  function openTarot() {
    var el = document.querySelector('[data-id="app-tarot"]');
    if (el) el.click();
  }

  /* ---------- 渲染 ---------- */
  function renderDaily() {
    var el = body('widget-daily');
    if (!el) return;
    var key = 'd' + dayNumber();
    if (el.dataset.k === key) return;
    el.dataset.k = key;
    el.innerHTML =
      '<div class="dy-eyebrow">宇宙正给予你指引</div>' +
      '<div class="dy-line">' + esc(LINES[dayNumber() % LINES.length]) + '</div>';
  }

  function renderCard() {
    var el = body('widget-card');
    if (!el) return;
    var i = todayCard();
    var key = 'c' + dayNumber() + '-' + i;
    if (el.dataset.k === key) return;
    el.dataset.k = key;
    var kw = KEYWORDS[i] || ['', ''];
    el.innerHTML =
      '<div class="cd-tag">今日一张牌</div>' +
      '<div class="cd-row">' +
        '<img class="cd-img" src="./images/' + i + '.jpeg" alt="">' +
        '<div class="cd-info"><div class="cd-nm">' + esc(cardName(i)) + '</div>' +
        '<div class="cd-kw">' + esc(kw[0]) + '<br>' + esc(kw[1]) + '</div></div>' +
      '</div>';
  }

  var latest = null;   // 最近一条解读记录（点击组件时用）
  function renderRecent() {
    var el = body('widget-recent');
    if (!el) return;
    store.get(TAROT_KEY).then(function (recs) {
      var rec = null;
      (Array.isArray(recs) ? recs : []).forEach(function (r) {
        if (r && r.cards && r.cards.length && (!rec || r.time > rec.time)) rec = r;
      });
      latest = rec;
      var key = rec ? 'r' + rec.id + '-' + rec.time + '-' + (rec.result ? rec.result.length : 0) : 'none';
      if (el.dataset.k === key) return;
      el.dataset.k = key;

      if (!rec) {
        el.innerHTML =
          '<div class="rc-top"><span>最近一次解读</span></div>' +
          '<div class="rc-empty">还没有解读记录<br>去抽一张牌，写下你的问题吧</div>';
        return;
      }
      var d = new Date(rec.time);
      var shown = rec.cards.slice(0, 4).map(function (c) {
        return '<img class="' + (c.reversed ? 'rev' : '') + '" src="./images/' + c.index + '.jpeg" alt="">';
      }).join('');
      var more = rec.cards.length > 4 ? '<span class="rc-more">+' + (rec.cards.length - 4) + '</span>' : '';
      var sum = rec.result ? summaryOf(rec.result) : '';
      el.innerHTML =
        '<div class="rc-top"><span>最近一次解读</span><span>' + (d.getMonth() + 1) + '月' + d.getDate() + '日</span></div>' +
        '<div class="rc-q">' + esc(rec.question || '（没有写问题）') + '</div>' +
        '<div class="rc-cards">' + shown + more + '</div>' +
        (sum ? '<div class="rc-sum">' + esc(sum) + '</div>' : '');
    }).catch(function () {});
  }

  function refresh() {
    renderDaily();
    renderCard();
    renderRecent();
  }

  /* ---------- 点击 ---------- */
  document.addEventListener('click', function (e) {
    if (document.body.classList.contains('layout-editing')) return;   // 编辑桌面时不触发
    var t = e.target.closest && e.target.closest('[data-id="widget-recent"], [data-id="widget-card"]');
    if (!t) return;
    if (t.dataset.id === 'widget-card') { openTarot(); return; }
    if (latest && window.TarotReading) window.TarotReading.open(latest.cards, { record: latest });
    else openTarot();
  });

  /* ---------- 启动 ---------- */
  var timer = null;
  function later() {
    clearTimeout(timer);
    timer = setTimeout(refresh, 350);
  }
  (function boot(tries) {
    if (document.querySelector('[data-id="widget-daily"]')) {
      refresh();
      // 保存解读后回到桌面、过了零点、切回页面时，自动更新
      document.addEventListener('click', later);
      window.addEventListener('focus', later);
      document.addEventListener('visibilitychange', later);
      setInterval(refresh, 30000);
      return;
    }
    if (tries > 100) return;
    setTimeout(function () { boot(tries + 1); }, 50);
  })(0);

  window.HomeWidgets = { refresh: refresh, todayCard: todayCard, LINES: LINES, KEYWORDS: KEYWORDS };
})();


/* 空闲时在后台预加载 78 张牌面，抽牌翻牌时就不用等 */
(function () {
  if (navigator.connection && navigator.connection.saveData) return;
  function go() {
    var i = 0;
    (function next() {
      if (i >= 78) return;
      for (var k = 0; k < 4 && i < 78; k++, i++) { var im = new Image(); im.src = './images/' + i + '.jpeg'; }
      setTimeout(next, 500);
    })();
  }
  window.addEventListener('load', function () { setTimeout(go, 1500); });
})();


/* 手机弹出键盘时，让页面只占「可见区域」，并把正在输入的框滚到可见位置（顺带放在这个文件里，不用改 index.html） */
(function () {
  var vv = window.visualViewport;
  if (!vv) return;
  var root = document.documentElement;
  var lastH = -1, lastT = -1, raf = 0;
  function apply() {
    raf = 0;
    var h = Math.round(vv.height), t = Math.round(vv.offsetTop);
    if (h === lastH && t === lastT) return;      // 没变化就不重排，减少卡顿
    lastH = h; lastT = t;
    root.style.setProperty('--vvh', h + 'px');
    root.style.setProperty('--vvt', t + 'px');
  }
  function fit() { if (!raf) raf = requestAnimationFrame(apply); }   // 合并成每帧最多一次
  vv.addEventListener('resize', fit);
  vv.addEventListener('scroll', fit);
  apply();

  // 点进输入框后，等键盘弹完，只滚动输入框所在的内容区（不碰外层 .screen / .phone-case）
  function nearestScroller(el) {
    var p = el.parentElement;
    while (p && p !== document.body) {
      var cs = getComputedStyle(p);
      if (/(auto|scroll)/.test(cs.overflowY) && p.scrollHeight > p.clientHeight + 2) return p;
      p = p.parentElement;
    }
    return null;
  }
  function resetShell() {
    ['.screen', '.phone-case'].forEach(function (sel) {
      var n = document.querySelector(sel);
      if (n && n.scrollTop) n.scrollTop = 0;
    });
  }
  // 外层一旦被系统/浏览器滚动，立刻归位（否则标题栏和返回键会被顶到屏幕外）
  document.addEventListener('scroll', function (e) {
    var t = e.target;
    if (t && t.classList && (t.classList.contains('screen') || t.classList.contains('phone-case')) && t.scrollTop) t.scrollTop = 0;
  }, true);
  var st0 = document.createElement('style');
  st0.textContent = '.screen { overflow: clip; }';
  document.head.appendChild(st0);
  document.addEventListener('focusin', function (e) {
    var el = e.target;
    if (!el || !/^(INPUT|TEXTAREA)$/.test(el.tagName)) return;
    [0, 120, 350, 700].forEach(function (d) { setTimeout(resetShell, d); });
    setTimeout(function () {
      try {
        var sc = nearestScroller(el);
        if (sc) {
          var r = el.getBoundingClientRect(), b = sc.getBoundingClientRect();
          var delta = (r.top + r.height / 2) - (b.top + b.height / 2);
          sc.scrollTo({ top: sc.scrollTop + delta, behavior: 'smooth' });
        }
      } catch (err) {}
      resetShell();
    }, 350);
  });
  // 收起键盘后，再校准一次
  document.addEventListener('focusout', function () { setTimeout(function () { fit(); resetShell(); }, 350); });

  // 键盘打开时把桌面藏起来，避免它从聊天页/解牌页底部漏出来
  var st = document.createElement('style');
  st.textContent = 'html.kb-open .desktop, html.kb-open .dock { visibility: hidden !important; }';
  document.head.appendChild(st);
  var kbTimer = 0;
  document.addEventListener('focusin', function (e) {
    if (!e.target || !/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
    clearTimeout(kbTimer);
    root.classList.add('kb-open');
  });
  document.addEventListener('focusout', function () {
    clearTimeout(kbTimer);
    kbTimer = setTimeout(function () {
      var a = document.activeElement;
      if (!a || !/^(INPUT|TEXTAREA)$/.test(a.tagName)) root.classList.remove('kb-open');
    }, 400);
  });
})();