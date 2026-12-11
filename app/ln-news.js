/* 리딩노트 · 오늘의 재료 뉴스 (ln-theme.js가 불러와요. index.html은 고칠 필요 없어요)
   - 리딩 모음 홈 '오늘의 5줄' 바로 아래에 재료 뉴스 4건 + '전체 보기'
   - 전체 화면(#ln/news): 특징주 · 공시 · 시황 · 이번주 칩으로 골라 보기
   - 데이터: Supabase material_news (평일 예약 작업이 골라 저장 · 가장 최근 날짜만 보여줘요)
   - 종목명 → 네이버증권 · '종목 보기' → 리딩노트 종목 화면(지수는 네이버), # 테마 → 네이버 '관련주' 검색, 기사 원문 → 언론사
   - 사라·팔라는 말은 쓰지 않아요. 요약은 기사 내용을 짧게 옮긴 것이에요. */
(function(){
  if (window.__lnNewsOn) return; window.__lnNewsOn = true;
  var N = window.__lnNews = { rows: null, day: '', kind: '전체', err: null, at: 0 };
  var KINDS = ['전체', '특징주', '공시', '시황', '이번주'];
  var HOME_N = 4;
  function tx(s){ return esc(s).replace(/%(?=[가-힣])/g, '%\u2060').replace(/([0-9원])(?=[대선])/g, '$1\u2060'); }   /* (12/10) 「12%대」가 「12%」/「대」로 끊기지 않게 */
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmt(c){ c = Number(c); return (c > 0 ? '+' : c < 0 ? '−' : '') + Math.abs(c).toFixed(2) + '%'; }
  function dayLbl(d){ var p = String(d || '').split('-'); if (p.length !== 3) return ''; var w = '일월화수목금토'.charAt(new Date(+p[0], +p[1] - 1, +p[2]).getDay()); return (+p[1]) + '.' + (+p[2]) + ' (' + w + ')'; }
  function search(q){ return 'https://m.search.naver.com/search.naver?query=' + encodeURIComponent(q); }
  function stockUrl(s){
    if (s.idx) return 'https://m.stock.naver.com/domestic/index/' + encodeURIComponent(s.idx) + '/total';
    if (s.c) return 'https://m.stock.naver.com/domestic/stock/' + encodeURIComponent(s.c) + '/total';
    return search(s.n + ' 주가');
  }
  var IC = {
    chev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',
    out: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>'
  };

  var CSS = [
    '.mn-sub{font-size:.8125rem;color:var(--ink2);margin:.1rem 0 .5rem}',
    '.mn-day{font-size:.75rem;font-weight:700;color:var(--ink2);background:var(--sunk);border-radius:.4rem;padding:.1rem .45rem;margin-left:.4rem}',
    '.mn-list{display:flex;flex-direction:column}',
    '.mn-it{display:flex;flex-direction:column;gap:.45rem;padding:.95rem 0;border-top:1px solid var(--line);min-width:0}',
    '.mn-list>.mn-it:first-child{border-top:0}',
    '.mn-hd{font-size:1.0625rem;font-weight:800;line-height:1.45;letter-spacing:-.02em;margin:0;color:var(--ink);word-break:keep-all}',
    '.mn-hd a{color:inherit;text-decoration:none}.mn-hd a svg{width:.85rem;height:.85rem;margin-left:.25rem;vertical-align:-.05em;fill:none;stroke:var(--ink2);stroke-width:2;stroke-linecap:round;stroke-linejoin:round}',
    '.mn-k{display:inline-block;vertical-align:.12em;font-size:.6875rem;font-weight:800;letter-spacing:.02em;color:var(--t2-acc-ink,var(--accent));background:var(--accent-soft,var(--sunk));border-radius:.3rem;padding:.12rem .4rem;margin-right:.35rem}',
    '.mn-st{display:flex;flex-wrap:wrap;align-items:center;gap:.25rem .5rem;font-size:.9375rem}',
    '.mn-st a,.mn-st span.nm{font-weight:700;color:var(--ink);text-decoration:underline;text-decoration-color:var(--line);text-decoration-thickness:2px;text-underline-offset:.25em}',
    '.mn-st span.nm{text-decoration:none}',
    '.mn-st button.nm{border:0;background:none;padding:.35rem 0;margin:-.35rem 0;font:inherit;font-weight:700;color:var(--ink);cursor:pointer;text-decoration:underline;text-decoration-color:var(--line);text-decoration-thickness:2px;text-underline-offset:.25em}',
    '.mn-st .mn-dot{color:var(--sn)}',
    '.mn-c{font-size:.8125rem;font-weight:800;border-radius:.3rem;padding:.05rem .4rem;font-variant-numeric:tabular-nums}',
    '.mn-c.up{color:var(--up);background:var(--up-soft)}.mn-c.down{color:var(--down);background:var(--down-soft)}',
    '.mn-sm{font-size:.9375rem;color:var(--ink2);line-height:1.55;margin:0;word-break:keep-all}',
    '.mn-ft{display:flex;flex-wrap:wrap;align-items:center;gap:.4rem}',
    '.mn-src{font-size:.75rem;color:var(--sn);margin-right:.1rem}',
    '.mn-th{font-size:.75rem;font-weight:700;color:var(--ink2);text-decoration:none;border:1px dashed var(--line);border-radius:999px;padding:.15rem .55rem}',
    '.mn-th::before{content:"# ";color:var(--t2-acc-ink,var(--accent))}',
    '.mn-all{display:flex;align-items:center;justify-content:space-between;width:100%;padding:.85rem 0 1rem;border:0;border-top:1px solid var(--line);background:none;color:var(--ink);font:inherit;font-weight:700;font-size:.9375rem;cursor:pointer}',
    '.mn-all svg{width:1.15rem;height:1.15rem;fill:none;stroke:var(--sn);stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}',
    '.mn-chips{display:flex;gap:.4rem;overflow-x:auto;max-width:100%;min-width:0;scrollbar-width:none;padding:.25rem 0 .75rem}',
    '.mn-chips::-webkit-scrollbar{display:none}',
    '.mn-chip{flex:none;font:inherit;font-size:.875rem;font-weight:700;color:var(--ink);background:var(--sunk);border:0;border-radius:999px;padding:.45rem .85rem;cursor:pointer}',
    '.mn-chip[aria-pressed="true"]{background:var(--accent);color:var(--on-accent)}',
    '.mn-disc{font-size:.75rem;color:var(--sn);padding:.6rem 0 .9rem;border-top:1px solid var(--line);line-height:1.5;margin:0}',
    '.mn-empty{font-size:.9375rem;color:var(--ink2);padding:.75rem 0 1rem}',
    '.mn-bc{display:inline-block;vertical-align:.12em;margin-left:.3rem;font-size:.6875rem;font-weight:800;color:#fff;background:var(--t2-acc-ink,#5B4CF0);border-radius:.4rem;padding:.12rem .4rem}' +
    '.mn-old{margin:0 0 .5rem;padding:.5rem .75rem;border-radius:12px;background:var(--t2-ys,#FFF4DB);color:var(--warn,#B25E00);font-size:.875rem;font-weight:700}'
  ].join('\n');

  // ── 데이터
  function client(){ try { return window.__lnAuth && window.__lnAuth.sb; } catch (e) { return null; } }
  function cfg(){ var w = window; for (var i = 0; i < 6; i++) { try { if (w.__SB && w.__SB.projectId) return w.__SB; } catch (e) {} if (w === w.parent) break; try { w = w.parent; } catch (e) { break; } } return null; }
  function take(rows){
    rows = rows || [];
    rows = rows.filter(function(r){ return !r.hidden; });   /* (12/11) 운영실에서 숨긴 뉴스는 화면·복사·이미지 어디에도 안 나와요 */
    var day = rows.length ? rows[0].d : '';
    N.rows = rows.filter(function(r){ return r.d === day && !r.hidden; }).sort(function(a, b){ return (a.ord || 0) - (b.ord || 0); });
    N.day = day; N.err = null; N.at = Date.now(); redraw();
  }
  var COLS = 'd,slot,kind,headline,summary,stocks,chg,themes,press,url,ord';
  // (12/10) 뉴스 탭 맨 위 브리핑: market_brief 가장 최근 1줄 (없으면 히어로의 지표·일정 칸만 숨겨요)
  N.brief = null;
  /* (12/11) 새 열(브리핑 제목·이슈·숨기기, 뉴스 한 줄 요약·숨기기)은 DB에 열이 생긴 뒤부터 읽어요. 열이 없으면 예전 열로 다시 받아요 */
  function getRows(table, colsList, order, limit){
    var c = client(), k = cfg(), i = 0;
    function one(){
      var cols = colsList[i];
      if (c) { var q0 = c.from(table).select(cols); order.forEach(function(o){ q0 = q0.order(o[0], { ascending: o[1] }); });
        return Promise.resolve(q0.limit(limit)).then(function(r){ if (r.error) throw r.error; return r.data || []; }); }
      if (!k) return Promise.reject(new Error('no-config'));
      return fetch('https://' + k.projectId + '.supabase.co/rest/v1/' + table + '?select=' + cols + '&order=' + order.map(function(o){ return o[0] + '.' + (o[1] ? 'asc' : 'desc'); }).join(',') + '&limit=' + limit, { headers: { apikey: k.anonKey, Authorization: 'Bearer ' + k.anonKey } })
        .then(function(r){ if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
    }
    function next(e){ i++; if (i >= colsList.length) throw e; return one().catch(next); }
    return one().catch(next);
  }
  var B_COLS = 'd,slot,tiles,sched,made_at';
  function loadBrief(){
    return getRows('market_brief', [B_COLS + ',title,issues,sched_ops,tiles_off,hidden', B_COLS], [['made_at', false]], 1)
      .then(function(a){ var b = (a || [])[0] || null; N.brief = b && !b.hidden ? b : null; redraw(); })   /* 가장 최근 브리핑을 숨겼으면 지난 것을 대신 꺼내지 않아요 */.catch(function(){});
  }
  function load(){
    loadBrief();
    var COLS2 = COLS + ',made_at';
    return getRows('material_news', [COLS2 + ',one_line,hidden', COLS2, COLS], [['d', false], ['ord', true]], 80)
      .then(take).catch(function(e){ N.err = String(e && e.message || e); redraw(); });
  }

  // ── 그리기
  function W(){ var out = null; Array.prototype.forEach.call(document.querySelectorAll('iframe'), function(f){ try { if (/(^|\/)ln(\.html)?([?#]|$)/.test(f.contentDocument.URL)) out = f.contentWindow; } catch (e) {} }); return out; }
  function redraw(){ var w = W(); try { if (w && w.__mn) { var v = w.view(); if ((v && v.t === 'mnews') || (!v && w.S.tab === 'home')) w.render(); } } catch (e) {} }

  function item(r){
    var st = Array.isArray(r.stocks) ? r.stocks : [], bcTag = bcOf(r, bcMap());
    var names = st.map(function(s){ if (s.c && !s.idx && /^[0-9A-Z]{6}$/.test(String(s.c))) return '<button type="button" class="nm" data-a="mnStock" data-v="' + esc(s.c) + '|' + esc(s.n || '') + '">' + esc(s.n) + '</button>'; var u = stockUrl(s); return '<a href="' + esc(u) + '" target="_blank" rel="noopener noreferrer">' + esc(s.n) + '</a>'; }).join('<span class="mn-dot">·</span>');
    var chg = pxOn() && r.chg != null && r.chg !== '' ? '<span class="mn-c ' + (Number(r.chg) >= 0 ? 'up' : 'down') + '">' + fmt(r.chg) + '</span>' : '';
    var th = (r.themes || []).map(function(t){ return '<a class="mn-th" href="' + esc(search(t + ' 관련주')) + '" target="_blank" rel="noopener noreferrer">' + esc(t) + '</a>'; }).join('');
    return '<article class="mn-it">' +
      // 제목을 누르면 기사 원문 (11/26) · 종목은 이름을 눌러요 ('종목 보기' 버튼은 이름과 같은 일이라 뺐어요)
      '<h3 class="mn-hd"><span class="mn-k">' + esc(r.kind) + '</span>' + (/^https?:\/\//.test(r.url || '') ? '<a href="' + esc(r.url) + '" target="_blank" rel="noopener noreferrer">' + tx(r.headline) + IC.out + '</a>' : tx(r.headline)) + (bcTag ? '<span class="mn-bc">' + esc(bcTag) + '</span>' : '') + '</h3>' +
      (names || chg ? '<div class="mn-st">' + names + chg + '</div>' : '') +
      // 부연 설명(요약)은 빼고 제목만 보여요
      '<div class="mn-ft"><span class="mn-src">' + esc(r.press) + '</span>' + th + '</div>' +
      '</article>';
  }
  var DISC = '<p class="mn-disc">개인투자자가 눈여겨볼 기사를 골라 짧게 옮겼어요. 등락률은 기사 작성 시점 기준이라 지금 시세와 다를 수 있어요. 사거나 팔라는 권유가 아니에요.</p>';

  // 오늘(한국 시간) 기사가 아직 없으면 '지난 기사'라고 분명히 알려요 (평일 09:47 · 15:47에 올라와요)
  function todayK(){ return new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10); }
  function staleNote(){
    if (!N.day || N.day >= todayK()) return '';
    var d = new Date(Date.now() + 9 * 3600e3), wd = d.getUTCDay(), hm = d.getUTCHours() * 60 + d.getUTCMinutes();
    var when = wd === 0 || wd === 6 ? '주말이라 마지막 평일 기사예요' : hm < 9 * 60 + 50 ? '오늘 기사는 오전 10시쯤 올라와요' : '오늘 기사를 정리하는 중이에요';
    return '<p class="mn-old">' + esc(dayLbl(N.day)) + ' 기사예요 · ' + when + '</p>';
  }
  // 최근 7일 방송 종목 (코드 → '어제 고수외전' 같은 이름) · 홈 스크립트(ln-home.js)가 받아 둔 방송 자료를 써요
  function bcMap(){
    var out = {}, bc = window.__lnHome && window.__lnHome.bc; if (!bc || !bc.episodes) return out;
    var P = {}; (bc.programs || []).forEach(function(p){ P[p.id] = p.name; });
    var today = todayK(), from = new Date(Date.now() + 9 * 3600e3 - 7 * 864e5).toISOString().slice(0, 10), yest = new Date(Date.now() + 9 * 3600e3 - 864e5).toISOString().slice(0, 10);
    bc.episodes.filter(function(e){ return e.published && !e.canceled && e.air_date >= from && e.air_date <= today; })
      .sort(function(a, b){ return a.air_date < b.air_date ? 1 : -1; })
      .forEach(function(e){ (e.picks || []).forEach(function(k){
        if (!k.stock_code || (k.kind === 'secret' && !k.revealed) || out[k.stock_code]) return;
        var p = String(e.air_date).split('-'), when = e.air_date === today ? '오늘' : e.air_date === yest ? '어제' : (+p[1]) + '.' + (+p[2]);
        out[k.stock_code] = when + ' ' + (P[e.program_id] || '방송') + ' 종목';
      }); });
    return out;
  }
  function bcOf(r, M){ var st = Array.isArray(r.stocks) ? r.stocks : []; for (var i = 0; i < st.length; i++) { if (st[i] && st[i].c && !st[i].idx && M[st[i].c]) return M[st[i].c]; } return ''; }
  // 홈 위쪽에 올릴 기사: 특징주·공시·이번주 + 국내 종목이 붙은 시황(해외 이슈가 국내 종목을 움직일 때) · 최근 방송 종목 관련 기사는 2건까지 맨 앞으로
  function pickTop(n){
    if (!N.rows || !N.rows.length) return [];
    var M = bcMap(), domestic = function(r){ return (r.stocks || []).some(function(s){ return s && s.c && !s.idx; }); };
    var C = N.rows.filter(function(r){ return r.kind !== '시황' || domestic(r); });
    if (!C.length) C = N.rows.slice();
    var hot = C.filter(function(r){ return bcOf(r, M); }).slice(0, 2);
    return hot.concat(C.filter(function(r){ return hot.indexOf(r) < 0; })).slice(0, n);
  }
  N.top = pickTop;
  function homeN(){ var d = new Date(Date.now() + 9 * 3600e3), wd = d.getUTCDay(), m = d.getUTCHours() * 60 + d.getUTCMinutes(); return wd >= 1 && wd <= 5 && m >= 540 && m < 930 ? 6 : HOME_N; }   // 장중(09:00~15:30)엔 6건
  function homeSec(){
    if (!N.rows || !N.rows.length) return '';
    var top = pickTop(homeN());
    return '<section class="t2-sec mn-home"><div class="t2-h" style="cursor:default">오늘의 재료 뉴스<span class="mn-day">' + esc(dayLbl(N.day)) + '</span></div>' +
      '<p class="mn-sub">개인투자자가 눈여겨볼 기사만 골랐어요</p>' + staleNote() +
      '<div class="mn-list">' + top.map(item).join('') + '</div>' +
      '<button class="mn-all" data-a="mnOpen"><span>재료 뉴스 전체 ' + N.rows.length + '건 보기</span>' + IC.chev + '</button></section>';
  }
  // ── (12/10) 뉴스 탭: 고르고 → 한 글로 묶어 → 카톡·텔레그램에 붙여넣기 (뉴스 퍼나르기 시안 v2 기준)
  //    카드는 체크박스로만 골라요(카드별 복사 버튼 없음) · 출처 링크 안내는 머리말에만 · 「모두 선택」은 두지 않아요
  //    시세 스위치(⑤0)가 꺼져 있으면 등락률은 화면에도, 복사 글에도 넣지 않아요
  var SH = N.share = { sel: {}, edited: false, pv: '', fmt: 'kk', link: true, disc: true, head: true, tail: '' };
  try { var sv = JSON.parse(localStorage.getItem('ln.newsShare') || '{}'); if (sv.fmt === 'tg' || sv.fmt === 'kk') SH.fmt = sv.fmt; if (typeof sv.tail === 'string') SH.tail = sv.tail; if (sv.link === false) SH.link = false; if (sv.head === false) SH.head = false; if (sv.disc === false) SH.disc = false; } catch (e) {}
  function saveSH(){ try { localStorage.setItem('ln.newsShare', JSON.stringify({ fmt: SH.fmt, tail: SH.tail, link: SH.link, disc: SH.disc, head: SH.head })); } catch (e) {} }
  var SH_DISC = '※ 기사 내용을 요약한 참고 자료예요. 투자 권유가 아니에요.';
  function pxOn(){ try { return typeof window.__lnPxOn === 'function' ? !!window.__lnPxOn() : false; } catch (e) { return false; } }
  function keyOf(r){ return String(r.d) + '-' + String(r.ord) + '-' + String(r.headline || '').slice(0, 20); }
  function md(d){ var p = String(d || '').split('-'); return p.length === 3 ? (+p[1]) + '/' + (+p[2]) : ''; }
  /* (12/11) 한 줄 구어체 요약(one_line)이 있으면 그걸, 없거나 만들다 실패했으면 원래 요약을 써요 */
  function sumOf(r){ return String((r && (r.one_line || r.summary)) || '').trim(); }
  function names(r){ return (Array.isArray(r.stocks) ? r.stocks : []).map(function(x){ return x && x.n; }).filter(Boolean); }
  function oneTxt(r){
    var nm = names(r), url = /^https?:\/\//.test(r.url || '') ? r.url : '';
    if (SH.fmt === 'tg') { var a = ['📌 ' + r.headline]; if (sumOf(r)) a.push('• ' + sumOf(r)); if (nm.length) a.push('🏷 ' + nm.join(' · ')); if (SH.link && url) a.push('🔗 ' + (r.press || '') + ' ' + url); return a.join('\n'); }
    var b = ['[' + (r.kind || '뉴스') + '] ' + r.headline]; if (sumOf(r)) b.push(sumOf(r)); if (nm.length) b.push('관련: ' + nm.join(', ')); if (SH.link && url) b.push('출처: ' + (r.press || '') + ' ' + url); return b.join('\n');
  }
  function headTxt(n){ return SH.fmt === 'tg' ? '📰 ' + md(N.day) + ' 재료 뉴스 ' + n + '건' : '[' + md(N.day) + ' 재료 뉴스 ' + n + '건]'; }
  function picked(){ return (N.rows || []).filter(function(r){ return SH.sel[keyOf(r)]; }); }
  function bundle(){
    var L = picked(); if (!L.length) return '';
    var out = (SH.head ? [headTxt(L.length)] : []).concat(L.map(oneTxt)).join('\n\n');
    if (SH.disc) out += '\n\n' + SH_DISC;
    if (SH.tail.trim()) out += '\n\n' + SH.tail.trim();
    return out;
  }
  function visibleRows(){ return N.kind === '전체' ? N.rows : N.rows.filter(function(r){ return r.kind === N.kind; }); }
  function card(r){
    var k = keyOf(r), on = !!SH.sel[k], st = Array.isArray(r.stocks) ? r.stocks : [];
    var nms = st.map(function(x){ if (x.c && !x.idx && /^[0-9A-Z]{6}$/.test(String(x.c))) return '<button type="button" class="nm" data-a="mnStock" data-v="' + esc(x.c) + '|' + esc(x.n || '') + '">' + esc(x.n) + '</button>'; return '<span class="nm">' + esc(x.n) + '</span>'; }).join('<span class="mn-dot">·</span>');
    var chg = pxOn() && r.chg != null && r.chg !== '' ? '<span class="mn-c ' + (Number(r.chg) >= 0 ? 'up' : 'down') + '">' + fmt(r.chg) + '</span>' : '';
    var hd = /^https?:\/\//.test(r.url || '') ? '<a href="' + esc(r.url) + '" target="_blank" rel="noopener noreferrer">' + tx(r.headline) + IC.out + '</a>' : tx(r.headline);
    return '<article class="ns-card' + (on ? ' on' : '') + '" data-k="' + esc(k) + '">' +
      '<label class="ns-ck"><input type="checkbox" data-mnsel="' + esc(k) + '"' + (on ? ' checked' : '') + ' aria-label="이 뉴스 고르기"></label>' +
      '<div class="ns-bd"><div class="ns-meta"><span class="mn-k">' + esc(r.kind) + '</span><span>' + esc(r.press || '') + '</span></div>' +
      '<h3 class="mn-hd">' + hd + '</h3>' + (sumOf(r) ? '<p class="ns-sum">' + tx(sumOf(r)) + '</p>' : '') +
      (nms || chg ? '<div class="mn-st">' + nms + chg + '</div>' : '') + '</div></article>';
  }
  // ── (12/10) 히어로: 날짜 제목 → 지표 타일(미국·환율·원자재·유럽) → 주요 이슈 6 → 오늘 일정
  //    지표 숫자는 시세라서 운영실 시세 스위치(⑤0)가 켜져 있을 때만 보여요. 이슈는 재료 뉴스에서, 일정은 브리핑에서 가져와요.
  function heroTitle(){
    var B = N.brief, d = (B && B.d) || N.day, p = String(d || '').split('-'); if (p.length !== 3) return '오늘의 시장 브리핑';
    var wd = '일월화수목금토'.charAt(new Date(+p[0], +p[1] - 1, +p[2]).getDay());
    return (+p[1]) + '월 ' + (+p[2]) + '일(' + wd + ') ' + (B && String(B.title || '').trim() ? String(B.title).trim().replace(/\)\s/g, ')\u00a0') : B && B.slot === 'post' ? '장 마감 후 브리핑' : '장 시작 전 브리핑');   /* title: 운영실에서 고친 제목 */
  }
  /* (12/11) 운영실에서 뺀 지표(tiles_off) · 직접 쓴 일정(sched_ops)을 반영해요 */
  function bTiles(){ var B = N.brief, off = B && Array.isArray(B.tiles_off) ? B.tiles_off : []; return B && Array.isArray(B.tiles) ? B.tiles.filter(function(t){ return t && off.indexOf(t.n) < 0; }) : []; }
  function bSched(){ var B = N.brief; if (!B) return []; var a = Array.isArray(B.sched_ops) && B.sched_ops.length ? B.sched_ops : Array.isArray(B.sched) ? B.sched : []; return a.filter(function(x){ return x && String(x.txt || '').trim(); }); }
  function sign(x){ var n = Number(String(x == null ? '' : x).replace(/,/g, '')); return isNaN(n) || n === 0 ? 0 : n > 0 ? 1 : -1; }
  function tilesHTML(){
    var T = bTiles();   /* 운영실에서 뺀 지표는 빠져 있어요 */
    if (!T.length || !pxOn()) return '';
    var G = [], by = {}; T.forEach(function(t){ var g = t.g || '지표'; if (!by[g]) { by[g] = []; G.push(g); } by[g].push(t); });
    return '<div class="hb-tiles">' + G.map(function(g){
      return '<div class="hb-t"><b class="hb-g">' + esc(g) + (by[g][0].at ? '<small>' + esc(by[g][0].at) + '</small>' : '') + '</b>' + by[g].map(function(t){
        var sg = sign(t.p != null ? t.p : t.c), cls = sg > 0 ? 'up' : sg < 0 ? 'down' : '', ar = sg > 0 ? '▲' : sg < 0 ? '▼' : '';
        var pc = t.p != null && t.p !== '' ? ' ' + (sg > 0 ? '+' : '') + esc(t.p) + '%' : '';
        return '<div class="hb-row"><span class="hb-n">' + esc(t.n) + '</span><span class="hb-v">' + esc(t.v) + '</span>' +
          (t.c != null && t.c !== '' || pc ? '<span class="hb-c ' + cls + '">' + ar + ' ' + esc(String(t.c == null ? '' : t.c).replace(/^[-+]/, '')) + pc + '</span>' : '') + '</div>';
      }).join('') + '</div>';
    }).join('') + '</div>';
  }
  /* (12/11) 운영실 「시장 브리핑」에서 이슈를 직접 적었으면 그걸 써요 (빈 줄은 빼요). 안 적었으면 재료 뉴스에서 골라요 */
  function pickIssues(){ var B = N.brief, O = B && Array.isArray(B.issues) ? B.issues.filter(function(x){ return x && String(x.t || '').trim(); }) : [];
    if (O.length) return O.slice(0, 6).map(function(x, i){ return { headline: String(x.t).trim(), summary: String(x.s || '').trim(), url: /^https?:\/\//.test(x.u || '') ? x.u : '', stocks: (Array.isArray(x.n) ? x.n : String(x.n || '').split(/[,·]/)).map(function(v){ return { n: String(v).trim() }; }).filter(function(v){ return v.n; }), ord: i, _ops: 1 }; });
    var R0 = N.rows || [], a = R0.filter(function(r){ return r.slot !== 'pm'; }); return a.concat(R0.filter(function(r){ return a.indexOf(r) < 0; })).slice(0, 6); }
  function firstSent(t){ var m = String(t || '').match(/^.*?[.!?](?=\s|$)/); return (m ? m[0] : String(t || '')).trim(); }
  function issuesHTML(){
    if (!pickIssues().length) return '';
    var L = pickIssues();
    return '<div class="hb-box"><b class="hb-bh">주요 이슈</b><ol class="hb-iss">' + L.map(function(r, i){
      var nm = names(r).slice(0, 2).join(' · ');
      return '<li><span class="hb-no">' + (i + 1) + '</span><span class="hb-it"><a href="' + esc(/^https?:\/\//.test(r.url || '') ? r.url : '#') + '" target="_blank" rel="noopener noreferrer">' + tx(r.headline) + '</a>' +
        (sumOf(r) ? '<small>' + tx(r.one_line ? sumOf(r) : firstSent(r.summary)) + '</small>' : '') + (nm ? '<em>' + esc(nm) + '</em>' : '') + '</span></li>';
    }).join('') + '</ol></div>';
  }
  function schedHTML(){
    var S = bSched(); if (!S.length) return '';
    return '<div class="hb-box"><b class="hb-bh">오늘 일정</b><ul class="hb-sch">' + S.slice(0, 10).map(function(x){
      return '<li' + (x.hot ? ' class="hot"' : '') + '><span class="hb-tm">' + esc(x.t || '') + '</span><span class="hb-wh">' + esc(x.where || '') + '</span><span class="hb-tx">' + esc(x.txt || '') + '</span></li>';
    }).join('') + '</ul></div>';
  }
  function heroHTML(){
    var tiles = tilesHTML(), iss = issuesHTML(), sch = schedHTML(); if (!tiles && !iss && !sch) return '';
    var tt = heroTitle(), cut = tt.indexOf(') ');
    return '<section class="hb"><div class="hb-top"><span class="hb-date">' + esc(cut > 0 ? tt.slice(0, cut + 1) : '') + '</span><h2 class="hb-h">' + esc(cut > 0 ? tt.slice(cut + 2) : tt) + '</h2><p class="hb-lead">오늘 꼭 볼 지표 · 이슈 · 일정을 한 장에 모았어요</p></div>' + tiles + '<div class="hb-cols' + (iss && sch ? '' : ' one') + '">' + iss + sch + '</div>' +
      '<p class="hb-note">' + (tiles ? '지표는 전날 종가·현지 시각 기준이에요. ' : '') + '시장 상황에 따라 바뀔 수 있어요.</p>' +
      '<div class="hb-acts"><button type="button" class="ns-btn pri" data-a="hbImg">이미지로 받기</button><span>카톡·텔레그램 방에 그대로 올릴 수 있어요</span></div></section>';
  }
  // ── 브리핑 이미지 (리딩노트 워터마크 · 1080px) — 화면에 보이는 것과 같은 내용만 그려요
  function wrapText(x, text, maxW){
    var out = [], line = ''; String(text || '').split(/(\s+)/).forEach(function(w){
      if (!w) return; var t = line + w;
      if (x.measureText(t).width <= maxW) { line = t; return; }
      if (line.trim()) { out.push(line.trim()); line = ''; }
      if (x.measureText(w).width <= maxW) { line = w.trim() ? w : ''; return; }
      for (var i = 0; i < w.length; i++) { var u = line + w[i]; if (x.measureText(u).width > maxW && line) { out.push(line); line = w[i]; } else line = u; }
    }); if (line.trim()) out.push(line.trim()); return out;
  }
  function drawBrief(doc){
    var F = '"Pretendard Variable", Pretendard, -apple-system, "Apple SD Gothic Neo", sans-serif';
    var W = 1080, P = 56, cv = doc.createElement('canvas'), x = cv.getContext('2d'); cv.width = W; cv.height = 4000;
    function font(sz, wt){ x.font = (wt || 600) + ' ' + sz + 'px ' + F; }
    function rr(X, Y, w, h, r, fill){ x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath(); x.fillStyle = fill; x.fill(); }
    var y = P, T = pxOn() ? bTiles() : [], S = bSched();
    var I = pickIssues();
    // 바탕은 마지막에 높이를 안 뒤 다시 그려요 → 먼저 내용 높이를 재요
    function render(draw){
      y = P;
      if (draw) { var g = x.createLinearGradient(0, 0, W, cv.height); g.addColorStop(0, '#E8ECFF'); g.addColorStop(.45, '#F3EEFF'); g.addColorStop(1, '#FFE8F1'); x.fillStyle = g; x.fillRect(0, 0, W, cv.height); }
      var tt = heroTitle(), cut = tt.indexOf(') '), dt = cut > 0 ? tt.slice(0, cut + 1) : '', hd = cut > 0 ? tt.slice(cut + 2) : tt;
      if (draw) {
        x.save(); var rg = x.createRadialGradient(W - 120, 60, 10, W - 120, 60, 420); rg.addColorStop(0, 'rgba(255,255,255,.85)'); rg.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = rg; x.fillRect(0, 0, W, 520); x.restore();
        if (dt) { font(28, 800); var dw = x.measureText(dt).width + 40; rr(P, y, dw, 52, 26, '#191F28'); x.fillStyle = '#FFFFFF'; x.fillText(dt, P + 20, y + 36); }
      }
      y += dt ? 72 : 0;
      font(64, 800); if (draw) { x.fillStyle = '#191F28'; x.fillText(hd, P, y + 58); } y += 80;
      font(28, 600); if (draw) { x.fillStyle = '#4E5968'; x.fillText('오늘 꼭 볼 지표 · 이슈 · 일정을 한 장에 모았어요', P, y + 28); } y += 64;
      if (T.length) {
        var G = [], by = {}; T.forEach(function(t){ var k = t.g || '지표'; if (!by[k]) { by[k] = []; G.push(k); } by[k].push(t); });
        // 두 기둥에 차곡차곡 (짧은 쪽에 다음 묶음) · 이름이 길면 숫자 위 줄로
        var gw = (W - P * 2 - 20) / 2, cy2 = [y, y];
        function itemH(t){ font(24, 600); var nw = x.measureText(t.n).width; font(34, 800); var vw = x.measureText(t.v).width; return nw + vw + 20 > gw - 48 ? 128 : 96; }
        G.forEach(function(gname){
          var col = cy2[0] <= cy2[1] ? 0 : 1, gx = P + col * (gw + 20), gy = cy2[col];
          var hh = 70 + by[gname].reduce(function(a, t){ return a + itemH(t); }, 0) + 8;
          if (draw) {
            rr(gx, gy, gw, hh, 28, '#FFFFFF');
            x.fillStyle = '#5B4DF7'; x.beginPath(); x.arc(gx + 30, gy + 40, 6, 0, Math.PI * 2); x.fill();
            font(30, 800); x.fillStyle = '#191F28'; x.fillText(gname, gx + 46, gy + 50);
            var at = by[gname][0].at; if (at) { font(22, 600); x.fillStyle = '#6B7684'; x.textAlign = 'right'; x.fillText(at, gx + gw - 24, gy + 48); x.textAlign = 'left'; }
            var ty = gy + 70;
            by[gname].forEach(function(t, n){
              var ih = itemH(t), two = ih > 96, sg = sign(t.p != null ? t.p : t.c), col2 = sg > 0 ? '#E5484D' : sg < 0 ? '#3B6FE0' : '#4E5968';
              if (n) { x.fillStyle = '#EEF0F4'; x.fillRect(gx + 24, ty - 6, gw - 48, 2); }
              font(24, 600); x.fillStyle = '#4E5968'; x.fillText(t.n, gx + 24, ty + 30);
              var vy = two ? ty + 70 : ty + 36;
              font(34, 800); x.fillStyle = '#191F28'; x.textAlign = 'right'; x.fillText(t.v, gx + gw - 24, vy);
              var cs = (sg > 0 ? '▲ ' : sg < 0 ? '▼ ' : '') + String(t.c == null ? '' : t.c).replace(/^[-+]/, '') + (t.p != null && t.p !== '' ? '  ' + (sg > 0 ? '+' : '') + t.p + '%' : '');
              font(24, 700); x.fillStyle = col2; x.fillText(cs, gx + gw - 24, vy + 36); x.textAlign = 'left';
              ty += ih;
            });
          }
          cy2[col] = gy + hh + 20;
        });
        y = Math.max(cy2[0], cy2[1]);
        y += 6;
      }
      function box(title, rows, measure){
        var h = 84 + rows.reduce(function(a, r){ return a + measure(r, false); }, 0) + 12, by0 = y;
        if (draw) { rr(P, by0, W - P * 2, h, 28, '#FFFFFF'); font(34, 800); x.fillStyle = '#191F28'; x.fillText(title, P + 30, by0 + 56); }
        var cy = by0 + 84; rows.forEach(function(r){ cy += measure(r, draw, cy); }); y = by0 + h + 20;
      }
      if (I.length) box('주요 이슈', I, function(r, dw, cy){
        font(32, 800); var hl = wrapText(x, r.headline, W - P * 2 - 150), nm = names(r).slice(0, 2).join(' · ');
        font(24, 600); var sub = sumOf(r) ? wrapText(x, r.one_line ? sumOf(r) : firstSent(r.summary), W - P * 2 - 150).slice(0, 2) : [];
        if (nm) sub.push('#' + nm);
        var h = hl.length * 44 + sub.length * 34 + 22;
        if (dw) {
          var idx = I.indexOf(r) + 1; x.beginPath(); x.arc(P + 56, cy + 22, 24, 0, Math.PI * 2); x.fillStyle = '#5B4DF7'; x.fill();
          font(26, 800); x.fillStyle = '#FFFFFF'; x.textAlign = 'center'; x.fillText(String(idx), P + 56, cy + 31); x.textAlign = 'left';
          font(32, 800); x.fillStyle = '#191F28'; hl.forEach(function(l, n){ x.fillText(l, P + 100, cy + 32 + n * 44); });
          sub.forEach(function(l, n){ var isTag = l.charAt(0) === '#'; font(24, isTag ? 700 : 500); x.fillStyle = isTag ? '#5B4DF7' : '#6B7684'; x.fillText(isTag ? l.slice(1) : l, P + 100, cy + 34 + hl.length * 44 + n * 34); });
        }
        return h;
      });
      if (S.length) box('오늘 일정', S.slice(0, 10), function(r, dw, cy){
        font(28, r.hot ? 800 : 600); var tl = wrapText(x, r.txt, W - P * 2 - 300), h = tl.length * 40 + 18;
        if (dw) {
          font(24, 600); x.fillStyle = '#6B7684'; x.fillText(r.t || '', P + 30, cy + 30);
          font(22, 800); x.fillStyle = '#5B4DF7'; x.fillText(r.where || '', P + 130, cy + 30);
          font(28, r.hot ? 800 : 600); x.fillStyle = '#191F28'; tl.forEach(function(l, n){ x.fillText(l, P + 220, cy + 30 + n * 40); });
        }
        return h;
      });
      // 워터마크 줄 (아래)
      y += 10;
      if (draw) {
        rr(P, y, 64, 64, 18, '#5B4DF7'); x.fillStyle = '#FFFFFF'; [[14, 14, 22], [14, 28, 30], [14, 42, 36]].forEach(function(b){ x.fillRect(P + b[0], y + b[1], b[2], 8); });
        font(34, 800); x.fillStyle = '#191F28'; x.fillText('리딩노트', P + 84, y + 32);
        font(24, 600); x.fillStyle = '#4E5968'; x.fillText('leadingnote.co.kr', P + 84, y + 62);
        font(20, 600); x.fillStyle = '#6B7684'; x.textAlign = 'right'; x.fillText('기사·지표를 정리한 참고 자료예요. 투자 권유가 아니에요.', W - P, y + 62); x.textAlign = 'left';
      }
      y += 64 + P;
    }
    render(false); var H = Math.ceil(y); cv.height = H; render(true);
    // 가운데 옅은 워터마크
    x.save(); x.translate(W / 2, H / 2); x.rotate(-Math.PI / 9); font(120, 800); x.fillStyle = 'rgba(91,77,247,0.06)'; x.textAlign = 'center'; x.fillText('리딩노트', 0, 0); x.restore();
    return cv;
  }
  function openImg(w){
    var d = w.document, cv = drawBrief(d), url = cv.toDataURL('image/png'), name = 'leadingnote-' + String((N.brief && N.brief.d) || N.day || 'brief') + '.png';
    var o = d.getElementById('hb-sheet'); if (o) o.remove();
    var s = d.createElement('div'); s.id = 'hb-sheet'; s.className = 'hb-sheet'; s.setAttribute('role', 'dialog'); s.setAttribute('aria-modal', 'true'); s.setAttribute('aria-label', '브리핑 이미지');
    s.innerHTML = '<div class="hb-sh"><div class="hb-shh"><b>브리핑 이미지</b><button type="button" class="hb-x" data-hbx="1" aria-label="닫기">×</button></div>' +
      '<img src="' + url + '" alt="' + esc(heroTitle()) + ' 이미지">' +
      '<div class="hb-shb"><button type="button" class="ns-btn pri" data-hbc="1">이미지 복사</button><button type="button" class="ns-btn" data-hbs="1">공유하기</button><a class="ns-btn" href="' + url + '" download="' + esc(name) + '">저장</a></div>' +
      '<p class="hb-note">복사가 안 되는 휴대폰은 「공유하기」나 「저장」 뒤 방에 올려 주세요.</p></div>';
    d.body.appendChild(s);
    function msg(t){ try { (w.toast || function(){})(t); } catch (e) {} }
    s.addEventListener('click', function(e){
      if (e.target === s || e.target.closest('[data-hbx]')) { s.remove(); return; }
      if (e.target.closest('[data-hbc]')) {
        try {
          var CI = w.ClipboardItem; if (!CI || !w.navigator.clipboard || !w.navigator.clipboard.write) throw 0;
          w.navigator.clipboard.write([new CI({ 'image/png': new Promise(function(res){ cv.toBlob(res, 'image/png'); }) })]).then(function(){ msg('이미지를 복사했어요. 방에 붙여넣기만 하면 돼요'); }, function(){ msg('이 기기에서는 이미지 복사가 막혀 있어요. 「공유하기」나 「저장」을 써 주세요'); });
        } catch (er) { msg('이 기기에서는 이미지 복사가 안 돼요. 「공유하기」나 「저장」을 써 주세요'); }
        return;
      }
      if (e.target.closest('[data-hbs]')) {
        cv.toBlob(function(b){
          var f = b && new File([b], name, { type: 'image/png' }), nav = w.navigator;
          if (f && nav.canShare && nav.canShare({ files: [f] })) nav.share({ files: [f], text: '리딩노트 · leadingnote.co.kr' }).catch(function(){});
          else msg('이 기기에서는 바로 공유가 안 돼요. 「저장」 뒤 방에 올려 주세요');
        }, 'image/png');
      }
    });
  }
  function screen(){
    if (!N.rows) return '<main class="t2"><section class="t2-sec"><p class="mn-empty">' + (N.err ? '재료 뉴스를 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.' : '재료 뉴스를 불러오는 중이에요…') + '</p></section></main>';
    if (!N.rows.length) return '<main class="t2"><section class="t2-sec"><p class="mn-empty">아직 올라온 재료 뉴스가 없어요. 평일 아침에 올라와요.</p></section></main>';
    var list = visibleRows();
    var chips = KINDS.map(function(k){ var n = k === '전체' ? N.rows.length : N.rows.filter(function(r){ return r.kind === k; }).length; if (!n) return '';
      return '<button class="mn-chip" data-a="mnKind" data-v="' + k + '" aria-pressed="' + (k === N.kind) + '">' + k + ' ' + n + '</button>'; }).join('');
    var seg = '<div class="ns-seg" role="group" aria-label="복사 형식"><button type="button" data-a="nsFmt" data-v="kk" aria-pressed="' + (SH.fmt === 'kk') + '">카카오용</button><button type="button" data-a="nsFmt" data-v="tg" aria-pressed="' + (SH.fmt === 'tg') + '">텔레그램용</button></div>';
    return '<main class="t2 ns">' + heroHTML() + '<section class="t2-sec">' +
      '<div class="t2-h" style="cursor:default">' + esc(dayLbl(N.day)) + ' 재료 뉴스</div>' +
      '<p class="mn-sub">고르고, 복사해서 카톡·텔레그램 방에 붙여넣으면 돼요.</p>' +
      '<p class="ns-head" id="nsHead">' + (SH.link ? '출처 링크도 같이 들어가요' : '출처 링크 없이 복사돼요') + (SH.disc ? ' · 안내 문구가 붙어요' : '') + '</p>' + staleNote() +
      '<div class="ns-opt">' + seg +
        '<label class="ns-o"><input type="checkbox" data-nsopt="head"' + (SH.head ? ' checked' : '') + '> 제목 줄 넣기 <small class="ns-ht" id="nsHt">' + esc(headTxt(picked().length)) + '</small></label>' +
        '<label class="ns-o"><input type="checkbox" data-nsopt="link"' + (SH.link ? ' checked' : '') + '> 출처 링크 넣기</label>' +
        '<label class="ns-o"><input type="checkbox" data-nsopt="disc"' + (SH.disc ? ' checked' : '') + '> 안내 문구 넣기</label>' +
        '<label class="ns-o ns-tail">맺음말 <input type="text" data-nsopt="tail" value="' + esc(SH.tail) + '" placeholder="예) 오늘도 좋은 하루 보내세요"></label></div>' +
      '<div class="mn-chips" role="group" aria-label="분류">' + chips + '</div>' +
      (list.length ? '<label class="ns-all"><input type="checkbox" id="nsAll" aria-describedby="nsAllS"> <span>' + (N.kind === '전체' ? '보이는 뉴스 전체 고르기' : esc(N.kind) + ' 전체 고르기') + '</span><small id="nsAllS">' + list.length + '건</small></label>' : '') +
      '<div class="ns-list">' + (list.length ? list.map(card).join('') : '<p class="mn-empty">이 분류의 기사가 없어요.</p>') + '</div>' + '</section>' +
      '<section class="t2-sec ns-pv"><div class="t2-h" style="cursor:default">복사될 글</div>' +
        '<p class="ns-hid" id="nsHid" hidden></p>' +
        '<div class="ns-keep" id="nsKeep"><span>직접 고친 글을 그대로 두었어요. 바뀐 선택은 아직 안 들어갔어요.</span><button type="button" class="ns-btn" data-a="nsReset">자동 글로 되돌리기</button></div>' +
        '<textarea id="nsPv" placeholder="뉴스를 고르면 여기에 한 글로 모여요. 글은 직접 고쳐도 돼요."></textarea>' +
        '<div class="ns-acts"><button type="button" class="ns-btn pri" data-a="nsCopy">이 글 복사</button><button type="button" class="ns-btn" data-a="nsClear">고른 것 비우기</button></div>' +
        '<p class="mn-disc">올리기 전에 종목 이름과 숫자는 기사 원문으로 한 번만 확인해 주세요. 글을 올리는 책임은 올리는 분께 있어요. 사거나 팔라는 권유가 아니에요.</p></section>' +
      '<div class="ns-bar"><span id="nsN">0건 골랐어요</span><button type="button" class="ns-btn pri" data-a="nsCopy">고른 뉴스 복사</button></div>' +
      '<div class="ns-fb" id="nsFb" role="dialog" aria-label="직접 복사하기"><b>복사가 막혀 있어요. 아래 글을 길게 눌러 복사해 주세요</b><textarea id="nsFbT" readonly></textarea><button type="button" class="ns-btn" data-a="nsFbX">닫기</button></div>' +
      '</main>';
  }
  // 미리보기 · 개수 · 안내만 고쳐요 (화면 전체를 다시 그리지 않아 스크롤이 튀지 않아요)
  function upd(d, force){
    if (!d) return; var pv = d.getElementById('nsPv'); if (!pv) return;
    var b = bundle();
    if (force || !SH.edited) { pv.value = b; SH.pv = b; SH.edited = false; }
    else pv.value = SH.pv;
    var keep = d.getElementById('nsKeep'); if (keep) keep.classList.toggle('on', SH.edited && SH.pv !== b);
    var n = picked().length, vis = visibleRows().map(keyOf), hid = picked().filter(function(r){ return vis.indexOf(keyOf(r)) < 0; }).length;
    var h = d.getElementById('nsHid'); if (h) { h.hidden = !hid; h.textContent = hid ? '지금 분류에 안 보이는 뉴스 ' + hid + '건도 골라져 있어요. 같이 복사돼요.' : ''; }
    var c = d.getElementById('nsN'); if (c) c.textContent = n + '건 골랐어요';
    var ht = d.getElementById('nsHt'); if (ht) ht.textContent = headTxt(n);
    /* (12/11) 전체 고르기: 지금 분류에 보이는 뉴스만 기준이에요 (숨긴 뉴스는 처음부터 목록에 없어요) */
    var al = d.getElementById('nsAll'); if (al) { var on = vis.filter(function(k){ return SH.sel[k]; }).length; al.checked = !!vis.length && on === vis.length; al.indeterminate = on > 0 && on < vis.length; }
    var hd = d.getElementById('nsHead'); if (hd) hd.textContent = (SH.link ? '출처 링크도 같이 들어가요' : '출처 링크 없이 복사돼요') + (SH.disc ? ' · 안내 문구가 붙어요' : '');
    Array.prototype.forEach.call(d.querySelectorAll('.ns-card'), function(el){ el.classList.toggle('on', !!SH.sel[el.getAttribute('data-k')]); });
  }
  function copyTxt(w, t){
    var d = w.document;
    function fail(){ var f = d.getElementById('nsFb'), x = d.getElementById('nsFbT'); if (f && x) { x.value = t; f.classList.add('on'); x.focus(); x.select(); } }
    function ok(){ try { (w.toast || window.toast || function(){})('복사했어요! 방에 붙여넣기만 하면 돼요'); } catch (e) {} }
    try { if (w.navigator.clipboard && w.navigator.clipboard.writeText) { w.navigator.clipboard.writeText(t).then(ok, function(){ legacy() ? ok() : fail(); }); return; } } catch (e) {}
    legacy() ? ok() : fail();
    function legacy(){ try { var a = d.createElement('textarea'); a.value = t; a.style.position = 'fixed'; a.style.opacity = '0'; d.body.appendChild(a); a.select(); var r = d.execCommand('copy'); a.remove(); return r; } catch (e) { return false; } }
  }
  var NS_CSS = [
    '.hb{margin:0 0 .9rem;padding:1.1rem 1rem 1rem;border-radius:1.25rem;background:var(--ln-hero-bg,var(--surface));border:1px solid var(--ln-holo-line,var(--line))}',
    '.hb-top{margin:0 0 .9rem}',
    '.hb-date{display:inline-block;font-size:.8125rem;font-weight:800;color:#fff;background:#191F28;border-radius:999px;padding:.2rem .7rem;margin-bottom:.45rem}',
    '[data-v3=dark] .hb-date,:root.dark .hb-date{background:#fff;color:#191F28}',
    '.hb-h{margin:0;font-size:1.5rem;line-height:1.25;font-weight:800;letter-spacing:-.035em;color:var(--ink);text-wrap:balance;word-break:keep-all}',
    '.hb-lead{margin:.3rem 0 0;font-size:.875rem;color:var(--ink2)}',
    '.hb-it em{font-style:normal;font-size:.8125rem;font-weight:700;color:var(--t2-acc-ink,var(--accent))}',
    '.hb-tiles{columns:2;column-gap:.5rem;margin-bottom:.25rem}',
    '.hb-t{background:var(--surface);border-radius:.9rem;padding:.7rem .75rem;display:flex;flex-direction:column;gap:.35rem;min-width:0;break-inside:avoid;margin:0 0 .5rem}',
    '.hb-g{font-size:.875rem;font-weight:800;color:var(--ink);display:flex;justify-content:space-between;align-items:baseline;gap:.3rem;white-space:nowrap}.hb-g::before{content:"";width:.4rem;height:.4rem;border-radius:50%;background:var(--accent);align-self:center;margin-right:.1rem}.hb-g small{margin-left:auto;font-size:.75rem;font-weight:600;color:var(--ink2)}',
    '.hb-row{display:grid;grid-template-columns:minmax(0,1fr) auto;column-gap:.4rem;align-items:baseline;padding-top:.35rem;border-top:1px solid var(--line)}.hb-g+.hb-row{border-top:0;padding-top:0}',
    '.hb-n{font-size:.8125rem;line-height:1.3;color:var(--ink2);word-break:keep-all}.hb-v{font-size:1rem;font-weight:800;text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}',
    '.hb-c{grid-column:1/-1;text-align:right;font-size:.8125rem;font-weight:700;font-variant-numeric:tabular-nums;white-space:nowrap;color:var(--ink2)}.hb-c.up{color:var(--ln-up,#E5484D)}.hb-c.down{color:var(--ln-down,#3B6FE0)}',
    '.hb-cols{display:grid;grid-template-columns:minmax(0,1fr);gap:.6rem}',
    '.hb-box{background:var(--surface);border-radius:.9rem;padding:.8rem .85rem}',
    '.hb-bh{display:block;font-size:.9375rem;font-weight:800;margin-bottom:.5rem;color:var(--ink)}',
    '.hb-iss{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:.6rem}',
    '.hb-iss li{display:grid;grid-template-columns:1.75rem minmax(0,1fr);gap:.55rem;align-items:start}',
    '.hb-no{width:1.75rem;height:1.75rem;border-radius:50%;background:var(--accent);color:var(--on-accent,#fff);font-weight:800;font-size:.875rem;display:grid;place-items:center}',
    '.hb-it{display:flex;flex-direction:column;gap:.15rem;min-width:0}.hb-it a{font-size:1rem;font-weight:800;line-height:1.4;color:var(--ink);text-decoration:none;word-break:keep-all;text-wrap:pretty}.hb-it small{font-size:.8125rem;line-height:1.5;color:var(--ink2);word-break:keep-all}',
    '.hb-sch{list-style:none;margin:0;padding:0;display:flex;flex-direction:column}',
    '.hb-sch li{display:grid;grid-template-columns:3.1rem 2.6rem minmax(0,1fr);gap:.4rem;align-items:baseline;padding:.45rem 0;border-top:1px solid var(--line);font-size:.9375rem}.hb-sch li:first-child{border-top:0}',
    '.hb-sch li.hot{font-weight:800}.hb-tm{font-variant-numeric:tabular-nums;color:var(--ink2);font-size:.875rem;white-space:nowrap}.hb-wh{font-size:.75rem;font-weight:700;color:var(--t2-acc-ink,var(--accent));white-space:nowrap}.hb-tx{word-break:keep-all;text-wrap:pretty}',
    '.hb-note{margin:.6rem 0 0;font-size:.8125rem;color:var(--ink2)}',
    '.hb-acts{display:flex;align-items:center;gap:.6rem;flex-wrap:wrap;margin-top:.7rem}.hb-acts span{font-size:.8125rem;color:var(--ink2)}',
    '.hb-sheet{position:fixed;inset:0;z-index:40;background:rgba(15,20,35,.55);display:flex;align-items:flex-end;justify-content:center}',
    '.hb-sh{width:100%;max-width:560px;max-height:92vh;overflow:auto;background:var(--surface);border-radius:1.25rem 1.25rem 0 0;padding:1rem 1rem 1.25rem;box-sizing:border-box}',
    '.hb-shh{display:flex;justify-content:space-between;align-items:center;margin-bottom:.6rem}.hb-shh b{font-size:1.0625rem}.hb-x{width:2.75rem;height:2.75rem;border:0;background:none;font-size:1.5rem;color:var(--ink);cursor:pointer}',
    '.hb-sh img{width:100%;border-radius:1rem;display:block;box-shadow:0 2px 10px rgba(0,0,0,.08)}',
    '.hb-shb{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.5rem;margin-top:.75rem}.hb-shb .ns-btn{display:flex;align-items:center;justify-content:center;text-decoration:none;padding:0 .5rem}',
    '.cw-560 .hb-tiles{columns:3}.cw-680 .hb-cols{grid-template-columns:minmax(0,1.2fr) minmax(0,1fr)}.cw-680 .hb-cols.one{grid-template-columns:minmax(0,1fr)}',
    '.cw-900 .hb-tiles{columns:4}',
    '.ns-head{font-size:.875rem;font-weight:700;color:var(--t2-acc-ink,var(--accent));margin:.1rem 0 .6rem}',
    '.ns-opt{display:flex;flex-wrap:wrap;gap:.5rem .9rem;align-items:center;margin:0 0 .75rem}',
    '.ns-seg{display:inline-flex;border:1px solid var(--line);border-radius:.75rem;overflow:hidden;background:var(--surface)}',
    '.ns-seg button{border:0;background:none;color:var(--ink);font:inherit;font-size:.9375rem;font-weight:700;padding:0 1rem;min-height:2.75rem;cursor:pointer;white-space:nowrap}',
    '.ns-seg button[aria-pressed=true]{background:var(--ink);color:var(--surface)}',
    '.ns-o{display:inline-flex;align-items:center;gap:.4rem;font-size:.9375rem;min-height:2.75rem;white-space:nowrap}',
    '.ns-o input[type=checkbox]{width:1.25rem;height:1.25rem;accent-color:var(--accent)}',
    '.ns-tail{display:flex;flex:1 1 100%;width:100%;max-width:100%;box-sizing:border-box;white-space:nowrap}.ns-tail input{flex:1 1 0;width:0;min-width:0;height:2.75rem;border:1px solid var(--line);border-radius:.6rem;background:var(--surface);color:var(--ink);font:inherit;font-size:1rem;padding:0 .75rem}',
    '.ns-list{display:flex;flex-direction:column;gap:.6rem;margin-top:.5rem}',
    '.ns-all{display:flex;align-items:center;gap:.6rem;min-height:2.75rem;padding:0 .9rem;margin-top:.6rem;border:1px dashed var(--line);border-radius:.9rem;font-size:.9375rem;font-weight:700;cursor:pointer}.ns-all input{width:1.4rem;height:1.4rem;accent-color:var(--accent);margin:0}.ns-all small{margin-left:auto;font-weight:600;color:var(--ink2)}',
    '.ns-ht{font-size:.8125rem;color:var(--ink2);font-weight:600;white-space:nowrap}.ns-o:has(.ns-ht){white-space:normal;flex-wrap:wrap;row-gap:0}',
    '.ns-card{display:grid;grid-template-columns:2.5rem minmax(0,1fr);gap:.25rem;padding:.9rem .9rem .9rem .35rem;border:1px solid var(--line);border-radius:1rem;background:var(--surface)}',
    '.ns-card.on{border-color:var(--accent);box-shadow:0 0 0 2px var(--accent-soft,transparent)}',
    '.ns-ck{display:flex;justify-content:center;padding-top:.15rem;cursor:pointer}.ns-ck input{width:1.4rem;height:1.4rem;accent-color:var(--accent);cursor:pointer}',
    '.ns-bd{display:flex;flex-direction:column;gap:.4rem;min-width:0}',
    '.ns-meta{display:flex;align-items:center;gap:.5rem;font-size:.8125rem;color:var(--ink2)}.ns-meta .mn-k{margin:0}',
    '.ns-sum{margin:0;font-size:.9375rem;line-height:1.6;color:var(--ink);text-wrap:pretty;word-break:keep-all}',
    '.ns-pv textarea{width:100%;min-height:14rem;resize:vertical;border:1px solid var(--line);border-radius:.75rem;background:var(--sunk,var(--surface));color:var(--ink);padding:.75rem;font:inherit;font-size:.9375rem;line-height:1.6;word-break:keep-all;box-sizing:border-box}',
    '.ns-acts{display:flex;gap:.5rem;flex-wrap:wrap;margin:.6rem 0}',
    '.ns-btn{min-height:2.75rem;padding:0 1rem;border-radius:.75rem;border:1px solid var(--line);background:var(--surface);color:var(--ink);font:inherit;font-size:.9375rem;font-weight:700;cursor:pointer;white-space:nowrap}',
    '.ns-btn.pri{background:var(--accent);border-color:var(--accent);color:var(--on-accent,#fff)}',
    '.ns-keep{display:none;align-items:center;gap:.5rem;flex-wrap:wrap;font-size:.875rem;background:var(--accent-soft,var(--sunk));border-radius:.6rem;padding:.6rem .75rem;margin:0 0 .5rem}.ns-keep.on{display:flex}',
    '.ns-hid{font-size:.875rem;font-weight:700;color:var(--warn,#b54708);margin:0 0 .5rem}',
    '.ns-bar{position:sticky;bottom:0;z-index:4;display:flex;align-items:center;justify-content:space-between;gap:.75rem;padding:.6rem 1rem;margin:0;border-radius:1rem 1rem 0 0;background:var(--surface);box-shadow:0 -1px 0 var(--line)}',
    '.ns-bar span{font-size:.9375rem;color:var(--ink2);font-weight:700}',
    '.ns-fb{display:none;position:fixed;left:.75rem;right:.75rem;bottom:4.5rem;z-index:30;background:var(--surface);border:1px solid var(--accent);border-radius:1rem;padding:.9rem;box-shadow:0 10px 30px rgba(0,0,0,.18)}.ns-fb.on{display:flex;flex-direction:column;gap:.5rem}',
    '.ns-fb textarea{width:100%;min-height:9rem;border:1px solid var(--line);border-radius:.6rem;background:var(--sunk,var(--surface));color:var(--ink);padding:.6rem;font:inherit;font-size:.9375rem;box-sizing:border-box}'
  ].join('');
  // ── 리딩 모음에 붙이기 (ln-plus.js가 먼저 붙은 뒤에 감싸요 · 8초 지나면 그냥 붙여요)
  function patch(w, d, force){
    if (w.__mn || !w.LN || !w.A || !w.S || !w.screenHome || !w.screenExperts) return;
    if (!w.__p && !force) return;
    w.__mn = true;
    var st = d.createElement('style'); st.id = 'mn-css'; st.textContent = CSS; d.head.appendChild(st);
    try { w.VIEW_TITLE.mnews = '뉴스'; } catch (e) {}
    // (11/22) 화면 자리에 등록: 오늘의 5줄이 있으면 그 바로 아래, 없으면 바로가기 바로 아래 (예전과 같은 자리)
    w.LN.slot('home.top', function(cx){ cx.news = homeSec() || ''; return cx.brief ? cx.news : ''; }, { id: 'news.home', order: 20 });
    w.LN.slot('home.afterNav', function(cx){ return cx.brief ? '' : (cx.news || ''); }, { id: 'news.home', order: 5 });
    var oXs = w.screenExperts;
    w.screenExperts = function(){ var v = w.view(); if (v && v.t === 'mnews') return screen(); return oXs.apply(this, arguments); };
    var top0 = function(){ try { w.scrollTo(0, 0); } catch (e) {} };
    w.A.mnOpen = function(){ try { if (window.__shell && window.__shell.show) { window.__shell.show('ln', 'news'); if (Date.now() - N.at > 5 * 60e3) load(); return; } } catch (e) {} w.pushView('mnews', ''); w.render(); top0(); if (Date.now() - N.at > 5 * 60e3) load(); };
    w.A.mnStock = function(v){ var p = String(v || '').split('|'), c = p[0]; if (!/^[0-9A-Z]{6}$/.test(c)) return;
      try { var H = window.__lnHome; if (H) { H.names = H.names || {}; H.names[c] = p.slice(1).join('|'); } } catch (e) {}
      w.A.stock(c); };
    // 종목 누르기 규칙 (11/26 · 앱 전체): 리딩노트 기록이 있는 종목은 종목 화면, 없는 종목은 종목 창(모달)
    var oStock = w.A.stock;
    w.A.stock = function(v, el){
      var c = String(v || ''), H = window.__lnHome || {};
      // 종목 창은 숫자 6자리 코드만 받아요 (0126Z0 같은 새 코드는 종목 화면으로)
      if (!/^\d{6}$/.test(c) || (w.STOCKS && w.STOCKS[c]) || typeof window.openStock !== 'function') return oStock.apply(this, arguments);
      window.openStock(c, (el && el.getAttribute && el.getAttribute('data-name')) || (H.names && H.names[c]) || '');
    };
    w.A.mnKind = function(v){ N.kind = v || '전체'; w.render(); upd(d); };
    var st2 = d.createElement('style'); st2.id = 'ns-css'; st2.textContent = NS_CSS; d.head.appendChild(st2);
    w.A.nsFmt = function(v){ SH.fmt = v === 'tg' ? 'tg' : 'kk'; saveSH(); w.render(); upd(d); };
    w.A.nsCopy = function(){ var pv = d.getElementById('nsPv'), t = pv ? pv.value : bundle(); if (!t.trim()) { try { (w.toast || function(){})('먼저 뉴스를 골라 주세요'); } catch (e) {} return; } copyTxt(w, t); };
    w.A.nsClear = function(){ SH.sel = {}; upd(d, true); Array.prototype.forEach.call(d.querySelectorAll('[data-mnsel]'), function(x){ x.checked = false; }); };
    w.A.nsReset = function(){ upd(d, true); };
    w.A.hbImg = function(){ openImg(w); };
    w.A.nsFbX = function(){ var f = d.getElementById('nsFb'); if (f) f.classList.remove('on'); };
    d.addEventListener('change', function(e){
      var t = e.target; if (!t || !t.getAttribute) return;
      var k = t.getAttribute('data-mnsel'); if (k) { SH.sel[k] = !!t.checked; upd(d); return; }
      if (t.id === 'nsAll') { var on = !!t.checked; visibleRows().forEach(function(r){ var k2 = keyOf(r); if (on) SH.sel[k2] = true; else delete SH.sel[k2]; });
        Array.prototype.forEach.call(d.querySelectorAll('[data-mnsel]'), function(x){ x.checked = !!SH.sel[x.getAttribute('data-mnsel')]; }); upd(d); return; }
      var o = t.getAttribute('data-nsopt'); if (o === 'link' || o === 'disc' || o === 'head') { SH[o] = !!t.checked; saveSH(); upd(d); }
    });
    d.addEventListener('input', function(e){
      var t = e.target; if (!t) return;
      if (t.id === 'nsPv') { SH.pv = t.value; SH.edited = true; return; }
      if (t.getAttribute && t.getAttribute('data-nsopt') === 'tail') { SH.tail = t.value; saveSH(); upd(d); }
    });
    // 화면을 다시 그린 뒤(분류 · 형식 바꾸기, 데이터 새로 받기)에도 미리보기를 채워요
    var oRender = w.render; w.render = function(){ var r = oRender.apply(this, arguments); try { var v = w.view(); if (v && v.t === 'mnews') upd(d); } catch (e) {} return r; };
    var ogo = w.__site && w.__site.go;
    if (ogo) w.__site.go = function(r){ if (r === 'news') { w.S.stack = [{ t: 'mnews', id: '' }]; w.S.sheet = null; w.S.tab = 'home'; w.render(); top0(); return; } return ogo.apply(this, arguments); };
    try { w.render(); } catch (e) {}
  }
  var t0 = Date.now();
  function scan(){
    var force = Date.now() - t0 > 8000;
    Array.prototype.forEach.call(document.querySelectorAll('iframe'), function(f){
      if (!f.__mnLoad) { f.__mnLoad = true; f.addEventListener('load', function(){ var n = 0, iv = setInterval(function(){ n++; scan(); var ok = false; try { ok = !!(f.contentWindow && f.contentWindow.__mn); } catch (e) { ok = true; } if (n > 100 || ok) clearInterval(iv); }, 200); }); }
      var w, d; try { w = f.contentWindow; d = f.contentDocument; } catch (e) { return; }
      if (w && d && d.head && /(^|\/)ln(\.html)?([?#]|$)/.test(d.URL || '')) patch(w, d, force);
    });
  }
  var tick = setInterval(function(){ scan(); var w = W(); if (w && w.__mn) clearInterval(tick); }, 200);
  setTimeout(function(){ clearInterval(tick); }, 60000);
  new MutationObserver(scan).observe(document.documentElement, { childList: true, subtree: true });
  // 처음 한 번 + 10분마다 새로 받아요 (아침 · 장마감 갱신 반영)
  function boot(){ if (client() || cfg()) load(); else setTimeout(boot, 500); }
  boot(); setInterval(load, 10 * 60e3);
  // 휴대폰에서 화면을 다시 켰을 때 예전 기사가 남아 있지 않게 바로 새로 읽어요
  function again(){ if (document.visibilityState === 'hidden') return; if (Date.now() - N.at > 2 * 60e3 || (N.day && N.day < todayK())) load(); }
  document.addEventListener('visibilitychange', again); window.addEventListener('focus', again); window.addEventListener('pageshow', again);
})();
