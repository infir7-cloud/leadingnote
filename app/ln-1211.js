/* 리딩노트 · 12/11 패치 (ln-1211.js) — index.html 이 불러와요. 정보(ln) 화면에 덧붙이기만 하고, 다른 파일 함수는 바꾸지 않아요.
   ⑨ 박스 머리 누르면 해당 메뉴로: 박스 안 「…전체 보기」 버튼과 같은 곳으로 가요 (방송 종목 → 방송종목, 재료 뉴스 → 뉴스, 언급순위 → 언급순위)
      · 이번 주 결산(히어로) → 방송종목 · 잠긴 회차 → 로그인 전이면 카카오 로그인, 로그인 뒤면 방송종목 이번 주
      · 버튼·링크·체크박스를 누른 건 그대로 두고, 박스 머리(제목 줄)만 이동해요 (스크롤하다 잘못 눌려 넘어가지 않게)
   ⑩ 여론(회원들이 방금 남긴 생각): 홈 맨 아래 · 종목 화면 맨 아래에 최신 5개
      · 글이 저절로 흘러가지 않아요(50~80대가 읽기 전에 지나가 버려서). 1분마다 새 줄이 위에 살짝 나타나요
      · 서버 함수 stock_vote_recent (sql/13_패치_1211.sql) 가 없으면 칸을 그리지 않아요
      · 생각 남기기(투표)는 로그인한 회원만: 로그인 전엔 누르면 안내만 하고, 투표 칸 아래 로그인 버튼을 보여 줘요 */
(function(){
  if (window.__ln1211) return; window.__ln1211 = true;
  var CH = { buy: ['살래요', 'var(--ln-buy,#4F46E5)'], wait: ['더 볼래요', 'var(--ln-watch,#0F766E)'], no: ['안 살래요', 'var(--ln-sell,#4E5968)'] };
  var F = { home: null, homeAt: 0, by: {}, byAt: {}, off: false, busy: {} };
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function sb(){ try { return window.__lnAuth && window.__lnAuth.sb; } catch (e) { return null; } }
  function lnWin(){ var out = null; Array.prototype.forEach.call(document.querySelectorAll('iframe'), function(f){ try { if (/(^|\/)ln(\.html)?([?#]|$)/.test(f.contentDocument.URL)) out = f.contentWindow; } catch (e) {} }); return out; }
  function member(w){ try { if (window.__p9 && window.__p9.feed2 && (window.__p9.feed2.tier === 'member' || window.__p9.feed2.logged_in)) return true; return !!(w && w.P && w.P.member); } catch (e) { return false; } }
  function go(route){ try { if (window.__shell && window.__shell.show) { window.__shell.show('ln', route); return; } } catch (e) {} }
  function ago(iso){ var t = Date.parse(iso); if (isNaN(t)) return ''; var m = Math.max(0, Math.round((Date.now() - t) / 60000)); return m < 1 ? '방금' : m < 60 ? m + '분 전' : m < 1440 ? Math.floor(m / 60) + '시간 전' : Math.floor(m / 1440) + '일 전'; }

  var CSS = [
    /* ⑨ 누를 수 있는 박스 머리: 오른쪽 꺾쇠 + 손가락 모양 */
    '.p9-card:has(.p9-link[data-bn-go],.p9-link[data-v^="go|"])>.p9-h,section.mn-home>.t2-h,.p9-hero:not(:has(a)){cursor:pointer!important}',
    '.p9-card:has(.p9-link[data-bn-go],.p9-link[data-v^="go|"])>.p9-h::after,section.mn-home>.t2-h::after{content:"";flex:none;width:.5rem;height:.5rem;margin-left:auto;border:solid var(--ink2);border-width:0 2px 2px 0;transform:rotate(-45deg);align-self:center}',
    'section.mn-home>.t2-h{display:flex;align-items:center;gap:.25rem}',
    '.p9-card>.p9-h:active,section.mn-home>.t2-h:active{opacity:.6}',
    /* ⑩ 여론 */
    '.op11{margin:14px 0 0;padding:16px;border-radius:var(--ln-radius,20px);background:var(--surface);border:1px solid var(--ln-card-line,var(--line))}',
    '.op11 h2{margin:0;font-size:1.0625rem;font-weight:800;letter-spacing:-.02em;display:flex;align-items:baseline;gap:.5rem}.op11 h2 small{margin-left:auto;font-size:.8125rem;font-weight:600;color:var(--ink2)}',
    '.op11 ol{list-style:none;margin:.6rem 0 0;padding:0;display:flex;flex-direction:column}',
    '.op11 li{display:flex;align-items:center;gap:.6rem;min-height:2.75rem;border-top:1px solid var(--line);font-size:.9375rem;word-break:keep-all}.op11 li:first-child{border-top:0}',
    '.op11 li.nw{animation:op11in .6s ease-out}@keyframes op11in{from{background:var(--accent-soft,rgba(91,77,247,.12))}to{background:transparent}}',
    '@media (prefers-reduced-motion:reduce){.op11 li.nw{animation:none}}',
    '.op11 .t{flex:none;width:3.6rem;font-size:.8125rem;color:var(--ink2);font-variant-numeric:tabular-nums}',
    '.op11 .n{flex:1;min-width:0;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.op11 .c{flex:none;display:inline-flex;align-items:center;gap:.35rem;font-weight:700}.op11 .c i{width:.6rem;height:.6rem;border-radius:50%}',
    '.op11 p{margin:.5rem 0 0;font-size:.8125rem;color:var(--ink2)}',
    '.vt11{display:flex;align-items:center;gap:.6rem;flex-wrap:wrap;margin:.6rem 0 0;padding:.7rem .8rem;border-radius:.9rem;background:var(--sunk,var(--raise));font-size:.9375rem}',
    '.vt11 button{min-height:2.75rem;padding:0 1rem;border:0;border-radius:.75rem;background:#FEE500;color:#191919;font:inherit;font-weight:800;cursor:pointer}'
  ].join('');

  // ── ⑩ 데이터
  function fetchFeed(code){
    var c = sb(), k = code || '*'; if (!c || F.off || F.busy[k]) return;
    var at = code ? F.byAt[code] : F.homeAt; if (at && Date.now() - at < 60e3) return;
    F.busy[k] = true;
    Promise.resolve(c.rpc('stock_vote_recent', { p_code: code || null, p_limit: 5 })).then(function(r){
      F.busy[k] = false;
      if (r.error) { if (/does not exist|PGRST202|404/.test((r.error.code || '') + ' ' + (r.error.message || ''))) F.off = true; return; }
      var rows = Array.isArray(r.data) ? r.data : [];
      if (code) { F.by[code] = mark(F.by[code], rows); F.byAt[code] = Date.now(); } else { F.home = mark(F.home, rows); F.homeAt = Date.now(); }
      decorate(lnWin());
    }, function(){ F.busy[k] = false; });
  }
  function mark(old, rows){   /* 새로 들어온 줄에만 살짝 표시 */
    var seen = {}; (old || []).forEach(function(x){ seen[x.at + x.code + x.choice] = 1; });
    return rows.map(function(x){ x._nw = !!old && !seen[x.at + x.code + x.choice]; return x; });
  }
  function feedHTML(rows, oneStock){
    if (!rows || !rows.length) return '';
    return '<section class="op11" aria-labelledby="op11h"><h2 id="op11h">' + (oneStock ? '이 종목, 회원들이 방금 남긴 생각' : '회원들이 방금 남긴 생각') + '<small>최신 ' + rows.length + '개</small></h2><ol>' +
      rows.map(function(x){ var c = CH[x.choice]; if (!c) return '';
        return '<li' + (x._nw ? ' class="nw"' : '') + '><span class="t">' + esc(ago(x.at)) + '</span>' + '<span class="n">' + (oneStock ? '' : esc(x.name || x.code)) + '</span>' + '<span class="c"><i style="background:' + c[1] + '"></i>' + c[0] + '</span></li>'; }).join('') +
      '</ol><p>로그인한 회원의 생각을 모은 것일 뿐 투자 권유가 아니에요. 누가 남겼는지는 보여 주지 않아요.</p></section>';
  }

  // ── 그린 뒤 덧붙이기
  function decorate(w){
    if (!w || !w.document) return; var d = w.document, v = null;
    try { v = w.view(); } catch (e) {}
    // ⑩ 홈 맨 아래
    var home = d.querySelector('main.p9-home');
    if (home && !v) {
      fetchFeed(null);
      var old = home.querySelector('.op11'); if (old) old.remove();
      var h = feedHTML(F.home, false);
      if (h) { var disc = home.querySelector('.p9-disc'); if (disc) disc.insertAdjacentHTML('beforebegin', h); else home.insertAdjacentHTML('beforeend', h); }
    }
    // ⑩ 종목 화면 맨 아래
    if (v && v.t === 'stock' && v.id) {
      fetchFeed(String(v.id));
      var m = d.querySelector('#app main'); if (m) { var o2 = m.querySelector('.op11'); if (o2) o2.remove(); var h2 = feedHTML(F.by[String(v.id)], true); if (h2) {
        /* 종목 화면 맨 아래 칸 안에 넣어요 → 그 칸의 좌우 여백을 그대로 따라가서 위 카드들과 줄이 맞아요 */
        var secs = m.querySelectorAll(':scope > section'), last = secs[secs.length - 1];
        (last || m).insertAdjacentHTML('beforeend', h2);
      } }
    }
    // ⑩ 투표: 로그인 전엔 안내 + 로그인 버튼
    if (!member(w)) Array.prototype.forEach.call(d.querySelectorAll('.hm-vote'), function(el){
      if (el.nextElementSibling && el.nextElementSibling.classList.contains('vt11')) return;
      el.insertAdjacentHTML('afterend', '<div class="vt11"><span>생각은 로그인한 회원만 남길 수 있어요</span><button type="button" data-a="joinKakao">카카오로 로그인</button></div>');
    });
  }

  // ── ⑨ 박스 머리 누르기
  function onClick(w, e){
    var t = e.target; if (!t || !t.closest) return;
    if (t.closest('a,button,input,label,select,textarea,summary,[contenteditable]')) return;
    var hd = t.closest('.p9-card>.p9-h, section.mn-home>.t2-h');
    if (hd) {
      var box = hd.parentNode, more = box.querySelector('.p9-link[data-bn-go], .p9-link[data-v^="go|"], .mn-all');
      if (more) { e.preventDefault(); more.click(); }
      return;
    }
    var hero = t.closest('.p9-hero');
    if (hero && !hero.querySelector('a')) { e.preventDefault(); go('bc'); return; }   /* 방송 중(LIVE) 히어로는 본방송 버튼이 있어 그대로 둬요 */
    var lock = t.closest('.p9-lock');
    if (lock) {
      if (!member(w)) { var kb = lock.querySelector('[data-a="joinKakao"]'); if (kb) { e.preventDefault(); kb.click(); } }
      else { e.preventDefault(); go('bc'); }
    }
  }

  function patch(w){
    if (!w || w.__ln1211 || !w.render || !w.A || !w.document || !w.document.body) return;
    w.__ln1211 = true;
    var d = w.document, st = d.createElement('style'); st.id = 'ln1211-css'; st.textContent = CSS; d.head.appendChild(st);
    var oRender = w.render;
    w.render = function(){ var r = oRender.apply(this, arguments); try { decorate(w); } catch (e) {} return r; };
    /* 투표 버튼은 화면의 다른 처리보다 먼저(캡처 단계) 가로채요 · 투표 함수가 나중에 붙어도 똑같이 막혀요 */
    d.addEventListener('click', function(e){
      var b = e.target && e.target.closest && e.target.closest('[data-a="hmVote"]');
      if (b && !member(w)) { e.preventDefault(); e.stopImmediatePropagation(); try { w.toast('생각은 로그인한 뒤 남길 수 있어요'); } catch (x) {} }
    }, true);
    d.addEventListener('click', function(e){ try { onClick(w, e); } catch (x) {} });
    try { decorate(w); } catch (e) {}
  }
  // ln 화면이 준비되면 붙여요 (다시 불러와도 다시 붙어요)
  var n = 0, iv = setInterval(function(){ n++; var w = lnWin(); try { if (w && w.render && w.A && !w.__ln1211) patch(w); } catch (e) {} if (n > 600) clearInterval(iv); }, 500);
  setInterval(function(){ var w = lnWin(); try { if (w && w.__ln1211) { var v = w.view(); if (!v && w.S && w.S.tab === 'home') fetchFeed(null); else if (v && v.t === 'stock') fetchFeed(String(v.id)); } } catch (e) {} }, 61e3);
})();
