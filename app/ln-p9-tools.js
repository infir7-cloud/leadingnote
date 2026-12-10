/* 리딩노트 · 12/9 패치 도구 (ln-p9-tools.js) — 셸(index.html)에서 ln-p9-screens.js 다음에 불러요
   · 종목 검색(⑤5): 시세 대신 방송 기록으로 찾아요. 프로그램 버튼 → 프로그램별 최근 종목 → 검색 결과 → 종목 기록(종목 상세)
     상담(consult)은 검색에 안 나와요 · 공개(①)는 종목명 + 「최근 30일 N회」만(날짜 · 전문가 없음, ⑦9)
   · 방송 용어 사전(⑥4): 목록 · 상세(한 줄 뜻 → 쉽게 말하면 → 방송에서는 → 헷갈리는 말 → 이 말이 나온 최근 방송 → 이전·다음)
     발언 문장 속 용어에 밑줄 → 누르면 아래에서 올라오는 시트. 뜻풀이는 투자 판단 없이 말뜻만 (운영자 검수 후 게시)
   · 도구 탭 첫 화면에 두 메뉴를 넣어요 */
(function () {
  'use strict';
  var T = window, P9 = T.__p9; if (!P9 || P9.tools) return; P9.tools = true;
  var L = P9.lib, esc = L.esc, md = L.md, IC = L.IC;
  var ST = P9.t = { q: '', sort: 'recent', prog: '', cat: '전체' };

  /* ───────── 용어 (1차 30개 · 운영실 terms 표가 있으면 그쪽이 우선) ───────── */
  var CATS = ['전체', '사고팔기', '차트', '수급', '실적·가치', '시장'];
  var TERMS = [
    ['눌림목', '사고팔기', '오르던 주가가 잠시 내려와 쉬는 구간', '계단을 오르다 한 칸 내려와 숨을 고르는 자리예요. 다시 오를지는 아무도 몰라요.', '「눌림목에서 조금씩 보시죠」처럼 말해요.', '조정 · 지지선'],
    ['물타기', '사고팔기', '가진 종목이 내려갔을 때 더 사서 평균 단가를 낮추는 일', '1만 원에 산 주식이 8천 원이 됐을 때 더 사면 평균 산 값이 내려가요. 대신 그 종목에 돈이 더 묶여요.', '「물타기보다는 기다리시죠」처럼 말해요.', '불타기 · 분할매수'],
    ['불타기', '사고팔기', '가진 종목이 올랐을 때 더 사는 일', '오르는 중에 더 사서 비중을 늘리는 거예요. 평균 산 값은 올라가요.', '「불타기는 자제하시고요」처럼 말해요.', '물타기'],
    ['분할매수', '사고팔기', '한 번에 다 사지 않고 여러 번에 나눠 사는 일', '살 돈을 몇 번으로 나눠 날짜나 가격을 달리해 사는 방법이에요.', '「분할로 접근하시죠」처럼 말해요.', '분할매도 · 물타기'],
    ['분할매도', '사고팔기', '한 번에 다 팔지 않고 여러 번에 나눠 파는 일', '가진 주식을 몇 번으로 나눠 파는 방법이에요.', '「일부 차익 실현」이라고도 말해요.', '익절 · 비중 축소'],
    ['손절', '사고팔기', '손해를 보고 파는 일', '산 값보다 낮은 값에 팔아 더 큰 손해를 막으려는 거예요. 손절매의 줄임말이에요.', '「손절 라인은 ○○원」처럼 말해요.', '익절 · 손절가'],
    ['익절', '사고팔기', '이익을 보고 파는 일', '산 값보다 높은 값에 팔아 이익을 확정하는 거예요.', '「일부 익절하시죠」처럼 말해요.', '손절 · 분할매도'],
    ['비중', '사고팔기', '내 전체 투자금 가운데 그 종목이 차지하는 몫', '100만 원 중 30만 원이 한 종목이면 비중이 30%예요.', '「비중을 줄이세요 · 늘리세요」처럼 말해요.', '비중 축소 · 리밸런싱'],
    ['관망', '사고팔기', '사거나 팔지 않고 지켜보는 것', '지금은 움직이지 않고 상황을 보겠다는 뜻이에요.', '「당분간 관망」처럼 말해요.', '지켜보기'],
    ['리밸런싱', '사고팔기', '종목별 비중을 처음 정한 대로 다시 맞추는 일', '많이 오른 종목은 조금 팔고 덜 오른 종목은 조금 사서 비율을 되돌리는 거예요.', '「연말 리밸런싱」처럼 말해요.', '비중'],
    ['지지선', '차트', '주가가 내려오다 자주 멈췄던 가격대', '바닥처럼 받쳐 준 적이 있는 가격이에요. 늘 버티는 건 아니에요.', '「지지선을 지키느냐가 관건」처럼 말해요.', '저항선 · 눌림목'],
    ['저항선', '차트', '주가가 오르다 자주 막혔던 가격대', '천장처럼 막힌 적이 있는 가격이에요.', '「저항선 돌파 여부」처럼 말해요.', '지지선 · 돌파'],
    ['돌파', '차트', '막혀 있던 가격대를 넘어서는 것', '저항선이나 전에 높았던 값을 넘어서는 걸 말해요.', '「전고점 돌파」처럼 말해요.', '저항선 · 신고가'],
    ['박스권', '차트', '주가가 일정한 위아래 범위 안에서만 오르내리는 상태', '상자 안에 갇힌 것처럼 비슷한 구간을 오가요.', '「박스권 상단」처럼 말해요.', '지지선 · 저항선'],
    ['골든크로스', '차트', '짧은 기간 평균 가격선이 긴 기간 평균선을 아래에서 위로 뚫는 것', '최근 가격 흐름이 긴 흐름보다 강해졌다는 그림이에요.', '「5일선과 20일선 골든크로스」처럼 말해요.', '데드크로스 · 이동평균선'],
    ['데드크로스', '차트', '짧은 기간 평균 가격선이 긴 기간 평균선을 위에서 아래로 뚫는 것', '골든크로스의 반대 그림이에요.', '「데드크로스가 났어요」처럼 말해요.', '골든크로스'],
    ['이동평균선', '차트', '며칠 동안의 종가 평균을 이어 그린 선', '5일선은 최근 5일 평균, 20일선은 20일 평균이에요.', '「20일선 위에 있어요」처럼 말해요.', '골든크로스'],
    ['거래량', '차트', '하루 동안 사고팔린 주식 수', '얼마나 많이 손바뀜이 있었는지 보여 줘요.', '「거래량이 실렸어요」처럼 말해요.', '거래대금'],
    ['수급', '수급', '누가 사고 누가 파는지의 흐름', '외국인 · 기관 · 개인 중 누가 많이 사고 파는지를 말해요.', '「수급이 좋아요」처럼 말해요.', '순매수 · 외국인'],
    ['순매수', '수급', '산 양이 판 양보다 많은 것', '외국인이 100주 사고 60주 팔면 40주 순매수예요.', '「기관 순매수 상위」처럼 말해요.', '순매도 · 수급'],
    ['공매도', '수급', '없는 주식을 빌려서 먼저 팔고 나중에 사서 갚는 거래', '값이 내려가면 이익이 나는 구조예요.', '「공매도 잔고」처럼 말해요.', '대차 · 수급'],
    ['반대매매', '수급', '빌린 돈으로 산 주식을 증권사가 강제로 파는 것', '담보가 모자라면 증권사가 정해진 시점에 팔아 버려요.', '「반대매매 물량」처럼 말해요.', '신용 · 미수'],
    ['신용', '수급', '증권사에서 돈을 빌려 주식을 사는 것', '내 돈보다 많이 살 수 있지만, 빌린 돈이라 이자가 붙고 반대매매 위험이 있어요.', '「신용 잔고가 늘었어요」처럼 말해요.', '반대매매'],
    ['시가총액', '실적·가치', '주가 × 주식 수, 회사 전체를 시장 값으로 매긴 크기', '회사 몸집을 가늠할 때 써요.', '「시총 1조 원」처럼 줄여 말해요.', '대형주'],
    ['PER', '실적·가치', '주가가 한 해 이익의 몇 배인지 나타낸 숫자', '주가 ÷ 주당순이익이에요. 업종마다 보통 수준이 달라요.', '「PER 10배」처럼 말해요.', 'PBR · 실적'],
    ['PBR', '실적·가치', '주가가 회사 순자산의 몇 배인지 나타낸 숫자', '주가 ÷ 주당순자산이에요.', '「PBR 1배 아래」처럼 말해요.', 'PER'],
    ['어닝 서프라이즈', '실적·가치', '발표한 실적이 시장 예상보다 크게 좋은 것', '반대로 크게 나쁘면 어닝 쇼크라고 해요.', '「3분기 어닝 서프라이즈」처럼 말해요.', '실적 시즌'],
    ['테마주', '시장', '같은 이야깃거리로 함께 움직이는 종목 묶음', '로봇 · 2차전지처럼 한 주제로 묶여 같이 오르내려요.', '「로봇 테마」처럼 말해요.', '대장주'],
    ['대장주', '시장', '한 테마나 업종에서 가장 앞서 움직이는 종목', '그 묶음의 대표처럼 먼저 움직이는 종목을 말해요.', '「반도체 대장주」처럼 말해요.', '테마주'],
    ['상한가', '시장', '하루에 오를 수 있는 가장 높은 값', '우리 시장은 전날 종가보다 30%까지 오를 수 있어요.', '「상한가 마감」처럼 말해요.', '하한가']
  ].map(function (a, i) { return { id: i + 1, w: a[0], cat: a[1], one: a[2], easy: a[3], heard: a[4], near: a[5] }; });
  P9.terms = TERMS;
  function serverTerms() {   /* 운영실이 고친 뜻풀이 (status=게시) 로 덮어써요 */
    var c = L.client(); if (!c) return setTimeout(serverTerms, 800);
    L.q(c.from('ln_terms').select('id,word,cat,one,easy,heard,near,status').eq('status', 'published').limit(200)).then(function (r) {
      if (!r || r.error || !r.data || !r.data.length) return;
      TERMS = r.data.map(function (x) { return { id: x.id, w: x.word, cat: x.cat || '시장', one: x.one || '', easy: x.easy || '', heard: x.heard || '', near: x.near || '' }; }); P9.terms = TERMS; buildRe();
    });
  }
  serverTerms();
  var RE = null; function buildRe() { RE = new RegExp('(' + TERMS.map(function (t) { return t.w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).sort(function (a, b) { return b.length - a.length; }).join('|') + ')', 'g'); }
  buildRe();
  function termOf(w) { return TERMS.filter(function (t) { return t.w === w; })[0] || null; }
  /* 발언 문장 속 용어 밑줄 (한 문장에 같은 말은 처음 한 번만) */
  P9.termify = function (text) {
    var seen = {}; return esc(text).replace(RE, function (m) { if (seen[m]) return m; seen[m] = 1; var t = termOf(m); return t ? '<button class="p9-term" data-a="p9" data-v="term|' + t.id + '">' + m + '</button>' : m; });
  };

  L.lnWin && P9.addCss([
    '.p9-term{border:0;background:none;padding:0;margin:0;font:inherit;color:inherit;text-decoration:underline;text-decoration-style:dotted;text-decoration-color:var(--ln-pri);text-underline-offset:4px;text-decoration-thickness:2px;cursor:pointer;min-height:0}',
    '.p9-search{display:flex;align-items:center;gap:8px;background:var(--ln-card);border-radius:999px;padding:0 6px 0 18px;box-shadow:var(--ln-shadow);min-height:52px}',
    '.p9-search input{flex:1;border:0;background:none;font:inherit;font-size:16px;color:var(--ln-ink);min-height:48px;outline:none}',
    '.p9-search input::placeholder{color:var(--ln-placeholder)}',
    '.p9-search button{width:44px;height:44px;border:0;border-radius:50%;background:var(--ln-pri);color:var(--ln-on-pri);display:grid;place-items:center;cursor:pointer}',
    '.p9-hs{display:flex;gap:10px;overflow-x:auto;scrollbar-width:none;margin:0 -20px;padding:2px 20px 4px;scroll-snap-type:x mandatory}',
    '.p9-hs::-webkit-scrollbar{display:none}',
    '.p9-hs > *{scroll-snap-align:start}',
    '.p9-sc{flex:none;width:148px;min-height:88px;border:0;border-radius:18px;background:var(--ln-inset);padding:14px;display:flex;flex-direction:column;gap:4px;text-align:left;cursor:pointer;color:var(--ln-ink)}',
    '.p9-sc b{font-size:var(--ln-f-body);font-weight:800;line-height:1.35}',
    '.p9-sc span{font-size:var(--ln-f-min,13px);color:var(--ln-muted);line-height:1.45}',
    '@media (min-width:1080px){.p9-hs{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));overflow:visible;margin:0;padding:0}.p9-sc{width:auto}}',
    '@media (min-width:680px) and (max-width:1079px){.p9-hs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));overflow:visible;margin:0;padding:0}.p9-sc{width:auto}}',
    '.p9-tg{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}',
    '.p9-tc{border:0;border-radius:20px;background:var(--ln-card);box-shadow:var(--ln-shadow);padding:16px;display:flex;flex-direction:column;gap:6px;text-align:left;cursor:pointer;color:var(--ln-ink);min-height:112px}',
    '.p9-tc b{font-size:18px;font-weight:800}',
    '.p9-tc span{font-size:var(--ln-f-min,13px);color:var(--ln-sub);line-height:1.5}',
    '.p9-tday{border-radius:26px;padding:22px 20px;background:var(--ln-pri);color:var(--ln-on-pri);display:flex;flex-direction:column;gap:10px}',
    '.p9-tday .k{font-size:var(--ln-f-min,13px);opacity:.85;font-weight:700}',
    '.p9-tday b{font-size:28px;font-weight:800;letter-spacing:-.02em}',
    '.p9-tday p{margin:0;font-size:var(--ln-f-body);line-height:1.6;opacity:.95}',
    '.p9-tday button{align-self:flex-start;min-height:44px;border:0;border-radius:999px;background:var(--ln-card);color:var(--ln-pri);font-weight:800;padding:0 16px;cursor:pointer}',
    '.p9-dl{display:flex;flex-direction:column;gap:14px}',
    '.p9-dl > div{display:flex;flex-direction:column;gap:4px}',
    '.p9-dl dt{font-size:var(--ln-f-min,13px);font-weight:800;color:var(--ln-pri)}',
    '.p9-dl dd{margin:0;font-size:var(--ln-f-body);line-height:1.6}',
    '.p9-sheet{position:fixed;inset:0;z-index:70;display:flex;align-items:flex-end;justify-content:center;background:var(--ln-overlay)}',
    '.p9-sheet > div{width:100%;max-width:560px;max-height:84%;overflow:auto;background:var(--ln-card);border-radius:24px 24px 0 0;padding:10px 20px calc(24px + env(safe-area-inset-bottom,0px));display:flex;flex-direction:column;gap:12px}',
    '.p9-sheet .grab{width:44px;height:5px;border-radius:9px;background:var(--ln-line-strong);align-self:center;margin:4px 0}',
    '.p9-sheet .hd{display:flex;align-items:center;justify-content:space-between;gap:8px}',
    '.p9-sheet .hd b{font-size:var(--ln-f-h);font-weight:800}',
    '.p9-sheet .x{width:44px;height:44px;border:0;border-radius:12px;background:var(--ln-chip);font-size:20px;cursor:pointer;color:var(--ln-ink)}',
    '@media (min-width:768px){.p9-sheet{align-items:center}.p9-sheet > div{border-radius:24px}}'
  ]);

  /* ───────── 종목 검색 (⑤5) ───────── */
  function searchIndex() {
    var see = L.canSee('ticket'), M = {};
    L.pubEps().forEach(function (e) {
      var p = L.prog(e.program_id) || {};
      if (e.locked) { (e.mentions || []).forEach(function (m) { var o = M[m.code] || (M[m.code] = { code: m.code, name: m.name, n: 0, n30: 0, last: '', ps: {}, xs: {}, lastP: '', lastX: '' }); o.n += m.n || 1; if (e.air_date >= L.addD(L.today(), -29)) o.n30 += m.n || 1; o.ps[e.program_id] = 1; if (e.air_date > o.last) o.last = e.air_date; }); return; }
      L.shownPicks(e).forEach(function (k) {
        if (k.kind === 'consult') return;   /* 상담은 어디에도 안 나와요 */
        var o = M[k.stock_code] || (M[k.stock_code] = { code: k.stock_code, name: k.stock_name, n: 0, n30: 0, last: '', ps: {}, xs: {}, lastP: '', lastX: '' });
        o.n++; if (e.air_date >= L.addD(L.today(), -29)) o.n30++; o.ps[e.program_id] = 1; o.xs[k.expert_id || k.expert_name] = 1;
        if (e.air_date >= o.last) { o.last = e.air_date; o.lastP = p.name || ''; o.lastX = L.xName(k.expert_id, k.expert_name); }
      });
    });
    return { see: see, list: Object.keys(M).map(function (c) { return M[c]; }) };
  }
  function sRow(o, see) {
    var meta = see && o.last ? md(o.last) + ' · ' + esc(o.lastP) + (o.lastX ? ' · ' + esc(o.lastX) : '') : '최근 30일 ' + o.n30 + '회';
    return '<button class="p9-row" data-a="p9" data-v="stock|' + esc(o.code) + '|' + esc(o.name) + '"><span class="p9-m"><b>' + esc(o.name) + ' <span style="font-weight:600;color:var(--ln-muted);font-size:13px">' + esc(o.code) + '</span></b><span>' + meta + '</span></span><span class="p9-r">방송 ' + o.n + '회' + IC.chev + '</span></button>';
  }
  function searchScreen() {
    var X = searchIndex(), q = ST.q.trim(), body;
    var box = '<form class="p9-search" data-p9form="search" role="search"><input type="search" name="q" value="' + esc(q) + '" placeholder="종목명이나 종목코드" aria-label="종목 검색" autocomplete="off"><button type="submit" aria-label="찾기">' + (IC.search || '⌕') + '</button></form>';
    if (q) {
      var qq = q.toLowerCase(), R = X.list.filter(function (o) { return o.name.toLowerCase().indexOf(qq) > -1 || o.code.indexOf(qq) === 0; });
      R.sort(ST.sort === 'many' ? function (a, b) { return b.n - a.n || (a.last < b.last ? 1 : -1); } : function (a, b) { return a.last < b.last ? 1 : a.last > b.last ? -1 : b.n - a.n; });
      body = '<div class="p9-card"><div class="p9-h"><b>「' + esc(q) + '」 검색 결과 ' + R.length + '개</b></div>' +
        '<div class="p9-chips"><button class="p9-chip" data-a="p9" data-v="ssort|recent" aria-pressed="' + (ST.sort !== 'many') + '">최근 방송순</button><button class="p9-chip" data-a="p9" data-v="ssort|many" aria-pressed="' + (ST.sort === 'many') + '">많이 나온 순</button></div>' +
        (R.length ? '<div class="p9-list">' + R.slice(0, 50).map(function (o) { return sRow(o, X.see); }).join('') + '</div>' : '<p class="p9-note">방송에서 나온 기록이 없어요. 이름을 다시 확인해 주세요.</p>') + '</div>';
    } else {
      var ps = L.progs().slice().sort(function (a, b) { return lastOf(b.id) < lastOf(a.id) ? -1 : 1; });
      var shownP = ST.prog ? ps.filter(function (p) { return p.id === ST.prog; }) : ps;
      body = '<div class="p9-chips" role="group" aria-label="프로그램"><button class="p9-chip" data-a="p9" data-v="sprog|" aria-pressed="' + (!ST.prog) + '">전체</button>' + ps.map(function (p) { return '<button class="p9-chip" data-a="p9" data-v="sprog|' + esc(p.id) + '" aria-pressed="' + (ST.prog === p.id) + '">' + esc(p.name) + '</button>'; }).join('') + '</div>' +
        shownP.map(function (p) {
          var seen = {}, cards = [];
          L.pubEps().filter(function (e) { return e.program_id === p.id; }).forEach(function (e) {
            if (e.locked) (e.mentions || []).forEach(function (m) { if (!seen[m.code] && cards.length < 6) { seen[m.code] = 1; cards.push({ code: m.code, name: m.name, sub: '최근 방송 종목' }); } });
            else L.shownPicks(e).forEach(function (k) { if (k.kind === 'consult' || seen[k.stock_code] || cards.length >= 6) return; seen[k.stock_code] = 1; cards.push({ code: k.stock_code, name: k.stock_name, sub: X.see ? md(e.air_date) + ' · ' + L.xName(k.expert_id, k.expert_name) : '최근 방송 종목' }); });
          });
          if (!cards.length) return '';
          return '<section class="p9-card"><div class="p9-h"><b>' + esc(p.name) + '</b><small>최근 종목</small></div><div class="p9-hs">' + cards.map(function (c) { return '<button class="p9-sc" data-a="p9" data-v="stock|' + esc(c.code) + '|' + esc(c.name) + '"><b>' + esc(c.name) + '</b><span>' + esc(c.sub) + '</span></button>'; }).join('') + '</div></section>';
        }).join('');
    }
    return '<main class="p9 p9-sv"><p class="p9-sub" style="margin:0 2px">방송에서 나온 종목을 찾아요 · 시세가 아니라 방송 기록이에요</p>' + box + body + '<p class="p9-disc">' + L.DISC + '</p></main>';
  }
  function lastOf(pid) { var d = ''; L.pubEps().forEach(function (e) { if (e.program_id === pid && e.air_date > d) d = e.air_date; }); return d; }

  /* ───────── 용어 사전 (⑥4) ───────── */
  function dayTerm() { var d = L.today(), n = 0; for (var i = 0; i < d.length; i++) n = (n * 31 + d.charCodeAt(i)) % 9973; return TERMS[n % TERMS.length]; }
  function termsScreen() {
    var td = dayTerm(), list = TERMS.filter(function (t) { return ST.cat === '전체' || t.cat === ST.cat; });
    return '<main class="p9 p9-tv"><p class="p9-sub" style="margin:0 2px">방송에서 자주 나오는 말을 쉽게 풀었어요</p>' +
      '<section class="p9-tday"><span class="k">오늘의 용어</span><b>' + esc(td.w) + '</b><p>' + esc(td.one) + '</p><button data-a="p9" data-v="tdet|' + td.id + '">자세히 보기 ›</button></section>' +
      '<div class="p9-chips" role="group" aria-label="분류">' + CATS.map(function (c) { var n = c === '전체' ? TERMS.length : TERMS.filter(function (t) { return t.cat === c; }).length; return '<button class="p9-chip" data-a="p9" data-v="tcat|' + esc(c) + '" aria-pressed="' + (ST.cat === c) + '">' + esc(c) + ' <span class="n">' + n + '</span></button>'; }).join('') + '</div>' +
      '<div class="p9-tg">' + list.map(function (t) { return '<button class="p9-tc" data-a="p9" data-v="tdet|' + t.id + '"><b>' + esc(t.w) + '</b><span>' + esc(t.one) + '</span></button>'; }).join('') + '</div>' +
      '<p class="p9-disc">말뜻만 풀었어요. 사거나 팔라는 뜻이 아니에요.</p></main>';
  }
  function heardIn(t) {   /* 이 말이 나온 최근 방송: 발언 문장에서 자동으로 찾아요 (공개는 종목명만, ⑦9) */
    var out = [], see = L.canSee('ticket');
    L.pubEps().forEach(function (e) { if (out.length >= 3) return; L.shownPicks(e).forEach(function (k) { if (out.length < 3 && k.quote && k.quote.indexOf(t.w) > -1) out.push({ e: e, k: k }); }); });
    if (!out.length) return '';
    return '<div class="p9-card"><div class="p9-h"><b>이 말이 나온 최근 방송</b></div><div class="p9-list">' + out.map(function (x) {
      return '<button class="p9-row" data-a="p9" data-v="stock|' + esc(x.k.stock_code) + '|' + esc(x.k.stock_name) + '"><span class="p9-m"><b>' + esc(x.k.stock_name) + '</b><span>' + (see ? md(x.e.air_date) + ' · ' + esc(L.xName(x.k.expert_id, x.k.expert_name)) + ' · 「' + esc(x.k.quote.slice(0, 26)) + (x.k.quote.length > 26 ? '…' : '') + '」' : '방송 기록 보기') + '</span></span><span class="p9-r">' + IC.chev + '</span></button>';
    }).join('') + '</div></div>';
  }
  function termBody(t) {
    return '<dl class="p9-dl"><div><dt>한 줄 뜻</dt><dd><b>' + esc(t.one) + '</b></dd></div><div><dt>쉽게 말하면</dt><dd>' + esc(t.easy) + '</dd></div>' +
      (t.heard ? '<div><dt>방송에서는 이렇게 들려요</dt><dd>' + esc(t.heard) + '</dd></div>' : '') + (t.near ? '<div><dt>헷갈리는 말</dt><dd>' + esc(t.near) + '</dd></div>' : '') + '</dl>';
  }
  function termScreen(id) {
    var i = TERMS.map(function (t) { return String(t.id); }).indexOf(String(id)), t = TERMS[i]; if (!t) return termsScreen();
    var pv = TERMS[(i - 1 + TERMS.length) % TERMS.length], nx = TERMS[(i + 1) % TERMS.length];
    return '<main class="p9 p9-tv"><span class="p9-tag" style="align-self:flex-start">' + esc(t.cat) + '</span><h1 class="p9-title" style="margin:0">' + esc(t.w) + '</h1>' +
      '<div class="p9-card">' + termBody(t) + '</div>' + heardIn(t) +
      '<div class="p9-acts2"><button class="p9-btn p9-btn--soft" data-a="p9" data-v="tdet|' + pv.id + '">‹ ' + esc(pv.w) + '</button><button class="p9-btn p9-btn--soft" data-a="p9" data-v="tdet|' + nx.id + '">' + esc(nx.w) + ' ›</button></div>' +
      '<p class="p9-disc">말뜻만 풀었어요. 사거나 팔라는 뜻이 아니에요.</p></main>';
  }
  function termSheet(id) {
    var w = L.lnWin(), d = w && w.document, t = TERMS.filter(function (x) { return String(x.id) === String(id); })[0]; if (!d || !t) return;
    var o = d.getElementById('p9-sheet'); if (o) o.remove();
    var s = d.createElement('div'); s.id = 'p9-sheet'; s.className = 'p9-sheet'; s.setAttribute('role', 'dialog'); s.setAttribute('aria-modal', 'true'); s.setAttribute('aria-label', t.w + ' 뜻');
    s.innerHTML = '<div><span class="grab" aria-hidden="true"></span><div class="hd"><b>' + esc(t.w) + '</b><button class="x" data-x="1" aria-label="닫기">×</button></div>' + termBody(t) +
      '<button class="p9-btn p9-btn--soft p9-btn--block" data-go="' + t.id + '">용어 사전에서 보기 ›</button></div>';
    d.body.appendChild(s);
    var y0 = null;
    s.addEventListener('click', function (e) { if (e.target === s || e.target.closest('[data-x]')) s.remove(); var g = e.target.closest('[data-go]'); if (g) { s.remove(); openView('p9term', g.getAttribute('data-go')); } });
    s.firstChild.addEventListener('touchstart', function (e) { y0 = e.touches[0].clientY; }, { passive: true });
    s.firstChild.addEventListener('touchend', function (e) { if (y0 != null && e.changedTouches[0].clientY - y0 > 90 && s.firstChild.scrollTop <= 0) s.remove(); y0 = null; });
    d.addEventListener('keydown', function esc2(e) { if (e.key === 'Escape') { s.remove(); d.removeEventListener('keydown', esc2); } });
    var x = s.querySelector('.x'); if (x) x.focus();
  }

  /* ───────── 화면 잇기 ───────── */
  function openView(t, id) {
    try { if (T.__shell && T.__shell.show) T.__shell.show('ln', 'home'); } catch (e) { }
    var tries = 0; (function go() {
      var w = L.lnWin(); if (!w || !w.__p9) { if (tries++ < 20) setTimeout(go, 150); return; }
      w.S.stack = (w.S.stack || []).filter(function (v) { return v.t !== t; }); w.S.stack.push({ t: t, id: String(id || '') }); w.render(); try { w.scrollTo(0, 0); } catch (e) { }
    })();
  }
  P9.openView = openView;
  P9.addHook(function (w, d) {
    var VT = { p9search: '종목 검색', p9terms: '방송 용어 사전', p9term: '용어' };
    var oVT = w.viewTitle; w.viewTitle = function (v) { if (v && VT[v.t]) return v.t === 'p9term' ? ((TERMS.filter(function (t) { return String(t.id) === String(v.id); })[0] || {}).w || '용어') : VT[v.t]; return oVT.apply(this, arguments); };
    function wrap() {
      if (w.screenExperts.__p9t) return;
      var o = w.screenExperts, f = function () { var v = w.view(); try { if (v && v.t === 'p9search') return searchScreen(); if (v && v.t === 'p9terms') return termsScreen(); if (v && v.t === 'p9term') return termScreen(v.id); } catch (e) { console.warn('[p9 tools]', e); } return o.apply(this, arguments); };
      f.__p9t = true; f.__p9 = o.__p9; w.screenExperts = f;
    }
    wrap(); setInterval(wrap, 1500);
    d.addEventListener('submit', function (e) { var f = e.target.closest && e.target.closest('[data-p9form="search"]'); if (!f) return; e.preventDefault(); ST.q = (f.q.value || '').slice(0, 30); w.render(); var i = d.querySelector('[data-p9form="search"] input'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } });
  });
  Object.assign(P9.acts, {
    ssort: function (a, el, w) { ST.sort = a[0]; w.render(); },
    sprog: function (a, el, w) { ST.prog = a[0] || ''; w.render(); },
    tcat: function (a, el, w) { ST.cat = a[0]; w.render(); },
    tdet: function (a) { openView('p9term', a[0]); },
    term: function (a) { termSheet(a[0]); },
    search: function () { openView('p9search'); },
    terms: function () { openView('p9terms'); }
  });

  /* ───────── 도구 탭 첫 화면에 메뉴 넣기 ───────── */
  P9.frameHooks.push({ id: 'tools', re: /(^|\/)tools(\.html)?([?#]|$)/, fn: function (w, d) {
    if (typeof w.viewHome !== 'function') return;
    var st = d.createElement('style'); st.textContent = '.p9-tt{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:0 0 1.25rem}.p9-tt button{border:0;border-radius:20px;background:var(--ln-tint,#EEF0FF);color:var(--ln-ink,#191F28);padding:16px;min-height:104px;text-align:left;display:flex;flex-direction:column;gap:4px;cursor:pointer;font:inherit}.p9-tt b{font-size:17px;font-weight:800}.p9-tt span{font-size:14px;color:var(--ln-sub,#4E5968);line-height:1.45}';
    d.head.appendChild(st);
    var oh = w.viewHome;
    w.viewHome = function () {
      var h = oh.apply(this, arguments);
      var add = '<section class="sec"><h2 class="sech">방송 기록 도구</h2><div class="p9-tt"><button type="button" data-p9t="search"><b>종목 검색</b><span>방송에서 나온 종목 찾기</span></button><button type="button" data-p9t="terms"><b>방송 용어 사전</b><span>방송에서 들은 말 쉽게</span></button></div></section>';
      var i = h.indexOf('<div class="pagehead">'); return i > -1 ? h.slice(0, i) + add + h.slice(i) : add + h;
    };
    d.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-p9t]'); if (!b) return; e.preventDefault(); openView(b.getAttribute('data-p9t') === 'search' ? 'p9search' : 'p9terms'); }, true);
    try { w.render(); } catch (e) { }
  } });
  P9.scan();
})();
