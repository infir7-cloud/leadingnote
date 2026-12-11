/* 리딩노트 · 12/9 패치 화면 (ln-p9-screens.js) — ln-p9.js 다음에 셸(index.html)에서 불러요
   · 방송종목 탭(⑤3 프로그램 버튼 · 회차 카드 · ④10-5 언급순위 전체)
   · 방송 회차(⑦2 입장권 유효 · ⑦3 토큰 없음/만료 · 히든 3지선다) · 히든 상세(⑦4)
   · 전문가 목록(⑤4 섞어 보기 · ⑥7 개별 수익률 + 안전장치 · ⑦8 ② 입장권 이상)
   · 종목 상세(⑤2 기록 카드 · ⑥1 방송 이력 · ⑧4 숫자 카드 2×2 · 테마 칩) */
(function () {
  'use strict';
  var T = window, P9 = T.__p9; if (!P9 || P9.screens) return; P9.screens = true;
  var L = P9.lib, esc = L.esc, md = L.md, mdw = L.mdw, IC = L.IC, WD = L.WD;
  var S9 = P9.s = { prog: '', tab: 'ep', more: 10, rkDays: 7, rkMode: 'all', rkMore: 20, xsort: 'mix', xseed: Math.random(), quiz: {} };
  try { S9.quiz = JSON.parse(localStorage.getItem('ln.p9.quiz') || '{}') || {}; } catch (e) { S9.quiz = {}; }

  P9.addCss([
    '.p9-title{margin:4px 2px 0;font-size:var(--ln-f-title);font-weight:800;letter-spacing:-.03em;line-height:1.3}',
    '.p9-sbar{display:flex;align-items:center;gap:10px;width:100%;min-height:52px;padding:0 16px;border:1px solid var(--ln-line);border-radius:16px;background:var(--ln-card);color:var(--ln-muted);font:inherit;font-size:var(--ln-f-body);text-align:left;cursor:pointer}',
    '.p9-sbar svg{width:22px;height:22px;flex:none;fill:none;stroke:var(--ln-sub);stroke-width:2;stroke-linecap:round}',
    '.p9-seg{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px;background:var(--ln-chip);border-radius:16px;padding:4px}',
    '.p9-seg button{min-height:44px;border:0;border-radius:12px;background:none;font-weight:700;font-size:var(--ln-f-sub);color:var(--ln-sub);cursor:pointer}',
    '.p9-seg button[aria-pressed="true"]{background:var(--ln-card);color:var(--ln-ink);box-shadow:0 1px 4px rgba(0,0,0,.08)}',
    '.p9-pinfo{background:var(--ln-tint);border-radius:18px;padding:14px 16px;display:flex;flex-direction:column;gap:2px}',
    '.p9-pinfo b{font-size:var(--ln-f-h);font-weight:800;color:var(--ln-tint-ink)}',
    '.p9-pinfo span{font-size:var(--ln-f-sub);color:var(--ln-sub)}',
    '.p9-ep{display:flex;flex-direction:column;gap:10px}',
    '.p9-ep-top{display:flex;align-items:center;justify-content:space-between;gap:8px}',
    '.p9-ep-top b{font-size:var(--ln-f-h);font-weight:800}',
    '.p9-stk{display:flex;flex-wrap:wrap;gap:6px}',
    '.p9-stk button,.p9-stk span{min-height:36px;border:0;border-radius:12px;background:var(--ln-inset);padding:0 12px;font-weight:700;font-size:var(--ln-f-sub);color:var(--ln-ink);display:inline-flex;align-items:center;gap:4px;cursor:pointer}',
    '.p9-stk .hid{background:var(--ln-tint);color:var(--ln-tint-ink)}',
    '.p9-stk .lk{color:var(--ln-muted);cursor:default}',
    '.p9-banner{border-radius:18px;padding:14px 16px;background:var(--ln-holo,var(--ln-warn-tint));border:1px solid var(--ln-holo-line,transparent);color:var(--ln-ink);display:flex;flex-direction:column;gap:2px}',
    '.p9-banner b{font-weight:800;color:var(--ln-warn)}',
    '.p9-banner span{font-size:var(--ln-f-sub);color:var(--ln-sub)}',
    '.p9-wrow{display:flex;align-items:center;gap:10px;min-height:60px;padding:8px 0;border-top:1px solid var(--ln-line)}',
    '.p9-list > .p9-wrow:first-child{border-top:0}',
    '.p9-wrow .p9-m{flex:1;display:flex;flex-direction:column;gap:2px}',
    '.p9-wrow .p9-m > span{font-size:var(--ln-f-min,13px);color:var(--ln-muted)}',
    '.p9-star{width:44px;height:44px;flex:none;border:0;border-radius:12px;background:none;color:var(--ln-muted);display:grid;place-items:center;cursor:pointer}',
    '.p9-star[aria-pressed="true"]{color:var(--ln-pri)}',
    '.p9-star[aria-pressed="true"] svg{fill:currentColor}',
    '.p9-hid{border-radius:20px;padding:18px;background:var(--ln-card);box-shadow:inset 0 0 0 2px var(--ln-pri);display:flex;flex-direction:column;gap:10px}',
    '.p9-hid .p9-hh{font-size:var(--ln-f-h);font-weight:800;letter-spacing:.02em}',
    '.p9-quiz{display:flex;flex-direction:column;gap:8px}',
    '.p9-quiz button{min-height:52px;border:0;border-radius:14px;background:var(--ln-inset);font-weight:800;font-size:var(--ln-f-body);color:var(--ln-ink);cursor:pointer}',
    '.p9-quiz button[aria-pressed="true"]{background:var(--ln-sel);color:var(--ln-sel-ink)}',
    '.p9-dist{display:flex;flex-direction:column;gap:8px}',
    '.p9-dist .r{display:grid;grid-template-columns:76px minmax(0,1fr) 36px;align-items:center;gap:8px;font-size:var(--ln-f-sub);font-weight:700}',
    '.p9-dist .bar{height:10px;border-radius:999px;background:var(--ln-inset);overflow:hidden}',
    '.p9-dist .bar i{display:block;height:100%;border-radius:999px}',
    '.p9-dist .n{text-align:right;color:var(--ln-sub);font-variant-numeric:tabular-nums}',
    '.p9-nums{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}',
    '.p9-nums.n3{grid-template-columns:repeat(3,minmax(0,1fr))}',
    '.p9-num{background:var(--ln-inset);border-radius:16px;padding:14px;display:flex;flex-direction:column;gap:2px}',
    '.p9-num span{font-size:var(--ln-f-min,13px);color:var(--ln-sub);font-weight:600}',
    '.p9-num b{font-size:var(--ln-f-num);font-weight:800;letter-spacing:-.02em;font-variant-numeric:tabular-nums}',
    '.p9-tl{display:flex;flex-direction:column}',
    '.p9-tli{display:grid;grid-template-columns:40px minmax(0,1fr);gap:12px;padding:12px 0;border-top:1px solid var(--ln-line)}',
    '.p9-tl > .p9-tli:first-child{border-top:0}',
    '.p9-tli .p9-m{display:flex;flex-direction:column;gap:4px}',
    '.p9-tli .p9-m .who{display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-weight:800}',
    '.p9-tli .p9-m p{margin:0;font-size:var(--ln-f-body);line-height:1.55;word-break:keep-all}',
    '.p9-tli .p9-m .meta{font-size:var(--ln-f-min,13px);color:var(--ln-muted);display:flex;flex-wrap:wrap;gap:4px 8px;align-items:center}',
    '.p9-tli .p9-m .meta a{color:var(--ln-sub);font-weight:700;text-decoration:none;display:inline-flex;align-items:center;gap:2px;min-height:32px}',
    '.p9-xrow{display:flex;align-items:center;gap:12px;min-height:68px;padding:10px 0;border:0;border-top:1px solid var(--ln-line);background:none;width:100%;text-align:left;cursor:pointer}',
    '.p9-list > .p9-xrow:first-child{border-top:0}',
    '.p9-xrow .p9-m{flex:1;display:flex;flex-direction:column;gap:2px}',
    '.p9-xrow .p9-m b{font-size:var(--ln-f-body);font-weight:800}',
    '.p9-xrow .p9-m span{font-size:var(--ln-f-min,13px);color:var(--ln-muted)}',
    '.p9-xrow .p9-ret{flex:none;text-align:right;display:flex;flex-direction:column;align-items:flex-end;gap:1px}',
    '.p9-xrow .p9-ret b{font-size:var(--ln-f-body);font-weight:800;font-variant-numeric:tabular-nums}',
    '.p9-xrow .p9-ret span{font-size:12px;color:var(--ln-muted);font-weight:600}',
    '.p9-up{color:var(--ln-up)}.p9-dn{color:var(--ln-down)}',
    '.p9-th{display:flex;flex-wrap:wrap;gap:8px}',
    '.p9-th button{min-height:44px;border:0;border-radius:999px;padding:0 16px;background:var(--ln-tint);color:var(--ln-tint-ink);font-weight:800;font-size:var(--ln-f-sub);cursor:pointer}',
    '.p9-acts2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}',
    '.p9-step{display:flex;flex-direction:column}',
    '.p9-step > div{display:grid;grid-template-columns:52px minmax(0,1fr);gap:10px;padding:10px 0;border-top:1px solid var(--ln-line)}',
    '.p9-step > div:first-child{border-top:0}',
    '.p9-step b{font-weight:800;color:var(--ln-pri)}',
    '.p9-step span{font-size:var(--ln-f-sub);line-height:1.5}',
    '.cw-680 .p9-eps{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}',
    '.cw-1080 .p9-eps{grid-template-columns:repeat(3,minmax(0,1fr))}'
  ]);

  /* ───────── 공통 ───────── */
  function main(inner, cls) { return '<main class="p9 ' + (cls || '') + '">' + inner + '<p class="p9-disc">' + L.DISC + '</p></main>'; }
  function progsByRecent() {
    var last = {}; L.pubEps().forEach(function (e) { if (!last[e.program_id] || e.air_date > last[e.program_id]) last[e.program_id] = e.air_date; });
    return L.progs().slice().sort(function (a, b) { return (last[b.id] || '') < (last[a.id] || '') ? -1 : (last[b.id] || '') > (last[a.id] || '') ? 1 : 0; });
  }
  function every(p) { var w = p.weekday != null ? WD[p.weekday] : ''; return (p.every_weeks > 1 ? p.every_weeks + '주마다 ' : '매주 ') + w + ' 밤 ' + String(p.air_time || '20:30').slice(0, 5); }
  function splitCodes(e) {   /* 같은 회차에서 구매와 판매가 함께 나온 종목 (⑥2 기준: 구매 vs 판매만) */
    var o = {}; L.shownPicks(e).forEach(function (k) { var op = k.opinion || (k.buy ? 'buy' : null), t = op && L.OP[op] ? L.OP[op][1] : null; if (t === 'buy' || t === 'sell') { o[k.stock_code] = o[k.stock_code] || {}; o[k.stock_code][t] = 1; } });
    return Object.keys(o).filter(function (c) { return o[c].buy && o[c].sell; });
  }
  function watchOn(w, code) { try { return !!(w.isWatch && w.isWatch(code)); } catch (e) { return false; } }
  function star(w, code) { var on = watchOn(w, code); return '<button class="p9-star" data-a="' + (on ? 'unwatch' : 'addWatch') + '" data-v="' + esc(code) + '" aria-pressed="' + on + '" aria-label="' + (on ? '관심종목에서 빼기' : '관심종목에 담기') + '">' + IC.star + '</button>'; }
  /* (12/10) 종목 검색은 방송종목 탭 맨 위 */
  function seg(cur) {
    return '<button type="button" class="p9-sbar" data-a="p9" data-v="srch">' + IC.search + '<span>방송에 나온 종목 찾기</span></button>' + '<div class="p9-seg" role="group" aria-label="방송종목 보기">' + [['ep', '회차별'], ['rank', '언급순위'], ['x', '전문가']].map(function (a) { return '<button data-a="p9" data-v="bseg|' + a[0] + '" aria-pressed="' + (cur === a[0]) + '">' + a[1] + '</button>'; }).join('') + '</div>';
  }

  /* ───────── 방송종목 탭: 회차별 (⑤3) ───────── */
  function epCard(w, e) {
    var p = L.prog(e.program_id) || {}, u = L.officialUrl(e), n = L.pickCount(e), seen = {}, sp = L.shownPicks(e).filter(function (k) { if (seen[k.stock_code]) return false; seen[k.stock_code] = 1; return true; }), split = splitCodes(e);
    var chips = e.locked ? '<div class="p9-stk"><span class="lk">' + IC.lock + '종목 ' + n + '개 · 잠금</span></div>' :
      '<div class="p9-stk">' + sp.slice(0, 6).map(function (k) { return '<button data-a="p9" data-v="stock|' + esc(k.stock_code) + '|' + esc(k.stock_name) + '"' + (L.isHidden(k) ? ' class="hid"' : '') + '>' + (L.isHidden(k) ? '[히든] ' : '') + esc(k.stock_name) + '</button>'; }).join('') + (sp.length > 6 ? '<span class="lk">+' + (sp.length - 6) + '</span>' : '') + '</div>';
    return '<article class="p9-card p9-ep"><div class="p9-ep-top"><b>' + WD[L.wdOf(e.air_date)] + ' ' + md(e.air_date) + '</b>' + (u ? '<a class="p9-link" href="' + esc(u) + '" target="_blank" rel="noopener noreferrer">' + IC.play + ' 다시 보기' + IC.out + '</a>' : '') + '</div>' +
      '<span class="p9-note">' + esc(p.name || '') + (L.lineup(e).length ? ' · 출연 ' + esc(L.lineup(e).join(' · ')) : '') + '</span>' +
      (e.published ? chips : '<p class="p9-note">방송이 끝나고 1시간 안에 정리돼요.</p>') +
      (split.length && !e.locked ? '<span class="p9-tag">의견이 갈린 종목 ' + split.length + '개</span>' : '') +
      (e.published ? '<button class="p9-link" data-a="p9" data-v="ep|' + e.id + '">종목 ' + n + '개 자세히' + IC.chev + '</button>' : '') + '</article>';
  }
  function bcScreen(w) {
    var ps = progsByRecent(); if (S9.prog && !L.prog(S9.prog)) S9.prog = '';
    var list = L.eps().filter(function (e) { return (e.published || e.air_date === L.today()) && (!S9.prog || e.program_id === S9.prog); })
      .sort(function (a, b) { return a.air_date < b.air_date ? 1 : -1; });
    var shown = list.slice(0, S9.more), p = S9.prog ? L.prog(S9.prog) : null;
    var nRec = 0; list.forEach(function (e) { if (e.published) nRec += L.pickCount(e); });
    var chips = '<div class="p9-chips" role="group" aria-label="프로그램"><button class="p9-chip" data-a="p9" data-v="prog|" aria-pressed="' + (!S9.prog) + '">전체</button>' +
      ps.map(function (x) { return '<button class="p9-chip" data-a="p9" data-v="prog|' + esc(x.id) + '" aria-pressed="' + (S9.prog === x.id) + '">' + esc(x.name) + '</button>'; }).join('') + '</div>';
    var info = p ? '<div class="p9-pinfo"><b>' + esc(p.name) + '</b><span>' + esc(every(p)) + (p.rerun ? ' · 재방송 ' + esc(p.rerun) : '') + ' · 기록 ' + nRec + '건</span></div>' : '';
    var tk = ticketBanner();
    return main('<h1 class="p9-title">방송 종목</h1>' + seg('ep') + tk + chips + info +
      (shown.length ? '<div class="p9-eps">' + shown.map(function (e) { return epCard(w, e); }).join('') + '</div>' : '<p class="p9-note">아직 정리된 회차가 없어요.</p>') +
      (list.length > shown.length ? '<button class="p9-btn p9-btn--soft p9-btn--block" data-a="p9" data-v="bmore">지난 회차 더 보기 (' + (list.length - shown.length) + ')</button>' : ''), 'p9-bc');
  }
  function ticketBanner(e) {
    var f = L.feed(), ws = L.tkst && L.tkst();
    if (ws && f && L.tier() !== 'ticket' && (!e || String(ws.ep_id) === String(e.id))) {   /* (패치 18) 미리 받은 링크 · 열리기 전 */
      var o = Date.parse(ws.opens_at), ok = isNaN(o) ? null : new Date(o + 9 * 3600e3), at = ok ? (ok.getUTCMonth() + 1) + '/' + ok.getUTCDate() + ' ' + ('0' + ok.getUTCHours()).slice(-2) + ':' + ('0' + ok.getUTCMinutes()).slice(-2) : '';
      return '<div class="p9-banner" role="status"><b>아직 열리지 않았어요</b><span>' + L.esc((ws.program_name ? ws.program_name + ' ' : '') + (ws.air_date ? L.md(ws.air_date) + ' ' : '') + '방송 종목은 ') +
        (at ? L.esc(at) + '에 열려요' : '방송이 끝나고 정리가 공개되면 열려요') + '. 열린 뒤 30분 동안 볼 수 있어요. 이 화면을 켜 두면 열릴 때 바로 바뀌어요.</span></div>';
    }
    if (!f || L.tier() !== 'ticket' || !f.ticket) return '';
    if (e && String(f.ticket.ep_id) !== String(e.id)) return '';
    var t = Date.parse(f.ticket.until), left = isNaN(t) ? '' : Math.max(0, Math.round((t - Date.now()) / 60000));
    var k = isNaN(t) ? '' : new Date(t + 9 * 3600e3), hh = k ? ('0' + k.getUTCHours()).slice(-2) + ':' + ('0' + k.getUTCMinutes()).slice(-2) : '';
    return '<div class="p9-banner" role="status"><b>오늘 방송 시청자 입장권</b><span>' + (hh ? hh + '까지 이 회차 방송 종목이 열려 있어요' + (left != null && left < 120 ? ' · ' + left + '분 남았어요' : '') : '이 회차 방송 종목이 열려 있어요') + '</span></div>';
  }

  /* ───────── 방송 회차 (⑦2 · ⑦3) ───────── */
  function epScreen(w, id) {
    var e = L.epById(id); if (!e) return main('<p class="p9-note">회차를 찾지 못했어요.</p>');
    var p = L.prog(e.program_id) || {}, u = L.officialUrl(e), sp = L.shownPicks(e), split = splitCodes(e), hs = L.hints(e);
    var head = '<div class="p9-card"><span class="p9-note">' + mdw(e.air_date) + ' 밤 ' + esc(L.airTime(e)) + ' 방송 · ' + esc(p.name || '') + '</span><b style="font-size:var(--ln-f-h)">출연 ' + esc(L.lineup(e).join(' · ') || p.lineup_note || '') + '</b>' +
      '<div class="p9-acts2">' + (u ? '<a class="p9-btn p9-btn--line" href="' + esc(u) + '" target="_blank" rel="noopener noreferrer">' + IC.play + ' 공식 영상 ' + IC.out + '</a>' : '<span></span>') +
      '<button class="p9-btn p9-btn--soft" data-a="p9" data-v="card|ep|' + e.id + '">카드로 보내기</button></div></div>';
    var body;
    if (!e.published) body = '<div class="p9-card"><p class="p9-note">방송이 끝나고 1시간 안에 정리돼요.</p></div>';
    else if (e.locked) {
      body = '<div class="p9-card p9-card--tint"><div class="p9-h"><b>방송 종목 ' + L.pickCount(e) + '</b></div>' +
        '<b style="color:var(--ln-tint-ink)">방송 종목은 방송 날 열려요</b><p class="p9-note" style="color:var(--ln-sub)">방송이 끝나면 ' + esc(p.name || '') + ' 오픈카톡방에 그날의 링크가 올라와요.' + (L.loggedIn() ? '' : ' 로그인하면 지난 회차도 볼 수 있어요.') + '</p>' +
        (L.loggedIn() ? '' : '<button class="p9-btn p9-btn--kakao p9-btn--block" data-a="joinKakao">로그인하고 지난 회차 보기</button>') +
        '<button class="p9-btn p9-btn--line p9-btn--block" data-a="p9" data-v="room">오픈카톡방 들어가기 ' + IC.out + '</button></div>';
    } else {
      body = '<div class="p9-card"><div class="p9-h"><b>방송 종목 ' + sp.length + '</b>' + (split.length ? '<small>의견이 갈린 종목 ' + split.length + '개</small>' : '') + '</div><div class="p9-list">' +
        sp.filter(function (k) { return !L.isHidden(k) || L.canSee('member'); }).map(function (k) {
          var op = k.kind === 'consult' ? k.opinion : k.buy ? 'buy' : k.opinion || null;
          return '<div class="p9-wrow"><span class="p9-m"><b><button class="p9-nm" data-a="p9" data-v="' + (L.isHidden(k) ? 'hid|' + e.id + ':' + esc(k.stock_code) : 'stock|' + esc(k.stock_code) + '|' + esc(k.stock_name)) + '">' + esc(k.stock_name) + '</button>' + (L.isHidden(k) ? ' <span class="p9-tag p9-tag--hid">' + esc(p.secret_label || '히든 종목') + '</span>' : '') + (split.indexOf(k.stock_code) > -1 ? ' <span class="p9-tag">의견 갈림</span>' : '') + '</b>' +
            '<span>' + (k.guessed ? (L.xName(k.expert_id, k.expert_name) ? esc(L.xName(k.expert_id, k.expert_name)) + ' 자문역' : '전문가') + ' · 추정' : esc(L.xName(k.expert_id, k.expert_name)) + ' 전문가' + (k.ts ? ' · ' + esc(k.ts) : '')) + '</span></span>' + (op ? L.opTag(op) : '') + star(w, k.stock_code) + '</div>';
        }).join('') + '</div></div>';
      /* 공개 종목이 하나도 없으면 빈 카드 대신 한 줄 안내 (히든만 나온 회차 · 12/9 검수) */
      if (!sp.filter(function (k) { return !L.isHidden(k) || L.canSee('member'); }).length) body = hs.length ? '' : '<div class="p9-card"><div class="p9-h"><b>방송 종목</b></div><p class="p9-note">이 회차는 아직 정리된 종목이 없어요.</p></div>';
    }
    var hid = hs.length && !(e.locked && !e.published) ? hs.map(function (h) { return hiddenCard(e, h, p); }).join('') : '';
    if (L.canSee('member') && !e.locked) hid = '';   /* ③ 로그인: 히든이 목록에 정답으로 들어가 있어요 */
    var splitNote = e.locked && e.split_count ? '<div class="p9-card"><b>이 회차에 의견이 갈린 종목 ' + e.split_count + '개</b><span class="p9-note">종목명은 방송 날 링크 또는 로그인 후</span></div>' : '';
    return main(ticketBanner(e) + head + body + hid + splitNote, 'p9-epv');
  }
  function hiddenCard(e, h, p) {
    var mine = S9.quiz[h.id];
    var ch = (h.choices || []).length ? '<div class="p9-quiz" role="group" aria-label="종목 고르기">' + h.choices.map(function (c) { return '<button data-a="p9" data-v="quiz|' + esc(h.id) + '|' + esc(c) + '" aria-pressed="' + (mine === c) + '">' + esc(c) + '</button>'; }).join('') + '</div>' : '';
    var canQuiz = L.tier() === 'ticket' && ch;
    return '<section class="p9-hid"><div class="p9-epline"><span class="p9-tag p9-tag--hid">' + esc(p.secret_label || '히든 종목') + '</span>' + (h.expert ? '<span class="p9-note">' + esc(h.expert) + ' 전문가</span>' : '') + '</div>' +
      '<div class="p9-hh">힌트 ' + esc(h.hint) + (h.sector ? ' · ' + esc(h.sector) : '') + '</div>' +
      (canQuiz ? '<span class="p9-note">어떤 종목일까요? 골라 보세요</span>' + ch + (L.loggedIn() ? '' : '<button class="p9-btn p9-btn--kakao p9-btn--block" data-a="joinKakao">카카오로 3초 로그인하고 종목 확인하기</button>') :
        '<span class="p9-note">' + (L.loggedIn() ? '오픈카톡방 입장권 링크로 들어오면 종목을 골라 볼 수 있어요.' : '종목은 로그인하면 볼 수 있어요.') + '</span>') + '</section>';
  }

  /* ───────── 히든 상세 (⑦4) ───────── */
  function followUps(code, from) {   /* 그 후 기록: 시세 끔 기준 — 다시 나왔는지 · 의견 변화 · 출연 */
    var out = [];
    [1, 3, 7].forEach(function (n) {
      var to = L.addD(from, n), hit = [];
      L.pubEps().forEach(function (e) { if (e.air_date > from && e.air_date <= to) L.shownPicks(e).forEach(function (k) { if (k.stock_code === code) hit.push({ e: e, k: k }); }); });
      var t = !hit.length ? (to > L.today() ? '아직 그날이 오지 않았어요' : '다시 나오지 않았어요') : hit.map(function (x) { return (L.prog(x.e.program_id) || {}).name + ' ' + md(x.e.air_date) + ' · ' + L.xName(x.k.expert_id, x.k.expert_name) + (x.k.opinion && L.OP[x.k.opinion] ? ' ' + L.OP[x.k.opinion][0] : ''); }).join(' / ');
      out.push('<div><b>D+' + n + '</b><span>' + esc(t) + '</span></div>');
    });
    return '<div class="p9-step">' + out.join('') + '</div>';
  }
  function hidScreen(w, v) {
    var p2 = String(v || '').split(':'), e = L.epById(p2[0]), code = p2[1];
    var k = e && L.shownPicks(e).filter(function (x) { return x.stock_code === code; })[0];
    if (!k || !L.canSee('member')) return main('<div class="p9-lock"><div class="p9-lt">' + IC.lock + '히든 종목 상세</div><p>로그인한 회원에게 열려요.</p>' + (L.loggedIn() ? '' : '<div class="p9-lb"><button class="p9-btn p9-btn--kakao" data-a="joinKakao">카카오로 로그인</button></div>') + '</div>');
    var p = L.prog(e.program_id) || {}, u = L.officialUrl(e), mine = null; Object.keys(S9.quiz).forEach(function (h) { if (h.indexOf(e.id + '-') === 0) mine = S9.quiz[h]; });
    return main('<div class="p9-card"><span class="p9-tag p9-tag--hid" style="align-self:flex-start">' + esc(p.secret_label || '히든 종목') + ' · ' + mdw(e.air_date) + '</span><h1 class="p9-title" style="margin:0">' + esc(k.stock_name) + '</h1>' +
      (mine ? '<span class="p9-note">' + (mine === k.stock_name ? '맞혔어요! 오늘 도장을 찍었어요.' : '골랐던 답: ' + esc(mine) + ' · 다음 방송에서 다시 도전해요') + '</span>' : '') +
      '<div class="p9-acts2"><button class="p9-btn p9-btn--pri" data-a="p9" data-v="watchalert|' + esc(k.stock_code) + '">담고 알림 받기</button><button class="p9-btn p9-btn--line" data-a="p9" data-v="px|' + esc(k.stock_code) + '|' + esc(k.stock_name) + '">지금 얼마? ' + IC.out + '</button></div></div>' +
      '<div class="p9-card"><div class="p9-h"><b>방송에서 나온 이야기</b></div><span class="p9-note">' + esc(L.xName(k.expert_id, k.expert_name)) + ' 전문가 · ' + esc(p.name || '') + '</span>' + (k.quote ? '<p style="margin:0;line-height:1.6">' + (P9.termify ? P9.termify(k.quote) : esc(k.quote)) + '</p>' : '') +
      (u ? '<a class="p9-link" href="' + esc(u) + '" target="_blank" rel="noopener noreferrer">' + IC.play + ' SBS Biz 공식 영상' + IC.out + '</a>' : '') + '</div>' +
      '<div class="p9-card"><div class="p9-h"><b>그 후 기록</b><small>방송 다음 날부터</small></div>' + followUps(code, e.air_date) +
      '<p class="p9-note">가격 대신 방송에 다시 나왔는지 · 의견이 바뀌었는지만 적어요.</p></div>', 'p9-hidv');
  }

  /* ───────── 언급순위 전체 (④10-5) ───────── */
  function rankScreen(solo) {
    var Lr = L.mentions(S9.rkDays).filter(function (o) { return S9.rkMode !== 'multi' || (o.nx >= 2 && o.np >= 2); })
      .sort(function (a, b) { return b.n - a.n || b.nx - a.nx || (a.name < b.name ? -1 : 1); });
    var shown = Lr.slice(0, S9.rkMore);
    return main((solo ? '' : '<h1 class="p9-title">방송 종목</h1>' + seg('rank')) +
      '<div class="p9-card"><div class="p9-h"><b>언급순위</b><small>' + (S9.rkMore < Lr.length ? '1~' + S9.rkMore + '위' : Lr.length + '종목') + '</small></div><p class="p9-sub">방송에서 언급된 횟수 기준 · 투자 권유가 아니에요</p>' +
      '<div class="p9-chips"><button class="p9-chip" data-a="p9" data-v="rkd|7" aria-pressed="' + (S9.rkDays === 7) + '">최근 7일</button><button class="p9-chip" data-a="p9" data-v="rkd|30" aria-pressed="' + (S9.rkDays === 30) + '">최근 30일</button><button class="p9-chip" data-a="p9" data-v="rkm|' + (S9.rkMode === 'multi' ? 'all' : 'multi') + '" aria-pressed="' + (S9.rkMode === 'multi') + '">여러 전문가가 언급</button></div>' +
      (shown.length ? '<div class="p9-list">' + shown.map(function (o, i) { return '<button class="p9-row" data-a="p9" data-v="stock|' + esc(o.code) + '|' + esc(o.name) + '"><span class="p9-rk">' + (i + 1) + '</span><span class="p9-m"><b>' + esc(o.name) + '</b><span>전문가 ' + o.nx + '명 · 프로그램 ' + o.np + '개</span></span><span class="p9-r">' + o.n + '회' + IC.chev + '</span></button>'; }).join('') + '</div>' : '<p class="p9-note">이 기간에 언급된 종목이 없어요.</p>') +
      (Lr.length > shown.length ? '<button class="p9-btn p9-btn--soft p9-btn--block" data-a="p9" data-v="rkmore">' + (S9.rkMore + 1) + '~' + Math.min(Lr.length, S9.rkMore + 20) + '위 더 보기</button>' : '') + '</div>', 'p9-rank');
  }

  /* ───────── 전문가 목록 (⑤4 · ⑥7 · ⑦8) ───────── */
  function shuffle(a, seed) { var s = Math.floor(seed * 2147483647) || 7, b = a.slice(); for (var i = b.length - 1; i > 0; i--) { s = (s * 16807) % 2147483647; var j = s % (i + 1); var t = b[i]; b[i] = b[j]; b[j] = t; } return b; }
  function retOf(w, x) {
    /* 서버가 계산해 준 값(rec_feed2 x_stats: 판매 완료 · 전체 기간 · guessed 제외)이 있으면 그걸 써요 */
    try { var xs = T.__lnLive && T.__lnLive.feed && T.__lnLive.feed.x_stats; if (xs) { var o = xs[x.id]; return o && o.n ? { n: o.n, avg: +o.avg } : { n: 0 }; } } catch (e) { }
    var j = []; try { j = w.judgedOf(x.id) || []; } catch (e) { }
    j = j.filter(function (i) { return i && i.ret != null && isFinite(+i.ret) && !i.guessed && (i.ev ? i.ev.t === 'sell' : true); });
    var n = j.length; if (!n) return { n: 0 };
    return { n: n, avg: j.reduce(function (s, i) { return s + (+i.ret); }, 0) / n };
  }
  function lastAir(x) { var d = ''; L.pubEps().forEach(function (e) { (e.experts || []).forEach(function (y) { if ((y.id === x.id || y.name === x.name) && e.air_date > d) d = e.air_date; }); }); return d; }
  function xprogs(x) { var s = {}; L.eps().forEach(function (e) { (e.experts || []).forEach(function (y) { if (y.id === x.id || y.name === x.name) s[(L.prog(e.program_id) || {}).name || ''] = 1; }); }); return Object.keys(s).filter(Boolean); }
  function xScreen(w, solo) {
    var X = (w.EXPERTS || []).slice(), see = L.canSee('ticket');
    var rows = X.map(function (x) { return { x: x, last: lastAir(x), ps: xprogs(x), r: see ? retOf(w, x) : null }; });
    if (S9.xsort === 'abc') rows.sort(function (a, b) { return a.x.name < b.x.name ? -1 : a.x.name > b.x.name ? 1 : 0; });
    else if (S9.xsort === 'recent') rows.sort(function (a, b) { return a.last < b.last ? 1 : a.last > b.last ? -1 : 0; });
    else rows = shuffle(rows, S9.xseed);
    var list = rows.map(function (o) {
      var ret = !see ? '<span class="p9-ret"><span class="p9-nobr">로그인 후 공개</span></span>' :
        o.r.n ? '<span class="p9-ret"><b class="' + (o.r.avg > 0 ? 'p9-up' : o.r.avg < 0 ? 'p9-dn' : '') + '">' + (o.r.avg > 0 ? '▲ +' : o.r.avg < 0 ? '▼ −' : '') + Math.abs(o.r.avg).toFixed(1) + '%</b><span>판정 ' + o.r.n + '건</span></span>' : '<span class="p9-ret"><span>판정 전</span></span>';
      return '<button class="p9-xrow" data-a="expert" data-v="' + esc(o.x.id) + '">' + L.avatar(o.x.name) + '<span class="p9-m"><b>' + esc(o.x.name) + '</b><span>' + esc(o.ps.join(' · ') || '방송 전문가') + (o.last ? ' · 최근 ' + md(o.last) : '') + '</span></span>' + ret + '</button>';
    }).join('');
    return main((solo ? '' : '<h1 class="p9-title">방송 종목</h1>' + seg('x')) +
      '<div class="p9-card"><div class="p9-h"><b>전문가 ' + rows.length + '명</b></div>' +
      '<div class="p9-chips" role="group" aria-label="보기 순서">' + [['mix', '섞어 보기'], ['abc', '가나다순'], ['recent', '최근 방송순']].map(function (a) { return '<button class="p9-chip" data-a="p9" data-v="xsort|' + a[0] + '" aria-pressed="' + (S9.xsort === a[0]) + '">' + a[1] + '</button>'; }).join('') + '</div>' +
      (S9.xsort === 'mix' ? '<p class="p9-note">들어올 때마다 순서를 새로 섞어요. 수익률 순서로는 줄 세우지 않아요.</p>' : '') +
      '<div class="p9-list">' + list + '</div></div>' +
      '<div class="p9-card p9-card--tint"><b>수익률은 이렇게 셌어요</b><p class="p9-note" style="color:var(--ln-sub)">방송에서 말한 구매 가격과 판매 가격으로 계산한 판매 완료 기록만 넣어요 (전체 기간 · 판정 1건당 평균). AI 추정 기록과 아직 판매하지 않은 기록은 빼요. 같은 기록도 계산 기준에 따라 다르게 보일 수 있고, 데이터가 틀릴 수 있어요.</p>' +
      '<button class="p9-link" data-a="p9" data-v="fix">기록이 이상해요 · 정정 요청' + IC.chev + '</button></div>', 'p9-xs');
  }

  /* ───────── 종목 상세 (⑤2 · ⑥1 · ⑧4) ───────── */
  function stockBlock(w, code) {
    var all = L.mentions(0).filter(function (o) { return o.code === code; })[0] || null, m30 = L.mentions(30).filter(function (o) { return o.code === code; })[0] || null;
    var name = (all && all.name) || ((w.STOCKS && w.STOCKS[code] && w.STOCKS[code].name) || ''), f = L.feed() || {};
    var see = L.canSee('ticket'), th = ((f.stock_themes || {})[code] || []).filter(function (t) { return t && t !== '기타'; }).slice(0, 3);
    var nums = '<div class="p9-nums' + (see ? '' : ' n3') + '"><div class="p9-num"><span>30일 언급</span><b>' + (m30 ? m30.n : 0) + '회</b></div><div class="p9-num"><span>전문가</span><b>' + (m30 ? m30.nx : 0) + '명</b></div><div class="p9-num"><span>프로그램</span><b>' + (m30 ? m30.np : 0) + '개</b></div>' +
      (see ? '<div class="p9-num"><span>마지막 방송</span><b>' + (all && all.last ? md(all.last) : '—') + '</b></div>' : '') + '</div>';
    var thHTML = th.length ? '<div class="p9-th">' + th.map(function (t) { return '<button data-a="p9" data-v="theme|' + esc(t) + '">' + esc(t) + '</button>'; }).join('') + '</div>' : '';
    var ops = { buy: 0, hold: 0, sell: 0 }; ((all && all.picks) || []).forEach(function (x) { var op = x.k.opinion || (x.k.buy ? 'buy' : null), t = op && L.OP[op] ? L.OP[op][1] : null; if (ops[t] != null) ops[t]++; });
    var tot = ops.buy + ops.hold + ops.sell;
    var dist = tot ? '<div class="p9-dist" aria-label="의견 분포">' + [['buy', '구매'], ['hold', '가지고 있음'], ['sell', '판매']].map(function (a) { return '<div class="r"><span>' + a[1] + '</span><span class="bar"><i style="width:' + Math.round(ops[a[0]] / tot * 100) + '%;background:var(--ln-' + a[0] + ')"></i></span><span class="n">' + ops[a[0]] + '건</span></div>'; }).join('') + '<p class="p9-note">말한 건수일 뿐이에요. 어느 쪽이 맞다는 뜻이 아니에요.</p></div>' : '';
    var picks = ((all && all.picks) || []).slice().sort(function (a, b) { return a.e.air_date < b.e.air_date ? 1 : -1; });
    var tl = see && picks.length ? '<div class="p9-tl">' + picks.slice(0, 12).map(function (x) {
      var op = x.k.opinion || (x.k.buy ? 'buy' : null), p = L.prog(x.e.program_id) || {}, u = L.officialUrl(x.e), xn = L.xName(x.k.expert_id, x.k.expert_name), split = splitCodes(x.e).indexOf(code) > -1;
      return '<div class="p9-tli">' + L.avatar(xn, op) + '<div class="p9-m"><span class="who">' + esc(xn) + (op ? L.opTag(op) : '') + (L.isHidden(x.k) ? '<span class="p9-tag p9-tag--hid">히든 종목</span>' : '') + (x.k.guessed ? '<span class="p9-tag p9-tag--guess">방송 내용으로 추정</span>' : '') + (split ? '<button class="p9-tag" data-a="p9" data-v="split">같은 날 의견이 갈렸어요</button>' : '') + '</span>' +
        (x.k.quote ? '<p>' + (P9.termify ? P9.termify(x.k.quote) : esc(x.k.quote)) + '</p>' : '') + '<span class="meta">' + mdw(x.e.air_date) + ' · ' + esc(p.name || '') + (u ? ' · <a href="' + esc(u) + '" target="_blank" rel="noopener noreferrer">공식 채널 영상' + IC.out + '</a>' : '') +
        (L.priceOn() ? ' · <button class="p9-link" style="min-height:32px;padding:0" data-a="p9" data-v="px|' + esc(code) + '|' + esc(name) + '">이후 주가 보기' + IC.chev + '</button>' : '') + '</span></div></div>';
    }).join('') + '</div>' : !see && all ? '<div class="p9-lock"><div class="p9-lt">' + IC.lock + '누가 언제 무슨 말을 했는지</div><p>날짜 · 전문가 · 발언은 방송 날 오픈카톡방 입장권 링크나 로그인으로 볼 수 있어요.</p>' + (L.loggedIn() ? '' : '<div class="p9-lb"><button class="p9-btn p9-btn--kakao" data-a="joinKakao">카카오로 로그인</button></div>') + '</div>' : '';
    if (!all && !m30) return '';
    return '<div class="p9 p9-stock" data-p9="stock">' +
      '<section class="p9-card"><div class="p9-h"><b>리딩노트 기록</b><small>방송 기록 기준</small></div>' + nums + thHTML +
      '<div class="p9-acts2"><button class="p9-btn p9-btn--pri" data-a="p9" data-v="px|' + esc(code) + '|' + esc(name) + '">지금 얼마? ' + IC.out + '</button>' + star2(w, code) + '</div></section>' +
      (tot || tl ? '<section class="p9-card"><div class="p9-h"><b>방송 이력</b><small>' + (all ? all.n : 0) + '회 · 전문가 ' + (all ? all.nx : 0) + '명</small></div>' + dist + tl + '</section>' : '') +
      '<section class="p9-card p9-card--tint"><b>데이터 오류 안내</b><p class="p9-note" style="color:var(--ln-sub)">방송을 사람이 듣고 옮긴 기록이라 틀린 내용이 있을 수 있어요. 이상한 곳을 알려 주시면 확인해서 고쳐요.</p><button class="p9-link" data-a="p9" data-v="fix|' + esc(code) + '">정정 요청하기' + IC.chev + '</button></section></div>';
  }
  function star2(w, code) { var on = watchOn(w, code); return '<button class="p9-btn ' + (on ? 'p9-btn--soft' : 'p9-btn--line') + '" data-a="' + (on ? 'unwatch' : 'addWatch') + '" data-v="' + esc(code) + '">' + (on ? '★ 관심종목' : '☆ 관심종목') + '</button>'; }

  /* ───────── 붙이기 ───────── */
  function codeOf(w, id) { if (/^[0-9A-Z]{6}$/.test(String(id))) return String(id); try { var s = w.STOCKS && w.STOCKS[id]; if (s && s.code) return s.code; } catch (e) { } return ''; }
  P9.addHook(function (w, d) {
    var VT = { p9ep: function (v) { var e = L.epById(v.id), p = e && L.prog(e.program_id); return e ? (p ? p.name : '방송') + ' · ' + md(e.air_date) : '방송 회차'; }, p9hid: function () { return '히든 종목'; }, p9rank: function () { return '언급순위'; } };
    var oVT = w.viewTitle; w.viewTitle = function (v) { if (v && VT[v.t]) return VT[v.t](v); return oVT.apply(this, arguments); };
    function wrapXs() {
      if (w.screenExperts && w.screenExperts.__p9) return;
      var oxs = w.screenExperts;
      var f = function () {
        var v = w.view();
        try {
          if (L.feed()) {
            if (v && (v.t === 'pbcwk' || v.t === 'pbcall')) return S9.tab === 'rank' ? rankScreen() : S9.tab === 'x' ? xScreen(w) : bcScreen(w);
            if (v && v.t === 'p9ep') return epScreen(w, v.id);
            if (v && v.t === 'p9hid') return hidScreen(w, v.id);
            if (v && v.t === 'p9rank') return rankScreen(true);
            if (!v && w.S.tab === 'experts') return xScreen(w, true);
          }
        } catch (e) { console.warn('[p9 screen]', e); }
        return oxs.apply(this, arguments);
      };
      f.__p9 = true; w.screenExperts = f;
    }
    wrapXs(); setInterval(wrapXs, 1500);   /* 다른 파일이 나중에 감싸도 가장 바깥에 있게 */
    /* 12/7 결정: 전문가 순위는 표현하지 않아요 → 예전 성적표(rank)·인기 종목(stocks) 화면은 섞어 보기 목록 · 언급순위로 */
    if (typeof w.screenRank === 'function' && !w.screenRank.__p9) { var oR = w.screenRank; w.screenRank = function () { try { if (L.feed()) return xScreen(w, true); } catch (e) { } return oR.apply(this, arguments); }; w.screenRank.__p9 = true; }
    if (typeof w.screenStocks === 'function' && !w.screenStocks.__p9) { var oS = w.screenStocks; w.screenStocks = function () { try { if (L.feed()) return rankScreen(true); } catch (e) { } return oS.apply(this, arguments); }; w.screenStocks.__p9 = true; }
    try { w.VIEW_TITLE.rank = '전문가 기록'; w.VIEW_TITLE.stocks = '언급순위'; } catch (e) { }
    /* 방송 회차·히든·언급순위는 screenExperts 를 거쳐 그려요 (render 의 기본 분기) */
    w.LN.stage('stock', function (html, id) {
      var code = codeOf(w, id) || (w.view() && codeOf(w, w.view().id)); if (!code || !L.feed()) return html;
      var add = ''; try { add = stockBlock(w, code); } catch (e) { console.warn('[p9 stock]', e); }
      if (!add) return html;
      var box = d.createElement('div'); box.innerHTML = html;
      var m = box.querySelector('main') || box;
      /* ⑤2: 시세가 꺼져 있으면 v3 가격 머리(현재가 · 네이버 버튼)와 겹치는 칸을 빼요 */
      /*      방송에서 나온 말(v3-quotes)은 아래 「방송 이력」이 같은 내용을 노출 단계에 맞춰 보여 줘서 빼요 */
      Array.prototype.slice.call(m.querySelectorAll('section.v3-hero, section.v3-quotes' + (L.priceOn() ? '' : ', section.v3-chartcard'))).forEach(function (n) { n.remove(); });
      /* 로그인 전(①·②): 이야기방 맨 위 「방송 한 줄」(전문가 이름 + 발언)과 「이 종목을 말한 전문가」 목록은 ③ 정보라 빼요 (12/9 검수) */
      try { m.ownerDocument.documentElement.classList.toggle('p9-lo', !L.canSee('member')); } catch (e) {}
      if (!L.canSee('member')) {
        Array.prototype.slice.call(m.querySelectorAll('.ed-pin')).forEach(function (n) { n.remove(); });
        Array.prototype.slice.call(m.querySelectorAll('section h2')).forEach(function (h) { if (/이 종목을 (말|언급)한 전문가/.test(h.textContent)) { var sec = h.closest('section'); if (sec) sec.remove(); } });
      }
      var t = d.createElement('template'); t.innerHTML = add;
      var anchor = m.querySelector(':scope > .gx, :scope > .p-guest');
      if (anchor && anchor.nextSibling) m.insertBefore(t.content, anchor.nextSibling); else m.insertBefore(t.content, m.firstChild);
      return box.innerHTML;
    }, { id: 'p9.stock', order: 300 });
  });

  /* ───────── MY (⑦5 도장 · ⑦11 지난 회차 열람 · ④6-10 홈 화면에 두기) ───────── */
  function stampCard() {
    var f = L.feed() || {}, me = f.me || null, li = L.loggedIn();
    var mon = (function () { var d = L.today(), w = L.wdOf(d); return L.addD(d, w === 0 ? -6 : 1 - w); })();
    var days = [0, 1, 2, 3, 4].map(function (i) { return L.addD(mon, i); }).filter(function (d) { return L.eps().some(function (e) { return e.air_date === d; }); });
    var st = (me && me.stamps) || [];
    var cells = days.map(function (d) { var on = st.indexOf(d) > -1, fut = d > L.today(); return '<span class="p9-stamp' + (on ? ' on' : '') + (fut ? ' fut' : '') + '" aria-label="' + WD[L.wdOf(d)] + '요일 ' + (on ? '도장 찍음' : fut ? '아직' : '안 찍음') + '"><b>' + WD[L.wdOf(d)] + '</b><i>' + (on ? '✓' : '') + '</i></span>'; }).join('');
    if (!li) return '<section class="p9-card"><div class="p9-h"><b>리딩이 출석 도장</b><small>이번 주</small></div><div class="p9-stamps"' + (days.length && days.length < 5 ? ' style="grid-template-columns:repeat(' + days.length + ',minmax(0,1fr))"' : '') + '>' + cells + '</div><p class="p9-note">방송 있는 날 들어오면 도장을 찍어요. 도장 1개 = 지난 회차 3일 더 열림 · 로그인하면 기록돼요.</p><button class="p9-btn p9-btn--kakao p9-btn--block" data-a="joinKakao">카카오로 로그인</button></section>';
    var vd = (me && me.view_days) || (f.view && f.view.days) || 7;
    return '<section class="p9-card"><div class="p9-h"><b>리딩이 출석 도장</b><small>연속 ' + ((me && me.streak) || 0) + '일</small></div><div class="p9-stamps"' + (days.length && days.length < 5 ? ' style="grid-template-columns:repeat(' + days.length + ',minmax(0,1fr))"' : '') + '>' + cells + '</div>' +
      '<div class="p9-pinfo"><b>지난 회차 ' + vd + '일 열려 있어요</b><span>기본 7일 + 들어온 날 하루에 3일 · 최대 90일' + (me && me.today_added ? ' · 오늘 접속으로 3일 더 열렸어요' : '') + '</span></div>' +
      '<button class="p9-link" data-a="p9" data-v="howview">어떻게 늘어나나요' + IC.chev + '</button>' +
      '<p class="p9-note">금요일 저녁에 이번 주 히든 종목 결산이 노트에 올라와요.</p></section>';
  }
  P9.addCss([
    '.p9-stamps{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px}',
    '.p9-stamp{display:flex;flex-direction:column;align-items:center;gap:6px;padding:10px 0;border-radius:16px;background:var(--ln-inset)}',
    '.p9-stamp b{font-size:var(--ln-f-sub);font-weight:800;color:var(--ln-sub)}',
    '.p9-stamp i{width:34px;height:34px;border-radius:50%;display:grid;place-items:center;font-style:normal;font-weight:800;background:var(--ln-card);box-shadow:inset 0 0 0 2px var(--ln-line-strong);color:var(--ln-on-pri)}',
    '.p9-stamp.on i{background:var(--ln-pri);box-shadow:none}',
    '.p9-stamp.fut{opacity:.55}',
    '.p9-my{padding:0;display:flex;flex-direction:column;gap:12px;margin:12px auto 0;max-width:var(--ln-content-max,680px)}'
  ]);
  P9.addHook(function (w) {
    w.LN.slot('more.top', function () { try { return L.feed() ? '<div class="p9 p9-my" style="padding:0 0 4px">' + stampCard() + '</div>' : ''; } catch (e) { return ''; } }, { id: 'p9.stamp', order: 20 });
    w.LN.slot('more.end', function () { return '<div class="p9" style="padding:8px 16px 0"><button class="p9-btn p9-btn--line p9-btn--block" data-bn-go="install">홈 화면에 두기</button><p class="p9-note" style="text-align:center">휴대폰 첫 화면에 리딩노트 아이콘을 둬요</p></div>'; }, { id: 'p9.install', order: 5 });
  });

  /* ───────── 행동 ───────── */
  Object.assign(P9.acts, {
    srch: function (a, el, w) { w.pushView('p9search', ''); w.render(); w.scrollTo(0, 0); },
    bseg: function (a, el, w) { S9.tab = a[0]; S9.more = 10; S9.rkMore = 20; if (a[0] === 'x') S9.xseed = Math.random(); w.render(); w.scrollTo(0, 0); },
    prog: function (a, el, w) { S9.prog = a[0] || ''; S9.more = 10; w.render(); },
    bmore: function (a, el, w) { S9.more += 10; w.render(); },
    rkd: function (a, el, w) { S9.rkDays = +a[0] || 7; S9.rkMore = 20; w.render(); },
    rkm: function (a, el, w) { S9.rkMode = a[0]; S9.rkMore = 20; w.render(); },
    rkmore: function (a, el, w) { S9.rkMore += 20; w.render(); },
    xsort: function (a, el, w) { S9.xsort = a[0]; if (a[0] === 'mix') S9.xseed = Math.random(); w.render(); },
    quiz: function (a, el, w) {
      S9.quiz[a[0]] = a[1]; try { localStorage.setItem('ln.p9.quiz', JSON.stringify(S9.quiz)); } catch (e) { }
      w.render(); if (!L.loggedIn()) { try { w.A.joinKakao(); } catch (e) { } }
    },
    hid: function (a, el, w) { w.S.stack.push({ t: 'p9hid', id: a[0] }); w.render(); w.scrollTo(0, 0); },
    watchalert: function (a, el, w) { if (!watchOn(w, a[0])) { try { w.A.addWatch(a[0], el); } catch (e) { } } else P9.toast('이미 관심종목이에요. 새 방송에 나오면 알림함으로 알려 드려요.'); },
    fix: function (a) { P9.toast('정정 요청은 종목 화면의 「기록이 이상해요」 버튼이나 MY › 문의하기로 보내 주세요. 확인해서 고쳐요.'); },
    split: function () { goNote('split'); },
    theme: function (a) { goNote('theme', a[0]); },
    howview: function () { P9.toast('기본 7일에, 방송 있는 날이든 아니든 들어온 날 하루에 3일씩 더 열려요. 하루에 한 번만 세고, 최대 90일까지예요.'); },
    card: function (a) { if (P9.card) P9.card(a[0], a[1]); else P9.toast('카드 만들기를 준비하고 있어요.'); }
  });
  function goNote(corner, arg) { P9.noteWant = { corner: corner, arg: arg || null }; try { if (T.__shell && T.__shell.show) T.__shell.show('note', 'home'); } catch (e) { } try { if (P9.noteApply) P9.noteApply(); } catch (e) { } }
  P9.goNote = goNote;
  try { P9.redraw(); } catch (e) { }
})();
