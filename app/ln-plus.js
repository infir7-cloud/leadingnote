/* 리딩노트 · 더하기 (ln-theme.js가 불러와요. index.html은 고칠 필요 없어요)
   ① 성적표 카드 공유 + 링크로 바로 열기 + 가입 없이 둘러보기
   ② 오늘 전문가들이 많이 말한 종목 (장 마감 뒤 15:40 공개)
   ③ 전체 방송 기록 표로 보기 (휴대폰 표 · PC 스프레드시트)
   ④ AI 요약: 종목 의견 흐름 · 전문가 한눈 요약 · 이야기방 놓친 대화 요약
   ⑤ 한 줄 요약: 홈 · 전문가 목록/상세 · 종목 · 기록 하나하나 · 이야기방 (긴 글 대신 한 줄로 먼저)
   ⑥ 방송 속 고수 종목: 오늘 방송 예고 → 지금 방송 중 → 가장 최근 방송 순 (편성·출연자·종목은 운영실 '방송'에서 고쳐요)
   ⑦ 오늘의 5줄: 평일 아침 7:30, AI가 지난 24시간 경제 뉴스로 장 시작 전 핵심 이슈를 한 문장씩 정리 (서버 morning-brief · site_config 'daily_brief')
   ⑧ 데이터로 본 종목: 거래대금·상승률·거래량 급증·전문가 언급·관심 많은 종목 순위 (숫자 정렬만, AI가 고르지 않아요 · rank_feed)
   ⑨ ? 설명: 숫자·용어 옆 ? 를 누르거나 마우스를 올리면 짧은 설명 (문구는 운영실 '설명 문구'에서 고쳐요 · site_config 'help')
   요약은 모두 '기록 기준'이고, 사라·팔라는 말이나 전망은 쓰지 않아요. */
(function(){
  if (window.__lnPlusOn) return; window.__lnPlusOn = true;
  var X = window.__lnPlus = { mention: null, notes: { stock: {}, expert: {} }, talk: {}, loaded: false, bc: null, bcOff: 0 };
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function sb(){ return window.__lnAuth && window.__lnAuth.sb; }
  function q(p){ return Promise.resolve(p).then(function(r){ return r || {}; }, function(e){ return { error: { message: String(e && e.message || e) } }; }); }
  // 시세 계약 스위치(config.js LN_PX): 꺼져 있으면 종가·순위 시세를 쓰지 않아요
  function pxOK(){ var on; try { on = window.LN_PX === true || (window.top !== window && window.top.LN_PX === true); } catch (e) { on = window.LN_PX === true; } if (!on) return false; try { var t = window.top; if (typeof t.__lnPxOn === 'function') return t.__lnPxOn(); } catch (e) {} return on; }   // (12/9 ⑤0) 운영실 스위치도 같이 봐요
  function md(iso){ var d = new Date(new Date(iso).getTime() + 9 * 3600e3); return (d.getUTCMonth() + 1) + '.' + d.getUTCDate(); }
  function hm(iso){ var d = new Date(new Date(iso).getTime() + 9 * 3600e3); return ('0' + d.getUTCHours()).slice(-2) + ':' + ('0' + d.getUTCMinutes()).slice(-2); }
  function dayLbl(day){ var p = String(day || '').split('-'); return p.length === 3 ? (+p[1]) + '.' + (+p[2]) : ''; }
  function wonS(n){ return n == null || n === '' || isNaN(n) ? '-' : Number(n).toLocaleString('ko-KR'); }
  function pctS(x){ if (x == null || isNaN(x)) return '-'; var r = Math.round(x * 10) / 10; return (r > 0 ? '+' : '') + r.toFixed(1) + '%'; }
  function tone(x){ var r = Math.round((x || 0) * 10) / 10; return r > 0 ? 'up' : r < 0 ? 'down' : 'flat'; }
  // 공유 링크는 바깥 사이트 주소로 (예: https://…figma.site/#ln/x-전문가). 셸이 시작할 때 이 주소를 넘겨받아 바로 열어요
  function link(tok){ var t = location; try { if (window.top.location.origin === location.origin) t = window.top.location; } catch (e) {} return t.origin + t.pathname + '#ln/' + tok; }
  var TL = { buy: '구매', sell: '판매', watch: '지켜보기', revise: '가격 변경', strategy: '조언', news: '소식' };
  var SV = function(p){ return '<svg viewBox="0 0 24 24" aria-hidden="true">' + p + '</svg>'; };
  var IC = {
    share: SV('<path d="M12 4v11M7 9l5-5 5 5M5 14v5h14v-5"/>'),
    spark: SV('<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/>'),
    lock: SV('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
    chev: '<svg class="t2-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',
    grid: SV('<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 10h16M4 15h16M10 4v16"/>'),
    down: SV('<path d="M12 4v11M7 10l5 5 5-5M5 19h14"/>'),
    link: SV('<path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1"/>'),
    x: SV('<path d="M6 6l12 12M18 6L6 18"/>')
  };

  var CSS = [
    '.p-ic svg,.p-btn svg,.p-b2 svg{width:1.15rem;height:1.15rem;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;flex:none}',
    // AI 요약 블록
    '.p-ai{background:var(--raise);border-radius:1.125rem;padding:.875rem 1rem;margin:0 0 .875rem}',
    '.p-ai-h{display:flex;align-items:center;gap:.4rem;font-size:.9375rem;font-weight:800;margin-bottom:.35rem}',
    '.p-badge{display:inline-flex;align-items:center;gap:.2rem;font-size:.6875rem;font-weight:800;color:var(--on-accent);background:var(--accent);border-radius:.4rem;padding:.1rem .4rem}',
    '.p-badge svg{width:.75rem;height:.75rem;fill:currentColor;stroke:none}',
    '.p-badge.auto{background:var(--sunk);color:var(--ink2)}',
    '.p-ai p{font-size:.9375rem;line-height:1.6;margin:0;white-space:pre-line}',
    '.p-ai .p-foot{font-size:.75rem;color:var(--sn);margin-top:.45rem}',
    '.p-chips{display:flex;flex-wrap:wrap;gap:.35rem;margin-top:.55rem}',
    '.p-chips span{font-size:.8125rem;background:var(--surface);border-radius:.6rem;padding:.25rem .55rem;color:var(--ink2)}.p-chips b{color:var(--ink)}',
    '.p-chips .p-split{background:var(--warn-soft,#fff4e0);color:var(--warn,#b26a00);font-weight:700}',
    // 한 줄 요약
    '.p-one{display:block!important;width:auto;background:var(--raise);border-radius:1.125rem;padding:.8rem 1rem;margin:0 0 .875rem;text-align:left}',
    '.p-one-h{display:flex;flex-wrap:wrap;align-items:center;gap:.25rem .4rem;margin-bottom:.3rem}.p-one-h small{font-size:.75rem;color:var(--sn)}.p-one .p-badge{white-space:nowrap;flex:none}',
    '.p-one>b{display:block;font-size:1.0625rem;line-height:1.45;font-weight:800;letter-spacing:-.01em;word-break:keep-all}',
    '.p-one details{margin-top:.4rem}.p-one summary{font-size:.8125rem;font-weight:700;color:var(--t2-acc-ink);cursor:pointer;list-style:none}.p-one summary::-webkit-details-marker{display:none}',
    '.p-one summary:after{content:"자세히 보기"}.p-one details[open] summary:after{content:"접기"}',
    '.p-one details p{font-size:.9375rem;line-height:1.6;margin:.35rem 0 0;color:var(--ink2);white-space:pre-line}',
    '.p-one.hm{margin:.25rem 1.25rem 1rem;background:var(--accent-soft)}',
    '.p-lline{font-size:.9375rem;font-weight:700;line-height:1.5;margin:0 0 .6rem;padding:.55rem .75rem;border-radius:.75rem;background:var(--raise);word-break:keep-all}',
    '.p-lline:before{content:"한 줄 · ";color:var(--t2-acc-ink)}',
    '.xr-s.p-xl{white-space:normal;overflow:visible;text-overflow:clip;display:block;line-height:1.4}',
    '.p-sumbox b.p-sl{display:block;font-size:1rem;margin-bottom:.3rem}',
    // 방송 속 고수 종목
    '.p-bc-top{border-radius:1.125rem;padding:.9rem 1rem;margin:.25rem 0 .5rem;background:var(--accent-soft)}',
    '.p-bc-main{display:block;width:100%;text-align:left;border:0;background:none;color:var(--ink);font:inherit;padding:0;cursor:pointer}',
    '.p-bcbs{display:flex;gap:.4rem;margin-top:.6rem}',
    // 방송 시간 칩: 평소엔 다음 방송 시각만, 방송 중일 때만 누르는 단추
    '.p-airs{display:flex;flex-wrap:wrap;gap:.35rem;margin-top:.55rem}',
    '.p-air{display:inline-flex;align-items:center;gap:.25rem;min-height:2rem;padding:.2rem .7rem;border-radius:999px;background:var(--sunk);color:var(--ink2);font-size:.875rem;font-weight:700;white-space:nowrap;text-decoration:none}',
    '.p-bc-top .p-air{background:var(--surface)}',
    '.p-air svg{width:.75rem;height:.75rem;fill:currentColor}',
    'a.p-air.live,span.p-air.live{background:var(--live,#F04452);color:#fff;min-height:2.5rem;padding:.3rem .95rem;font-weight:800}',
    // 종목 한 줄 (홈 어제 방송 · 이번 주 방송): 줄 전체를 누르면 종목 미리보기
    '.p-prh{display:flex;align-items:baseline;justify-content:space-between;gap:.5rem;margin:.9rem 0 .25rem;font-size:.9375rem;font-weight:800}.p-prh small{font-size:.8125rem;color:var(--sn);font-weight:600}',
    '.p-prs{display:flex;flex-direction:column;border-radius:1rem;background:var(--raise);overflow:hidden}',
    '.p-pr{display:flex;align-items:center;gap:.6rem;width:100%;min-height:3.5rem;padding:.6rem .9rem;border:0;border-top:1px solid var(--line);background:none;color:var(--ink);font:inherit;text-align:left;cursor:pointer}',
    '.p-prs>.p-pr:first-child,.p-prs>details:first-child>.p-pr:first-child{border-top:0}',
    '.p-pr:active{background:var(--sunk)}',
    '.p-pr .nm{flex:1;min-width:0;display:flex;flex-direction:column;gap:.1rem}.p-pr .nm b{font-size:1rem;font-weight:800;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.p-pr .nm small{font-size:.8125rem;color:var(--ink2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.p-pr .nm b .hd{display:inline-flex;align-items:center;vertical-align:.08em;margin-right:.3rem;font-size:.75rem;font-weight:800;color:var(--on-accent);background:var(--accent);border-radius:.35rem;padding:.05rem .4rem}',
    '.p-pr.lk .nm b{color:var(--t2-acc-ink)}',
    '.p-pr .pr{flex:none;display:flex;flex-direction:column;align-items:flex-end;gap:.1rem;font-variant-numeric:tabular-nums}.p-pr .pr b{font-size:.9375rem;font-weight:700;white-space:nowrap}.p-pr .pr em{font-style:normal;font-size:.875rem;font-weight:800}.p-pr .pr em.up{color:var(--up)}.p-pr .pr em.down{color:var(--down)}.p-pr .pr small{font-size:.75rem;color:var(--sn);white-space:nowrap}',
    '.p-pr .ch{flex:none;width:1rem;height:1rem;fill:none;stroke:var(--sn);stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}',
    '.p-prs details>summary{list-style:none;display:flex;align-items:center;justify-content:center;min-height:3rem;border-top:1px solid var(--line);font-size:.9375rem;font-weight:700;color:var(--t2-acc-ink);cursor:pointer}.p-prs details>summary::-webkit-details-marker{display:none}.p-prs details[open]>summary{display:none}',
    '.p-yt2{display:inline-flex;align-items:center;gap:.3rem;margin-top:.55rem;font-size:.9375rem;font-weight:700;color:var(--t2-acc-ink);text-decoration:none}.p-yt2 svg{width:.8rem;height:.8rem;fill:currentColor}',
    '.p-bcb{display:inline-flex;align-items:center;justify-content:center;gap:.25rem;height:2.25rem;padding:0 .8rem;border-radius:.65rem;border:0;background:var(--raise);color:var(--ink);font:inherit;font-size:.875rem;font-weight:800;text-decoration:none;cursor:pointer}',
    '.p-bcb svg{width:.8rem;height:.8rem;fill:currentColor}.p-bcb.on{background:var(--live,#F04452);color:#fff}.p-bcb:disabled{opacity:.45;cursor:default}',
    '.p-bc-top .p-bcb{background:var(--surface)}.p-bc-top .p-bcb.on{background:var(--live,#F04452)}',
    '.p-bc-top.live{background:var(--sa-soft,#FFEEF0)}',
    '.p-bc-st{display:inline-flex;align-items:center;gap:.3rem;font-size:.75rem;font-weight:800;border-radius:.4rem;padding:.12rem .45rem;background:var(--accent);color:var(--on-accent)}',
    '.p-bc-top.live .p-bc-st{background:var(--live,#F04452);color:#fff}',
    '.p-bc-top b{display:block;font-size:1.125rem;margin-top:.4rem}.p-bc-top span.s{display:block;font-size:.875rem;color:var(--ink2);margin-top:.15rem}',
    '.p-bc{padding:.8rem 0;border-bottom:1px solid var(--line)}',
    '.p-rp{border-radius:1.125rem;padding:1rem;margin:.25rem 0 .5rem;background:var(--accent-soft);box-shadow:inset 0 0 0 1.5px var(--accent)}',
    '.p-rp-st{display:inline-flex;align-items:center;gap:.3rem;font-size:.75rem;font-weight:800;border-radius:.4rem;padding:.15rem .5rem;background:var(--accent);color:var(--on-accent)}.p-rp-st svg{width:.7rem;height:.7rem;fill:currentColor}',
    '.p-rp b.t{display:block;font-size:1.1875rem;margin-top:.45rem}.p-rp span.s{display:block;font-size:.875rem;color:var(--ink2);margin-top:.15rem}',
    '.p-rp .pk{display:flex;flex-wrap:wrap;gap:.3rem;margin-top:.55rem}.p-rp .pk span{font-size:.8125rem;font-weight:700;background:var(--surface);border-radius:.5rem;padding:.2rem .5rem}.p-rp .pk span.lk{color:var(--sn)}',
    '.p-rp .sum{display:block;font-size:.8125rem;color:var(--ink2);margin-top:.4rem}.p-rp .sum b.up{color:var(--up)}.p-rp .sum b.down{color:var(--down)}',
    '.p-rp-act{display:flex;gap:.4rem;margin-top:.75rem}',
    '.p-rp-play{flex:1;display:inline-flex;align-items:center;justify-content:center;gap:.35rem;height:2.75rem;border-radius:.75rem;border:0;background:var(--accent);color:var(--on-accent);font:inherit;font-size:1rem;font-weight:800;text-decoration:none;cursor:pointer}.p-rp-play svg{width:.95rem;height:.95rem;fill:currentColor}.p-rp-play:disabled{opacity:.5;cursor:default}',
    '.p-rp-sub{flex:none;height:2.75rem;padding:0 .9rem;border-radius:.75rem;border:0;background:var(--surface);color:var(--ink);font:inherit;font-size:.9375rem;font-weight:800;cursor:pointer}',
    '.p-bc .sum{display:block;font-size:.8125rem;color:var(--ink2);margin-top:.4rem}.p-bc .sum b.up{color:var(--up)}.p-bc .sum b.down{color:var(--down)}',
    '.p-bc .pk span.lk{background:var(--sunk);color:var(--sn)}',
    /* 비공개 종목(히든관심주·시선고정주 등) 강조: 보라 테두리 · 연보라 바탕 · 자물쇠 */
    '.p-pick.hid{background:var(--accent-soft);box-shadow:inset 0 0 0 2px var(--accent)}',
    '.p-pick.hid .kd.hd,.p-pick .kd.hd{display:inline-flex;align-items:center;gap:.25rem;background:var(--accent);color:var(--on-accent);font-size:.8125rem;padding:.15rem .55rem}',
    '.p-pick .kd.hd svg,.pk span.hd svg{width:.8rem;height:.8rem;fill:none;stroke:currentColor;stroke-width:2.4;flex:none}',
    '.p-pick.lock.hid{background:var(--accent-soft);box-shadow:inset 0 0 0 2px var(--accent)}.p-pick.lock.hid .stk{color:var(--t2-acc-ink)}',
    '.pk span.hd{display:inline-flex;align-items:center;gap:.2rem;background:var(--accent)!important;color:var(--on-accent)!important}',
    '.p-pre{margin:0 0 .5rem;padding:.6rem .9rem;border-radius:.875rem;background:var(--accent-soft);color:var(--t2-acc-ink);font-size:.9375rem;font-weight:800}',
    '.p-lu{display:flex;flex-wrap:wrap;gap:.35rem;margin-top:.5rem}.p-lu button,.p-lu>span{display:inline-flex;align-items:center;gap:.3rem;height:2.25rem;padding:0 .7rem;border-radius:999px;border:0;background:var(--raise);color:var(--ink);font:inherit;font-size:.875rem;font-weight:700}',
    '.p-lu button{cursor:pointer}.p-lu button span{font-size:.75rem;color:var(--t2-acc-ink);font-weight:800}',
    '.p-xh{display:flex;align-items:center;gap:.6rem;margin:.25rem 0 .5rem}.p-xh .av{flex:none;width:2.5rem;height:2.5rem;border-radius:50%;background:var(--accent-soft);color:var(--t2-acc-ink);font-weight:800;display:flex;align-items:center;justify-content:center}.p-xh b{font-size:1.125rem;flex:1}',
    '.p-xgo{border:0;border-radius:999px;background:var(--accent-soft);color:var(--t2-acc-ink);font:inherit;font-size:.8125rem;font-weight:800;height:2.25rem;padding:0 .8rem;cursor:pointer}',
    '.p-pick{background:var(--raise);border-radius:1rem;padding:.8rem .9rem;margin:0 0 .5rem}.p-pick .top{display:flex;align-items:center;justify-content:space-between;gap:.5rem}',
    '.p-pick .kd{font-size:.75rem;font-weight:800;color:var(--t2-acc-ink);background:var(--accent-soft);border-radius:.4rem;padding:.1rem .45rem}.p-pick .kd.s{color:var(--ink2);background:var(--sunk)}',
    '.p-pick .rt{font-size:1.125rem;font-weight:800;text-align:right}.p-pick .rt small{display:block;font-size:.6875rem;color:var(--sn);font-weight:700}.p-pick .rt.up{color:var(--up)}.p-pick .rt.down{color:var(--down)}',
    '.p-pick .stk{display:block;font-size:1.125rem;margin-top:.35rem}.p-pick .stk button{border:0;background:none;padding:0;font:inherit;color:inherit;cursor:pointer;text-decoration:underline;text-underline-offset:2px}.p-pick .stk a{color:inherit}',
    '.p-pick .px{display:flex;flex-wrap:wrap;gap:.25rem .75rem;margin-top:.35rem;font-size:.875rem;color:var(--ink2)}.p-pick .px b{color:var(--ink)}.p-pick .px em{font-style:normal;font-weight:700}.p-pick .px em.up{color:var(--up)}.p-pick .px em.down{color:var(--down)}',
    '.p-pick .dt{display:block;font-size:.75rem;color:var(--sn);margin-top:.3rem}.p-pick q{display:block;quotes:none;font-size:.9375rem;line-height:1.55;margin-top:.45rem;color:var(--ink)}',
    '.p-pick .by{font-size:.8125rem;font-weight:800;color:var(--ink2);margin-bottom:.2rem}',
    '.p-pick.lock{background:var(--surface);box-shadow:inset 0 0 0 1.5px var(--line)}.p-pick.lock .stk{display:flex;align-items:center;gap:.35rem;font-size:1rem}.p-pick.lock svg{width:1.1rem;height:1.1rem;fill:none;stroke:currentColor;stroke-width:2}.p-pick.lock p{font-size:.875rem;color:var(--ink2);margin:.25rem 0 0}',
    '.p-lead{background:var(--accent-soft);border-radius:1rem;padding:.9rem 1rem;margin:.5rem 0 .25rem}.p-lead b{display:block;font-size:1rem;line-height:1.45}.p-lead span{display:block;font-size:.8125rem;color:var(--ink2);margin-top:.2rem}',
    '.p-fol{font-size:.875rem;color:var(--ink2);margin:.5rem 0 .25rem}',
    '.p-bcx{margin:0 0 .25rem}.p-bcx-h{display:flex;align-items:center;gap:.2rem;border:0;background:none;padding:.5rem 0 .3rem;font:inherit;font-size:.8125rem;font-weight:800;color:var(--ink2);cursor:pointer}.p-bcx-h svg{width:.9rem;height:.9rem}',
    '.p-bc:last-of-type{border-bottom:0}.p-bc .h{display:flex;align-items:center;justify-content:space-between;gap:.5rem}',
    '.p-bc .h b{font-size:1.0625rem}.p-bc .h small{font-size:.8125rem;color:var(--sn);white-space:nowrap}',
    '.p-bc .who{display:block;font-size:.875rem;color:var(--ink);font-weight:700;margin-top:.15rem}',
    '.p-bc .pk{display:flex;flex-wrap:wrap;gap:.3rem;margin-top:.45rem}.p-bc .pk span{font-size:.8125rem;font-weight:700;background:var(--raise);border-radius:.5rem;padding:.2rem .5rem}',
    '.p-bc .wait{display:block;font-size:.8125rem;color:var(--sn);margin-top:.35rem}',
    '.p-bq{display:flex;gap:.75rem;padding:.9rem 0;border-bottom:1px solid var(--line)}.p-bq:last-child{border-bottom:0}',
    '.p-bq .av{flex:none;width:2.5rem;height:2.5rem;border-radius:50%;background:var(--accent-soft);color:var(--t2-acc-ink);font-weight:800;display:flex;align-items:center;justify-content:center}',
    '.p-bq .bd{flex:1;min-width:0}.p-bq .nm{font-size:.9375rem;font-weight:800}.p-bq .nm button,.p-bq .stk button{border:0;background:none;padding:0;font:inherit;color:inherit;cursor:pointer;text-decoration:underline;text-underline-offset:2px}',
    '.p-bq .stk{font-size:1.0625rem;font-weight:800;margin-top:.25rem}.p-bq .stk a{color:inherit}',
    '.p-bq q{display:block;quotes:none;font-size:.9375rem;line-height:1.55;background:var(--raise);border-radius:.75rem;padding:.55rem .7rem;margin-top:.35rem}',
    '.p-yt{display:inline-flex;align-items:center;gap:.3rem;margin-top:.45rem;height:2.25rem;padding:0 .75rem;border-radius:.65rem;background:var(--sa-soft,#FFEEF0);color:var(--sa,#D22030);font-size:.875rem;font-weight:800;text-decoration:none}',
    '.p-yt svg{width:.9rem;height:.9rem;fill:currentColor;stroke:none}',
    // 오늘의 언급
    '.p-mix{width:5.25rem;height:.625rem;border-radius:.35rem;overflow:hidden;display:flex;background:var(--sunk);flex:none}',
    '.p-mix i{display:block;height:100%}.p-mix .b,.p-lg .b{background:var(--up)}.p-mix .w,.p-lg .w{background:#B9B3F7}.p-mix .s,.p-lg .s{background:var(--down)}.p-mix .e,.p-lg .e{background:var(--sn);opacity:.45}',
    '.p-lg{display:flex;gap:.75rem;justify-content:flex-end;font-size:.75rem;color:var(--ink2);margin:.25rem 0 .375rem}.p-lg i{display:inline-block;width:.5rem;height:.5rem;border-radius:2px;margin-right:.25rem}',
    '.p-disc{font-size:.75rem;color:var(--sn);padding:.5rem 0 .875rem;border-top:1px solid var(--line);margin-top:.375rem;line-height:1.5}',
    '.p-lock{display:flex;flex-direction:column;align-items:center;text-align:center;gap:.35rem;padding:.75rem .5rem 1.125rem}',
    '.p-lock svg{width:2rem;height:2rem;fill:none;stroke:var(--t2-acc-ink);stroke-width:1.9;stroke-linecap:round}',
    '.p-lock b{font-size:1.0625rem}.p-lock span{font-size:.875rem;color:var(--ink2);line-height:1.5}',
    // 카카오 가입·알림 버튼은 카카오 노란색 (#FEE500 · 글자 #191600)
    '.t2-cta[data-a="join"]{background:#FEE500;color:#191600}.t2-cta[data-a="join"] small{color:#4a4520}.t2-cta[data-a="join"] .bell{background:rgba(255,255,255,.6)}.t2-cta[data-a="join"] svg{stroke:#191600}',
    '.p-btn[data-a="join"],.p-btn.p-kk{background:#FEE500;color:#191600}',
    '.p-guest button[data-a="join"]{background:#FEE500;color:#191600;border-radius:.6rem;padding:.35rem .75rem}',
    // 오늘의 5줄 (홈 맨 위) · 히어로가 중간으로 내려가면 위 간격
    '.t2-sec+.t2-hello,.t2-sc4+.t2-hello{padding-top:1.25rem}',
    '.p-5l{list-style:none;margin:.5rem 0 .25rem;padding:0}',
    '.p-5l li{display:flex;gap:.6rem;padding:.6rem 0;border-bottom:1px solid var(--line);font-size:1.0625rem;line-height:1.55;word-break:keep-all}',
    '.p-5l li:last-child{border-bottom:0}',
    '.p-5l li i{flex:none;width:1.5rem;height:1.5rem;border-radius:50%;background:var(--accent-soft);color:var(--t2-acc-ink);font-style:normal;font-size:.8125rem;font-weight:800;display:flex;align-items:center;justify-content:center;margin-top:.15rem}',
    '.p-term{background:var(--raise);border-radius:1rem;padding:.8rem .95rem;margin:.5rem 0 .25rem}',
    '.p-term>b{display:block;font-size:.875rem;font-weight:800;color:var(--t2-acc-ink);margin-bottom:.15rem}',
    '.p-term p{margin:.35rem 0 0;font-size:.9375rem;line-height:1.6;word-break:keep-all}.p-term p b{font-weight:800}',
    '.p-5l li .p-src{display:inline-block;margin-left:.35rem;font-size:.75rem;font-weight:700;color:var(--sn);text-decoration:underline;text-underline-offset:2px;white-space:nowrap}',
    '.p-5sub{font-size:.8125rem;color:var(--ink2);margin:.1rem 0 0}',
    '.p-5wait{font-size:.875rem;color:var(--ink2);background:var(--raise);border-radius:.75rem;padding:.55rem .75rem;margin:.5rem 0 .25rem}',
    '.p-day{font-size:.75rem;font-weight:700;color:var(--ink2);background:var(--sunk);border-radius:.4rem;padding:.1rem .45rem;margin-left:.4rem}',
    '.p-kv{display:flex;gap:.5rem;margin:.75rem 0 .25rem}.p-kv div{flex:1;background:var(--raise);border-radius:1rem;padding:.75rem}',
    '.p-kv span{display:inline;font-size:.8125rem;color:var(--ink2)}.p-kv b{display:block;font-size:1.125rem;margin-top:.1rem}',
    '.p-tl{position:relative;padding:.75rem 0 .75rem 1.4rem}',
    '.p-tl:before{content:"";position:absolute;left:.3rem;top:1.4rem;bottom:-.75rem;width:2px;background:var(--line)}.p-tl:last-child:before{display:none}',
    '.p-tl i{position:absolute;left:0;top:1.1rem;width:.75rem;height:.75rem;border-radius:50%;background:var(--surface);border:3px solid var(--sn)}',
    '.p-tl.buy i{border-color:var(--up)}.p-tl.sell i{border-color:var(--down)}.p-tl.watch i{border-color:#9D93FF}',
    '.p-tl small{font-size:.8125rem;color:var(--sn)}.p-tl b{display:block;font-size:1.0625rem;margin-top:.1rem}',
    '.p-tl p{font-size:.9375rem;color:var(--ink2);margin:.2rem 0 0;line-height:1.5}.p-tl a{color:var(--t2-acc-ink);font-weight:700;text-decoration:none}',
    '.p-aitag{font-size:.6875rem;font-weight:700;color:var(--ink2);background:var(--sunk);border-radius:.35rem;padding:.05rem .35rem;margin-left:.35rem;vertical-align:.1rem}',
    '.p-go{display:flex;align-items:center;justify-content:space-between;width:100%;padding:.875rem 1.25rem;margin:0 0 .75rem;border:0;border-radius:1.25rem;background:var(--surface);color:var(--ink);font:inherit;font-weight:700;font-size:.9375rem;cursor:pointer}',
    '.p-go span{display:flex;align-items:center;gap:.5rem}.p-go svg{width:1.15rem;height:1.15rem;fill:none;stroke:var(--t2-acc-ink);stroke-width:2;stroke-linecap:round;stroke-linejoin:round}',
    // 둘러보기 · 가입
    '.p-guest{display:flex;align-items:center;justify-content:space-between;gap:.5rem;margin:.25rem 0 .75rem;padding:.65rem .9rem;border-radius:1rem;background:var(--accent-soft);font-size:.875rem;color:var(--ink)}',
    '.p-guest button{border:0;background:none;color:var(--t2-acc-ink);font:inherit;font-weight:800;cursor:pointer;white-space:nowrap}',
    '.p-join{background:var(--surface);border-radius:1.5rem;padding:1.125rem 1.25rem;margin:0 0 .75rem;box-shadow:inset 0 0 0 2px var(--accent)}',
    '.p-join b{display:block;font-size:1.0625rem}.p-join span{display:block;font-size:.875rem;color:var(--ink2);margin-top:.2rem}',
    '.p-btn{display:flex;align-items:center;justify-content:center;gap:.4rem;width:100%;height:3rem;border-radius:.95rem;border:0;background:var(--accent);color:var(--on-accent);font:inherit;font-weight:700;font-size:1rem;margin-top:.75rem;cursor:pointer}',
    '.p-btn.sub{background:var(--raise);color:var(--ink)}',
    // 공유 시트
    '.p-scrim{position:fixed;inset:0;z-index:200;background:var(--overlay);display:flex;align-items:flex-end;justify-content:center}',
    '.p-sheet{width:100%;max-width:30rem;max-height:94vh;overflow:auto;background:var(--surface);color:var(--ink);border-radius:1.75rem 1.75rem 0 0;padding:.75rem 1.25rem calc(1.5rem + env(safe-area-inset-bottom,0px))}',
    '@media (min-width:720px){.p-scrim{align-items:center}.p-sheet{border-radius:1.75rem}}',
    '.p-grab{width:2.5rem;height:.3rem;border-radius:.2rem;background:var(--line);margin:0 auto .75rem}',
    '.p-sh{display:flex;align-items:center;justify-content:space-between;margin-bottom:.75rem}.p-sh b{font-size:1.1875rem}',
    '.p-sh button{width:2.5rem;height:2.5rem;border:0;border-radius:50%;background:var(--raise);color:var(--ink);display:flex;align-items:center;justify-content:center;cursor:pointer}',
    '.p-sh svg{width:1.2rem;height:1.2rem;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round}',
    '.p-prev{width:100%;aspect-ratio:1/1;border-radius:1.25rem;display:block;background:var(--raise)}',
    '.p-row3{display:flex;gap:.5rem;margin-top:.875rem}.p-row3 button{flex:1}',
    '.p-b2{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.3rem;min-height:4.25rem;border:0;border-radius:1rem;background:var(--raise);color:var(--ink);font:inherit;font-size:.875rem;font-weight:700;cursor:pointer}',
    '.p-b2.main{background:var(--accent);color:var(--on-accent)}',
    '.p-note{font-size:.8125rem;color:var(--ink2);text-align:center;margin:.75rem 0 0;line-height:1.5}',
    // 이야기방 요약
    '.p-sumbar{display:flex;flex-direction:column;gap:.5rem;margin:0 0 .75rem}',
    '.p-sumbtn{align-self:flex-start;display:inline-flex;align-items:center;gap:.35rem;border:0;border-radius:999px;background:var(--accent-soft);color:var(--t2-acc-ink);font:inherit;font-size:.875rem;font-weight:800;padding:.45rem .85rem;cursor:pointer}',
    '.p-sumbtn svg{width:.95rem;height:.95rem;fill:currentColor;stroke:none}',
    '.p-sumbox{background:var(--raise);border-radius:1rem;padding:.75rem .9rem;font-size:.9375rem;line-height:1.6;white-space:pre-line}',
    '.p-sumbox small{display:block;font-size:.75rem;color:var(--sn);margin-top:.35rem;white-space:normal}',
    '.p-sumbox .p-x{float:right;border:0;background:none;color:var(--ink2);font:inherit;font-size:.8125rem;font-weight:700;cursor:pointer;padding:0 0 0 .5rem}',
    // 표로 보기 (휴대폰)
    '.p-tbar{display:flex;flex-direction:column;gap:.5rem;margin:0 0 .75rem}',
    '.p-tsel{display:flex;gap:.5rem}.p-tsel select{flex:1;min-width:0;height:2.75rem;border-radius:.85rem;border:0;background:var(--surface);color:var(--ink);font:inherit;font-size:.9375rem;padding:0 .75rem}',
    '.p-tchips{display:flex;gap:.35rem;overflow-x:auto;scrollbar-width:none}.p-tchips::-webkit-scrollbar{display:none}',
    '.p-tchips button{flex:none;border:0;border-radius:999px;padding:.4rem .8rem;font:inherit;font-size:.875rem;font-weight:700;background:var(--surface);color:var(--ink2);cursor:pointer}',
    '.p-tchips button[aria-pressed="true"]{background:var(--ink);color:var(--bg)}',
    '.p-twrap{background:var(--surface);border-radius:1rem;overflow-x:auto}',
    '.p-tbl{width:100%;min-width:34rem;border-collapse:collapse;font-size:.8125rem}',
    '.p-tbl th,.p-tbl td{padding:.55rem .4rem;border-bottom:1px solid var(--line);white-space:nowrap;text-align:left}',
    '.p-tbl th{background:var(--raise);color:var(--ink2);font-weight:700;position:sticky;top:0}',
    '.p-tbl td.n,.p-tbl th.n{text-align:right}.p-tbl tr[data-a]{cursor:pointer}',
    '.p-tbl .up{color:var(--up)}.p-tbl .down{color:var(--down)}.p-tbl .mut{color:var(--sn)}',
    '.p-tbl a{color:var(--t2-acc-ink);text-decoration:none;font-weight:600}',
    '.p-tnote{font-size:.75rem;color:var(--sn);margin:.5rem .25rem 0}',
    // 표로 보기 (PC 스프레드시트)
    '.p-ss{background:var(--surface);border-radius:1rem;overflow:hidden;font-size:.8125rem;box-shadow:0 0 0 1px var(--line)}',
    '.p-ss-tool{display:flex;align-items:center;gap:.4rem;flex-wrap:wrap;padding:.6rem .75rem;border-bottom:1px solid var(--line)}',
    '.p-ss-tool select{height:2.1rem;border-radius:.5rem;border:1px solid var(--line);background:var(--raise);color:var(--ink);font:inherit;font-size:.8125rem;padding:0 .5rem}',
    '.p-ss-tool .sp{margin-left:auto}',
    '.p-ss-fx{display:flex;align-items:center;gap:.6rem;padding:.4rem .75rem;border-bottom:1px solid var(--line);color:var(--ink);min-height:2.1rem}',
    '.p-ss-fx .cell{min-width:3rem;text-align:center;padding:.1rem .4rem;border:1px solid var(--line);border-radius:.3rem;font-weight:700}.p-ss-fx .fx{color:var(--sn);font-style:italic;font-weight:800}',
    '.p-ss-fx .txt{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.p-ss-grid{overflow:auto;max-height:70vh}',
    '.p-ss table{border-collapse:collapse;width:100%;min-width:56rem}',
    '.p-ss th,.p-ss td{border-right:1px solid var(--line);border-bottom:1px solid var(--line);padding:.4rem .55rem;white-space:nowrap;text-align:left}',
    '.p-ss thead th{position:sticky;top:0;background:var(--raise);color:var(--sn);font-weight:600;text-align:center;z-index:1}',
    '.p-ss tr.hd td{background:var(--raise);font-weight:800;color:var(--ink)}',
    '.p-ss td.rn{background:var(--raise);color:var(--sn);text-align:center;width:2.5rem}',
    '.p-ss td.n{text-align:right}.p-ss .up{color:var(--up)}.p-ss .down{color:var(--down)}.p-ss .mut{color:var(--sn)}',
    '.p-ss tbody tr:not(.hd) td:not(.rn){cursor:cell}',
    '.p-ss td.cur{outline:2px solid var(--accent);outline-offset:-2px;background:var(--surface)}',
    '.p-ss tr.sel td.rn{background:var(--accent-soft);color:var(--t2-acc-ink)}',
    '.p-ss a{color:var(--t2-acc-ink);text-decoration:underline}',
    '.p-ss-tabs{display:flex;gap:2px;background:var(--raise);padding:0 .5rem;border-top:1px solid var(--line)}',
    '.p-ss-tabs button{border:0;background:none;padding:.55rem .9rem;color:var(--ink2);font:inherit;font-size:.8125rem;font-weight:600;cursor:pointer}',
    '.p-ss-tabs button.on{background:var(--surface);color:var(--t2-acc-ink);box-shadow:inset 0 -2px 0 var(--accent)}',
    // 데이터로 본 종목
    '.p-rk-tabs{display:flex;gap:.35rem;overflow-x:auto;margin:.5rem 0 .25rem;padding-bottom:.15rem;scrollbar-width:none}.p-rk-tabs::-webkit-scrollbar{display:none}',
    '.p-rk-tabs button{flex:none;height:2.25rem;padding:0 .8rem;border-radius:999px;border:0;background:var(--raise);color:var(--ink2);font:inherit;font-size:.875rem;font-weight:700;cursor:pointer}',
    '.p-rk-tabs button[aria-pressed=true]{background:var(--ink);color:var(--surface)}',
    '.p-rk-row{display:flex;align-items:center;gap:.75rem;padding:.7rem 0;border-bottom:1px solid var(--line)}.p-rk-row:last-of-type{border-bottom:0}',
    '.p-rk-row .n{flex:1;min-width:0;font-size:1.0625rem;font-weight:700}.p-rk-row .n button,.p-rk-row .n a{border:0;background:none;padding:0;font:inherit;color:inherit;cursor:pointer;text-decoration:none}',
    '.p-rk-row .v{font-size:.875rem;font-weight:700;color:var(--ink2);white-space:nowrap}.p-rk-row .v.up{color:var(--up)}.p-rk-row .v.down{color:var(--down)}',
    '.p-rk-desc{font-size:.8125rem;color:var(--ink2);margin:.15rem 0 .25rem;line-height:1.5}',
    // ? 설명
    '.p-q{display:inline-flex;align-items:center;justify-content:center;width:1.15rem;height:1.15rem;margin-left:.25rem;border-radius:50%;background:var(--sunk);color:var(--ink2);font-size:.6875rem;font-weight:800;line-height:1;vertical-align:middle;cursor:help;flex:none;user-select:none}',
    '.p-q:focus-visible{outline:2px solid var(--accent);outline-offset:1px}',
    '.p-qpop{position:absolute;z-index:9999;max-width:17rem;padding:.65rem .8rem;border-radius:.75rem;background:var(--ink);color:var(--surface);font-size:.875rem;font-weight:500;line-height:1.55;box-shadow:0 6px 20px rgba(0,0,0,.25);word-break:keep-all}'
  ].join('\n');

  // ── 서버에서 읽기
  function bcFeed(c){
    var tk = null; try { tk = new URL(window.top.location.href).searchParams.get('t') || ((document.cookie.match(/(?:^|;\s*)ln_t=([^;]+)/) || [])[1] ? decodeURIComponent(document.cookie.match(/(?:^|;\s*)ln_t=([^;]+)/)[1]) : null); } catch (e) {}
    var v2no = false; try { v2no = !tk && Date.now() - (+localStorage.getItem('ln.v2no') || 0) < 216e5; } catch (e) {}
    if (v2no) return q(c.rpc('bc_feed'));
    return q(c.rpc('bc_feed2', { p_t: tk || null })).then(function(r){
      if (r && !r.error && r.data) { try { localStorage.removeItem('ln.v2no'); } catch (e) {} return r; }
      if (r && r.error && (r.error.code === 'PGRST202' || /404|not find the function/i.test(String(r.error.message || '')))) { try { localStorage.setItem('ln.v2no', String(Date.now())); } catch (e) {} }
      return q(c.rpc('bc_feed'));
    });
  }
  function load(){
    var c = sb(), L = window.__lnLive;
    if (!c || !L || !L.ready) return setTimeout(load, 300);
    Promise.all([q(c.rpc('mention_feed')), q(c.from('ai_notes').select('kind,key,body,line,by,made_at,facts').in('kind', ['stock', 'expert']).limit(1000)), bcFeed(c), q(c.from('site_config').select('value').eq('key', 'daily_brief').maybeSingle()), q(c.rpc('rank_feed')), q(c.from('site_config').select('value').eq('key', 'help').maybeSingle()), q(c.from('site_config').select('value').eq('key', 'expert_titles').maybeSingle()), q(c.from('bc_sched').select('at,program_id,first').not('program_id', 'is', null).gte('day', ymdOf(nowK() - 2 * 864e5)).lte('day', ymdOf(nowK() + 3 * 864e5)).order('at').limit(400))]).then(function(rs){
      // SBS Biz 편성표(본방송·재방송 시각): 방송 시간 칩에 써요
      if (rs[7] && !rs[7].error && rs[7].data) X.sched = rs[7].data;
      // 전문가 호칭(자문역 · 전문가): 운영실 '전문가'에서 정해요 · 없으면 자문역
      if (rs[6] && !rs[6].error && rs[6].data && rs[6].data.value) { X.xt = rs[6].data.value; try { var lf = lnFrame(); if (lf) lf.contentWindow.XT = X.xt; } catch (e) {} }
      if (!rs[4].error && rs[4].data) X.rank = rs[4].data;
      if (!rs[5].error && rs[5].data && rs[5].data.value) X.help = rs[5].data.value;
      if (!rs[0].error) X.mention = rs[0].data;
      if (!rs[3].error && rs[3].data) X.brief = rs[3].data.value || null;
      if (!rs[2].error && rs[2].data) { X.bc = rs[2].data; var sv = kstMs(X.bc.now); if (sv) X.bcOff = sv - (Date.now() + 9 * 3600e3); }
      (rs[1].data || []).forEach(function(n){ X.notes[n.kind][n.key] = n; });
      X.loaded = true; redraw();
    });
  }
  function lnFrame(){ var out = null; Array.prototype.forEach.call(document.querySelectorAll('iframe'), function(f){ try { if (/(^|\/)ln(\.html)?([?#]|$)/.test(f.contentDocument.URL)) out = f; } catch (e) {} }); return out; }
  function redraw(){ var f = lnFrame(); try { if (f && f.contentWindow.__p) f.contentWindow.render(); } catch (e) {} try { var c = cmWin(); if (c && c.__p) c.render(); } catch (e) {} }
  function cmWin(){ var out = null; Array.prototype.forEach.call(document.querySelectorAll('iframe'), function(f){ try { if (/(^|\/)community(\.html)?([?#]|$)/.test(f.contentDocument.URL)) out = f.contentWindow; } catch (e) {} }); return out; }

  // ── AI 요약 블록
  function aiBlock(kind, key, title){
    var n = X.notes[kind][key]; if (!n) return '';
    var f = n.facts || {}, chips = '';
    if (kind === 'stock') {
      var c = [];
      if (f.n7 != null) c.push('<span>최근 1주 언급 <b>' + f.n7 + '</b> · 그 전 3주 <b>' + (f.n_prev || 0) + '</b></span>');
      var mx = [['구매', f.buy7], ['지켜보기', f.watch7], ['판매', f.sell7]].filter(function(x){ return x[1]; });
      if (mx.length) c.push('<span>최근 1주 의견 ' + mx.map(function(x){ return x[0] + ' <b>' + x[1] + '</b>'; }).join(' · ') + '</span>');
      if (f.buy7 && f.sell7) c.push('<span class="p-split">전문가 의견이 갈렸어요</span>');
      /* ⑧9 금지어: 목표 가격은 보여주지 않아요 (12/9) */
      if (c.length) chips = '<div class="p-chips">' + c.join('') + '</div>';
    }
    return '<div class="p-ai"><div class="p-ai-h"><span class="p-badge' + (n.by === 'ai' ? '' : ' auto') + '">' + (n.by === 'ai' ? IC.spark + 'AI 요약' : '자동 요약') + '</span>' + esc(title) + '</div>' +
      '<p>' + esc(n.body) + '</p>' + chips + '<p class="p-foot">' + (kind === 'stock' ? '최근 30일 전문가 기록' : '공개된 방송 기록') + ' 기준 · ' + md(n.made_at) + ' 정리 · 투자 권유가 아니에요</p></div>';
  }

  // ── 한 줄 요약 (AI가 쓴 한 줄이 있으면 그걸, 없으면 지금 기록으로 바로 만들어요)
  var STK = { day: '단타', swing: '스윙', long: '중장기' };
  function wonM(n){ n = Number(n); if (!n) return ''; if (n < 10000) return n.toLocaleString('ko-KR') + '원'; var v = n / 10000, r = v >= 100 ? Math.round(v) : Math.round(v * 10) / 10; return r.toLocaleString('ko-KR') + '만'; }
  function fit(parts, max){ parts = parts.filter(Boolean); while (parts.length > 1 && parts.join(' · ').length > max) parts.pop(); return parts.join(' · '); }
  function noteLine(kind, key){ var n = X.notes[kind] && X.notes[kind][key]; return n && n.line && n.by === 'ai' ? n : null; }
  function expertLine(w, id){
    var n = noteLine('expert', id); if (n) return { t: n.line, ai: true };
    var x = w.expertById(id); if (!x) return null;
    var st; try { st = w.expertStats(id); } catch (e) { return null; }
    var cnt = {}; st.list.forEach(function(a){ var nm = (a.stock && a.stock.name) || a.L.stock; cnt[nm] = (cnt[nm] || 0) + 1; });
    var tops = Object.keys(cnt).sort(function(a, b){ return cnt[b] - cnt[a]; }).slice(0, 2), tp = tops.length ? tops.join('·') + ' 위주' : '';
    var t = st.judged ? fit([STK[x.style], '판정 ' + st.judged + '건 중 ' + st.hits + '건 적중', tp], 40)
      : fit([STK[x.style], tp, st.active ? '리딩 중 ' + st.active + '건' : ''], 40);
    if (!st.list.length) { var o = X.notes.expert[id]; t = o && o.line ? o.line : ''; }
    return t ? { t: t, ai: false } : null;
  }
  function stockLine(w, code){
    var n = noteLine('stock', code); if (n) return { t: n.line, ai: true };
    var s; try { s = w.stockSummary(code); } catch (e) { s = null; }
    var L = (s && s.leads) || [];
    if (!L.length) { var o = X.notes.stock[code]; return o && o.line ? { t: o.line, ai: false } : null; }
    var ex = {}, hold = 0, wat = 0, done = 0, tg = [];
    L.forEach(function(a){ ex[a.L.expert] = 1; if (a.status === 'holding') { hold++; if (a.cur && a.cur.target) tg.push(a.cur.target); } else if (a.status === 'watch') wat++; else done++; });
    var mn = tg.length ? Math.min.apply(null, tg) : 0, mx = tg.length ? Math.max.apply(null, tg) : 0;
    return { t: fit(['전문가 ' + Object.keys(ex).length + '명 기록', hold ? hold + '명 리딩 중' : wat ? wat + '명 지켜보는 중' : done ? '끝난 기록 ' + done + '건' : ''], 40), ai: false };
  }
  function pctR(a, b){ return a && b ? pctS((a / b - 1) * 100) : ''; }
  function leadLine(a){
    var c = a.cur || {}, won = function(n){ return wonS(n) + '원'; };
    if (a.status === 'done') return won(c.buy) + '에 사서 ' + won(a.sell) + '에 팔아 ' + pctS(a.ret) + '로 끝났어요' + (a.hit ? ' · 목표 도달' : '');
    if (a.status === 'holding') return won(c.buy) + ' 구매 의견 · ' + (c.target ? '목표 ' + wonM(c.target) + '(' + pctR(c.target, c.buy) + ')' : '목표 미정') + (c.stop ? ' · 손해 막는 ' + wonM(c.stop) + '(' + pctR(c.stop, c.buy) + ')' : '') + (a.unreal != null ? ' · 지금 ' + pctS(a.unreal) : '');
    var tx = a.lastLead && a.lastLead.e && a.lastLead.e.text ? String(a.lastLead.e.text) : '';
    return '지켜보는 중' + (tx ? ' · "' + (tx.length > 28 ? tx.slice(0, 28) + '…' : tx) + '"' : '');
  }
  function homeLine(w){
    var M = X.mention;
    if (M && M.day && M.day === M.today && M.opened && M.summary) return { t: M.summary, ai: M.summary_by === 'ai', mention: true };
    var ev = [], today = w.DATA_TODAY, from = w.RECENT_FROM;
    (w.LEADINGS || []).forEach(function(Lx){ var a; try { a = w.analyze(Lx); } catch (e) { return; } a.steps.forEach(function(s){ if (/^(buy|sell|revise|watch)$/.test(s.e.t)) ev.push({ at: s.e.at, code: Lx.stock, ex: Lx.expert }); }); });
    var td = ev.filter(function(e){ return String(e.at).slice(0, 10) === today; }), use = td.length ? td : ev.filter(function(e){ return String(e.at).slice(0, 10) >= from; });
    if (!use.length) return null;
    var by = {}; use.forEach(function(e){ (by[e.code] = by[e.code] || {})[e.ex] = 1; });
    var top = Object.keys(by).sort(function(a, b){ return Object.keys(by[b]).length - Object.keys(by[a]).length; })[0], nm = (w.STOCKS[top] || {}).name || top, nx = Object.keys(by[top]).length;
    return { t: (td.length ? '오늘' : '최근 7일') + ' 전문가 기록 ' + use.length + '건' + (nx > 1 ? ' · ' + nm + '에 ' + nx + '명이 모였어요' : ' · 가장 최근은 ' + nm), ai: false };
  }
  function oneCard(L, kind, key, cls){
    if (!L || !L.t) return '';
    var n = kind ? X.notes[kind][key] : null, more = '';
    if (n && n.body && n.body !== L.t) more = '<details><summary aria-label="자세히"></summary><p>' + esc(n.body) + '</p></details>';
    return '<div class="p-one' + (cls ? ' ' + cls : '') + '"><div class="p-one-h"><span class="p-badge' + (L.ai ? '' : ' auto') + '">' + (L.ai ? IC.spark + 'AI 한 줄' : '한 줄 요약') + '</span><small>공개 기록 기준 · 투자 권유 아니에요</small></div><b>' + esc(L.t) + '</b>' + more + '</div>';
  }

  // ── 방송 속 고수 종목: 시간에 따라 순서가 바뀌어요 (모든 시간은 한국 시간)
  var WD = ['', '월', '화', '수', '목', '금', '토', '일'];
  function kstMs(s){ var m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2}))?)?/); return m ? Date.UTC(+m[1], m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)) : 0; }
  function ymdOf(ms){ return new Date(ms).toISOString().slice(0, 10); }
  function wdOf(ymd){ var d = new Date(kstMs(ymd)).getUTCDay(); return d === 0 ? 7 : d; }
  function nowK(){ return Date.now() + 9 * 3600e3 + (X.bcOff || 0); }
  // 프로그램별 종목 이름: 종목에 적힌 이름 → 프로그램 기본 이름 → '공개 종목'·'히든주'
  // 좁은 칸(방송 목록 칩 · 카드 이름표)은 늘 3글자 '[히든주]'로 줄여요
  function bcProg(pid){ var L = (X.bc && X.bc.programs) || []; for (var i = 0; i < L.length; i++) if (L[i].id === pid) return L[i]; return null; }
  // 상담종목: 방송 중 시청자 문의에 전문가가 답한 종목 (답변 매수·유지·손절)
  var OPN = { buy: '매수', hold: '유지', stop: '손절' };
  function pkLabel(k, pid){ if (k && k.kind === 'consult') return '상담' + (OPN[k.opinion] ? ' · ' + OPN[k.opinion] : ''); var p = bcProg(pid) || {}; return String(k.label || (k.kind === 'secret' ? p.secret_label : p.open_label) || (k.kind === 'secret' ? '히든주' : '공개 종목')); }
  // 보여 주는 순서: 히든주 → 관심주(공개 종목) → 상담종목 (같은 종류 안에서는 원래 순서)
  function pkRank(k){ return k && k.kind === 'secret' ? 0 : k && k.kind === 'consult' ? 2 : 1; }
  function secretFirst(L){ return L.map(function(k, i){ return { k: k, i: i }; }).sort(function(a, b){ return pkRank(a.k) - pkRank(b.k) || a.i - b.i; }).map(function(o){ return o.k; }); }
  // 몇 주마다 하는 방송(이슈가 머니 3주마다)과, 그날 같은 시간을 내주는 매주 방송
  function progOn(p, ymd, all){
    if (+p.weekday !== wdOf(ymd)) return false;
    var n = +p.every_weeks || 1;
    if (n > 1) { if (!p.start_date || ymd < String(p.start_date)) return false; var wk = Math.round((kstMs(ymd) - kstMs(String(p.start_date))) / (7 * 864e5)); return wk % n === 0; }
    var t = String(p.air_time || '20:30').slice(0, 5);
    return !(all || []).some(function(q){ return q !== p && (+q.every_weeks || 1) > 1 && String(q.air_time || '20:30').slice(0, 5) === t && progOn(q, ymd); });
  }
  function bcSlots(F, now){
    F = F || {}; var P = {}, E = {}, out = [], seen = {}, today = ymdOf(now);
    (F.programs || []).forEach(function(p){ P[p.id] = p; });
    (F.episodes || []).forEach(function(e){ E[e.program_id + '|' + e.air_date] = e; });
    var mk = function(p, date){ var k = p.id + '|' + date; if (seen[k]) return; seen[k] = 1;
      var st = kstMs(date + 'T' + (p.air_time || '20:30')), en = st + (p.duration_min || 60) * 60000, ep = E[k] || null;
      if (ep && ep.canceled) return;
      out.push({ key: k, p: p, date: date, ep: ep, start: st, end: en, state: now < st ? 'soon' : now < en ? 'live' : 'done' }); };
    for (var i = 14; i >= 0; i--) { var dt = ymdOf(kstMs(today) - i * 864e5); (F.programs || []).forEach(function(p){ if (progOn(p, dt, F.programs)) mk(p, dt); }); }
    (F.episodes || []).forEach(function(e){ if (P[e.program_id] && e.air_date <= today && e.air_date >= ymdOf(kstMs(today) - 14 * 864e5)) mk(P[e.program_id], e.air_date); });
    // 앞으로 7일 방송도 만들어 둬요 (미리 입력한 출연자·종목을 방송 정보 화면에서 보여 주려고)
    for (var j = 1; j <= 7; j++) { var fd = ymdOf(kstMs(today) + j * 864e5); (F.programs || []).forEach(function(p){ if (progOn(p, fd, F.programs) || E[p.id + '|' + fd]) mk(p, fd); }); }
    var top = out.filter(function(x){ return x.date === today && x.state !== 'done'; }).sort(function(a, b){ return a.start - b.start; })[0] || null;
    var past = out.filter(function(x){ return x.state === 'done'; }).sort(function(a, b){ return b.start - a.start; });
    return { top: top, past: past, all: out };
  }
  function hmK(ms){ var d = new Date(ms); return ('0' + d.getUTCHours()).slice(-2) + ':' + ('0' + d.getUTCMinutes()).slice(-2); }
  function dLbl(ymd){ return WD[wdOf(ymd)] + ' ' + (+ymd.slice(5, 7)) + '.' + (+ymd.slice(8, 10)); }
  function leftTxt(ms){ var m = Math.max(0, Math.round(ms / 60000)); return m >= 60 ? Math.floor(m / 60) + '시간' + (m % 60 ? ' ' + (m % 60) + '분' : '') : m + '분'; }
  function lineup(sl){ var xs = (sl.ep && sl.ep.experts) || []; return xs.length ? xs.map(function(x){ return x.name; }).join(', ') : ''; }
  function ytAt(url, ts){
    if (!url) return ''; if (!ts) return url;
    var p = String(ts).split(':').map(Number), sec = p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p[0] * 60 + p[1];
    if (!/youtube\.com\/watch|youtu\.be\//.test(url)) return url;
    return url.replace(/([?&])t=[^&]*/, '$1').replace(/[?&]$/, '') + (url.indexOf('?') > -1 ? '&' : '?') + 't=' + sec;
  }
  // 이름 비교: 띄어쓰기와 대표·자문역 같은 호칭은 빼고
  function bcNorm(t){ return String(t || '').replace(/\s+/g, '').replace(/(대표|자문역|위원|이사|소장|원장|본부장|팀장|교수|선생님|선생|님)$/, '').toLowerCase(); }
  function bcX(w, id, name){
    if (!w || !w.EXPERTS) return null;
    var x = id && w.expertById ? w.expertById(id) : null; if (x) return x;
    var k = bcNorm(name); if (!k) return null;
    return w.EXPERTS.filter(function(e){ return bcNorm(e.name) === k; })[0] || null;
  }
  // 수익률: 판 종목은 매도가, 아직이면 지금 가격(시세 표시를 켰을 때만) ÷ 방송 때 말한 매수가
  function pickRet(k){
    if (!k || !k.buy) return null;
    if (k.sell) return { v: (k.sell / k.buy - 1) * 100, done: true };
    var px = pxOK() && X.bc && X.bc.price_on && X.bc.prices && k.stock_code ? X.bc.prices[k.stock_code] : null;
    return px && px.close ? { v: (px.close / k.buy - 1) * 100, done: false, asOf: px.as_of } : null;
  }
  function epStat(ep){
    var pk = ep && ep.published ? ep.picks || [] : [], rs = pk.map(pickRet).filter(Boolean);
    return { n: pk.length, open: pk.filter(function(k){ return k.kind !== 'secret' || k.revealed; }).length, lock: pk.filter(function(k){ return k.kind === 'secret' && !k.revealed; }).length,
      avg: rs.length ? rs.reduce(function(s, r){ return s + r.v; }, 0) / rs.length : null, nr: rs.length };
  }
  var PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>';
  // 본방송·재방송 단추 대신 시간 칩: 평소엔 24시간 안의 다음 방송 시각만 보여 주고, 실제 방송 중일 때만 누르는 단추가 돼요
  function airLbl(ms, now){
    var d = ymdOf(ms), td = ymdOf(now), tm = ymdOf(kstMs(td) + 864e5), dt = new Date(ms), h = dt.getUTCHours(), t = (h % 12 || 12) + ':' + ('0' + dt.getUTCMinutes()).slice(-2);
    if (d === td) return (h >= 18 ? '오늘밤 ' : h < 6 ? '오늘 새벽 ' : h < 12 ? '오늘 오전 ' : '오늘 오후 ') + t;
    if (d === tm) return (h < 6 ? '새벽 ' : h < 12 ? '내일 오전 ' : h >= 18 ? '내일 밤 ' : '내일 오후 ') + t;
    return dLbl(d) + ' ' + hmK(ms);
  }
  function bcAir(sl){
    var now = nowK(), p = sl.p, dur = (+p.duration_min || 60) * 60000, on = null, up = [];
    (X.sched || []).forEach(function(s){
      if (s.program_id !== p.id) return;
      var st = kstMs(String(s.at || '').replace(' ', 'T')); if (!st) return;
      if (now >= st && now < st + dur) on = { first: !!s.first };
      else if (st > now && st - now <= 24 * 3600e3) up.push({ first: !!s.first, st: st });
    });
    if (!on && sl.state === 'live') on = { first: true };
    up.sort(function(a, b){ return a.st - b.st; });
    return { on: on, up: up };
  }
  function bcBtns(sl){
    var A0 = bcAir(sl), p = sl.p, out = '';
    if (A0.on) { var lb = '지금 방송 중 (' + (A0.on.first ? '본' : '재') + ')'; out += p.live_url ? '<a class="p-air live" href="' + esc(p.live_url) + '" target="_blank" rel="noopener noreferrer">' + PLAY + lb + '</a>' : '<span class="p-air live">' + lb + '</span>'; }
    A0.up.slice(0, A0.on ? 1 : 2).forEach(function(u){ out += '<span class="p-air">' + airLbl(u.st, nowK()) + ' (' + (u.first ? '본' : '재') + ')</span>'; });
    return out ? '<div class="p-airs">' + out + '</div>' : '';
  }
  // 방송 목록 칩: 공개 전 히든주는 '[히든주] 공개 전' 한 칸으로 묶어요 (이름 없는 칩이 여러 개 붙지 않게)
  function pkChips(pk, max){
    if (!pk.length) return '';
    var lock = pk.filter(function(k){ return k.kind === 'secret' && !k.revealed; }).length, rest = secretFirst(pk).filter(function(k){ return !(k.kind === 'secret' && !k.revealed); });
    var L = (lock ? ['<span class="hd">[히든주] ' + (lock > 1 ? lock + '개 ' : '') + '공개 전</span>'] : []).concat(rest.map(function(k){ return k.kind === 'secret' ? '<span class="hd">[히든주] ' + esc(k.stock_name || '') + '</span>' : '<span>' + esc(k.stock_name) + '</span>'; }));
    return '<span class="pk">' + L.slice(0, max).join('') + (L.length > max ? '<span>+' + (L.length - max) + '</span>' : '') + '</span>';
  }
  // 종목 한 줄: 줄 전체가 단추 (종목 미리보기 · 공개 전 히든주는 방송 상세로)
  var CHV = '<svg class="ch" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
  function pickRow(k, sl, opt){
    opt = opt || {};
    var lock = k.kind === 'secret' && !k.revealed, r = lock ? null : pickRet(k), lbl = '';
    try { lbl = pkLabel(k, sl.p.id); } catch (e) {}
    var sub = [nameOnly(k.expert_name || '')].concat(lock ? ['공개되면 바로 정리해요'] : opt.prog ? [sl.p.name + ' ' + (+sl.date.slice(5, 7)) + '.' + (+sl.date.slice(8, 10))] : (lbl && k.kind !== 'secret' ? [lbl] : [])).filter(Boolean).join(' · ');
    var act = !lock && k.stock_code ? 'data-a="stock" data-v="' + esc(k.stock_code) + '"' : 'data-a="pBc" data-v="' + esc(sl.key) + '"';
    var nm = lock ? '<span class="hd">히든주</span>공개 전' : (k.kind === 'secret' ? '<span class="hd">히든주</span>' : '') + esc(k.stock_name || '');
    var pr = lock ? '' : (k.buy ? '<b>매수 ' + wonS(k.buy) + '원</b>' : k.kind === 'consult' && OPN[k.opinion] ? '<small>답변 ' + OPN[k.opinion] + '</small>' : '<small>가격 미공개</small>') + (r ? '<em class="' + tone(r.v) + '">' + pctS(r.v) + '</em>' : '');
    return '<button type="button" class="p-pr' + (lock ? ' lk' : '') + '" ' + act + '><span class="nm"><b>' + nm + '</b><small>' + esc(sub) + '</small></span><span class="pr">' + pr + '</span>' + CHV + '</button>';
  }
  function pickRows(items, max){
    if (!items.length) return '';
    var h = items.slice(0, max).map(function(it){ return pickRow(it.k, it.sl, it.opt); }).join('');
    if (items.length > max) h += '<details><summary>' + (items.length - max) + '개 더 보기</summary>' + items.slice(max).map(function(it){ return pickRow(it.k, it.sl, it.opt); }).join('') + '</details>';
    return '<div class="p-prs">' + h + '</div>';
  }
  function bcTopCard(sl, now){
    if (!sl) return '';
    var live = sl.state === 'live', who = lineup(sl) || sl.p.lineup_note || '';
    return '<div class="p-bc-top' + (live ? ' live' : '') + '"><button class="p-bc-main" data-a="pBc" data-v="' + esc(sl.key) + '"><span class="p-bc-st">' + (live ? '● 지금 방송 중' : '오늘 방송 예정') + '</span>' +
      '<b>' + esc(sl.p.channel || '') + ' ' + esc(sl.p.name) + '</b><span class="s">' + (live ? hmK(sl.end) + '까지 · ' : '오늘 ' + hmK(sl.start) + ' · ' + leftTxt(sl.start - now) + ' 남았어요 · ') + esc(who) + '</span></button>' + bcBtns(sl) + '</div>';
  }
  function bcRow(sl){
    var ep = sl.ep, pk = ep && ep.published ? ep.picks || [] : [], who = lineup(sl), st = epStat(ep);
    var chipsH = pk.length ? pkChips(pk, 4) : '<span class="wait">' + (ep && ep.published ? '이 회차에 정리된 종목이 없어요' : '방송에서 나온 종목을 정리하는 중이에요') + '</span>';
    var sum = st.avg != null ? '<span class="sum">기록 ' + st.nr + '종목 평균 <b class="' + tone(st.avg) + '">' + pctS(st.avg) + '</b></span>' : '';
    return '<div class="p-bc"><button class="p-bc-main" data-a="pBc" data-v="' + esc(sl.key) + '"><span class="h"><b>' + esc(sl.p.name) + '</b><small>' + dLbl(sl.date) + ' ' + hmK(sl.start) + '</small></span>' +
      (who ? '<span class="who">' + esc(who) + '</span>' : '') + chipsH + sum + '</button>' + bcBtns(sl) + '</div>';
  }
  // 홈 '방송 속 고수 종목' 맨 위: 오늘 방송 예고는 위 '오늘밤' 카드가 이미 보여 주니, 여기선 가장 최근 방송 재방송을 크게 보여 줘요
  function bcReplayCard(sl, now){
    if (!sl) return '';
    var ep = sl.ep, pk = ep && ep.published ? ep.picks || [] : [], who = lineup(sl), st = epStat(ep);
    var today = ymdOf(now), yday = ymdOf(kstMs(today) - 864e5);
    var when = sl.date === today ? '오늘 방송' : sl.date === yday ? '어제 방송' : dLbl(sl.date) + ' 방송';
    var vu = ep && ep.published ? ep.video_url : '';
    var sum = st.avg != null ? '<span class="sum">기록 ' + st.nr + '종목 평균 <b class="' + tone(st.avg) + '">' + pctS(st.avg) + '</b></span>' : '';
    var play = vu ? '<a class="p-rp-play" href="' + esc(vu) + '" target="_blank" rel="noopener noreferrer">' + PLAY + '유튜브로 다시 보기</a>' : '<button class="p-rp-play" disabled>다시 보기 영상 준비 중이에요</button>';
    return '<div class="p-rp"><button class="p-bc-main" data-a="pBc" data-v="' + esc(sl.key) + '"><span class="p-rp-st">' + PLAY + when + ' 다시 보기</span>' +
      '<b class="t">' + esc(sl.p.channel || '') + ' ' + esc(sl.p.name) + '</b><span class="s">' + dLbl(sl.date) + ' ' + hmK(sl.start) + ' 본방송' + (who ? ' · ' + esc(who) : '') + '</span>' + sum + '</button>' +
      bcBtns(sl) + '<div class="p-rp-act">' + play + '<button class="p-rp-sub" data-a="pBc" data-v="' + esc(sl.key) + '">방송 자세히</button></div>' +
      (pk.length ? '<p class="p-prh">' + when + '에서 나온 종목 <small>' + pk.length + '개 · 줄을 누르면 자세히</small></p>' + pickRows(secretFirst(pk).map(function(k){ return { k: k, sl: sl }; }), 6) : '') + '</div>';
  }
  function bcHome(){
    if (!X.bc || !(X.bc.programs || []).length) return '';
    var now = nowK(), r = bcSlots(X.bc, now); X.bcSig = bcSig(r);
    if (!r.past.length) return '';
    return '<section class="t2-sec"><div class="t2-h" style="cursor:default">방송 속 고수 종목</div>' + bcReplayCard(r.past[0], now) + r.past.slice(1, 3).map(bcRow).join('') +
      '<button class="p-go" data-a="pBcAll" style="margin:.5rem 0 0;background:var(--raise)"><span>지난 방송 · 출연 전문가 · 방송 종목 모두 보기</span>' + IC.chev + '</button>' +
      '<p class="p-disc">SBS Biz 본방송에서 전문가가 직접 한 말과 가격을 원본 영상과 함께 정리해요. 수익률은 방송에서 말한 매수가 기준이에요. 사거나 팔라는 권유가 아니에요.</p></section>';
  }
  // B안 메뉴(shell-b.js)의 '이번 주 방송' 화면과 PC 오른쪽 칸이 같이 써요
  X.api = { bcAll: screenBcAll, progOn: progOn, pkLabel: pkLabel, bcSlots: bcSlots, bcTopCard: bcTopCard, bcRow: bcRow, nowK: nowK, ymdOf: ymdOf, kstMs: kstMs, wdOf: wdOf, pickRet: pickRet, bcNorm: bcNorm, pickRows: pickRows, secretFirst: secretFirst };
  function bcSig(r){ return (r.top ? r.top.key + r.top.state : '') + '/' + r.past.slice(0, 5).map(function(x){ return x.key; }).join(','); }
  function wonP(n){ return n ? wonS(n) + '원' : '-'; }
  function pickCard(k, ep, w, showWho){
    var who = showWho ? '<div class="by">' + esc(k.expert_name) + '</div>' : '';
    var lbl = pkLabel(k, ep && ep.program_id);
    if (k.kind === 'secret' && !k.revealed) {
      var x0 = bcX(w, k.expert_id, k.expert_name);
      return '<div class="p-pick lock hid">' + who + '<span class="kd hd">' + IC.lock + '히든주</span><b class="stk">' + IC.lock + ' 방송에서 아직 공개 전이에요</b><p>공개되면 종목과 매수·목표 가격을 바로 정리해 드려요.</p>' +
        (x0 ? '<button class="p-btn" data-a="pBcFollow" data-v="' + esc(x0.id) + '" style="margin-top:.5rem">' + esc(nameOnly(x0.name)) + ' 방송 정리 받기</button>' : '') + '</div>';
    }
    var hasS = k.stock_code && w && w.STOCKS && w.STOCKS[k.stock_code], r = pickRet(k);
    var stock = k.stock_code ? '<button data-a="stock" data-v="' + esc(k.stock_code) + '">' + esc(k.stock_name) + '</button>' : esc(k.stock_name);
    var px = [];
    if (k.buy) px.push('<span>매수 <b>' + wonP(k.buy) + '</b></span>');
    if (k.target) px.push('<span>목표 <b>' + wonP(k.target) + '</b>' + (k.buy ? ' <em class="up">' + pctS((k.target / k.buy - 1) * 100) + '</em>' : '') + '</span>');
    if (k.stop) px.push('<span>손절 <b>' + wonP(k.stop) + '</b>' + (k.buy ? ' <em class="down">' + pctS((k.stop / k.buy - 1) * 100) + '</em>' : '') + '</span>');
    if (k.sell) px.push('<span>매도 <b>' + wonP(k.sell) + '</b></span>');
    var badge = r ? '<span class="rt ' + tone(r.v) + '"><small>' + (r.done ? '매도 수익률' : '지금 수익률') + '</small>' + pctS(r.v) + '</span>' : '';
    return '<div class="p-pick' + (k.kind === 'secret' ? ' hid' : '') + '">' + who + '<div class="top"><span class="kd' + (k.kind === 'secret' ? ' hd' : '') + '">' + (k.kind === 'secret' ? IC.lock + '히든주' : esc(lbl)) + '</span>' + badge + '</div>' +
      '<b class="stk">' + stock + '</b>' + (px.length ? '<div class="px">' + px.join('') + '</div>' : '') +
      '<small class="dt">' + (k.pick_date ? (+String(k.pick_date).slice(5, 7)) + '.' + (+String(k.pick_date).slice(8, 10)) + ' 방송 기록' : '') + (k.sell && k.sell_date ? ' · ' + (+String(k.sell_date).slice(5, 7)) + '.' + (+String(k.sell_date).slice(8, 10)) + ' 매도' : '') + (r && !r.done && r.asOf ? ' · ' + (+String(r.asOf).slice(5, 7)) + '.' + (+String(r.asOf).slice(8, 10)) + ' 종가 기준' : '') + '</small>' +
      (k.quote ? '<q>"' + esc(k.quote) + '"</q>' : '') +
      (ep && ep.video_url ? '<a class="p-yt" href="' + esc(ytAt(ep.video_url, k.ts)) + '" target="_blank" rel="noopener noreferrer">' + PLAY + (k.ts ? esc(k.ts) + '부터 영상 보기' : '방송 영상 보기') + '</a>' : '') + '</div>';
  }
  function nameOnly(n){ return String(n || '').replace(/\s*(대표|자문역|위원)$/, ''); }
  function screenBc(key){
    var r = bcSlots(X.bc, nowK()), sl = r.all.filter(function(x){ return x.key === key; })[0], w = window.__pW;
    if (!sl) return '<main class="t2"><section class="t2-sec"><p class="t2-empty">이 방송 정보를 찾지 못했어요.</p></section></main>';
    var ep = sl.ep, pk = ep ? ep.picks || [] : [], now = nowK(), st = epStat(ep);
    var lineupL = (ep && ep.experts && ep.experts.length ? ep.experts : []).map(function(e){ var x = bcX(w, e.id, e.name); return { name: e.name, x: x }; });
    pk.forEach(function(k){ if (!lineupL.some(function(l){ return bcNorm(l.name) === bcNorm(k.expert_name); })) lineupL.push({ name: k.expert_name, x: bcX(w, k.expert_id, k.expert_name) }); });
    var chips = lineupL.length ? '<div class="p-lu">' + lineupL.map(function(l){ return l.x ? '<button data-a="expert" data-v="' + esc(l.x.id) + '">' + esc(l.name) + '<span>전문가 홈</span></button>' : '<span>' + esc(l.name) + '</span>'; }).join('') + '</div>' : '<p style="font-size:.9375rem;color:var(--ink2);margin-top:.35rem">' + esc(sl.p.lineup_note || '') + '</p>';
    var head = '<section class="t2-sec" style="padding-top:1.25rem"><p style="font-size:.9375rem;color:var(--ink2)">' + esc(sl.p.channel || '') + ' · ' + dLbl(sl.date) + ' ' + hmK(sl.start) + (sl.state === 'soon' ? ' 방송 예정' : sl.state === 'live' ? ' · 지금 방송 중' : '') + '</p>' +
      '<h2 style="font-size:1.75rem;font-weight:800;letter-spacing:-.03em;margin-top:.1rem">' + esc(sl.p.name) + '</h2>' + chips + bcBtns(sl) +
      (ep && ep.published && ep.video_url ? '<a class="p-yt2" href="' + esc(ep.video_url) + '" target="_blank" rel="noopener noreferrer">' + PLAY + '유튜브로 다시 보기</a>' : '') +
      (st.avg != null ? '<div class="p-kv"><div><span>방송 종목</span><b>' + st.n + '개</b></div><div><span>방송일 이후 평균</span><b class="' + tone(st.avg) + '">' + pctS(st.avg) + '</b></div><div><span>공개 대기</span><b>' + st.lock + '개</b></div></div><p class="t2-basis2" style="padding:.25rem 0 .5rem">방송에서 말한 매수가 기준 · 수익률이 계산된 ' + st.nr + '종목 평균이에요</p>' : '') + '</section>';
    var body;
    var pre = sl.state !== 'done' && pk.length ? '<p class="p-pre">' + (sl.state === 'soon' ? '방송 전에 미리 알려진 종목이에요' : '지금 방송 중 · 미리 알려진 종목이에요') + '</p>' : '';
    if (sl.state !== 'done' && !pk.length) body = '<section class="t2-sec"><p class="t2-empty">' + (sl.state === 'soon' ? (sl.date === ymdOf(now) ? '오늘 ' : dLbl(sl.date) + ' ') + hmK(sl.start) + '에 방송해요' + (sl.date === ymdOf(now) ? ' (' + leftTxt(sl.start - now) + ' 남았어요)' : '') + '.<br>' : '지금 방송 중이에요.<br>') + '방송이 끝나면 전문가별 방송 종목과 가격을 정리해서 보여 드려요.</p></section>';
    else if (!pk.length) body = '<section class="t2-sec"><p class="t2-empty">' + (ep && ep.published ? '이 회차에 정리된 종목이 없어요.' : '방송에서 나온 종목을 정리하는 중이에요.<br>정리되면 여기에 보여 드려요.') + '</p></section>';
    else {
      var groups = [], gi = {};
      secretFirst(pk).forEach(function(k){ var g = bcNorm(k.expert_name); if (!(g in gi)) { gi[g] = groups.length; groups.push({ name: k.expert_name, x: bcX(w, k.expert_id, k.expert_name), picks: [] }); } groups[gi[g]].picks.push(k); });
      body = pre + groups.map(function(g){
        return '<section class="t2-sec"><div class="p-xh"><span class="av" aria-hidden="true">' + esc(String(g.name).charAt(0)) + '</span><b>' + esc(g.name) + '</b>' +
          (g.x ? '<button class="p-xgo" data-a="expert" data-v="' + esc(g.x.id) + '">전문가 홈</button>' : '') + '</div>' + g.picks.map(function(k){ return pickCard(k, ep, w); }).join('') +
          (g.x ? leadCard(g.x, w) : '') + '</section>';
      }).join('') + '<p class="t2-basis">' + (sl.state !== 'done' ? '방송 전에 미리 정리한 내용이에요. 방송에서 바뀔 수 있어요. ' : '') + '방송에서 전문가가 직접 한 말과 가격을 옮겼어요. 앞뒤 맥락은 원본 영상에서 꼭 확인해 주세요. 사거나 팔라는 권유가 아니에요.</p>';
    }
    return '<main class="t2" style="padding-top:.25rem">' + head + body + '<button class="p-go" data-a="pBcAll"><span>지난 방송 모두 보기</span>' + IC.chev + '</button></main>';
  }
  // 지난 방송 모아 보기: 프로그램·전문가로 골라 보기, 주별로 묶어요
  function weekLbl(ymd){ var ms = kstMs(ymd), wd = wdOf(ymd), mon = ymdOf(ms - (wd - 1) * 864e5), fri = ymdOf(kstMs(mon) + 4 * 864e5);
    return (+mon.slice(5, 7)) + '월 ' + (+mon.slice(8, 10)) + '일 ~ ' + (+fri.slice(5, 7) !== +mon.slice(5, 7) ? (+fri.slice(5, 7)) + '월 ' : '') + (+fri.slice(8, 10)) + '일'; }
  function screenBcAll(w){
    var F = X.bc || {}, S2 = w.S, f = S2.pba = S2.pba || { pg: '', ex: '' }, now = nowK(), today = ymdOf(now);
    var P = {}; (F.programs || []).forEach(function(p){ P[p.id] = p; });
    var eps = (F.episodes || []).filter(function(e){ return P[e.program_id] && !e.canceled && e.published && e.air_date <= today; });
    var who = function(e){ return (e.experts || []).concat((e.picks || []).map(function(k){ return { name: k.expert_name }; })); };
    var exNames = {}; eps.forEach(function(e){ who(e).forEach(function(x){ var k = bcNorm(x.name); if (k && !exNames[k]) exNames[k] = x.name; }); });
    var L = eps.filter(function(e){ if (f.pg && e.program_id !== f.pg) return false; if (f.ex && !who(e).some(function(x){ return bcNorm(x.name) === f.ex; })) return false; return true; })
      .sort(function(a, b){ return a.air_date < b.air_date ? 1 : a.air_date > b.air_date ? -1 : 0; });
    var all = [], rs = [];
    L.forEach(function(e){ (e.picks || []).forEach(function(k){ if (f.ex && bcNorm(k.expert_name) !== f.ex) return; all.push(k); var r = pickRet(k); if (r) rs.push(r.v); }); });
    var avg = rs.length ? rs.reduce(function(a, b){ return a + b; }, 0) / rs.length : null;
    var chipsP = '<div class="p-tchips" role="group" aria-label="프로그램">' + [['', '전체']].concat((F.programs || []).map(function(p){ return [p.id, p.name]; })).map(function(c){ return '<button data-a="pBcAllPg" data-v="' + esc(c[0]) + '" aria-pressed="' + (f.pg === c[0]) + '">' + esc(c[1]) + '</button>'; }).join('') + '</div>';
    var exSel = '<div class="p-tsel"><select data-pba="ex" aria-label="전문가"><option value="">전체 전문가</option>' + Object.keys(exNames).sort(function(a, b){ return exNames[a] < exNames[b] ? -1 : 1; }).map(function(k){ return '<option value="' + esc(k) + '"' + (f.ex === k ? ' selected' : '') + '>' + esc(exNames[k]) + '</option>'; }).join('') + '</select></div>';
    var h = '<main class="t2" style="padding-top:.25rem"><div class="p-tbar">' + chipsP + exSel + '</div>' +
      '<div class="p-kv"><div><span>방송</span><b>' + L.length + '회</b></div><div><span>방송 종목</span><b>' + all.length + '개</b></div><div><span>평균 수익률</span><b class="' + (avg == null ? '' : tone(avg)) + '">' + (avg == null ? '-' : pctS(avg)) + '</b></div></div>' +
      '<p class="t2-basis2" style="padding:.25rem 0 .75rem">방송에서 말한 매수가 기준 · 수익률이 계산된 ' + rs.length + '종목 평균이에요</p>';
    if (!L.length) return h + '<section class="t2-sec"><p class="t2-empty">조건에 맞는 지난 방송이 없어요.</p></section></main>';
    var groups = [], gi = {};
    L.forEach(function(e){ var wk = weekLbl(e.air_date); if (!(wk in gi)) { gi[wk] = groups.length; groups.push({ wk: wk, eps: [] }); } groups[gi[wk]].eps.push(e); });
    h += groups.map(function(g){
      return '<section class="t2-sec"><div class="t2-h" style="cursor:default">' + esc(g.wk) + '<span class="n">' + g.eps.length + '</span></div>' + g.eps.map(function(e){
        var p = P[e.program_id], st = kstMs(e.air_date + 'T' + (p.air_time || '20:30'));
        return bcRow({ key: e.program_id + '|' + e.air_date, p: p, date: e.air_date, ep: e, start: st, end: st + (p.duration_min || 60) * 60000, state: 'done' });
      }).join('') + '</section>';
    }).join('');
    return h + '<p class="t2-basis">최근 4개월 방송이에요 · 사거나 팔라는 권유가 아니에요</p></main>';
  }
  // 전문가에게 생긴 호감을 가입으로: 관심 전문가로 받기
  function leadCard(x, w){
    var f = false; try { f = w.isFollow(x.id); } catch (e) {}
    if (f) return '<p class="p-fol">' + esc(nameOnly(x.name)) + ' 님을 관심 전문가로 받고 있어요 ✓</p>';
    var fans = 0; try { fans = w.fansOf(x); } catch (e) {}
    return '<div class="p-lead"><b>' + esc(nameOnly(x.name)) + ' 님의 다음 방송 정리, 놓치지 않게 받아 볼까요?</b><span>' + (fans > 0 ? fans.toLocaleString('ko-KR') + '명이 받고 있어요 · ' : '') + '방송이 끝나면 이 전문가의 종목과 가격을 정리해 알려 드려요</span>' +
      '<button class="p-btn' + (window.__pW && window.__pW.P && window.__pW.P.member ? '' : ' p-kk') + '" data-a="pBcFollow" data-v="' + esc(x.id) + '">' + (window.__pW && window.__pW.P && window.__pW.P.member ? '관심 전문가로 받기' : '카카오로 3초 가입하고 받기') + '</button></div>';
  }
  // 전문가 홈: 방송 종목 모아 보기
  function expertBc(w, id){
    if (!X.bc) return '';
    var x = w.expertById(id); if (!x) return '';
    var P = {}; (X.bc.programs || []).forEach(function(p){ P[p.id] = p; });
    var rows = [];
    (X.bc.episodes || []).forEach(function(ep){ if (!ep.published || ep.canceled || !P[ep.program_id]) return;
      (ep.picks || []).forEach(function(k){ if ((k.expert_id && k.expert_id === id) || bcNorm(k.expert_name) === bcNorm(x.name)) rows.push({ k: k, ep: ep, p: P[ep.program_id] }); }); });
    var apps = (X.bc.episodes || []).filter(function(ep){ return ep.published && !ep.canceled && P[ep.program_id] && (ep.experts || []).some(function(e){ return e.id === id || bcNorm(e.name) === bcNorm(x.name); }); }).length;
    if (!rows.length && !apps) return '';
    var rs = rows.map(function(r){ return pickRet(r.k); }).filter(Boolean), avg = rs.length ? rs.reduce(function(s, r){ return s + r.v; }, 0) / rs.length : null;
    rows.sort(function(a, b){ return String(b.ep.air_date) < String(a.ep.air_date) ? -1 : String(b.ep.air_date) > String(a.ep.air_date) ? 1 : pkRank(a.k) - pkRank(b.k); });
    return '<section class="t2-sec"><div class="t2-h" style="cursor:default">방송 종목<span class="n">' + rows.length + '</span></div>' +
      '<div class="p-kv" style="margin-top:.25rem"><div><span>방송 출연</span><b>' + Math.max(apps, 1) + '회</b></div><div><span>방송 종목</span><b>' + rows.length + '개</b></div><div><span>방송일 이후 평균</span><b class="' + (avg == null ? '' : tone(avg)) + '">' + (avg == null ? '-' : pctS(avg)) + '</b></div></div>' +
      rows.slice(0, 12).map(function(r){ var key = r.ep.program_id + '|' + r.ep.air_date;
        return '<div class="p-bcx"><button class="p-bcx-h" data-a="pBc" data-v="' + esc(key) + '">' + esc(r.p.name) + ' · ' + dLbl(String(r.ep.air_date)) + IC.chev + '</button>' + pickCard(r.k, r.ep, w) + '</div>'; }).join('') +
      '<p class="p-disc">방송에서 말한 매수가 기준이에요. 사거나 팔라는 권유가 아니에요.</p></section>';
  }

  // ── 오늘의 5줄 (평일 아침 7:30 AI 자동 정리 · 장 시작 전 핵심 이슈)
  var BRIEF_AT = '07:30';
  function briefView(){
    var B = X.brief; if (!B || !B.cur || !(B.cur.lines || []).length) return null;
    var now = nowK(), today = ymdOf(now), cur = B.cur;
    if (!cur.day || cur.day > today || kstMs(today) - kstMs(cur.day) > 4 * 864e5) return null;
    var isToday = cur.day === today;
    // 평일 아침, 오늘 것이 아직이면 '곧 올라와요' 안내를 붙여요
    return { b: cur, today: isToday, wait: !isToday && wdOf(today) <= 5 && hmK(now) < '09:00' };
  }
  function briefSig(){ var v = briefView(); return v ? v.b.day + (v.b.at || '') + (v.wait ? 'w' : '') : ''; }
  function briefHome(){
    var v = briefView(); X.briefSig = briefSig(); if (!v) return '';
    var b = v.b, refs = b.refs || [];
    var h = '<section class="t2-sec"><div class="t2-h" style="cursor:default">' + (v.today ? '오늘의 5줄' : '지난 5줄') + qBtn('오늘의 5줄') + '<span class="p-day">' + dLbl(b.day) + (b.at ? ' ' + hmK(new Date(b.at).getTime() + 9 * 3600e3) : '') + '</span></div>' +
      '<p class="p-5sub">장 시작 전에 알아둘 핵심 이슈예요</p>';
    if (v.wait) h += '<p class="p-5wait">오늘 5줄은 아침 7시 30분에 올라와요. 그 전까지 지난 5줄을 보여 드려요.</p>';
    h += '<ol class="p-5l">' + b.lines.slice(0, 5).map(function(t, i){
      var r = (refs[i] || [])[0], src = r && /^https?:\/\//.test(r.u || '') ? '<a class="p-src" href="' + esc(r.u) + '" target="_blank" rel="noopener noreferrer">' + esc(r.p || '기사') + '</a>' : '';
      return '<li><i>' + (i + 1) + '</i><span>' + esc(t) + src + '</span></li>'; }).join('') + '</ol>';
    var terms = (b.terms || []).filter(function(t){ return t && t.w && t.d; });
    if (terms.length) h += '<div class="p-term"><b>용어 풀이</b>' + terms.slice(0, 2).map(function(t){ return '<p><b>' + esc(t.w) + '</b> · ' + esc(t.d) + '</p>'; }).join('') + '</div>';
    return h + '<p class="p-disc">AI가 지난 ' + (b.hours || 24) + '시간 경제 뉴스 제목을 모아 정리했어요. 틀린 내용이 있을 수 있으니 원문 기사도 함께 확인해 주세요. 사거나 팔라는 권유가 아니에요.</p></section>';
  }
  var briefPull = 0;
  function refreshBrief(){
    var c = sb(); if (!c || Date.now() - briefPull < 5 * 60000) return; briefPull = Date.now();
    q(c.from('site_config').select('value').eq('key', 'daily_brief').maybeSingle()).then(function(r){ if (!r.error && r.data) { X.brief = r.data.value || null; redraw(); } });
  }

  // ── ? 설명 문구 (기본값 · 운영실 '설명 문구'에서 바꾼 값이 있으면 그걸 써요)
  var HELP = {
    '적중률': '판매로 끝난 기록 중, 구매 가격보다 높게 판매한 비율이에요. 아직 진행 중인 기록은 세지 않아요.',
    '따라수익': '말한 대로 사고팔았다면 얻었을 수익률을 단순히 더한 값이에요(복리 아님).',
    '주간 성적': '그 주(월~금)에 판매로 끝난 기록만 모아 계산해요. 한 주 성적은 운도 크게 작용하니 통산 성적을 함께 보세요.',
    '통산 아쉬운 기록': '지금까지 기록을 그대로 따랐을 때 수익이 가장 낮았던 전문가예요. 기록일 뿐 평가가 아니에요.',
    '지금 수익률': '말한 매수 가격과 가장 최근 종가를 비교한 수익률이에요. 아직 팔지 않은 기록이에요.',
    '매도 수익률': '말한 매수 가격과 매도 가격으로 계산한 수익률이에요.',
    '방송일 이후 평균': '이 전문가가 방송에서 언급한 종목들의, 방송에서 말한 매수 가격 대비 수익률 평균이에요.',
    '히든주': '방송에서 종목 이름을 가리고 소개한 종목이에요(고수외전 히든관심주 · 투자앵글 시선고정주 등). 공개되면 종목과 가격을 바로 정리해 드려요.',
    '오늘의 5줄': 'AI가 평일 아침 7시 30분, 지난 24시간 경제 뉴스 제목을 읽고 장 시작 전에 알아둘 이슈를 한 문장씩 골라요. 틀릴 수 있으니 원문 기사도 함께 확인해 주세요.',
    '오늘의 언급 종목': '전문가들이 공개 채널·방송에서 그날 말한 종목을 센 순위예요. 장 마감 뒤 15:40에 정리돼요.',
    '방송 속 고수 종목': 'SBS Biz 본방송에서 전문가가 말한 종목과 가격을 원본 영상과 함께 정리해요.',
    '데이터로 본 종목': '숫자 기준으로 줄 세운 순위예요. AI나 리딩노트가 고른 종목이 아니고, 사거나 팔라는 뜻도 아니에요.',
    'rk_value': '전날 하루 동안 사고판 금액(가격 × 거래량)이 큰 순서예요.',
    'rk_rise': '전날 종가가 그 전날보다 많이 오른 순서예요. 시가총액 500억 원 이상, 거래대금 10억 원 이상인 종목만 셌어요.',
    'rk_surge': '전날 거래량이 최근 20거래일 평균보다 몇 배 많았는지 순서예요.',
    'rk_mention': '최근 7일 공개 채널, 14일 방송에서 이 종목을 말한 전문가 수 순서예요.',
    'rk_watch': '리딩노트 회원이 관심종목에 담은 수 순서예요. 최근 7일에 담은 수를 먼저 봐요.'
  };
  X.HELP = HELP;
  function helpText(k){ var o = X.help || {}; return String(o[k] || HELP[k] || ''); }
  function qBtn(k){ return helpText(k) ? '<span class="p-q" role="button" tabindex="0" aria-label="' + esc(k.replace(/^rk_/, '')) + ' 설명 보기" data-q="' + esc(k) + '">?</span>' : ''; }

  // ── 데이터로 본 종목 (숫자 기준 순위만)
  var RK_TABS = [['value', '거래대금'], ['rise', '상승률'], ['surge', '거래량 급증'], ['mention', '전문가 언급'], ['watch', '관심 많은']];
  function rkVal(k, it, on){
    if (k === 'mention') return '<span class="v">전문가 ' + it.n + '명</span>';
    if (k === 'watch') return '<span class="v">' + it.n + '명 담음</span>';
    if (!on) return '';
    var r = it.ratio == null ? '' : '<span class="v ' + tone(it.ratio) + '">' + pctS(Number(it.ratio)) + '</span>';
    if (k === 'value' && it.amt != null) return '<span class="v">' + Number(it.amt).toLocaleString('ko-KR') + '억</span>' + r;
    if (k === 'surge' && it.x != null) return '<span class="v">평소의 ' + it.x + '배</span>' + r;
    return r;
  }
  function rankHome(w){
    var R = X.rank; if (!R || !R.lists) return '';
    // 계약 전에는 거래대금·급등처럼 시세로 만든 순위는 빼고, 리딩노트 기록으로 센 순위(언급·관심)만 보여요
    var tabs = RK_TABS.filter(function(t){ return (R.lists[t[0]] || []).length && (pxOK() || t[0] === 'mention' || t[0] === 'watch'); }); if (!tabs.length) return '';
    var k = tabs.some(function(t){ return t[0] === X.rkTab; }) ? X.rkTab : tabs[0][0], items = R.lists[k] || [], on = pxOK() && !!R.price_on;
    var mk = k === 'mention' || k === 'watch';
    var row = function(it){
      var nm = w && w.STOCKS && w.STOCKS[it.code] ? '<button data-a="stock" data-v="' + esc(it.code) + '">' + esc(it.name) + '</button>'
        : '<a href="https://finance.naver.com/item/main.naver?code=' + esc(it.code) + '" target="_blank" rel="noopener noreferrer">' + esc(it.name) + '</a>';
      return '<div class="p-rk-row"><span class="t2-rk">' + it.rk + '</span><span class="n">' + nm + '</span>' + rkVal(k, it, on) + '</div>';
    };
    var asOf = R.as_of ? (+String(R.as_of).slice(5, 7)) + '.' + (+String(R.as_of).slice(8, 10)) : '';
    return '<section class="t2-sec"><div class="t2-h" style="cursor:default">데이터로 본 종목' + qBtn('데이터로 본 종목') + '</div>' +
      '<div class="p-rk-tabs" role="group" aria-label="순위 기준">' + tabs.map(function(t){ return '<button data-a="pRk" data-v="' + t[0] + '" aria-pressed="' + (t[0] === k) + '">' + t[1] + '</button>'; }).join('') + '</div>' +
      '<p class="p-rk-desc">' + esc(helpText('rk_' + k)) + '</p>' +
      items.slice(0, 10).map(row).join('') +
      '<p class="p-disc">' + (mk ? '리딩노트에 모인 기록을 센 순위예요.' : (asOf ? asOf + ' 종가 기준' : '전날 종가 기준') + (R.source ? ' · 출처 ' + esc(R.source) : '') + (on ? '' : ' · 시세 숫자는 이용 조건을 확인한 뒤 보여 드려요')) +
      ' 숫자 순서대로 줄 세웠을 뿐, 사거나 팔라는 뜻이 아니에요.</p></section>';
  }

  // ── ? 붙이기: 화면에 보이는 짧은 이름표(적중률 등) 옆에 자동으로
  var AUTO_Q = ['적중률', '따라수익', '주간 성적', '통산 아쉬운 기록', '지금 수익률', '매도 수익률', '방송일 이후 평균', '히든주', '오늘의 언급 종목', '최근 언급 종목', '방송 속 고수 종목'];
  function attachQ(d){
    var els = d.querySelectorAll('span, b, small, dt, h2, .t2-h, .kd');
    for (var i = 0; i < els.length; i++) {
      var el = els[i]; if (el.childElementCount || el.closest('.p-q, .p-qpop')) continue;
      var t = (el.textContent || '').trim(); if (AUTO_Q.indexOf(t) < 0) continue;
      var key = t === '최근 언급 종목' ? '오늘의 언급 종목' : t;
      var nx = el.nextElementSibling; if (nx && nx.classList && nx.classList.contains('p-q')) continue;
      if (el.parentNode && el.parentNode.querySelector(':scope > .p-q[data-q="' + key + '"]')) continue;
      // 제목 줄(.t2-h · h2 · dt)은 안쪽 끝에 붙여 한 줄로, 나머지는 바로 뒤에
      var blk = /^(H2|DT)$/.test(el.tagName) || el.classList.contains('t2-h');
      var h = qBtn(key); if (h) el.insertAdjacentHTML(blk ? 'beforeend' : 'afterend', h);
    }
  }
  function bindQ(w, d){
    var pop = null, cur = null, hoverable = w.matchMedia && w.matchMedia('(hover: hover) and (pointer: fine)').matches;
    function hide(){ if (pop) { pop.remove(); pop = null; cur = null; } }
    function show(btn){
      if (cur === btn && pop) return; hide();
      var t = helpText(btn.getAttribute('data-q')); if (!t) return;
      pop = d.createElement('div'); pop.className = 'p-qpop'; pop.setAttribute('role', 'tooltip'); pop.textContent = t; d.body.appendChild(pop); cur = btn;
      var r = btn.getBoundingClientRect(), sx = w.scrollX || 0, sy = w.scrollY || 0, vw = d.documentElement.clientWidth, pw = pop.offsetWidth;
      var left = Math.max(8, Math.min(vw - pw - 8, r.left + r.width / 2 - pw / 2));
      var top = r.bottom + 8; if (top + pop.offsetHeight > d.documentElement.clientHeight - 8 && r.top - pop.offsetHeight - 8 > 0) top = r.top - pop.offsetHeight - 8;
      pop.style.left = (left + sx) + 'px'; pop.style.top = (top + sy) + 'px';
    }
    d.addEventListener('click', function(e){
      var b = e.target.closest && e.target.closest('.p-q');
      if (b) { e.preventDefault(); e.stopPropagation(); if (cur === b && pop) hide(); else show(b); return; }
      if (pop) hide();
    }, true);
    d.addEventListener('keydown', function(e){
      var b = e.target.closest && e.target.closest('.p-q');
      if (b && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.stopPropagation(); show(b); }
      if (e.key === 'Escape') hide();
    }, true);
    if (hoverable) {
      d.addEventListener('mouseover', function(e){ var b = e.target.closest && e.target.closest('.p-q'); if (b) show(b); });
      d.addEventListener('mouseout', function(e){ var b = e.target.closest && e.target.closest('.p-q'); if (b && !(e.relatedTarget && b.contains(e.relatedTarget))) hide(); });
    }
    w.addEventListener('scroll', hide, { passive: true });
    var tq = null; new w.MutationObserver(function(){ if (tq) return; tq = w.setTimeout(function(){ tq = null; try { attachQ(d); } catch (er) {} }, 60); }).observe(d.body, { childList: true, subtree: true });
    attachQ(d);
  }

  // ── 오늘의 언급 종목
  function mixBar(m){
    m = m || {}; var t = (m.buy || 0) + (m.watch || 0) + (m.sell || 0) + (m.etc || 0); if (!t) return '<span class="p-mix"></span>';
    var p = function(n){ return (n / t * 100).toFixed(1) + '%'; };
    return '<span class="p-mix" aria-label="구매 ' + (m.buy || 0) + ', 지켜보기 ' + (m.watch || 0) + ', 판매 ' + (m.sell || 0) + '">' + (m.buy ? '<i class="b" style="width:' + p(m.buy) + '"></i>' : '') + (m.watch ? '<i class="w" style="width:' + p(m.watch) + '"></i>' : '') + (m.sell ? '<i class="s" style="width:' + p(m.sell) + '"></i>' : '') + (m.etc ? '<i class="e" style="width:' + p(m.etc) + '"></i>' : '') + '</span>';
  }
  function rows(items, n){
    return items.slice(0, n).map(function(it){
      return '<button class="t2-row" data-a="pMention" data-v="' + esc(it.code) + '"><span class="t2-rk">' + it.rank + '</span><span class="t2-mid"><b>' + esc(it.name) + '</b><span>전문가 ' + it.n_ex + '명 · 글 ' + it.n_post + '개</span></span>' + mixBar(it.mix) + '</button>';
    }).join('');
  }
  var LEG = '<div class="p-lg"><span><i class="b"></i>구매</span><span><i class="w"></i>지켜보기</span><span><i class="s"></i>판매</span></div>';
  var DISC = '<p class="p-disc">전문가들이 공개 채널·방송에서 한 말을 세어 정리한 기록이에요. 투자 권유가 아니에요.</p>';
  function mentionsHome(){
    var M = X.mention; if (!M) return '';
    var items = M.items || [], isToday = M.day === M.today;
    // 평일 장 마감 정리(15:30 이후) 전에는 홈에서 아예 숨겨요
    if (M.weekday && !M.opened) return '';
    if (M.weekday && !M.opened) {
      var h = '<section class="t2-sec"><div class="t2-h" style="cursor:default">오늘의 언급 종목' + qBtn('오늘의 언급 종목') + '</div><div class="p-lock">' + IC.lock + '<b>장 마감 뒤 15:40에 정리돼요</b><span>장 중에는 따라 사기 신호처럼 보이지 않도록<br>공개하지 않아요</span></div>';
      if (M.day && items.length) h += '<div class="t2-h" style="cursor:default;font-size:1.0625rem;margin-top:.25rem">지난 정리<span class="p-day">' + dayLbl(M.day) + '</span></div>' + rows(items, 3) + LEG;
      return h + '</section>';
    }
    if (!M.day) return '';
    var head = '<div class="t2-h" style="cursor:default">' + (isToday ? '오늘의 언급 종목' : '최근 언급 종목') + qBtn('오늘의 언급 종목') + '<span class="p-day">' + dayLbl(M.day) + ' 마감</span></div>';
    if (!items.length) return '<section class="t2-sec">' + head + '<p class="t2-empty">' + (isToday ? '오늘' : '이날') + '은 정리할 전문가 언급이 없어요.<br>전문가 글이 모이면 장 마감 뒤에 여기서 보여 드릴게요.</p></section>';
    return '<section class="t2-sec">' + head +
      (M.summary && !(isToday && M.opened) ? '<div class="p-ai" style="margin:.5rem 0 .25rem"><div class="p-ai-h"><span class="p-badge' + (M.summary_by === 'ai' ? '' : ' auto') + '">' + (M.summary_by === 'ai' ? IC.spark + 'AI 한 줄' : '한 줄 정리') + '</span></div><p>' + esc(M.summary) + '</p></div>' : '') +
      rows(items, 5) + LEG + DISC + '</section>';
  }
  function screenMention(code){
    var M = X.mention || {}, it = (M.items || []).filter(function(x){ return x.code === code; })[0];
    if (!it) return '<main class="t2"><section class="t2-sec"><p class="t2-empty">이 종목의 언급 정리를 찾지 못했어요.</p></section></main>';
    var m = it.mix || {};
    var says = (it.says || []).map(function(s){
      var px = [];
      if (s.buy) px.push('구매 ' + wonS(s.buy)); if (s.stop) px.push('손해 막는 ' + wonS(s.stop)); if (s.sell) px.push('판매 ' + wonS(s.sell));
      return '<div class="p-tl ' + esc(s.t) + '"><i></i><small>' + hm(s.at) + ' · <b style="color:var(--ink)">' + esc(s.xname) + '</b></small><b>' + esc(TL[s.t] || '조언') + (s.via === 'ai' ? '<span class="p-aitag">AI 분류 · 검수 전</span>' : '') + '</b>' +
        (px.length ? '<p>' + px.join(' · ') + '</p>' : '') + (s.text ? '<p>"' + esc(s.text) + '"' + (s.url ? ' <a href="' + esc(s.url) + '" target="_blank" rel="noopener noreferrer">원문</a>' : '') + '</p>' : (s.url ? '<p><a href="' + esc(s.url) + '" target="_blank" rel="noopener noreferrer">원문 보기</a></p>' : '')) + '</div>';
    }).join('');
    return '<main class="t2" style="padding-top:.25rem"><section class="t2-sec" style="padding-top:1.25rem">' +
      '<p style="font-size:.9375rem;color:var(--ink2)">' + dayLbl(M.day) + ' · ' + it.rank + '위 · 전문가 ' + it.n_ex + '명 · 글 ' + it.n_post + '개</p><h2 style="font-size:1.75rem;font-weight:800;letter-spacing:-.03em;margin-top:.1rem">' + esc(it.name) + '</h2>' +
      '<div class="p-kv"><div><span>구매 의견</span><b class="up">' + (m.buy || 0) + '명</b></div><div><span>지켜보기</span><b>' + (m.watch || 0) + '명</b></div><div><span>판매</span><b class="down">' + (m.sell || 0) + '명</b></div></div>' +
      '<p class="t2-basis2" style="padding:.25rem 0 .75rem">전문가마다 이날 마지막으로 한 말 기준이에요</p>' + (window.__pW ? oneCard(stockLine(window.__pW, code), 'stock', code) : '') + '</section>' +
      '<section class="t2-sec"><div class="t2-h" style="cursor:default">전문가별 한 말</div>' + says + '<p class="p-disc">"AI 분류"는 공개 채널 글을 AI가 읽고 나눈 거예요. 운영자 검수 전이라 원문을 꼭 함께 확인해 주세요.</p></section>' +
      (window.__pW && window.__pW.STOCKS && window.__pW.STOCKS[code] ? '<button class="p-go" data-a="stock" data-v="' + esc(code) + '"><span>종목 전체 기록 보기</span>' + IC.chev + '</button>' : '<a class="p-go" style="text-decoration:none" href="https://finance.naver.com/item/main.naver?code=' + esc(code) + '" target="_blank" rel="noopener noreferrer"><span>네이버 증권에서 보기</span>' + IC.chev + '</a>') +
      '<p class="t2-basis">공개된 말을 모아 정리했어요 · 투자 권유가 아니에요</p></main>';
  }

  // ── 표로 보기
  function tableRows(w, f){
    if (f.t === 'watch') f.t = 'all';
    var out = [], from = f.days ? new Date(Date.now() - f.days * 864e5 + 9 * 3600e3).toISOString().slice(0, 10) : '';
    w.LEADINGS.forEach(function(Lx){
      if (f.ex && Lx.expert !== f.ex) return;
      var a; try { a = w.analyze(Lx); } catch (e) { return; }
      if (a.status === 'watch') return;   // (11/24) 지켜보기(관망)만 있는 종목은 빼요 — 구매·판매 기록이 있는 종목만
      var x = w.expertById(Lx.expert) || {}, st = w.STOCKS[Lx.stock] || {};
      a.steps.forEach(function(s){
        var e = s.e; if (!TL[e.t] || e.t === 'news' || e.t === 'watch') return;
        if (f.t && f.t !== 'all' && e.t !== f.t) return;
        if (from && String(e.at).slice(0, 10) < from) return;
        out.push({ lid: Lx.id, at: e.at, ex: x.name || Lx.expert, exId: Lx.expert, code: Lx.stock, name: st.name || Lx.stock, t: e.t, buy: e.buy, target: e.target, stop: e.stop, sell: e.sell, ret: e.t === 'sell' ? s.ret : null,
          status: a.status, text: e.text || '', src: e.src || e.kind || '', url: e.url || '' });
      });
    });
    return out.sort(function(p, r){ return p.at < r.at ? 1 : p.at > r.at ? -1 : 0; });
  }
  function resultCell(r){
    if (r.t === 'sell') return '<span class="' + tone(r.ret) + '">' + pctS(r.ret) + '</span>';
    if (r.status === 'done') return '<span class="mut">끝남</span>';
    if (r.status === 'holding') return '<span class="mut">진행 중</span>';
    return '<span class="mut">-</span>';
  }
  function mainPrice(r){ return r.t === 'sell' ? r.sell : r.t === 'revise' ? (r.target || r.buy || r.stop) : r.buy; }
  function dt(at){ var s = String(at || ''); return (+s.slice(5, 7)) + '.' + s.slice(8, 10); }
  function screenTable(w){
    var S = w.S, f = S.ptf = S.ptf || { ex: '', days: 30, t: 'all' };
    var R = tableRows(w, f), wide = false;
    var exs = w.EXPERTS.filter(function(x){ return w.LEADINGS.some(function(l){ return l.expert === x.id; }); });
    var exSel = '<select data-pt="ex" aria-label="전문가"><option value="">전체 전문가</option>' + exs.map(function(x){ return '<option value="' + esc(x.id) + '"' + (f.ex === x.id ? ' selected' : '') + '>' + esc(x.name) + ' ' + esc(w.xTitle ? w.xTitle(x) : '자문역') + '</option>'; }).join('') + '</select>';
    var daySel = '<select data-pt="days" aria-label="기간">' + [[30, '최근 30일'], [90, '최근 90일'], [0, '전체 기간']].map(function(d){ return '<option value="' + d[0] + '"' + (+f.days === d[0] ? ' selected' : '') + '>' + d[1] + '</option>'; }).join('') + '</select>';
    var types = [['all', '전체'], ['buy', '구매'], ['sell', '판매'], ['revise', '가격 변경'], ['strategy', '조언']];
    var sells = R.filter(function(r){ return r.t === 'sell' && r.ret != null; }), avg = sells.length ? sells.reduce(function(s, r){ return s + r.ret; }, 0) / sells.length : null;
    if (!wide) {
      var h = '<main class="t2" style="padding-top:.25rem">' + (wideTop() ? '<button class="p-go" data-a="pSheet"><span>' + IC.grid + '넓은 화면 스프레드시트로 보기</span>' + IC.chev + '</button>' : '') + '<div class="p-tbar"><div class="p-tsel">' + exSel + daySel + '</div><div class="p-tchips" role="group" aria-label="구분">' +
        types.map(function(t){ return '<button data-a="pTblT" data-v="' + t[0] + '" aria-pressed="' + (f.t === t[0]) + '">' + t[1] + '</button>'; }).join('') + '</div></div>';
      if (!R.length) return h + '<section class="t2-sec"><p class="t2-empty">이 조건에 맞는 기록이 없어요.</p></section></main>';
      h += '<div class="p-twrap"><table class="p-tbl"><thead><tr><th>날짜</th><th>전문가</th><th>종목</th><th>구분</th><th class="n">가격</th><th class="n">결과</th><th class="n">목표</th><th class="n">손해 막는</th><th>출처</th></tr></thead><tbody>' +
        R.slice(0, 300).map(function(r){
          return '<tr data-a="toLeading" data-v="' + esc(r.lid) + '"><td>' + dt(r.at) + '</td><td><b>' + esc(String(r.ex).replace(/ (대표|위원)$/, '')) + '</b></td><td>' + esc(r.name) + '</td><td class="' + (r.t === 'buy' ? 'up' : r.t === 'sell' ? 'down' : '') + '">' + TL[r.t] + '</td>' +
            '<td class="n">' + wonS(mainPrice(r)) + '</td><td class="n">' + resultCell(r) + '</td><td class="n">' + wonS(r.target) + '</td><td class="n">' + wonS(r.stop) + '</td><td>' + (r.url ? '<a href="' + esc(r.url) + '" target="_blank" rel="noopener noreferrer">' + esc(r.src || '원문') + '</a>' : esc(r.src)) + '</td></tr>';
        }).join('') + '</tbody></table></div><p class="p-tnote">' + R.length + '건' + (avg != null ? ' · 판매 ' + sells.length + '건 평균 ' + pctS(avg) : '') + ' · 표를 옆으로 밀면 목표·손해 막는 가격·출처가 더 있어요</p>';
      return h + '<p class="t2-basis">전문가가 말한 가격 기준이에요 · 투자 권유가 아니에요</p></main>';
    }
    return '';
  }
  // PC: 사이트 화면 전체를 쓰는 스프레드시트
  function wideTop(){ return window.innerWidth >= 960; }
  function sheetHTML(w){
    var f = w.S.ptf = w.S.ptf || { ex: '', days: 30, t: 'all' };
    var R = tableRows(w, f);
    var exs = w.EXPERTS.filter(function(x){ return w.LEADINGS.some(function(l){ return l.expert === x.id; }); });
    var exSel = '<select data-pt="ex" aria-label="전문가"><option value="">전체 전문가</option>' + exs.map(function(x){ return '<option value="' + esc(x.id) + '"' + (f.ex === x.id ? ' selected' : '') + '>' + esc(x.name) + ' ' + esc(w.xTitle ? w.xTitle(x) : '자문역') + '</option>'; }).join('') + '</select>';
    var daySel = '<select data-pt="days" aria-label="기간">' + [[30, '최근 30일'], [90, '최근 90일'], [0, '전체 기간']].map(function(d){ return '<option value="' + d[0] + '"' + (+f.days === d[0] ? ' selected' : '') + '>' + d[1] + '</option>'; }).join('') + '</select>';
    var types = [['all', '전체'], ['buy', '구매'], ['sell', '판매'], ['revise', '가격 변경'], ['strategy', '조언']];
    var sells = R.filter(function(r){ return r.t === 'sell' && r.ret != null; }), avg = sells.length ? sells.reduce(function(s2, r){ return s2 + r.ret; }, 0) / sells.length : null;
    var cols = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'];
    var body = R.slice(0, 500).map(function(r, i){
      return '<tr data-row="' + i + '"><td class="rn">' + (i + 2) + '</td><td>' + esc(String(r.at).slice(5, 16).replace('T', ' ').replace('-', '.')) + '</td><td><b>' + esc(r.ex) + '</b></td><td>' + esc(r.name) + '</td>' +
        '<td class="' + (r.t === 'buy' ? 'up' : r.t === 'sell' ? 'down' : '') + '">' + TL[r.t] + '</td><td class="n">' + wonS(r.buy) + '</td><td class="n">' + wonS(r.target) + '</td><td class="n">' + wonS(r.stop) + '</td>' +
        '<td class="n">' + (r.t === 'sell' ? resultCell(r) + ' <span class="mut">(' + wonS(r.sell) + ')</span>' : resultCell(r)) + '</td><td>' + (r.url ? '<a href="' + esc(r.url) + '" target="_blank" rel="noopener noreferrer">' + esc(r.src || '원문') + '</a>' : esc(r.src)) + '</td></tr>';
    }).join('');
    X.tbl = R;
    return '<div class="p-ss"><div class="p-ss-tool"><b style="margin-right:.5rem;font-size:1rem">전체 방송 기록 · 표로 보기</b>' + exSel + daySel +
      '<select data-pt="t" aria-label="구분">' + types.map(function(t){ return '<option value="' + t[0] + '"' + (f.t === t[0] ? ' selected' : '') + '>구분: ' + t[1] + '</option>'; }).join('') + '</select>' +
      '<span class="sp"></span><button class="p-sumbtn" data-sw="close" style="background:var(--raise);color:var(--ink)">카드 화면으로</button></div>' +
      '<div class="p-ss-fx"><span class="cell" id="p-cell">C2</span><span class="fx">fx</span><span class="txt" id="p-fx">' + (R[0] ? esc(R[0].name + ' · ' + R[0].ex + (R[0].text ? ' "' + R[0].text + '"' : '')) : '이 조건에 맞는 기록이 없어요') + '</span></div>' +
      '<div class="p-ss-grid"><table><thead><tr><th style="width:2.5rem"></th>' + cols.map(function(c){ return '<th>' + c + '</th>'; }).join('') + '</tr></thead><tbody>' +
      '<tr class="hd"><td class="rn">1</td><td>날짜</td><td>전문가</td><td>종목</td><td>구분</td><td class="n">구매 가격</td><td class="n">목표 가격</td><td class="n">손해 막는 가격</td><td class="n">결과</td><td>출처</td></tr>' + body +
      '<tr class="hd"><td class="rn">' + (Math.min(R.length, 500) + 2) + '</td><td>합계 · 평균</td><td>' + R.length + '건</td><td></td><td></td><td></td><td></td><td></td><td class="n">' + (avg != null ? '판매 ' + sells.length + '건 평균 ' + pctS(avg) : '-') + '</td><td></td></tr>' +
      '</tbody></table></div><div class="p-ss-tabs"><button class="on">전문가 기록</button><button data-sw-go="rank">성적표</button><button data-sw-go="home">오늘의 언급</button><button data-sw-go="watch">관심 종목</button></div></div>' +
      '<p class="p-tnote" style="text-align:center">전문가가 말한 가격 기준이에요 · 투자 권유가 아니에요 · 칸을 누르면 위쪽 fx 줄에 전문가가 한 말이 보여요</p>';
  }
  var SW_CSS = '#p-sw{position:fixed;inset:0;z-index:150;background:var(--bg);color:var(--ink);font-family:var(--f-ui);display:flex;flex-direction:column;padding:16px 24px 12px}' +
    '#p-sw .p-ss{flex:1;min-height:0;display:flex;flex-direction:column;max-width:1500px;width:100%;margin:0 auto}#p-sw .p-ss-grid{flex:1;max-height:none}';
  function openSheetWin(w){
    var d = document, old = d.getElementById('p-sw'); if (old) old.remove();
    if (!d.getElementById('p-css-top')) { var st = d.createElement('style'); st.id = 'p-css-top'; st.textContent = CSS + '\n' + SW_CSS; d.head.appendChild(st); }
    var box = d.createElement('div'); box.id = 'p-sw'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', '전체 방송 기록 표');
    var draw = function(){ box.innerHTML = sheetHTML(w); };
    draw(); d.body.appendChild(box); d.body.style.overflow = 'hidden';
    var close = function(){ box.remove(); d.body.style.overflow = ''; d.removeEventListener('keydown', esc2); };
    var esc2 = function(e){ if (e.key === 'Escape') close(); };
    d.addEventListener('keydown', esc2);
    box.addEventListener('change', function(ev){ var s2 = ev.target.closest && ev.target.closest('[data-pt]'); if (!s2) return; var k = s2.getAttribute('data-pt'); w.S.ptf[k] = k === 'days' ? +s2.value : s2.value; draw(); });
    box.addEventListener('click', function(ev){
      var b = ev.target.closest && ev.target.closest('[data-sw],[data-sw-go]');
      if (b) { close(); var g = b.getAttribute('data-sw-go'); if (g === 'rank') { w.S.stack = [{ t: 'rank' }]; w.render(); } else if (g === 'home' || g === 'watch') { w.S.stack = []; w.S.tab = g; w.render(); } return; }
      var td = ev.target.closest && ev.target.closest('tbody tr[data-row] td');
      if (td && !ev.target.closest('a')) {
        var tr = td.parentNode, i = +tr.getAttribute('data-row'), r = (X.tbl || [])[i]; if (!r) return;
        Array.prototype.forEach.call(box.querySelectorAll('.cur,tr.sel'), function(x){ x.classList.remove('cur'); x.classList.remove('sel'); });
        td.classList.add('cur'); tr.classList.add('sel');
        var col = 'ABCDEFGHIJ'.charAt(Math.max(0, Array.prototype.indexOf.call(tr.children, td) - 1));
        box.querySelector('#p-cell').textContent = col + (i + 2);
        box.querySelector('#p-fx').textContent = r.name + ' · ' + r.ex + ' · ' + TL[r.t] + (r.text ? ' "' + r.text + '"' : '');
      }
    });
  }

  // ── 성적표 카드
  function cardData(w, id){
    var x = w.expertById(id), st = w.expertStats(id);
    var done = st.list.filter(function(a){ return a.status === 'done'; }).sort(function(a, b){ return a.endAt < b.endAt ? 1 : -1; });
    var last = done.slice(0, 10).reverse();
    var STY = { day: '단타', swing: '스윙', long: '중장기' };
    return { name: x.name, style: STY[x.style] || '', total: st.doneCount, active: st.active, full: st.doneCount >= 10,
      wins: last.filter(function(a){ return a.ret > 0; }).length, dots: last.map(function(a){ return a.ret > 0; }), avg: done.length ? done.reduce(function(s, a){ return s + a.ret; }, 0) / done.length : null, today: w.DATA_TODAY || '' };
  }
  function drawCard(d, cv){
    var c = cv.getContext('2d'), W = 1080, F = '"Pretendard Variable",Pretendard,"Apple SD Gothic Neo","Noto Sans KR",sans-serif';
    cv.width = W; cv.height = W;
    var g = c.createLinearGradient(0, 0, W, W); g.addColorStop(0, '#4E3FE8'); g.addColorStop(1, '#8A5CF6'); c.fillStyle = g; c.fillRect(0, 0, W, W);
    c.globalAlpha = .08; c.fillStyle = '#fff'; c.beginPath(); c.arc(W - 120, 140, 260, 0, Math.PI * 2); c.fill(); c.globalAlpha = 1;
    function rr(x, y, w2, h, r){ c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w2, y, x + w2, y + h, r); c.arcTo(x + w2, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w2, y, r); c.closePath(); }
    c.fillStyle = '#fff'; rr(80, 80, 64, 64, 18); c.fill(); c.fillStyle = '#003672';
    [[96, 20], [109, 34], [122, 46]].forEach(function(b){ rr(b[0], 128 - b[1], 10, b[1], 4); c.fill(); });
    c.fillStyle = 'rgba(255,255,255,.92)'; c.font = '700 40px ' + F; c.textBaseline = 'middle'; c.fillText('리딩노트 성적표', 166, 113);
    c.textBaseline = 'alphabetic'; c.fillStyle = '#fff';
    var nm = d.name, fs = 92; c.font = '800 ' + fs + 'px ' + F; while (c.measureText(nm).width > W - 160 && fs > 50) { fs -= 4; c.font = '800 ' + fs + 'px ' + F; }
    c.fillText(nm, 80, 300);
    c.fillStyle = 'rgba(255,255,255,.78)'; c.font = '600 40px ' + F;
    c.fillText((d.style ? d.style + ' 매매 · ' : '') + (d.full ? '최근 끝난 기록 10건' : '공개 방송 기록 모아보기'), 80, 370);
    if (d.full) {
      d.dots.forEach(function(h, i){ var cx = 104 + i * 74, cy = 470; c.beginPath(); c.arc(cx, cy, 24, 0, Math.PI * 2); if (h) { c.fillStyle = '#FFE27A'; c.fill(); } else { c.lineWidth = 6; c.strokeStyle = 'rgba(255,255,255,.75)'; c.stroke(); } });
      c.font = '800 96px ' + F; c.fillStyle = '#fff'; var a1 = '10건 중 ', a2 = d.wins + '건', a3 = ' 수익';
      var x0 = 80; c.fillText(a1, x0, 640); x0 += c.measureText(a1).width; c.fillStyle = '#FFE27A'; c.fillText(a2, x0, 640); x0 += c.measureText(a2).width; c.fillStyle = '#fff'; c.fillText(a3, x0, 640);
      c.font = '600 40px ' + F; c.fillStyle = 'rgba(255,255,255,.85)'; c.fillText('판매까지 끝난 기록 ' + d.total + '건 평균 수익률 ' + pctS(d.avg), 80, 720);
    } else {
      c.font = '800 88px ' + F; c.fillStyle = '#fff'; c.fillText('끝난 기록 ' + d.total + '건', 80, 560); c.fillText('리딩 중 ' + d.active + '건', 80, 670);
      c.font = '600 38px ' + F; c.fillStyle = 'rgba(255,255,255,.8)'; c.fillText('성적은 끝난 기록이 10건을 넘으면 보여 드려요', 80, 750);
    }
    c.fillStyle = 'rgba(255,255,255,.16)'; c.fillRect(80, 860, W - 160, 2);
    c.font = '600 34px ' + F; c.fillStyle = 'rgba(255,255,255,.9)'; c.fillText('리딩노트에서 날짜별 기록 보기', 80, 930);
    c.textAlign = 'right'; c.fillStyle = 'rgba(255,255,255,.7)'; c.fillText((d.today || '').replace(/-/g, '.') + ' 기준', W - 80, 930);
    c.font = '500 26px ' + F; c.fillStyle = 'rgba(255,255,255,.6)'; c.fillText('전문가가 공개한 가격 기준 · 투자 권유가 아니에요', W - 80, 990); c.textAlign = 'left';
  }
  function openCard(w, d, id){
    closeSheet(d);
    var cd = cardData(w, id), cv = d.createElement('canvas');
    var lnk = link('x-' + id), line = cd.full ? '최근 끝난 기록 10건 중 ' + cd.wins + '건 수익' : '끝난 기록 ' + cd.total + '건 · 리딩 중 ' + cd.active + '건';
    var text = '[리딩노트] ' + cd.name + ' 방송 기록\n' + line + '\n날짜별 기록 보기 ▶ ' + lnk;
    var canShare = !!(w.navigator.share);
    var sc = d.createElement('div'); sc.className = 'p-scrim'; sc.id = 'p-scrim';
    sc.innerHTML = '<div class="p-sheet" role="dialog" aria-modal="true" aria-label="성적표 카드 공유"><div class="p-grab"></div><div class="p-sh"><b>이 성적표를 보내 볼까요?</b><button data-p="close" aria-label="닫기">' + IC.x + '</button></div>' +
      '<img class="p-prev" alt="' + esc(cd.name + ' 성적표 카드: ' + line) + '"><div class="p-row3">' +
      (canShare ? '<button class="p-b2 main" data-p="share">' + IC.share + '카톡 등으로 보내기</button>' : '') +
      '<button class="p-b2' + (canShare ? '' : ' main') + '" data-p="save">' + IC.down + '이미지 저장</button><button class="p-b2" data-p="copy">' + IC.link + '링크 복사</button></div>' +
      '<p class="p-note">받은 분은 가입 없이 링크로 바로 기록을 볼 수 있어요</p></div>';
    d.body.appendChild(sc); d.body.style.overflow = 'hidden';
    var fontReady = d.fonts && d.fonts.load ? Promise.race([d.fonts.load('800 60px "Pretendard Variable"'), new Promise(function(r){ setTimeout(r, 1200); })]) : Promise.resolve();
    var blobP = fontReady.then(function(){ drawCard(cd, cv); sc.querySelector('.p-prev').src = cv.toDataURL('image/png'); return new Promise(function(r){ try { cv.toBlob(r, 'image/png'); } catch (e) { r(null); } }); });
    sc.addEventListener('click', function(ev){
      if (ev.target === sc) return closeSheet(d);
      var b = ev.target.closest && ev.target.closest('[data-p]'); if (!b) return;
      var a = b.getAttribute('data-p');
      if (a === 'close') return closeSheet(d);
      if (a === 'copy') { try { w.copyOut(text, '문구와 링크를 복사했어요. 카카오톡에 붙여 넣으세요'); } catch (e) {} return; }
      blobP.then(function(blob){
        var fname = 'leadingnote-card-' + String(id).replace(/[^A-Za-z0-9_-]/g, '') + '.png';
        if (a === 'save') { var u = blob ? w.URL.createObjectURL(blob) : cv.toDataURL('image/png'), l = d.createElement('a'); l.href = u; l.download = fname; d.body.appendChild(l); l.click(); l.remove(); try { w.toast('이미지를 저장했어요'); } catch (e) {} return; }
        if (a === 'share') {
          var file = null; try { file = blob ? new w.File([blob], fname, { type: 'image/png' }) : null; } catch (e) {}
          var data = { title: cd.name + ' 방송 기록', text: text };
          if (file && w.navigator.canShare && w.navigator.canShare({ files: [file] })) data.files = [file]; else data.url = lnk;
          w.navigator.share(data).catch(function(){});
        }
      });
    });
  }
  function closeSheet(d){ var s = d.getElementById('p-scrim'); if (s) { s.remove(); d.body.style.overflow = ''; } }

  // ── 이야기방 요약
  function sumBar(room){
    var r = X.talk[room], box = '';
    if (r && r.busy) box = '<div class="p-sumbox">요약하는 중이에요…</div>';
    else if (r && r.err) box = '<div class="p-sumbox">' + esc(r.err) + '</div>';
    else if (r && r.few) box = '<div class="p-sumbox">아직 요약할 만큼 대화가 없어요 (최근 6시간 ' + r.n + '개)</div>';
    else if (r && r.body) box = '<div class="p-sumbox"><button class="p-x" data-psum-x="' + esc(room) + '">접기</button>' + (r.line ? '<b class="p-sl">' + esc(r.line) + '</b>' : '') + esc(r.body) + '<small>' + (r.by === 'ai' ? 'AI 요약' : '자동 정리') + ' · 최근 6시간 대화 ' + ((r.facts || {}).n || '') + '개 기준 · ' + hm(r.made_at) + ' · 회원 대화를 정리한 것으로 투자 권유가 아니에요</small></div>';
    return '<div class="p-sumbar"><button class="p-sumbtn" data-psum="' + esc(room) + '">' + IC.spark + (r && r.body ? '요약 다시 보기' : '놓친 대화 요약') + '</button>' + box + '</div>';
  }
  function runSum(room){
    var c = sb(); if (!c) return;
    X.talk[room] = { busy: true }; redraw();
    q(c.functions.invoke('talk-summary', { body: { room: room } })).then(function(r){
      if (r.error || !r.data || !r.data.ok) X.talk[room] = { err: '지금은 요약을 만들 수 없어요. 잠시 뒤 다시 눌러 주세요' };
      else X.talk[room] = r.data;
      redraw();
    });
  }

  // ── 리딩 모음에 붙이기
  function patchLn(w, d){
    if (w.__p || !w.__t2 || !d.__lnLive || !w.A || !w.S || !w.P) return false;
    w.__p = true; window.__pW = w; if (X.xt) w.XT = X.xt;
    var A = w.A, S = w.S, P = w.P;
    var st = d.createElement('style'); st.id = 'p-css'; st.textContent = CSS; d.head.appendChild(st);
    try { w.VIEW_TITLE.ptable = '전체 방송 기록'; w.VIEW_TITLE.pmention = '오늘의 언급 종목'; w.VIEW_TITLE.pbc = '방송 속 고수 종목'; w.VIEW_TITLE.pbcall = '지난 방송 모아 보기'; } catch (e) {}
    // 공유 링크: 예전 임시 주소 대신 이 사이트 주소
    w.linkOf = function(tok){ return link(tok); };
    var guest = function(){ return P.member ? '' : '<div class="p-guest"><span>가입하면 지난 회차 종목도 볼 수 있어요</span><button data-a="join">3초 가입</button></div>'; };
    var joinCard = function(){ return P.member ? '' : '<div class="p-join"><b>이 전문가가 새 기록을 하면 알려 드릴까요?</b><span>관심 전문가 · 관심종목 · 이야기 남기기만 가입이 필요해요</span><button class="p-btn" data-a="join">카카오로 3초 가입</button></div>'; };
    // (11/22) 화면 자리(LN.slot)에 등록해요. 예전에는 다 그린 화면 글자에서 '<nav class="t2-sc4"' 같은 표시를 찾아 끼웠어요.
    var LN = w.LN;
    // 홈 순서: 오늘의 5줄 → 바로가기 → 방송 속 고수종목 → 삼전닉스 인사 → 한 줄 요약 → 언급 종목 → 데이터로 본 종목 → … → 표로 보기
    LN.slot('home.top', function(cx){ var b = briefHome(); cx.brief = b.indexOf('class="p-5l"') > -1; return b; }, { id: 'plus.brief', order: 10 });
    LN.slot('home.afterNav', function(){ return bcHome(); }, { id: 'plus.bc', order: 10 });
    LN.slot('home.afterHero', function(){ var hl = homeLine(w); return hl ? oneCard(hl, null, null, 'hm') : ''; }, { id: 'plus.one', order: 10 });
    LN.slot('home.afterHero', function(){ return mentionsHome(); }, { id: 'plus.mention', order: 20 });
    LN.slot('home.afterHero', function(){ return rankHome(w); }, { id: 'plus.rank', order: 30 });
    LN.slot('home.beforeBasis', function(){ return '<button class="p-go" data-a="pTable"><span>' + IC.grid + '전체 방송 기록 · 표로 보기</span>' + IC.chev + '</button>'; }, { id: 'plus.table', order: 10 });
    // 전문가: 가입 안내(맨 위) · 한 줄 요약(성적 칸 위) · 방송 기록 + 알림 안내(맺음말 위)
    LN.slot('expert.top', function(){ return guest(); }, { id: 'plus.guest', order: 10 });
    LN.slot('expert.beforeStats', function(id){ return oneCard(expertLine(w, id), 'expert', id); }, { id: 'plus.one', order: 10 });
    LN.slot('expert.beforeBasis', function(id){ return expertBc(w, id) + joinCard(); }, { id: 'plus.bc', order: 10 });
    // 종목: 가입 안내(맨 위) · 의견 흐름 한 줄(첫 칸 아래, ln-home 차트 다음) · 이야기방 요약(이야기방 제목 아래, ln-edge 질문 다음)
    LN.slot('stock.top', function(){ return P.member ? '' : '<div class="gx" style="padding-top:.5rem">' + guest() + '</div>'; }, { id: 'plus.guest', order: 10 });
    LN.slot('stock.afterHead', function(id){ var L1 = stockLine(w, id); return L1 ? '<section class="screen gx" style="padding-top:.75rem;padding-bottom:0">' + oneCard(L1, 'stock', id) + '</section>' : ''; }, { id: 'plus.one', order: 20 });
    LN.slot('stock.talk.top', function(id){ return sumBar('s:' + id); }, { id: 'plus.sum', order: 20 });
    // 기록 하나하나: 펼치면 맨 위에 한 줄
    var oSum = w.summaryHTML;
    w.summaryHTML = function(a){ var t = ''; try { t = leadLine(a); } catch (e) {} return (t ? '<p class="p-lline">' + esc(t) + '</p>' : '') + oSum.apply(this, arguments); };
    // 전문가 목록: 태그 대신 한 줄 요약
    LN.slot('xrow.sub', function(o){ var L1 = null; try { L1 = o.x.live ? null : expertLine(w, o.x.id); } catch (e) {} return L1 && L1.t ? '<span class="xr-s p-xl">' + esc(L1.t) + '</span>' : null; }, { id: 'plus.line' });
    // 새 화면: 표로 보기 · 언급 종목 자세히
    var oXs = w.screenExperts;
    w.screenExperts = function(){
      var v = w.view();
      if (v && v.t === 'ptable') return screenTable(w);
      if (v && v.t === 'pmention') return screenMention(v.id);
      if (v && v.t === 'pbc') return screenBc(v.id);
      if (v && v.t === 'pbcall') return screenBcAll(w);
      return oXs.apply(this, arguments);
    };
    var top0 = function(){ try { w.scrollTo(0, 0); } catch (e) {} };
    A.pTable = function(v){ if (v) { S.ptf = { ex: v, days: 0, t: 'all' }; } if (wideTop()) { openSheetWin(w); return; } w.pushView('ptable', v || ''); w.render(); top0(); };
    A.pSheet = function(){ openSheetWin(w); };
    A.pTblT = function(v){ S.ptf = S.ptf || { ex: '', days: 30, t: 'all' }; S.ptf.t = v; w.render(); };
    A.pMention = function(v){ w.pushView('pmention', v); w.render(); top0(); };
    A.pBc = function(v){ w.pushView('pbc', v); w.render(); top0(); };
    A.pBcAll = function(){ w.pushView('pbcall', ''); w.render(); top0(); };
    A.pBcAllPg = function(v){ S.pba = S.pba || { pg: '', ex: '' }; S.pba.pg = v || ''; w.render(); };
    A.pBcFollow = function(v){
      var x = w.expertById(v); if (!x) return;
      try { if (w.isFollow(v)) { w.toast(nameOnly(x.name) + ' 님을 이미 받고 있어요'); return; } } catch (e) {}
      if (w.needMember(nameOnly(x.name) + ' 님의 방송 정리를 받아 보려면 무료 가입이 필요해요 (카카오로 3초)', { a: 'follow', v: v })) return;
      A.follow(v);
    };
    // 1분마다 시간 확인: 예고 → 방송 중 → 방송 끝 순서가 바뀌면 홈을 다시 그려요
    setInterval(function(){ try { if (!X.bc || w.view() || S.tab !== 'home') return; var sg = bcSig(bcSlots(X.bc, nowK())); if (sg !== X.bcSig) w.render(); } catch (e) {} }, 60000);
    // 1분마다: 평일 아침 7:30~9:30, 오늘 5줄이 아직이면 5분마다 새로 나왔는지 봐요
    setInterval(function(){ try {
      var now = nowK(), hm = hmK(now), B = X.brief;
      if (hm >= BRIEF_AT && hm < '09:30' && wdOf(ymdOf(now)) <= 5 && !(B && B.cur && B.cur.day === ymdOf(now))) refreshBrief();
      if (w.view() || S.tab !== 'home') return; if (briefSig() !== X.briefSig) w.render();
    } catch (e) {} }, 60000);
    A.pCard = function(v){ openCard(w, d, v); };
    A.pRk = function(v){ X.rkTab = v; w.render(); };
    try { bindQ(w, d); } catch (e) {}
    d.addEventListener('change', function(ev){
      var sa = ev.target.closest && ev.target.closest('[data-pba]'); if (sa) { S.pba = S.pba || { pg: '', ex: '' }; S.pba.ex = sa.value; w.render(); return; }
      var s = ev.target.closest && ev.target.closest('[data-pt]'); if (!s) return;
      S.ptf = S.ptf || { ex: '', days: 30, t: 'all' }; var k = s.getAttribute('data-pt');
      S.ptf[k] = k === 'days' ? +s.value : s.value; w.render();
    });
    d.addEventListener('click', function(ev){
      var x = ev.target.closest && ev.target.closest('[data-psum-x]');
      if (x) { ev.preventDefault(); ev.stopPropagation(); X.talk[x.getAttribute('data-psum-x')] = null; redraw(); return; }
      var b = ev.target.closest && ev.target.closest('[data-psum]');
      if (b) { ev.preventDefault(); ev.stopPropagation(); runSum(b.getAttribute('data-psum')); return; }
    }, true);
    // 링크로 들어온 기록(r-)도 바로 열기
    var ogo = w.__site.go;
    w.__site.go = function(r){
      if (r && r.slice(0, 2) === 'r-') { try { if (w.parseShare(r)) { S.stack = [{ t: 'share', id: r }]; S.sheet = null; S.tab = 'home'; w.render(); top0(); return; } } catch (e) {} }
      if (r === 'tbl') { S.stack = [{ t: 'ptable', id: '' }]; S.tab = 'home'; w.render(); top0(); return; }
      return ogo.apply(this, arguments);
    };
    try { w.render(); } catch (e) { try { console.log('[리딩노트 더하기] 그리기 실패', e); } catch (x) {} }
    return true;
  }

  // ── 커뮤니티 실시간 토론에 요약 버튼
  function patchCm(w, d){
    if (w.__p || !w.viewChat || !w.AG || !w.render) return;
    w.__p = true;
    var st = d.createElement('style'); st.id = 'p-css'; st.textContent = CSS + '\n.pin .p-sumbar{margin:.1rem 0 0;gap:.4rem}.pin .p-sumbox{max-height:9.5rem;overflow:auto;font-size:.875rem}.p-sumbox .p-x{float:right;border:0;background:none;color:var(--ink2);font:inherit;font-size:.8125rem;font-weight:700;cursor:pointer;padding:0 0 0 .5rem}'; d.head.appendChild(st);
    var o = w.viewChat;
    // 위에 붙어 있는 토론 제목 칸(.pin) 안에 넣어서, 대화를 내려 봐도 늘 보이게
    w.viewChat = function(){ var h = o.apply(this, arguments), k = '</div><div class="chat" id="chat-list">'; return h.indexOf(k) > -1 ? h.replace(k, sumBar('cm:' + w.AG.id) + k) : h.replace('<div class="chat" id="chat-list">', sumBar('cm:' + w.AG.id) + '<div class="chat" id="chat-list">'); };
    d.addEventListener('click', function(ev){
      var x = ev.target.closest && ev.target.closest('[data-psum-x]'); if (x) { ev.preventDefault(); ev.stopPropagation(); X.talk[x.getAttribute('data-psum-x')] = null; redraw(); return; }
      var b = ev.target.closest && ev.target.closest('[data-psum]'); if (!b) return; ev.preventDefault(); ev.stopPropagation(); runSum(b.getAttribute('data-psum')); }, true);
    try { w.render(); } catch (e) {}
  }

  function scan(){
    Array.prototype.forEach.call(document.querySelectorAll('iframe'), function(f){
      if (!f.__pLoad) { f.__pLoad = true; f.addEventListener('load', function(){ var n = 0, iv = setInterval(function(){ n++; scan(); var done = n > 100; try { var w2 = f.contentWindow; done = done || !!(w2 && w2.__p); } catch (e) { done = true; } if (done) clearInterval(iv); }, 150); }); }
      var w, d; try { w = f.contentWindow; d = f.contentDocument; } catch (e) { return; }
      if (!w || !d || !d.head) return;
      if (/(^|\/)ln(\.html)?([?#]|$)/.test(d.URL || '')) patchLn(w, d);
      else if (/(^|\/)community(\.html)?([?#]|$)/.test(d.URL || '')) patchCm(w, d);
    });
  }
  var tick = setInterval(scan, 120); setTimeout(function(){ clearInterval(tick); }, 45000);
  new MutationObserver(scan).observe(document.documentElement, { childList: true, subtree: true });
  scan(); load();
})();
