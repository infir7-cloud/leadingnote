/* 리딩노트 차트 (UI v3) — 라이브러리 없이 SVG로 그리는 가벼운 차트
 *  - 테마(라이트/다크)·큰 글씨를 따라 색과 글자 크기가 바뀜 (ln:theme 이벤트로 다시 그림)
 *  - 손가락으로 누르고 움직이면 그 시점 가격·시각을 보여 줌
 *  - 방송 표시: 전문가가 방송에서 말한 날을 점으로 찍고, 누르면 "김OO · 구매 182,000원"
 *
 * LNChart.line(el, {
 *   points: [{t: 1764720000000, v: 236500}, ...],   // 시간 오름차순
 *   base: 229200,                // 비교 기준(전일 종가 등). 없으면 첫 점
 *   marks: [{t, label}],         // 방송 표시 (선택)
 *   fmt: v => v.toLocaleString('ko-KR') + '원',
 *   tfmt: t => '12.3 14:20'
 * })
 * LNChart.spark(el, [v1, v2, ...])   // 목록 줄의 작은 선
 */
(function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg', live = [];
  function css(n) { return getComputedStyle(document.documentElement).getPropertyValue(n).trim(); }
  function mk(tag, a, p) { var e = document.createElementNS(NS, tag); for (var k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; }
  var won = function (v) { return Math.round(v).toLocaleString('ko-KR') + '원'; };

  function line(el, o) {
    var pts = o.points || []; if (pts.length < 2) { el.innerHTML = '<p class="ln-muted">차트 자료가 아직 없어요</p>'; return; }
    var fmt = o.fmt || won, tfmt = o.tfmt || function (t) { var d = new Date(t); return (d.getMonth() + 1) + '.' + d.getDate(); };
    var W = el.clientWidth || 340, H = o.height || 190, P = { l: 4, r: 4, t: 16, b: 26 };
    var vs = pts.map(function (p) { return p.v; }), mn = Math.min.apply(0, vs), mx = Math.max.apply(0, vs);
    var base = o.base != null ? o.base : vs[0]; mn = Math.min(mn, base); mx = Math.max(mx, base);
    var pad = (mx - mn) * 0.12 || mx * 0.01; mn -= pad; mx += pad;
    var t0 = pts[0].t, t1 = pts[pts.length - 1].t;
    function X(t) { return P.l + (t - t0) / (t1 - t0 || 1) * (W - P.l - P.r); }
    function Y(v) { return P.t + (mx - v) / (mx - mn) * (H - P.t - P.b); }
    var up = vs[vs.length - 1] >= base, col = css(up ? '--ln-up' : '--ln-down'), sub = css('--ln-muted'), line_ = css('--ln-line');
    el.innerHTML = ''; el.classList.add('ln-chart');
    var svg = mk('svg', { viewBox: '0 0 ' + W + ' ' + H, width: '100%', height: H, role: 'img',
      'aria-label': '가격 차트. 처음 ' + fmt(vs[0]) + ', 마지막 ' + fmt(vs[vs.length - 1]) + ', 최고 ' + fmt(Math.max.apply(0, vs)) + ', 최저 ' + fmt(Math.min.apply(0, vs)) }, el);
    var gid = 'g' + Math.random().toString(36).slice(2);
    var g = mk('linearGradient', { id: gid, x1: 0, y1: 0, x2: 0, y2: 1 }, mk('defs', {}, svg));
    mk('stop', { offset: '0%', 'stop-color': col, 'stop-opacity': 0.22 }, g); mk('stop', { offset: '100%', 'stop-color': col, 'stop-opacity': 0 }, g);
    mk('line', { x1: P.l, x2: W - P.r, y1: Y(base), y2: Y(base), stroke: sub, 'stroke-width': 1, 'stroke-dasharray': '3 4', opacity: 0.6 }, svg);
    var d = pts.map(function (p, i) { return (i ? 'L' : 'M') + X(p.t).toFixed(1) + ' ' + Y(p.v).toFixed(1); }).join(' ');
    mk('path', { d: d + ' L' + X(t1) + ' ' + (H - P.b) + ' L' + X(t0) + ' ' + (H - P.b) + ' Z', fill: 'url(#' + gid + ')' }, svg);
    mk('path', { d: d, fill: 'none', stroke: col, 'stroke-width': 2.6, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, svg);
    var fs = parseFloat(css('--ln-f-sub')) || 15;
    [[t0, 'start'], [t1, 'end']].forEach(function (a) { var tx = mk('text', { x: a[1] === 'start' ? P.l : W - P.r, y: H - 6, 'text-anchor': a[1], fill: sub, 'font-size': fs - 1 }, svg); tx.textContent = tfmt(a[0]); });
    (o.marks || []).forEach(function (m) {
      if (m.t < t0 || m.t > t1) return;
      var near = pts.reduce(function (a, p) { return Math.abs(p.t - m.t) < Math.abs(a.t - m.t) ? p : a; });
      mk('circle', { cx: X(near.t), cy: Y(near.v), r: 7, fill: css('--ln-card'), stroke: css('--ln-ink'), 'stroke-width': 2.5 }, svg);
    });
    var last = pts[pts.length - 1]; mk('circle', { cx: X(last.t), cy: Y(last.v), r: 5, fill: col }, svg);
    /* 눌러서 보기 */
    var cross = mk('line', { y1: P.t, y2: H - P.b, stroke: css('--ln-ink'), 'stroke-width': 1, opacity: 0 }, svg);
    var dot = mk('circle', { r: 6, fill: col, stroke: css('--ln-card'), 'stroke-width': 2, opacity: 0 }, svg);
    var tip = document.createElement('div'); tip.className = 'ln-chart__tip'; tip.hidden = true; el.appendChild(tip);
    function show(ev) {
      var r = svg.getBoundingClientRect(), x = ((ev.touches ? ev.touches[0].clientX : ev.clientX) - r.left) * (W / r.width);
      var tt = t0 + (x - P.l) / (W - P.l - P.r) * (t1 - t0);
      var p = pts.reduce(function (a, q) { return Math.abs(q.t - tt) < Math.abs(a.t - tt) ? q : a; });
      var cx = X(p.t), cy = Y(p.v); cross.setAttribute('x1', cx); cross.setAttribute('x2', cx); cross.setAttribute('opacity', .35);
      dot.setAttribute('cx', cx); dot.setAttribute('cy', cy); dot.setAttribute('opacity', 1);
      var m = (o.marks || []).filter(function (k) { return Math.abs(k.t - p.t) <= (t1 - t0) / pts.length; })[0];
      tip.innerHTML = '<b>' + fmt(p.v) + '</b> · ' + tfmt(p.t) + (m ? '<br><span>방송 · ' + m.label + '</span>' : '');
      tip.hidden = false; tip.style.left = Math.min(Math.max(cx / W * 100, 18), 82) + '%';
    }
    function hide() { tip.hidden = true; cross.setAttribute('opacity', 0); dot.setAttribute('opacity', 0); }
    svg.addEventListener('pointermove', show); svg.addEventListener('pointerdown', show);
    svg.addEventListener('pointerleave', hide); svg.addEventListener('touchend', hide); svg.addEventListener('pointercancel', hide);
    svg.addEventListener('pointerup', function (e) { if (e.pointerType !== 'mouse') hide(); });
    remember(el, function () { line(el, o); });
  }

  function spark(el, vs) {
    if (!vs || vs.length < 2) return;
    var W = 64, H = 26, mn = Math.min.apply(0, vs), mx = Math.max.apply(0, vs), s = mx - mn || 1;
    var col = css(vs[vs.length - 1] >= vs[0] ? '--ln-up' : '--ln-down');
    el.innerHTML = ''; el.classList.add('ln-spark');
    var svg = mk('svg', { viewBox: '0 0 ' + W + ' ' + H, width: W, height: H, 'aria-hidden': 'true' }, el);
    mk('path', { d: vs.map(function (v, i) { return (i ? 'L' : 'M') + (i / (vs.length - 1) * (W - 4) + 2).toFixed(1) + ' ' + (H - 3 - (v - mn) / s * (H - 6)).toFixed(1); }).join(' '),
      fill: 'none', stroke: col, 'stroke-width': 2.2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, svg);
    remember(el, function () { spark(el, vs); });
  }

  function remember(el, fn) { for (var i = 0; i < live.length; i++) if (live[i].el === el) { live[i].fn = fn; return; } live.push({ el: el, fn: fn }); }
  function redraw() { live = live.filter(function (x) { return x.el.isConnected; }); live.forEach(function (x) { x.fn(); }); }
  document.addEventListener('ln:theme', redraw);
  var rt; window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(redraw, 150); });

  window.LNChart = { line: line, spark: spark, redraw: redraw };
})();
