/* 리딩노트 UI v3 — 라이트(Silver Blue) · 다크(Navy Mirage) 테마 · 글자 크기 (ln-v3.js)
 * UI v3.2 디자인 묶음의 01·02·03 파일을 실제 사이트 구조에 맞춰 합친 파일이에요. 원본: design/ln-v3-src/ (다시 만들기: scripts/ln-v3-gen.mjs)
 *
 * 넣는 곳: 사용자 화면 HTML 모두의 <head> 맨 위쪽 (셸 index.html 은 ln-theme.js 바로 다음).
 *   <script src="ln-v3.js?v=1"></script>
 * 하는 일
 *  1) 01_ln-ui-v3.css 의 색 변수(--ln-*)와 공통 부품(.ln-card, .ln-btn …)을 이 문서에 넣어요.
 *  2) 옛 색 이름(--bg, --surface, --accent …)을 새 색으로 바꿔요 → 손대지 않은 화면도 한 번에 새 톤.
 *  3) 밝기: 'light' | 'dark' | 'system'(기기 설정, 기본값). 저장 키 ln.theme / 글자 크게 ln.fontLarge.
 *     <html data-v3="light|dark"> 와 html.ln-large 를 붙여요. 첫 그림 전에 붙여서 깜빡임이 없어요.
 *  4) 셸(맨 바깥)에서는 기존 설정(site.v1 의 theme·size)과 각 화면(iframe)에도 같이 맞춰요.
 *     기존 화면들은 지금처럼 'light'/'dark' 만 알아요 → 기기 설정이면 실제로 적용된 쪽을 넘겨요.
 * 쓰는 법 (어느 화면에서든): LNTheme.set('light'|'dark'|'system') · LNTheme.setLarge(true|false) · LNTheme.get()
 *   바뀔 때마다 모든 화면 document 에 'ln:theme' 이벤트가 생겨요 (차트 다시 그리기 등).
 */
(function () {
  'use strict';
  if (window.__lnV3) return; window.__lnV3 = true;
  var CSS = __CSS__;   /* 맨 아래 CSS 원문 (design/ln-v3-src/01_ln-ui-v3.css 에서 바탕 규칙만 빼고 + 옛 색 연결) */
  var KEY = 'ln.theme', KEY_L = 'ln.fontLarge', SITE = 'site.v1';
  var FONT = 'https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css';
  var COLOR = { light: '#003672', dark: '#101827' };   /* 주소창 색 = 상단 네이비 바 색 */
  var mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

  function read(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } }
  function write(k, v) { try { localStorage.setItem(k, v); } catch (e) { } }

  /* 처음 한 번: 예전 설정 옮기기. 어두운 화면을 고른 분은 그대로, 나머지는 기본값 '기기 설정' */
  if (read(KEY, null) == null) {
    var old = null; try { old = JSON.parse(read(SITE, 'null')); } catch (e) { }
    write(KEY, old && old.theme === 'dark' ? 'dark' : 'system');
    if (read(KEY_L, null) == null) write(KEY_L, old && (old.size === 'l' || old.size === 'xl') ? '1' : '0');
  }
  function pref() { var t = read(KEY, 'system'); return t === 'light' || t === 'dark' ? t : 'system'; }
  function large() { return read(KEY_L, '0') === '1'; }
  function eff(t) { t = t || pref(); return t === 'system' ? (mq && mq.matches ? 'dark' : 'light') : t; }

  /* ---------- 한 문서에 칠하기 ---------- */
  function paint(d) {
    if (!d || !d.documentElement) return;
    var r = d.documentElement, e = eff();
    r.setAttribute('data-v3', e); r.setAttribute('data-theme-pref', pref());
    r.classList.toggle('ln-large', large());
    var h = d.head || r;
    if (!d.getElementById('ln-v3-css')) { var s = d.createElement('style'); s.id = 'ln-v3-css'; s.textContent = CSS; h.appendChild(s); }
    else if (d.getElementById('ln-v3-css') !== h.lastElementChild && d.readyState !== 'loading') h.appendChild(d.getElementById('ln-v3-css')); /* 늦게 붙은 옛 색보다 뒤에 */
    if (!d.getElementById('ln-v3-font') && !d.querySelector('link[href*="pretendardvariable"]')) {
      var l = d.createElement('link'); l.id = 'ln-v3-font'; l.rel = 'stylesheet'; l.href = FONT; h.appendChild(l);
    }
    var m = d.querySelector('meta[name="theme-color"]'); if (m) m.content = COLOR[e];
  }
  function emit(d) { try { d.dispatchEvent(new CustomEvent('ln:theme', { detail: get() })); } catch (e) { } }

  /* ---------- 셸(맨 바깥)일 때: 기존 설정·각 화면에 같이 맞추기 ---------- */
  function shell() { try { return window.__shell && window.__shell.C ? window.__shell : null; } catch (e) { return null; } }
  function syncSite() {
    /* 기존 코드가 읽는 site.v1 의 theme·size 를 실제 적용값으로 */
    var e = eff(), z = large() ? 'l' : 'm', sh = shell();
    if (sh) { sh.C.theme = e; sh.C.size = z; }
    try { var o = JSON.parse(read(SITE, 'null')) || {}; if (o.theme !== e || o.size !== z) { o.theme = e; o.size = z; write(SITE, JSON.stringify(o)); } } catch (x) { }
  }
  function frames() { return Array.prototype.slice.call(document.querySelectorAll('iframe')); }
  function applyAll() {
    syncSite(); paint(document);
    var sh = shell(), root = document.documentElement;
    root.setAttribute('data-theme', eff()); root.setAttribute('data-size', large() ? 'l' : 'm');
    frames().forEach(function (f) {
      var w, d; try { w = f.contentWindow; d = f.contentDocument; } catch (e) { return; }
      if (!w || !d) return;
      try { if (w.__site && sh) w.__site.apply(Object.assign({}, sh.C, { wide: window.matchMedia('(min-width:960px)').matches })); } catch (e) { }
      paint(d); emit(d);
    });
    try { if (window.__bnPaintTheme) window.__bnPaintTheme(); } catch (e) { }
    emit(document);
  }
  function topV3() { try { return window.top !== window && window.top.LNTheme && window.top.__lnV3 ? window.top.LNTheme : null; } catch (e) { return null; } }

  function get() { var p = pref(); return { theme: p, large: large(), effective: eff(p) }; }
  function set(t) {
    var tp = topV3(); if (tp) return tp.set(t);            /* 화면(iframe) 안에서 불러도 셸이 한 번에 맞춰요 */
    if (t !== 'light' && t !== 'dark' && t !== 'system') t = 'system';
    write(KEY, t); applyAll();
  }
  function setLarge(on) {
    var tp = topV3(); if (tp) return tp.setLarge(on);
    write(KEY_L, on ? '1' : '0'); applyAll();
  }
  function toggle() { set(eff() === 'dark' ? 'light' : 'dark'); }

  /* ---------- 시작 ---------- */
  syncSite();                     /* 셸 스크립트가 site.v1 을 읽기 전에 맞춰 둬요 */
  paint(document);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { paint(document); if (shell()) applyAll(); });
  window.addEventListener('load', function () { paint(document); });
  if (mq) { var onMq = function () { if (pref() === 'system') { if (topV3()) return; applyAll(); } };
    mq.addEventListener ? mq.addEventListener('change', onMq) : mq.addListener(onMq); }
  /* 다른 탭·창(같이 보기 등)에서 바꾸면 따라가요 */
  window.addEventListener('storage', function (e) { if (e.key === KEY || e.key === KEY_L) { if (topV3()) { paint(document); emit(document); } else applyAll(); } });
  /* 화면(iframe)이 새로 열리면 칠해요 (셸에서만) */
  if (window.top === window) {
    var hook = function (f) { if (f.__v3) return; f.__v3 = true; f.addEventListener('load', function () { try { paint(f.contentDocument); } catch (e) { } }); try { paint(f.contentDocument); } catch (e) { } };
    var scan = function () { frames().forEach(hook); };
    try { new MutationObserver(scan).observe(document.documentElement, { childList: true, subtree: true }); } catch (e) { }
    scan();
  }
  /* 주소창 색: 다른 스크립트가 바탕색으로 덮어써도 네이비 바 색으로 되돌려요 */
  (function () {
    var m = document.querySelector('meta[name="theme-color"]'); if (!m) return;
    try { new MutationObserver(function () { var c = COLOR[eff()]; if (m.content !== c) m.content = c; }).observe(m, { attributes: true, attributeFilter: ['content'] }); } catch (e) { }
  })();
  /* MY › 화면 칸(밝기·글자 크기) 버튼: data-v3-theme="light|dark|system" · data-v3-large="0|1" */
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-v3-theme],[data-v3-large]'); if (!b) return;
    e.preventDefault(); e.stopPropagation();
    if (b.hasAttribute('data-v3-theme')) set(b.getAttribute('data-v3-theme')); else setLarge(b.getAttribute('data-v3-large') === '1');
  }, true);

  window.LNTheme = { get: get, set: set, setLarge: setLarge, toggle: toggle, paint: paint, applyAll: applyAll };
