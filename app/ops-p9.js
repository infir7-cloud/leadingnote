/* 리딩노트 운영실 · 12/9 패치 (ops-p9.js) — ops.html 이 '입장권 · 브리핑' 메뉴를 처음 열 때 불러요
   탭: 입장권 게시(⑦1) · 방별 유입(⑦6) · 제한 명단(⑦6) · 테마 검수(⑧7) · 용어 사전(⑥4) · 시장 브리핑(12/11 ⑪) · 뉴스 한 줄(12/11 ⑭)
   서버 함수: ops_ticket_* · ops_limit_* · ops_theme_* · ops_term_* (sql/12_패치_1209.sql) — 모두 관리자만 부를 수 있어요 */
(function(){
  /* (12/11) 브라우저 기본 확인창 대신 운영실 화면 안 창(ops.html 의 opsAsk). 없으면 예전 방식으로 */
  function ASK(o){ return window.opsAsk ? window.opsAsk(o) : Promise.resolve(o.input ? prompt(o.body, o.input.value) : confirm(o.body)); }
  var V = { briefs: null, bsel: null, news: null, tab: 'ticket', eps: null, rooms: null, issued: {}, form: null, stats: null, limits: null, limitOn: null, themes: null, pending: null, terms: null, err: null };
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function rpc(C, fn, args){ return Promise.resolve(C.sb.rpc(fn, args || {})).then(function(r){ if (r.error) throw r.error; return r.data; }); }
  function err(e){ return String((e && e.message) || e || '').replace(/^.*?exception:\s*/i, ''); }
  function kt(iso){ var d = new Date(iso); if (isNaN(d)) return '—'; var k = new Date(d.getTime() + 9 * 3600e3); return (k.getUTCMonth() + 1) + '/' + k.getUTCDate() + ' ' + ('0' + k.getUTCHours()).slice(-2) + ':' + ('0' + k.getUTCMinutes()).slice(-2); }
  var TABS = [['ticket', '입장권 게시'], ['stats', '방별 유입'], ['limit', '제한 명단'], ['theme', '테마 검수'], ['term', '용어 사전'], ['brief', '시장 브리핑'], ['news', '뉴스 한 줄']];

  function load(C, what){
    var j = [];
    if (what === 'ticket') j.push(rpc(C, 'ops_ticket_eps', { p_days: 10 }).then(function(d){ V.eps = d || []; }), rpc(C, 'ops_ticket_rooms').then(function(d){ V.rooms = d || []; }));
    if (what === 'stats') j.push(rpc(C, 'ops_ticket_stats', { p_days: 7 }).then(function(d){ V.stats = d || []; }));
    if (what === 'limit') j.push(rpc(C, 'ops_limit_list').then(function(d){ V.limits = (d && d.rows) || []; V.limitOn = !!(d && d.on); V.phoneOk = !!(d && d.phone_ok); }));
    if (what === 'theme') j.push(rpc(C, 'ops_theme_dict').then(function(d){ V.themes = d || []; }), rpc(C, 'ops_theme_pending', { p_limit: 200 }).then(function(d){ V.pending = d || []; }));
    if (what === 'brief') j.push(rpc(C, 'ops_brief_list', { p_days: 5 }).then(function(d){ V.briefs = d || []; }));
    if (what === 'news') j.push(rpc(C, 'ops_news_list').then(function(d){ V.news = d || []; }));
    if (what === 'term') j.push(rpc(C, 'ops_term_list').then(function(d){ V.terms = d || []; }));
    return Promise.all(j).then(function(){ V.err = null; }, function(e){ V.err = err(e); });
  }
  function msgFor(ep, room, t){   /* 방장 게시 문구 고정 양식 (⑦1) — 종목명은 절대 넣지 않아요 */
    var hs = (ep.hints || []).map(function(h){ return '· 힌트 ' + h.hint + (h.sector ? ' / ' + h.sector : '') + (h.market ? ' / ' + h.market : ''); }).join('\n');
    return '[' + ep.program_name + ' ' + ep.air_date.slice(5).replace('-', '/') + ' 방송 종목 정리]\n' +
      '오늘 방송에서 나온 종목 ' + ep.pick_count + '개를 정리했어요.\n' + (hs ? '오늘의 히든 종목\n' + hs + '\n' : '') +
      '👉 ' + t.url + '\n(' + (t.starts_at && Date.parse(t.starts_at) > Date.now() + 60e3 ? kt(t.starts_at) + '부터 ' : '') + kt(t.until) + '까지 열려요)\n' +
      '※ 방송에서 나온 내용을 기록한 정보예요. 투자 권유가 아니에요.';
  }
  /* (12/11) 입장권 게시 단순화: 「링크 만들기」 → 회차 · 시작 시각 · 종료 시각 → 확인. 확인 한 번에 방마다 링크가 하나씩 만들어져요(방별 유입 집계 유지) */
  function pad(n){ return ('0' + n).slice(-2); }
  function toLocal(d){ var k = new Date(d.getTime() + 9 * 3600e3); return k.getUTCFullYear() + '-' + pad(k.getUTCMonth() + 1) + '-' + pad(k.getUTCDate()) + 'T' + pad(k.getUTCHours()) + ':' + pad(k.getUTCMinutes()); }
  function fromLocal(v){ var m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(v || ''); if (!m) return null; return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4] - 9, +m[5])); }
  function tState(t){ var now = Date.now(), s = t.starts_at ? Date.parse(t.starts_at) : 0, u = Date.parse(t.until); return now > u ? ['닫힘', 'var(--ink2)'] : now < s ? ['시작 전', 'var(--warn,#b7791f)'] : ['열림', 'var(--ok,#16a34a)']; }
  function vTicket(m, C){
    if (!V.eps) { m.innerHTML += '<div class="card empty">불러오는 중…</div>'; return load(C, 'ticket').then(function(){ draw(m, C); }); }
    var rooms = V.rooms || [], ready = V.eps.filter(function(ep){ return ep.published; });
    m.innerHTML += '<div class="card"><h3>입장권 링크<span class="meta">오픈카톡방 ' + rooms.length + '곳</span></h3>' +
      (V.form ? (function(){
        var f = V.form;
        return '<div id="p9-tf" style="display:grid;gap:10px;max-width:520px">' +
          '<label class="small">프로그램 (정리 끝난 회차)<select class="inp" id="p9-tep" style="width:100%">' + ready.map(function(ep){ return '<option value="' + ep.id + '"' + (+f.ep === ep.id ? ' selected' : '') + '>' + esc(ep.program_name) + ' · ' + esc(ep.air_date) + ' · 종목 ' + ep.pick_count + '개</option>'; }).join('') + '</select></label>' +
          '<label class="small">시작 시각<input class="inp" type="datetime-local" id="p9-tfr" value="' + esc(f.from) + '" style="width:100%"></label>' +
          '<label class="small">종료 시각<input class="inp" type="datetime-local" id="p9-tun" value="' + esc(f.until) + '" style="width:100%"></label>' +
          '<div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn s ghost" data-p9o="tq" data-v="30">끝 = 시작 +30분</button><button class="btn s ghost" data-p9o="tq" data-v="60">+1시간</button><button class="btn s ghost" data-p9o="tq" data-v="120">+2시간</button></div>' +
          '<p class="small">확인을 누르면 방마다(' + (rooms.map(function(r){ return esc(r.name); }).join(' · ') || '방 없음') + ') 링크가 하나씩 만들어져요. 종목명은 링크 미리보기에 나오지 않아요.</p>' +
          '<div class="row" style="gap:6px"><button class="btn" data-p9o="tok">확인</button><button class="btn ghost" data-p9o="tcancel">취소</button></div></div>';
      })() : (ready.length && rooms.length ? '<button class="btn" data-p9o="tnew">링크 만들기</button>' : '<p class="small">' + (rooms.length ? '정리가 끝난 회차가 생기면 링크를 만들 수 있어요.' : '오픈카톡방을 먼저 등록해 주세요.') + '</p>')) +
      '<p class="small" style="margin-top:10px">오픈카톡방: ' + (rooms.length ? rooms.map(function(r){ return esc(r.name); }).join(' · ') : '아직 없어요') + ' <button class="btn s ghost" data-p9o="rooms">방 목록 고치기</button></p></div>';
    var withT = V.eps.filter(function(ep){ return (ep.tickets || []).length; });
    m.innerHTML += withT.map(function(ep){
      return '<div class="card"><h3>' + esc(ep.program_name) + ' · ' + esc(ep.air_date) + '<span class="meta">링크 ' + ep.tickets.length + '개</span></h3>' +
        ep.tickets.map(function(t){ var mine = V.issued[t.id], st = tState(t); return '<div class="card" style="margin-top:8px"><p class="small"><b style="color:' + st[1] + '">' + st[0] + '</b> · ' + esc(t.room_name) + ' · ' + (t.starts_at ? kt(t.starts_at) + ' ~ ' : (t.kind === 're' ? '재방 · ' : '')) + kt(t.until) + '까지 · 들어온 수 ' + (t.hits || 0) + ' · 만료 뒤 시도 ' + (t.late_hits || 0) + '</p>' +
          (mine ? '<textarea class="inp" rows="7" readonly style="width:100%">' + esc(msgFor(ep, null, mine)) + '</textarea><div class="row" style="gap:6px;margin-top:6px"><button class="btn s" data-p9o="copy" data-id="' + t.id + '">게시 문구 복사</button>' : '<div class="row" style="gap:6px;margin-top:6px">') +
          (st[0] === '닫힘' ? '' : '<button class="btn s ghost" data-p9o="extend" data-id="' + t.id + '">30분 늘리기</button><button class="btn s ghost" data-p9o="close" data-id="' + t.id + '">지금 닫기</button>') + '</div></div>'; }).join('') + '</div>';
    }).join('') || '<div class="card empty">최근 10일 동안 만든 링크가 없어요.</div>';
  }
  function vStats(m, C){
    if (!V.stats) { m.innerHTML += '<div class="card empty">불러오는 중…</div>'; return load(C, 'stats').then(function(){ draw(m, C); }); }
    m.innerHTML += '<div class="card"><h3>최근 7일 방별 유입</h3><p class="small">「만료 뒤 시도」가 튀면 그 방 링크가 밖에서 돌고 있다는 신호예요.</p><table class="tbl"><thead><tr><th>방</th><th>입장권 링크로 들어옴</th><th>만료 뒤 시도</th><th>로그인으로 이어짐</th></tr></thead><tbody>' +
      V.stats.map(function(r){ var hot = r.late_hits > Math.max(5, r.hits * .3); return '<tr' + (hot ? ' style="color:var(--bad);font-weight:700"' : '') + '><td>' + esc(r.room_name) + '</td><td>' + r.hits + '</td><td>' + r.late_hits + (hot ? ' ⚠' : '') + '</td><td>' + (r.logins || 0) + '</td></tr>'; }).join('') + '</tbody></table></div>';
  }
  function vLimit(m, C){
    if (!V.limits) { m.innerHTML += '<div class="card empty">불러오는 중…</div>'; return load(C, 'limit').then(function(){ draw(m, C); }); }
    m.innerHTML += '<div class="card"><h3>회원 제한 <span class="meta">' + (V.limitOn ? '켜짐' : '꺼짐') + '</span></h3><p class="small">명단에 있는 회원은 종목 관련 화면이 공개(①)와 똑같이 보여요. 회원에게는 알리지 않아요.</p>' +
      '<button class="btn s" data-p9o="limiton">' + (V.limitOn ? '제한 끄기' : '제한 켜기') + '</button></div>' +
      '<div class="card"><h3>명단에 넣기</h3>' + (V.phoneOk ? '' : '<p class="msg warn">전화번호 대조는 카카오 비즈 앱 전환 + 동의항목(전화번호) 심사 통과 뒤에 켜져요. 그 전에는 회원번호로만 넣어요.</p>') +
      '<div class="row" style="gap:6px;flex-wrap:wrap"><select class="inp" id="p9-lk"><option value="uid">회원번호</option>' + (V.phoneOk ? '<option value="phone">전화번호</option>' : '') + '</select><input class="inp" id="p9-lv" placeholder="회원번호 또는 전화번호" autocomplete="off"><input class="inp" id="p9-lm" placeholder="메모 (예: ○○사 실무자)" autocomplete="off"><button class="btn" data-p9o="limitadd">넣기</button></div>' +
      '<p class="small">전화번호는 서버에서 해시로만 저장하고, 화면엔 뒤 4자리만 보여요. 이름만 같은 경우는 「확인 필요」로 남겨요.</p></div>' +
      '<div class="card"><h3>명단 ' + V.limits.length + '명</h3>' + (V.limits.length ? '<table class="tbl"><thead><tr><th>구분</th><th>값</th><th>메모</th><th>상태</th><th></th></tr></thead><tbody>' + V.limits.map(function(r){ return '<tr><td>' + (r.kind === 'phone' ? '전화' : '회원') + '</td><td>' + esc(r.shown) + '</td><td>' + esc(r.memo || '') + '</td><td>' + (r.matched ? '일치 ' + r.matched + '명' : r.check ? '확인 필요' : '대기') + '</td><td><button class="btn s ghost" data-p9o="limitdel" data-id="' + r.id + '">빼기</button></td></tr>'; }).join('') + '</tbody></table>' : '<p class="small">아직 없어요.</p>') + '</div>';
  }
  function vTheme(m, C){
    if (!V.themes) { m.innerHTML += '<div class="card empty">불러오는 중…</div>'; return load(C, 'theme').then(function(){ draw(m, C); }); }
    var opts = V.themes.map(function(t){ return '<option value="' + t.id + '">' + esc(t.name) + '</option>'; }).join('');
    m.innerHTML += '<div class="card"><h3>검수 대기 ' + V.pending.length + '건</h3><p class="small">AI 제안은 이미 화면에 반영돼 있어요. 맞으면 「확인」, 아니면 고르거나 빼요. 하루 넘게 쌓이면 운영자 메일에 한 줄 와요.</p>' +
      (V.pending.length ? '<table class="tbl"><thead><tr><th>종목</th><th>AI 제안</th><th>바꾸기</th><th></th></tr></thead><tbody>' + V.pending.map(function(r){ return '<tr><td>' + esc(r.stock_name) + ' <span class="small">' + esc(r.stock_code) + '</span></td><td>' + esc(r.theme_name) + '</td><td><select class="inp" data-swap="' + r.id + '">' + opts.replace('value="' + r.theme_id + '"', 'value="' + r.theme_id + '" selected') + '</select></td><td><button class="btn s" data-p9o="thok" data-id="' + r.id + '">확인</button> <button class="btn s ghost" data-p9o="thdel" data-id="' + r.id + '">빼기</button></td></tr>'; }).join('') + '</tbody></table>' : '<p class="small">대기 중인 건이 없어요.</p>') + '</div>' +
      '<div class="card"><h3>테마 사전 ' + V.themes.length + '개</h3><p class="small">20~30개로 유지해요. 사전 밖은 「기타」(화면에 안 나옴).</p><p>' + V.themes.map(function(t){ return '<span class="tag">' + esc(t.name) + ' ' + (t.n || 0) + '</span>'; }).join(' ') + '</p>' +
      '<div class="row" style="gap:6px"><input class="inp" id="p9-tn" placeholder="새 테마 이름" autocomplete="off"><button class="btn s" data-p9o="thadd">사전에 넣기</button></div></div>';
  }
  function vTerm(m, C){
    if (!V.terms) { m.innerHTML += '<div class="card empty">불러오는 중…</div>'; return load(C, 'term').then(function(){ draw(m, C); }); }
    m.innerHTML += '<div class="card"><h3>방송 용어 ' + V.terms.length + '개</h3><p class="small">뜻풀이는 투자 판단 없이 말뜻만 써요. 「게시」로 바꾸면 앱 용어 사전과 발언 밑줄에 바로 반영돼요. 서버에 하나도 없으면 앱에 들어 있는 기본 30개가 보여요.</p>' +
      (V.terms.length ? V.terms.map(function(t){ return '<details class="card"><summary><b>' + esc(t.word) + '</b> <span class="small">' + esc(t.cat || '') + ' · ' + (t.status === 'published' ? '게시' : '초안') + '</span></summary>' +
        ['one:한 줄 뜻', 'easy:쉽게 말하면', 'heard:방송에서는', 'near:헷갈리는 말'].map(function(f){ var k = f.split(':'); return '<label class="small">' + k[1] + '<textarea class="inp" rows="2" style="width:100%" data-tf="' + k[0] + '" data-id="' + t.id + '">' + esc(t[k[0]] || '') + '</textarea></label>'; }).join('') +
        '<div class="row" style="gap:6px"><button class="btn s" data-p9o="termsave" data-id="' + t.id + '" data-st="published">게시</button><button class="btn s ghost" data-p9o="termsave" data-id="' + t.id + '" data-st="draft">초안으로</button></div></details>'; }).join('') : '') +
      '<div class="row" style="gap:6px;margin-top:8px"><input class="inp" id="p9-tw" placeholder="새 용어" autocomplete="off"><button class="btn s" data-p9o="termadd">초안 만들기</button></div></div>';
  }
  /* ───── (12/11) ⑪ 시장 브리핑 편집 — 제목 · 주요 이슈 · 일정은 고치고, 지표 숫자는 예약 작업 값 그대로(빼기만) ───── */
  function todayK(){ var k = new Date(Date.now() + 9 * 3600e3); return k.toISOString().slice(0, 10); }
  function bKey(b){ return b.d + '|' + b.slot; }
  function schedTxt(a){ return (a || []).map(function(x){ return [x.t || '', x.where || '', x.txt || ''].join(' | ') + (x.hot ? ' | !' : ''); }).join('\n'); }
  function schedOf(t){ return String(t || '').split('\n').map(function(l){ var p = l.split('|').map(function(v){ return v.trim(); }); if (!p.join('')) return null; if (p.length === 1) return { t: '', where: '', txt: p[0] }; return { t: p[0] || '', where: p[1] || '', txt: p[2] || '', hot: p[3] === '!' }; }).filter(function(x){ return x && x.txt; }); }
  function vBrief(m, C){
    if (!V.briefs) { m.innerHTML += '<div class="card empty">불러오는 중…</div>'; return load(C, 'brief').then(function(){ draw(m, C); }); }
    var L = V.briefs, td = todayK(), has = {}; L.forEach(function(b){ has[bKey(b)] = 1; });
    if (!V.bsel || !L.some(function(b){ return bKey(b) === V.bsel; })) V.bsel = L[0] ? bKey(L[0]) : null;
    var pick = '<div class="row" style="gap:6px;flex-wrap:wrap">' + L.map(function(b){ var k = bKey(b); return '<button class="btn s' + (k === V.bsel ? '' : ' ghost') + '" data-p9o="bsel" data-v="' + esc(k) + '">' + esc(b.d.slice(5).replace('-', '/')) + ' ' + (b.slot === 'post' ? '장 마감 후' : '장 시작 전') + (b.hidden ? ' · 숨김' : b.edited_at ? ' · 고침' : '') + '</button>'; }).join('') +
      (has[td + '|pre'] ? '' : '<button class="btn s" data-p9o="bnew" data-v="pre">+ 오늘 장 시작 전</button>') + (has[td + '|post'] ? '' : '<button class="btn s ghost" data-p9o="bnew" data-v="post">+ 오늘 장 마감 후</button>') + '</div>';
    m.innerHTML += '<div class="card"><h3>시장 브리핑 <span class="meta">뉴스 탭 맨 위 · 이미지로 받기에도 그대로 나가요</span></h3><p class="small">예약 작업이 지표 · 일정을 채워요. 여기서 고친 제목 · 이슈 · 일정 · 숨김은 예약 작업이 다시 돌아도 지워지지 않아요. 지표 숫자는 고칠 수 없고 빼기만 돼요(틀린 숫자가 나가지 않게).</p>' + pick + '</div>';
    var b = L.filter(function(x){ return bKey(x) === V.bsel; })[0];
    if (!b) { m.innerHTML += '<div class="card empty">아직 브리핑이 없어요. 위 「+ 오늘 장 시작 전」으로 만들 수 있어요.</div>'; return; }
    var iss = (Array.isArray(b.issues) ? b.issues : []).slice(0, 6); while (iss.length < 6) iss.push({});
    var tiles = Array.isArray(b.tiles) ? b.tiles : [], off = b.tiles_off || [];
    m.innerHTML += '<div class="card" id="p9-bed" data-d="' + esc(b.d) + '" data-slot="' + esc(b.slot) + '">' +
      '<label class="small">제목 <input class="inp" id="p9-bt" style="width:100%" maxlength="40" value="' + esc(b.title || '') + '" placeholder="비우면 「' + (b.slot === 'post' ? '장 마감 후 브리핑' : '장 시작 전 브리핑') + '」"></label>' +
      '<h3 style="margin-top:14px">주요 이슈 <span class="meta">비워 두면 재료 뉴스에서 6개를 자동으로 골라요</span></h3>' +
      iss.map(function(x, i){ return '<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:6px" data-bi="' + i + '"><b style="width:18px">' + (i + 1) + '</b><input class="inp" data-bf="t" style="flex:2 1 220px" maxlength="60" placeholder="이슈 제목" value="' + esc(x.t || '') + '"><input class="inp" data-bf="s" style="flex:3 1 260px" maxlength="80" placeholder="한 줄 설명 (선택)" value="' + esc(x.s || '') + '"><input class="inp" data-bf="n" style="flex:1 1 140px" maxlength="40" placeholder="종목 (쉼표)" value="' + esc(Array.isArray(x.n) ? x.n.join(', ') : (x.n || '')) + '"></div>'; }).join('') +
      '<h3 style="margin-top:14px">오늘 일정 <span class="meta">한 줄에 하나 · 「시각 | 나라·곳 | 내용」 · 중요하면 끝에 「| !」</span></h3>' +
      '<textarea class="inp" id="p9-bs" rows="6" style="width:100%" placeholder="22:30 | 미국 | 11월 소비자물가지수(CPI) 발표 | !">' + esc(schedTxt(b.sched_ops && b.sched_ops.length ? b.sched_ops : b.sched)) + '</textarea>' +
      '<p class="small">' + (b.sched_ops && b.sched_ops.length ? '지금은 직접 쓴 일정이 나가요. 모두 지우고 저장하면 예약 작업이 모은 일정으로 돌아가요.' : '지금은 예약 작업이 모은 일정이에요. 고쳐서 저장하면 직접 쓴 일정이 나가요.') + '</p>' +
      (tiles.length ? '<h3 style="margin-top:14px">지표 <span class="meta">체크를 풀면 화면 · 이미지에서 빠져요 (시세 스위치가 켜져 있을 때만 보여요)</span></h3><div class="row" style="gap:10px;flex-wrap:wrap">' + tiles.map(function(t){ return '<label class="small"><input type="checkbox" data-bto="' + esc(t.n) + '"' + (off.indexOf(t.n) < 0 ? ' checked' : '') + '> ' + esc((t.g ? t.g + ' · ' : '') + t.n) + ' ' + esc(t.v || '') + '</label>'; }).join('') + '</div>' : '<p class="small" style="margin-top:14px">지표는 예약 작업이 채우면 여기에 보여요.</p>') +
      '<label class="small" style="display:block;margin-top:14px"><input type="checkbox" id="p9-bh"' + (b.hidden ? ' checked' : '') + '> 이 브리핑 숨기기 (뉴스 탭 맨 위가 비어요)</label>' +
      '<div class="row" style="gap:6px;margin-top:12px"><button class="btn s p" data-p9o="bsave">저장</button><span class="small">금지어(추천 · 유망 · 수혜 기대 · 매수 구간 · 목표가 · 오를 테마)가 있으면 저장이 안 돼요.</span></div></div>';
  }
  /* ───── (12/11) ⑭ 뉴스 한 줄 — 예약 작업이 만든 구어체 한 줄을 고치거나, 뉴스를 숨겨요 ───── */
  function vNews(m, C){
    if (!V.news) { m.innerHTML += '<div class="card empty">불러오는 중…</div>'; return load(C, 'news').then(function(){ draw(m, C); }); }
    var flag = V.news.filter(function(r){ return r.one_line_flag; }).length;
    m.innerHTML += '<div class="card"><h3>뉴스 한 줄 <span class="meta">' + (V.news[0] ? esc(V.news[0].d) + ' · ' : '') + V.news.length + '건' + (flag ? ' · 확인 필요 ' + flag : '') + '</span></h3><p class="small">한 줄이 있으면 화면 · 복사 · 이미지에 원래 요약 대신 나가요. 비우면 원래 요약이 나가요. 고친 줄은 예약 작업이 다시 덮지 않아요.</p></div>' +
      (V.news.length ? V.news.map(function(r, i){
        return '<div class="card" data-ni="' + i + '"' + (r.hidden ? ' style="opacity:.55"' : '') + '><p class="small">' + esc(r.kind || '') + ' · ' + esc(r.press || '') + (r.one_line_src === 'ops' ? ' · <b>운영자가 고침</b>' : r.one_line ? ' · AI' : '') + (r.hidden ? ' · <b>숨김</b>' : '') + '</p>' +
          '<b>' + esc(r.headline) + '</b>' + (r.summary ? '<p class="small">원래 요약: ' + esc(r.summary) + '</p>' : '') +
          (r.one_line_flag ? '<div class="msg warn" style="margin:6px 0">확인 필요: ' + esc(r.one_line_flag) + '</div>' : '') +
          '<textarea class="inp" rows="2" style="width:100%" data-n1 maxlength="90" placeholder="비우면 원래 요약이 나가요">' + esc(r.one_line || '') + '</textarea>' +
          '<div class="row" style="gap:6px;margin-top:6px"><button class="btn s" data-p9o="nsave" data-v="' + i + '">한 줄 저장</button><button class="btn s ghost" data-p9o="nhide" data-v="' + i + '">' + (r.hidden ? '다시 보이기' : '숨기기') + '</button></div></div>'; }).join('')
      : '<div class="card empty">재료 뉴스가 아직 없어요.</div>');
  }
  /* (12/11) 다시 그릴 때 보던 위치를 지켜요. 「불러오는 중…」으로 잠깐 짧아져도 높이를 붙잡아 둬서 화면이 위로 끌려가지 않아요 */
  function draw(m, C){
    var y = window.scrollY || 0, h = m.offsetHeight;
    if (h) m.style.minHeight = h + 'px';
    draw0(m, C);
    if (Math.abs((window.scrollY || 0) - y) > 2) window.scrollTo(0, y);
    if (m.textContent.indexOf('불러오는 중') < 0) m.style.minHeight = '';
  }
  function draw0(m, C){
    m.innerHTML = '<h2>입장권 · 노출 · 브리핑</h2><div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:10px">' + TABS.map(function(t){ return '<button class="btn s' + (V.tab === t[0] ? '' : ' ghost') + '" data-p9o="tab" data-v="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div>' + (V.err ? '<div class="msg bad">' + esc(V.err) + '</div>' : '');
    ({ ticket: vTicket, stats: vStats, limit: vLimit, theme: vTheme, term: vTerm, brief: vBrief, news: vNews })[V.tab](m, C);
  }
  function wire(m, C){
    if (m.__p9) return; m.__p9 = true;
    m.addEventListener('click', function(e){
      var b = e.target.closest('[data-p9o]'); if (!b) return; var a = b.getAttribute('data-p9o'), id = b.getAttribute('data-id');
      var done = function(msg){ return function(){ if (msg) C.flash('ok', msg); draw(m, C); }; }, fail = function(x){ C.flash('bad', err(x)); };
      if (a === 'tab') { V.tab = b.getAttribute('data-v'); return draw(m, C); }
      if (a === 'bsel') { V.bsel = b.getAttribute('data-v'); return draw(m, C); }
      if (a === 'bnew') { var sl = b.getAttribute('data-v'); return rpc(C, 'ops_brief_save', { p_d: todayK(), p_slot: sl, p: {} }).then(function(){ V.bsel = todayK() + '|' + sl; V.briefs = null; return load(C, 'brief'); }).then(done('빈 브리핑을 만들었어요. 지표 · 일정은 예약 작업이 채워요.'), fail); }
      if (a === 'bsave') {
        var ed = m.querySelector('#p9-bed'); if (!ed) return;
        var issues = Array.prototype.map.call(ed.querySelectorAll('[data-bi]'), function(row){ var g = function(f){ return ((row.querySelector('[data-bf="' + f + '"]') || {}).value || '').trim(); }; return { t: g('t'), s: g('s'), n: g('n') }; }).filter(function(x){ return x.t; });
        var offs = Array.prototype.filter.call(ed.querySelectorAll('[data-bto]'), function(c){ return !c.checked; }).map(function(c){ return c.getAttribute('data-bto'); });
        var cur = (V.briefs || []).filter(function(x){ return bKey(x) === V.bsel; })[0] || {}, stTxt = (m.querySelector('#p9-bs') || {}).value || '';
        var p = { title: (m.querySelector('#p9-bt') || {}).value || '', issues: issues, tiles_off: offs, hidden: !!(m.querySelector('#p9-bh') || {}).checked };
        /* 일정: 예약 작업 일정을 그대로 두었으면 손대지 않아요(직접 쓴 일정으로 굳지 않게) */
        if (stTxt.trim() !== schedTxt(cur.sched_ops && cur.sched_ops.length ? cur.sched_ops : cur.sched).trim()) p.sched_ops = schedOf(stTxt);
        b.disabled = true;
        return rpc(C, 'ops_brief_save', { p_d: ed.getAttribute('data-d'), p_slot: ed.getAttribute('data-slot'), p: p }).then(function(){ V.briefs = null; return load(C, 'brief'); }).then(done('저장했어요. 뉴스 탭에 바로 나가요.'), function(x){ b.disabled = false; fail(x); });
      }
      if (a === 'nsave' || a === 'nhide') {
        var r = (V.news || [])[+b.getAttribute('data-v')]; if (!r) return;
        var box = b.closest('[data-ni]'), one = a === 'nsave' ? ((box.querySelector('[data-n1]') || {}).value || '') : null;
        return rpc(C, 'ops_news_save', { p_d: r.d, p_ord: r.ord, p_headline: r.headline, p_one: one, p_hidden: a === 'nhide' ? !r.hidden : null }).then(function(){ V.news = null; return load(C, 'news'); }).then(done(a === 'nsave' ? '한 줄을 저장했어요.' : r.hidden ? '다시 보이게 했어요.' : '숨겼어요. 화면 · 복사 · 이미지에서 빠져요.'), fail);
      }
      if (a === 'tnew') { var now = new Date(); V.form = { ep: ((V.eps || []).filter(function(ep){ return ep.published; })[0] || {}).id, from: toLocal(now), until: toLocal(new Date(now.getTime() + 30 * 60e3)) }; return draw(m, C); }
      if (a === 'tcancel') { V.form = null; return draw(m, C); }
      if (a === 'tq') { var fr = fromLocal((m.querySelector('#p9-tfr') || {}).value) || new Date(), un = m.querySelector('#p9-tun'); if (un) un.value = toLocal(new Date(fr.getTime() + (+b.getAttribute('data-v')) * 60e3)); return; }
      if (a === 'tok') {
        var ep = +((m.querySelector('#p9-tep') || {}).value || 0), f1 = (m.querySelector('#p9-tfr') || {}).value, u1 = (m.querySelector('#p9-tun') || {}).value, dF = fromLocal(f1), dU = fromLocal(u1);
        V.form = { ep: ep, from: f1, until: u1 };
        if (!ep) return C.flash('bad', '프로그램을 골라 주세요.');
        if (!dF || !dU) return C.flash('bad', '시작 · 종료 시각을 넣어 주세요.');
        if (dU <= dF) return C.flash('bad', '종료 시각이 시작 시각보다 늦어야 해요.');
        if (dU <= new Date()) return C.flash('bad', '종료 시각이 이미 지났어요.');
        if (dU - dF > 3 * 864e5) return C.flash('bad', '링크는 최대 3일까지 열 수 있어요.');
        b.disabled = true;
        var after = function(list, warn){ (list || []).forEach(function(t){ V.issued[t.id] = t; }); V.form = null; V.eps = null; return load(C, 'ticket').then(done(warn || '방마다 링크를 만들었어요. 문구를 복사해 방에 올려 주세요.')); };
        return rpc(C, 'ops_ticket_issue_all', { p_ep: ep, p_from: dF.toISOString(), p_until: dU.toISOString() }).then(function(list){ return after(list); }, function(x){
          /* 서버 함수(14_패치)를 아직 안 올렸으면 예전 함수로 만들고 종료 시각만 맞춰요. 시작 시각은 적용되지 않아요 */
          if (!/ops_ticket_issue_all|PGRST202|function/i.test(err(x) + ' ' + (x && x.code))) { b.disabled = false; return fail(x); }
          var add = Math.round((dU.getTime() - Date.now()) / 60e3) - 30;
          return Promise.all((V.rooms || []).map(function(r){ return rpc(C, 'ops_ticket_issue', { p_ep: ep, p_room: r.id, p_kind: 'main' }).then(function(t){ return add > 0 ? rpc(C, 'ops_ticket_extend', { p_id: t.id, p_min: add }).then(function(){ t.until = dU.toISOString(); return t; }) : t; }); }))
            .then(function(list){ return after(list, '링크를 만들었어요. (서버 업데이트 전이라 시작 시각은 적용되지 않고 지금부터 열려요)'); }, function(y){ b.disabled = false; fail(y); });
        });
      }
      if (a === 'issue') { b.disabled = true; return rpc(C, 'ops_ticket_issue', { p_ep: +b.getAttribute('data-ep'), p_room: b.getAttribute('data-room'), p_kind: b.getAttribute('data-kind') }).then(function(t){ V.issued[t.id] = t; V.eps = null; return load(C, 'ticket'); }).then(done('링크를 만들었어요. 문구를 복사해 방에 올려 주세요.'), function(x){ b.disabled = false; fail(x); }); }
      if (a === 'copy') { var ta = b.closest('.card').querySelector('textarea'); if (ta) { ta.select(); try { navigator.clipboard.writeText(ta.value).then(function(){ C.flash('ok', '복사했어요.'); }); } catch (x) { document.execCommand('copy'); } } return; }
      if (a === 'extend') return rpc(C, 'ops_ticket_extend', { p_id: +id, p_min: 30 }).then(function(){ V.eps = null; return load(C, 'ticket'); }).then(done('30분 늘렸어요.'), fail);
      if (a === 'close') return rpc(C, 'ops_ticket_extend', { p_id: +id, p_min: 0 }).then(function(){ V.eps = null; return load(C, 'ticket'); }).then(done('닫았어요.'), fail);
      if (a === 'rooms') { return ASK({ title: '오픈카톡방 목록 고치기', body: '오픈카톡방 이름을 쉼표(,)로 구분해 적어 주세요. 방마다 링크가 따로 만들어져요.', input: { placeholder: '예: 공개, 앵글, 발견', value: (V.rooms || []).map(function(r){ return r.name; }).join(', ') }, ok: '저장' }).then(function(v){ if (v == null) return; return rpc(C, 'ops_ticket_rooms_set', { p_names: v.split(',').map(function(s){ return s.trim(); }).filter(Boolean) }).then(function(){ V.eps = null; return load(C, 'ticket'); }).then(done('방 목록을 고쳤어요.'), fail); }); }
      if (a === 'limiton') return rpc(C, 'ops_limit_switch', { p_on: !V.limitOn }).then(function(){ V.limits = null; return load(C, 'limit'); }).then(done(), fail);
      if (a === 'limitadd') { var k = (m.querySelector('#p9-lk') || {}).value, val = ((m.querySelector('#p9-lv') || {}).value || '').trim(), memo = ((m.querySelector('#p9-lm') || {}).value || '').trim(); if (!val) return; return rpc(C, 'ops_limit_add', { p_kind: k, p_value: val, p_memo: memo || null }).then(function(){ V.limits = null; return load(C, 'limit'); }).then(done('명단에 넣었어요.'), fail); }
      if (a === 'limitdel') return rpc(C, 'ops_limit_del', { p_id: +id }).then(function(){ V.limits = null; return load(C, 'limit'); }).then(done('명단에서 뺐어요.'), fail);
      if (a === 'thok' || a === 'thdel') { var sel = m.querySelector('[data-swap="' + id + '"]'); return rpc(C, 'ops_theme_set', { p_id: +id, p_theme: a === 'thdel' ? null : +(sel && sel.value), p_ok: a === 'thok' }).then(function(){ V.themes = null; return load(C, 'theme'); }).then(done(a === 'thok' ? '확인했어요.' : '뺐어요.'), fail); }
      if (a === 'thadd') { var n = ((m.querySelector('#p9-tn') || {}).value || '').trim(); if (!n) return; return rpc(C, 'ops_theme_add', { p_name: n }).then(function(){ V.themes = null; return load(C, 'theme'); }).then(done('사전에 넣었어요.'), fail); }
      if (a === 'termsave') { var f = {}; Array.prototype.forEach.call(m.querySelectorAll('[data-tf][data-id="' + id + '"]'), function(t){ f[t.getAttribute('data-tf')] = t.value; }); f.status = b.getAttribute('data-st'); return rpc(C, 'ops_term_save', { p_id: +id, p: f }).then(function(){ V.terms = null; return load(C, 'term'); }).then(done('저장했어요.'), fail); }
      if (a === 'termadd') { var w = ((m.querySelector('#p9-tw') || {}).value || '').trim(); if (!w) return; return rpc(C, 'ops_term_save', { p_id: null, p: { word: w, status: 'draft' } }).then(function(){ V.terms = null; return load(C, 'term'); }).then(done('초안을 만들었어요.'), fail); }
    });
  }
  window.vP9 = function(m, C){ wire(m, C); draw(m, C); };
})();
