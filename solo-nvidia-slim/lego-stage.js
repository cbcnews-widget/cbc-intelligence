/* ==========================================================================
   CBC INTELLIGENCE · 6층 레고 무대 엔진 v1.1 (lego-stage.js)
   사용: <div data-lego-stage data-manifest="stage_manifest.json"></div>
        <script src="lego-stage.js"></script>
   큐시트(stage_manifest.json) 하나로 N층(기본 6층) 무대를 조립한다.
   · 스크롤 크로스페이드(한 방향 디졸브 · 영상 역재생/왕복 없음)
   · 시대 공기 스위치 4종(1965 흑백 / 1983 리소그래프 3색 / 2026 리소그래프 4색 / Easy|▶aha 굵은 잉크 만화)
   · 내레이션 카드 · Easy | ▶ aha 캡슐(배경 연동 다크/화이트) · 54px 상단 1줄 바
   · 선택형 블록: sticky_reveal_frame(고정 사물 속 증거 팝업) · sfx_callout(의성어 톡)
   · 선택형 영상 슬롯: layer.video + poster(자동재생 실패·저전력 시 정지 판화로 폴백)
   · [v1.1] 블록·카드 층 게이팅: 자기 층이 활성층(Math.round(pos))일 때만 표시(opacity 0 + visibility hidden + pointer-events none).
     블록 진행률 q는 활성 구간 [li-0.5, li+0.5](마지막 층은 [li-0.5, li]) 안에서만 0→1로 오른다 — 앞 층 위에 미리 뜨지 않는다.
   외부 요청 0 · 의존성 0.
   ========================================================================== */
(function () {
  'use strict';

  var VERSION = '1.1.0';
  var ERA_STORAGE_KEY = 'cbc_lego_stage_era';

  var EMBLEM_SVG =
    '<svg class="ls-em" viewBox="0 0 48 48" aria-hidden="true" focusable="false">' +
      '<defs>' +
        '<linearGradient id="lsEmG" x1="5" y1="4" x2="43" y2="44" gradientUnits="userSpaceOnUse">' +
          '<stop offset="0" stop-color="#F9E8B4"/><stop offset=".5" stop-color="#D8B061"/><stop offset="1" stop-color="#9B7A39"/>' +
        '</linearGradient>' +
        '<radialGradient id="lsEmC" cx="50%" cy="50%" r="50%">' +
          '<stop offset="0" stop-color="#FFF4CC" stop-opacity=".95"/><stop offset=".45" stop-color="#F0CE7A" stop-opacity=".55"/><stop offset="1" stop-color="#E6C775" stop-opacity="0"/>' +
        '</radialGradient>' +
      '</defs>' +
      '<g fill="none" stroke="url(#lsEmG)" stroke-linecap="round" stroke-linejoin="round">' +
        '<path d="M39.25 37.25A20.2 20.2 0 1 1 42.31 15.46" stroke-width="3"/>' +
        '<path d="M38.61 31.45A16.4 16.4 0 1 1 35.18 12.01" stroke-width="2.5" stroke-opacity=".96"/>' +
        '<path d="M36.57 26.90A12.9 12.9 0 1 1 28.62 11.96" stroke-width="2" stroke-opacity=".9"/>' +
        '<path d="M33.79 23.66A9.8 9.8 0 1 1 24.00 14.20" stroke-width="1.65" stroke-opacity=".86"/>' +
        '<path d="M30.69 21.95A7 7 0 1 1 21.49 17.46" stroke-width="1.3" stroke-opacity=".8"/>' +
        '<path d="M27.90 21.56A4.6 4.6 0 1 1 20.92 20.58" stroke-width="1.05" stroke-opacity=".72"/>' +
      '</g>' +
      '<circle cx="24" cy="24" r="5.6" fill="url(#lsEmC)"/>' +
      '<path d="M24 20.1 27.4 24 24 27.9 20.6 24Z" fill="#FFEFB8"/>' +
      '<path d="M24 20.1V27.9M20.6 24H27.4" stroke="#C69A45" stroke-width=".55" fill="none"/>' +
    '</svg>';

  /* 같은 문서에 엠블럼이 여러 번 들어가도 id 가 겹치지 않도록 접미사별 SVG */
  function emblemSvg(suffix) {
    var s = suffix || '';
    return EMBLEM_SVG.split('lsEmG').join('lsEmG' + s).split('lsEmC').join('lsEmC' + s);
  }

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function join(base, p) {
    if (!p) return p;
    if (/^(https?:)?\/\//.test(p) || p.charAt(0) === '/') return p;
    if (!base) return p;
    return base.replace(/\/+$/, '') + '/' + p.replace(/^\/+/, '');
  }

  function h(tag, props, children) {
    var e = document.createElement(tag);
    if (props) {
      for (var k in props) {
        if (!Object.prototype.hasOwnProperty.call(props, k)) continue;
        var v = props[k];
        if (v === null || v === undefined || v === false) continue;
        if (k === 'class') e.className = v;
        else if (k === 'text') e.textContent = v;
        else if (k === 'html') e.innerHTML = v;
        else if (k.slice(0, 2) === 'on' && typeof v === 'function') e.addEventListener(k.slice(2), v);
        else e.setAttribute(k, v === true ? '' : v);
      }
    }
    if (children) {
      (Array.isArray(children) ? children : [children]).forEach(function (c) {
        if (c === null || c === undefined || c === false) return;
        e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
      });
    }
    return e;
  }

  function prefersReduced() {
    try { return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
  }

  /* ======================================================================
     mount(root, manifest, base)
     ====================================================================== */
  function mount(root, manifest, base) {
    if (!manifest || !manifest.layers || !manifest.layers.length) {
      throw new Error('stage_manifest.json 에 layers 가 없습니다.');
    }
    base = base || '';
    var layers = manifest.layers;
    var n = layers.length;
    var eras = manifest.eras || [];
    var opt = manifest.options || {};

    root.textContent = '';
    root.classList.add('ls');
    root.style.setProperty('--ls-n', n);
    root.setAttribute('role', 'region');
    root.setAttribute('aria-label', manifest.title || 'CBC INTELLIGENCE 레고 무대');

    /* ---- era 초기값 ---- */
    var eraId = manifest.defaultEra || (eras[0] && eras[0].id) || '2026';
    try {
      var savedEra = window.localStorage.getItem(ERA_STORAGE_KEY);
      if (savedEra && eras.some(function (e) { return e.id === savedEra; })) eraId = savedEra;
    } catch (e) { /* storage 무시 */ }
    root.setAttribute('data-era', eraId);

    var state = { active: -1, pos: 0, p: 0, raf: 0 };

    /* ---- sticky 무대 ---- */
    var sticky = h('div', { class: 'ls-sticky' });
    var media = h('div', { class: 'ls-media' });

    var layerEls = [], stillEls = [], videos = [];

    layers.forEach(function (L, i) {
      var img = h('img', {
        class: 'ls-still',
        src: join(base, L.image),
        alt: L.alt || '',
        width: L.width || 1344,
        height: L.height || 756,
        draggable: 'false',
        decoding: 'async'
      });
      img.loading = 'eager';
      if (i === 0) img.setAttribute('fetchpriority', 'high');

      var wrap = h('div', { class: 'ls-layer' + (i === 0 ? ' is-first' : ''), 'data-i': i }, [img]);
      media.appendChild(wrap);
      layerEls.push(wrap);
      stillEls.push(img);

      /* ---- 선택형 영상 슬롯: layer.video + poster ---- */
      if (L.video && opt.videoSlot !== false) {
        setupVideoSlot(L, wrap);
      }
    });

    function setupVideoSlot(L, wrap) {
      var src = typeof L.video === 'string' ? L.video : L.video.src;
      if (!src) return;
      var poster = (typeof L.video === 'object' && L.video.poster) || L.poster || L.image;

      /* 모바일 저전력 · 데이터 절약 · 모션 최소화 → 영상 생략하고 정지 판화(포스터)만 */
      var conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
      var saveData = !!(conn && (conn.saveData || conn.effectiveType === 'slow-2g' || conn.effectiveType === '2g'));
      var lowPower = (typeof navigator.hardwareConcurrency === 'number' && navigator.hardwareConcurrency <= 2 && window.innerWidth <= 820);
      if (prefersReduced() || saveData || lowPower) {
        stillEls[stillEls.length - 1].setAttribute('data-video-skipped', '1');
        return;
      }

      var v = document.createElement('video');
      v.className = 'ls-video';
      v.muted = true;
      v.defaultMuted = true;
      v.playsInline = true;
      v.autoplay = true;
      v.loop = true;
      v.preload = 'metadata';
      v.setAttribute('muted', '');
      v.setAttribute('playsinline', '');
      v.setAttribute('aria-hidden', 'true');
      v.setAttribute('tabindex', '-1');
      v.poster = join(base, poster);
      v.src = join(base, src);
      v.disablePictureInPicture = true;

      var rec = { el: v, wrap: wrap, layerEl: wrap, wantPlay: false, pending: false, dead: false };
      wrap.classList.add('has-video');
      wrap.appendChild(v);
      videos[wrap.getAttribute('data-i')] = rec;

      function giveUp() {
        if (rec.dead) return;
        rec.dead = true;
        rec.wantPlay = false;
        try { v.pause(); } catch (e) {}
        rec.wrap.classList.remove('has-video');
        v.removeAttribute('src');
        try { v.load(); } catch (e) {}
      }

      v.addEventListener('loadeddata', function () {
        v.classList.add('is-ready');
        if (rec.wantPlay) tryPlay();
      });
      v.addEventListener('canplay', function () {
        v.classList.add('is-ready');
        if (rec.wantPlay) tryPlay();
      });
      v.addEventListener('error', giveUp);

      /* 자동재생 실패 → 포스터 정지 판화로 자연 폴백 */
      function tryPlay() {
        if (rec.dead) return;
        if (v.readyState < 2) { rec.pending = true; return; }
        rec.pending = false;
        var pr = v.play();
        if (pr && typeof pr.catch === 'function') {
          pr.catch(function () { giveUp(); });
        }
      }
      rec.tryPlay = tryPlay;

      /* 4초 안에 첫 프레임이 준비되지 않으면 포스터로 폴백 */
      window.setTimeout(function () {
        if (!rec.dead && !v.classList.contains('is-ready')) giveUp();
      }, 4000);
    }

    /* ---- 시대 공기 그레이드 + 종이 그레인 + 비네트 + 만화 칸 프레임 ---- */
    media.appendChild(h('div', { class: 'ls-grade', 'aria-hidden': 'true' }));
    media.appendChild(h('div', { class: 'ls-grain', 'aria-hidden': 'true' }));
    media.appendChild(h('div', { class: 'ls-vignette', 'aria-hidden': 'true' }));
    media.appendChild(h('div', { class: 'ls-frame', 'aria-hidden': 'true' }));
    sticky.appendChild(media);

    /* ---- 54px 상단 1줄 바 ---- */
    var brand = h('a', { class: 'ls-brand', href: 'https://cbcintelligence.com/', 'aria-label': 'CBC INTELLIGENCE' });
    brand.innerHTML = emblemSvg('');
    brand.appendChild(h('span', { class: 'ls-bn', text: 'CBC INTELLIGENCE' }));

    var navBtns = [];
    var nav = h('nav', { class: 'ls-nav', 'aria-label': '층 이동' });
    layers.forEach(function (L, i) {
      var b = h('button', { type: 'button', class: 'ls-nav-btn', 'data-i': i }, [
        h('b', { text: L.id || ('L' + (i + 1)) }),
        h('span', { text: L.nav || L.name || '' })
      ]);
      b.addEventListener('click', function () { goTo(i); });
      nav.appendChild(b);
      navBtns.push(b);
    });

    var eraTag = h('span', { class: 'ls-era-tag', 'aria-live': 'polite' });
    var countB = h('b', { text: '01' });
    var countI = h('i', { text: '/ ' + pad2(n) });
    var countEm = h('em', { text: '' });
    var count = h('span', { class: 'ls-count' }, [countB, countI, countEm]);

    var bar = h('header', { class: 'ls-bar' }, [brand, nav, eraTag, count]);
    sticky.appendChild(bar);

    var progressBar = h('i');
    sticky.appendChild(h('div', { class: 'ls-progress', 'aria-hidden': 'true' }, [progressBar]));

    /* ---- 우측 층 레일 ---- */
    var railBtns = [];
    var rail = h('ol', { class: 'ls-rail', 'aria-label': '층 바로가기' });
    layers.forEach(function (L, i) {
      var b = h('button', { type: 'button', 'aria-label': (L.id || ('L' + (i + 1))) + ' ' + (L.nav || L.name || '') });
      b.addEventListener('click', function () { goTo(i); });
      rail.appendChild(h('li', null, [b]));
      railBtns.push(b);
    });
    sticky.appendChild(rail);

    /* ---- 내레이션 카드 ---- */
    var cards = [];
    var cardsWrap = h('div', { class: 'ls-cards' });
    layers.forEach(function (L, i) {
      var art = h('article', { class: 'ls-card', 'data-i': i });
      if (L.kicker) art.appendChild(h('p', { class: 'ls-k', text: L.kicker }));
      art.appendChild(h('h2', { text: L.title || '' }));
      (L.lines || []).forEach(function (t) { art.appendChild(h('p', { class: 'ls-l', text: t })); });
      cardsWrap.appendChild(art);
      cards.push(art);
    });
    sticky.appendChild(cardsWrap);

    /* ---- 선택형 블록(sticky_reveal_frame · sfx_callout) ---- */
    var blocks = [];
    var blocksWrap = h('div', { class: 'ls-blocks' });
    layers.forEach(function (L, i) {
      (L.blocks || []).forEach(function (B) {
        if (!B || !B.type) return;
        if (B.type === 'sticky_reveal_frame' && opt.stickyRevealFrame !== false) {
          blocks.push(buildRevealFrame(B, i));
        } else if (B.type === 'sfx_callout' && opt.sfxCallout !== false) {
          blocks.push(buildSfx(B, i));
        }
      });
    });
    sticky.appendChild(blocksWrap);

    function buildRevealFrame(B, layerIndex) {
      var inner = h('div', { class: 'ls-srf-in' });
      var top = h('div', { class: 'ls-srf-top' }, [h('i'), h('span', { text: B.label || '' })]);
      var screen = h('div', { class: 'ls-srf-screen' });
      if (B.title) screen.appendChild(h('p', { class: 'ls-srf-h', text: B.title }));

      var rows = [];
      (B.reveals || []).forEach(function (r) {
        var row = h('div', { class: 'ls-srf-row' });
        if (r.k) row.appendChild(h('span', { class: 'ls-srf-k', text: r.k }));
        if (r.t) row.appendChild(h('p', { class: 'ls-srf-t', text: r.t }));
        if (r.img) {
          var im = h('img', { src: join(base, r.img), alt: r.alt || '', loading: 'lazy', decoding: 'async', draggable: 'false' });
          im.style.cssText = 'display:block;width:100%;height:auto;border-radius:6px;margin-top:6px';
          row.appendChild(im);
        }
        if (r.video) {
          var vsrc = typeof r.video === 'string' ? r.video : r.video.src;
          var vv = document.createElement('video');
          vv.className = 'ls-video'; vv.muted = true; vv.playsInline = true; vv.loop = true; vv.autoplay = true;
          vv.preload = 'metadata'; vv.setAttribute('muted', ''); vv.setAttribute('playsinline', ''); vv.setAttribute('aria-hidden', 'true');
          vv.poster = join(base, (typeof r.video === 'object' && r.video.poster) || r.poster || '');
          vv.src = join(base, vsrc);
          vv.style.cssText = 'display:block;width:100%;height:auto;border-radius:6px;margin-top:6px';
          row.appendChild(vv);
        }
        screen.appendChild(row);
        rows.push({ el: row, at: typeof r.at === 'number' ? r.at : 0 });
      });

      var barEl = h('i');
      screen.appendChild(h('div', { class: 'ls-srf-bar' }, [barEl]));

      var frame = h('div', { class: 'ls-srf-frame' }, [top, screen]);
      inner.appendChild(frame);

      var el = h('div', { class: 'ls-srf' + (B.frame === 'paper' ? ' is-paper' : ''), 'data-layer': layerIndex, 'aria-hidden': 'true' }, [inner]);
      blocksWrap.appendChild(el);
      return { kind: 'srf', el: el, inner: inner, rows: rows, bar: barEl, layer: layerIndex };
    }

    function buildSfx(B, layerIndex) {
      var el = h('div', { class: 'ls-sfx', 'data-layer': layerIndex, 'data-pos': B.pos || 'tr', 'aria-hidden': 'true' });
      if (B.sub) el.appendChild(h('span', { class: 'ls-sfx-sub', text: B.sub }));
      el.appendChild(h('span', { class: 'ls-sfx-t', text: B.text || '' }));
      blocksWrap.appendChild(el);
      return { kind: 'sfx', el: el, layer: layerIndex, at: typeof B.at === 'number' ? B.at : 0.4 };
    }

    /* ---- 하단 도크: 시대 공기 스위치 + Easy | ▶ aha 캡슐 ---- */
    var dock = h('div', { class: 'ls-dock', 'data-tone': 'dark' });

    var eraBtns = [];
    var erasWrap = h('div', { class: 'ls-eras', role: 'group', 'aria-label': '시대 공기' });
    if (opt.eraSwitch !== false) {
      eras.forEach(function (E) {
        var b = h('button', {
          type: 'button', class: 'ls-era-btn', 'data-era-id': E.id, 'aria-pressed': 'false',
          title: (E.desc || E.label),
          'aria-label': E.label + (E.desc ? ' — ' + E.desc : '')
        }, [
          h('span', { class: 'ls-e-lg', text: E.label }),
          h('span', { class: 'ls-e-sm', text: E.short || E.label })
        ]);
        b.addEventListener('click', function () { setEra(E.id); });
        erasWrap.appendChild(b);
        eraBtns.push(b);
      });
    }

    var panelId = 'lsAhaPanel-' + Math.random().toString(36).slice(2, 8);
    var ahaBtn = h('button', {
      type: 'button', class: 'ls-aha', 'aria-haspopup': 'dialog', 'aria-expanded': 'false',
      'aria-controls': panelId, 'aria-label': 'Easy aha — 지금 장면 쉬운 해설 열기'
    }, [
      h('span', { class: 'ls-aha-l', text: 'Easy' }),
      h('span', { class: 'ls-aha-sep' }),
      h('span', { class: 'ls-aha-play', text: '▶' }),
      h('span', { class: 'ls-aha-w', text: 'aha' })
    ]);
    if (opt.ahaCapsule !== false) dock.appendChild(erasWrap);
    dock.appendChild(ahaBtn);
    sticky.appendChild(dock);

    /* ---- 우하단 [◎] CBC INTELLIGENCE 워터마크 (전 뷰포트 상시 노출 · 이미지에도 각인) ---- */
    var wm = h('div', { class: 'ls-wm', 'aria-hidden': 'true' });
    wm.innerHTML = emblemSvg('W');
    wm.appendChild(h('span', { text: 'CBC INTELLIGENCE' }));
    sticky.appendChild(wm);

    var panel = h('section', {
      class: 'ls-aha-panel', id: panelId, role: 'dialog', 'aria-label': 'Easy aha — 쉬운 해설'
    });
    panel.hidden = true;
    sticky.appendChild(panel);

    root.appendChild(sticky);

    /* ====================================================================
       상태 반영
       ==================================================================== */
    function setEra(id) {
      var E = null;
      for (var i = 0; i < eras.length; i++) if (eras[i].id === id) E = eras[i];
      if (!E) return;
      root.setAttribute('data-era', id);
      eraBtns.forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-era-id') === id ? 'true' : 'false'); });
      eraTag.textContent = 'ERA · ' + E.label;
      eraTag.title = E.desc || '';
      try { window.localStorage.setItem(ERA_STORAGE_KEY, id); } catch (e) {}
    }

    function setActive(i) {
      if (state.active === i) return;
      state.active = i;
      var L = layers[i];
      var tone = L.tone === 'light' ? 'light' : 'dark';
      root.setAttribute('data-tone', tone);
      dock.setAttribute('data-tone', tone);
      countB.textContent = pad2(i + 1);
      countEm.textContent = L.nav || L.name || '';
      navBtns.forEach(function (b, k) { b.classList.toggle('is-on', k === i); });
      railBtns.forEach(function (b, k) {
        b.classList.toggle('is-on', k === i);
        if (k === i) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
      });
      cards.forEach(function (c, k) {
        c.classList.toggle('is-on', k === i);
        c.setAttribute('aria-hidden', k === i ? 'false' : 'true');
      });
      renderAha(i);
    }

    function renderAha(i) {
      var L = layers[i] || {};
      var aha = L.aha || {};
      panel.textContent = '';
      var h3Id = panelId + '-h';
      var left = h('div');
      left.appendChild(h('p', { class: 'ls-aha-k', text: 'EASY | ▶ AHA · 황금 3단 설명' }));
      left.appendChild(h('h3', { class: 'ls-aha-h', id: h3Id, text: aha.title || L.title || '' }));
      var xBtn = h('button', { type: 'button', class: 'ls-aha-x', 'aria-label': '닫기', text: '✕' });
      xBtn.addEventListener('click', function () { toggleAha(false); });
      panel.appendChild(h('div', { class: 'ls-aha-head' }, [left, xBtn]));

      var ul = h('ul', { class: 'ls-aha-list' });
      [['① 아하!', aha.one], ['② 살 붙이기', aha.two], ['③ 상세', aha.three]].forEach(function (pair) {
        if (!pair[1]) return;
        ul.appendChild(h('li', null, [h('b', { text: pair[0] }), h('span', { text: pair[1] })]));
      });
      panel.appendChild(ul);
      panel.appendChild(h('p', { class: 'ls-aha-foot', text: (L.id || '') + ' · ' + (L.kicker || L.name || '') + ' · Esc 닫기' }));
      panel.setAttribute('aria-labelledby', h3Id);
    }

    function toggleAha(force) {
      var open = (typeof force === 'boolean') ? force : panel.hidden;
      panel.hidden = !open;
      ahaBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (open) renderAha(Math.max(0, state.active));
    }
    ahaBtn.addEventListener('click', function () { toggleAha(); });

    document.addEventListener('click', function (ev) {
      if (panel.hidden) return;
      if (panel.contains(ev.target) || ahaBtn.contains(ev.target)) return;
      toggleAha(false);
    });
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && !panel.hidden) toggleAha(false);
    });

    function goTo(i) {
      var vh = window.innerHeight || 1;
      var total = root.offsetHeight - vh;
      var top = root.getBoundingClientRect().top + (window.pageYOffset || document.documentElement.scrollTop || 0) +
        (n > 1 ? (i / (n - 1)) * total : 0);
      try {
        window.scrollTo({ top: Math.round(top), behavior: prefersReduced() ? 'auto' : 'smooth' });
      } catch (e) {
        window.scrollTo(0, Math.round(top));
      }
    }

    /* ====================================================================
       스크롤 → 크로스페이드(한 방향 디졸브) 계산
       ==================================================================== */
    function syncVideo(i, opacity) {
      var rec = videos[i];
      if (!rec || rec.dead) return;
      if (opacity > 0.05) {
        if (!rec.wantPlay) { rec.wantPlay = true; if (rec.tryPlay) rec.tryPlay(); }
      } else if (rec.wantPlay) {
        rec.wantPlay = false;
        try { rec.el.pause(); } catch (e) {}
      }
    }

    /* 엄격 표시 게이팅: opacity 0인 요소는 visibility hidden + pointer-events none 으로 완전히 내린다 */
    function setShown(el, on) {
      if (on) {
        if (el.style.visibility !== 'visible') el.style.visibility = 'visible';
        if (el.style.pointerEvents) el.style.pointerEvents = '';
      } else {
        if (el.style.visibility !== 'hidden') el.style.visibility = 'hidden';
        el.style.pointerEvents = 'none';
      }
    }

    function update() {
      state.raf = 0;
      var vh = window.innerHeight || 1;
      var rect = root.getBoundingClientRect();
      var total = root.offsetHeight - vh;
      var p = total > 0 ? clamp(-rect.top / total, 0, 1) : 0;
      var pos = p * (n - 1);
      state.p = p;
      state.pos = pos;
      var active = clamp(Math.round(pos), 0, n - 1);

      progressBar.style.transform = 'scaleX(' + p.toFixed(4) + ')';

      var FADE = 0.34; /* 경계 크로스페이드 반폭 (스텝 단위) */
      for (var i = 0; i < n; i++) {
        var d = Math.abs(pos - i);
        var o = clamp((0.5 + FADE - d) / (2 * FADE), 0, 1);
        layerEls[i].style.opacity = o.toFixed(3);

        /* 스크롤 연동 미세 정착 줌 (한 방향 · 왕복 없음) */
        var z = 1.055 - 0.055 * clamp(1 - d, 0, 1);
        layerEls[i].style.transform = 'scale(' + z.toFixed(4) + ')';

        /* 카드도 활성층 것만 — 앞/뒤 층 카드가 크로스페이드 중에 겹쳐 읽히지 않는다 */
        var co = (i === active) ? clamp(1 - (d - 0.05) / 0.24, 0, 1) : 0;
        cards[i].style.opacity = co.toFixed(3);
        cards[i].style.transform = 'translateY(' + (d * 26).toFixed(1) + 'px)';
        setShown(cards[i], co > 0.001);

        syncVideo(i, o);
      }

      /* 선택형 블록 — 자기 층이 활성층일 때만. 진행률 q 는 활성 구간 안에서만 0→1. */
      for (var b = 0; b < blocks.length; b++) {
        var B = blocks[b];
        var li = B.layer;
        var last = (li === n - 1);
        var winLen = last ? 0.5 : 1.0;                 /* 마지막 층은 pos 최대가 li 이므로 활성 구간이 절반 */
        var q = clamp((pos - (li - 0.5)) / winLen, 0, 1);
        var on = (active === li);
        if (B.kind === 'srf') {
          var fin = clamp(q / 0.10, 0, 1);
          var fout = last ? 1 : clamp((1 - q) / 0.10, 0, 1);
          var sop = on ? fin * fout : 0;
          B.el.style.opacity = sop.toFixed(3);
          setShown(B.el, sop > 0.001);
          B.inner.style.setProperty('--ls-srf-y', (8 + (1 - fin) * 18).toFixed(1) + 'px');
          for (var r = 0; r < B.rows.length; r++) {
            var row = B.rows[r];
            var ro = on ? clamp((q - row.at) / 0.14, 0, 1) : 0;
            row.el.style.opacity = ro.toFixed(3);
            row.el.style.transform = 'translateY(' + ((1 - ro) * 10).toFixed(1) + 'px)';
            setShown(row.el, ro > 0.001);
          }
          B.bar.style.transform = 'scaleX(' + q.toFixed(4) + ')';
        } else if (B.kind === 'sfx') {
          var inA = B.at, inB = B.at + 0.08;
          var outB = Math.min(B.at + 0.34, 1), outA = outB - 0.10;
          var rise = clamp((q - inA) / (inB - inA), 0, 1);
          var fall = clamp((outB - q) / (outB - outA), 0, 1);
          var sx = on ? rise * fall : 0;
          B.el.style.opacity = sx.toFixed(3);
          setShown(B.el, sx > 0.001);
          B.el.style.setProperty('--ls-sfx-s', (0.90 + 0.10 * rise).toFixed(3));
        }
      }

      setActive(active);
    }

    function onScroll() {
      if (!state.raf) state.raf = window.requestAnimationFrame(update);
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    window.addEventListener('orientationchange', onScroll);

    /* 초기 시대 버튼 상태 */
    setEra(eraId);
    update();
    setActive(clamp(Math.round(state.pos), 0, n - 1));

    root.__lsApi = {
      goTo: goTo,
      setEra: setEra,
      setActive: setActive,
      update: update
    };
  }

  /* ======================================================================
     자동 부트 & 공개 API
     ====================================================================== */
  function boot() {
    var nodes = document.querySelectorAll('[data-lego-stage]');
    Array.prototype.forEach.call(nodes, function (node) {
      if (node.__lsMounted) return;
      node.__lsMounted = true;
      var url = node.getAttribute('data-manifest') || 'stage_manifest.json';
      var base = node.getAttribute('data-base') || '';
      fetch(url, { cache: 'no-cache' })
        .then(function (r) {
          if (!r.ok) throw new Error('HTTP ' + r.status);
          return r.json();
        })
        .then(function (manifest) { mount(node, manifest, base); })
        .catch(function (err) {
          node.textContent = '';
          var p = document.createElement('p');
          p.style.cssText = 'margin:0;padding:24px;color:#E6C775;font-family:sans-serif;font-size:14px;line-height:1.6';
          p.textContent = '무대 큐시트를 불러오지 못했습니다. 로컬 서버로 열거나 배포 주소에서 확인해 주세요. (' + err.message + ')';
          node.appendChild(p);
        });
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  window.CbcLegoStage = {
    version: VERSION,
    mount: mount,
    refresh: boot
  };
})();
