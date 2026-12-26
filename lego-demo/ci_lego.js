/* ============================================================
   CBC INTELLIGENCE · LEGO v1 공용 모듈 엔진 (ci_lego.js)
   의존성 0 · 외부 요청 0 · ES5 스타일 · 전역 window.CI_LEGO
   모듈: ① ▶ 15초 아하!(RECAP PLAY) ② 🎬 PHOTO STORY REEL
        ③ 📖 DEPTH FOLD ④ ⚖️ SPLIT-SYNC DUAL + 15초 생애 필름
        ⑤ [가- 가 가+] ⑥ 💡 원클릭 반응 바
   ============================================================ */
(function () {
  'use strict';
  var D = document, W = window;
  function q(s, c) { return (c || D).querySelector(s); }
  function qa(s, c) { return Array.prototype.slice.call((c || D).querySelectorAll(s)); }
  function on(el, ev, fn) { if (el) el.addEventListener(ev, fn); }
  function parse(txt) { try { return JSON.parse(txt); } catch (e) { return null; } }

  /* ================= ①+② 극장(시네마 오버레이) ================= */
  var TH = (function () {
    var el = null, r = {}, st = { items: [], i: 0, speed: 1, sp: 0, dur: 2500, playing: false, elapsed: 0, last: 0, raf: 0, open: false, finished: false, opener: null };
    /* 배속 순환: 1x(2.5초) → 0.5x(5초) → 0.25x(10초) → 1x · 느리게·여유롭게 보기 중심 */
    var SPEEDS = [1, 0.5, 0.25];
    function speedLabel(v) { return v + 'x'; }
    function speedAria(v) { return '재생 속도 ' + v + '배 · 누르면 ' + SPEEDS[(SPEEDS.indexOf(v) + 1) % SPEEDS.length] + '배'; }

    function build() {
      el = D.createElement('div');
      el.className = 'lg-th';
      el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
      el.setAttribute('aria-hidden', 'true'); el.setAttribute('aria-label', '시네마 요약 재생기');
      el.innerHTML =
        '<div class="lg-th-in">' +
          '<div class="lg-th-top"><span class="lg-th-kind" data-th-kind></span><span class="lg-th-count" data-th-count></span>' +
            '<button type="button" class="lg-th-x" data-th-close aria-label="닫기 (Esc)">✕</button></div>' +
          '<div class="lg-th-stage">' +
            '<figure class="lg-th-fig"><img data-th-img alt="" width="1344" height="756"></figure>' +
            '<div class="lg-th-txt">' +
              '<span class="lg-th-yr" data-th-yr></span>' +
              '<p class="lg-th-line" data-th-line></p>' +
              '<div class="lg-th-num" data-th-num><b data-th-b></b><span data-th-s></span></div>' +
              '<p class="lg-th-cap" data-th-cap></p>' +
              '<p class="lg-th-hint">← → 이동 · Space 일시정지 · Esc 닫기</p>' +
            '</div>' +
          '</div>' +
          '<div class="lg-th-prog"><i data-th-bar></i></div>' +
          '<div class="lg-th-ctrl">' +
            '<button type="button" class="lg-th-btn" data-th-prev aria-label="이전 화면">◀</button>' +
            '<button type="button" class="lg-th-btn is-main" data-th-toggle aria-label="일시정지">⏸</button>' +
            '<button type="button" class="lg-th-btn" data-th-next aria-label="다음 화면">▶</button>' +
            '<button type="button" class="lg-th-btn is-speed" data-th-speed data-speed="1" aria-label="재생 속도 1배 · 누르면 0.5배">1x</button>' +
          '</div>' +
        '</div>';
      D.body.appendChild(el);
      r.kind = q('[data-th-kind]', el); r.cnt = q('[data-th-count]', el); r.close = q('[data-th-close]', el);
      r.img = q('[data-th-img]', el); r.yr = q('[data-th-yr]', el); r.line = q('[data-th-line]', el);
      r.num = q('[data-th-num]', el); r.b = q('[data-th-b]', el); r.s = q('[data-th-s]', el);
      r.cap = q('[data-th-cap]', el); r.bar = q('[data-th-bar]', el);
      r.prev = q('[data-th-prev]', el); r.next = q('[data-th-next]', el);
      r.toggle = q('[data-th-toggle]', el); r.speed = q('[data-th-speed]', el);

      on(r.close, 'click', close);
      on(r.prev, 'click', function () { go(-1); });
      on(r.next, 'click', function () { go(1); });
      on(r.toggle, 'click', toggle);
      on(r.speed, 'click', function () {
        st.sp = (st.sp + 1) % SPEEDS.length;
        st.speed = SPEEDS[st.sp];
        r.speed.textContent = speedLabel(st.speed);
        r.speed.setAttribute('data-speed', String(st.speed));
        r.speed.setAttribute('aria-label', speedAria(st.speed));
      });
      on(el, 'keydown', function (e) { // 간단한 포커스 트랩
        if (e.key !== 'Tab') return;
        var f = qa('button', el), first = f[0], last = f[f.length - 1];
        if (e.shiftKey && D.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && D.activeElement === last) { e.preventDefault(); first.focus(); }
      });
    }

    function render() {
      var it = st.items[st.i] || {};
      r.img.src = it.img || ''; r.img.alt = it.alt || it.line || '';
      r.yr.textContent = it.yr || ''; r.yr.hidden = !it.yr;
      r.line.textContent = it.line || ''; r.line.hidden = !it.line;
      if (it.num) { r.num.hidden = false; r.b.textContent = it.num; r.s.textContent = it.lab || ''; r.s.hidden = !it.lab; }
      else r.num.hidden = true;
      r.cap.textContent = it.cap || ''; r.cap.hidden = !it.cap;
      r.cnt.textContent = (st.i + 1) + ' / ' + st.items.length;
      r.bar.style.transform = 'scaleX(0)';
    }

    function loop(ts) {
      if (!st.playing) return;
      if (!st.last) st.last = ts;
      st.elapsed += (ts - st.last) * st.speed; st.last = ts;
      var p = st.elapsed / st.dur;
      if (p >= 1) {
        if (st.i < st.items.length - 1) { st.i++; st.elapsed = 0; st.last = ts; render(); }
        else { st.elapsed = st.dur; r.bar.style.transform = 'scaleX(1)'; st.playing = false; st.finished = true; r.toggle.textContent = '↻'; r.toggle.setAttribute('aria-label', '처음부터 다시 보기'); return; }
      } else r.bar.style.transform = 'scaleX(' + p + ')';
      st.raf = W.requestAnimationFrame(loop);
    }

    function toggle() {
      if (st.playing) {
        st.playing = false; W.cancelAnimationFrame(st.raf);
        r.toggle.textContent = '▶'; r.toggle.setAttribute('aria-label', '재생');
      } else {
        if (st.finished) { st.i = 0; st.elapsed = 0; st.finished = false; render(); }
        st.playing = true; st.last = 0;
        r.toggle.textContent = '⏸'; r.toggle.setAttribute('aria-label', '일시정지');
        st.raf = W.requestAnimationFrame(loop);
      }
    }

    function go(d) {
      var n = st.items.length; if (!n) return;
      st.i = (st.i + d + n) % n; st.elapsed = 0; st.finished = false; render();
      if (st.playing) st.last = 0; else { r.toggle.textContent = '▶'; r.toggle.setAttribute('aria-label', '재생'); }
    }

    function open(items, opts) {
      if (!el) build();
      opts = opts || {};
      if (!items || !items.length) return;
      st.items = items; st.i = 0; st.speed = 1; st.sp = 0; st.dur = opts.dur || 2500; st.elapsed = 0; st.finished = false; st.last = 0;
      r.kind.textContent = opts.kind || '▶ 15초 아하!';
      r.speed.textContent = '1x'; r.speed.setAttribute('data-speed', '1'); r.speed.setAttribute('aria-label', speedAria(1));
      r.toggle.textContent = '⏸'; r.toggle.setAttribute('aria-label', '일시정지');
      st.opener = D.activeElement;
      render();
      el.classList.add('is-open'); el.setAttribute('aria-hidden', 'false'); D.body.classList.add('lg-lock');
      st.open = true; st.playing = true;
      st.raf = W.requestAnimationFrame(loop);
      W.setTimeout(function () { try { r.toggle.focus({ preventScroll: true }); } catch (e) { r.toggle.focus(); } }, 60);
    }

    function close() {
      if (!st.open) return;
      st.open = false; st.playing = false; W.cancelAnimationFrame(st.raf);
      el.classList.remove('is-open'); el.setAttribute('aria-hidden', 'true'); D.body.classList.remove('lg-lock');
      if (st.opener && st.opener.focus) { try { st.opener.focus({ preventScroll: true }); } catch (e) { st.opener.focus(); } }
    }

    function key(e) {
      if (!st.open) return;
      if (e.key === 'Escape') { e.preventDefault(); close(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
      else if (e.key === ' ' || e.key === 'Spacebar') { e.preventDefault(); toggle(); }
    }

    return { open: open, close: close, key: key, isOpen: function () { return st.open; }, speed: function () { return st.speed; }, dur: function () { return st.dur; } };
  })();

  /* ================= ③ 📖 DEPTH FOLD ================= */
  function initFolds() {
    qa('details.lg-fold').forEach(function (d) {
      var sum = q('summary', d), body = q('.lg-fold-body', d);
      if (!sum || !body) return;
      sum.setAttribute('aria-expanded', d.open ? 'true' : 'false');
      on(sum, 'click', function (e) {
        e.preventDefault();
        if (d._busy) return;
        d._busy = true;
        var done = function () { d._busy = false; body.removeEventListener('transitionend', te); };
        function te(ev) { if (ev.target !== body || ev.propertyName !== 'height') return; done(); }
        body.addEventListener('transitionend', te);
        if (!d.open) {
          d.open = true; sum.setAttribute('aria-expanded', 'true');
          var h = body.scrollHeight;
          body.style.height = '0px'; void body.offsetHeight;
          W.requestAnimationFrame(function () { body.style.height = h + 'px'; });
          W.setTimeout(function () { if (d._busy) { done(); body.style.height = 'auto'; } }, 460);
        } else {
          body.style.height = body.scrollHeight + 'px'; void body.offsetHeight;
          W.requestAnimationFrame(function () { body.style.height = '0px'; });
          var fin = function () { d.open = false; sum.setAttribute('aria-expanded', 'false'); body.style.height = ''; done(); };
          body.addEventListener('transitionend', function te2(ev) { if (ev.target !== body || ev.propertyName !== 'height') return; body.removeEventListener('transitionend', te2); fin(); });
          W.setTimeout(function () { if (d._busy) fin(); }, 460);
        }
      });
    });
  }

  /* ================= ④ ⚖️ SPLIT-SYNC DUAL + 생애 필름 ================= */
  function Mini(root) {
    var dataEl = q('.lg-mini-data', root);
    var items = dataEl ? parse(dataEl.textContent) : null;
    this.root = root; this.items = items || []; this.n = this.items.length;
    this.i = 0; this.playing = false; this.finished = false; this.elapsed = 0; this.last = 0; this.iv = 0; this.dur = 3000;
    this.el = {
      yr: q('[data-mini-yr]', root), line: q('[data-mini-line]', root), num: q('[data-mini-num]', root),
      lab: q('[data-mini-lab]', root), cnt: q('[data-mini-count]', root), bar: q('[data-mini-bar]', root), play: q('[data-mini-play]', root)
    };
    var self = this;
    on(q('[data-mini-prev]', root), 'click', function () { self.step(-1); });
    on(q('[data-mini-next]', root), 'click', function () { self.step(1); });
    on(this.el.play, 'click', function () { if (self.playing) self.pause(); else self.play(); });
    if (this.n) this.render();
  }
  Mini.prototype.render = function () {
    var it = this.items[this.i] || {}, e = this.el;
    e.yr.textContent = it.yr || ''; e.line.textContent = it.line || '';
    e.num.textContent = it.num || ''; e.lab.textContent = it.lab || '';
    e.cnt.textContent = (this.i + 1) + ' / ' + this.n;
    e.bar.style.transform = 'scaleX(0)';
  };
  Mini.prototype.setLabel = function () {
    var e = this.el.play;
    e.classList.toggle('is-on', this.playing);
    e.textContent = this.playing ? '⏸ 일시정지' : (this.finished ? '↻ 다시 보기' : '▶ 15초 생애 필름');
    e.setAttribute('aria-pressed', this.playing ? 'true' : 'false');
  };
  Mini.prototype.tick = function () {
    if (!this.playing) return;
    var now = (W.performance && W.performance.now ? W.performance.now() : Date.now());
    this.elapsed += now - this.last; this.last = now;
    var p = this.elapsed / this.dur;
    if (p >= 1) {
      if (this.i < this.n - 1) { this.i++; this.elapsed = 0; this.last = now; this.render(); }
      else { this.elapsed = this.dur; this.el.bar.style.transform = 'scaleX(1)'; this.end(); }
    } else this.el.bar.style.transform = 'scaleX(' + p + ')';
  };
  Mini.prototype.play = function () {
    if (!this.n || this.playing) return;
    if (this.finished) { this.i = 0; this.elapsed = 0; this.finished = false; this.render(); }
    this.playing = true; this.last = (W.performance && W.performance.now ? W.performance.now() : Date.now());
    this.setLabel();
    var self = this; this.iv = W.setInterval(function () { self.tick(); }, 60);
    if (this.onState) this.onState();
  };
  Mini.prototype.pause = function () {
    if (!this.playing) return;
    this.playing = false; W.clearInterval(this.iv); this.setLabel();
    if (this.onState) this.onState();
  };
  Mini.prototype.end = function () {
    this.playing = false; this.finished = true; W.clearInterval(this.iv); this.setLabel();
    if (this.onState) this.onState();
  };
  Mini.prototype.step = function (d) {
    if (!this.n) return;
    this.i = (this.i + d + this.n) % this.n; this.elapsed = 0; this.finished = false; this.render();
    if (this.playing) this.last = (W.performance && W.performance.now ? W.performance.now() : Date.now());
    this.setLabel();
    if (this.onState) this.onState();
  };
  Mini.prototype.reset = function () { this.i = 0; this.elapsed = 0; this.finished = false; this.render(); this.setLabel(); };

  function initDuals() {
    qa('[data-lg-dual]').forEach(function (root) {
      var sides = qa('[data-dual-side]', root);
      var minis = sides.map(function (s) { return new Mini(s); });
      var tabs = qa('[data-dual-tab]', root);
      function setMode(m) {
        root.setAttribute('data-mode', m);
        tabs.forEach(function (t) {
          var on_ = t.getAttribute('data-dual-tab') === m;
          t.classList.toggle('is-on', on_); t.setAttribute('aria-pressed', on_ ? 'true' : 'false');
        });
      }
      tabs.forEach(function (t) { on(t, 'click', function () { setMode(t.getAttribute('data-dual-tab')); }); });
      setMode('both');
      var sync = q('[data-dual-sync]', root);
      function refresh() {
        var all = minis.length > 0 && minis.every(function (m) { return m.playing; });
        if (sync) {
          sync.classList.toggle('is-on', all);
          sync.textContent = all ? '⏸ 함께 멈추기' : '⚡ 동시 재생';
          sync.setAttribute('aria-pressed', all ? 'true' : 'false');
        }
      }
      minis.forEach(function (m) { m.onState = refresh; });
      on(sync, 'click', function () {
        var all = minis.every(function (m) { return m.playing; });
        if (all) minis.forEach(function (m) { m.pause(); });
        else {
          if (W.matchMedia && W.matchMedia('(max-width:560px)').matches && root.getAttribute('data-mode') !== 'both') setMode('both');
          minis.forEach(function (m) { m.reset(); m.play(); });
        }
        refresh();
      });
      refresh();
    });
  }

  /* ================= ⑤ [가- / 가 / 가+] ================= */
  function initFs() {
    var rootEl = D.documentElement, btns = qa('[data-lg-fs]');
    if (!btns.length) return;
    function apply(v) {
      if (['1', '2', '3'].indexOf(v) < 0) v = '2';
      rootEl.setAttribute('data-lg-fs', v);
      btns.forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-lg-fs') === v ? 'true' : 'false'); });
      try { W.localStorage.setItem('ci_lego_fs', v); } catch (e) {}
    }
    var cur = null; try { cur = W.localStorage.getItem('ci_lego_fs'); } catch (e) {}
    apply(cur || '2');
    btns.forEach(function (b) { on(b, 'click', function () { apply(b.getAttribute('data-lg-fs')); }); });
  }

  /* ================= ⑥ 💡 원클릭 반응 바 (가짜 숫자 0%) ================= */
  function initReact() {
    qa('[data-lg-react]').forEach(function (box) {
      var key = 'ci_lego_react_' + box.getAttribute('data-lg-react');
      var cur = null; try { cur = parse(W.localStorage.getItem(key) || '{}') || {}; } catch (e) { cur = {}; }
      qa('[data-react]', box).forEach(function (b) {
        var k = b.getAttribute('data-react');
        b.setAttribute('aria-pressed', cur[k] ? 'true' : 'false');
        on(b, 'click', function () {
          cur[k] = !cur[k];
          b.setAttribute('aria-pressed', cur[k] ? 'true' : 'false');
          try { W.localStorage.setItem(key, JSON.stringify(cur)); } catch (e) {}
          /* [v2 무료 백엔드 연동 포인트] v1은 기기 저장만, 집계 숫자 표시 0%.
             fetch('/api/react', {method:'POST', headers:{'Content-Type':'application/json'},
               body: JSON.stringify({article: box.getAttribute('data-lg-react'), key: k, on: !!cur[k]})}) */
          try { box.dispatchEvent(new W.CustomEvent('lg-react-change', { detail: { key: k, on: !!cur[k] } })); } catch (e) {}
        });
      });
    });
  }

  /* ================= 부팅 ================= */
  function init() {
    qa('[data-lg-recap]').forEach(function (b) {
      on(b, 'click', function () {
        var s = q('script[data-lg-recap-data="' + b.getAttribute('data-lg-recap') + '"]');
        var items = s ? parse(s.textContent) : null;
        if (items) TH.open(items, { kind: '▶ 15초 아하! · RECAP PLAY', dur: 2500 });
      });
    });
    qa('[data-lg-reel]').forEach(function (b) {
      on(b, 'click', function () {
        var s = q('script[data-lg-reel-data="' + b.getAttribute('data-lg-reel') + '"]');
        var items = s ? parse(s.textContent) : null;
        if (items) TH.open(items, { kind: '🎬 PHOTO STORY REEL · 사진으로 보는 이야기', dur: 3200 });
      });
    });
    D.addEventListener('keydown', function (e) { TH.key(e); });
    initFolds(); initDuals(); initFs(); initReact();
    D.documentElement.setAttribute('data-lg-ready', '1');
  }

  W.CI_LEGO = { version: '1.0', theater: { open: TH.open, close: TH.close } };
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', init);
  else init();
})();
