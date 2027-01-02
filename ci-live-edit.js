/* ══════════════════════════════════════════════════════════════════════════════
   CBC INTELLIGENCE · 관리자 전용 ● BLACK pen — 라이브 기사 0.1초 즉시 수정
   ci-live-edit.js  ·  2027-01-02  ·  단일 공용 파일 (KO 21편 + EN 3편)

   · 정적 재배포 0 — 교정 문장은 Firestore `hq_ci_text_patches/{slug}` (공개 읽기)에서
     페이지를 열 때 바로 받아 텍스트 노드만 안전 교체(textContent/nodeValue만 사용 · innerHTML 0).
   · 독자 모드(기본): 패치가 있으면 그 문장만 바꾸고, 없거나 실패하면 아무 일도 하지 않음.
   · 관리자 모드: CBC HQ `CI 제작 1국·2국`의 [● BLACK pen 수정] → `?bp_edit=1`로 열고,
     같은 출처(cbc-ci-factcheck.web.app)의 HQ 로그인(editor·super)이 실제로 확인될 때만
     `● BLACK pen 수정 모드` 툴바가 나타난다. 비로그인·viewer·guest는 흔적 0.
   · 화면에 보이는 모든 글자(제목·부제·본문·목록·인용·숫자 카드·표·버튼·네비·푸터)를
     클릭해 수정 → [적용 → 즉시 반영] 한 번으로 공개 문서 + 감사 이력 문서(hq_ci_edit_history) 동시 기록.
   · 🧹 2027-01-02 ❤️BOSS: 하단 막대의 `변경 N건 · [저장 → 즉시 반영]` 은 없앴다 — [적용 → 즉시 반영] 한 번이면
     끝이고, 저장 실패 등으로 대기 변경이 남았을 때만 예외적으로 나타난다. 막대는 절반 폭 미니멀.
   · 📝 2027-01-02 ❤️BOSS: 출처 번호([09])처럼 나뉜 <p> 문단도 클릭하면 문단 전체 문장이 수정 창에 오른다.
     문단 패치(scope:'block' · blockKey) 하나로 저장하고, 예전 글자 조각 패치(pathKey)는 그대로 호환된다.
   · [되돌리기] 1클릭 복원 · [수정 이력] 모달(누가·언제·전/후 + 되돌리기).
   · 수정자 신원·이력은 공개 문서에 넣지 않는다(공개 문서는 글자만 · 규칙으로 필드 화이트리스트).
   · 2단계 이미지 교체 자리: 공개 문서 `mediaPatches[]` · patches[].kind = 'text' (지금은 텍스트만).
   · 📊 2027-01-02 추가: 자체 실시간 조회수 +1 (hq_ci_views/{slug} · 독자 화면 표시 0글자) + 공식 GA4 G-FX33XGLE8Q.
     미리보기 iframe(?bp_edit=1 · 데스크 틀) · HQ 미러 · 로그인된 editor·super · 자동화는 세지 않는다.
   · 🧹 2027-01-02 추가: 교정으로 글자가 통째로 빈 블록은 data-bp-empty="1" 로 숨김(되돌리면 즉시 복원).
   · 💛 2027-01-02 ❤️BOSS: `[[ 메모 ]]` — 관리자 미리보기(?bp_edit=1)에서는 진한 노란 형광펜 배지(x-cibp-memo.cibp-memo),
     독자 화면에서는 메모와 주변 중복 공백을 자동으로 완전히 지운다(0글자). 편집 창(textarea)에는 원본 `[[ ... ]]` 가 그대로 남는다.
   · 🛡️ 2027-01-02 ❤️BOSS: 검수 대기(draft) 잠금장치 — BOSS(super)가 저장하는 모든 교정은 status:'draft' 로 저장되어
     독자 화면(!S.admin)에서는 무조건 건너뛴다(0글자). 최종 승인(status:'approved' · 기존 필드 없음)만 독자 화면에 적용된다.
     관리자 미리보기(S.admin)에서는 draft 패치의 원문(origText)과 달라진 모든 어절을 어절 단위 diff 로 자동 계산해
     x-cibp-diff.cibp-diff 진한 노란 형광펜(#FDE047 · #111827)으로 보여 준다 — 꺾쇠 메모 없이도 고친 부분이 바로 보인다.
     `[[ ... ]]` 메모 배지·독자 0글자 제거는 안전망으로 그대로 남는다.
   ══════════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  var D = document, W = window;
  var VERSION = '1.0.0';
  var API_KEY = 'AIzaSyAiWxo6xr6klx00nzwc3Gux6F47IVkSLQA';
  var PROJ = 'cbc-ci-factcheck';
  var FS = 'https://firestore.googleapis.com/v1/projects/' + PROJ + '/databases/(default)/documents';
  var TOKEN_URL = 'https://securetoken.googleapis.com/v1/token?key=' + API_KEY;
  var COL_PUB = 'hq_ci_text_patches';
  var COL_HIS = 'hq_ci_edit_history';
  var HISTORY_MAX = 20;
  var IDLE_MS = 30 * 60 * 1000;
  var EDIT_QUERY = 'bp_edit';
  var SLUG_RE = /^[a-z0-9-]{1,60}$/;
  var HQ_ORIGIN = 'https://cbc-ci-factcheck.web.app';
  var DESK_PATH = '/hq/ci-desk.html';
  var COL_VIEWS = 'hq_ci_views';          /* 📊 자체 실시간 조회수 (2027-01-02 ❤️BOSS `큐.`) */
  var GA4_ID = 'G-FX33XGLE8Q';            /* 공식 GA4 — CBC INTELLIGENCE (2027-01-02 발급) */
  var OFFICIAL_HOST_RE = /^(www\.)?cbcintelligence\.com$/i;

  var S = {
    slug: '',
    isHome: false,
    ready: false,
    admin: null,          /* { idToken, uid, role, refreshToken } — 인증 확인 뒤에만 */
    server: null,         /* { patches:[], mediaPatches:[], rev } */
    applied: [],          /* [{ node, origRaw, appliedRaw, patchId, pathKey }] */
    pending: {},          /* pathKey → { node, origText, newText, patchId, selector } */
    editing: null,        /* { node, pathKey, origText, patchId } */
    busy: false,
    historyOpen: false,
    listeners: [],
    launcher: null,
    refreshTimer: null
  };

  /* ── 작은 도구 ─────────────────────────────────────────────────────────── */
  function normText(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }
  function trimText(s) { return String(s == null ? '' : s).replace(/^\s+|\s+$/g, ''); }
  function leadingWs(s) { var m = String(s == null ? '' : s).match(/^\s*/); return m ? m[0] : ''; }
  function trailingWs(s) { var m = String(s == null ? '' : s).match(/\s*$/); return m ? m[0] : ''; }

  /* ── 💛 [[ 메모 ]] — 관리자 전용 노란 형광펜 · 독자 화면 0글자 숨김 (2027-01-02 ❤️BOSS) ────────────
     · 교정 창에 `[[ ... ]]` 를 적어 저장하면 Firestore 패치 newText 에 그대로 남는다(원본 보존).
     · 관리자 미리보기(?bp_edit=1 · S.admin)에서는 `[[ ... ]]` 를 <x-cibp-memo class="cibp-memo"> 노란 배지로 감싼다.
       → 글자를 건드리지 않고 '보여 주기'만 하는 장식: 편집을 열 때 undoMemos() 로 원래 글자 노드 하나로 되돌리고,
         편집 창에는 `[[ ... ]]` 가 그대로 들어간다. 저장·취소 뒤 다시 decorateMemos().
       → 장식 조각은 원래 태그(mark·span)가 아닌 사용자 태그 x-cibp-memo 를 써서, 기존 글자의 경로 키
         (tagIndexPath · text node 번호)를 한 칸도 밀지 않는다.
     · 독자 화면(!S.admin)에서는 패치를 적용할 때 newText 를 stripMemos() 로 지워 `0글자` 만 남긴다.
       원문 HTML 에 직접 들어간 `[[ ... ]]` 도 sweepReaderMemos() 로 한 번 더 쓸어 낸다(이중 방어). */
  var MEMO_RE = /\[\[[\s\S]*?\]\]/g;
  var MEMO_TAG = 'x-cibp-memo';
  var MEMO_DECOS = [];   /* [{ node: 원래 글자 노드, segs: [장식 요소...] }] */
  var MEMO_OWNED = [];   /* [{ node: 장식 안 글자 노드, owner: 원래 글자 노드 }] */
  var SWEPT = [];        /* 독자 화면: 원문 HTML 의 메모를 쓸어 낸 기록 [{ node, origRaw, appliedRaw }] */

  /* ── 🛡️ 2027-01-02 ❤️BOSS — 검수 대기(draft) 잠금장치 + 어절 diff 노란 형광펜 ────────────────
     · BOSS(super)가 저장하는 모든 교정은 status:'draft'(검수 대기) → 독자 화면(!S.admin)에서는 무조건 건너뛴다(0글자).
     · 최종 승인(status:'approved' · 기존 status 필드 없음)만 독자 화면에 적용된다(기존 완공본 회귀 0).
     · 관리자 미리보기(S.admin)에서는 draft 패치의 원문(origText)과 달라진 어절을 어절 단위 diff 로 자동 계산해
       x-cibp-diff.cibp-diff 진한 노란 형광펜으로 보여 준다 — 꺾쇠 메모 없이도 고친 부분이 바로 보인다. */
  var DRAFT_MARKS = [];  /* [{ node: 적용된 글자 노드, ranges: [{s,e}] }] — 관리자 미리보기 전용 형광펜 자리 */
  var DIFF_TAG = 'x-cibp-diff';
  /* ══ 편집 깔때기 2.0 (2027-01-02 ❤️BOSS) ══ */
  var VIEW = 'new';      /* 'new' 수정본(기본 — 라이브 + 검수 대기 반영) · 'orig' 원문(패치 적용 전 처음 글) */
  var CH_IDX = -1;       /* [다음 고친 곳 ▸] 커서 — changedSpots() 안의 현재 자리(0부터) */
  function isDraftPatch(p) { return !!(p && p.status === 'draft'); }
  function draftCountOf(patches) { var n = 0, a = patches || []; for (var i = 0; i < a.length; i++) if (isDraftPatch(a[i])) n++; return n; }
  function diffWordSpans(s) { var out = [], re = /\S+/g, m; while ((m = re.exec(s))) out.push({ s: m.index, e: m.index + m[0].length, t: m[0] }); return out; }
  function diffMarkRanges(origText, newText) {
    /* 원문(origText) → 고친 글(newText) 어절 단위 LCS — newText 안에서 새로 생기거나 바뀐 어절의 자리 [{s,e}] */
    newText = String(newText == null ? '' : newText);
    var A = diffWordSpans(normText(origText)), B = diffWordSpans(newText);
    var n = A.length, m = B.length, i, j;
    if (!m) return [];
    if (!n) return [{ s: 0, e: newText.length }];
    if (n * m > 1000000) return [{ s: 0, e: newText.length }];   /* 아주 긴 글은 안전하게 전체 강조 */
    var W = m + 1, dp = new Uint32Array((n + 1) * W);
    for (i = n - 1; i >= 0; i--) for (j = m - 1; j >= 0; j--) dp[i * W + j] = (A[i].t === B[j].t) ? (dp[(i + 1) * W + (j + 1)] + 1) : Math.max(dp[(i + 1) * W + j], dp[i * W + (j + 1)]);
    var out = [], x = 0, y = 0;
    function mark(yy) {
      var s0 = B[yy].s, e0 = B[yy].e, last = out[out.length - 1];
      /* 사이에 빈칸만 있으면 하나로 이어 붙인다 (예: `기계의 원리를`) */
      if (last && newText.slice(last.e, s0).replace(/\s+/g, '') === '') last.e = e0; else out.push({ s: s0, e: e0 });
    }
    while (x < n && y < m) {
      if (A[x].t === B[y].t) { x++; y++; }
      else if (dp[(x + 1) * W + y] >= dp[x * W + (y + 1)]) { x++; }
      else { mark(y); y++; }
    }
    while (y < m) { mark(y); y++; }
    return out;
  }
  function addDraftMark(node, ranges) {
    if (!node || !ranges || !ranges.length) return;
    for (var i = 0; i < DRAFT_MARKS.length; i++) if (DRAFT_MARKS[i].node === node) { DRAFT_MARKS[i].ranges = DRAFT_MARKS[i].ranges.concat(ranges); return; }
    DRAFT_MARKS.push({ node: node, ranges: ranges.slice() });
  }
  function draftRangesOf(node) {
    for (var i = 0; i < DRAFT_MARKS.length; i++) if (DRAFT_MARKS[i].node === node) return DRAFT_MARKS[i].ranges;
    return null;
  }
  function clipDraftRanges(ranges, start, len) {
    var out = [], end = start + len;
    for (var i = 0; i < (ranges || []).length; i++) {
      var a = Math.max(ranges[i].s, start), b = Math.min(ranges[i].e, end);
      if (b > a) out.push({ s: a - start, e: b - start });
    }
    return out;
  }
  function memoAudit(patches) {
    /* 검수 대기 패치 글자에서 `[[ ... ]]` 메모와 짝 없는 꺾쇠([[ · ]])를 찾는다 — 최종 승인 문지기 */
    var memoN = 0, stray = [], list = [], i;
    for (i = 0; i < (patches || []).length; i++) {
      var p = patches[i]; if (!isDraftPatch(p)) continue;
      var s = String(p.newText == null ? '' : p.newText);
      var pairs = 0, rest = s.replace(MEMO_RE, function () { pairs++; return ''; });
      var open = (rest.match(/\[\[/g) || []).length, close = (rest.match(/\]\]/g) || []).length;
      memoN += pairs;
      if (open || close) stray.push({ id: p.id || '', pathKey: p.pathKey || '', open: open, close: close, text: s.slice(0, 120) });
      list.push({ id: p.id || '', pathKey: p.pathKey || '', memo: pairs, stray: (open + close) > 0 });
    }
    return { drafts: list.length, memo: memoN, stray: stray.length, items: list, strayItems: stray };
  }

  function memoCount(s) {
    s = String(s == null ? '' : s);
    if (s.indexOf('[[') < 0) return 0;
    var m = s.match(MEMO_RE);
    return m ? m.length : 0;
  }
  function stripMemos(s) {
    /* `[[ ... ]]` 를 모두 지우고, 메모 자리에 남는 주변 중복 공백을 한 칸으로 정리한다. */
    s = String(s == null ? '' : s);
    if (s.indexOf('[[') < 0) return s;
    var out = s.replace(MEMO_RE, '');
    out = out.replace(/[ \t\u00a0]{2,}/g, ' ');       /* 메모 앞뒤 공백이 겹치면 한 칸만 */
    out = out.replace(/ +([.,!?;:)\]])/g, '$1');      /* 메모를 빼다 생긴 ' .' 같은 틈 정리 */
    out = out.replace(/([(\[]) +/g, '$1');
    out = out.replace(/^[ \t\u00a0]+|[ \t\u00a0]+$/g, '');
    return out;
  }
  function memoPieces(s) {
    /* 글자 → [{text, memo}] 조각들 (원문 그대로 이어 붙이면 s 와 100% 같다) */
    var out = [], last = 0, m, re = /\[\[[\s\S]*?\]\]/g;
    while ((m = re.exec(s))) {
      if (m.index > last) out.push({ text: s.slice(last, m.index), memo: false });
      out.push({ text: m[0], memo: true });
      last = m.index + m[0].length;
    }
    if (last < s.length) out.push({ text: s.slice(last), memo: false });
    return out;
  }
  function memoOwnerOf(node) {
    for (var i = 0; i < MEMO_OWNED.length; i++) if (MEMO_OWNED[i].node === node) return MEMO_OWNED[i].owner;
    return null;
  }
  function undoMemos() {
    /* 장식(노란 배지·조각)을 걷어내고 원래 글자 노드 하나로 되돌린다(편집·저장 전 원상 복구). */
    if (!MEMO_DECOS.length) return;
    for (var i = MEMO_DECOS.length - 1; i >= 0; i--) {
      var d = MEMO_DECOS[i], tn = d.node;
      if (!tn || !tn.parentNode) continue;
      var raw = tn.nodeValue || '';
      for (var j = 0; j < d.segs.length; j++) {
        var s = d.segs[j];
        raw += (s.nodeType === 3) ? (s.nodeValue || '') : (s.textContent || '');
        if (s.parentNode) s.parentNode.removeChild(s);
      }
      tn.nodeValue = raw;
    }
    MEMO_DECOS = []; MEMO_OWNED = [];
  }
  function markKindsOf(tn) {
    /* 글자마다 종류: 0 보통 · 1 검수 대기 형광펜(diff) · 2 `[[ 메모 ]]` 배지 */
    var s = tn.nodeValue || '', n = s.length, kinds = new Uint8Array(n), i, k;
    var rr = draftRangesOf(tn);
    if (rr) { for (i = 0; i < rr.length; i++) { var a = Math.max(0, rr[i].s), b = Math.min(n, rr[i].e); for (k = a; k < b; k++) kinds[k] = 1; } }
    if (s.indexOf('[[') >= 0) { var re = /\[\[[\s\S]*?\]\]/g, m; while ((m = re.exec(s))) { for (k = m.index; k < m.index + m[0].length; k++) kinds[k] = 2; } }
    return kinds;
  }
  function decorateMemos() {
    /* 관리자 미리보기 전용 장식 — ① 검수 대기 패치의 바뀐 어절 → x-cibp-diff 노란 형광펜 · ② `[[ ... ]]` → x-cibp-memo 노란 배지
       (꺾쇠 메모는 안전망 — 꺾쇠 없이 고쳐도 바뀐 부분이 그대로 형광펜으로 보인다) */
    if (!S.admin) return 0;
    if (VIEW === 'orig') return 0;   /* 🆕 원문 보기 중에는 형광펜·메모 배지 0 */
    undoMemos();
    var total = 0, hits = [], w = D.createTreeWalker(D.body, NodeFilter.SHOW_TEXT, null), n;
    while ((n = w.nextNode())) {
      if (!n.nodeValue) continue;
      if (n.nodeValue.indexOf('[[') < 0 && !draftRangesOf(n)) continue;
      if (isExcludedTextNode(n)) continue;
      hits.push(n);
    }
    for (var i = 0; i < hits.length; i++) {
      var tn = hits[i], s = tn.nodeValue, kinds = markKindsOf(tn);
      var hasMark = false; for (var p = 0; p < kinds.length; p++) if (kinds[p]) { hasMark = true; break; }
      if (!hasMark) continue;
      /* 같은 종류가 이어지는 구간(묶음)으로 나눈다 */
      var groups = [], cur = null;
      for (var j = 0; j < s.length; j++) {
        var kd = kinds[j];
        if (!cur || cur.kind !== kd) { cur = { kind: kd, text: '' }; groups.push(cur); }
        cur.text += s.charAt(j);
      }
      var parent = tn.parentNode, ref = tn.nextSibling, segs = [];
      tn.nodeValue = (groups[0].kind === 0) ? groups[0].text : '';
      for (var g = (groups[0].kind === 0 ? 1 : 0); g < groups.length; g++) {
        var gr = groups[g];
        if (!gr.text) continue;
        if (gr.kind === 0) {   /* 장식 뒤에 이어지는 보통 글자 — 그 자리 그대로 글자 노드 */
          var pt = D.createTextNode(gr.text);
          parent.insertBefore(pt, ref);
          segs.push(pt);
          continue;
        }
        var wrap = D.createElement(gr.kind === 2 ? MEMO_TAG : DIFF_TAG);
        wrap.setAttribute(gr.kind === 2 ? 'data-bp-memo-ui' : 'data-bp-mark-ui', '1');
        if (gr.kind === 2) { wrap.className = 'cibp-memo'; wrap.setAttribute('title', '편집 메모 — 독자 화면에는 보이지 않습니다'); total++; }
        else { wrap.className = 'cibp-diff'; wrap.setAttribute('title', '검수 대기 — 아직 독자 화면에 나가지 않은 고친 글자'); }
        var t = D.createTextNode(gr.text);
        wrap.appendChild(t);
        parent.insertBefore(wrap, ref);
        segs.push(wrap);
        MEMO_OWNED.push({ node: t, owner: tn });
      }
      if (segs.length) MEMO_DECOS.push({ node: tn, segs: segs });
    }
    return total;
  }
  function restoreSwept() {
    for (var i = 0; i < SWEPT.length; i++) {
      var s = SWEPT[i];
      try { if (s.node && s.node.nodeValue === s.appliedRaw) s.node.nodeValue = s.origRaw; } catch (e) { }
    }
    SWEPT = [];
  }
  function sweepReaderMemos() {
    /* 독자 화면 이중 방어: 원문 HTML 에 직접 들어간 `[[ ... ]]` 까지 지운다(관리자 화면에서는 안 함). */
    if (S.admin) return 0;
    var n = 0;
    try {
      var list = [], w = D.createTreeWalker(D.body, NodeFilter.SHOW_TEXT, null), t;
      while ((t = w.nextNode())) {
        if (!t.nodeValue || t.nodeValue.indexOf('[[') < 0) continue;
        if (isExcludedTextNode(t)) continue;
        list.push(t);
      }
      for (var i = 0; i < list.length; i++) {
        var tn = list[i], raw = tn.nodeValue;
        var lead = leadingWs(raw), trail = trailingWs(raw);
        var core = raw.slice(lead.length, raw.length - trail.length);
        var clean = stripMemos(core);
        var next = lead + clean + trail;
        if (next === raw) continue;
        tn.nodeValue = next;
        SWEPT.push({ node: tn, origRaw: raw, appliedRaw: next });
        bpSyncEmpty(tn);
        n++;
      }
    } catch (e) { }
    return n;
  }
  function refreshMemoView() {
    /* 관리자: 노란 배지 장식 다시 · 독자: 남은 메모 쓸기 */
    /* 🆕 편집 깔때기 2.0 — 원문 보기(VIEW='orig') 중에는 형광펜·메모 배지를 그리지 않는다 */
    if (S.admin) { if (VIEW === 'new') decorateMemos(); } else sweepReaderMemos();
  }
  function getMemos() {
    /* 지금 기사에 들어 있는 `[[ 메모 ]]` 목록(문서 순서) — 데스크 목록·팝업이 쓴다. */
    undoMemos();
    var out = [], w = D.createTreeWalker(D.body, NodeFilter.SHOW_TEXT, null), tn;
    while ((tn = w.nextNode())) {
      if (!tn.nodeValue || tn.nodeValue.indexOf('[[') < 0) continue;
      if (isExcludedTextNode(tn)) continue;
      var s = tn.nodeValue, re = /\[\[[\s\S]*?\]\]/g, m;
      while ((m = re.exec(s))) {
        out.push({ index: out.length, text: m[0], inner: m[0].slice(2, m[0].length - 2).replace(/^\s+|\s+$/g, ''), pathKey: pathKeyOf(tn), label: describePlace(tn, null) });
      }
    }
    refreshMemoView();
    return out;
  }
  function scrollToMemo(idx) {
    /* 데스크 `메모 N건` 배지 → 그 메모 배지 자리로 스크롤 + 반짝 강조 */
    if (!S.admin) return false;
    if (!MEMO_DECOS.length) decorateMemos();
    var els = D.querySelectorAll(MEMO_TAG + '.cibp-memo');
    if (!els.length) return false;
    var i = Number(idx); if (!(i >= 0) || i >= els.length) i = 0;
    var el = els[i];
    try { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) { try { el.scrollIntoView(); } catch (e2) { } }
    try {
      el.classList.remove('cibp-memo-flash'); void el.offsetWidth; el.classList.add('cibp-memo-flash');
      setTimeout(function () { try { el.classList.remove('cibp-memo-flash'); } catch (e) { } }, 2600);
      /* 이미지·글꼴이 늦게 자리 잡아 화면이 밀리면(아직 반짝 중일 때만) 한 번 더 가운데로 맞춘다 */
      setTimeout(function () {
        try {
          if (!el.classList.contains('cibp-memo-flash')) return;
          var b = el.getBoundingClientRect(), vh = W.innerHeight || 0;
          if (b.top < 0 || b.bottom > vh) el.scrollIntoView({ block: 'center' });
        } catch (e) { }
      }, 650);
    } catch (e) { }
    return true;
  }

  /* ══════════════════════════════════════════════════════════════════════════
     🆕 편집 깔때기 2.0 (2027-01-02 ❤️BOSS) — 데스크가 iframe 너머로 부르는 두 가지
      ① setView('new'|'orig')   [원문 ↔ 수정본] 바로 비교 스위치
         · 수정본(new, 기본) = 라이브 승인분 + 검수 대기(draft) 반영 + 노란 형광펜·메모 배지
         · 원문(orig)        = Firestore 패치를 하나도 얹지 않은 처음 글(패치 전 origRaw 로 되돌림) · 형광펜 0 · 편집 잠금
      ② changedSpots() · jumpNextChanged(dir)   [다음 고친 곳 ▸] 점프
         · 노란 형광펜(x-cibp-diff) · [[ 메모 ]] 배지(x-cibp-memo) · 형광펜이 없는 검수 대기 문단을
           기사 위에서 아래 순서로 세어, 누를 때마다 다음 자리로 스크롤 + 반짝 강조.
     ══════════════════════════════════════════════════════════════════════════ */
  function setView(v) {
    if (!S.admin) return VIEW;
    v = (v === 'orig') ? 'orig' : 'new';
    if (v === VIEW) return VIEW;
    if (S.editing) closeEditor();
    VIEW = v;
    CH_IDX = -1;
    if (v === 'orig') {
      /* 원문: 얹었던 패치를 모두 걷어내고 처음 글(origRaw)로 되돌린다 — 형광펜·메모 배지도 0 */
      resetApplied();
      try { D.documentElement.classList.add('cibp-view-orig'); } catch (e) { }
    } else {
      try { D.documentElement.classList.remove('cibp-view-orig'); } catch (e) { }
      /* 수정본: 서버 패치(라이브 + 검수 대기)를 다시 얹고, 아직 저장 안 된 대기 편집이 있으면 그대로 되살린다 */
      applyPatchSet(serverPatches());
      var pks = pendingKeys();
      for (var i = 0; i < pks.length; i++) {
        try { var pd0 = S.pending[pks[i]]; if (pd0) setPendingText(pks[i], pd0.newText); } catch (e) { }
      }
    }
    paintBar(); emit();
    toast(v === 'orig' ? '원문을 보고 있습니다 — 패치 전 처음 글' : '수정본을 보고 있습니다 — 고친 글이 그대로 보입니다', 2200);
    return VIEW;
  }
  function changedSpots() {
    /* 지금 화면에서 '고친 곳' 목록 — 문서 순서. 원문 보기 중이면 0 */
    if (!S.admin || VIEW === 'orig') return [];
    var out = [], i;
    var els = D.querySelectorAll(DIFF_TAG + '.cibp-diff,' + MEMO_TAG + '.cibp-memo');
    for (i = 0; i < els.length; i++) out.push(els[i]);
    /* 형광펜·메모 배지가 하나도 없는 검수 대기 문단(예: 문단 전체가 새 글로 바뀐 경우)도 한 자리로 센다 */
    var ps = serverPatches();
    for (i = 0; i < ps.length; i++) {
      var p = ps[i]; if (!isDraftPatch(p)) continue;
      var el = null;
      if (p.scope === 'block' && p.blockKey) { try { el = resolvePath(p.blockKey); } catch (e) { el = null; } }
      if ((!el || el.nodeType !== 1) && p.pathKey) { try { var tn = nodeFromPathKey(p.pathKey); if (tn) el = bpBlockOf(tn) || tn.parentElement; } catch (e) { el = null; } }
      if (!el || el.nodeType !== 1) continue;
      if (el.querySelector && el.querySelector(DIFF_TAG + ',' + MEMO_TAG)) continue;
      if (out.indexOf(el) < 0) out.push(el);
    }
    try {
      out.sort(function (a, b) {
        if (a === b) return 0;
        var r = a.compareDocumentPosition(b);
        if (r & 4) return -1;      /* b 가 a 뒤 → a 먼저 */
        if (r & 2) return 1;
        return 0;
      });
    } catch (e) { }
    return out;
  }
  function changedCount() { return changedSpots().length; }
  function jumpNextChanged(dir) {
    if (!S.admin || VIEW === 'orig') return { index: 0, total: 0, kind: '', text: '' };
    if (!MEMO_DECOS.length) { try { decorateMemos(); } catch (e) { } }
    var list = changedSpots();
    if (!list.length) { CH_IDX = -1; return { index: 0, total: 0, kind: '', text: '' }; }
    dir = (dir < 0) ? -1 : 1;
    if (CH_IDX < 0 || CH_IDX >= list.length) CH_IDX = (dir > 0) ? 0 : list.length - 1;
    else CH_IDX = (CH_IDX + dir + list.length) % list.length;
    var el = list[CH_IDX];
    try { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) { try { el.scrollIntoView(); } catch (e2) { } }
    try {
      el.classList.remove('cibp-spot-flash'); void el.offsetWidth; el.classList.add('cibp-spot-flash');
      setTimeout(function () { try { el.classList.remove('cibp-spot-flash'); } catch (e) { } }, 2400);
    } catch (e) { }
    var tag = String(el.tagName || '').toLowerCase();
    var kind = (tag === DIFF_TAG) ? 'diff' : ((tag === MEMO_TAG) ? 'memo' : 'draft');
    var txt = String(el.textContent || '').replace(/\s+/g, ' ').trim();
    return { index: CH_IDX + 1, total: list.length, kind: kind, text: txt.slice(0, 60) };
  }
  function newId() { return 'p-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8); }
  function kst(iso) {
    try {
      var d = (iso instanceof Date) ? iso : new Date(iso);
      if (isNaN(d.getTime())) return String(iso || '');
      return new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).format(d);
    } catch (e) { return String(iso || ''); }
  }
  function roleLabel(r) { return r === 'super' ? '❤️BOSS · 대표' : (r === 'editor' ? '편집국장' : '관리자'); }

  /* ── Firestore REST 값 인코딩/디코딩 (hq-core 와 같은 규칙) ─────────────── */
  function decVal(v) {
    if (!v) return null;
    if ('stringValue' in v) return v.stringValue;
    if ('booleanValue' in v) return v.booleanValue;
    if ('integerValue' in v) return Number(v.integerValue);
    if ('doubleValue' in v) return v.doubleValue;
    if ('timestampValue' in v) return v.timestampValue;
    if ('nullValue' in v) return null;
    if ('mapValue' in v) return decFields(v.mapValue.fields || {});
    if ('arrayValue' in v) return (v.arrayValue.values || []).map(decVal);
    return null;
  }
  function decFields(f) { var o = {}; for (var k in (f || {})) o[k] = decVal(f[k]); return o; }
  function enc(v) {
    if (v === null || v === undefined) return { nullValue: null };
    if (v instanceof Date) return { timestampValue: v.toISOString() };
    if (typeof v === 'boolean') return { booleanValue: v };
    if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
    if (typeof v === 'string') return { stringValue: v };
    if (Array.isArray(v)) return v.length ? { arrayValue: { values: v.map(enc) } } : { arrayValue: {} };
    if (typeof v === 'object') { var f = {}; for (var k in v) if (Object.prototype.hasOwnProperty.call(v, k)) f[k] = enc(v[k]); return { mapValue: { fields: f } }; }
    return { stringValue: String(v) };
  }
  function encFields(o) { var f = {}; for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) f[k] = enc(o[k]); return f; }

  /* ── 주소 → 문서 이름(slug) ─────────────────────────────────────────────── */
  function slugOfPath(pathname) {
    var p = String(pathname || '');
    var m = p.match(/^\/v3-vault-[a-z0-9]+\/(.+)$/);
    if (m) p = '/' + m[1];
    if (/^\/en(\/|$)/.test(p)) {
      var es = p.split('/')[2] || '';
      return es ? ('en-' + es) : '';
    }
    return p.split('/')[1] || '';
  }
  function slugFromUrl(u) {
    var s = String(u || '');
    var m = s.match(/\/en\/([a-z0-9-]{1,60})(?:\/|$|\?|#)/);
    if (m) return 'en-' + m[1];
    m = s.match(/\/(?:v3-vault-[a-z0-9]+|)([a-z0-9-]{1,60})\/?(?:\?|#|$)/);
    if (m && m[1] && !/^v3-vault/.test(m[1]) && m[1] !== 'en') return m[1];
    return '';
  }
  function isEditRequested() {
    try { return new RegExp('[?&]' + EDIT_QUERY + '=1(?:&|$)').test(W.location.search || ''); } catch (e) { return false; }
  }
  function isHomePath() {
    var p = String(W.location.pathname || '/');
    return p === '/' || p === '/index.html' || p === '/en/' || p === '/en/index.html';
  }
  function isHqOrigin() { var h = String(W.location.hostname || ''); return String(W.location.origin || '') === HQ_ORIGIN || h === '127.0.0.1' || h === 'localhost'; }
  function emit() { for (var i = 0; i < S.listeners.length; i++) { try { S.listeners[i](); } catch (e) { } } }

  /* ── DOM 경로 키: body[1]>main[1]>section[3]>...#tn0 ────────────────────── */
  function tagIndexPath(el) {
    var parts = [], n = el, guard = 0;
    while (n && n.nodeType === 1 && n !== D.documentElement && guard++ < 60) {
      var tag = n.tagName.toLowerCase();
      var i = 1, s = n;
      while ((s = s.previousElementSibling)) { if (s.tagName === n.tagName) i++; }
      parts.unshift(tag + '[' + i + ']');
      n = n.parentElement;
    }
    return parts.join('>');
  }
  function resolvePath(path) {
    var parts = String(path || '').split('>');
    if (!parts.length || !parts[0]) return null;
    var cur = D.documentElement;
    for (var i = 0; i < parts.length; i++) {
      var m = /^([a-z0-9]+)\[(\d+)\]$/.exec(parts[i]);
      if (!m) return null;
      var tag = m[1].toUpperCase(), idx = parseInt(m[2], 10);
      var count = 0, found = null, ch = cur.firstElementChild;
      while (ch) { if (ch.tagName === tag) { count++; if (count === idx) { found = ch; break; } } ch = ch.nextElementSibling; }
      if (!found) return null;
      cur = found;
    }
    return cur;
  }
  function tnIndexIn(el, tn) {
    var k = 0, c = el.firstChild;
    while (c) { if (c.nodeType === 3) { if (c === tn) return k; k++; } c = c.nextSibling; }
    return -1;
  }
  function pathKeyOf(tn) {
    var el = tn && tn.parentElement; if (!el) return '';
    var k = tnIndexIn(el, tn); if (k < 0) return '';
    return tagIndexPath(el) + '#tn' + k;
  }
  function nodeFromPathKey(pk) {
    var s = String(pk || ''), i = s.lastIndexOf('#tn');
    if (i < 0) return null;
    var el = resolvePath(s.slice(0, i)); if (!el) return null;
    var k = parseInt(s.slice(i + 3), 10); if (!(k >= 0)) return null;
    var c = 0, ch = el.firstChild;
    while (ch) { if (ch.nodeType === 3) { if (c === k) return ch; c++; } ch = ch.nextSibling; }
    return null;
  }
  function selectorOf(el) {
    try {
      var parts = [], n = el, guard = 0;
      while (n && n.nodeType === 1 && n !== D.body && guard++ < 5) {
        var s = n.tagName.toLowerCase();
        if (n.id) { s += '#' + n.id; parts.unshift(s); break; }
        var cl = String(n.className || '').trim().split(/\s+/).filter(Boolean).slice(0, 2);
        if (cl.length) s += '.' + cl.join('.');
        var i = 1, p = n;
        while ((p = p.previousElementSibling)) { if (p.tagName === n.tagName) i++; }
        if (i > 1) s += ':nth-of-type(' + i + ')';
        parts.unshift(s);
        n = n.parentElement;
      }
      return parts.join(' > ');
    } catch (e) { return ''; }
  }

  /* .ci-cite = 출처 번호 뱃지([09] 등) — 문장이 아니므로 수정 대상에서 뺀다(2027-01-02 ❤️BOSS) */
  var EXCLUDE_SEL = 'script,style,noscript,svg,canvas,video,audio,iframe,object,embed,textarea,input,select,option,template,[data-bp-edit-ui],.rbp-panel,.rbp-credit,.rbp-pen,#rbpNib,.rbp-toast,.bp-end-scrim,[data-bp-open],.ci-cite';
  function isExcludedTextNode(tn) {
    if (!tn || tn.nodeType !== 3) return true;
    var el = tn.parentElement; if (!el) return true;
    if (el.closest && el.closest(EXCLUDE_SEL)) return true;
    if (el.closest && el.closest('[data-bp-typed]')) return true;
    if (!normText(tn.nodeValue)) return true;
    return false;
  }

  /* ── Firestore 읽기(공개) · 쓰기(인증) ─────────────────────────────────── */
  function decodePatchDoc(j) { return j ? decFields(j.fields || {}) : null; }

  function fetchPublic(slug) {
    /* documents:batchGet — 문서가 아직 없어도 200(missing) 이라 독자 콘솔에 404 오류를 남기지 않는다 */
    var name = 'projects/' + PROJ + '/databases/(default)/documents/' + COL_PUB + '/' + slug;
    return fetch(FS + ':batchGet?key=' + API_KEY, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, cache: 'no-store',
      body: JSON.stringify({ documents: [name] })
    }).then(function (r) { if (!r.ok) return null; return r.json(); })
      .then(function (arr) {
        if (!Array.isArray(arr) || !arr.length) return null;
        for (var i = 0; i < arr.length; i++) {
          var e = arr[i];
          if (e && e.found && String(e.found.name || '').slice(-(COL_PUB.length + slug.length + 1)) === (COL_PUB + '/' + slug)) return decodePatchDoc(e.found);
        }
        return null;
      })
      .catch(function () { return null; });
  }

  function refreshToken() {
    if (!S.admin || !S.admin.refreshToken) return Promise.resolve(false);
    return fetch(TOKEN_URL, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ grant_type: 'refresh_token', refresh_token: S.admin.refreshToken })
    }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      if (!j || !j.id_token) return false;
      S.admin.idToken = j.id_token;
      if (j.refresh_token) S.admin.refreshToken = j.refresh_token;
      return true;
    }).catch(function () { return false; });
  }

  function authedFetch(url, opt, retry) {
    opt = opt || {};
    opt.headers = Object.assign({ 'Content-Type': 'application/json', Authorization: 'Bearer ' + S.admin.idToken }, opt.headers || {});
    return fetch(url, opt).then(function (r) {
      if (r.status === 401 && !retry) {
        return refreshToken().then(function (ok) { if (!ok) throw new Error('세션 갱신 실패'); return authedFetch(url, opt, true); });
      }
      return r;
    });
  }

  function fsGetAuth(col, id) {
    return authedFetch(FS + '/' + col + '/' + encodeURIComponent(id) + '?key=' + API_KEY, { cache: 'no-store' })
      .then(function (r) { if (!r.ok) return null; return r.json(); })
      .then(function (j) { return decodePatchDoc(j); });
  }
  function fsWriteAuth(col, id, fields) {
    var keys = Object.keys(fields);
    var q = '?key=' + API_KEY + '&' + keys.map(function (k) { return 'updateMask.fieldPaths=' + encodeURIComponent(k); }).join('&');
    return authedFetch(FS + '/' + col + '/' + encodeURIComponent(id) + q, { method: 'PATCH', body: JSON.stringify({ fields: encFields(fields) }) })
      .then(function (r) {
        if (r.ok) return r.json();
        if (r.status === 404) {
          return authedFetch(FS + '/' + col + '?documentId=' + encodeURIComponent(id) + '&key=' + API_KEY, { method: 'POST', body: JSON.stringify({ fields: encFields(fields) }) })
            .then(function (r2) { if (!r2.ok) return r2.text().then(function (t) { throw httpErr(r2.status, t); }); return r2.json(); });
        }
        return r.text().then(function (t) { throw httpErr(r.status, t); });
      });
  }
  function httpErr(status, txt) { var e = new Error('HTTP ' + status); e.status = status; e.body = String(txt || '').slice(0, 300); return e; }

  /* ── 패치 적용 (독자 모드 · 관리자 모드 공용) ──────────────────────────── */
  function patchTextEquals(tn, p) {
    var t = normText(tn.nodeValue);
    if (t === normText(p.origText) || t === normText(p.newText)) return true;
    /* 독자 화면에서는 `[[ 메모 ]]` 를 지운 글자가 보이므로 그 모양도 같은 글로 인정한다 */
    return t === normText(stripMemos(p.newText)) || t === normText(stripMemos(p.origText));
  }
  function collectTextNodes() {
    var out = [], w = D.createTreeWalker(D.body, NodeFilter.SHOW_TEXT, null);
    var n; while ((n = w.nextNode())) { if (!isExcludedTextNode(n)) out.push(n); }
    return out;
  }
  function fallbackFind(p, used) {
    var want = normText(p.origText); if (want.length < 2) return null;
    var nodes = collectTextNodes(), hits = [];
    for (var i = 0; i < nodes.length; i++) {
      if (used.indexOf(nodes[i]) >= 0) continue;
      if (normText(nodes[i].nodeValue) === want) hits.push(nodes[i]);
      if (hits.length > 1) return null;   /* 같은 문장이 여러 곳 → 잘못 바꾸지 않는다 */
    }
    return hits.length === 1 ? hits[0] : null;
  }
  /* ── 빈 문단 자동 숨김 (2027-01-02 ❤️BOSS) ─────────────────────────────
     교정으로 한 블록의 글자가 통째로 비면("" 또는 공백만) 그 블록을 숨긴다(data-bp-empty="1" → display:none).
     빈 <p>의 여백·유령 점이 독자 화면에 남지 않고 아래 문단이 매끈하게 붙는다.
     되돌리기·다시 편집으로 글자가 생기면 즉시 해제 → 원래 문단이 그대로 돌아온다. */
  var BP_EMPTY_CSS = '[data-bp-empty="1"]{display:none !important}';
  function bpEnsureCss() {
    try {
      if (D.getElementById('cibp-empty-css')) return;
      var st = D.createElement('style'); st.id = 'cibp-empty-css'; st.textContent = BP_EMPTY_CSS;
      (D.head || D.documentElement).appendChild(st);
    } catch (e) { }
  }
  function bpBlockOf(tn) {
    var el = tn && (tn.nodeType === 1 ? tn : tn.parentElement); if (!el) return null;
    var guard = 0;
    while (el && el !== D.body && el !== D.documentElement && guard++ < 14) {
      var tag = (el.tagName || '').toLowerCase(), disp = '';
      try { disp = W.getComputedStyle(el).display || ''; } catch (e) { }
      var inline = disp === 'inline' || /^(span|em|strong|b|i|u|s|small|mark|sup|sub|a|abbr|code|label|time|bdi|wbr)$/.test(tag);
      if (!inline) break;
      el = el.parentElement;
    }
    if (!el || el === D.body || el === D.documentElement) return null;
    return el;
  }

  /* ── 문단 전체 수정 (2027-01-02 ❤️BOSS) ──────────────────────────────────
     기사 문단(<p>)은 출처 번호 뱃지(a.ci-cite · [09] …)가 문장 사이에 끼어 있어서
     글자 노드(텍스트 노드)가 여러 조각으로 나뉜다. 예전에는 누른 조각만 수정 창에 떠서
     “앞 77자만 잡히는” 일이 생겼다. 이제 <p> 문단은 조각을 모두 이어 붙여 문단 전체를 보여 주고,
     저장할 때는 문단 하나짜리 패치(scope:'block' · blockKey)로 기록한다.
     · 예전 조각 패치(pathKey 하나)는 그대로 읽히고 적용된다(호환 100%).
     · 같은 문단에 예전 조각 패치가 남아 있으면 문단 패치 하나로 흡수한다. */
  function proseTextNodes(block) {
    var out = [];
    if (!block || block.nodeType !== 1) return out;
    var w = D.createTreeWalker(block, NodeFilter.SHOW_TEXT, null), n;
    while ((n = w.nextNode())) { if (!isExcludedTextNode(n)) out.push(n); }
    return out;
  }
  function isPenNode(tn) {
    var el = tn && tn.parentElement;
    return !!(el && el.closest && el.closest('.ci-pen'));
  }
  function blockClass(el) {
    var cl = String((el && el.className) || '').split(/\s+/).filter(function (c) { return c && c !== 'rbp-haspen'; });
    return cl[0] || '';
  }
  function nodesText(nodes) {
    var s = '';
    for (var i = 0; i < nodes.length; i++) s += (nodes[i] && nodes[i].nodeValue) || '';
    return s;
  }
  function isMemoNode(tn) {
    var el = tn && tn.parentElement;
    return !!(el && el.closest && el.closest('x-cibp-memo.cibp-memo'));
  }
  function pickHostNode(nodes) {
    /* 문단 글자 전체를 받을 대표 노드 — 밑줄 장식(.ci-pen)·메모 배지 안의 글자보다 본문 노드를 먼저 고른다 */
    var h = 0, hl = -1;
    for (var i = 0; i < nodes.length; i++) {
      var L = normText(nodes[i].nodeValue).length - (isPenNode(nodes[i]) ? 1000000 : 0) - (isMemoNode(nodes[i]) ? 100000 : 0);
      if (L > hl) { hl = L; h = i; }
    }
    return nodes[h];
  }
  function planBlockWrite(nodes, newText) {
    /* 문단 전체 글자 → 조각별로 나눠 담기. 첫 조각이 밑줄 장식(.ci-pen)이면 첫 문장을 그곳에 남긴다. */
    var out = [], i, txt = String(newText == null ? '' : newText);
    for (i = 0; i < nodes.length; i++) out.push('');
    if (!nodes.length) return out;
    if (nodes.length === 1) { out[0] = txt; return out; }
    if (isPenNode(nodes[0]) && !isPenNode(nodes[1])) {
      var m = txt.match(/^([\s\S]*?[.!?。？！…](?:["'”’»)\]]*))(\s+)([\s\S]+)$/);
      /* 첫 문장은 밑줄 장식 안에 두고, 사이의 빈칸을 그대로 살려 다음 노드에 나머지를 넣는다 */
      if (m) { out[0] = m[1]; out[1] = m[2] + m[3]; return out; }
      out[1] = txt; return out;
    }
    var host = pickHostNode(nodes);
    for (i = 0; i < nodes.length; i++) if (nodes[i] === host) { out[i] = txt; break; }
    return out;
  }
  function blockSourceText(nodes) {
    /* 패치가 하나도 없을 때의 원문 = 조각별 원래 글자(패치 전)를 이어 붙인 것 */
    var s = '';
    for (var i = 0; i < nodes.length; i++) {
      var a = appliedForNode(nodes[i]);
      s += a ? a.origRaw : nodes[i].nodeValue;
    }
    return normText(s);
  }
  /* 글자 노드 → 문단 전체 수정 대상 (여러 조각으로 나뉜 <p> 문단일 때만) */
  function blockTargetForNode(tn) {
    if (!tn || tn.nodeType !== 3) return null;
    var block = bpBlockOf(tn);
    if (!block || (block.tagName || '').toLowerCase() !== 'p') return null;
    if (block.closest && block.closest('[data-bp-edit-ui]')) return null;
    var nodes = proseTextNodes(block);
    if (nodes.length < 2) return null;
    var host = pickHostNode(nodes);
    return { block: block, blockKey: tagIndexPath(block), nodes: nodes, host: host, pathKey: pathKeyOf(host) };
  }
  function describePlace(host, block) {
    /* 수정 창 머리말에 보여 줄 쉬운 말 — 개발자 태그(<p.rbp-haspen>) 대신 (2027-01-02 ❤️BOSS) */
    var el = block || bpBlockOf(host) || (host && host.parentElement);
    if (!el) return '글자';
    var tag = (el.tagName || '').toLowerCase();
    var cls = ' ' + String(el.className || '') + ' ';
    if (tag === 'h1') return '큰 제목';
    if (tag === 'h2') return '장 제목';
    if (tag === 'h3' || tag === 'h4' || tag === 'h5' || tag === 'h6') return '소제목';
    if (tag === 'figcaption' || (el.closest && el.closest('figcaption,.plate-cap'))) return '사진 설명';
    if (tag === 'blockquote') return '인용 문장';
    if (tag === 'li') return '목록 항목';
    if (tag === 'td' || tag === 'th') return '표 칸';
    if (tag === 'p') {
      if (el.closest && el.closest('.narr')) return '본문 문단';
      if (/ cover-lead /.test(cls)) return '도입 문단';
      if (/ cover-sub /.test(cls)) return '표제';
      if (el.closest && el.closest('.ch-head')) return '부제';
      if (/ (ch-dek|dek) /.test(cls)) return '부제';
      return '문단';
    }
    if (tag === 'a' || tag === 'button') return '단추 글자';
    if (el.closest && el.closest('.ch-head')) return '부제';
    if (/ (ch-dek|dek) /.test(cls)) return '부제';
    if (el.closest && el.closest('h1,.cover')) return '표제';
    return '글자';
  }
  function bpSyncEmpty(tn) {
    try {
      bpEnsureCss();
      var block = bpBlockOf(tn); if (!block) return;
      var hasOther = !!block.querySelector('img,video,iframe,canvas,audio,table,hr,input,textarea,select,picture,object,embed');
      /* ⚠️ 문단 안에 자동으로 붙는 독자 UI(예: reader-blackpen 의 <button class="rbp-pen"> ● 펜 점)는 글자가 아니므로 빈 문단 판정에서 무시한다 */
      var blank = normText(block.textContent) === '' && !hasOther;
      if (blank) block.setAttribute('data-bp-empty', '1');
      else if (block.getAttribute('data-bp-empty') === '1') block.removeAttribute('data-bp-empty');
    } catch (e) { }
  }

  function resetApplied() {
    undoMemos();   /* 💛 메모 배지·형광펜 장식을 걷어내고 원래 글자로 되돌린 뒤 복원 */
    DRAFT_MARKS = [];   /* 🛡️ 검수 대기 형광펜 자리도 비운다 */
    for (var i = 0; i < S.applied.length; i++) {
      var a = S.applied[i];
      try { if (a.node && a.node.nodeValue === a.appliedRaw) a.node.nodeValue = a.origRaw; } catch (e) { }
      try { bpSyncEmpty(a.node); } catch (e) { }
    }
    S.applied = [];
  }
  function applyPatchSet(patches) {
    resetApplied();
    restoreSwept();   /* 독자 화면: 원문 메모 쓸기 기록도 원상 복구 */
    /* 🆕 편집 깔때기 2.0 — 원문 보기(VIEW='orig') 중에는 서버 패치를 다시 얹지 않는다(늦게 도착한 재적용에도 원문 유지) */
    if (S.admin && VIEW === 'orig') { refreshMemoView(); return 0; }
    if (!Array.isArray(patches) || !patches.length) { refreshMemoView(); return 0; }
    var used = [], n = 0;
    for (var i = 0; i < patches.length; i++) {
      var p = patches[i];
      if (!p || (p.kind && p.kind !== 'text')) continue;
      if (typeof p.newText !== 'string' || typeof p.origText !== 'string') continue;
      /* 🛡️ 2027-01-02 ❤️BOSS — 검수 대기(draft) 패치는 독자 화면(!S.admin)에서 무조건 건너뛴다(한 글자도 적용 0) */
      if (!S.admin && isDraftPatch(p)) continue;
      if (p.scope === 'block' && p.blockKey) { if (applyBlockPatch(p, used, S.admin && isDraftPatch(p))) { n++; continue; } }
      var tn = null, pk = String(p.pathKey || '');
      if (pk) { tn = nodeFromPathKey(pk); if (tn && (used.indexOf(tn) >= 0 || !patchTextEquals(tn, p))) tn = null; }
      if (!tn) tn = fallbackFind(p, used);
      if (!tn) continue;
      var raw = tn.nodeValue;
      var lead = leadingWs(raw), trail = trailingWs(raw);
      /* 💛 독자 화면(!S.admin)은 `[[ 메모 ]]` 와 주변 중복 공백을 완전히 지워 0글자만 보인다. 관리자 화면은 원본 그대로 + 노란 배지 */
      var next = lead + (S.admin ? p.newText : stripMemos(p.newText)) + trail;
      var origRaw = raw;
      var appliedRaw = next;
      if (raw !== next) tn.nodeValue = next;
      used.push(tn);
      S.applied.push({ node: tn, origRaw: origRaw, appliedRaw: appliedRaw, patchId: p.id || '', pathKey: pk || pathKeyOf(tn) });
      /* 🛡️ 관리자 미리보기 + 검수 대기 패치 — 원문과 달라진 어절을 노란 형광펜 자리로 기록 */
      if (S.admin && isDraftPatch(p)) addDraftMark(tn, clipDraftRanges(diffMarkRanges(p.origText, p.newText), lead.length, String(p.newText).length));
      bpSyncEmpty(tn);   /* 새 글자가 비면 그 블록을 숨긴다(빈 문단 여백 0) */
      n++;
    }
    refreshMemoView();   /* 관리자 → 노란 배지 장식 · 독자 → 남은 메모 쓸기 */
    return n;
  }
  /* 문단 패치(scope:'block') — 문단 안의 조각 글자 노드를 통째로 다시 쓴다 */
  function resolvePatchBlock(p) {
    var block = p.blockKey ? resolvePath(p.blockKey) : null;
    if (block && block.nodeType !== 1) block = null;
    if (!block && p.pathKey) { var hn = nodeFromPathKey(p.pathKey); if (hn) block = bpBlockOf(hn); }
    if (!block) return null;
    var nodes = proseTextNodes(block);
    if (!nodes.length) return null;
    var cur = normText(nodesText(nodes));
    if (cur === normText(p.origText) || cur === normText(p.newText) || cur === normText(stripMemos(p.newText))) return block;
    return null;
  }
  function applyBlockPatch(p, used, markDraft) {
    var block = resolvePatchBlock(p); if (!block) return false;
    var nodes = proseTextNodes(block);
    if (!nodes.length) return false;
    for (var u = 0; u < nodes.length; u++) if (used.indexOf(nodes[u]) >= 0) return false;
    var txt = String(p.newText);
    var plan = planBlockWrite(nodes, txt);
    var host = pickHostNode(nodes), hostPk = String(p.pathKey || '');
    for (var i = 0; i < nodes.length; i++) {
      var tn = nodes[i], raw = tn.nodeValue, next = (plan[i] == null ? '' : plan[i]);
      if (raw !== next) tn.nodeValue = next;
      used.push(tn);
      S.applied.push({ node: tn, origRaw: raw, appliedRaw: tn.nodeValue, patchId: p.id || '', pathKey: (tn === host && hostPk) ? hostPk : pathKeyOf(tn), blockKey: p.blockKey || '' });
      bpSyncEmpty(tn);
    }
    /* 🛡️ 관리자 미리보기 + 검수 대기 패치 — 문단 원문과 달라진 어절을 조각별 노란 형광펜 자리로 기록 */
    if (markDraft) {
      var rr = diffMarkRanges(p.origText, txt);
      if (rr.length) {
        var off = 0;
        for (var q = 0; q < nodes.length; q++) {
          var len = String(plan[q] == null ? '' : plan[q]).length;
          var cr = clipDraftRanges(rr, off, len);
          if (cr.length) addDraftMark(nodes[q], cr);
          off += len;
        }
      }
    }
    return true;
  }
  function appliedForNode(node) {
    for (var i = 0; i < S.applied.length; i++) if (S.applied[i].node === node) return S.applied[i];
    return null;
  }

  /* ── 독자 모드 ─────────────────────────────────────────────────────────── */
  function loadAndApply() {
    return fetchPublic(S.slug).then(function (doc) {
      S.server = doc || null;
      if (doc && Array.isArray(doc.patches)) applyPatchSet(doc.patches);
      paintBar(); emit();   /* 관리자 모드면 막대의 `라이브 적용 N건`을 바로 맞춘다 */
      return doc;
    });
  }
  function armReaderRefresh() {
    var hiddenAt = 0;
    D.addEventListener('visibilitychange', function () {
      if (D.visibilityState === 'hidden') { hiddenAt = Date.now(); return; }
      if (!hiddenAt) return;
      var away = Date.now() - hiddenAt; hiddenAt = 0;
      if (away < 20000) return;
      if (S.admin) return;   /* 관리자 편집 중에는 자동 새로고침 안 함 */
      if (S.pending && Object.keys(S.pending).length) return;
      var oldRev = S.server ? S.server.rev : 0;
      fetchPublic(S.slug).then(function (doc) {
        var nr = doc ? doc.rev : 0;
        if (nr === oldRev) return;
        S.server = doc || null;
        if (doc && Array.isArray(doc.patches)) applyPatchSet(doc.patches); else resetApplied();
      });
    });
    W.addEventListener('pageshow', function (ev) { if (ev.persisted && !S.admin) loadAndApply(); });
  }

  /* ── 관리자 인증 (CBC HQ 로그인 세션 확인) ─────────────────────────────── */
  function readSession() {
    try {
      var g = JSON.parse(W.sessionStorage.getItem('cbchq_guest_session_v1') || 'null');
      if (g && g.role === 'guest') return null;   /* guest 는 언제나 0 */
    } catch (e) { }
    try {
      var su = JSON.parse(W.localStorage.getItem('cbchq_super_session_v1') || 'null');
      if (su && su.refreshToken && su.role === 'super') {
        var t = Number(su.lastActiveAt || su.at || 0);
        if (!t || (Date.now() - t) >= IDLE_MS) return null;   /* HQ 와 같은 30분 유휴 잠금 */
        return su;
      }
    } catch (e) { }
    try {
      var s = JSON.parse(W.localStorage.getItem('cbchq_session_v1') || 'null');
      if (s && s.refreshToken && (s.role === 'editor' || s.role === 'super')) return s;
    } catch (e) { }
    return null;
  }
  function adminAuth() {
    var sess = readSession();
    if (!sess || !sess.refreshToken) return Promise.resolve(null);
    return fetch(TOKEN_URL, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ grant_type: 'refresh_token', refresh_token: sess.refreshToken })
    }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      if (!j || !j.id_token) return null;
      var uid = j.user_id || sess.uid || '';
      if (!uid) return null;
      return fetch(FS + '/hq_roles/' + encodeURIComponent(uid) + '?key=' + API_KEY, { headers: { Authorization: 'Bearer ' + j.id_token }, cache: 'no-store' })
        .then(function (r) { return r.ok ? r.json() : null; }).then(function (doc) {
          var d = doc ? decFields(doc.fields || {}) : null;
          if (!d || (d.role !== 'editor' && d.role !== 'super')) return null;
          return { idToken: j.id_token, uid: uid, role: d.role, refreshToken: j.refresh_token || sess.refreshToken };
        });
    }).catch(function () { return null; });
  }

  /* ══════════════════════════════════════════════════════════════════════
     관리자 UI — 여기부터는 인증(editor·super)이 확인된 뒤에만 만들어진다
     ══════════════════════════════════════════════════════════════════════ */
  var UI = { root: null, bar: null, state: null, save: null, pending: null, undo: null, hint: null, ed: null, ta: null, edK: null, edWhere: null, edMeta: null, modal: null, toastEl: null, hl: null };
  var toastTimer = null;

  function el(tag, cls, txt) {
    var n = D.createElement(tag);
    if (cls) n.className = cls;
    if (txt != null) n.textContent = txt;
    return n;
  }
  function buildUI() {
    if (UI.root) return;
    var root = el('div', 'cibp-root'); root.id = 'ciBpEdRoot'; root.setAttribute('data-bp-edit-ui', '1');
    root.innerHTML =
      '<div class="cibp-hl" aria-hidden="true"></div>' +
      /* 🧹 2027-01-02 ❤️BOSS — 하단 막대는 절반 폭 미니멀: `● BLACK pen 수정 모드 | 라이브 적용 N건 | ↩ 되돌리기 | 수정 이력 | 닫기`
         `변경 N건` · `저장 → 즉시 반영` 은 저장 실패 등으로 대기 변경이 남았을 때만 예외로 나타난다(hidden 기본). */
      '<div class="cibp-bar" role="region" aria-label="● BLACK pen 수정 모드">' +
        '<span class="cibp-brand"><i class="cibp-dot" aria-hidden="true"></i>● BLACK pen <b>수정 모드</b></span>' +
        '<span class="cibp-sep" aria-hidden="true">|</span>' +
        '<span class="cibp-state" data-cibp="state">라이브 적용 0건</span>' +
        '<span class="cibp-sep" aria-hidden="true">|</span>' +
        '<button type="button" class="cibp-btn" data-cibp="undo" disabled>↩ 되돌리기</button>' +
        '<span class="cibp-sep" aria-hidden="true">|</span>' +
        '<button type="button" class="cibp-btn" data-cibp="history">수정 이력</button>' +
        '<span class="cibp-sep" aria-hidden="true">|</span>' +
        '<button type="button" class="cibp-btn ghost" data-cibp="exit">닫기</button>' +
        '<span class="cibp-state is-dirty" data-cibp="pending" hidden>변경 0건</span>' +
        '<button type="button" class="cibp-btn primary" data-cibp="save" hidden disabled>저장 → 즉시 반영</button>' +
      '</div>' +
      '<div class="cibp-hintbar" data-cibp="hint">화면의 글자를 눌러 고치세요 · 링크·버튼도 이 모드에서는 이동하지 않고 글자만 바뀝니다</div>' +
      '<div class="cibp-scrim" data-cibp="ed-cancel" hidden></div>' +
      '<div class="cibp-ed" role="dialog" aria-modal="true" aria-label="글자 수정" hidden>' +
        '<div class="cibp-ed-h"><span class="cibp-ed-k" data-cibp="ed-k">글자 수정</span><span class="cibp-ed-where" data-cibp="ed-where"></span></div>' +
        '<textarea class="cibp-ed-ta" data-cibp="ed-ta" rows="3" spellcheck="false" aria-label="고칠 글자"></textarea>' +
        '<div class="cibp-ed-f"><span class="cibp-ed-meta" data-cibp="ed-meta"></span>' +
          '<button type="button" class="cibp-btn" data-cibp="ed-cancel">취소</button>' +
          '<button type="button" class="cibp-btn primary" data-cibp="ed-apply">적용 → 즉시 반영</button>' +
        '</div>' +
      '</div>' +
      '<div class="cibp-modal" role="dialog" aria-modal="true" aria-label="수정 이력" hidden>' +
        '<div class="cibp-md-card">' +
          '<div class="cibp-md-h"><span class="cibp-md-t">● BLACK pen 수정 이력</span><span class="cibp-md-sub" data-cibp="md-sub"></span>' +
            '<button type="button" class="cibp-btn ghost" data-cibp="md-close">닫기 ✕</button></div>' +
          '<div class="cibp-md-body" data-cibp="md-body"></div>' +
        '</div>' +
      '</div>' +
      '<div class="cibp-toast" role="status" aria-live="polite" hidden></div>';
    D.body.appendChild(root);
    UI.root = root;
    UI.bar = root.querySelector('.cibp-bar');
    UI.state = root.querySelector('[data-cibp="state"]');
    UI.save = root.querySelector('[data-cibp="save"]');
    UI.pending = root.querySelector('[data-cibp="pending"]');
    UI.undo = root.querySelector('[data-cibp="undo"]');
    UI.hint = root.querySelector('[data-cibp="hint"]');
    UI.ed = root.querySelector('.cibp-ed');
    UI.ta = root.querySelector('[data-cibp="ed-ta"]');
    UI.edK = root.querySelector('[data-cibp="ed-k"]');
    UI.edWhere = root.querySelector('[data-cibp="ed-where"]');
    UI.edMeta = root.querySelector('[data-cibp="ed-meta"]');
    UI.scrim = root.querySelector('.cibp-scrim');
    UI.modal = root.querySelector('.cibp-modal');
    UI.mdBody = root.querySelector('[data-cibp="md-body"]');
    UI.mdSub = root.querySelector('[data-cibp="md-sub"]');
    UI.toastEl = root.querySelector('.cibp-toast');
    UI.hl = root.querySelector('.cibp-hl');
    /* 🛡️ 2027-01-02 ❤️BOSS — BOSS(super)가 저장하면 곧바로 라이브가 아니라 '검수 대기'로 간다: 단추·힌트 글자를 정직하게 */
    if (S.admin && S.admin.role === 'super') {
      var apBtn = root.querySelector('[data-cibp="ed-apply"]'); if (apBtn) apBtn.textContent = '적용 → 검수 대기';
      if (UI.hint) UI.hint.textContent = '화면의 글자를 눌러 고치세요 · 고친 부분은 노란 형광펜으로 보이며 [최종 승인] 전에는 독자 화면에 나가지 않습니다';
    }

    root.addEventListener('click', function (ev) {
      var t = ev.target && ev.target.closest ? ev.target.closest('[data-cibp]') : null;
      if (!t) return;
      var act = t.getAttribute('data-cibp');
      if (act === 'save') { ev.preventDefault(); saveAll(); return; }
      if (act === 'undo') { ev.preventDefault(); revertLatest(); return; }
      if (act === 'history') { ev.preventDefault(); openHistory(); return; }
      if (act === 'exit') { ev.preventDefault(); exitAdmin(); return; }
      if (act === 'ed-cancel') { ev.preventDefault(); closeEditor(); return; }
      if (act === 'ed-apply') { ev.preventDefault(); applyEditor(); return; }
      if (act === 'md-close') { ev.preventDefault(); closeHistory(); return; }
      if (act === 'md-revert') { ev.preventDefault(); revertEntry(t.getAttribute('data-rev')); return; }
    });
    D.documentElement.classList.add('cibp-admin');
    paintBar();
  }

  function toast(msg, ms) {
    if (!UI.toastEl) return;
    UI.toastEl.textContent = msg;
    UI.toastEl.hidden = false;
    UI.toastEl.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { UI.toastEl.classList.remove('is-on'); setTimeout(function () { UI.toastEl.hidden = true; }, 240); }, ms || 2600);
  }

  function pendingKeys() { return Object.keys(S.pending); }
  function pendingCount() {
    var k = pendingKeys(), n = 0;
    for (var i = 0; i < k.length; i++) if (isPendingDirty(S.pending[k[i]])) n++;
    return n;
  }
  function isPendingDirty(p) {
    if (!p) return false;
    /* 서버에 이미 교정이 있는 글자를 원문으로 되돌리는 것도 저장할 변경이다(제거) */
    return true;
  }
  function serverPatches() { return (S.server && Array.isArray(S.server.patches)) ? S.server.patches : []; }
  function patchStats() { var a = serverPatches(), d = 0, i; for (i = 0; i < a.length; i++) if (isDraftPatch(a[i])) d++; return { all: a.length, draft: d, live: a.length - d }; }

  function paintBar() {
    if (!UI.state) return;
    var pc = pendingCount(), ps = patchStats(), sc = ps.all;
    /* 🧹 2027-01-02 ❤️BOSS: 평소 막대에는 `라이브 적용 N건`(승인분)만 · 검수 대기(draft)가 있으면 ` · 검수 대기 N건`을 붙인다.
       `변경 N건 · 저장 → 즉시 반영`은 저장 실패 등으로 대기 변경이 남았을 때만 예외로 드러난다. */
    UI.state.textContent = S.busy ? '반영 중…' : ('라이브 적용 ' + ps.live + '건' + (ps.draft ? (' · 검수 대기 ' + ps.draft + '건') : ''));
    if (UI.state.classList) UI.state.classList.toggle('is-draft', ps.draft > 0);
    var leftover = pc > 0 && !S.busy;
    UI.state.classList.toggle('is-dirty', leftover);
    if (UI.pending) { UI.pending.hidden = !leftover; UI.pending.textContent = '변경 ' + pc + '건'; }
    if (UI.save) {
      UI.save.hidden = !leftover;
      UI.save.disabled = !leftover;
      UI.save.textContent = '저장 → 즉시 반영' + (leftover ? (' (' + pc + ')') : '');
    }
    UI.undo.disabled = S.busy || !sc;
  }

  /* ── 글자 클릭 → 편집 창 ─────────────────────────────────────────────── */
  function onDocClick(ev) {
    if (!S.admin) return;
    var tg = ev.target;
    if (tg && tg.closest && tg.closest('[data-bp-edit-ui],.rbp-pen,.rbp-panel,.rbp-credit,#rbpNib,.rbp-toast,.bp-end-scrim,[data-bp-open]')) return;
    /* 🆕 편집 깔때기 2.0 — 원문 보기 중에는 글자를 고칠 수 없다(수정본으로 돌아오면 그대로 편집) */
    if (VIEW === 'orig') { ev.preventDefault(); ev.stopPropagation(); if (ev.stopImmediatePropagation) ev.stopImmediatePropagation(); toast('원문을 보고 있습니다 — [수정본]을 누르면 고칠 수 있습니다'); return; }
    /* 편집 모드에서는 링크·버튼·탭 어디를 눌러도 이동·실행 대신 글자 수정 */
    ev.preventDefault();
    ev.stopPropagation();
    if (ev.stopImmediatePropagation) ev.stopImmediatePropagation();
    if (S.editing) return;
    var x = ev.clientX, y = ev.clientY;
    if (!x && !y && tg && tg.getBoundingClientRect) { var r = tg.getBoundingClientRect(); x = r.left + r.width / 2; y = r.top + r.height / 2; }
    var tn = textNodeAt(x, y, tg);
    if (!tn) { toast('이 부분은 수정할 수 있는 글자가 없습니다'); return; }
    openEditor(tn);
  }
  function textNodeAt(x, y, targetEl) {
    var tn = null;
    try {
      if (D.caretRangeFromPoint) { var r = D.caretRangeFromPoint(x, y); if (r && r.startContainer && r.startContainer.nodeType === 3) tn = r.startContainer; }
      else if (D.caretPositionFromPoint) { var p = D.caretPositionFromPoint(x, y); if (p && p.offsetNode && p.offsetNode.nodeType === 3) tn = p.offsetNode; }
    } catch (e) { }
    if (!tn && targetEl) tn = longestTextNode(targetEl);
    if (!tn) return null;
    if (tn.nodeType !== 3) return null;
    /* 💛 노란 메모 배지 안 글자를 눌렀으면 → 그 배지의 원래 글자 노드로(되돌린 뒤 문단/글자 전체가 열린다) */
    var memoOwn = memoOwnerOf(tn);
    if (memoOwn) return memoOwn;
    if (isExcludedTextNode(tn)) {
      /* 출처 번호 뱃지(a.ci-cite)를 눌렀을 때 → 그 문단 전체 수정으로 연결 (2027-01-02 ❤️BOSS) */
      var citeA = tn.parentElement && tn.parentElement.closest ? tn.parentElement.closest('.ci-cite') : null;
      if (citeA) {
        var cb = bpBlockOf(citeA);
        var cn = cb ? proseTextNodes(cb) : [];
        if (cn.length) return cn[0];
      }
      /* 링크 안 아이콘처럼 텍스트가 아닌 것을 눌렀을 때: 가장 가까운 부모에서 글자 찾기 */
      var el = tn.parentElement;
      if (el && !(el.closest && el.closest(EXCLUDE_SEL))) {
        var up = el.parentElement;
        while (up && up !== D.body) {
          var cand = longestTextNode(up);
          if (cand && !isExcludedTextNode(cand)) return cand;
          up = up.parentElement;
        }
      }
      return null;
    }
    return tn;
  }
  function longestTextNode(el) {
    if (!el || el.nodeType !== 1) return null;
    var best = null, bl = 0;
    for (var c = el.firstChild; c; c = c.nextSibling) {
      if (c.nodeType === 3) { var L = normText(c.nodeValue).length; if (L > bl) { bl = L; best = c; } }
    }
    if (best) return best;
    /* 자식 요소가 여럿이면 첫 번째 텍스트 있는 자식으로 */
    var q = el.querySelector ? el.querySelector('span,b,em,strong,small,i,img') : null;
    return null;
  }

  function findPatchForTarget(sp, pk, blockKey, patchId) {
    var i;
    if (blockKey) for (i = 0; i < sp.length; i++) if (sp[i] && sp[i].scope === 'block' && sp[i].blockKey === blockKey) return sp[i];
    for (i = 0; i < sp.length; i++) if (sp[i] && sp[i].pathKey === pk) return sp[i];
    if (patchId) for (i = 0; i < sp.length; i++) if (sp[i] && sp[i].id === patchId) return sp[i];
    return null;
  }

  function openEditor(tn) {
    if (!tn) return;
    if (VIEW === 'orig') { toast('원문을 보고 있습니다 — [수정본]을 누르면 고칠 수 있습니다'); return; }
    /* 💛 메모 배지 장식이 켜져 있으면 먼저 원래 글자 노드 하나로 되돌린다 — 수정 창에는 `[[ ... ]]` 원본이 그대로 들어간다 */
    var memoOwner = memoOwnerOf(tn);
    if (MEMO_DECOS.length) undoMemos();
    if (memoOwner) tn = memoOwner;
    var target = blockTargetForNode(tn);
    var nodes = target ? target.nodes : [tn];
    var host = target ? target.host : tn;
    var pk = target ? target.pathKey : pathKeyOf(tn);
    if (!pk) { toast('이 글자는 수정 위치를 잡을 수 없습니다'); return; }
    var nodeMeta = appliedForNode(host);
    var sp = serverPatches();
    var block = target ? target.block : null;
    var blockKey = target ? target.blockKey : '';
    var existing = findPatchForTarget(sp, pk, blockKey, nodeMeta ? nodeMeta.patchId : '');
    var scope = target ? 'block' : 'node';
    /* 이미 문단 패치로 저장된 문단 → 다시 누르면 같은 문단 패치를 이어서 고친다 */
    if (!target && existing && existing.scope === 'block') {
      block = existing.blockKey ? resolvePath(existing.blockKey) : bpBlockOf(tn);
      blockKey = existing.blockKey || (block ? tagIndexPath(block) : '');
      if (block) scope = 'block';
    }
    var origText;
    if (existing) origText = normText(existing.origText);
    else if (scope === 'block') origText = blockSourceText(nodes);
    else origText = nodeMeta ? normText(nodeMeta.origRaw) : normText(tn.nodeValue);
    var patchId = existing ? (existing.id || '') : (nodeMeta ? (nodeMeta.patchId || '') : '');
    var cur = trimText(nodesText(nodes));
    S.editing = { scope: scope, block: block, blockKey: blockKey, nodes: nodes, host: host, node: host, pathKey: pk, origText: origText, patchId: patchId, curText: cur };
    UI.ta.value = cur;
    if (UI.edK) UI.edK.textContent = (scope === 'block' ? '문단 수정' : '글자 수정');
    UI.edWhere.textContent = describePlace(host, block);
    UI.edMeta.textContent = '원래 ' + origText.length + '자 → 새 글자 ' + cur.length + '자';
    UI.ed.hidden = false; UI.scrim.hidden = false;
    D.documentElement.classList.add('cibp-editing');
    highlightNodes(nodes);
    try { UI.ta.focus(); UI.ta.setSelectionRange(cur.length, cur.length); } catch (e) { }
    autoGrowTa();
    UI.ta.oninput = function () { UI.edMeta.textContent = '원래 ' + origText.length + '자 → 새 글자 ' + trimText(UI.ta.value).length + '자'; autoGrowTa(); };
  }
  function autoGrowTa() { try { UI.ta.style.height = 'auto'; UI.ta.style.height = Math.min(220, Math.max(64, UI.ta.scrollHeight)) + 'px'; } catch (e) { } }
  function highlightNodes(nodes) {
    try {
      var list = Array.isArray(nodes) ? nodes.filter(Boolean) : [nodes];
      if (!list.length) return;
      var r = D.createRange();
      r.setStart(list[0], 0);
      var last = list[list.length - 1];
      r.setEnd(last, (last.nodeValue || '').length);
      var rect = r.getBoundingClientRect();
      if (!rect || (!rect.width && !rect.height)) { r.selectNodeContents(list[0]); rect = r.getBoundingClientRect(); }
      UI.hl.style.display = 'block';
      UI.hl.style.left = (rect.left + W.scrollX - 3) + 'px';
      UI.hl.style.top = (rect.top + W.scrollY - 3) + 'px';
      UI.hl.style.width = (rect.width + 6) + 'px';
      UI.hl.style.height = (rect.height + 6) + 'px';
    } catch (e) { }
  }
  function clearHighlight() { if (UI.hl) UI.hl.style.display = 'none'; }

  function closeEditor() {
    S.editing = null;
    UI.ed.hidden = true; UI.scrim.hidden = true;
    D.documentElement.classList.remove('cibp-editing');
    clearHighlight();
    refreshMemoView();   /* 💛 편집을 닫으면 노란 메모 배지 장식을 다시 입힌다 */
  }
  function applyEditor() {
    var ed = S.editing; if (!ed) return;
    var val = trimText(UI.ta.value);
    if (ed.scope === 'block' && ed.nodes && ed.nodes.length) {
      /* 문단 전체 수정 — 조각 글자 노드에 나눠 담고, 문단 패치 하나(scope:'block')로 저장한다 */
      if (val === ed.curText && !ed.patchId) {
        closeEditor(); paintBar(); toast('바뀐 글자가 없습니다'); return;
      }
      var nodes = ed.nodes;
      var plan = planBlockWrite(nodes, val);
      for (var i = 0; i < nodes.length; i++) {
        var nd = nodes[i], m = appliedForNode(nd), oraw = m ? m.origRaw : nd.nodeValue;
        var nv = plan[i] == null ? '' : plan[i];
        nd.nodeValue = nv;
        if (m) { m.appliedRaw = nv; m.pathKey = m.pathKey || pathKeyOf(nd); m.blockKey = ed.blockKey || m.blockKey || ''; }
        else S.applied.push({ node: nd, origRaw: oraw, appliedRaw: nv, patchId: ed.patchId || '', pathKey: pathKeyOf(nd), blockKey: ed.blockKey || '' });
      }
      S.pending[ed.pathKey] = {
        node: ed.host, origText: ed.origText, newText: val, patchId: ed.patchId,
        selector: selectorOf(ed.block), scope: 'block', blockKey: ed.blockKey
      };
      bpSyncEmpty(ed.host);
    } else {
      var node = ed.node;
      var meta = appliedForNode(node);
      var origRaw = meta ? meta.origRaw : node.nodeValue;
      var lead = leadingWs(origRaw), trail = trailingWs(origRaw);
      node.nodeValue = lead + val + trail;
      if (val === ed.origText && !ed.patchId) delete S.pending[ed.pathKey];
      else {
        S.pending[ed.pathKey] = {
          node: node, origText: ed.origText, newText: val, patchId: ed.patchId,
          selector: selectorOf(node.parentElement)
        };
      }
      if (meta) { meta.appliedRaw = node.nodeValue; meta.pathKey = ed.pathKey; }
      else if (S.pending[ed.pathKey]) S.applied.push({ node: node, origRaw: origRaw, appliedRaw: node.nodeValue, patchId: ed.patchId || '', pathKey: ed.pathKey });
      bpSyncEmpty(node);
    }
    closeEditor();
    paintBar();
    emit();
    /* 2027-01-02 ❤️BOSS: [적용] 한 번이면 곧바로 저장 → 라이브 즉시 반영 (+ hq_ci_edit_history 기록).
       대기 변경이 없으면(원래 글자로 돌린 경우) 저장하지 않고 안내만. 되돌리기·취소는 그대로. */
    if (pendingCount()) { saveAll(); }
    else toast(val === ed.origText ? '원래 글자로 되돌렸습니다 (저장 대기 없음)' : '적용했습니다');
  }

  /* ── 저장 → 즉시 반영 ─────────────────────────────────────────────────── */
  function patchInsideBlock(x, block) {
    if (!x || !x.pathKey || !block) return false;
    var n = null; try { n = nodeFromPathKey(x.pathKey); } catch (e) { }
    return !!(n && block.contains(n));
  }
  function mergePatches(curPatches, pending, rev, role) {
    var out = (Array.isArray(curPatches) ? curPatches : []).map(function (x) { return Object.assign({}, x); });
    var keys = Object.keys(pending);
    for (var i = 0; i < keys.length; i++) {
      var pk = keys[i], pd = pending[pk];
      var val = trimText(pd.newText);
      var isBlk = pd.scope === 'block' && !!pd.blockKey;
      var block = isBlk ? resolvePath(pd.blockKey) : null;
      if (isBlk) {
        /* 같은 문단 안의 다른 조각 패치(예전 방식)는 이 문단 패치 하나로 흡수한다 */
        out = out.filter(function (x) { return !(x && x.pathKey !== pk && patchInsideBlock(x, block)); });
      }
      var idx = -1;
      for (var j = 0; j < out.length; j++) { if (out[j] && out[j].pathKey === pk) { idx = j; break; } }
      if (idx < 0 && pd.patchId) { for (var k = 0; k < out.length; k++) { if (out[k] && out[k].id === pd.patchId) { idx = k; break; } } }
      if (val === pd.origText) { if (idx >= 0) out.splice(idx, 1); continue; }   /* 원문과 같아지면 패치 제거 */
      /* 🛡️ 글자 변화가 없으면 기존 패치의 상태(승인 포함)를 그대로 둔다 — 승인본이 실수로 검수 대기로 내려가지 않게 */
      if (idx >= 0 && out[idx] && out[idx].newText === val) continue;
      var keepBlk = isBlk || (idx >= 0 && out[idx].scope === 'block' && out[idx].blockKey);
      var item = {
        id: idx >= 0 && out[idx].id ? out[idx].id : newId(),
        kind: 'text',
        pathKey: pk,
        selector: pd.selector || '',
        origText: pd.origText,
        newText: val,
        updatedAt: new Date(),
        rev: rev,
        /* 🛡️ 2027-01-02 ❤️BOSS — BOSS(super)가 저장한 교정은 검수 대기(draft) · 2차 사령관(editor)이 저장하면 곧바로 라이브(approved) */
        status: (role === 'super') ? 'draft' : 'approved'
      };
      if (keepBlk) { item.scope = 'block'; item.blockKey = isBlk ? pd.blockKey : out[idx].blockKey; }
      if (idx >= 0) out[idx] = item; else out.push(item);
    }
    return out;
  }

  function pushHistoryEntry(hist, entry) {
    var entries = (hist && Array.isArray(hist.entries)) ? hist.entries.slice() : [];
    entries.unshift(entry);
    return entries.slice(0, HISTORY_MAX);
  }

  function saveAll() {
    if (!S.admin || S.busy) return Promise.resolve(false);
    if (!pendingCount()) { toast('저장할 변경이 없습니다'); return Promise.resolve(false); }
    S.busy = true; paintBar();
    var beforePatches = serverPatches().map(function (x) { return Object.assign({}, x); });
    var beforeMedia = (S.server && Array.isArray(S.server.mediaPatches)) ? S.server.mediaPatches : [];
    var oldRev = (S.server && S.server.rev) ? S.server.rev : 0;
    var newRev = oldRev + 1;
    return fetchPublic(S.slug).then(function (fresh) {
      /* 다른 창이 먼저 저장했으면 최신본 위에 합친다 */
      var basePatches = (fresh && Array.isArray(fresh.patches)) ? fresh.patches : beforePatches;
      var baseRev = (fresh && fresh.rev) ? fresh.rev : oldRev;
      if (baseRev > oldRev) { newRev = baseRev + 1; beforePatches = basePatches.map(function (x) { return Object.assign({}, x); }); }
      var merged = mergePatches(basePatches, S.pending, newRev, S.admin.role);
      var now = new Date();
      var pub = {
        schemaVersion: 1, slug: S.slug, patches: merged, mediaPatches: beforeMedia,
        rev: newRev, count: merged.length, updatedAt: now
      };
      return fsWriteAuth(COL_PUB, S.slug, pub).then(function () {
        /* 감사 이력 — 누가·언제·전/후 (isHqEditor 전용 문서) */
        return fsGetAuth(COL_HIS, S.slug).catch(function () { return null; }).then(function (hist) {
          var entry = {
            rev: newRev, at: now, byRole: S.admin.role, byUid: S.admin.uid, action: 'save', note: '',
            draft: S.admin.role === 'super', draftCount: draftCountOf(merged),
            before: beforePatches, after: merged, beforeMedia: beforeMedia, afterMedia: beforeMedia,
            beforeCount: beforePatches.length, afterCount: merged.length
          };
          var entries = pushHistoryEntry(hist, entry);
          return fsWriteAuth(COL_HIS, S.slug, { schemaVersion: 1, slug: S.slug, entries: entries, updatedAt: now, updatedBy: S.admin.role })
            .then(function () { return { merged: merged, rev: newRev, now: now, beforePatches: beforePatches, beforeMedia: beforeMedia }; })
            .catch(function (e) { return { merged: merged, rev: newRev, now: now, beforePatches: beforePatches, beforeMedia: beforeMedia, histErr: true }; });
        });
      });
    }).then(function (res) {
      S.server = { schemaVersion: 1, slug: S.slug, patches: res.merged, mediaPatches: res.beforeMedia, rev: res.rev };
      /* 🛡️ 저장 직후: 패치를 화면에 다시 적용(검수 대기 형광펜 자리 재계산 · 메모 배지 재장식) + applied 기록 동기화 */
      try { applyPatchSet(res.merged); } catch (e) { }
      syncAppliedWithServer();
      S.pending = {};
      S.busy = false;
      paintBar();
      touchSuperSession();
      if (res.histErr) toast('저장은 됐지만 이력 기록에 실패했습니다 — 다시 저장해 주세요', 3600);
      else if (S.admin.role === 'super') toast('검수 대기로 저장했습니다 — [최종 승인]을 눌러야 독자 화면에 보입니다', 3800);
      else toast('저장 완료 — 지금 전 세계 라이브에 즉시 반영됐습니다', 3200);
      emit();
      return true;
    }).catch(function (e) {
      S.busy = false; paintBar();
      if (e && (e.status === 403)) toast('권한이 없습니다 (편집국장 이상만 저장할 수 있습니다)', 3600);
      else toast('저장하지 못했습니다 — 연결을 확인하고 다시 시도해 주세요', 3600);
      emit();
      return false;
    });
  }

  /* 저장 직후: 화면에 적용된 노드 기록을 서버 패치 목록과 맞춘다(되돌리기 때 원문 복원이 정확하도록) */
  function syncAppliedWithServer() {
    undoMemos();   /* 💛 장식 걷어낸 원래 글자 노드 기준으로 기록을 맞춘다(되돌리기 원문 복원 정확) */
    var patches = serverPatches();
    for (var i = 0; i < S.applied.length; i++) {
      var a = S.applied[i];
      var match = null, pk = pathKeyOf(a.node);
      for (var j = 0; j < patches.length; j++) { if (patches[j] && patches[j].pathKey === pk) { match = patches[j]; break; } }
      if (match) { a.appliedRaw = a.node.nodeValue; a.patchId = match.id || a.patchId; a.pathKey = pk; }
    }
    refreshMemoView();
  }

  /* ── 되돌리기 (1클릭) ─────────────────────────────────────────────────── */
  function revertLatest() {
    if (!S.admin || S.busy) return Promise.resolve(false);
    S.busy = true; paintBar();
    return fsGetAuth(COL_HIS, S.slug).then(function (hist) {
      var entries = (hist && Array.isArray(hist.entries)) ? hist.entries : [];
      if (!entries.length) { S.busy = false; paintBar(); toast('되돌릴 이력이 없습니다'); return false; }
      var e = entries[0];
      return doRevert(e.before || [], e.beforeMedia || [], 'latest');
    }).catch(function () { S.busy = false; paintBar(); toast('이력을 불러오지 못했습니다', 3000); return false; });
  }
  function revertEntry(rev) {
    if (!S.admin || S.busy) return Promise.resolve(false);
    S.busy = true; paintBar();
    return fsGetAuth(COL_HIS, S.slug).then(function (hist) {
      var entries = (hist && Array.isArray(hist.entries)) ? hist.entries : [];
      var e = null;
      for (var i = 0; i < entries.length; i++) { if (String(entries[i].rev) === String(rev)) { e = entries[i]; break; } }
      if (!e) { S.busy = false; paintBar(); toast('그 이력을 찾을 수 없습니다'); return false; }
      return doRevert(e.before || [], e.beforeMedia || [], 'rev-' + rev);
    }).catch(function () { S.busy = false; paintBar(); toast('이력을 불러오지 못했습니다', 3000); return false; });
  }
  function doRevert(targetPatches, targetMedia, tag) {
    return fetchPublic(S.slug).then(function (cur) {
      cur = cur || { patches: [], mediaPatches: [], rev: 0 };
      var curPatches = Array.isArray(cur.patches) ? cur.patches : [];
      var curMedia = Array.isArray(cur.mediaPatches) ? cur.mediaPatches : [];
      var newRev = (cur.rev || 0) + 1;
      var now = new Date();
      var pub = { schemaVersion: 1, slug: S.slug, patches: targetPatches, mediaPatches: targetMedia, rev: newRev, count: targetPatches.length, updatedAt: now };
      return fsWriteAuth(COL_PUB, S.slug, pub).then(function () {
        return fsGetAuth(COL_HIS, S.slug).catch(function () { return null; }).then(function (hist) {
          var entry = {
            rev: newRev, at: now, byRole: S.admin.role, byUid: S.admin.uid, action: 'revert', note: String(tag || ''),
            before: curPatches, after: targetPatches, beforeMedia: curMedia, afterMedia: targetMedia,
            beforeCount: curPatches.length, afterCount: targetPatches.length
          };
          var entries = pushHistoryEntry(hist, entry);
          return fsWriteAuth(COL_HIS, S.slug, { schemaVersion: 1, slug: S.slug, entries: entries, updatedAt: now, updatedBy: S.admin.role });
        });
      }).then(function () {
        S.server = { schemaVersion: 1, slug: S.slug, patches: targetPatches, mediaPatches: targetMedia, rev: newRev };
        S.pending = {};
        applyPatchSet(targetPatches);
        S.busy = false;
        paintBar();
        touchSuperSession();
        toast(targetPatches.length ? '되돌렸습니다 — 바로 앞 상태로 즉시 반영됐습니다' : '되돌렸습니다 — 원래 기사 글자로 완전히 복원됐습니다', 3200);
        if (S.historyOpen) renderHistory();
        emit();
        return true;
      });
    }).catch(function (e) {
      S.busy = false; paintBar();
      if (e && e.status === 403) toast('권한이 없습니다 (편집국장 이상만 되돌릴 수 있습니다)', 3600);
      else toast('되돌리지 못했습니다 — 잠시 후 다시 시도해 주세요', 3600);
      emit();
      return false;
    });
  }

  /* ── 🛡️ 최종 승인 — 검수 대기(draft) → 라이브(approved) (2027-01-02 ❤️BOSS) ─────────────
     · [최종 승인 → 라이브 반영] 한 번으로 이 기사의 검수 대기 패치가 전부 approved 가 된다.
     · 문지기: ① 짝 없는 `[[` 또는 `]]` 가 있으면 무조건 차단(독자 노출 사고 원천 봉쇄)
                 ② `[[ ... ]]` 메모가 남아 있으면 allowMemos 확인을 받아야만 승인(경고 확인)
     · 권한: super·editor(isHqEditor) — 실제 쓰기는 Firestore 규칙이 한 번 더 막는다. */
  function approveDrafts(allowMemos) {
    if (!S.admin || S.busy) return Promise.resolve({ ok: false, msg: '권한이 없습니다' });
    if (S.admin.role !== 'super' && S.admin.role !== 'editor') return Promise.resolve({ ok: false, msg: '권한이 없습니다' });
    S.busy = true; paintBar();
    return fetchPublic(S.slug).then(function (fresh) {
      var cur = (fresh && Array.isArray(fresh.patches)) ? fresh.patches : serverPatches();
      var audit = memoAudit(cur);
      if (!audit.drafts) { S.busy = false; paintBar(); return { ok: false, msg: '검수 대기 중인 교정이 없습니다' }; }
      if (audit.stray) { S.busy = false; paintBar(); return { ok: false, blocked: 'stray', audit: audit, msg: '짝이 맞지 않는 [[ 또는 ]] 가 ' + audit.stray + '곳 있어 승인할 수 없습니다' }; }
      if (audit.memo && !allowMemos) { S.busy = false; paintBar(); return { ok: false, blocked: 'memo', audit: audit, msg: '메모 [[ ... ]] 가 ' + audit.memo + '건 남아 있습니다' }; }
      var before = cur.map(function (x) { return Object.assign({}, x); });
      var rev0 = (fresh && fresh.rev) ? fresh.rev : ((S.server && S.server.rev) || 0);
      var newRev = rev0 + 1, now = new Date();
      var approved = cur.map(function (x) {
        if (!isDraftPatch(x)) return x;
        var y = Object.assign({}, x); y.status = 'approved'; y.approvedAt = now; return y;
      });
      var media = (fresh && Array.isArray(fresh.mediaPatches)) ? fresh.mediaPatches : ((S.server && S.server.mediaPatches) || []);
      var pub = { schemaVersion: 1, slug: S.slug, patches: approved, mediaPatches: media, rev: newRev, count: approved.length, updatedAt: now };
      return fsWriteAuth(COL_PUB, S.slug, pub).then(function () {
        return fsGetAuth(COL_HIS, S.slug).catch(function () { return null; }).then(function (hist) {
          var entry = {
            rev: newRev, at: now, byRole: S.admin.role, byUid: S.admin.uid, action: 'approve',
            note: (allowMemos && audit.memo) ? ('메모 ' + audit.memo + '건 포함 승인') : '', draftCount: 0,
            before: before, after: approved, beforeMedia: media, afterMedia: media,
            beforeCount: before.length, afterCount: approved.length
          };
          var entries = pushHistoryEntry(hist, entry);
          return fsWriteAuth(COL_HIS, S.slug, { schemaVersion: 1, slug: S.slug, entries: entries, updatedAt: now, updatedBy: S.admin.role })
            .then(function () { return { histErr: false }; })
            .catch(function () { return { histErr: true }; });
        });
      }).then(function (hr) {
        S.server = { schemaVersion: 1, slug: S.slug, patches: approved, mediaPatches: media, rev: newRev };
        S.pending = {};
        try { applyPatchSet(approved); } catch (e) { }
        S.busy = false; paintBar(); touchSuperSession();
        toast(hr.histErr ? '승인 — 라이브에 반영됐지만 이력 기록에 실패했습니다' : ('최종 승인 완료 — 검수 대기 ' + audit.drafts + '건이 지금 전 세계 라이브에 반영됐습니다'), 3600);
        emit();
        return { ok: true, count: audit.drafts, rev: newRev };
      });
    }).catch(function (e) {
      S.busy = false; paintBar();
      if (e && e.status === 403) toast('권한이 없습니다 (편집국장 이상만 승인할 수 있습니다)', 3600);
      else toast('승인하지 못했습니다 — 연결을 확인하고 다시 시도해 주세요', 3600);
      emit();
      return { ok: false, msg: 'HTTP ' + (e && e.status) };
    });
  }

  /* ── 수정 이력 모달 ───────────────────────────────────────────────────── */
  function openHistory() {
    if (!S.admin) return;
    S.historyOpen = true;
    UI.modal.hidden = false;
    D.documentElement.classList.add('cibp-editing');
    UI.mdBody.textContent = '불러오는 중…';
    renderHistory();
  }
  function closeHistory() {
    S.historyOpen = false;
    UI.modal.hidden = true;
    if (!S.editing) D.documentElement.classList.remove('cibp-editing');
  }
  function renderHistory() {
    fsGetAuth(COL_HIS, S.slug).then(function (hist) {
      var entries = (hist && Array.isArray(hist.entries)) ? hist.entries : [];
      UI.mdSub.textContent = S.slug + ' · ' + entries.length + '건 (최근 ' + HISTORY_MAX + '건 보관)';
      UI.mdBody.textContent = '';
      if (!entries.length) { UI.mdBody.appendChild(el('div', 'cibp-md-empty', '아직 수정 이력이 없습니다. 글자를 고쳐 [적용 → 즉시 반영]을 누르면 이곳에 누가·언제·전/후가 쌓입니다.')); return; }
      entries.forEach(function (e, i) {
        var card = el('div', 'cibp-md-item');
        var head = el('div', 'cibp-md-row');
        var actor = el('span', 'cibp-md-who', roleLabel(e.byRole));
        var when = el('span', 'cibp-md-when', kst(e.at));
        var actLabel = e.action === 'revert' ? '되돌리기' : (e.action === 'approve' ? '최종 승인' : (e.draft === true ? '수정 저장 · 검수 대기' : '수정 저장'));
        var act = el('span', 'cibp-md-act' + (e.action === 'revert' ? ' is-rev' : ''), actLabel);
        var rv = el('span', 'cibp-md-rev', 'rev ' + e.rev);
        head.appendChild(actor); head.appendChild(when); head.appendChild(act); head.appendChild(rv);
        if (i === 0) {
          var rb = el('button', 'cibp-btn sm', '이 변경 직전으로 되돌리기');
          rb.type = 'button';
          rb.setAttribute('data-cibp', 'md-revert');
          rb.setAttribute('data-rev', String(e.rev));
          head.appendChild(rb);
        } else {
          var rb2 = el('button', 'cibp-btn sm ghost', '이 시점 직전으로');
          rb2.type = 'button';
          rb2.setAttribute('data-cibp', 'md-revert');
          rb2.setAttribute('data-rev', String(e.rev));
          head.appendChild(rb2);
        }
        card.appendChild(head);
        var list = el('div', 'cibp-md-diff');
        var changes = diffPatches(e.before || [], e.after || []);
        if (e.action === 'approve') list.appendChild(el('div', 'cibp-md-none', '검수 대기 ' + draftCountOf(e.before || []) + '건 → 라이브 반영'));
        if (!changes.length && e.action !== 'approve') list.appendChild(el('div', 'cibp-md-none', '글자 변화 없음'));
        changes.forEach(function (c) {
          var row = el('div', 'cibp-md-ch');
          var k = el('div', 'cibp-md-k', c.key);
          var b = el('div', 'cibp-md-b'); b.appendChild(el('span', 'cibp-tag', '전')); b.appendChild(D.createTextNode(' ' + (c.before == null ? '(없음)' : c.before)));
          var a = el('div', 'cibp-md-a'); a.appendChild(el('span', 'cibp-tag', '후')); a.appendChild(D.createTextNode(' ' + (c.after == null ? '(원래 기사 글자)' : c.after)));
          row.appendChild(k); row.appendChild(b); row.appendChild(a);
          list.appendChild(row);
        });
        card.appendChild(list);
        UI.mdBody.appendChild(card);
      });
    }).catch(function (e) {
      UI.mdBody.textContent = '';
      var msg = (e && e.status === 403) ? '이 이력은 편집국장 이상만 볼 수 있습니다.' : '이력을 불러오지 못했습니다. 잠시 후 다시 열어 주세요.';
      UI.mdBody.appendChild(el('div', 'cibp-md-empty', msg));
    });
  }
  function diffPatches(before, after) {
    var bm = {}, am = {}, keys = [], out = [];
    (before || []).forEach(function (p) { if (p && p.pathKey) { bm[p.pathKey] = p; if (keys.indexOf(p.pathKey) < 0) keys.push(p.pathKey); } });
    (after || []).forEach(function (p) { if (p && p.pathKey) { am[p.pathKey] = p; if (keys.indexOf(p.pathKey) < 0) keys.push(p.pathKey); } });
    keys.forEach(function (k) {
      var b = bm[k], a = am[k];
      var bt = b ? String(b.newText == null ? '' : b.newText) : null;
      var at = a ? String(a.newText == null ? '' : a.newText) : null;
      if (bt === at) return;
      var orig = (a && a.origText) || (b && b.origText) || '';
      out.push({ key: shortOrig(orig), before: bt, after: (at === null ? null : (at === orig ? null : at)) });
    });
    return out;
  }
  function shortOrig(s) { s = normText(s); return s.length > 44 ? (s.slice(0, 44) + '…') : s; }

  /* ── super 유휴 시계 연장(HQ 와 공유) ─────────────────────────────────── */
  function touchSuperSession() {
    try {
      if (!S.admin || S.admin.role !== 'super') return;
      var cur = JSON.parse(W.localStorage.getItem('cbchq_super_session_v1') || 'null');
      if (!cur || !cur.refreshToken) return;
      cur.lastActiveAt = Date.now();
      W.localStorage.setItem('cbchq_super_session_v1', JSON.stringify(cur));
    } catch (e) { }
  }

  /* ── 관리자 모드 종료 ─────────────────────────────────────────────────── */
  function exitAdmin() {
    try { W.location.href = W.location.pathname; } catch (e) { W.location.reload(); }
  }

  function enterAdmin(auth) {
    if (S.admin) return;
    S.admin = auth;
    hideLauncher();
    buildUI();
    W.addEventListener('click', onDocClick, true);
    D.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') {
        if (S.editing) { ev.preventDefault(); closeEditor(); }
        else if (S.historyOpen) { ev.preventDefault(); closeHistory(); }
      }
      if ((ev.ctrlKey || ev.metaKey) && ev.key === 'Enter' && S.editing) { ev.preventDefault(); applyEditor(); }
    }, true);
    paintBar();
    emit();
    /* 💛 독자 화면으로 먼저 열린 기사에서 [● BLACK pen 수정]을 누른 경우: 메모 원본+노란 배지로 다시 적용 */
    if (S.slug && !isEditRequested()) { try { loadAndApply(); } catch (e) { } }
  }

  /* ── 다른 출처(cbcintelligence.com)에서 HQ 로그인 확인 — 작은 다리 iframe ──
     · HQ(cbc-ci-factcheck.web.app)와 같은 출처면 localStorage 세션을 바로 읽고,
       공식 도메인이면 같은 출처의 /hq/bridge.html 이 세션을 확인한 뒤에만 토큰을 넘겨준다.
     · 로그인 안 됨·viewer·guest → ok:false 뿐 · 화면에 아무것도 만들지 않는다. */
  function bridgeAdmin() {
    return new Promise(function (resolve) {
      var ifr = D.createElement('iframe');
      ifr.setAttribute('aria-hidden', 'true'); ifr.tabIndex = -1; ifr.title = '';
      ifr.style.cssText = 'position:fixed;width:1px;height:1px;left:-9999px;top:-9999px;opacity:0;pointer-events:none;border:0';
      ifr.src = HQ_ORIGIN + '/hq/bridge.html?to=' + encodeURIComponent(W.location.origin);
      var done = false;
      function cleanup() { try { if (ifr.parentNode) ifr.parentNode.removeChild(ifr); } catch (e) { } }
      function onMsg(ev) {
        if (done) return;
        if (ev.origin !== HQ_ORIGIN) return;
        if (ev.source !== ifr.contentWindow) return;
        var d = ev.data || {};
        if (d.type !== 'ci-bp-auth') return;
        done = true; W.removeEventListener('message', onMsg);
        setTimeout(cleanup, 400);
        if (d.ok && (d.role === 'editor' || d.role === 'super') && d.idToken) {
          resolve({ idToken: d.idToken, refreshToken: d.refreshToken || '', uid: d.uid || '', role: d.role, viaBridge: true });
        } else resolve(null);
      }
      W.addEventListener('message', onMsg);
      (D.body || D.documentElement).appendChild(ifr);
      setTimeout(function () { if (!done) { done = true; W.removeEventListener('message', onMsg); cleanup(); resolve(null); } }, 8000);
    });
  }
  function probeAdmin() {
    return isHqOrigin() ? adminAuth() : bridgeAdmin();
  }

  /* ── 서비스 화면 직행 플로팅 단추 (로그인된 editor·super 에게만 · 그 외 0%) ── */
  function hideLauncher() {
    if (S.launcher && S.launcher.parentNode) S.launcher.parentNode.removeChild(S.launcher);
    S.launcher = null;
  }
  function showLauncher(auth) {
    if (S.launcher || S.admin) return;
    var n;
    if (!S.slug) {
      /* 메인 화면 → 통합 관리자 데스크로 */
      n = D.createElement('a');
      n.href = HQ_ORIGIN + DESK_PATH;
      n.target = '_blank'; n.rel = 'noopener';
    } else {
      n = D.createElement('button'); n.type = 'button';
      n.addEventListener('click', function (ev) { ev.preventDefault(); ev.stopPropagation(); enterAdmin(auth); });
    }
    n.className = 'cibp-launch';
    n.setAttribute('data-bp-edit-ui', '1');
    n.setAttribute('aria-label', '● BLACK pen 수정');
    n.innerHTML = '<i class="cibp-dot" aria-hidden="true"></i>● BLACK pen 수정' + (S.slug ? '' : ' 데스크');
    D.body.appendChild(n);
    S.launcher = n;
  }

  /* ── 통합 관리자 데스크(ci-desk.html) 가 iframe 너머로 부르는 API ─────── */
  /* pk 가 가리키는 글자를 「문단 전체 수정 대상」으로 (여러 조각으로 나뉜 <p> 문단이거나 이미 문단 패치가 있을 때) */
  function editTargetForPk(pk) {
    var tn = nodeFromPathKey(pk); if (!tn) return null;
    var t = blockTargetForNode(tn);
    if (t && t.pathKey === pk) return t;
    var sp = serverPatches(), ex = null, i;
    for (i = 0; i < sp.length; i++) if (sp[i] && sp[i].pathKey === pk) { ex = sp[i]; break; }
    if (ex && ex.scope === 'block' && ex.blockKey) {
      var b = resolvePath(ex.blockKey);
      if (b) {
        var nodes = proseTextNodes(b);
        if (nodes.length) return { block: b, blockKey: ex.blockKey, nodes: nodes, host: (t && t.host) || tn, pathKey: pk };
      }
    }
    return null;
  }
  function listBlocks(q, limit) {
    undoMemos();   /* 💛 메모 배지는 장식 — 원래 글자 기준으로 찾는다(문단 전체 글자에 `[[ ... ]]` 포함) */
    var out = [], w = D.createTreeWalker(D.body, NodeFilter.SHOW_TEXT, null), n;
    var needle = normText(q || '').toLowerCase(), lmt = limit || 80, doneBlocks = [];
    while ((n = w.nextNode())) {
      if (isExcludedTextNode(n)) continue;
      var bt = blockTargetForNode(n);
      if (bt) {
        /* 조각으로 나뉜 <p> 문단은 문단 한 줄로만 보여 준다 */
        if (doneBlocks.indexOf(bt.blockKey) >= 0) continue;
        doneBlocks.push(bt.blockKey);
        var full = normText(nodesText(bt.nodes)); if (full.length < 2) continue;
        if (needle && full.toLowerCase().indexOf(needle) < 0) continue;
        out.push({ pathKey: bt.pathKey, tag: 'p', cls: blockClass(bt.block), label: describePlace(bt.host, bt.block), text: full.length > 140 ? (full.slice(0, 140) + '…') : full, len: full.length, whole: true });
        if (out.length >= lmt) break;
        continue;
      }
      var t = normText(n.nodeValue); if (t.length < 2) continue;
      if (needle && t.toLowerCase().indexOf(needle) < 0) continue;
      var el = n.parentElement;
      var pk = pathKeyOf(n); if (!pk) continue;
      out.push({ pathKey: pk, tag: el.tagName.toLowerCase(), cls: blockClass(el), label: describePlace(n, null), text: t.length > 140 ? (t.slice(0, 140) + '…') : t, len: t.length });
      if (out.length >= lmt) break;
    }
    refreshMemoView();
    return out;
  }
  function setPendingText(pk, text) {
    if (VIEW === 'orig') return { ok: false, msg: '원문을 보고 있습니다 — [수정본]으로 돌아가면 고칠 수 있습니다' };
    undoMemos();   /* 💛 장식 걷어낸 원래 글자 노드에 쓴다 */
    var tn = nodeFromPathKey(pk); if (!tn) { refreshMemoView(); return { ok: false, msg: '글자를 찾을 수 없습니다' }; }
    var sp = serverPatches(), existing = null, i;
    var target = editTargetForPk(pk);
    var meta = appliedForNode(tn);
    if (target) for (i = 0; i < sp.length; i++) { if (sp[i] && sp[i].scope === 'block' && sp[i].blockKey === target.blockKey) { existing = sp[i]; break; } }
    for (i = 0; !existing && i < sp.length; i++) { if (sp[i] && sp[i].pathKey === pk) { existing = sp[i]; break; } }
    if (!existing && meta && meta.patchId) { for (i = 0; i < sp.length; i++) { if (sp[i] && sp[i].id === meta.patchId) { existing = sp[i]; break; } } }
    var val = trimText(text);
    if (target) {
      var nodes = target.nodes;
      var origText = existing ? normText(existing.origText) : blockSourceText(nodes);
      var curText = trimText(nodesText(nodes));
      var patchId = existing ? (existing.id || '') : '';
      if (val === curText && !patchId) { refreshMemoView(); return { ok: true, origText: origText, pending: pendingCount(), dirty: false, unchanged: true, whole: true }; }
      var plan = planBlockWrite(nodes, val);
      for (var j = 0; j < nodes.length; j++) {
        var nd = nodes[j], m = appliedForNode(nd), oraw = m ? m.origRaw : nd.nodeValue;
        var nv = plan[j] == null ? '' : plan[j];
        nd.nodeValue = nv;
        if (m) { m.appliedRaw = nv; m.pathKey = m.pathKey || pathKeyOf(nd); m.blockKey = target.blockKey; }
        else S.applied.push({ node: nd, origRaw: oraw, appliedRaw: nv, patchId: patchId, pathKey: pathKeyOf(nd), blockKey: target.blockKey });
      }
      if (val === origText && !patchId) delete S.pending[pk];
      else S.pending[pk] = { node: target.host, origText: origText, newText: val, patchId: patchId, selector: selectorOf(target.block), scope: 'block', blockKey: target.blockKey };
      bpSyncEmpty(target.host);
      refreshMemoView();
      paintBar(); emit();
      return { ok: true, origText: origText, pending: pendingCount(), dirty: !!S.pending[pk], whole: true };
    }
    var origRaw = meta ? meta.origRaw : tn.nodeValue;
    var origTextS = existing ? normText(existing.origText) : normText(origRaw);
    var patchIdS = existing ? (existing.id || '') : (meta ? (meta.patchId || '') : '');
    var lead = leadingWs(origRaw), trail = trailingWs(origRaw);
    tn.nodeValue = lead + val + trail;
    if (val === origTextS && !patchIdS) delete S.pending[pk];
    else S.pending[pk] = { node: tn, origText: origTextS, newText: val, patchId: patchIdS, selector: selectorOf(tn.parentElement) };
    if (!meta) S.applied.push({ node: tn, origRaw: origRaw, appliedRaw: tn.nodeValue, patchId: patchIdS, pathKey: pk });
    else { meta.appliedRaw = tn.nodeValue; meta.pathKey = pk; }
    bpSyncEmpty(tn);
    refreshMemoView();
    paintBar(); emit();
    return { ok: true, origText: origTextS, pending: pendingCount(), dirty: !!S.pending[pk] };
  }
  function clearPending(pk) { if (S.pending[pk]) { delete S.pending[pk]; paintBar(); emit(); } return pendingCount(); }
  function discardPending() { S.pending = {}; applyPatchSet(serverPatches()); paintBar(); emit(); return pendingCount(); }
  function getBlockText(pk) {
    undoMemos();
    var out;
    var t = editTargetForPk(pk);
    if (t) out = trimText(nodesText(t.nodes));
    else { var tn0 = nodeFromPathKey(pk); out = tn0 ? trimText(tn0.nodeValue) : ''; }
    refreshMemoView();
    return out;
  }
  function getBlockInfo(pk) {
    undoMemos();
    var tn = nodeFromPathKey(pk); if (!tn) { refreshMemoView(); return null; }
    var sp = serverPatches(), existing = null, i;
    var target = editTargetForPk(pk);
    var meta = appliedForNode(tn);
    if (target) for (i = 0; i < sp.length; i++) { if (sp[i] && sp[i].scope === 'block' && sp[i].blockKey === target.blockKey) { existing = sp[i]; break; } }
    for (i = 0; !existing && i < sp.length; i++) { if (sp[i] && sp[i].pathKey === pk) { existing = sp[i]; break; } }
    if (!existing && meta && meta.patchId) { for (var j = 0; j < sp.length; j++) { if (sp[j] && sp[j].id === meta.patchId) { existing = sp[j]; break; } } }
    if (target) {
      var origT = existing ? normText(existing.origText) : blockSourceText(target.nodes);
      var patched = !!existing;
      if (!patched) { for (i = 0; i < sp.length; i++) { if (sp[i] && patchInsideBlock(sp[i], target.block)) { patched = true; break; } } }
      var resT = { pathKey: pk, text: trimText(nodesText(target.nodes)), origText: origT, patched: patched, whole: true, label: describePlace(target.host, target.block) };
      refreshMemoView();
      return resT;
    }
    var orig = existing ? normText(existing.origText) : (meta ? normText(meta.origRaw) : normText(tn.nodeValue));
    var resN = { pathKey: pk, text: trimText(tn.nodeValue), origText: orig, patched: !!existing, label: describePlace(tn, null) };
    refreshMemoView();
    return resN;
  }

  /* ══════════════════════════════════════════════════════════════════════════
     📊 자체 실시간 조회수 카운터 (2027-01-02 ❤️BOSS `큐.`) + 공식 GA4(G-FX33XGLE8Q)
     · 독자 화면에는 아무 표시도 내지 않는다(0글자 · 새로 그리는 UI 0).
     · 기사가 열리면 hq_ci_views/{slug} 에 total · today · days[오늘] 을 정확히 +1
       (updatedAt = 서버 시각). 규칙은 '+1' 말고는 어떤 변경도 거부한다.
     · 세는 곳: 공식 도메인(cbcintelligence.com)의 '맨 창'에서, 로그인 안 한 독자만.
       - 관리자 데스크 미리보기(iframe) · ?bp_edit=1 · 파이어베이스 미러(HQ) → 0
       - 로그인된 editor·super(검수) → 0 · 자동화(navigator.webdriver) → 0
       - 같은 탭에서 이미 센 기사(sessionStorage) → 새로고침해도 0 (중복 카운트 방지)
     · GA4: 같은 조건의 독자 화면에서만 gtag.js 를 불러 page_view 1회.
       미리보기 iframe 안에서는 gtag 자체를 불러오지 않는다(요청 0 · page_view 0).
     ══════════════════════════════════════════════════════════════════════════ */
  function isOfficialSite() { try { return OFFICIAL_HOST_RE.test(String(W.location.hostname || '')); } catch (e) { return false; } }
  function isTopWindow() { try { return W.top === W; } catch (e) { return false; } }
  function hasQuery(flag) { try { return new RegExp('[?&]' + flag + '=1(?:&|$)').test(String(W.location.search || '')); } catch (e) { return false; } }
  function isAutomation() { try { return !!(W.navigator && W.navigator.webdriver === true); } catch (e) { return false; } }
  function isPrerender() { try { return D.prerendering === true || D.visibilityState === 'prerender'; } catch (e) { return false; } }

  /* ── 공식 GA4 (G-FX33XGLE8Q) ── */
  var GA4_ON = false;
  function initGA4() {
    if (GA4_ON) return;
    if (!isOfficialSite() || !isTopWindow() || isEditRequested() || hasQuery('bp_desk') || isAutomation() || isPrerender()) return;
    GA4_ON = true;
    try {
      W.dataLayer = W.dataLayer || [];
      W.gtag = W.gtag || function () { W.dataLayer.push(arguments); };
      W.gtag('js', new Date());
      W.gtag('config', GA4_ID);
      var s = D.createElement('script');
      s.async = true;
      s.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA4_ID;
      (D.head || D.documentElement).appendChild(s);
    } catch (e) { }
  }

  /* ── 자체 조회수 +1 ── */
  function kstDateKey() {
    try {
      var p = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
      if (/^\d{4}-\d{2}-\d{2}$/.test(p)) return p;
    } catch (e) { }
    var t = new Date(Date.now() + 9 * 3600000);
    return t.getUTCFullYear() + '-' + ('0' + (t.getUTCMonth() + 1)).slice(-2) + '-' + ('0' + t.getUTCDate()).slice(-2);
  }
  function viewSeen(slug) { try { return W.sessionStorage.getItem('ci_viewed_v1:' + slug) === '1'; } catch (e) { return false; } }
  function viewMark(slug) { try { W.sessionStorage.setItem('ci_viewed_v1:' + slug, '1'); } catch (e) { } }
  function viewUnmark(slug) { try { W.sessionStorage.removeItem('ci_viewed_v1:' + slug); } catch (e) { } }

  function viewCommit(write) {
    return fetch(FS + ':commit?key=' + API_KEY, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, keepalive: true,
      body: JSON.stringify({ writes: [write] })
    }).then(function (r) {
      return r.text().then(function (t) {
        var e = '';
        try { e = (JSON.parse(t).error || {}).status || ''; } catch (x) { }
        return { ok: !!r.ok, status: r.status, err: e };
      });
    }).catch(function () { return { ok: false, status: 0, err: 'NETWORK' }; });
  }

  function sendView(slug) {
    var tk = kstDateKey();
    var docName = 'projects/' + PROJ + '/databases/(default)/documents/' + COL_VIEWS + '/' + slug;
    var tfTotal = { fieldPath: 'total', increment: { integerValue: '1' } };
    var tfToday = { fieldPath: 'today', increment: { integerValue: '1' } };
    var tfDay = { fieldPath: 'days.`' + tk + '`', increment: { integerValue: '1' } };
    var tfTime = { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' };
    function build(kind) {
      if (kind === 'A') {   /* 같은 날: total+1 · today+1 · days[오늘]+1 */
        return { update: { name: docName, fields: { todayKey: { stringValue: tk } } }, updateMask: { fieldPaths: ['todayKey'] },
          updateTransforms: [tfTotal, tfToday, tfDay, tfTime], currentDocument: { exists: true } };
      }
      if (kind === 'B') {   /* 날이 바뀐 첫 방문: today=1 · todayKey=오늘 · 새 날 칸 1 */
        return { update: { name: docName, fields: { todayKey: { stringValue: tk }, today: { integerValue: '1' } } },
          updateMask: { fieldPaths: ['todayKey', 'today'] }, updateTransforms: [tfTotal, tfDay, tfTime], currentDocument: { exists: true } };
      }
      /* C: 첫 문서 — total 1 · today 1 · todayKey 오늘 · days{오늘:1} · title(≤200자) */
      var f = { total: { integerValue: '1' }, today: { integerValue: '1' }, todayKey: { stringValue: tk } };
      var d = {}; d[tk] = { integerValue: '1' }; f.days = { mapValue: { fields: d } };
      var title = trimText(String(D.title || '')).slice(0, 200);
      if (title) f.title = { stringValue: title };
      return { update: { name: docName, fields: f }, updateTransforms: [tfTime], currentDocument: { exists: false } };
    }
    /* 순서: A(같은 날) → 거부되면 B(날 바뀜) → 그래도 안 되면 A 한 번 더.
       문서가 없으면(FAILED_PRECONDITION) 다음 차례에 C(만들기)를 끼워 넣는다. */
    var seq = ['A', 'B', 'A'], n = 0;
    function next() {
      if (n >= 5 || !seq.length) return Promise.resolve(false);
      var kind = seq.shift(); n++;
      return viewCommit(build(kind)).then(function (r) {
        if (r.ok) return true;
        if (r.err === 'FAILED_PRECONDITION' && kind !== 'C') seq.unshift('C');
        return next();
      });
    }
    return next();
  }

  /* 독자 1명 = 1회. 여기서는 '셀 수 있는 조건'인지만 확인하고 실제 전송은 sendView 가 한다. */
  function maybeCountView() {
    try {
      if (!S.slug || S.admin) return;
      if (!isOfficialSite() || !isTopWindow()) return;
      if (isEditRequested() || hasQuery('bp_desk')) return;
      if (isAutomation() || isPrerender()) return;
      if (viewSeen(S.slug)) return;
      viewMark(S.slug);
      sendView(S.slug).then(function (ok) { if (!ok) viewUnmark(S.slug); });
    } catch (e) { }
  }

  /* ── 시작 ─────────────────────────────────────────────────────────────── */
  function boot() {
    if (S.ready) return;
    /* 🧹 2027-01-02 ❤️BOSS — 교정 책상(ci-desk) 미리보기 틀 안(`bp_desk=1`)에서는 떠다니는 하단 막대·힌트를 숨긴다(오른쪽 패널과 중복 · 기사 가림 0).
       독자 공식 사이트에서 단독 편집 모드를 켠 경우(?bp_edit=1 · bp_desk 없음)에는 그대로 보인다. */
    try { if (hasQuery('bp_desk')) D.documentElement.classList.add('cibp-in-desk'); } catch (e) { }
    initGA4();   /* 공식 GA4 — 독자 맨 창(공식 도메인)에서만 · 미리보기 iframe 0 */
    var slug = slugOfPath(W.location.pathname);
    if (!slug || !SLUG_RE.test(slug)) {
      if (!isHomePath()) return;
      S.isHome = true;
      S.ready = true;
      /* 메인 화면: 관리자(editor·super)가 로그인돼 있으면 작은 [● BLACK pen 수정 데스크] 단추만 */
      setTimeout(function () { probeAdmin().then(function (auth) { if (auth) showLauncher(auth); }); }, 700);
      return;
    }
    S.slug = slug;
    S.ready = true;
    var wantEdit = isEditRequested();
    if (wantEdit) {
      probeAdmin().then(function (auth) {
        if (auth) enterAdmin(auth);
        return loadAndApply();
      });
    } else {
      loadAndApply();
      setTimeout(function () {
        probeAdmin().then(function (auth) {
          if (auth) { showLauncher(auth); return; }   /* 로그인된 editor·super 검수 → 조회수 0 */
          maybeCountView();                            /* 📊 비로그인 독자 1명 = +1 */
        });
      }, 600);
    }
    armReaderRefresh();
  }

  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();

  /* 공개 API(검증·디버그용 · 화면 노출 0) */
  W.CiLiveEdit = {
    version: VERSION,
    slugOfPath: slugOfPath,
    slugFromUrl: slugFromUrl,
    pathKeyOf: pathKeyOf,
    nodeFromPathKey: nodeFromPathKey,
    get state() { return { slug: S.slug, admin: S.admin ? { role: S.admin.role } : null, server: S.server, pending: S.pending, applied: S.applied.length }; },
    api: {
      isAdmin: function () { return !!S.admin; },
      getRole: function () { return S.admin ? S.admin.role : ''; },
      getSlug: function () { return S.slug; },
      getState: function () {
        var ps = serverPatches(), d = draftCountOf(ps);
        return { slug: S.slug, role: S.admin ? S.admin.role : '', rev: (S.server && S.server.rev) || 0, patches: ps.slice(), pending: pendingCount(), dirty: pendingCount(), busy: S.busy, liveCount: ps.length - d, draftCount: d };
      },
      drafts: function () {
        var ps = serverPatches(), out = [], i;
        for (i = 0; i < ps.length; i++) {
          var p = ps[i]; if (!isDraftPatch(p)) continue;
          var s = String(p.newText == null ? '' : p.newText);
          var pairs = 0, rest = s.replace(MEMO_RE, function () { pairs++; return ''; });
          out.push({ id: p.id || '', pathKey: p.pathKey || '', blockKey: p.blockKey || '', scope: p.scope || 'node', origText: p.origText || '', newText: s, memo: pairs, stray: (rest.indexOf('[[') >= 0 || rest.indexOf(']]') >= 0) });
        }
        return out;
      },
      memoAudit: function () { return memoAudit(serverPatches()); },
      approveDrafts: function (allowMemos) { return approveDrafts(allowMemos); },
      setView: setView,
      getView: function () { return VIEW; },
      changedCount: changedCount,
      jumpNextChanged: jumpNextChanged,
      resetChanged: function () { CH_IDX = -1; return true; },
      listBlocks: listBlocks,
      getBlockText: getBlockText,
      getBlockInfo: getBlockInfo,
      getMemos: getMemos,
      scrollToMemo: scrollToMemo,
      countMemos: function () { var n = 0, ps = serverPatches(); for (var i = 0; i < ps.length; i++) if (ps[i] && typeof ps[i].newText === 'string') n += memoCount(ps[i].newText); return n; },
      setPendingText: setPendingText,
      clearPending: clearPending,
      discardPending: discardPending,
      save: function () { return saveAll(); },
      revertLatest: function () { return revertLatest(); },
      revertEntry: function (rev) { return revertEntry(rev); },
      getHistory: function () { return fsGetAuth(COL_HIS, S.slug).catch(function () { return null; }); },
      refresh: function () { return loadAndApply(); },
      on: function (fn) { if (typeof fn === 'function') S.listeners.push(fn); },
      off: function (fn) { var i = S.listeners.indexOf(fn); if (i >= 0) S.listeners.splice(i, 1); }
    },
    memoCount: memoCount,
    stripMemos: stripMemos,
    isDraftPatch: isDraftPatch,
    draftCountOf: draftCountOf,
    diffMarkRanges: diffMarkRanges,
    getMemos: getMemos,
    scrollToMemo: scrollToMemo,
    setView: setView,
    changedSpots: changedSpots,
    _internals: { applyPatchSet: applyPatchSet, fetchPublic: fetchPublic, mergePatches: mergePatches, memoAudit: memoAudit, approveDrafts: approveDrafts, normText: normText, decorateMemos: decorateMemos, undoMemos: undoMemos, setView: setView, changedSpots: changedSpots, jumpNextChanged: jumpNextChanged }
  };
})();
