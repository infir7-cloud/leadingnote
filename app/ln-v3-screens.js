/* 리딩노트 UI v3 — 3단계 화면 구조 (ln-v3-screens.js)
 * ln.html 맨 끝에서 불러요. 차트(ln-chart.js)는 종목 화면에서 필요할 때만 받아요. 기존 화면 코드는 고치지 않고, 다 그린 화면을 v3 모양으로 다듬어요.
 *  · 종목 상세 (06 명세 2-1~2-6, 10 시세 명세): 맨 위 히어로(현재가·전일 대비·기준·출처) → [관심종목 담기][네이버 증권 ↗]
 *      → 차트 카드(1개월·3개월 · 방송한 날 표시 · 방송 구매가 대비 · 목표가까지) → 방송에서 나온 말 → 내 수익률 계산
 *      → (기존) 전문가 의견 · 투표 · 몇 층 · 쉬운 기업 정보 → 이 종목을 말한 전문가 N명 → 이야기방
 *      지운 것: 예전 가격 머리, 네이버 버튼 여러 개, 「방송 기록 후 얼마나 움직였을까?」, 「예상 수익이 궁금하다면?」, 겹치던 전문가 요약
 *  · 전문가 홈 (3-1~3-5): 「지켜보는 종목」 이름, 줄 전체 = 종목 상세 + 오른쪽 ☆/★, 3개 뒤 「N개 더 보기」, 3칸 탭(고정)
 *  · 홈 (1-2): 「예상 수익이 궁금하다면?」 칸 지우기
 *  · (4단계) 성적표: 판정 5건 이상만 순위 · 1건당 평균 · 기간(30일·3개월·전체) · 5건 미만 접기
 *           MY: 내 매수가 기록 → 관심종목 화면 아래 「내가 산 가격」, 시세 조회 줄 빼기, 회원은 내 정보·내 활동이 맨 위 / 로그인 전은 가입 카드가 맨 위
 *           인기 종목: 20개씩 + 더 보기 · 방송종목 칩: 고른 칩이 화면 안으로
 * 가격: Supabase rpc ln_px (셸의 __lnAuth.sb 로 요청) (금융위원회 공공데이터 종가, 하루 늦은 값) · config.js 의 LN_PX 가 켜져 있을 때만.
 */
(function () {
  'use strict';
  if (window.__lnV3S || !window.LN) return; window.__lnV3S = true;
  var W = window, D = document;
  var PX = {}, PEND = {}, RNG = 63;   /* 차트 기간: 22 = 1개월, 63 = 3개월(기본) */

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function won(n) { return Math.round(n).toLocaleString('ko-KR'); }
  function sgn(v, d) { d = d == null ? 1 : d; return (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(d); }
  function md(s) { var p = String(s || '').slice(0, 10).split('-'); return p.length === 3 ? (+p[1]) + '.' + (+p[2]) : ''; }
  function topW() { try { return W.top; } catch (e) { return W; } }
  /* (12/9 ⑤0) 코드 스위치(LN_PX)가 켜져 있어도 운영실 스위치(서버 price_on)가 꺼져 있으면 가격을 안 보여 주고 요청도 안 보내요 */
  function pxOK() {
    var on = false; try { on = W.LN_PX === true || topW().LN_PX === true; } catch (e) { on = W.LN_PX === true; }
    if (!on) return false;
    try { var t = topW(), f = (t.__p9 && t.__p9.feed2) || (t.__lnHome && t.__lnHome.bc); if (!f || f.price_on !== true) return false; } catch (e) { return false; }
    return true;
  }
  function home() { try { return topW().__lnHome || null; } catch (e) { return null; } }

  /* ---------- 가격 ---------- */
  function pxOf(code) {
    if (PX[code]) return PX[code];
    var H = home();
    if (H && H.px && H.px.s && H.px.s[code] && H.px.days && H.px.days.length) return (PX[code] = { s: H.px.s[code], days: H.px.days });
    return null;
  }
  /* ln_px 를 못 쓸 때: 방송 피드(bc_feed)에 실린 종가 하나만 (등락·차트 없음) */
  function feedPx(code) {
    var H = home(), f = H && H.bc && H.bc.prices && H.bc.prices[code];
    return f && f.close ? { s: { c: f.close, asof: f.as_of, closes: [] }, days: [], feed: 1 } : null;
  }
  function needPx(code) {
    if (!pxOK() || PX[code] || PEND[code]) return;
    var sb = null; try { sb = topW().__lnAuth && topW().__lnAuth.sb; } catch (e) { }
    if (!sb) { setTimeout(function () { if (!PX[code]) { PEND[code] = 0; rerender('stock'); } }, 1500); PEND[code] = 1; return; }
    PEND[code] = 1;
    Promise.resolve(sb.rpc('ln_px', { p_codes: [code] })).then(function (r) {
      var d = r && r.data;
      PX[code] = d && d.s && d.s[code] ? { s: d.s[code], days: d.days || [] } : { err: 1 };
      rerender('stock');
    }, function () { PX[code] = { err: 1 }; rerender('stock'); });
  }
  function rerender(t) { try { var v = W.view && W.view(); if (v && v.t === t) W.render(); } catch (e) { } }
  function srcLine(p) { return esc(md(p.s.asof)) + ' 장 마감 가격 · 출처 금융위원회(공공데이터포털)'; }

  /* ---------- 방송 기록 ---------- */
  function picksOf(code) {
    var H = home(), out = []; if (!H || !H.bc) return out;
    var progs = {}; (H.bc.programs || []).forEach(function (p) { progs[p.id] = p; });
    (H.bc.episodes || []).forEach(function (e) {
      if (!e || e.canceled || !e.published) return;
      (e.picks || []).forEach(function (k) {
        if (k.stock_code !== code || (k.kind === 'secret' && !k.revealed)) return;
        out.push({ k: k, e: e, p: progs[e.program_id] || null });
      });
    });
    return out.sort(function (a, b) { return a.e.air_date < b.e.air_date ? 1 : -1; });
  }
  function kindTag(x) {
    if (x.k.kind === 'secret') return '<span class="ln-tag ln-tag--hidden">히든주</span>';
    if (x.k.opinion === 'sell' || x.k.sell) return '<span class="ln-tag ln-tag--sell">판매</span>';
    if (x.k.buy) return '<span class="ln-tag ln-tag--buy">구매</span>';
    if (x.k.kind === 'consult') return '<span class="ln-tag">상담종목</span>';
    return '<span class="ln-tag ln-tag--watch">' + esc((x.p && x.p.open_label) || '관심주') + '</span>';
  }
  function videoUrl(x) {
    var u = x.e.video_url; if (!u) return '';
    var m = String(x.k.ts || '').match(/^(?:(\d+):)?(\d+):(\d+)$/), s = m ? (+(m[1] || 0)) * 3600 + (+m[2]) * 60 + (+m[3]) : 0;
    return s ? u + (u.indexOf('?') > -1 ? '&' : '?') + 't=' + s : u;
  }
  function expBtn(x) {
    var id = x.k.expert_id, ok = false; try { ok = !!(W.expertById && W.expertById(id)); } catch (e) { }
    return ok ? '<button class="v3-xl" data-a="expert" data-v="' + esc(id) + '">' + esc(x.k.expert_name || '') + '</button>' : esc(x.k.expert_name || '');
  }

  /* ---------- 종목 상세 ---------- */
  function stockTop(code) {
    var st = (W.STOCKS && W.STOCKS[code]) || null, p = pxOf(code); if (!p) needPx(code); if ((!p || p.err) && feedPx(code)) p = feedPx(code);
    var name = (p && p.s && p.s.n) || (st && st.name) || code;
    var mk = p && p.s && p.s.m ? (p.s.m === 'K' ? '코스피' : '코스닥') : '';
    var ps = picksOf(code), xs = {}; ps.forEach(function (x) { xs[x.k.expert_id || x.k.expert_name] = 1; });
    var nX = Object.keys(xs).length;
    var h = '<section class="ln-hero v3-hero"><span class="ln-hero__eyebrow">' + esc(name) + (mk ? ' · ' + mk : '') + ' ' + esc(code) + '</span>';
    if (pxOK() && p && p.s && p.s.c) {
      var cl = p.s.closes || [], prev = cl.length > 1 ? cl[1] : null, chg = prev ? p.s.c - prev : null, r = p.s.r != null && !isNaN(+p.s.r) ? +p.s.r : (prev ? (p.s.c / prev - 1) * 100 : null);
      var cls = r > 0 ? 'up' : r < 0 ? 'down' : 'flat', arr = r > 0 ? '▲ ' : r < 0 ? '▼ ' : '';
      h += '<div class="ln-price"><span class="ln-price__now">' + won(p.s.c) + '원</span>' +
        (r != null ? '<span class="ln-chg ln-chg--' + cls + '" aria-label="전일 대비 ' + sgn(r, 2) + '퍼센트">' + arr + (chg != null ? sgn(chg, 0).replace(/(\d)(?=(\d{3})+$)/g, '$1,') + ' ' : '') + '(' + sgn(r, 2) + '%)</span>' : '') + '</div>' +
        '<span class="ln-source">' + (r != null ? '전일 대비 · ' : '') + srcLine(p) + '</span>';
    } else if (pxOK() && p && p.err) h += '<span class="ln-sub">가격을 불러오지 못했어요</span>';
    else if (pxOK()) h += '<span class="ln-sub">가격을 불러오는 중이에요</span>';
    h += '<span class="ln-sub">' + (ps.length ? '방송 기록 ' + ps.length + '회 · 전문가 ' + nX + '명 · 최근 ' + md(ps[0].e.air_date) : '아직 방송에서 언급한 기록이 없어요') + '</span>';
    var watched = false; try { watched = !!(st && W.isWatch && W.isWatch(code)); } catch (e) { }
    h += '<div class="ln-btn-row v3-acts">' +
      (st ? '<button class="ln-btn ln-btn--pri v3-onhero" data-a="' + (watched ? 'unwatch' : 'addWatch') + '" data-v="' + esc(code) + '">' + (watched ? '★ 관심종목에 있어요' : '☆ 관심종목 담기') + '</button>' : '') +
      '<a class="ln-btn ln-btn--ext v3-onhero2" href="https://m.stock.naver.com/domestic/stock/' + esc(code) + '/total" target="_blank" rel="noopener noreferrer">네이버 증권</a></div>';
    if (watched) h += '<span class="ln-sub" style="font-size:15px">MY › 관심종목에서 볼 수 있어요</span>';
    h += '</section>';

    /* 차트 카드 */
    var hasChart = pxOK() && p && p.s && (p.s.closes || []).length >= 5;
    var last = ps.filter(function (x) { return x.k.buy; })[0], tgt = ps.filter(function (x) { return x.k.target; })[0];
    if (pxOK() && p && p.s && p.s.c && (hasChart || last || tgt)) {
      h += '<section class="ln-card v3-chartcard">' + (hasChart ? '<div class="ln-seg" role="group" aria-label="차트 기간">' +
        [[22, '1개월'], [63, '3개월']].map(function (o) { return '<button data-v3rng="' + o[0] + '" aria-selected="' + (RNG === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</div>' +
        '<div class="v3-chart" data-v3chart="' + esc(code) + '"></div>' +
        (ps.length ? '<span class="ln-muted">● 전문가가 방송에서 이 종목을 말한 날 · 누르고 움직이면 그날 가격</span>' : '') +
        '<span class="ln-source">' + srcLine(p) + '</span>' : '<h2 class="ln-h">방송 가격과 비교</h2>');
      var cells = '';
      if (last) { var rb = (p.s.c / last.k.buy - 1) * 100; cells += '<div class="ln-inset" style="flex:1"><span class="ln-muted">방송 구매가 대비</span><div class="ln-num ln-' + (rb > 0 ? 'up' : rb < 0 ? 'down' : '') + '">' + sgn(rb) + '%</div><span class="ln-muted">' + won(last.k.buy) + '원 · ' + md(last.e.air_date) + '</span></div>'; }
      if (tgt) { var rt = (tgt.k.target / p.s.c - 1) * 100; cells += '<div class="ln-inset" style="flex:1"><span class="ln-muted">' + (rt > 0 ? '목표 가격까지' : '목표 가격 넘음') + '</span><div class="ln-num">' + sgn(rt) + '%</div><span class="ln-muted">' + won(tgt.k.target) + '원</span></div>'; }
      if (cells) h += '<div class="ln-btn-row">' + cells + '</div>';
      h += '</section>';
    }

    /* 방송에서 나온 말 */
    var qs = ps.filter(function (x) { return x.k.quote; });
    if (qs.length) {
      h += '<section class="ln-card v3-quotes"><h2 class="ln-h">방송에서 나온 말</h2>' + qs.map(function (x, i) {
        var u = videoUrl(x);
        return '<div class="ln-inset v3-q' + (i >= 2 ? ' v3-more' : '') + '"' + (i >= 2 ? ' hidden' : '') + '><span class="v3-qh">' + kindTag(x) + ' <b>' + expBtn(x) + ' · ' + esc(x.p ? x.p.name : '') + ' ' + md(x.e.air_date) + '</b></span>' +
          '<span class="ln-body">"' + esc(x.k.quote) + '"</span>' +
          ((x.k.buy || x.k.target) ? '<span class="ln-muted">' + (x.k.buy ? '방송 가격 ' + won(x.k.buy) + '원' : '') + (x.k.buy && x.k.target ? ' · ' : '') + (x.k.target ? '목표 ' + won(x.k.target) + '원' : '') + '</span>' : '') +
          (u ? '<a class="ln-btn ln-btn--sm ln-btn--quiet v3-yt" href="' + esc(u) + '" target="_blank" rel="noopener noreferrer">▶ 방송 영상 보기</a>' : '') + '</div>';
      }).join('') + (qs.length > 2 ? '<button class="ln-btn ln-btn--quiet ln-btn--block" data-v3more="1">방송 ' + (qs.length - 2) + '개 더 보기</button>' : '') +
        '<span class="ln-muted">방송에서 전문가가 한 말이에요 · 사거나 팔라는 권유가 아니에요</span></section>';
    }

    /* 내 수익률 계산 */
    if (pxOK() && p && p.s && p.s.c) {
      h += '<section class="ln-card v3-calc"><h2 class="ln-h">내 수익률 계산</h2><label><span class="ln-label">산 가격 (원)</span>' +
        '<input class="ln-input" inputmode="numeric" data-v3calc="' + p.s.c + '" placeholder="예: ' + won(Math.round(p.s.c * 0.9 / 100) * 100) + '"></label>' +
        '<div class="v3-calc-out ln-body" aria-live="polite"></div>' +
        '<span class="ln-muted">지금 가격(' + won(p.s.c) + '원 · ' + esc(md(p.s.asof)) + ' 장 마감)은 자동으로 넣어요. 저장하지 않아요.</span></section>';
    }
    return '<div class="v3-stock">' + h + '</div>';
  }

  function txt(el) { return (el && el.textContent || '').replace(/\s+/g, ' ').trim(); }
  function stockStage(html, id) {
    var code = String(id || ''); if (!/^[0-9A-Z]{6}$/.test(code)) return html;
    var box = D.createElement('div'); box.innerHTML = html;
    var main = box.querySelector('main'); if (!main) return html;
    /* 지우기 */
    Array.prototype.slice.call(main.querySelectorAll('section.shead, section.hm-calc')).forEach(function (n) { n.remove(); });
    Array.prototype.slice.call(main.querySelectorAll('section')).forEach(function (s) {
      var t = txt(s.querySelector('h2,h3,.t2-h'));
      if (/^방송 기록 후 얼마나 움직였을까/.test(t) || /^차트/.test(t) || /^전문가 \d+명 기록/.test(t)) s.remove();
    });
    /* 예전 종목 머리(이름만 있는 첫 칸·네이버 링크) 정리 — 방송 기록이 없는 종목 화면 */
    Array.prototype.slice.call(main.querySelectorAll('a[href*="stock.naver.com"]')).forEach(function (a) { if (!a.closest('.v3-stock')) { var sec = a.closest('section'); a.remove(); if (sec && !txt(sec)) sec.remove(); } });
    var plainHead = main.querySelector('main > .t2 > section.t2-sec, :scope > .t2 > section.t2-sec');
    if (plainHead && plainHead.querySelector('.t2-h') && !plainHead.querySelector('.hm-sh')) {
      Array.prototype.slice.call(plainHead.children).forEach(function (c) { if (!c.classList.contains('t2')) c.remove(); });
    }
    /* 이름 바꾸기 */
    Array.prototype.slice.call(main.querySelectorAll('h2.sech')).forEach(function (h) {
      if (/이 종목을 언급한 전문가/.test(h.textContent)) { var n = h.querySelector('.cnt'); h.innerHTML = '이 종목을 말한 전문가 <span class="cnt">' + (n ? n.textContent : '') + '명</span>'; }
    });
    /* 새 머리 넣기: 가입 띠(있으면) 다음 */
    var top = D.createElement('div'); top.innerHTML = stockTop(code);
    var after = main.querySelector(':scope > .gx, :scope > .p-guest');
    if (after && after.nextSibling) main.insertBefore(top.firstChild, after.nextSibling); else main.insertBefore(top.firstChild, main.firstChild);
    return box.innerHTML;
  }
  W.LN.stage('stock', stockStage, { id: 'v3.stock', order: 90 });

  /* ---------- 전문가 홈 ---------- */
  function expertDOM(main) {
    if (!main || main.getAttribute('data-v3x')) return;
    main.setAttribute('data-v3x', '1');
    var lead = main.querySelector('section.t2-lead');
    var nWatch = 0;
    if (lead) {
      var hd = lead.querySelector('.t2-h');
      var rows = Array.prototype.slice.call(lead.querySelectorAll('.t2-lr'));
      nWatch = rows.length;
      if (hd) { hd.id = 'v3x-watch'; hd.innerHTML = '지켜보는 종목<span class="n">' + rows.length + '</span>'; }
      rows.forEach(function (lr, i) {
        var b = lr.querySelector('[data-a="addWatch"],[data-a="unwatch"]'), code = b ? b.getAttribute('data-v') : '';
        var row = lr.querySelector('.t2-row'), lb = lr.querySelector('.t2-lb');
        if (lb) lb.remove();
        Array.prototype.slice.call(lr.querySelectorAll('.t2-pill')).forEach(function (p) { p.innerHTML = p.innerHTML.replace('리딩 중', '가지고 있음'); });
        if (row && code) {
          row.removeAttribute('style'); row.setAttribute('role', 'button'); row.setAttribute('tabindex', '0');
          row.setAttribute('data-a', 'stock'); row.setAttribute('data-v', code); row.classList.add('v3-xrow');
          var on = false; try { on = !!(W.isWatch && W.isWatch(code)); } catch (e) { }
          var star = D.createElement('button'); star.className = 'ln-star'; star.setAttribute('aria-pressed', String(on));
          star.setAttribute('aria-label', on ? '관심종목에서 빼기' : '관심종목에 담기');
          star.setAttribute('data-a', on ? 'unwatch' : 'addWatch'); star.setAttribute('data-v', code);
          lr.classList.add('v3-xlr'); lr.appendChild(star);
        }
        if (i >= 3) { lr.hidden = true; lr.classList.add('v3-more'); }
      });
      if (rows.length > 3) { var mb = D.createElement('button'); mb.className = 'ln-btn ln-btn--quiet ln-btn--block'; mb.setAttribute('data-v3more', '1'); mb.textContent = (rows.length - 3) + '개 더 보기'; mb.style.marginTop = '10px'; lead.appendChild(mb); }
    }
    /* 탭 3칸 (고정) */
    var seg = main.querySelector('.t2-seg'), segSec = seg && seg.closest('section');
    if (segSec) segSec.id = 'v3x-done';
    var prof = main.querySelector('section.t2-sec');
    if (prof && (lead || segSec)) {
      var talkOn = !!(seg && seg.querySelector('[data-v="talk"][aria-pressed="true"]'));
      var tabs = D.createElement('div'); tabs.className = 'ln-tabs-sticky v3-xtabs';
      tabs.innerHTML = '<div class="ln-chips ln-chips--scroll" role="group" aria-label="전문가 홈 바로가기">' +
        (lead ? '<button class="ln-chip" data-v3go="v3x-watch">지켜보는 종목 ' + nWatch + '</button>' : '') +
        '<button class="ln-chip' + (talkOn ? '' : '') + '" data-a="dtab" data-v="record" data-v3go="v3x-done">끝난 기록</button>' +
        '<button class="ln-chip' + (talkOn ? ' is-on' : '') + '" data-a="dtab" data-v="talk" data-v3go="v3x-done">이야기방</button></div>';
      prof.parentNode.insertBefore(tabs, prof.nextSibling);
    }
    /* 관심 전문가 버튼 = 화면의 주 버튼 */
    var fb = main.querySelector('.t2-pf [data-a="follow"]');
    if (fb) { fb.classList.add('ln-btn', fb.getAttribute('aria-pressed') === 'true' ? 'ln-btn--line' : 'ln-btn--pri'); fb.textContent = fb.getAttribute('aria-pressed') === 'true' ? '★ 관심 전문가로 받는 중' : '☆ 관심 전문가로 받기'; }
  }

  /* ---------- 홈 ---------- */
  W.LN.stage('home', function (html) {
    if (html.indexOf('hm-calc') < 0) return html;
    var box = D.createElement('div'); box.innerHTML = html;
    Array.prototype.slice.call(box.querySelectorAll('.hm-calc')).forEach(function (n) { n.remove(); });
    return box.innerHTML;
  }, { id: 'v3.home', order: 95 });

  /* ---------- 그린 뒤: 차트 · 전문가 홈 다듬기 ---------- */
  function chartData(code) {
    var p = pxOf(code); if (!p || !p.s) return null;
    var cl = (p.s.closes || []).slice(0, RNG), days = (p.days || []).slice(0, cl.length), pts = [];
    for (var i = cl.length - 1; i >= 0; i--) { if (cl[i] == null || !days[i]) continue; var d = days[i].split('-'); pts.push({ t: Date.UTC(+d[0], d[1] - 1, +d[2]), v: cl[i] }); }
    var marks = picksOf(code).map(function (x) { var d = x.e.air_date.split('-'); return { t: Date.UTC(+d[0], d[1] - 1, +d[2]), label: (x.k.expert_name || '') + ' · ' + (x.p ? x.p.name : '방송') + (x.k.buy ? ' · 구매 ' + won(x.k.buy) + '원' : '') }; });
    return { points: pts, marks: marks, base: pts.length ? pts[0].v : null, tfmt: function (t) { var d = new Date(t); return (d.getUTCMonth() + 1) + '.' + d.getUTCDate(); } };
  }
  var chartLoading = false;
  function drawCharts() {
    if (!W.LNChart) {   /* 차트 파일은 차트가 필요할 때만 받아요 (첫 화면 크기 한도) */
      if (!chartLoading && D.querySelector('[data-v3chart]')) { chartLoading = true; var sc = D.createElement('script'); sc.src = 'ln-chart.js?v=1'; sc.onload = drawCharts; D.head.appendChild(sc); }
      return;
    }
    Array.prototype.slice.call(D.querySelectorAll('[data-v3chart]')).forEach(function (el) {
      if (el.__v3 === RNG) return; var o = chartData(el.getAttribute('data-v3chart')); if (!o || o.points.length < 2) return;
      el.__v3 = RNG; W.LNChart.line(el, o);
    });
  }
  /* ---------- 4단계: 성적표 · MY · 관심종목 · 인기 종목 · 방송종목 칩 ---------- */
  var RK = 'all';   /* 기간: 30 · 90 · all */
  function rankHTML() {
    var cut = RK === 'all' ? '' : (function () { var d = new Date(Date.now() + 9 * 3600e3 - (+RK) * 864e5); return d.toISOString().slice(0, 10); })();
    var rows = (W.EXPERTS || []).map(function (x) {
      var j = []; try { j = W.judgedOf(x.id); } catch (e) { }
      if (cut) j = j.filter(function (i) { var day = i.day || String((i.a && i.a.lastAt) || '').slice(0, 10); return day >= cut; });
      var n = j.length, h = j.filter(function (i) { return i.hit; }).length, sum = j.reduce(function (t, i) { return t + (+i.ret || 0); }, 0);
      return { x: x, n: n, h: h, avg: n ? sum / n : null };
    }).filter(function (r) { return r.n > 0; });
    var ok = rows.filter(function (r) { return r.n >= 5; }).sort(function (a, b) { return b.avg - a.avg || b.n - a.n; });
    var few = rows.filter(function (r) { return r.n < 5; }).sort(function (a, b) { return b.n - a.n || (b.avg || 0) - (a.avg || 0); });
    var per = RK === '30' ? '최근 30일' : RK === '90' ? '최근 3개월' : '전체 기간';
    function nm(x) { try { return W.xN(x); } catch (e) { return esc(x.name); } }
    function card(r, i) {
      var c = r.avg > 0 ? 'ln-up' : r.avg < 0 ? 'ln-down' : '';
      return '<button class="ln-card v3-rk" data-a="expert" data-v="' + esc(r.x.id) + '"><div class="v3-rk-h">' + (i != null ? '<span class="ln-row__lead ln-row__lead--rank">' + (i + 1) + '</span>' : '') +
        '<span class="ln-row__main"><span class="ln-row__title">' + nm(r.x) + '</span><span class="ln-row__sub">판정 ' + r.n + '건 · 올라서 끝남 ' + r.h + '건</span></span><span class="ln-row__go"></span></div>' +
        '<div class="ln-btn-row"><div class="ln-inset" style="flex:1"><span class="ln-muted">1건당 평균</span><div class="ln-num ' + c + '">' + (r.avg > 0 ? '+' : r.avg < 0 ? '−' : '') + Math.abs(r.avg).toFixed(1) + '%</div></div>' +
        '<div class="ln-inset" style="flex:1"><span class="ln-muted">적중률</span><div class="ln-num">' + Math.round(r.h / r.n * 100) + '%</div><span class="ln-muted">' + r.h + '/' + r.n + '건</span></div></div></button>';
    }
    var h = '<main class="v3-rank"><div class="ln-stack">' +
      '<h1 class="ln-title" style="padding:6px 4px 0">' + per + (ok.length ? '<br>' + (function () { var t = ok[0].x.name + ' ' + ((W.xTitle && W.xTitle(ok[0].x)) || ''); t = t.trim(); try { return esc(W.josa(t, '이', '가')); } catch (e) { var c = t.charCodeAt(t.length - 1) - 0xAC00; return esc(t) + (c >= 0 && c <= 11171 && c % 28 ? '이' : '가'); } })() + ' 1위예요' : '<br>순위에 오를 만큼 판정이 쌓인 전문가가 아직 없어요') + '</h1>' +
      '<div class="ln-seg" role="group" aria-label="기간">' + [['30', '최근 30일'], ['90', '3개월'], ['all', '전체']].map(function (o) { return '<button data-v3rk="' + o[0] + '" aria-selected="' + (RK === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</div>' +
      '<div class="ln-note"><b>이렇게 계산해요</b><br>방송·공개 채널에서 말한 구매 가격에서 판매 가격(아직 가지고 있으면 장 마감 가격)까지의 수익률을, 판정이 끝난 기록 <b>1건당 평균</b>으로 봐요. 판정 5건 이상인 전문가만 순위에 넣어요.<br><b class="ln-up">빨강</b> 올라서 끝남 · <b class="ln-down">파랑</b> 내려서 끝남</div>' +
      (ok.length ? ok.map(card).join('') : '<div class="ln-card ln-empty"><b class="ln-body">' + per + ' 판정 5건 이상인 전문가가 없어요</b><span>기간을 늘려 보세요</span></div>');
    if (few.length) h += '<button class="ln-btn ln-btn--quiet ln-btn--block" data-v3more="1">판정 5건 미만 전문가 ' + few.length + '명 보기</button>' +
      few.map(function (r) { return '<div class="v3-more" hidden>' + card(r, null) + '</div>'; }).join('');
    return h + '<p class="ln-disclaimer">공개된 기록을 모아 계산했어요 · 투자 권유가 아니에요</p></div></main>';
  }
  function rankDOM(main) {
    if (!main || main.classList.contains('v3-rank')) return;
    var box = D.createElement('div'); box.innerHTML = rankHTML(); main.replaceWith(box.firstChild);
  }
  function moreDOM(main) {
    if (!main || main.getAttribute('data-v3m')) return; main.setAttribute('data-v3m', '1');
    var mb = main.querySelector('section.bn-mb'); if (mb) mb.remove();
    Array.prototype.slice.call(main.querySelectorAll('button, a')).forEach(function (b) { if (/^\s*시세 조회 \(전체 종목\)/.test(b.textContent)) b.remove(); });
    var tiles = main.querySelector('.bn-my'), my = main.querySelector('#mb-my');
    if (my && tiles) tiles.remove();                       /* 회원: 내 정보 카드 + 내 활동 2×2 가 맨 위 */
    else { var cv = main.querySelector('section.convert'); if (cv && tiles) tiles.parentNode.insertBefore(cv, tiles); }   /* 로그인 전: 가입 카드가 맨 위 */
    if (my) { var top = main.firstElementChild, wrap = my; var stats = main.querySelector('.mb-stats'), head = stats && stats.previousElementSibling;
      if (top !== wrap) { main.insertBefore(wrap, top); if (head) main.insertBefore(head, wrap.nextSibling); if (stats) main.insertBefore(stats, head ? head.nextSibling : wrap.nextSibling); } }
  }
  function watchDOM(main) {
    if (!main || main.querySelector('section.bn-mb')) return;
    var f = null; try { f = topW().__bnMyBuy; } catch (e) { }
    if (typeof f !== 'function') return;
    var box = D.createElement('div'); box.innerHTML = f(W); var sec = box.firstElementChild; if (!sec) return;
    sec.style.marginTop = '1.25rem'; main.appendChild(sec);
  }
  var PG = {};
  function pageDOM(main, key) {
    if (!main) return;
    Array.prototype.slice.call(main.querySelectorAll('.list')).forEach(function (L, li) {
      if (L.getAttribute('data-v3pg')) return; L.setAttribute('data-v3pg', '1');
      var k = key + li, lim = PG[k] || 20, kids = Array.prototype.slice.call(L.children);
      if (kids.length <= lim) return;
      kids.forEach(function (c, i) { if (i >= lim) c.hidden = true; });
      var b = D.createElement('button'); b.className = 'ln-btn ln-btn--quiet ln-btn--block'; b.style.marginTop = '10px';
      b.setAttribute('data-v3page', k); b.textContent = (lim + 1) + '~' + Math.min(lim + 20, kids.length) + '위 더 보기';
      L.parentNode.insertBefore(b, L.nextSibling);
    });
  }
  function chipReveal() {
    var on = D.querySelector('#app [aria-pressed="true"].chip, #app .chip.on, #app .t2-chip[aria-pressed="true"], #app .bc-chip[aria-pressed="true"], #app [role="tab"][aria-selected="true"]');
    if (!on) return; var sc = on.parentNode; if (!sc || sc.scrollWidth <= sc.clientWidth + 4) return;
    var x = on.offsetLeft - (sc.clientWidth - on.offsetWidth) / 2; if (Math.abs(sc.scrollLeft - x) > 8) sc.scrollLeft = Math.max(0, x);
  }
  function after() {
    var main = D.querySelector('#app main'), v = null;
    try { v = W.view && W.view(); } catch (e) { }
    try {
      if (v && v.t === 'expert') expertDOM(main);
      else if (v && v.t === 'rank') rankDOM(main);
      else if (v && v.t === 'stocks') pageDOM(main, 'stocks');
      else if (!v && W.S && W.S.tab === 'more') moreDOM(main);
      else if (!v && W.S && W.S.tab === 'watch') watchDOM(main);
      chipReveal();
    } catch (e) { try { console.warn('[v3 screens]', e); } catch (x) { } }
    drawCharts();
  }
  var app = D.getElementById('app');
  if (app) new MutationObserver(function () { after(); }).observe(app, { childList: true });
  after();

  /* ---------- 누르기 ---------- */
  D.addEventListener('click', function (e) {
    var t = e.target;
    var r = t.closest && t.closest('[data-v3rng]');
    if (r) { RNG = +r.getAttribute('data-v3rng') || 63; var seg = r.parentNode; Array.prototype.forEach.call(seg.children, function (b) { b.setAttribute('aria-selected', String(b === r)); }); drawCharts(); return; }
    var rk = t.closest && t.closest('[data-v3rk]');
    if (rk) { RK = rk.getAttribute('data-v3rk'); var mm = D.querySelector('#app main.v3-rank'); if (mm) { var bx = D.createElement('div'); bx.innerHTML = rankHTML(); mm.replaceWith(bx.firstChild); } return; }
    var pgb = t.closest && t.closest('[data-v3page]');
    if (pgb) { var L = pgb.previousElementSibling, k = pgb.getAttribute('data-v3page'); PG[k] = (PG[k] || 20) + 20; var kids = L ? Array.prototype.slice.call(L.children) : [];
      kids.forEach(function (c, i) { c.hidden = i >= PG[k]; }); if (kids.length > PG[k]) pgb.textContent = (PG[k] + 1) + '~' + Math.min(PG[k] + 20, kids.length) + '위 더 보기'; else pgb.remove(); return; }
    var m = t.closest && t.closest('[data-v3more]');
    if (m) { var sec = m.closest('section'); Array.prototype.forEach.call(sec.querySelectorAll('.v3-more'), function (n) { n.hidden = false; }); m.remove(); return; }
    var g = t.closest && t.closest('[data-v3go]');
    if (g) { var id = g.getAttribute('data-v3go'); setTimeout(function () { var el = D.getElementById(id); if (el) { var y = el.getBoundingClientRect().top + W.scrollY - 140; W.scrollTo({ top: y, behavior: 'smooth' }); } }, g.hasAttribute('data-a') ? 80 : 0); }
  }, true);
  D.addEventListener('input', function (e) {
    var el = e.target; if (!el || !el.hasAttribute || !el.hasAttribute('data-v3calc')) return;
    var now = +el.getAttribute('data-v3calc'), buy = +String(el.value).replace(/[^\d]/g, ''), out = el.closest('section').querySelector('.v3-calc-out');
    if (!out) return;
    if (!buy) { out.innerHTML = ''; return; }
    var r = (now / buy - 1) * 100;
    out.innerHTML = '지금 가격 기준 <b class="ln-' + (r > 0 ? 'up' : r < 0 ? 'down' : '') + '">' + sgn(r) + '%</b> · 1주에 ' + sgn(now - buy, 0).replace(/(\d)(?=(\d{3})+$)/g, '$1,') + '원';
  });

  /* ---------- 모양 ---------- */
  var css = D.createElement('style'); css.id = 'v3s-css';
  css.textContent =
    '.v3-stock{display:flex;flex-direction:column;gap:12px;padding:12px 16px 4px}' +
    '.v3-hero .ln-price__now{color:#fff}.v3-hero .ln-sub{color:var(--ln-hero-sub)}' +
    '.v3-acts{margin-top:4px}.v3-acts .ln-btn{min-height:48px;white-space:nowrap;padding:0 12px;font-size:16px}' +
    '.v3-onhero{background:#fff!important;color:#003672!important}' +
    '.v3-onhero2{background:rgba(255,255,255,.14)!important;color:#fff!important;border-color:rgba(255,255,255,.4)!important}' +
    '.v3-chart{margin-top:4px;min-height:190px}' +
    '.v3-q{display:flex;flex-direction:column;gap:8px}.v3-qh b{font-size:15px}.v3-xl{border:0;background:none;padding:0;font:inherit;color:inherit;text-decoration:underline;text-underline-offset:3px;cursor:pointer}' +
    '.v3-yt{align-self:flex-start;text-decoration:none}' +
    '.v3-calc-out{min-height:1.6em}' +
    '.v3-xlr{display:flex!important;align-items:center;gap:4px}.v3-xlr .t2-row{flex:1;min-width:0;cursor:pointer}' +
    '.v3-xtabs{top:0;z-index:5;padding:8px 16px;background:var(--ln-bg)}' +
    '.v3-rk{text-align:left;font:inherit;color:inherit;cursor:pointer;width:100%}.v3-rk-h{display:flex;align-items:center;gap:14px}' +
    '.v3-rank .ln-stack{padding-top:12px}' +
    '@media (min-width:768px){.v3-stock{max-width:680px;margin:0 auto;width:100%;box-sizing:border-box}}';
  D.head.appendChild(css);
  try { if (W.view && W.view() && W.view().t === 'stock') W.render(); } catch (e) { }
})();
