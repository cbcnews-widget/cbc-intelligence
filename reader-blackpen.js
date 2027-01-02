/* ══════════════════════════════════════════════════════════════════════════
   CBC INTELLIGENCE · 독자 참여형 미니 ● BLACK pen (시즌 1 · 1단계)
   reader-blackpen.js  ·  v1.1.0  ·  2027-01-01 (실전 합체: Firestore 쓰기 · 크레딧 라이브 읽기)

   · 기사 페이지에 <link> + <script> 두 줄만 붙이면 끝.
   · AI 유료 호출 0원 — 실시간 반응은 무료 규칙(0.01초) + 본문·1차 출처 안내만.
   · 독자 제안은 원문을 절대 덮어쓰지 않는다 → 무조건 ci_reader_tips 대기함(pending).
   · 로그인/식별자 기준 하루 3회 제한(한국시간 자정 초기화).
   · 창업 연도·지분·매출·억·조·%·사건 순서가 담긴 제안은 자동으로
     `핵심 팩트 — 채택 전 1차 공시 대조 필요` 태그(factFlag) 부착.

   사용:
     <link rel="stylesheet" href="/assets/reader-blackpen.css">
     <script>
       window.CI_RBP_CONFIG = {
         articleId: 'life-10-santorini-slim',
         articleTitle: '…',
         field: 'LIFE',
         credits: [{ nickname:'…', tab:'fact', note:'…', adoptedAt:'2026-12-31' }],
         user: null,              // 로그인 독자 { id, nickname } (없으면 기기 식별자)
         maxPerDay: 3,
         store: null,             // { create(tip) → Promise<{id}> } · 없으면 firestore 설정 → Firestore REST · 그것도 없으면 localStorage mock
         firestore: null          // { projectId:'cbc-ci-factcheck', apiKey:'…' } — 실서비스: ci_reader_tips 공개 create + ci_reader_credits 공개 read
       };
     </script>
     <script src="/assets/reader-blackpen.js" defer></script>

   공개 API: window.ReaderBlackPen
     init(cfg) · open(paragraphId) · close() · submit() · detectFact(text)
     getQuota() · getTips() · makeFirestoreStore({projectId, apiKey})
   ══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  var D = document, W = window;
  var VERSION = '1.1.0';

  var LS_TIPS = 'ci_rbp_tips_v1';     /* mock 대기함(로컬) */
  var LS_QUOTA = 'ci_rbp_quota_v1';   /* { readerKey: { 'YYYY-MM-DD': [tipId,…] } } */
  var LS_READER = 'ci_rbp_reader_v1'; /* 익명 기기 식별자 */
  var LS_NICK = 'ci_rbp_nick_v1';     /* 마지막에 쓴 닉네임 */

  var FACT_TAG = '핵심 팩트 — 채택 전 1차 공시 대조 필요';
  var MAX_CHARS = 300;
  var MIN_NICK = 2, MAX_NICK = 12;

  var TABS = [
    { k: 'typo', label: '오타/표현', ph: '고칠 문장을 그대로 적어 주세요. 예) 삼백 년 → 300년' },
    { k: 'fact', label: '수치/팩트', ph: '바꾸거나 확인할 수치·연도를 적어 주세요. 예) 1967년 발굴 주체' },
    { k: 'info', label: '추가 정보', ph: '덧붙일 정보와 근거를 적어 주세요. 예) 1956년 지진 뒤 재건 기록' }
  ];

  /* ── SVG 스프라이트 (금빛 펜촉 · 닫기 · 자물쇠) ─────────────────────────── */
  var SPRITE =
    '<svg width="0" height="0" style="position:absolute;width:0;height:0;overflow:hidden" aria-hidden="true" focusable="false">' +
      '<defs>' +
        '<linearGradient id="rbpNibG" x1="8" y1="4" x2="32" y2="44" gradientUnits="userSpaceOnUse">' +
          '<stop offset="0" stop-color="#FBECBC"/><stop offset=".48" stop-color="#D4AD5E"/><stop offset="1" stop-color="#9B7A39"/>' +
        '</linearGradient>' +
        '<mask id="rbpNibMask"><rect width="40" height="48" fill="#fff"/><circle cx="20" cy="18.6" r="3.6" fill="#000"/><rect x="19.2" y="21.8" width="1.6" height="20.4" fill="#000"/></mask>' +
        '<symbol id="rbpNib" viewBox="0 0 40 48">' +
          '<path d="M20 46C13.2 38.2 6.6 29.4 6.1 18.6 5.8 12.4 9.2 7.8 15.2 6.5 17.6 6 19.2 4.9 20 3.2c.8 1.7 2.4 2.8 4.8 3.3 6 1.3 9.4 5.9 9.1 12.1-.5 10.8-7.1 19.6-13.9 27.4Z" fill="url(#rbpNibG)" mask="url(#rbpNibMask)"/>' +
          '<path d="M10.4 13.4c3.1-2.3 6.6-3.1 8.8-6.4" stroke="rgba(255,255,255,.55)" stroke-width=".9" fill="none" stroke-linecap="round"/>' +
        '</symbol>' +
        '<symbol id="rbpNibMono" viewBox="0 0 40 48">' +
          '<path d="M20 46C13.2 38.2 6.6 29.4 6.1 18.6 5.8 12.4 9.2 7.8 15.2 6.5 17.6 6 19.2 4.9 20 3.2c.8 1.7 2.4 2.8 4.8 3.3 6 1.3 9.4 5.9 9.1 12.1-.5 10.8-7.1 19.6-13.9 27.4Z" fill="currentColor" mask="url(#rbpNibMask)"/>' +
        '</symbol>' +
        '<symbol id="rbpX" viewBox="0 0 14 14"><path d="M1.5 1.5 12.5 12.5M12.5 1.5 1.5 12.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" fill="none"/></symbol>' +
        '<symbol id="rbpLock" viewBox="0 0 12 14"><rect x="1" y="6" width="10" height="7" rx="1.6" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M3.4 6V4.2a2.6 2.6 0 0 1 5.2 0V6" fill="none" stroke="currentColor" stroke-width="1.2"/></symbol>' +
      '</defs>' +
    '</svg>';

  /* ── 상태 ─────────────────────────────────────────────────────────────── */
  var CFG = null;
  var S = {
    inited: false, open: false, step: 'edit', tab: 'typo',
    pid: null, rec: null, paras: [], credits: [], busy: false,
    lastTip: null, lastFocus: null, selCache: null, articleText: '', rulesTimer: null, fsStore: null
  };
  var els = {};

  /* ── 작은 도구들 ──────────────────────────────────────────────────────── */
  function norm(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function djb2(s) {
    var h = 5381; s = String(s || '');
    for (var i = 0; i < s.length; i++) { h = ((h << 5) + h + s.charCodeAt(i)) >>> 0; }
    return h.toString(36);
  }
  function lsGet(k, dflt) {
    try { var v = JSON.parse(W.localStorage.getItem(k) || 'null'); return (v === null || v === undefined) ? dflt : v; }
    catch (e) { return dflt; }
  }
  function lsSet(k, v) { try { W.localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function tabMeta(k) { for (var i = 0; i < TABS.length; i++) if (TABS[i].k === k) return TABS[i]; return TABS[0]; }
  function tabLabel(k) { return tabMeta(k).label; }
  function isMobile() { try { return W.matchMedia('(max-width:768px)').matches; } catch (e) { return false; } }
  function kstDay(d) {
    var dt = d || new Date();
    try {
      return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(dt);
    } catch (e) { return new Date(dt.getTime() + 9 * 3600000).toISOString().slice(0, 10); }
  }
  function nowKst() { return kstDay() + ' ' + new Date(Date.now() + 9 * 3600000).toISOString().slice(11, 16); }
  function limitPerDay() { return Math.max(1, parseInt(CFG && CFG.maxPerDay, 10) || 3); }

  /* ── 핵심 팩트 자동 감지 (무료 규칙) ──────────────────────────────────── */
  function detectFact(text) {
    var t = String(text || ''), kw = [];
    function add(k) { if (kw.indexOf(k) < 0) kw.push(k); }
    if (/(기원전\s*)?(1[0-9]{3}|20[0-9]{2})\s*년/.test(t) || /(?:19|20)\d{2}(?!\d)/.test(t)) add('연도');
    if (/지분/.test(t)) add('지분');
    if (/매출/.test(t)) add('매출');
    if (/\d[\d,.\s]*\s*억/.test(t) || /억\s*원/.test(t)) add('억');
    if (/\d[\d,.\s]*\s*조/.test(t) || /조\s*원/.test(t)) add('조');
    if (/\d\s*%/.test(t) || /퍼센트/.test(t)) add('%');
    if (/창업/.test(t)) add('창업');
    if (/인수/.test(t)) add('인수');
    return { factFlag: kw.length > 0, keywords: kw, tag: kw.length ? FACT_TAG : null };
  }

  function numTokens(text) {
    var re = /(\d[\d,]*)\s*(년|%|퍼센트|억|조|명|개|척|km|킬로미터|유로|달러|원)?/g, out = [], m;
    while ((m = re.exec(text)) && out.length < 4) {
      var digits = m[1].replace(/,/g, '');
      if (!digits) continue;
      out.push({ raw: m[0].trim(), digits: digits, unit: m[2] || '' });
    }
    return out;
  }

  function citesOf(el) {
    var out = [];
    Array.prototype.forEach.call(el.querySelectorAll('a.ci-cite'), function (a) {
      var m = (a.getAttribute('aria-label') || '').match(/출처\s*(\d+)/);
      if (m && out.indexOf(m[1]) < 0 && out.length < 3) out.push(m[1]);
    });
    return out;
  }

  /* ── 몫 · 하루 3회 ────────────────────────────────────────────────────── */
  function readerKey() {
    if (CFG.user && CFG.user.id) return 'u:' + String(CFG.user.id);
    var id = lsGet(LS_READER, '');
    if (!id) { id = 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); lsSet(LS_READER, id); }
    return id;
  }
  function usedToday() {
    var m = lsGet(LS_QUOTA, {}) || {}, k = readerKey(), day = kstDay();
    var o = m[k] && m[k][day];
    return Array.isArray(o) ? o.length : 0;
  }
  function remaining() { return Math.max(0, limitPerDay() - usedToday()); }
  function addUsage(tipId) {
    var m = lsGet(LS_QUOTA, {}) || {}, k = readerKey(), day = kstDay();
    if (!m[k] || typeof m[k] !== 'object') m[k] = {};
    if (!Array.isArray(m[k][day])) m[k][day] = [];
    m[k][day].push(tipId);
    /* 오래된 날짜는 14일만 보관 */
    var days = Object.keys(m[k]).sort();
    while (days.length > 14) { delete m[k][days.shift()]; }
    lsSet(LS_QUOTA, m);
  }

  /* ── 저장소 어댑터 ────────────────────────────────────────────────────── */
  var localMockStore = {
    mode: 'local-mock',
    create: function (tip) {
      var arr = lsGet(LS_TIPS, []);
      if (!Array.isArray(arr)) arr = [];
      arr.push(JSON.parse(JSON.stringify(tip)));
      lsSet(LS_TIPS, arr);
      return Promise.resolve({ id: tip.id, mock: true });
    }
  };
  function firestoreCfg() { return (CFG && CFG.firestore && CFG.firestore.projectId && CFG.firestore.apiKey) ? CFG.firestore : null; }
  function activeStore() {
    if (CFG && CFG.store && typeof CFG.store.create === 'function') return CFG.store;
    if (W.CI_RBP_STORE && typeof W.CI_RBP_STORE.create === 'function') return W.CI_RBP_STORE;
    var fc = firestoreCfg();
    if (fc) { if (!S.fsStore) S.fsStore = makeFirestoreStore({ projectId: fc.projectId, apiKey: fc.apiKey, collection: fc.collection || 'ci_reader_tips' }); return S.fsStore; }
    return localMockStore;
  }
  /* 다음 합체 단계용 — Firestore REST(공개 쓰기 규칙 통과 시) 어댑터 */
  function makeFirestoreStore(opts) {
    var o = opts || {};
    var base = 'https://firestore.googleapis.com/v1/projects/' + o.projectId + '/databases/(default)/documents/' + (o.collection || 'ci_reader_tips');
    function S(v) { return { stringValue: String(v == null ? '' : v) }; }
    function B(v) { return { booleanValue: !!v }; }
    function I(v) { return { integerValue: String(v) }; }
    return {
      mode: 'firestore',
      create: function (tip) {
        var fields = {
          schemaVersion: I(tip.schemaVersion), source: S(tip.source),
          articleId: S(tip.articleId), articleTitle: S(tip.articleTitle), articleUrl: S(tip.articleUrl), field: S(tip.field),
          status: S('pending'), tab: S(tip.tab), tabLabel: S(tip.tabLabel),
          paragraphId: S(tip.paragraphId), paragraphIndex: I(tip.paragraphIndex), chapterId: S(tip.chapterId), chapterLabel: S(tip.chapterLabel),
          quote: S(tip.quote), quoteHash: S(tip.quoteHash), quoteLength: I(tip.quoteLength),
          suggestion: S(tip.suggestion), evidenceUrl: S(tip.evidenceUrl || ''),
          nickname: S(tip.nickname), readerId: S(tip.readerId),
          factFlag: B(tip.factFlag), factKeywords: { arrayValue: { values: (tip.factKeywords || []).map(S) } },
          factTag: S(tip.factTag || ''),
          createdAt: { timestampValue: tip.createdAt }, createdAtKst: S(tip.createdAtKst), dayKst: S(tip.dayKst),
          decision: { nullValue: null }, replaceWith: S(''), creditName: S(tip.creditName || tip.nickname)
        };
        return fetch(base + '?documentId=' + encodeURIComponent(tip.id) + '&key=' + encodeURIComponent(o.apiKey), {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fields: fields })
        }).then(function (r) { if (!r.ok) throw new Error('firestore ' + r.status); return { id: tip.id, mock: false }; });
      }
    };
  }

  /* ── 문단 수집 ────────────────────────────────────────────────────────── */
  function chapterLabel(chId) {
    if (!chId || chId === 'brief') return '서막 · 오프닝 브리프';
    var tabEl = D.querySelector('#v3ChNav a[data-tab="' + chId + '"] .v3-tab-n');
    if (tabEl && norm(tabEl.textContent)) return norm(tabEl.textContent);
    var m = String(chId).match(/^ch(\d+)$/);
    return m ? m[1] + '장' : String(chId);
  }
  function whereLabel(rec) {
    var lab = rec.chId === 'brief' ? '오프닝 브리프' : chapterLabel(rec.chId);
    return lab + ' · ' + rec.n + '번째 문단';
  }
  function collectParagraphs() {
    var sel = (CFG.mount && CFG.mount.paragraphs) || '.narr p, .cover-lead';
    var nodes = Array.prototype.slice.call(D.querySelectorAll(sel));
    var counters = {}, out = [];
    nodes.forEach(function (el) {
      if (el.closest('.rbp-panel') || el.closest('.rbp-credit')) return;
      if (el.querySelector('.rbp-pen')) return;
      var t = norm(el.textContent);
      if (t.length < 24) return;
      var sec = el.closest('section.ch');
      var chId = (sec && sec.id) ? sec.id : 'brief';
      counters[chId] = (counters[chId] || 0) + 1;
      var n = counters[chId];
      var pid = chId === 'brief' ? 'brief-p' + n : chId + '-p' + n;
      out.push({ pid: pid, el: el, chId: chId, n: n, text: t, enabled: true });
    });
    return out;
  }
  function findRec(pid) { for (var i = 0; i < S.paras.length; i++) if (S.paras[i].pid === pid) return S.paras[i]; return null; }

  function attachPens() {
    S.paras = collectParagraphs();
    S.paras.forEach(function (rec) {
      var b = D.createElement('button');
      b.type = 'button';
      b.className = 'rbp-pen';
      b.setAttribute('data-rbp-pid', rec.pid);
      b.setAttribute('aria-label', '이 문단에 수정 제안하기');
      b.setAttribute('title', '● BLACK pen — 이 문단에 제안');
      b.innerHTML = '<span class="rbp-pen-dot" aria-hidden="true"></span>';
      b.addEventListener('mousedown', function () {
        try {
          var sel = W.getSelection();
          if (sel && sel.rangeCount && !sel.isCollapsed && rec.el.contains(sel.anchorNode) && rec.el.contains(sel.focusNode)) {
            S.selCache = { pid: rec.pid, text: norm(sel.toString()) };
          } else if (rec.el.contains(D.activeElement)) { S.selCache = null; }
        } catch (e) {}
      });
      b.addEventListener('click', function () { openPanel(rec.pid, b); });
      rec.el.classList.add('rbp-haspen');
      rec.el.appendChild(b);
      rec.btn = b;
    });
  }
  function markActive(pid) {
    S.paras.forEach(function (r) { if (r.btn) r.btn.classList.toggle('is-on', r.pid === pid); });
  }

  /* ── 명예의 전당 크레딧 ──────────────────────────────────────────────── */
  function creditSummary(list) {
    if (!list || !list.length) return '이 리포트의 첫 번째 교정으로 채택된 문장은 성함 또는 닉네임과 함께 <b>명예의 전당</b>에 기록됩니다.';
    var names = list.map(function (c) { return c.nickname; }).filter(Boolean);
    var shown = names.slice(0, 2).map(function (n) { return '<b>' + esc(n) + '</b>님'; }).join(' · ');
    var rest = names.length > 2 ? ' 외 ' + (names.length - 2) + '명' : '';
    return '이 리포트는 ' + shown + rest + '의 지적으로 개선되어 완성되었습니다.';
  }
  function creditListHTML(list) {
    var head = '<div class="rbp-cl-head"><i></i>명예의 전당<span>이 리포트를 함께 만든 교정</span></div>';
    if (!list || !list.length) {
      return head + '<p class="rbp-cl-empty">아직 채택된 교정이 없습니다. 문단 옆 ● 펜을 눌러 첫 번째 주인공이 되어 보세요.</p>';
    }
    var items = list.map(function (c) {
      var tl = c.tab ? tabLabel(c.tab) : '';
      return '<li class="rbp-cl-item">' +
        '<div class="rbp-cl-top"><b class="rbp-cl-name">' + esc(c.nickname || '독자') + '</b>' +
        (tl ? '<span class="rbp-cl-tag">' + esc(tl) + '</span>' : '') +
        (c.adoptedAt ? '<span class="rbp-cl-date">' + esc(String(c.adoptedAt).slice(0, 10)) + '</span>' : '') +
        '</div>' +
        (c.note ? '<div class="rbp-cl-note">“' + esc(c.note) + '”</div>' : '') +
        '</li>';
    }).join('');
    return head + '<ul class="rbp-cl-ul">' + items + '</ul>';
  }
  function decFs(v) {
    if (!v) return null;
    if ('stringValue' in v) return v.stringValue;
    if ('booleanValue' in v) return v.booleanValue;
    if ('integerValue' in v) return Number(v.integerValue);
    if ('doubleValue' in v) return v.doubleValue;
    if ('timestampValue' in v) return v.timestampValue;
    if ('nullValue' in v) return null;
    if ('mapValue' in v) { var o = {}, f = v.mapValue.fields || {}; for (var k in f) o[k] = decFs(f[k]); return o; }
    if ('arrayValue' in v) { return (v.arrayValue.values || []).map(decFs); }
    return null;
  }
  /* 명예의 전당 크레딧 — ci_reader_credits/{articleId} 공개 문서를 읽어 채운다 (없으면 CFG.credits 폴백) */
  function applyCreditList(list) {
    S.credits = list;
    if (!els.credit) return;
    var tx = els.credit.querySelector('[data-rbp-credit-tx]'); if (tx) tx.innerHTML = creditSummary(list);
    var pb = els.credit.querySelector('[data-rbp-credit-pill] b'); if (pb) pb.textContent = list.length + '명';
    var lw = els.credit.querySelector('[data-rbp-credit-list]'); if (lw) lw.innerHTML = creditListHTML(list);
  }
  function loadCredits() {
    var fc = firestoreCfg(); if (!fc || !CFG.articleId || CFG.creditsFrom === false) return;
    /* 문서 1건 GET 은 문서가 없을 때 404(콘솔 오류)가 나므로 목록 GET(항상 200)에서 우리 기사 문서를 찾는다 */
    var url = 'https://firestore.googleapis.com/v1/projects/' + encodeURIComponent(fc.projectId) + '/databases/(default)/documents/ci_reader_credits?pageSize=300&key=' + encodeURIComponent(fc.apiKey);
    try {
      fetch(url, { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
        if (!j || !j.documents) return;
        for (var i = 0; i < j.documents.length; i++) {
          var d = j.documents[i];
          if (String(d.name || '').split('/').pop() !== CFG.articleId) continue;
          var raw = decFs((d.fields || {}).items); if (!Array.isArray(raw)) return;
          var list = raw.filter(function (c) { return c && c.nickname; }).map(function (c) { return { nickname: c.nickname, tab: c.tab || '', note: c.note || '', adoptedAt: c.adoptedAt || '' }; });
          applyCreditList(list);
          return;
        }
      }).catch(function () {});
    } catch (e) {}
  }
  function buildCredit() {
    var list = Array.isArray(CFG.credits) ? CFG.credits.filter(function (c) { return c && c.nickname; }) : [];
    S.credits = list;
    var el = D.createElement('div');
    el.className = 'rbp-credit';
    el.setAttribute('data-rbp-credit', '');
    el.innerHTML =
      '<div class="rbp-credit-row">' +
        '<svg class="rbp-credit-nib" viewBox="0 0 40 48" aria-hidden="true"><use href="#rbpNib"/></svg>' +
        '<span class="rbp-credit-tx" data-rbp-credit-tx>' + creditSummary(list) + '</span>' +
        '<button type="button" class="rbp-credit-pill" data-rbp-credit-pill aria-expanded="false" aria-controls="rbpCreditList" aria-label="공동 완성 지적 명단 펼치기">' +
          '<svg viewBox="0 0 40 48" aria-hidden="true"><use href="#rbpNib"/></svg>' +
          '<span>공동 완성</span><b>' + list.length + '명</b><i class="rbp-pill-ar" aria-hidden="true">▸</i>' +
        '</button>' +
        '<button type="button" class="rbp-credit-more" data-rbp-credit-more aria-expanded="false" aria-controls="rbpCreditList">[교정 내역 <i aria-hidden="true">▸</i>]</button>' +
      '</div>' +
      '<div class="rbp-credit-list" id="rbpCreditList" data-rbp-credit-list hidden>' + creditListHTML(list) + '</div>';

    var host = CFG.creditAfter ? D.querySelector(CFG.creditAfter) : (D.getElementById('briefH') || D.querySelector('h1'));
    if (host && host.parentNode) host.insertAdjacentElement('afterend', el);
    else if (D.body) D.body.insertBefore(el, D.body.firstChild);
    els.credit = el;

    function toggle(force) {
      var listEl = el.querySelector('[data-rbp-credit-list]');
      var open = (typeof force === 'boolean') ? force : listEl.hasAttribute('hidden');
      if (open) listEl.removeAttribute('hidden'); else listEl.setAttribute('hidden', '');
      Array.prototype.forEach.call(el.querySelectorAll('[aria-expanded]'), function (b) { b.setAttribute('aria-expanded', open ? 'true' : 'false'); });
    }
    Array.prototype.forEach.call(el.querySelectorAll('[data-rbp-credit-pill],[data-rbp-credit-more]'), function (b) {
      b.addEventListener('click', function (e) { e.stopPropagation(); toggle(); });
    });
    D.addEventListener('click', function (e) { if (!el.contains(e.target)) toggle(false); });
    D.addEventListener('keydown', function (e) { if (e.key === 'Escape') toggle(false); });
    els.creditToggle = toggle;
  }

  /* ── 패널 DOM ─────────────────────────────────────────────────────────── */
  function panelHTML() {
    var tabs = TABS.map(function (t, i) {
      return '<button type="button" role="tab" class="rbp-tab' + (i === 0 ? ' is-on' : '') + '" data-rbp-tab="' + t.k + '" aria-selected="' + (i === 0 ? 'true' : 'false') + '">' + esc(t.label) + '</button>';
    }).join('');
    return '' +
      '<div class="rbp-grip" aria-hidden="true"></div>' +
      '<button type="button" class="rbp-close" data-rbp-close aria-label="닫기"><svg viewBox="0 0 14 14" aria-hidden="true"><use href="#rbpX"/></svg></button>' +

      '<div class="rbp-view rbp-view-edit" data-rbp-view="edit">' +
        '<div class="rbp-head">' +
          '<span class="rbp-med"><svg viewBox="0 0 40 48" aria-hidden="true"><use href="#rbpNib"/></svg></span>' +
          '<div class="rbp-who">' +
            '<div class="rbp-l1"><b class="rbp-name" data-rbp-name>독자</b><span class="rbp-nim">님 전용</span><i class="rbp-bpdot" aria-hidden="true"></i><span class="rbp-bp">BLACK<i>pen</i></span></div>' +
            '<div class="rbp-l2"><span>오늘 참여 가능 <b data-rbp-quota>3/3회</b></span><span class="rbp-pips" data-rbp-pips aria-hidden="true"></span></div>' +
          '</div>' +
        '</div>' +
        '<div class="rbp-hr"></div>' +
        '<div class="rbp-scroll" data-rbp-scroll>' +
          '<div class="rbp-lab"><span class="rbp-lab-l">고치는 문단</span><span class="rbp-lab-r" data-rbp-where></span></div>' +
          '<blockquote class="rbp-quote" data-rbp-quote></blockquote>' +
          '<div class="rbp-tabs" role="tablist" aria-label="제안 종류">' + tabs + '</div>' +

          '<label class="rbp-flabel" for="rbpNick"><span>성함 또는 닉네임</span><span class="rbp-opt">명예의 전당에 각인</span></label>' +
          '<input id="rbpNick" class="rbp-input" data-rbp-nick type="text" maxlength="12" autocomplete="nickname" placeholder="2~12자 닉네임">' +

          '<label class="rbp-flabel" for="rbpText"><span>수정 제안</span><span class="rbp-count"><b data-rbp-count>0</b> / 300자</span></label>' +
          '<textarea id="rbpText" class="rbp-textarea" data-rbp-text rows="3" maxlength="300"></textarea>' +

          '<label class="rbp-flabel" for="rbpLink"><span>근거 링크</span><span class="rbp-opt">선택 · 1차 출처면 더 좋습니다</span></label>' +
          '<input id="rbpLink" class="rbp-input" data-rbp-link type="url" inputmode="url" maxlength="300" placeholder="https://...">' +

          '<div class="rbp-err" data-rbp-err role="alert" hidden></div>' +

          '<div class="rbp-fact" data-rbp-fact hidden>' +
            '<span class="rbp-fact-ic" aria-hidden="true">!</span>' +
            '<div><b class="rbp-fact-b">' + FACT_TAG + '</b><span class="rbp-fact-s" data-rbp-fact-s></span></div>' +
          '</div>' +

          '<div class="rbp-limit" data-rbp-limit hidden><b>오늘의 3회 참여를 모두 사용하셨습니다</b>내일 0시(한국시간)에 다시 열립니다. 오늘 남기신 지적은 편집장이 차례로 검토합니다.</div>' +

          '<div class="rbp-rules" aria-live="polite">' +
            '<div class="rbp-rules-head"><svg viewBox="0 0 40 48" aria-hidden="true"><use href="#rbpNib"/></svg><b>● BLACK pen</b> 실시간 검토 <span>· 0.01초 · 무료 규칙</span></div>' +
            '<div data-rbp-rules></div>' +
          '</div>' +

          '<div class="rbp-acts">' +
            '<button type="button" class="rbp-btn rbp-cancel" data-rbp-cancel>취소</button>' +
            '<button type="button" class="rbp-btn rbp-send" data-rbp-send><svg viewBox="0 0 40 48" aria-hidden="true"><use href="#rbpNibMono"/></svg>제안 보내기</button>' +
          '</div>' +
          '<div class="rbp-enter"><span class="rbp-key">↵ Enter</span><span>소중한 지식, 모든 독자와 함께 나누도록 반영하겠습니다 · 채택 시 <b>황금 만년필</b> 수여!</span></div>' +
        '</div>' +
        '<div class="rbp-foot">' +
          '<div class="rbp-slogan">The Pleasure of Reading.</div>' +
          '<div class="rbp-trust"><svg viewBox="0 0 12 14" aria-hidden="true"><use href="#rbpLock"/></svg>제안은 편집장 검토 뒤 반영됩니다 · 원문은 즉시 바뀌지 않습니다</div>' +
        '</div>' +
      '</div>' +

      '<div class="rbp-view rbp-thanks" data-rbp-view="thanks" hidden>' +
        '<span class="rbp-med"><svg viewBox="0 0 40 48" aria-hidden="true"><use href="#rbpNib"/></svg></span>' +
        '<div class="rbp-thanks-k">● BLACK pen · 접수 완료</div>' +
        '<h3 class="rbp-thanks-h">감사합니다!</h3>' +
        '<span class="rbp-sr">감사합니다! 채택되면 이 기사 상단 명예의 전당에 성함이 각인됩니다.</span>' +
        '<p class="rbp-thanks-p" data-rbp-thanks-p>채택되면 이 기사 상단 <b>명예의 전당</b>에 성함이 각인됩니다.</p>' +
        '<div class="rbp-receipt" data-rbp-receipt></div>' +
        '<div class="rbp-fact" data-rbp-tfact hidden><span class="rbp-fact-ic" aria-hidden="true">!</span><div><b class="rbp-fact-b">' + FACT_TAG + '</b><span class="rbp-fact-s" data-rbp-tfact-s></span></div></div>' +
        '<p class="rbp-thanks-note">접수된 제안은 편집장 검토 대기함(pending)에 안전하게 보관됩니다.<br>원문은 검토·채택 전까지 바뀌지 않습니다.</p>' +
        '<div class="rbp-acts">' +
          '<button type="button" class="rbp-btn rbp-cancel" data-rbp-again>다른 문단</button>' +
          '<button type="button" class="rbp-btn rbp-send" data-rbp-done><svg viewBox="0 0 40 48" aria-hidden="true"><use href="#rbpNibMono"/></svg>확인</button>' +
        '</div>' +
      '</div>';
  }

  function buildPanel() {
    var scrim = D.createElement('div');
    scrim.className = 'rbp-scrim';
    scrim.setAttribute('data-rbp-scrim', '');
    D.body.appendChild(scrim);

    var panel = D.createElement('aside');
    panel.className = 'rbp-panel';
    panel.setAttribute('data-rbp-panel', '');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-label', '독자 참여형 ● BLACK pen — 문단 수정 제안');
    panel.setAttribute('aria-hidden', 'true');
    panel.setAttribute('inert', '');
    panel.innerHTML = panelHTML();
    D.body.appendChild(panel);

    var toastEl = D.createElement('div');
    toastEl.className = 'rbp-toast';
    toastEl.setAttribute('role', 'status');
    toastEl.setAttribute('aria-live', 'polite');
    toastEl.setAttribute('data-rbp-toast', '');
    D.body.appendChild(toastEl);

    els.scrim = scrim; els.panel = panel; els.toast = toastEl;
    els.viewEdit = panel.querySelector('[data-rbp-view="edit"]');
    els.viewThanks = panel.querySelector('[data-rbp-view="thanks"]');
    els.scroll = panel.querySelector('[data-rbp-scroll]');
    els.name = panel.querySelector('[data-rbp-name]');
    els.quota = panel.querySelector('[data-rbp-quota]');
    els.pips = panel.querySelector('[data-rbp-pips]');
    els.where = panel.querySelector('[data-rbp-where]');
    els.quote = panel.querySelector('[data-rbp-quote]');
    els.nick = panel.querySelector('[data-rbp-nick]');
    els.text = panel.querySelector('[data-rbp-text]');
    els.link = panel.querySelector('[data-rbp-link]');
    els.err = panel.querySelector('[data-rbp-err]');
    els.fact = panel.querySelector('[data-rbp-fact]');
    els.factS = panel.querySelector('[data-rbp-fact-s]');
    els.limit = panel.querySelector('[data-rbp-limit]');
    els.rules = panel.querySelector('[data-rbp-rules]');
    els.count = panel.querySelector('[data-rbp-count]');
    els.send = panel.querySelector('[data-rbp-send]');
    els.tabs = Array.prototype.slice.call(panel.querySelectorAll('[data-rbp-tab]'));
    els.tP = panel.querySelector('[data-rbp-thanks-p]');
    els.tReceipt = panel.querySelector('[data-rbp-receipt]');
    els.tFact = panel.querySelector('[data-rbp-tfact]');
    els.tFactS = panel.querySelector('[data-rbp-tfact-s]');
    els.done = panel.querySelector('[data-rbp-done]');
    els.again = panel.querySelector('[data-rbp-again]');

    /* 닫기 · 취소 · 스크림 */
    Array.prototype.forEach.call(panel.querySelectorAll('[data-rbp-close],[data-rbp-cancel],[data-rbp-done],[data-rbp-again]'), function (b) {
      b.addEventListener('click', function () { closePanel(); });
    });
    scrim.addEventListener('click', closePanel);
    els.send.addEventListener('click', function () { submit(); });

    /* 탭 */
    els.tabs.forEach(function (t) {
      t.addEventListener('click', function () { setTab(t.getAttribute('data-rbp-tab')); });
    });

    /* 입력 → 실시간 무료 규칙 */
    function onInput() { updateRules(); }
    els.text.addEventListener('input', function () { hideErr(); onInput(); });
    els.link.addEventListener('input', function () { hideErr(); onInput(); });
    els.nick.addEventListener('input', function () {
      hideErr();
      var n = norm(els.nick.value);
      els.name.textContent = (n || (CFG.user && CFG.user.nickname) || '독자');
    });

    /* Enter 제출 (Shift+Enter는 줄바꿈 · 한글 조합 중 무시) */
    function onKey(e) {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.keyCode !== 229) {
        e.preventDefault();
        submit();
      }
    }
    els.text.addEventListener('keydown', onKey);
    els.nick.addEventListener('keydown', onKey);
    els.link.addEventListener('keydown', onKey);

    /* Esc 닫기 · Tab 가둠 */
    panel.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.preventDefault(); closePanel(); return; }
      if (e.key === 'Tab') {
        var f = Array.prototype.filter.call(
          panel.querySelectorAll('button,input,textarea,a[href],[tabindex]:not([tabindex="-1"])'),
          function (el) { return !el.disabled && !el.hidden && el.offsetParent !== null; }
        );
        if (!f.length) return;
        var first = f[0], last = f[f.length - 1];
        if (e.shiftKey && D.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && D.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
    D.addEventListener('keydown', function (e) { if (e.key === 'Escape' && S.open) closePanel(); });
    W.addEventListener('resize', function () {
      if (S.open) D.documentElement.classList.toggle('rbp-lock', isMobile());
    });
  }

  /* ── 패널 렌더 ────────────────────────────────────────────────────────── */
  function showView(name) {
    S.step = name;
    els.viewEdit.hidden = (name !== 'edit');
    els.viewThanks.hidden = (name !== 'thanks');
  }
  function setTab(k, silent) {
    S.tab = k;
    els.tabs.forEach(function (t) {
      var on = t.getAttribute('data-rbp-tab') === k;
      t.classList.toggle('is-on', on);
      t.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    var m = tabMeta(k);
    els.text.setAttribute('placeholder', m.ph);
    if (!silent) { updateRules(); }
    else { updateRules(); }
  }
  function renderName(n) { els.name.textContent = n || '독자'; }
  function renderQuota() {
    var lim = limitPerDay(), rem = remaining();
    els.quota.textContent = rem + '/' + lim + '회';
    var pips = '';
    for (var i = 0; i < lim; i++) pips += '<i' + (i < rem ? '' : ' class="off"') + '></i>';
    els.pips.innerHTML = pips;
    els.limit.hidden = rem > 0;
    els.send.disabled = (rem <= 0) || S.busy;
  }
  function showErr(msg, input) {
    if (input) { input.classList.add('is-err'); try { input.focus(); } catch (e) {} }
    els.err.textContent = msg;
    els.err.hidden = false;
  }
  function hideErr() {
    els.err.hidden = true; els.err.textContent = '';
    [els.nick, els.text, els.link].forEach(function (i) { i.classList.remove('is-err'); });
  }
  var toastTimer = null;
  function toast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { els.toast.classList.remove('is-on'); }, 3000);
  }

  /* ── 무료 규칙 실시간 검토 ────────────────────────────────────────────── */
  function updateRules() {
    if (!S.rec) return;
    var raw = els.text.value, text = norm(raw), tab = S.tab, rec = S.rec;
    els.count.textContent = String(raw.length);

    var d = detectFact(text);
    if (d.factFlag) {
      els.fact.hidden = false;
      els.factS.textContent = '감지: ' + d.keywords.join(', ') + ' — 창업 연도·지분·매출·사건 순서는 채택 전 1차 공시·판정문으로 대조합니다.';
    } else {
      els.fact.hidden = true;
    }

    var lines = [];

    /* ① 문장 다듬기 규칙 */
    if (!text.length) {
      lines.push('문장이나 추가할 정보를 적어 주세요.');
    } else if (text.length < 5) {
      lines.push('조금 더 구체적으로 적으면 편집장이 바로 이해합니다.');
    } else if (tab === 'typo' && text === rec.text) {
      lines.push('원문과 똑같습니다 — 고칠 부분만 다듬어 주세요.');
    } else if (text.length > 120) {
      lines.push('120자 안으로 줄이면 더 빨리 반영됩니다. (지금 <b>' + text.length + '자</b>)');
    } else {
      lines.push(tab === 'typo' ? '간결하고 자연스럽습니다!' : '접수 가능한 길이입니다.');
    }

    /* ② 수치 · 근거 링크 규칙 (본문·1차 출처 안내 — 캐시된 본문만 사용, AI 0원) */
    var link = norm(els.link.value);
    if (link && !/^https?:\/\/[^\s]+$/i.test(link)) {
      lines.push('근거 링크는 <b>https://</b>로 시작하는 주소여야 합니다.');
    } else {
      var nums = numTokens(text);
      if (nums.length) {
        var n0 = nums[0], pd = rec.text.replace(/,/g, '');
        if (pd.indexOf(n0.digits) >= 0) {
          var cites = citesOf(rec.el);
          lines.push('숫자 <b>\'' + esc(n0.raw) + '\'</b>은 이 문단 원문과 일치합니다' +
            (cites.length ? ' — 출처 ' + cites.map(function (c) { return '[' + c + ']'; }).join('') + '와 대조해 보세요.' : '.'));
        } else if (S.articleText.replace(/,/g, '').indexOf(n0.digits) >= 0) {
          lines.push('숫자 <b>\'' + esc(n0.raw) + '\'</b>은 이 문단에는 없고 본문 다른 곳에 있습니다 — 1차 출처 대조가 필요합니다.');
        } else {
          lines.push('숫자 <b>\'' + esc(n0.raw) + '\'</b>는 본문에 없습니다 — 채택 전 1차 공시 대조가 필요합니다.');
        }
      } else if (link) {
        lines.push('근거 링크가 첨부되었습니다 — 편집장이 바로 확인합니다.');
      } else if (tab === 'fact') {
        lines.push('바꿀 수치의 연도·값을 함께 적으면 1차 출처 대조가 빨라집니다.');
      } else if (tab === 'info') {
        lines.push('출처 링크를 함께 적으면 채택 속도가 빨라집니다.');
      } else {
        lines.push('수치가 담기면 1차 출처 대조 안내를 띄워 드립니다.');
      }
    }

    els.rules.innerHTML = lines.map(function (h, i) {
      return '<div class="rbp-rule"><span class="rbp-no">' + (i === 0 ? '①' : '②') + '</span><span>' + h + '</span></div>';
    }).join('');
  }

  /* ── 열기 · 닫기 ──────────────────────────────────────────────────────── */
  function openPanel(pid, btn) {
    var rec = findRec(pid);
    if (!rec) return;
    S.pid = pid; S.rec = rec; S.tab = 'typo'; S.busy = false;
    S.lastFocus = btn || D.activeElement;

    var pre = '';
    if (S.selCache && S.selCache.pid === pid && S.selCache.text.length >= 2) pre = S.selCache.text;
    S.selCache = null;
    if (!pre) {
      try {
        var sel = W.getSelection();
        if (sel && sel.rangeCount && !sel.isCollapsed) {
          var r = sel.getRangeAt(0);
          if (rec.el.contains(r.commonAncestorContainer)) pre = norm(sel.toString());
        }
      } catch (e) {}
    }

    hideErr();
    showView('edit');
    var nick = currentNick();
    els.nick.value = nick || '';
    els.text.value = (pre.length >= 2) ? pre.slice(0, MAX_CHARS) : '';
    els.link.value = '';
    renderName(nick || '독자');
    els.where.textContent = whereLabel(rec);
    els.quote.textContent = rec.text.length > 220 ? rec.text.slice(0, 220) + '…' : rec.text;
    els.quote.classList.remove('is-empty');
    setTab('typo');
    renderQuota();
    markActive(pid);

    S.open = true;
    els.panel.classList.add('is-open');
    els.scrim.classList.add('is-open');
    els.panel.removeAttribute('inert');
    els.panel.setAttribute('aria-hidden', 'false');
    if (isMobile()) D.documentElement.classList.add('rbp-lock');
    els.scroll.scrollTop = 0;

    setTimeout(function () {
      if (!S.open) return;
      try { (nick ? els.text : els.nick).focus({ preventScroll: true }); } catch (e) {}
    }, 90);
  }

  function closePanel() {
    if (!S.open) return;
    S.open = false;
    els.panel.classList.remove('is-open');
    els.scrim.classList.remove('is-open');
    els.panel.setAttribute('aria-hidden', 'true');
    els.panel.setAttribute('inert', '');
    D.documentElement.classList.remove('rbp-lock');
    markActive(null);
    try { if (S.lastFocus && S.lastFocus.focus) S.lastFocus.focus({ preventScroll: true }); } catch (e) {}
  }

  function currentNick() {
    var n = norm(lsGet(LS_NICK, ''));
    if (!n && CFG.user && CFG.user.nickname) n = norm(CFG.user.nickname);
    return n;
  }

  /* ── 제출 ─────────────────────────────────────────────────────────────── */
  function buildTip(nick, text, link) {
    var rec = S.rec, d = detectFact(text), now = new Date();
    var id = 'tip-' + now.getTime().toString(36) + '-' + Math.random().toString(36).slice(2, 6);
    var url = '';
    try { url = W.location.href.split('#')[0]; } catch (e) {}
    return {
      id: id,
      schemaVersion: 1,
      source: 'reader-blackpen-v1',
      articleId: CFG.articleId || '',
      articleTitle: CFG.articleTitle || D.title || '',
      articleUrl: url,
      field: CFG.field || '',
      status: 'pending',
      tab: S.tab,
      tabLabel: tabLabel(S.tab),
      paragraphId: rec.pid,
      paragraphIndex: S.paras.indexOf(rec),
      chapterId: rec.chId,
      chapterLabel: chapterLabel(rec.chId),
      quote: rec.text.slice(0, 240),
      quoteHash: djb2(rec.text),
      quoteLength: rec.text.length,
      suggestion: text,
      evidenceUrl: link || '',
      nickname: nick,
      readerId: readerKey(),
      factFlag: d.factFlag,
      factKeywords: d.keywords,
      factTag: d.tag,
      createdAt: now.toISOString(),
      createdAtKst: nowKst(),
      dayKst: kstDay(now),
      decision: null,
      replaceWith: '',
      creditName: nick
    };
  }

  function setBusy(b) {
    S.busy = b;
    els.send.disabled = b || remaining() <= 0;
    els.send.setAttribute('aria-busy', b ? 'true' : 'false');
  }

  function submit() {
    if (S.busy || S.step !== 'edit' || !S.rec) return;
    var nick = norm(els.nick.value);
    var text = norm(els.text.value);
    var link = norm(els.link.value);
    hideErr();

    if (nick.length < MIN_NICK || nick.length > MAX_NICK) {
      showErr('독자 이름(닉네임)을 ' + MIN_NICK + '~' + MAX_NICK + '자로 적어 주세요.', els.nick);
      return;
    }
    if (text.length < 5) {
      showErr('수정 제안을 5자 이상 적어 주세요.', els.text);
      return;
    }
    if (link && !/^https?:\/\/[^\s]+$/i.test(link)) {
      showErr('근거 링크는 https://로 시작하는 주소여야 합니다.', els.link);
      return;
    }
    if (remaining() <= 0) {
      renderQuota();
      toast('오늘의 ' + limitPerDay() + '회 참여를 모두 사용하셨습니다. 내일 0시에 다시 열립니다.');
      return;
    }

    var tip = buildTip(nick, text, link);
    setBusy(true);
    Promise.resolve()
      .then(function () { return activeStore().create(tip); })
      .then(function (res) {
        if (res && res.id) tip.id = res.id;
        addUsage(tip.id);
        lsSet(LS_NICK, nick);
        S.lastTip = tip;
        showThanks(tip);
        toast('감사합니다! 제안이 접수되었습니다.');
        try { D.dispatchEvent(new CustomEvent('rbp:submitted', { detail: tip })); } catch (e) {}
      })
      .catch(function () {
        toast('접수하지 못했습니다. 잠시 후 다시 시도해 주세요.');
      })
      .then(function () { setBusy(false); renderQuota(); });
  }

  function showThanks(tip) {
    els.tP.innerHTML = '채택되면 이 기사 상단 <b>명예의 전당</b>에 <b>' + esc(tip.nickname) + '</b>님의 성함이 각인됩니다.';
    var row = function (k, v) { return '<div class="rbp-receipt-row"><span>' + esc(k) + '</span><b>' + esc(v) + '</b></div>'; };
    els.tReceipt.innerHTML =
      row('접수 번호', tip.id) +
      row('제안 종류', tabLabel(tip.tab)) +
      row('오늘 남은 참여', remaining() + '/' + limitPerDay() + '회');
    if (tip.factFlag) {
      els.tFact.hidden = false;
      els.tFactS.textContent = '감지: ' + tip.factKeywords.join(', ') + ' — 채택 전 1차 공시·판정문으로 대조합니다.';
    } else {
      els.tFact.hidden = true;
    }
    showView('thanks');
    var th = els.viewThanks; if (th) th.scrollTop = 0;
    try { els.done.focus({ preventScroll: true }); } catch (e) {}
  }

  /* ── 초기화 ───────────────────────────────────────────────────────────── */
  function init(cfg) {
    if (S.inited) return;
    S.inited = true;
    CFG = Object.assign({
      articleId: '', articleTitle: '', field: '', credits: [], user: null, maxPerDay: 3, store: null,
      creditAfter: '', mount: null
    }, cfg || W.CI_RBP_CONFIG || {});

    if (!CFG.articleId) {
      try { CFG.articleId = W.location.pathname.replace(/\/+$/, '').split('/').pop() || 'article'; } catch (e) {}
    }
    if (!CFG.articleTitle) CFG.articleTitle = D.title || '';

    if (!D.getElementById('rbpNib')) {
      var sp = D.createElement('div');
      sp.innerHTML = SPRITE;
      D.body.insertBefore(sp.firstChild, D.body.firstChild);
    }
    buildCredit();
    loadCredits();
    buildPanel();
    attachPens();

    var mainEl = D.querySelector('main') || D.body;
    S.articleText = norm(mainEl.textContent || '');
  }

  /* ── 공개 API ─────────────────────────────────────────────────────────── */
  var api = {
    version: VERSION,
    init: init,
    open: function (pid) { openPanel(pid); },
    close: closePanel,
    submit: submit,
    detectFact: detectFact,
    getQuota: function () { return { limit: limitPerDay(), used: usedToday(), remaining: remaining() }; },
    getTips: function () { var a = lsGet(LS_TIPS, []); return Array.isArray(a) ? a : []; },
    makeFirestoreStore: makeFirestoreStore,
    __test: {
      reset: function () {
        try { W.localStorage.removeItem(LS_TIPS); W.localStorage.removeItem(LS_QUOTA); W.localStorage.removeItem(LS_NICK); } catch (e) {}
        S.lastTip = null;
      },
      state: S,
      cfg: function () { return CFG; }
    }
  };
  W.ReaderBlackPen = api;

  if (D.readyState === 'loading') {
    D.addEventListener('DOMContentLoaded', function () { if (W.CI_RBP_CONFIG) init(W.CI_RBP_CONFIG); });
  } else if (W.CI_RBP_CONFIG) {
    init(W.CI_RBP_CONFIG);
  }
})();
