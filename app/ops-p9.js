/* 리딩노트 운영실 · 12/9 패치 (ops-p9.js) — ops.html 이 '입장권 · 노출' 메뉴를 처음 열 때 불러요
   탭: 입장권 게시(⑦1) · 방별 유입(⑦6) · 제한 명단(⑦6) · 테마 검수(⑧7) · 용어 사전(⑥4)
   서버 함수: ops_ticket_* · ops_limit_* · ops_theme_* · ops_term_* (sql/12_패치_1209.sql) — 모두 관리자만 부를 수 있어요 */
(function(){
  var V = { tab: 'ticket', eps: null, rooms: null, issued: {}, stats: null, limits: null, limitOn: null, themes: null, pending: null, terms: null, err: null };
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function rpc(C, fn, args){ return Promise.resolve(C.sb.rpc(fn, args || {})).then(function(r){ if (r.error) throw r.error; return r.data; }); }
  function err(e){ return String((e && e.message) || e || '').replace(/^.*?exception:\s*/i, ''); }
  function kt(iso){ var d = new Date(iso); if (isNaN(d)) return '—'; var k = new Date(d.getTime() + 9 * 3600e3); return (k.getUTCMonth() + 1) + '/' + k.getUTCDate() + ' ' + ('0' + k.getUTCHours()).slice(-2) + ':' + ('0' + k.getUTCMinutes()).slice(-2); }
  var TABS = [['ticket', '입장권 게시'], ['stats', '방별 유입'], ['limit', '제한 명단'], ['theme', '테마 검수'], ['term', '용어 사전']];

  function load(C, what){
    var j = [];
    if (what === 'ticket') j.push(rpc(C, 'ops_ticket_eps', { p_days: 10 }).then(function(d){ V.eps = d || []; }), rpc(C, 'ops_ticket_rooms').then(function(d){ V.rooms = d || []; }));
    if (what === 'stats') j.push(rpc(C, 'ops_ticket_stats', { p_days: 7 }).then(function(d){ V.stats = d || []; }));
    if (what === 'limit') j.push(rpc(C, 'ops_limit_list').then(function(d){ V.limits = (d && d.rows) || []; V.limitOn = !!(d && d.on); V.phoneOk = !!(d && d.phone_ok); }));
    if (what === 'theme') j.push(rpc(C, 'ops_theme_dict').then(function(d){ V.themes = d || []; }), rpc(C, 'ops_theme_pending', { p_limit: 200 }).then(function(d){ V.pending = d || []; }));
    if (what === 'term') j.push(rpc(C, 'ops_term_list').then(function(d){ V.terms = d || []; }));
    return Promise.all(j).then(function(){ V.err = null; }, function(e){ V.err = err(e); });
  }
  function msgFor(ep, room, t){   /* 방장 게시 문구 고정 양식 (⑦1) — 종목명은 절대 넣지 않아요 */
    var hs = (ep.hints || []).map(function(h){ return '· 힌트 ' + h.hint + (h.sector ? ' / ' + h.sector : '') + (h.market ? ' / ' + h.market : ''); }).join('\n');
    return '[' + ep.program_name + ' ' + ep.air_date.slice(5).replace('-', '/') + ' 방송 종목 정리]\n' +
      '오늘 방송에서 나온 종목 ' + ep.pick_count + '개를 정리했어요.\n' + (hs ? '오늘의 히든 종목\n' + hs + '\n' : '') +
      '👉 ' + t.url + '\n(' + kt(t.until) + '까지 열려요)\n' +
      '※ 방송에서 나온 내용을 기록한 정보예요. 투자 권유가 아니에요.';
  }
  function vTicket(m, C){
    if (!V.eps) { m.innerHTML += '<div class="card empty">불러오는 중…</div>'; return load(C, 'ticket').then(function(){ draw(m, C); }); }
    var rooms = V.rooms || [];
    m.innerHTML += '<div class="card"><h3>게시 규칙</h3><p class="small">회차 정리가 끝난 뒤에만 링크를 만들어요. 본방은 정리 완료 +30분, 재방은 재방 끝 +30분에 닫혀요. 방마다 다른 링크라, 링크가 밖에서 돌면 어느 방에서 나갔는지 「방별 유입」에서 보여요. 링크 미리보기에는 종목명이 나오지 않아요.</p>' +
      '<p class="small">오픈카톡방: ' + (rooms.length ? rooms.map(function(r){ return esc(r.name); }).join(' · ') : '아직 없어요') + ' <button class="btn s" data-p9o="rooms">방 목록 고치기</button></p></div>';
    m.innerHTML += (V.eps.length ? V.eps : []).map(function(ep){
      var ready = !!ep.published, k = ep.id;
      return '<div class="card"><h3>' + esc(ep.program_name) + ' · ' + esc(ep.air_date) + '<span class="meta">' + (ready ? '정리 완료 · 종목 ' + ep.pick_count + '개' : '아직 정리 전') + '</span></h3>' +
        (ready ? '<div class="row" style="gap:6px;flex-wrap:wrap">' + rooms.map(function(r){ return '<button class="btn s" data-p9o="issue" data-ep="' + k + '" data-room="' + esc(r.id) + '" data-kind="main">' + esc(r.name) + ' · 본방</button><button class="btn s ghost" data-p9o="issue" data-ep="' + k + '" data-room="' + esc(r.id) + '" data-kind="re">재방</button>'; }).join('') + '</div>' : '<p class="small">정리가 끝나면 여기서 링크를 만들 수 있어요.</p>') +
        (ep.tickets || []).map(function(t){ var mine = V.issued[t.id]; return '<div class="card" style="margin-top:8px"><p class="small">' + esc(t.room_name) + ' · ' + (t.kind === 're' ? '재방' : '본방') + ' · ' + kt(t.until) + '까지 · 들어온 수 ' + (t.hits || 0) + ' · 만료 뒤 시도 ' + (t.late_hits || 0) + '</p>' +
          (mine ? '<textarea class="inp" rows="7" readonly style="width:100%">' + esc(msgFor(ep, null, mine)) + '</textarea><div class="row" style="gap:6px;margin-top:6px"><button class="btn s" data-p9o="copy" data-id="' + t.id + '">게시 문구 복사</button>' : '<div class="row" style="gap:6px;margin-top:6px">') +
          '<button class="btn s ghost" data-p9o="extend" data-id="' + t.id + '">30분 늘리기</button><button class="btn s ghost" data-p9o="close" data-id="' + t.id + '">지금 닫기</button></div></div>'; }).join('') + '</div>';
    }).join('') || '<div class="card empty">최근 10일 회차가 없어요.</div>';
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
  function draw(m, C){
    m.innerHTML = '<h2>입장권 · 노출</h2><div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:10px">' + TABS.map(function(t){ return '<button class="btn s' + (V.tab === t[0] ? '' : ' ghost') + '" data-p9o="tab" data-v="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div>' + (V.err ? '<div class="msg bad">' + esc(V.err) + '</div>' : '');
    ({ ticket: vTicket, stats: vStats, limit: vLimit, theme: vTheme, term: vTerm })[V.tab](m, C);
  }
  function wire(m, C){
    if (m.__p9) return; m.__p9 = true;
    m.addEventListener('click', function(e){
      var b = e.target.closest('[data-p9o]'); if (!b) return; var a = b.getAttribute('data-p9o'), id = b.getAttribute('data-id');
      var done = function(msg){ return function(){ if (msg) C.flash('ok', msg); draw(m, C); }; }, fail = function(x){ C.flash('bad', err(x)); };
      if (a === 'tab') { V.tab = b.getAttribute('data-v'); return draw(m, C); }
      if (a === 'issue') { b.disabled = true; return rpc(C, 'ops_ticket_issue', { p_ep: +b.getAttribute('data-ep'), p_room: b.getAttribute('data-room'), p_kind: b.getAttribute('data-kind') }).then(function(t){ V.issued[t.id] = t; V.eps = null; return load(C, 'ticket'); }).then(done('링크를 만들었어요. 문구를 복사해 방에 올려 주세요.'), function(x){ b.disabled = false; fail(x); }); }
      if (a === 'copy') { var ta = b.closest('.card').querySelector('textarea'); if (ta) { ta.select(); try { navigator.clipboard.writeText(ta.value).then(function(){ C.flash('ok', '복사했어요.'); }); } catch (x) { document.execCommand('copy'); } } return; }
      if (a === 'extend') return rpc(C, 'ops_ticket_extend', { p_id: +id, p_min: 30 }).then(function(){ V.eps = null; return load(C, 'ticket'); }).then(done('30분 늘렸어요.'), fail);
      if (a === 'close') return rpc(C, 'ops_ticket_extend', { p_id: +id, p_min: 0 }).then(function(){ V.eps = null; return load(C, 'ticket'); }).then(done('닫았어요.'), fail);
      if (a === 'rooms') { var v = prompt('오픈카톡방 이름을 쉼표로 적어 주세요 (방마다 링크가 따로 만들어져요)', (V.rooms || []).map(function(r){ return r.name; }).join(', ')); if (v == null) return; return rpc(C, 'ops_ticket_rooms_set', { p_names: v.split(',').map(function(s){ return s.trim(); }).filter(Boolean) }).then(function(){ V.eps = null; return load(C, 'ticket'); }).then(done('방 목록을 고쳤어요.'), fail); }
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
