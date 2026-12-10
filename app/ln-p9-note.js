/* 리딩노트 · 12/9 패치 노트 (ln-p9-note.js) — 셸(index.html)에서 ln-p9-tools.js 다음에 불러요. note.html 이 top.__p9.note 를 불러 써요
   · 「의견이 갈린 날」 4번째 코너(⑥2): 같은 날 같은 종목에서 구매와 판매가 함께 나온 건만 (프로그램이 달라도 포함)
     누가 맞았는지 · 그 뒤 주가는 안 보여요 · 한쪽이 여러 명이면 이름을 묶고 발언은 대표 1줄
     공개(①)는 종목명 · 건수만, 날짜 · 전문가 · 발언은 ② 입장권 이상 (⑦9) · 없는 주는 「이번 주는 모두 같은 쪽이었어요」 + 지난달 모음
   · 오늘의 테마 확장(⑧2 · ⑧3): 최근 5영업일 방송 기준 · 언급 2종목 이상 테마만 · 「기타」는 안 나와요 · 히든주는 ③ 로그인에서만
     「한눈에 보기」는 AI 없이 코드 템플릿 · 「어떻게 셌나요」 시트 · 시세 끔이면 숫자는 언급 수 · 전문가 수 · 마지막 방송일만
   · 카드로 보내기(⑥5 · ⑦10): 날짜 · 프로그램 · 종목 개수 · 히든 힌트만. 종목명 · 전문가 이름 · 수익률 · 기록 표현 없음 */
(function () {
  'use strict';
  var T = window, P9 = T.__p9; if (!P9 || P9.note) return;
  var L = P9.lib, esc = L.esc, md = L.md, mdw = L.mdw, IC = L.IC;
  var BIZ_DAYS = 5;   /* 테마 카드 후보 기간(영업일) — 상수로 분리 (⑧2) */
  var N = P9.note = {};

  /* ───────── 의견이 갈린 날 (⑥2) ───────── */
  function sideOf(k) { var op = k.opinion || (k.buy ? 'buy' : null); return op && L.OP[op] ? L.OP[op][1] : null; }
  function splitDays(from, to) {
    var by = {};   /* day|code → { buy:[], sell:[] } */
    L.pubEps().forEach(function (e) {
      if (e.air_date < from || e.air_date > to) return;
      if (e.locked) { (e.splits || []).forEach(function (s) { var key = e.air_date + '|' + s.code; var o = by[key] || (by[key] = { day: e.air_date, code: s.code, name: s.name, buy: [], sell: [], nb: 0, ns: 0, ps: {}, open: false }); o.nb += s.buy || 0; o.ns += s.sell || 0; o.ps[e.program_id] = 1; }); return; }
      L.shownPicks(e).forEach(function (k) {
        var sd = sideOf(k); if (sd !== 'buy' && sd !== 'sell') return;
        var key = e.air_date + '|' + k.stock_code, o = by[key] || (by[key] = { day: e.air_date, code: k.stock_code, name: k.stock_name, buy: [], sell: [], nb: 0, ns: 0, ps: {}, open: true });
        o[sd].push({ x: L.xName(k.expert_id, k.expert_name), q: k.quote || '', p: (L.prog(e.program_id) || {}).name || '', e: e });
        o[sd === 'buy' ? 'nb' : 'ns']++; o.ps[e.program_id] = 1; o.open = true;
      });
    });
    return Object.keys(by).map(function (k) { return by[k]; }).filter(function (o) { return o.nb > 0 && o.ns > 0; }).sort(function (a, b) { return a.day < b.day ? 1 : a.day > b.day ? -1 : 0; });
  }
  function weekFrom() { var d = L.today(), w = L.wdOf(d); return L.addD(d, w === 0 ? -6 : 1 - w); }
  function splitCard(o, see) {
    var tot = o.nb + o.ns, bw = Math.max(18, Math.round(o.nb / tot * 100));
    var bar = '<div class="p9-split" aria-label="구매 ' + o.nb + '건, 판매 ' + o.ns + '건"><span style="flex:' + bw + '" class="b">구매 ' + o.nb + '</span><span style="flex:' + (100 - bw) + '" class="s">판매 ' + o.ns + '</span></div>';
    var side = function (list, sd) { if (!list.length) return ''; var names = list.map(function (y) { return y.x; }).filter(function (v, i, a) { return a.indexOf(v) === i; }); return '<div class="p9-side"><span>' + L.opTag(sd, true) + ' ' + esc(names.join(' · ')) + (names.length > 1 ? ' (' + names.length + '명)' : '') + '</span>' + (list[0].q ? '<p>' + (P9.termify ? P9.termify(list[0].q) : esc(list[0].q)) + '</p>' : '') + '</div>'; };
    return '<article class="p9-card"><div class="p9-h"><b><button class="p9-nm" data-p9n="stock|' + esc(o.code) + '|' + esc(o.name) + '">' + esc(o.name) + '</button></b>' + (see ? '<small>' + mdw(o.day) + '</small>' : '') + '</div>' + bar +
      (see && o.open ? side(o.buy, 'buy') + side(o.sell, 'sell') + '<span class="p9-note">' + esc(Object.keys(o.ps).map(function (p) { return (L.prog(p) || {}).name || ''; }).join(' · ')) + '</span>' : '<span class="p9-note">전문가 ' + tot + '명이 다른 의견을 냈어요 · 누가 · 언제 말했는지는 방송 날 링크나 로그인 후에 보여요</span>') + '</article>';
  }
  N.splitCount = function () { return splitDays(weekFrom(), L.today()).length; };
  N.splitTeaser = function () {   /* 노트 홈 4번째 코너 카드 */
    var L1 = splitDays(weekFrom(), L.today()), see = L.canSee('ticket');
    var t = L1.length ? '이번 주 의견이 갈린 종목 ' + L1.length + '개' : '이번 주는 모두 같은 쪽이었어요';
    var sub = L1.length ? (see ? L1.slice(0, 3).map(function (o) { return o.name; }).join(' · ') : '같은 날 구매와 판매가 함께 나온 종목') : '지난달 모음을 볼 수 있어요';
    return '<button class="cn" data-go="split"><div class="kick">⚖️ 의견이 갈린 날 <span>· 방송 다음 날</span></div><h3>' + esc(t) + '</h3><div class="meta"><span class="sub">' + esc(sub) + '</span></div></button>';
  };
  N.splitScreen = function () {
    var see = L.canSee('ticket'), wk = splitDays(weekFrom(), L.today()), mon = splitDays(L.addD(L.today(), -30), L.addD(weekFrom(), -1));
    var h = '<div class="p9 p9-note-v" style="padding:0"><h1 class="p9-title">의견이 갈린 날</h1><p class="p9-sub" style="margin:0 2px">같은 날, 같은 종목을 다르게 본 기록이에요. 누가 맞았는지는 따지지 않아요.</p>' +
      '<div class="p9-acts2"><button class="p9-btn p9-btn--soft" data-p9n="card|split">카드로 보내기</button><button class="p9-btn p9-btn--line" data-p9n="howsplit">어떻게 골랐나요</button></div>';
    h += wk.length ? '<h2 class="p9-sh">이번 주</h2>' + wk.map(function (o) { return splitCard(o, see); }).join('') : '<div class="p9-card"><b>이번 주는 모두 같은 쪽이었어요</b><span class="p9-note">같은 날 구매와 판매가 함께 나온 종목이 없었어요.</span></div>';
    if (mon.length) h += '<h2 class="p9-sh">지난달 모음</h2>' + mon.slice(0, 12).map(function (o) { return splitCard(o, see); }).join('');
    if (!see) h += '<div class="p9-lock"><div class="p9-lt">' + IC.lock + '누가 · 언제 · 무슨 말</div><p>방송 날 오픈카톡방 입장권 링크나 로그인으로 볼 수 있어요.</p>' + (L.loggedIn() ? '' : '<div class="p9-lb"><button class="p9-btn p9-btn--kakao" data-p9n="login">카카오로 로그인</button></div>') + '</div>';
    return h + '<p class="p9-disc">' + L.DISC + '</p></div>';
  };

  /* ───────── 오늘의 테마 확장 (⑧2 · ⑧3) ───────── */
  function bizFrom() { var d = L.today(), n = 0; while (n < BIZ_DAYS) { var w = L.wdOf(d); if (w !== 0 && w !== 6) n++; if (n < BIZ_DAYS) d = L.addD(d, -1); } return d; }
  function themes() {
    var f = L.feed() || {}, map = f.stock_themes || {}, from = bizFrom(), member = L.canSee('member'), see = L.canSee('ticket'), TH = {};
    L.pubEps().forEach(function (e) {
      if (e.air_date < from) return;
      var rows = e.locked ? (e.mentions || []).map(function (m) { return { code: m.code, name: m.name, n: m.n || 1, xs: m.xs || [], hid: false, guessed: false, last: e.air_date, op: null }; }) :
        L.shownPicks(e).map(function (k) { return { code: k.stock_code, name: k.stock_name, n: 1, xs: [k.expert_id || k.expert_name], hid: L.isHidden(k), guessed: !!k.guessed, last: e.air_date, op: sideOf(k), x: L.xName(k.expert_id, k.expert_name), p: (L.prog(e.program_id) || {}).name || '' }; });
      rows.forEach(function (r) {
        if (r.hid && !member) return;   /* 히든주는 ③ 로그인에서만 · ①②는 건수에서도 빠져요 (⑧8) */
        (map[r.code] || []).forEach(function (t) {
          if (!t || t === '기타') return;
          var o = TH[t] || (TH[t] = { name: t, st: {}, n: 0, xs: {}, ps: {}, last: '' });
          var s = o.st[r.code] || (o.st[r.code] = { code: r.code, name: r.name, n: 0, last: '', hid: r.hid, guessed: r.guessed, ops: {}, x: r.x, p: r.p });
          s.n += r.n; o.n += r.n; r.xs.forEach(function (x) { o.xs[x] = 1; }); o.ps[e.program_id] = 1;
          if (r.last >= s.last) { s.last = r.last; s.x = r.x; s.p = r.p; } if (r.op) s.ops[r.op] = 1; if (r.last > o.last) o.last = r.last;
        });
      });
    });
    return Object.keys(TH).map(function (k) { var o = TH[k]; o.list = Object.keys(o.st).map(function (c) { return o.st[c]; }).sort(function (a, b) { return a.last < b.last ? 1 : a.last > b.last ? -1 : b.n - a.n; }); o.nx = Object.keys(o.xs).length; o.np = Object.keys(o.ps).length; return o; })
      .filter(function (o) { return o.list.length >= 2; }).sort(function (a, b) { return b.list.length - a.list.length || b.n - a.n; });
  }
  function themeCard(o, see) {
    return '<button class="p9-thc" data-p9n="theme|' + esc(o.name) + '"><span class="k">오늘의 테마</span><b>' + esc(o.name) + '</b><span>' + o.list.length + '종목 · 최근 ' + BIZ_DAYS + '일 ' + o.n + '회 · 전문가 ' + o.nx + '명</span>' +
      '<span class="p9-thl">' + o.list.slice(0, 4).map(function (s) { return '<i>' + (s.hid ? '[히든주] ' : '') + esc(s.name) + '</i>'; }).join('') + '</span></button>';
  }
  N.themeTeaser = function () {
    var L1 = themes(); if (!L1.length) return '';
    var see = L.canSee('ticket');
    return '<div class="sec" style="margin-top:6px"><h2>오늘의 테마</h2><span class="sub">최근 ' + BIZ_DAYS + '영업일 방송 기준</span></div><div class="p9-ths">' + L1.slice(0, 6).map(function (o) { return themeCard(o, see); }).join('') + '</div>';
  };
  N.themeHTML = function (name) {
    var o = themes().filter(function (x) { return x.name === name; })[0]; if (!o) return '<p class="p9-note">이 테마는 최근 ' + BIZ_DAYS + '일 방송에 2종목 이상 나오지 않았어요.</p>';
    var see = L.canSee('ticket');
    var glance = '최근 ' + BIZ_DAYS + '영업일 방송에서 ' + o.name + ' 테마 ' + o.list.length + '개 종목이 ' + o.n + '번 언급됐어요. 전문가 ' + o.nx + '명 · 프로그램 ' + o.np + '개에서 나왔어요.';   /* ⑧3 코드 템플릿 (AI 호출 없음) */
    return '<div class="p9-dl"><div><dt>한눈에 보기</dt><dd>' + esc(glance) + '</dd></div></div>' +
      '<button class="p9-link" data-p9n="howtheme">어떻게 셌나요' + IC.chev + '</button>' +
      '<div class="p9-list">' + o.list.map(function (s) {
        var multi = s.ops.buy && s.ops.sell;
        return '<button class="p9-row" data-p9n="stock|' + esc(s.code) + '|' + esc(s.name) + '"><span class="p9-m"><b>' + (s.hid ? '<span class="p9-tag p9-tag--hid">히든주</span>' : '') + esc(s.name) + (s.guessed ? ' (추정)' : '') + (multi ? ' <span class="p9-tag">의견 갈림</span>' : '') + '</b><span>' + (see ? md(s.last) + ' · ' + esc(s.p || '') + (s.x ? ' · ' + esc(s.x) : '') : '최근 ' + BIZ_DAYS + '일 ' + s.n + '회') + '</span></span><span class="p9-r">' + IC.chev + '</span></button>';
      }).join('') + '</div><p class="p9-note">' + esc(L.DISC) + '</p>';
  };
  var HOW_THEME = '<div class="p9-dl"><div><dt>기간</dt><dd>최근 ' + BIZ_DAYS + '영업일 방송에서 나온 종목만 셌어요.</dd></div><div><dt>N종목</dt><dd>서로 다른 종목 수예요. 같은 종목이 여러 번 나와도 1종목이고, 목록에는 종목마다 가장 최근 방송 1건만 보여요.</dd></div><div><dt>테마</dt><dd>방송에 나온 종목에만 리딩노트가 직접 붙인 테마예요. 2종목 이상 나온 테마만 카드로 보여요.</dd></div><div><dt>뺀 것</dt><dd>「기타」 테마와 히든 종목(로그인 전)은 빼요. 방송 내용으로 추정한 종목은 건수에는 넣어요.</dd></div></div>';
  var HOW_SPLIT = '<div class="p9-dl"><div><dt>고르는 기준</dt><dd>같은 날 · 같은 종목에서 「구매」와 「판매」 의견이 함께 나온 것만 골라요. 프로그램이 달라도 넣어요.</dd></div><div><dt>보여 주지 않는 것</dt><dd>누가 맞았는지, 그 뒤 주가는 보여 주지 않아요. 방송에서 나온 사실만 모았어요.</dd></div><div><dt>발언</dt><dd>한쪽이 여러 명이면 이름을 묶고 대표 발언 1줄만 보여요. 발언 요약은 운영자가 확인해요.</dd></div></div>';

  /* ───────── 카드로 보내기 (⑥5 · ⑦10) ───────── */
  function cardData(kind, id) {
    if (kind === 'ep') {
      var e = L.epById(id), p = e && L.prog(e.program_id) || {}; if (!e) return null;
      var hs = L.hints(e);
      return { top: mdw(e.air_date) + ' · ' + (p.name || '방송'), big: '오늘 방송 종목 ' + L.pickCount(e) + '개', sub: hs.length ? '히든 힌트 ' + hs.map(function (h) { return h.hint + (h.sector ? ' · ' + h.sector : ''); }).slice(0, 2).join(' / ') : '방송에서 나온 종목을 정리했어요' };
    }
    var n = N.splitCount();
    return { top: '이번 주 · ' + md(weekFrom()) + '–' + md(L.today()), big: n ? '의견이 갈린 종목 ' + n + '개' : '이번 주는 모두 같은 쪽', sub: '같은 날 · 같은 종목을 다르게 본 기록' };
  }
  function drawCard(c) {
    var cv = document.createElement('canvas'), W = 1080, H = 1080; cv.width = W; cv.height = H; var g = cv.getContext('2d');
    var gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, '#5B54F0'); gr.addColorStop(1, '#9B7BFF'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    var F = '"Pretendard Variable", Pretendard, "Apple SD Gothic Neo", sans-serif';
    g.fillStyle = 'rgba(255,255,255,.18)'; rr(g, 80, 90, 0, 72, 36); g.font = '700 38px ' + F; var tw = g.measureText(c.top).width; rr(g, 80, 90, tw + 64, 72, 36); g.fill(); g.fillStyle = '#fff'; g.fillText(c.top, 112, 139);
    g.font = '800 92px ' + F; wrap(g, c.big, 80, 330, W - 160, 112);
    g.font = '500 44px ' + F; g.fillStyle = 'rgba(255,255,255,.9)'; wrap(g, c.sub, 80, 620, W - 160, 62);
    g.font = '600 34px ' + F; g.fillStyle = 'rgba(255,255,255,.85)'; g.fillText('리딩노트 · 방송 기록 보관소 · leadingnote.co.kr', 80, H - 150);
    g.font = '500 28px ' + F; g.fillStyle = 'rgba(255,255,255,.72)'; g.fillText('방송에서 나온 내용을 기록한 정보예요. 투자 권유가 아니에요.', 80, H - 96);
    return cv;
    function rr(g2, x, y, w, h, r) { g2.beginPath(); g2.moveTo(x + r, y); g2.arcTo(x + w, y, x + w, y + h, r); g2.arcTo(x + w, y + h, x, y + h, r); g2.arcTo(x, y + h, x, y, r); g2.arcTo(x, y, x + w, y, r); g2.closePath(); }
    function wrap(g2, t, x, y, mw, lh) { var line = '', yy = y; String(t).split('').forEach(function (ch) { var test = line + ch; if (g2.measureText(test).width > mw && line) { g2.fillText(line, x, yy); line = ch; yy += lh; } else line = test; }); if (line) g2.fillText(line, x, yy); }
  }
  N.card = function (kind, id, doc) {
    var c = cardData(kind, id), d = doc || (L.lnWin() || {}).document; if (!c || !d) return;
    var cv = drawCard(c), url = cv.toDataURL('image/png');
    var o = d.getElementById('p9-sheet'); if (o) o.remove();
    var s = d.createElement('div'); s.id = 'p9-sheet'; s.className = 'p9-sheet'; s.setAttribute('role', 'dialog'); s.setAttribute('aria-modal', 'true'); s.setAttribute('aria-label', '카드로 보내기');
    s.innerHTML = '<div><span class="grab" aria-hidden="true"></span><div class="hd"><b>카드로 보내기</b><button class="x" data-x="1" aria-label="닫기">×</button></div>' +
      '<img src="' + url + '" alt="' + esc(c.big) + ' 카드" style="width:100%;border-radius:20px;aspect-ratio:1/1">' +
      '<p class="p9-note">카드에는 날짜 · 프로그램 · 종목 개수 · 히든 힌트만 들어가요. 종목명 · 전문가 이름은 넣지 않아요.</p>' +
      '<div class="p9-acts2"><button class="p9-btn p9-btn--pri" data-share="1">공유하기</button><a class="p9-btn p9-btn--line" href="' + url + '" download="leadingnote-card.png">이미지 저장</a></div></div>';
    d.body.appendChild(s);
    s.addEventListener('click', function (e) {
      if (e.target === s || e.target.closest('[data-x]')) return s.remove();
      if (e.target.closest('[data-share]')) {
        cv.toBlob(function (b) {
          var file = b && new File([b], 'leadingnote-card.png', { type: 'image/png' }), nav = (d.defaultView || T).navigator;
          if (file && nav.canShare && nav.canShare({ files: [file] })) nav.share({ files: [file], text: '리딩노트 · leadingnote.co.kr' }).catch(function () { });
          else P9.toast('이 기기에서는 바로 공유가 안 돼요. 「이미지 저장」 뒤 카톡방에 올려 주세요.');
        });
      }
    });
  };
  P9.card = function (kind, id) { N.card(kind, id); };

  /* ───────── 시트 (노트 문서 안) ───────── */
  N.sheet = function (doc, title, html) {
    var o = doc.getElementById('p9-sheet'); if (o) o.remove();
    var s = doc.createElement('div'); s.id = 'p9-sheet'; s.className = 'p9-sheet'; s.setAttribute('role', 'dialog'); s.setAttribute('aria-modal', 'true'); s.setAttribute('aria-label', title);
    s.innerHTML = '<div><span class="grab" aria-hidden="true"></span><div class="hd"><b>' + esc(title) + '</b><button class="x" data-x="1" aria-label="닫기">×</button></div>' + html + '</div>';
    doc.body.appendChild(s); var y0 = null;
    s.addEventListener('click', function (e) { if (e.target === s || e.target.closest('[data-x]')) s.remove(); });
    s.firstChild.addEventListener('touchstart', function (e) { y0 = e.touches[0].clientY; }, { passive: true });
    s.firstChild.addEventListener('touchend', function (e) { if (y0 != null && e.changedTouches[0].clientY - y0 > 90 && s.firstChild.scrollTop <= 0) s.remove(); y0 = null; });
    var x = s.querySelector('.x'); if (x) x.focus();
  };
  /* note.html 이 [data-p9n] 를 누르면 불러요 */
  N.click = function (el, doc) {
    var p = String(el.getAttribute('data-p9n') || '').split('|');
    if (p[0] === 'stock') { var w = L.lnWin(); try { T.__shell.show('ln', 'home'); } catch (e) { } setTimeout(function () { var w2 = L.lnWin(); if (w2) w2.A.stock(p[1]); }, 120); return; }
    if (p[0] === 'theme') return N.sheet(doc, p[1] + ' 테마', N.themeHTML(p[1]));
    if (p[0] === 'howtheme') return N.sheet(doc, '어떻게 셌나요', HOW_THEME);
    if (p[0] === 'howsplit') return N.sheet(doc, '어떻게 골랐나요', HOW_SPLIT);
    if (p[0] === 'card') return N.card(p[1], p[2], doc);
    if (p[0] === 'login') { var w3 = L.lnWin(); try { w3.A.joinKakao(); } catch (e) { } }
    if (p[0] === 'term') { var t = (P9.terms || []).filter(function (x) { return String(x.id) === String(p[1]); })[0]; if (t) N.sheet(doc, t.w, '<div class="p9-dl"><div><dt>한 줄 뜻</dt><dd><b>' + esc(t.one) + '</b></dd></div><div><dt>쉽게 말하면</dt><dd>' + esc(t.easy) + '</dd></div></div>'); }
  };
  P9.addCss([
    '.p9-split{display:flex;gap:4px;height:40px;border-radius:12px;overflow:hidden;font-weight:800;font-size:14px}',
    '.p9-split span{display:flex;align-items:center;justify-content:center;min-width:64px;white-space:nowrap}',
    '.p9-split .b{background:var(--ln-buy);color:var(--ln-on-buy)}.p9-split .s{background:var(--ln-sell-tint);color:var(--ln-sell)}',
    '.p9-side{display:flex;flex-direction:column;gap:4px;padding:10px 12px;border-radius:14px;background:var(--ln-inset)}',
    '.p9-side span{display:flex;align-items:center;gap:6px;font-weight:700;font-size:var(--ln-f-sub);flex-wrap:wrap}',
    '.p9-side p{margin:0;line-height:1.55}',
    '.p9-sh{margin:8px 2px 0;font-size:var(--ln-f-h);font-weight:800}',
    '.p9-ths{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}',
    '.p9-thc{border:0;border-radius:20px;background:var(--ln-card);box-shadow:var(--ln-shadow);padding:16px;min-height:148px;display:flex;flex-direction:column;gap:4px;text-align:left;cursor:pointer;color:var(--ln-ink)}',
    '.p9-thc .k{font-size:12px;font-weight:800;color:var(--ln-pri)}',
    '.p9-thc b{font-size:19px;font-weight:800}',
    '.p9-thc > span{font-size:var(--ln-f-min,13px);color:var(--ln-sub);line-height:1.45}',
    '.p9-thl{display:flex;flex-wrap:wrap;gap:4px;margin-top:auto}',
    '.p9-thl i{font-style:normal;font-size:12px;font-weight:700;background:var(--ln-inset);border-radius:8px;padding:2px 6px;color:var(--ln-ink)}',
    '@media (min-width:680px){.p9-ths{grid-template-columns:repeat(3,minmax(0,1fr))}}'
  ]);
  /* 노트 문서에 2030 부품 CSS 넣기 */
  P9.frameHooks.push({ id: 'note', re: /(^|\/)note(\.html)?([?#]|$)/, fn: function (w, d) {
    var st = d.createElement('style'); st.id = 'p9-css'; st.textContent = P9.cssText(); d.head.appendChild(st);
    if (w.__noteApi && w.__noteApi.draw) w.__noteApi.draw();
  } });
  P9.noteApply = function () {   /* 다른 화면에서 「의견이 갈린 날」 · 테마로 보낼 때 */
    var w = L.frameOf(/(^|\/)note(\.html)?([?#]|$)/), want = P9.noteWant; if (!w || !want || !w.__noteApi) return;
    P9.noteWant = null;
    if (want.corner === 'split') w.__noteApi.go('split');
    else if (want.corner === 'theme') { w.__noteApi.go('home'); setTimeout(function () { N.click({ getAttribute: function () { return 'theme|' + want.arg; } }, w.document); }, 200); }
  };
  P9.scan();
})();
