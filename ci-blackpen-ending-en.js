/* ══════════════════════════════════════════════════════════════════════════
   CBC INTELLIGENCE · 엔딩 카드 「이 리포트는 계속 자랍니다」
   ci-blackpen-ending.js · v1.0.0 · 2027-01-01 · 순수 JS (의존성 0 · 외부 요청 0 · AI 호출 0)

   · 카드가 화면에 들어오면(IntersectionObserver · 1회) 문장을 타자기처럼 씁니다:
       「다음 문장은 독자 여러분이 이어 씁니다.」
   · 마침표를 찍으면 금빛 링 버튼 「● BLACK pen 들기」가 페이드 인.
   · prefers-reduced-motion 이면 처음부터 문장·버튼을 그대로 보여 줍니다.
   · 버튼 클릭 →
       (1) 독자 참여 모듈(ReaderBlackPen)이 있는 기사: 그 패널을 엽니다.
       (2) 아직 모듈이 없는 기사: 컴팩트 피드백 모달(편집국 메일 초안).
   ══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  var D = document, W = window;
  var TEXT = 'The next sentence is yours to write.';
  var MAIL_DEFAULT = 'cbcnews0000@gmail.com';
  var reduce = false;
  try { reduce = !!(W.matchMedia && W.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) {}

  function el(tag, cls, txt) {
    var n = D.createElement(tag);
    if (cls) n.className = cls;
    if (txt != null) n.textContent = txt;
    return n;
  }

  /* ── 타자기 ───────────────────────────────────────────────────────────── */
  function typeInto(typed, done) {
    var i = 0, alive = true;
    function step() {
      if (!alive) return;
      i += 1;
      typed.textContent = TEXT.slice(0, i);
      if (i >= TEXT.length) { done(); return; }
      var ch = TEXT.charAt(i - 1);
      var d = 62;
      if (ch === ' ' ) d = 96;
      if (ch === 'y' || ch === 'w' || ch === 's') d = 82;
      W.setTimeout(step, d);
    }
    W.setTimeout(step, 240);
    return function stop() { alive = false; };
  }

  function startCard(card) {
    if (card.getAttribute('data-bp-started') === '1') return;
    card.setAttribute('data-bp-started', '1');
    var typed = card.querySelector('[data-bp-typed]');
    var btn = card.querySelector('[data-bp-open]');
    function reveal() {
      card.classList.add('is-done');
      if (!btn) return;
      btn.hidden = false;
      /* 다음 프레임에 is-on → 페이드 인 트랜지션 */
      W.requestAnimationFrame(function () {
        W.requestAnimationFrame(function () { btn.classList.add('is-on'); });
      });
    }
    if (!typed || reduce) {
      if (typed) typed.textContent = TEXT;
      reveal();
      return;
    }
    typed.textContent = '';
    typeInto(typed, function () { W.setTimeout(reveal, 220); });
  }

  /* ── 독자 참여 패널 열기 ─────────────────────────────────────────────── */
  function openReaderPanel() {
    var rbp = W.ReaderBlackPen;
    if (!rbp || typeof rbp.open !== 'function') return false;
    var pens = D.querySelectorAll('.rbp-pen[data-rbp-pid]');
    if (!pens.length) return false;
    if (!D.querySelector('.rbp-panel')) return false;
    /* 마지막 문단(기사 끝에서 가장 가까운 곳)의 ● 펜을 누른 것과 같은 동작 */
    var pen = pens[pens.length - 1];
    try {
      pen.click();
      return true;
    } catch (e) { return false; }
  }

  /* ── 컴팩트 피드백 모달 (모듈 없는 기사) ─────────────────────────────── */
  var modal = null;
  function buildModal(card) {
    var scrim = el('div', 'bp-end-scrim');
    scrim.setAttribute('data-bp-scrim', '');
    var box = el('div', 'bp-end-modal');
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-labelledby', 'bpEndModalH');
    box.setAttribute('tabindex', '-1');

    var x = el('button', 'bp-end-mx', '×');
    x.type = 'button';
    x.setAttribute('aria-label', 'Close');
    box.appendChild(x);

    var k = el('p', 'bp-end-mk');
    k.appendChild(el('span', 'bp-end-dot'));
    k.appendChild(D.createTextNode('BLACK pen'));
    box.appendChild(k);

    var h = el('h3', 'bp-end-mh', 'The next sentence is yours to write.');
    h.id = 'bpEndModalH';
    box.appendChild(h);

    box.appendChild(el('p', 'bp-end-mp', 'Send the newsroom a typo, a figure, or something to add. Pressing Send opens a draft in your mail app.'));

    var ta = el('textarea', 'bp-end-ta');
    ta.setAttribute('rows', '3');
    ta.setAttribute('maxlength', '400');
    ta.setAttribute('aria-label', 'Suggestion to the newsroom');
    ta.setAttribute('placeholder', 'e.g. the year 1938 in Ch. 3 should be 1937');
    box.appendChild(ta);

    var row = el('div', 'bp-end-mrow');
    var close = el('button', 'bp-end-mbtn', 'Close');
    close.type = 'button';
    var send = el('button', 'bp-end-mbtn is-primary', 'Send by email');
    send.type = 'button';
    row.appendChild(close); row.appendChild(send);
    box.appendChild(row);

    var mail = (card && card.getAttribute('data-bp-mail')) || MAIL_DEFAULT;
    var note = el('p', 'bp-end-mnote', 'Newsroom ' + mail + ' · opens your mail app.');
    box.appendChild(note);

    scrim.appendChild(box);
    return { scrim: scrim, box: box, ta: ta, close: close, send: send, note: note, x: x, mail: mail, card: card };
  }

  function closeModal() {
    if (!modal) return;
    modal.scrim.classList.remove('is-on');
    D.documentElement.classList.remove('bp-end-lock');
    var m = modal; W.setTimeout(function () { if (m.scrim.parentNode) m.scrim.parentNode.removeChild(m.scrim); }, 220);
    if (m.lastFocus && m.lastFocus.focus) { try { m.lastFocus.focus({ preventScroll: true }); } catch (e) {} }
    modal = null;
  }

  function openModal(card, opener) {
    if (modal) return;
    modal = buildModal(card);
    modal.lastFocus = opener || D.activeElement;
    var m = modal;
    D.body.appendChild(m.scrim);
    D.documentElement.classList.add('bp-end-lock');

    m.close.addEventListener('click', closeModal);
    m.x.addEventListener('click', closeModal);
    m.scrim.addEventListener('mousedown', function (e) { if (e.target === m.scrim) closeModal(); });
    m.send.addEventListener('click', function () {
      var text = String(m.ta.value || '').replace(/\s+$/, '');
      var slug = (card && card.getAttribute('data-bp-article')) || '';
      var subj = '[CBC INTELLIGENCE] ' + (slug ? slug + ' ' : '') + 'reader suggestion';
      var body = (text || '(no text)') + '\n\n— Article: ' + (W.location.href.split('#')[0]);
      m.note.textContent = 'Check that your mail app opened — ' + m.mail;
      W.location.href = 'mailto:' + m.mail + '?subject=' + encodeURIComponent(subj) + '&body=' + encodeURIComponent(body);
    });
    m.scrim.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.preventDefault(); closeModal(); return; }
      if (e.key === 'Tab') {
        var f = [].slice.call(m.box.querySelectorAll('button,textarea')).filter(function (n) { return !n.disabled; });
        if (!f.length) return;
        var first = f[0], last = f[f.length - 1];
        if (e.shiftKey && D.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && D.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
    D.addEventListener('keydown', escClose);

    W.requestAnimationFrame(function () {
      W.requestAnimationFrame(function () {
        m.scrim.classList.add('is-on');
        try { m.ta.focus({ preventScroll: true }); } catch (e) {}
      });
    });
  }
  function escClose(e) { if (e.key === 'Escape' && modal) { closeModal(); } }

  /* ── 카드 와이어링 ───────────────────────────────────────────────────── */
  function wire(card) {
    var btn = card.querySelector('[data-bp-open]');
    if (!btn) return;
    btn.addEventListener('click', function () {
      if (openReaderPanel()) return;
      openModal(card, btn);
    });
  }

  function boot() {
    var cards = [].slice.call(D.querySelectorAll('[data-bp-end]'));
    if (!cards.length) return;
    cards.forEach(function (card) {
      wire(card);
      if (reduce) { startCard(card); return; }
      if (!('IntersectionObserver' in W)) { W.setTimeout(function () { startCard(card); }, 300); return; }
      var io = new W.IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) { io.unobserve(card); startCard(card); }
        });
      }, { threshold: 0.28 });
      io.observe(card);
    });
  }

  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', boot);
  else boot();

  W.CBCBlackPenEnding = { version: '1.0.0', text: TEXT, start: startCard, openModal: openModal };
})();
