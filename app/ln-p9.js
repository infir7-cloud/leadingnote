/* 리딩노트 · 12/9 패치 (ln-p9.js) — 2030 스킨 화면 · 기록 보관소 · 입장권(노출 4단계)
   셸(index.html)의 </body> 바로 앞, shell-b.js 다음 줄에서 불러요. 리딩 모음(ln.html) 화면은 셸에서 자리(LN.stage)·화면 함수로 다듬어요.
   패치 대장 번호: ⑤0~⑤6 · ⑥0~⑥8 · ⑦0~⑦11 · ⑧0~⑧9 · ⑨1~⑨10 · ④ 미반영 7건
   데이터 규칙
   - 노출 단계(⑦0)는 서버(bc_feed2)가 판단해요. 화면은 응답의 tier · locked 값만 보고 잠금 카드를 그려요.
     tier: public(① 공개) · ticket(② 입장권) · member(③ 로그인) — 제한 회원은 서버가 public 으로 내려 줘요(눈치 못 채게).
     서버가 아직 bc_feed2 를 모르면(옛 서버) tier='legacy' 로 보고 지금처럼 전부 보여 줘요 → 화면 먼저 올려도 깨지지 않아요.
   - 시세(⑤0)는 서버 응답의 price_on(운영실 스위치) 하나만 따라요. 꺼지면 %·종가 칸은 통째로 없어요.
   - 빨강·파랑은 시세 등락에만. 의견은 구매=인디고 · 판매=회색 · 가지고 있음=연보라 · 지켜보기=청록 (⑨6)
   - 금지 표현(⑧9): 추천 · 유망 · 수혜 기대 · 매수 구간 · 목표가 · 오를 테마 */
(function () {
  'use strict';
  if (window.__lnP9) return; window.__lnP9 = true;
  var T = window, P9 = T.__p9 = { day: null, rk: 'all', ago: 14, bcProg: null, xsort: 'mix', xseed: Math.random(), feed2: null, at: 0, err: null };

  /* ───────── 작은 도구 ───────── */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var WD = ['일', '월', '화', '수', '목', '금', '토'];
  function H() { return T.__lnHome || {}; }
  function nowK() { return Date.now() + 9 * 3600e3 + ((H().off) || 0); }       /* 서버 시각 기준 한국 시각(ms) */
  function ymd(ms) { return new Date(ms).toISOString().slice(0, 10); }
  function today() { return ymd(nowK()); }
  function dms(day) { var p = String(day || '').split('-'); return Date.UTC(+p[0], +p[1] - 1, +p[2]); }
  function addD(day, n) { return ymd(dms(day) + n * 864e5); }
  function wdOf(day) { return new Date(dms(day)).getUTCDay(); }
  function md(day) { var p = String(day || '').split('-'); return p.length === 3 ? (+p[1]) + '.' + (+p[2]) : ''; }
  function mdw(day) { return md(day) + ' (' + WD[wdOf(day)] + ')'; }
  function mdK(day) { var p = String(day || '').split('-'); return p.length === 3 ? (+p[1]) + '월 ' + (+p[2]) + '일' : ''; }
  function hmOf(ms) { var d = new Date(ms); return ('0' + d.getUTCHours()).slice(-2) + ':' + ('0' + d.getUTCMinutes()).slice(-2); }
  function minsK() { var d = new Date(nowK()); return d.getUTCHours() * 60 + d.getUTCMinutes(); }
  function lnWin() { var out = null; Array.prototype.forEach.call(document.querySelectorAll('iframe'), function (f) { try { if (/(^|\/)ln(\.html)?([?#]|$)/.test(f.contentDocument.URL)) out = f.contentWindow; } catch (e) { } }); return out; }
  function frameOf(re) { var out = null; Array.prototype.forEach.call(document.querySelectorAll('iframe'), function (f) { try { if (re.test(f.contentDocument.URL)) out = f.contentWindow; } catch (e) { } }); return out; }
  function client() { try { return T.__lnAuth && T.__lnAuth.sb; } catch (e) { return null; } }
  function q(p) { return Promise.resolve(p).then(function (r) { return r; }, function (e) { return { error: e }; }); }
  function svg(p, cls) { return '<svg class="' + (cls || 'p9-i') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>'; }
  var IC = {
    chev: svg('<path d="M9 6l6 6-6 6"/>'), out: svg('<path d="M14 5h5v5M19 5l-8 8M18 14v4a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h4"/>'),
    play: svg('<path d="M8 5v14l11-7z" fill="currentColor" stroke="none"/>'), lock: svg('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
    spark: svg('<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>'),
    star: svg('<path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>'), info: svg('<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>'),
    search: svg('<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/>'),
    chat: svg('<path d="M4 6.5C4 5.1 5.1 4 6.5 4h11C18.9 4 20 5.1 20 6.5v7c0 1.4-1.1 2.5-2.5 2.5H10l-4.5 4v-4C4.7 16 4 15.3 4 14.5z"/>')
  };
  var DISC = '방송에서 나온 내용을 기록한 정보예요. 투자 권유가 아니고, 틀린 내용이 있을 수 있어요.';   /* ⑧9 자체 면책 문구 */
  var OP = { buy: ['구매', 'buy'], add: ['구매', 'buy'], sell: ['판매', 'sell'], cut: ['판매', 'sell'], hold: ['가지고 있음', 'hold'], watch: ['지켜보기', 'watch'] };
  function opTag(op, small) { var o = OP[op]; return o ? '<span class="p9-op p9-op--' + o[1] + (small ? ' p9-op--s' : '') + '">' + o[0] + '</span>' : ''; }
  function initial(n) { return esc(String(n || '?').trim().charAt(0) || '?'); }
  function avatar(n, op) { var o = OP[op]; return '<span class="p9-av' + (o ? ' p9-av--' + o[1] : '') + '" aria-hidden="true">' + initial(n) + '</span>'; }

  /* ───────── 데이터: 방송 피드 (bc_feed2 → 없으면 bc_feed) ───────── */
  function feed() { return P9.feed2 || H().bc || null; }
  function tier() { var f = feed(); return (f && f.tier) || 'legacy'; }
  function loggedIn() { var f = P9.feed2; if (f && (f.tier === 'member' || f.logged_in)) return true; var w = lnWin(); try { return !!(w && w.P && w.P.member); } catch (e) { return false; } }
  function canSee(level) {   /* level: 'ticket' = ② 이상 · 'member' = ③ */
    var t = tier(); if (t === 'legacy') return level === 'member' ? loggedIn() : true;
    if (level === 'ticket') return t === 'ticket' || t === 'member';
    return t === 'member';
  }
  function priceOn() { var f = feed(); if (!f) return false; try { if (T.LN_PX !== true) return false; } catch (e) { return false; } return !!f.price_on; }
  function progs() { var f = feed(); return (f && f.programs) || []; }
  function prog(id) { return progs().filter(function (p) { return p.id === id; })[0] || null; }
  function eps() { var f = feed(); return ((f && f.episodes) || []).filter(function (e) { return !e.canceled; }); }
  function pubEps() { return eps().filter(function (e) { return e.published; }).sort(function (a, b) { return a.air_date < b.air_date ? 1 : a.air_date > b.air_date ? -1 : 0; }); }
  function epById(id) { return eps().filter(function (e) { return String(e.id) === String(id); })[0] || null; }
  function isHidden(k) { return k && k.kind === 'secret'; }
  function isPrivate(k) { return k && k.revealed === false; }          /* 비공개 플래그: 어디에도 안 나옴 */
  function shownPicks(e) {   /* 이 단계에서 종목명까지 보이는 것 (서버가 이미 거른 값을 한 번 더 확인) */
    if (!e || e.locked) return [];
    return (e.picks || []).filter(function (k) { if (!k.stock_code || isPrivate(k)) return false; if (isHidden(k) && !canSee('member') && tier() !== 'legacy') return false; return true; });
  }
  function hints(e) { return (e && e.hints) || []; }
  function pickCount(e) { if (e.pick_count != null) return e.pick_count; return (e.picks || []).filter(function (k) { return k.stock_code && !isPrivate(k); }).length; }
  function airAt(e) { var p = prog(e.program_id), t = (p && p.air_time) || '20:30'; return dms(e.air_date) + (+t.slice(0, 2)) * 3600e3 + (+t.slice(3, 5)) * 60e3; }
  function lineup(e) { return ((e && e.experts) || []).map(function (x) { return x.name; }).filter(Boolean); }
  function xName(id, nm) { var w = lnWin(); try { if (w && w.EXPERTS) { var x = w.EXPERTS.filter(function (y) { return y.id === id; })[0]; if (x) return x.name; } } catch (e) { } return nm || ''; }
  function officialUrl(e) { var u = e && e.video_url; return /^https:\/\/(www\.)?(youtube\.com|youtu\.be|m\.youtube\.com|programs\.sbs\.co\.kr|biz\.sbs\.co\.kr)\//.test(u || '') ? u : ''; }

  /* 종목별 언급 모으기 (⑥6 언급순위 · ⑧6 여러 전문가 · ⑥1 방송 이력 · ⑤5 종목 검색이 같이 써요) */
  function mentions(days, opt) {
    opt = opt || {}; var from = days ? addD(today(), -days + 1) : '0000', M = {};
    pubEps().forEach(function (e) {
      if (e.air_date < from) return;
      (e.mentions || []).forEach(function (m) {   /* 공개 단계: 서버가 종목명 · 횟수만 내려 줘요 */
        var o = M[m.code] || (M[m.code] = { code: m.code, name: m.name, n: 0, xs: {}, ps: {}, last: '', picks: [], ops: {} });
        o.n += m.n || 1; (m.xs || []).forEach(function (x) { o.xs[x] = 1; }); o.ps[e.program_id] = 1; if (e.air_date > o.last) o.last = e.air_date;
      });
      shownPicks(e).forEach(function (k) {
        if (opt.noConsult && k.kind === 'consult') return;
        var o = M[k.stock_code] || (M[k.stock_code] = { code: k.stock_code, name: k.stock_name, n: 0, xs: {}, ps: {}, last: '', picks: [], ops: {} });
        if (e.mentions && e.mentions.length) { o.picks.push({ e: e, k: k }); return; }   /* 횟수는 위에서 셌어요 */
        o.n++; o.xs[k.expert_id || k.expert_name] = 1; o.ps[e.program_id] = 1; if (e.air_date > o.last) o.last = e.air_date;
        o.picks.push({ e: e, k: k }); var op = k.opinion || (k.buy ? 'buy' : null); if (op && OP[op]) o.ops[OP[op][1]] = (o.ops[OP[op][1]] || 0) + 1;
      });
    });
    return Object.keys(M).map(function (c) { var o = M[c]; o.nx = Object.keys(o.xs).length; o.np = Object.keys(o.ps).length; return o; });
  }
  function rankList(mode) {
    var L = mentions(7, { noConsult: false });
    if (mode === 'multi') L = L.filter(function (o) { return o.nx >= 2 && o.np >= 2; });   /* ⑧6: 서로 다른 프로그램의 전문가 2명 이상 */
    return L.sort(function (a, b) { return b.n - a.n || b.nx - a.nx || (a.last < b.last ? 1 : -1) || (a.name < b.name ? -1 : 1); });
  }

  /* ───────── 2030 화면 부품 (CSS) ───────── */
  var CSS = [
    '.p9{display:flex;flex-direction:column;gap:14px;padding:6px 16px 28px;max-width:var(--ln-content-max,680px);margin:0 auto;box-sizing:border-box;font-family:var(--ln-font);color:var(--ln-ink)}',
    '.p9 *{box-sizing:border-box;min-width:0}',
    '.p9 :where(button){font-family:inherit;color:inherit;margin:0}',
    '.p9-i{width:18px;height:18px;flex:none}',
    '.p9-card{background:var(--ln-card);border:1px solid var(--ln-card-line,var(--ln-line));border-radius:var(--ln-r-card,22px);box-shadow:var(--ln-shadow);padding:20px;display:flex;flex-direction:column;gap:12px}',
    '.p9-card--tint{background:var(--ln-tint);box-shadow:none;border-color:transparent}',
    '.p9-h{display:flex;align-items:baseline;justify-content:space-between;gap:10px;margin:0}',
    '.p9-h b,.p9-h h2{font-size:var(--ln-f-h);font-weight:800;letter-spacing:-.02em;margin:0;line-height:1.35}',
    '.p9-h small{font-size:var(--ln-f-min,13px);color:var(--ln-muted);font-weight:600;white-space:nowrap}',
    '.p9-sub{margin:-6px 0 0;font-size:var(--ln-f-sub);color:var(--ln-sub);line-height:1.5}',
    '.p9-note{margin:0;font-size:var(--ln-f-min,13px);color:var(--ln-muted);line-height:1.55;word-break:keep-all}',
    '.p9-greet{display:flex;flex-direction:column;gap:4px;padding:6px 2px 2px}',
    '.p9-greet small{font-size:var(--ln-f-sub);color:var(--ln-sub);font-weight:600}',
    '.p9-greet h1{margin:0;font-size:var(--ln-f-title);line-height:1.3;font-weight:800;letter-spacing:-.03em;word-break:keep-all}',
    /* 히어로 */
    '.p9-hero{border-radius:24px;padding:22px 20px;background:var(--ln-hero-bg);border:1px solid var(--ln-holo-line,transparent);color:var(--ln-hero-ink);display:flex;flex-direction:column;gap:12px;position:relative;overflow:hidden;box-shadow:var(--ln-shadow)}',
    '.p9-hero .p9-k{font-size:var(--ln-f-min,13px);font-weight:700;color:var(--ln-hero-sub);display:flex;align-items:center;gap:6px}',
    '.p9-hero h2{margin:0;font-size:22px;line-height:1.35;font-weight:800;letter-spacing:-.03em;word-break:keep-all}',
    '.p9-hero p{margin:0;font-size:var(--ln-f-sub);color:var(--ln-hero-sub);line-height:1.5}',
    '.p9-hero .p9-live{display:inline-flex;align-items:center;gap:6px;background:var(--ln-card);color:var(--ln-ink);border-radius:999px;padding:4px 10px;font-weight:800;font-size:12px}',
    '.p9-hero .p9-live i{width:7px;height:7px;border-radius:50%;background:#EF4444;animation:p9b 1.4s infinite}',
    '@keyframes p9b{50%{opacity:.35}}',
    '.p9-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}',
    '.p9-stat{background:color-mix(in srgb,var(--ln-card) 70%,transparent);border-radius:16px;padding:12px;display:flex;flex-direction:column;gap:2px}',
    '.p9-stat span{font-size:var(--ln-f-min,13px);color:var(--ln-sub);font-weight:600}',
    '.p9-stat b{font-size:var(--ln-f-num);font-weight:800;letter-spacing:-.02em;font-variant-numeric:tabular-nums}',
    /* 버튼 */
    '.p9-btn{min-height:var(--ln-btn-h,50px);border-radius:var(--ln-r-btn,14px);border:0;padding:0 18px;display:inline-flex;align-items:center;justify-content:center;gap:6px;font-weight:800;font-size:var(--ln-f-body);cursor:pointer;text-decoration:none;-webkit-tap-highlight-color:transparent}',
    '.p9-btn--pri{background:var(--ln-pri-grad,var(--ln-pri));color:#FFFFFF;box-shadow:var(--ln-pri-glow,none)}',
    '.p9-btn--ink{background:var(--ln-sel);color:var(--ln-sel-ink)}',
    '.p9-btn--soft{background:var(--ln-chip);color:var(--ln-ink)}',
    '.p9-btn--line{background:var(--ln-card);color:var(--ln-ink);box-shadow:inset 0 0 0 1px var(--ln-line-strong)}',
    '.p9-btn--kakao{background:var(--ln-kakao);color:var(--ln-on-kakao)}',
    '.p9-btn--block{width:100%}',
    '.p9-btn:focus-visible,.p9-chip:focus-visible,.p9-row:focus-visible,.p9-day:focus-visible{outline:2px solid var(--ln-pri);outline-offset:2px}',
    '.p9-link{display:inline-flex;align-items:center;gap:2px;border:0;background:none;padding:10px 0;min-height:44px;font-weight:700;font-size:var(--ln-f-sub);color:var(--ln-sub);cursor:pointer;text-decoration:none}',
    '.p9-link .p9-i{width:16px;height:16px}',
    /* 칩 (⑥0: 모바일은 가로 넘김 · 태블릿은 줄바꿈 · PC는 펼침) */
    '.p9-chips{display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;margin:0 -20px;padding:2px 20px;scroll-padding:0 20px}',
    '.p9-chips::-webkit-scrollbar{display:none}',
    '.p9 > .p9-chips{margin:0 -16px;padding:2px 16px}',
    '.p9-chip{flex:none;min-height:var(--ln-chip-h,40px);padding:0 16px;border-radius:999px;border:0;background:var(--ln-chip);color:var(--ln-sub);font-weight:700;font-size:var(--ln-f-sub);cursor:pointer;white-space:nowrap;display:inline-flex;align-items:center;gap:6px}',
    '.p9-chip[aria-pressed="true"]{background:var(--ln-sel);color:var(--ln-sel-ink)}',
    '.p9-chip .n{font-size:12px;opacity:.75;font-variant-numeric:tabular-nums}',
    '.cw-680 .p9-chips{flex-wrap:wrap;overflow:visible;margin:0;padding:0}.cw-680 .p9 > .p9-chips{margin:0;padding:0}',
    /* 목록 줄 */
    '.p9-list{display:flex;flex-direction:column}',
    '.p9-row{display:flex;align-items:center;gap:12px;min-height:56px;padding:10px 0;border:0;border-top:1px solid var(--ln-line);background:none;width:100%;text-align:left;cursor:pointer}',
    '.p9-list > .p9-row:first-child{border-top:0}',
    '.p9-row .p9-rk{width:22px;flex:none;font-weight:800;color:var(--ln-pri);font-variant-numeric:tabular-nums;text-align:center}',
    '.p9-row .p9-m{flex:1;display:flex;flex-direction:column;gap:2px}',
    '.p9-row .p9-m b{font-size:var(--ln-f-body);font-weight:800;line-height:1.35;display:flex;align-items:center;gap:6px;flex-wrap:wrap}',
    '.p9-row .p9-m span{font-size:var(--ln-f-min,13px);color:var(--ln-muted);line-height:1.45}',
    '.p9-nm{border:0;background:none;padding:0;margin:0;min-height:0;font:inherit;font-weight:800;color:inherit;text-align:left;cursor:pointer;text-decoration:none}',
    '.p9-row .p9-m b .p9-nm{font-size:var(--ln-f-body)}',
    '.p9-row .p9-r{flex:none;font-size:var(--ln-f-sub);font-weight:700;color:var(--ln-sub);display:flex;align-items:center;gap:2px;white-space:nowrap}',
    '.p9-row .p9-r .p9-i{width:16px;height:16px;color:var(--ln-muted)}',
    /* 표지 · 의견 */
    '.p9-tag{display:inline-flex;align-items:center;gap:4px;border-radius:999px;padding:2px 9px;font-size:12px;font-weight:800;line-height:1.5;white-space:nowrap;background:var(--ln-chip);color:var(--ln-sub)}',
    '.p9-tag--hid{background:var(--ln-tint);color:var(--ln-tint-ink)}',
    '.p9-tag--guess{background:var(--ln-warn-tint);color:var(--ln-warn)}',
    '.p9-op{display:inline-flex;align-items:center;border-radius:999px;padding:2px 9px;font-size:12px;font-weight:800;line-height:1.5;white-space:nowrap}',
    '.p9-op--buy{background:var(--ln-buy-tint);color:var(--ln-buy)}',
    '.p9-op--sell{background:var(--ln-sell-tint);color:var(--ln-sell)}',
    '.p9-op--hold{background:var(--ln-hold-tint);color:var(--ln-hold)}',
    '.p9-op--watch{background:var(--ln-watch-tint);color:var(--ln-watch)}',
    '.p9-av{width:40px;height:40px;flex:none;border-radius:50%;display:grid;place-items:center;font-weight:800;font-size:15px;background:var(--ln-chip);color:var(--ln-sub)}',
    '.p9-av--buy{background:var(--ln-buy);color:var(--ln-on-buy)}.p9-av--sell{background:var(--ln-sell-tint);color:var(--ln-sell)}.p9-av--hold{background:var(--ln-hold-tint);color:var(--ln-hold)}.p9-av--watch{background:var(--ln-watch-tint);color:var(--ln-watch)}',
    /* 요일 버튼 (⑤1) */
    '.p9-days{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px}',
    '.p9-day{min-height:72px;border-radius:16px;border:0;background:var(--ln-inset);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;padding:6px 2px;cursor:pointer;color:var(--ln-ink)}',
    '.p9-day b{font-size:var(--ln-f-body);font-weight:800}',
    '.p9-day span{font-size:12px;color:var(--ln-muted);font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}',
    '.p9-day em{font-style:normal;font-size:12px;font-weight:800;color:var(--ln-sub)}',
    '.p9-day[aria-pressed="true"]{background:var(--ln-sel);color:var(--ln-sel-ink)}',
    '.p9-day[aria-pressed="true"] span,.p9-day[aria-pressed="true"] em{color:var(--ln-sel-ink);opacity:.86}',
    '.p9-day[disabled]{opacity:.55;cursor:default}',
    '.p9-epline{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px}',
    '.p9-epline b{font-size:var(--ln-f-body);font-weight:800}',
    '.p9-epline span{font-size:var(--ln-f-sub);color:var(--ln-sub)}',
    /* 잠금 카드 */
    '.p9-lock{border-radius:18px;background:var(--ln-holo,var(--ln-inset));border:1px solid var(--ln-holo-line,transparent);padding:16px;display:flex;flex-direction:column;gap:10px}',
    '.p9-lock .p9-lt{display:flex;align-items:center;gap:8px;font-weight:800;font-size:var(--ln-f-body)}',
    '.p9-lock .p9-lt .p9-i{color:var(--ln-pri)}',
    '.p9-lock p{margin:0;font-size:var(--ln-f-sub);color:var(--ln-sub);line-height:1.5}',
    '.p9-lock .p9-lb{display:flex;gap:8px;flex-wrap:wrap}.p9-lock .p9-lb > *{flex:1 1 150px;white-space:nowrap;padding:0 12px}',
    ':root.ln-large .p9-lock .p9-lb > *,:root.ln-large .p9-acts2 > *{flex-basis:100%}',
    ':root.ln-large .p9-acts2{grid-template-columns:1fr}',
    /* 한 달 전 (⑧5) */
    '.p9-then{background:var(--ln-inset);border-radius:18px;padding:16px;display:flex;flex-direction:column;gap:8px}',
    '.p9-then q{quotes:none;font-size:var(--ln-f-body);line-height:1.55}',
    '.p9-then .p9-acts{display:flex;gap:8px;flex-wrap:wrap}.p9-then .p9-acts > *{flex:1 1 130px}',
    '.p9-disc{margin:2px 4px 0;font-size:var(--ln-f-min,13px);line-height:1.55;color:var(--ln-muted);word-break:keep-all}',
    /* 정리된 기존 칸 (재료 뉴스 · 질문 띠) */
    '.p9 .t2-sec{margin:0!important;border-radius:var(--ln-r-card,22px)!important;box-shadow:var(--ln-shadow)!important;border:1px solid var(--ln-card-line,var(--ln-line))!important;background:var(--ln-card)!important}',
    '.p9 .gx{padding:0!important}',
    /* 반응형 (⑥0) */
    '.cw-680 .p9{padding:10px 24px 32px;gap:16px}.cw-900 .p9-grid2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;align-items:start}',
    '.cw-1080 .p9{max-width:1080px}.cw-1080 .p9-grid3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;align-items:start}',
    ':root.ln-large .p9-day{min-height:84px}:root.ln-large .p9-row{min-height:64px}',
    /* 줄바꿈 검수 (12/9) */
    '.p9 :is(p,dd,q,small,span,.p9-note,.p9-sub){text-wrap:pretty}',
    '.p9 :is(h1,h2,h3,.p9-h){text-wrap:balance}',
    '.p9-btn,.p9-tag,.p9-seg button,.p9-chip,.p9-day em,.p9-num span{white-space:nowrap}',
    '.p9-then .p9-acts > *{flex:1 1 auto;padding:0 14px}',
    '.p9-day span{white-space:normal;overflow:visible;text-overflow:clip;line-height:1.25;text-align:center;overflow-wrap:normal}',
    '.p9-nobr{white-space:nowrap}',
    'html body main.p9.p9{padding-left:12px;padding-right:12px}',
    'html.p9-lo .ed-pin{display:none!important}',
    'div.p9.p9-stock{padding-left:16px!important;padding-right:16px!important;max-width:none!important}',
    'div.p9.p9-my{width:100%;max-width:none;align-self:stretch}',
    'main:has(.p9-stock) > .t2 > section.hm-sec{margin-left:16px;margin-right:16px}',
    'div.p9.p9-my{padding-left:0;padding-right:0}',
    'main.screen > .bn-my{padding-left:0!important;padding-right:0!important}',
    '.cw-900:not(.cw-1080) .p9-grid2 > .p9-card:has(.p9-days){grid-column:1/-1}'
  ].join('\n');

  /* ───────── 홈 (⑤1 · ⑤1b · ⑥6 · ⑧5 · ⑧6) ───────── */
  function greet() {
    var m = minsK(), d = today(), w = wdOf(d), hi = m < 300 ? '늦은 밤이에요' : m < 660 ? '좋은 아침이에요' : m < 1080 ? '좋은 오후예요' : '좋은 저녁이에요';
    var t = liveNow(), soon = todayEp(), h1;
    if (t) { var pn = (prog(t.program_id) || {}).name || '방송', lc = pn.charCodeAt(pn.length - 1) - 44032; h1 = '지금 ' + esc(pn) + (lc >= 0 && lc < 11172 && lc % 28 === 0 ? '가' : '이') + '\n방송 중이에요'; }
    else if (soon && minsK() < airMin(soon)) h1 = '오늘 밤 ' + esc(airTime(soon)) + ',\n' + esc((prog(soon.program_id) || {}).name || '방송') + '을 기록해요';
    else h1 = '방송에서 나온 이야기를\n여기에 다 모아뒀어요';
    return '<div class="p9-greet"><small>' + hi + '</small><h1>' + h1.replace('\n', '<br>') + '</h1></div>';
  }
  function airTime(e) { var p = prog(e.program_id); return ((p && p.air_time) || '20:30').slice(0, 5); }
  function airMin(e) { var t = airTime(e); return (+t.slice(0, 2)) * 60 + (+t.slice(3, 5)); }
  function todayEp() { var d = today(); return eps().filter(function (e) { return e.air_date === d; })[0] || null; }
  function liveNow() { var e = todayEp(); if (!e) return null; var p = prog(e.program_id), m = minsK(), a = airMin(e), dur = (p && p.duration_min) || 60; return m >= a && m < a + dur ? e : null; }
  function weekBase() {   /* 이번 주 월요일 (월요일 방송 끝 전 · 주말은 그 주 그대로) */
    var d = today(), w = wdOf(d), mon = addD(d, w === 0 ? -6 : 1 - w);
    if (w === 1) { var e = todayEp(), endM = e ? airMin(e) + 60 : 21 * 60 + 30; if (minsK() < endM) mon = addD(mon, -7); }
    return mon;
  }
  function weekDays() { var mon = weekBase(); return [0, 1, 2, 3, 4].map(function (i) { return addD(mon, i); }); }
  function epOn(day) { return eps().filter(function (e) { return e.air_date === day; })[0] || null; }
  function heroHTML() {
    var t = liveNow();
    if (t) {
      var p = prog(t.program_id) || {}, u = (p.live_url && /^https:\/\//.test(p.live_url)) ? p.live_url : 'https://www.youtube.com/@SBSBiz/live';
      return '<section class="p9-hero" aria-label="지금 방송"><div class="p9-k"><span class="p9-live"><i></i>LIVE</span>' + esc(airTime(t)) + ' 시작 · ' + esc(p.name || '') + '</div>' +
        '<h2>' + esc(p.name || '방송') + '</h2><p>출연 · ' + esc(lineup(t).join(' · ') || (p.lineup_note || '')) + '</p>' +
        '<p>방송이 끝나고 1시간 안에 나온 종목을 정리해 둬요.</p>' +
        '<a class="p9-btn p9-btn--ink p9-btn--block" href="' + esc(u) + '" target="_blank" rel="noopener noreferrer">' + IC.play + ' 본방송 보러 가기 ' + IC.out + '</a></section>';
    }
    /* 결산: 월요일 방송 전 · 주말은 지난주, 그 밖엔 이번 주 지금까지 */
    var days = weekDays(), from = days[0], to = days[4] < today() ? days[4] : today(), past = days[4] < today();
    var E = pubEps().filter(function (e) { return e.air_date >= from && e.air_date <= to; }), xs = {}, n = 0;
    E.forEach(function (e) { lineup(e).forEach(function (x) { xs[x] = 1; }); n += pickCount(e); });
    var top = rankList('all')[0], last7 = rankList('all').reduce(function (s, o) { return s + o.n; }, 0);
    return '<section class="p9-hero" aria-label="' + (past ? '지난주 결산' : '이번 주 결산') + '"><div class="p9-k">' + IC.spark + (past ? '지난주 결산' : '이번 주 지금까지') + ' · ' + md(from) + '–' + md(days[4]) + '</div>' +
      '<h2>' + (past ? '지난주 방송 종목, 한눈에' : '이번 주 방송 종목, 한눈에') + '</h2>' +
      '<div class="p9-stats"><div class="p9-stat"><span>방송 종목</span><b>' + n + '개</b></div><div class="p9-stat"><span>방송</span><b>' + E.length + '회</b></div><div class="p9-stat"><span>출연</span><b>' + Object.keys(xs).length + '명</b></div></div>' +
      (top ? '<p>최근 7일 언급 ' + last7 + '건 · ' + esc(top.name) + '에 전문가 ' + top.nx + '명이 모였어요</p>' : '<p>이번 주 방송이 시작되면 여기에 모여요.</p>') + '</section>';
  }
  function rankCard() {
    var L = rankList(P9.rk === 'multi' ? 'multi' : 'all').slice(0, 5);
    var rows = L.map(function (o, i) {
      return '<button class="p9-row" data-a="p9" data-v="stock|' + esc(o.code) + '|' + esc(o.name) + '"><span class="p9-rk">' + (i + 1) + '</span><span class="p9-m"><b>' + esc(o.name) + '</b><span>전문가 ' + o.nx + '명 · 프로그램 ' + o.np + '개</span></span><span class="p9-r">' + o.n + '회' + IC.chev + '</span></button>';
    }).join('');
    var empty = P9.rk === 'multi' ? '<p class="p9-note">이번 주에는 여러 전문가가 함께 말한 종목이 없어요.</p>' : '<p class="p9-note">최근 7일 방송 종목이 아직 없어요.</p>';
    return '<section class="p9-card" aria-labelledby="p9-rk"><div class="p9-h"><b id="p9-rk">언급순위</b><small>최근 7일</small></div><p class="p9-sub">방송에서 언급된 횟수 기준</p>' +
      '<div class="p9-chips" role="group" aria-label="언급순위 보기"><button class="p9-chip" data-a="p9" data-v="rk|all" aria-pressed="' + (P9.rk !== 'multi') + '">전체</button><button class="p9-chip" data-a="p9" data-v="rk|multi" aria-pressed="' + (P9.rk === 'multi') + '">여러 전문가가 언급</button></div>' +
      (rows ? '<div class="p9-list">' + rows + '</div>' : empty) +
      (P9.rk === 'multi' ? '<p class="p9-note">최근 7일 안에 서로 다른 프로그램의 전문가 2명 이상이 말한 종목이에요.</p>' : '') +
      '<button class="p9-link" data-a="p9" data-v="go|rank">언급순위 전체 보기' + IC.chev + '</button></section>';
  }
  function dayBtn(day) {
    var e = epOn(day), p = e ? prog(e.program_id) : null, fut = day > today() || (day === today() && e && minsK() < airMin(e) + 60);
    var sel = P9.day === day, n = e && e.published ? pickCount(e) : 0;
    var sub = md(day);   /* 프로그램 이름은 아래 줄에 전체로 나와요 (4글자로 자르면 '주식의발'처럼 어색해져서 날짜로) */
    var em = !e ? '쉬어요' : fut ? '오늘 밤' : e.published ? n + '종목' : '정리 중';
    if (day > today()) em = e ? '예정' : '쉬어요';
    return '<button class="p9-day" data-a="p9" data-v="day|' + day + '" aria-pressed="' + sel + '"' + (!e ? ' disabled' : '') + ' aria-label="' + WD[wdOf(day)] + '요일 ' + esc(p ? p.name : '방송 없음') + ' ' + em + '"><b>' + WD[wdOf(day)] + '</b><span>' + esc(sub || ' ') + '</span><em>' + em + '</em></button>';
  }
  function defaultDay() {
    var days = weekDays(), best = null;
    days.forEach(function (d) { var e = epOn(d); if (e && e.published) best = d; });
    return best || days.filter(function (d) { return epOn(d); })[0] || days[0];
  }
  function pickRow(e, k) {
    var nm = esc(k.stock_name || k.stock_code), hid = isHidden(k) ? '<span class="p9-tag p9-tag--hid">' + esc((prog(e.program_id) || {}).secret_label || '히든 종목') + '</span>' : '';
    var gs = k.guessed ? '<span class="p9-tag p9-tag--guess">방송 내용으로 추정</span>' : '';
    var op = k.kind === 'consult' ? opTag(k.opinion, true) : '';
    return '<div class="p9-row" role="group"><span class="p9-m"><b><button class="p9-nm" data-a="p9" data-v="stock|' + esc(k.stock_code) + '|' + esc(k.stock_name || '') + '">' + nm + '</button>' + hid + op + gs + '</b><span>' + esc(xName(k.expert_id, k.expert_name)) + (k.kind === 'consult' ? ' · 상담' : '') + '</span></span>' +
      '<button class="p9-link" data-a="p9" data-v="px|' + esc(k.stock_code) + '|' + esc(k.stock_name || '') + '">지금 얼마?' + IC.chev + '</button></div>';
  }
  function lockCard(e, kind) {
    var n = e ? pickCount(e) : 0, li = loggedIn();
    var t = kind === 'old' ? '지난 회차 종목 ' + n + '개' : '이 회차 종목 ' + n + '개';
    var p = kind === 'old' ? '로그인하면 지난 회차를 볼 수 있어요. 들어온 날이 많을수록 더 오래 열려요.' : '방송을 본 분께 오픈카톡방 입장권 링크로 먼저 열어 드려요. 로그인하면 지난 회차도 볼 수 있어요.';
    if (li) p = '오픈카톡방 입장권 링크로 들어오면 이 회차 종목이 열려요.';
    return '<div class="p9-lock"><div class="p9-lt">' + IC.lock + esc(t) + '</div><p>' + p + '</p><div class="p9-lb">' +
      (li ? '' : '<button class="p9-btn p9-btn--kakao" data-a="joinKakao">카카오로 로그인</button>') +
      '<button class="p9-btn p9-btn--line" data-a="p9" data-v="room">오픈카톡방 안내</button></div></div>';
  }
  function bcCard() {
    var days = weekDays(); if (!P9.day || days.indexOf(P9.day) < 0) P9.day = defaultDay();
    var e = epOn(P9.day), p = e ? prog(e.program_id) : null, body;
    if (!e) body = '<p class="p9-note">이날은 방송이 없어요.</p>';
    else if (!e.published) body = '<p class="p9-note">' + (P9.day > today() || minsK() < airMin(e) ? '오늘 밤 ' + esc(airTime(e)) + ' 방송이에요. 방송이 끝나고 1시간 안에 정리돼요.' : '방송이 끝나고 1시간 안에 정리돼요.') + '</p>';
    else if (e.locked) body = lockCard(e);
    else {
      var L = shownPicks(e).slice(0, 5), more = pickCount(e) - L.length;
      body = '<div class="p9-list">' + L.map(function (k) { return pickRow(e, k); }).join('') + '</div>' +
        (hints(e).length && !canSee('member') ? '<p class="p9-note">' + esc((p && p.secret_label) || '히든 종목') + ' ' + hints(e).length + '개는 힌트만 보여요 · 로그인하면 종목 이름이 보여요</p>' : '') +
        (more > 0 ? '<p class="p9-note">이 회차 종목 ' + more + '개 더 있어요</p>' : '');
    }
    var u = e && officialUrl(e);
    return '<section class="p9-card" aria-labelledby="p9-bc"><div class="p9-h"><b id="p9-bc">방송 종목</b><small>' + (days[4] < today() ? '지난주' : '이번 주') + ' · 밤 8:30</small></div>' +
      '<div class="p9-days" role="group" aria-label="요일 고르기">' + days.map(dayBtn).join('') + '</div>' +
      (e ? '<div class="p9-epline"><b>' + esc(p ? p.name : '방송') + ' · ' + '<span class="p9-nobr">' + WD[wdOf(e.air_date)] + ' ' + md(e.air_date) + ' ' + esc(airTime(e)) + '</span></b>' +
        (lineup(e).length ? '<span>출연 ' + esc(lineup(e).join(' · ')) + '</span>' : '') +
        (u ? '<a class="p9-link" href="' + esc(u) + '" target="_blank" rel="noopener noreferrer">' + IC.play + ' 다시 보기' + IC.out + '</a>' : '') + '</div>' : '') +
      body + '<button class="p9-link" data-bn-go="bc">방송 종목 전체 보기' + IC.chev + '</button></section>';
  }
  function agoCard() {   /* ⑧5 한 달 전 그 종목 */
    var target = addD(today(), -P9.ago), e = null;
    pubEps().forEach(function (x) { if (!e && x.air_date <= target) e = x; });
    var chips = '<div class="p9-chips" role="group" aria-label="얼마 전"><button class="p9-chip" data-a="p9" data-v="ago|14" aria-pressed="' + (P9.ago === 14) + '">2주 전</button><button class="p9-chip" data-a="p9" data-v="ago|30" aria-pressed="' + (P9.ago === 30) + '">한 달 전</button></div>';
    var head = '<div class="p9-h"><b>' + (P9.ago === 30 ? '한 달 전 오늘, 방송에서는' : '2주 전 오늘, 방송에서는') + '</b></div>';
    if (!e) return '';
    if (!canSee('member') || e.locked) {
      return '<section class="p9-card">' + head + chips + '<div class="p9-lock"><div class="p9-lt">' + IC.lock + (P9.ago === 30 ? '한 달 전' : '2주 전') + ' 오늘 방송 종목 ' + pickCount(e) + '개</div><p>로그인하면 그때 한 말을 볼 수 있어요.</p>' +
        (loggedIn() ? '' : '<div class="p9-lb"><button class="p9-btn p9-btn--kakao" data-a="joinKakao">카카오로 로그인</button></div>') + '</div></section>';
    }
    var L = shownPicks(e).filter(function (k) { return !isHidden(k) || k.revealed; }), k = L[0];
    if (!k) return '';
    var p = prog(e.program_id) || {}, op = k.opinion ? opTag(k.opinion) : k.buy ? opTag('buy') : '';
    return '<section class="p9-card">' + head + chips +
      '<p class="p9-epline"><b>' + mdw(e.air_date) + ' · ' + esc(p.name || '') + '</b></p>' +
      '<div class="p9-then"><div class="p9-epline"><b>' + esc(k.stock_name) + '</b>' + (isHidden(k) ? '<span class="p9-tag p9-tag--hid">히든 종목</span>' : '') + op + '</div>' +
      '<span class="p9-note">' + esc(xName(k.expert_id, k.expert_name)) + ' 전문가 · 그때 한 말</span>' + (k.quote ? '<q>' + (P9.termify ? P9.termify(k.quote) : esc(k.quote)) + '</q>' : '') +
      '<div class="p9-acts"><button class="p9-btn p9-btn--line" data-a="p9" data-v="px|' + esc(k.stock_code) + '|' + esc(k.stock_name) + '">지금 시세 보기 ' + IC.out + '</button><button class="p9-btn p9-btn--soft" data-a="p9" data-v="stock|' + esc(k.stock_code) + '|' + esc(k.stock_name) + '">방송 이력' + IC.chev + '</button></div></div>' +
      (L.length > 1 ? '<button class="p9-link" data-a="p9" data-v="ep|' + e.id + '">같은 날 ' + (L.length - 1) + '종목 더 보기' + IC.chev + '</button>' : '') +
      '<p class="p9-note">그때 한 말과 지금 시세를 나란히 보는 기록이에요. 누가 맞았는지 따지지 않아요.</p></section>';
  }
  function homeHTML(orig, d) {
    var keep = { news: null, band: null };
    try {
      var t = d.createElement('template'); t.innerHTML = orig; var main = t.content.querySelector('main') || t.content;
      keep.news = main.querySelector('section.mn-home'); keep.band = main.querySelector('.gx');
      if (keep.news) { var nd = keep.news.querySelector('.mn-day'); if (nd) nd.textContent = newsStamp() || nd.textContent; }
    } catch (e) { }
    var box = d.createElement('div');
    box.innerHTML = '<main class="p9 p9-home" data-p9="home">' + greet() + heroHTML() + '<div class="p9-grid2">' + bcCard() + '<div style="display:flex;flex-direction:column;gap:14px">' + rankCard() + agoCard() + '</div></div><div class="p9-slot-news"></div><div class="p9-slot-band"></div><p class="p9-disc">' + DISC + '</p></main>';
    var m = box.firstChild;
    if (keep.news) m.querySelector('.p9-slot-news').replaceWith(keep.news); else m.querySelector('.p9-slot-news').remove();
    if (keep.band) m.querySelector('.p9-slot-band').replaceWith(keep.band); else m.querySelector('.p9-slot-band').remove();
    return box.innerHTML;
  }
  function newsStamp() {   /* ⑤1b: 재료 뉴스 기준 시각 (made_at 이 있을 때) */
    var N = T.__lnNews, r = N && N.rows && N.rows[0]; if (!r) return '';
    if (r.made_at) { var t = Date.parse(r.made_at); if (!isNaN(t)) { var k = t + 9 * 3600e3; return mdK(ymd(k)) + ' ' + hmOf(k) + ' 기준'; } }
    return mdK(N.day) + (r.slot === 'am' ? ' 아침' : r.slot === 'pm' ? ' 오후' : '') + ' 기준';
  }

  /* ───────── 행동 (ln.html 의 data-a="p9") ───────── */
  function act(v, el) {
    var p = String(v || '').split('|'), w = lnWin(); if (!w) return;
    var k = p[0];
    if (k === 'rk') { P9.rk = p[1]; return w.render(); }
    if (k === 'day') { P9.day = p[1]; return w.render(); }
    if (k === 'ago') { P9.ago = +p[1] || 14; return w.render(); }
    if (k === 'stock') { try { if (p[2]) { var h0 = w.__lnHome || H(); h0.names = h0.names || {}; h0.names[p[1]] = p[2]; } } catch (e) { } return w.A.stock(p[1], el); }
    if (k === 'px') { return openPx(p[1], p[2]); }
    if (k === 'go') { return goRoute(p[1]); }
    if (k === 'ep') { return openEp(p[1]); }
    if (k === 'room') { return roomInfo(); }
    if (P9.acts[k]) return P9.acts[k](p.slice(1), el, w);
  }
  P9.acts = {};
  function goRoute(r) {
    var w = lnWin();
    if (r === 'rank') { if (!w) return; if (P9.s) { P9.s.tab = 'rank'; P9.s.rkMore = 20; } r = 'bc'; }
    try { if (T.__shell && T.__shell.show) T.__shell.show('ln', r); } catch (e) { }
    try { if (w) w.scrollTo(0, 0); } catch (e) { }
  }
  function openEp(id) { var w = lnWin(); if (!w) return; try { w.S.stack.push({ t: 'p9ep', id: String(id) }); w.render(); w.scrollTo(0, 0); } catch (e) { } }
  function roomInfo() { toast('오픈카톡방 주소는 방송 화면 하단과 SBS Biz 카톡채널에서 안내해 드려요.'); }
  function toast(msg, html) {
    var w = lnWin(), d = w && w.document; if (!d) return;
    var o = d.getElementById('p9-toast'); if (o) o.remove();
    var t = d.createElement('div'); t.id = 'p9-toast'; t.setAttribute('role', 'status');
    t.style.cssText = 'position:fixed;left:16px;right:16px;bottom:calc(var(--ln-dock,72px) + 12px);z-index:60;max-width:520px;margin:0 auto;background:var(--ln-sel);color:var(--ln-sel-ink);border-radius:18px;padding:14px 16px;font:600 15px/1.5 var(--ln-font);box-shadow:0 10px 30px rgba(0,0,0,.2);display:flex;flex-direction:column;gap:10px';
    t.innerHTML = html || esc(msg); d.body.appendChild(t);
    clearTimeout(P9.tt); P9.tt = setTimeout(function () { try { t.remove(); } catch (e) { } }, html ? 15000 : 3500);
    return t;
  }
  P9.toast = toast;

  /* ───────── ⑤2 지금 얼마? → 종목 창(뉴스·공시) → 네이버, 돌아오면 담기 안내 ───────── */
  function openPx(code, name) {
    P9.pxCode = { code: code, name: name, at: Date.now(), went: false };
    if (typeof T.openStock === 'function') return T.openStock(code, name);
    T.open('https://m.stock.naver.com/domestic/stock/' + encodeURIComponent(code), '_blank', 'noopener');
  }
  document.addEventListener('click', function (ev) {   /* 종목 창 안 네이버 링크를 실제로 눌렀을 때만 */
    var a = ev.target.closest && ev.target.closest('a[href*="stock.naver.com"]'); if (!a || !P9.pxCode) return;
    P9.pxCode.went = true; P9.pxCode.at = Date.now();
  }, true);
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState !== 'visible' || !P9.pxCode || !P9.pxCode.went) return;
    var c = P9.pxCode; P9.pxCode = null; if (Date.now() - c.at > 30 * 60e3) return;
    try { if (typeof T.closeStock === 'function') T.closeStock(); } catch (e) { }
    var w = lnWin(), on = false; try { on = !!(w && w.isWatch && w.isWatch(c.code)); } catch (e) { }
    if (on) return;
    var t = toast('', '<span>' + esc(c.name || '이 종목') + ', 관심종목에 담아 둘까요?</span><span style="display:flex;gap:8px"><button class="p9-btn p9-btn--pri" style="flex:1;min-height:44px" data-p9w="' + esc(c.code) + '">☆ 담기</button><button class="p9-btn p9-btn--soft" style="flex:1;min-height:44px" data-p9x="1">괜찮아요</button></span>');
    if (t) t.addEventListener('click', function (e2) {
      var b = e2.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-p9w')) { try { w.A.addWatch(b.getAttribute('data-p9w'), b); } catch (x) { } watchNote(); }
      t.remove();
    });
  });
  function watchNote() {   /* ④2-9 담은 뒤 안내 (처음 한 번) */
    try { if (localStorage.getItem('ln.p9.watchNote')) return; localStorage.setItem('ln.p9.watchNote', '1'); } catch (e) { return; }
    setTimeout(function () { toast('담았어요. MY › 관심종목에서 볼 수 있어요. 새 방송에 나오면 알림함으로 알려 드려요.'); }, 300);
  }
  P9.watchNote = watchNote;

  /* ───────── 리딩 모음(ln.html)에 붙이기 ───────── */
  function patchLn(w, d) {
    if (w.__p9 || !w.LN || !w.A || !w.S || !w.render || !w.screenHome) return;
    w.__p9 = true;
    var st = d.createElement('style'); st.id = 'p9-css'; st.textContent = CSS + '\n' + (P9.css || []).join('\n'); d.head.appendChild(st);
    w.A.p9 = act;
    w.LN.stage('home', function (html) { if (!feed()) return html; try { return homeHTML(html, d); } catch (e) { console.warn('[p9 home]', e); return html; } }, { id: 'p9.home', order: 300 });
    (P9.hooks || []).forEach(function (f) { try { f(w, d); } catch (e) { console.warn('[p9 hook]', e); } });
    /* ④2-9: 담기 뒤 안내 */
    if (w.A.addWatch) { var oW = w.A.addWatch; w.A.addWatch = function () { var r = oW.apply(this, arguments); watchNote(); return r; }; }
    try { w.render(); } catch (e) { }
  }
  P9.hooks = []; P9.css = [];
  P9.cssText = function () { return CSS + '\n' + P9.css.join('\n'); };
  /* 다른 p9 파일이 나중에 붙어도 이미 다듬은 화면에 바로 들어가게 */
  P9.addHook = function (f) { P9.hooks.push(f); var w = lnWin(); if (w && w.__p9) { try { f(w, w.document); w.render(); } catch (e) { console.warn('[p9 hook]', e); } } };
  P9.addCss = function (list) { P9.css = P9.css.concat(list); var w = lnWin(), st = w && w.document.getElementById('p9-css'); if (st) st.textContent += '\n' + list.join('\n'); };
  P9.lib = { esc: esc, md: md, mdw: mdw, mdK: mdK, today: today, addD: addD, wdOf: wdOf, WD: WD, IC: IC, DISC: DISC, OP: OP, opTag: opTag, avatar: avatar, feed: feed, tier: tier, canSee: canSee, loggedIn: loggedIn, priceOn: priceOn, progs: progs, prog: prog, eps: eps, pubEps: pubEps, epById: epById, shownPicks: shownPicks, hints: hints, pickCount: pickCount, isHidden: isHidden, isPrivate: isPrivate, lineup: lineup, xName: xName, officialUrl: officialUrl, mentions: mentions, rankList: rankList, lockCard: lockCard, pickRow: pickRow, lnWin: lnWin, frameOf: frameOf, client: client, q: q, toast: toast, openPx: openPx, nowK: nowK, minsK: minsK, airTime: airTime, ymd: ymd, dms: dms };

  /* ───────── 방송 피드 2 (서버가 노출 단계를 판단) ───────── */
  function ticket() {   /* ⑦1: 주소의 ?t= 는 셸이 쿠키로 옮기고 주소창에서 지워요 */
    var t = null;
    try { var u = new URL(T.location.href); t = u.searchParams.get('t'); if (t) { document.cookie = 'ln_t=' + encodeURIComponent(t) + ';path=/;max-age=43200;samesite=lax;secure'; u.searchParams.delete('t'); T.history.replaceState(T.history.state, '', u.pathname + (u.search || '') + u.hash); } } catch (e) { }
    if (!t) { var m = document.cookie.match(/(?:^|;\s*)ln_t=([^;]+)/); t = m ? decodeURIComponent(m[1]) : null; }
    return t;
  }
  var TK = ticket();
  function load2() {
    var c = client(); if (!c) return setTimeout(load2, 500);
    /* 서버에 새 함수가 없다고 확인되면(404) 6시간 동안은 부르지 않아요 — 실패 왕복을 아껴요 */
    var v2no = false; try { v2no = !TK && Date.now() - (+localStorage.getItem('ln.v2no') || 0) < 216e5; } catch (e) { }
    if (v2no) { P9.feed2 = null; P9.at = Date.now(); return redraw(); }
    q(c.rpc('bc_feed2', { p_t: TK || null })).then(function (r) {
      if (r && !r.error && r.data) { P9.feed2 = r.data; try { localStorage.removeItem('ln.v2no'); } catch (e) { } if (r.data.ticket_bad) { TK = null; document.cookie = 'ln_t=;path=/;max-age=0'; } tkCheck(c, r.data); }
      else { P9.feed2 = null;   /* 옛 서버: bc_feed 그대로 (legacy) */
        if (r && r.error && (r.error.code === 'PGRST202' || /404|not find the function/i.test(String(r.error.message || '')))) { try { localStorage.setItem('ln.v2no', String(Date.now())); } catch (e) { } } }
      P9.at = Date.now(); redraw();
    });
  }
  /* (패치 18) 미리 받은 입장권: 아직 안 열렸으면 「아직 열리지 않았어요」를 보여 주고, 열리는 시각에 다시 불러요 */
  var tkTimer = null;
  function tkCheck(c, f) {
    if (!TK || !f || f.tier !== 'public' || f.ticket_bad) { if (P9.tkst) { P9.tkst = null; } return; }
    q(c.rpc('ln_ticket_status', { p_t: TK })).then(function (r) {
      var s = r && !r.error ? r.data : null;
      P9.tkst = s && s.state === 'wait' ? s : null;
      if (tkTimer) { clearTimeout(tkTimer); tkTimer = null; }
      var at = P9.tkst && P9.tkst.opens_at ? Date.parse(P9.tkst.opens_at) - Date.now() : NaN;
      if (at > 0 && at < 12 * 3600e3) tkTimer = setTimeout(load2, at + 3000);
      redraw();
    });
  }
  function redraw() { var w = lnWin(); try { if (w && w.__p9) w.render(); } catch (e) { } }
  P9.redraw = redraw;
  P9.lib.tkst = function () { return P9.tkst || null; };
  /* ⑤0 시세 스위치: 코드 스위치(LN_PX) + 운영실 스위치(서버 price_on) 둘 다 켜졌을 때만. 서버 응답 전에는 끔으로 봐요 */
  T.__lnPxOn = function () { try { if (T.LN_PX !== true) return false; var f = feed(); return !!(f && f.price_on === true); } catch (e) { return false; } };
  load2(); setInterval(load2, 10 * 60e3);

  var t0 = Date.now();
  function scan() {
    Array.prototype.forEach.call(document.querySelectorAll('iframe'), function (f) {
      var w, d; try { w = f.contentWindow; d = f.contentDocument; } catch (e) { return; }
      if (!w || !d || !d.head) return;
      if (/(^|\/)ln(\.html)?([?#]|$)/.test(d.URL || '')) patchLn(w, d);
      (P9.frameHooks || []).forEach(function (h) { try { if (h.re.test(d.URL || '') && !w['__p9' + h.id]) { w['__p9' + h.id] = true; h.fn(w, d); } } catch (e) { console.warn('[p9 frame]', e); } });
    });
  }
  P9.frameHooks = [];
  /* (12/10) 칸 수는 화면 전체 폭이 아니라 실제 본문 기둥 폭으로 정해요.
     리딩노트 본문은 태블릿에서 480px, PC에서 840px 기둥이라 화면 폭(@media)으로 칸을 나누면 태블릿에서 글자가 부서져요.
     기둥 폭에 따라 문서에 cw-560 · cw-680 · cw-900 · cw-1080 표시를 달아요 */
  P9.frameHooks.push({ id: 'cw', re: /\.html([?#]|$)/, fn: function (w, d) {
    var BP = [[560, 'cw-560'], [680, 'cw-680'], [900, 'cw-900'], [1080, 'cw-1080']], el = null;
    function apply() {
      el = el || d.querySelector('.app') || d.body; if (!el) return setTimeout(apply, 120);
      var x = el.getBoundingClientRect().width, c = d.documentElement.classList;
      BP.forEach(function (b) { c.toggle(b[1], x >= b[0]); });
    }
    apply();
    try { if (w.ResizeObserver) new w.ResizeObserver(apply).observe(d.querySelector('.app') || d.documentElement); } catch (e) { }
    w.addEventListener('resize', apply);
  } });
  P9.scan = scan;
  var tick = setInterval(function () { scan(); if (Date.now() - t0 > 60000) clearInterval(tick); }, 250);
  new MutationObserver(function () { scan(); }).observe(document.documentElement, { childList: true, subtree: true });
  /* 홈 데이터가 들어오면 다시 그려요 (ln-home.js 가 H.bc 를 채운 뒤) */
  var lastAt = 0; setInterval(function () { var h = H(); if (h.at && h.at !== lastAt) { lastAt = h.at; redraw(); } }, 700);
})();
