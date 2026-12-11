-- ═══════════════════════════════════════════════════════════════════════════
-- 리딩노트 12/9 패치 · 서버 (Supabase SQL)  —  패치 대장 ⑤0 · ⑤1b · ⑥2 · ⑥4 · ⑥7 · ⑦0~⑦11 · ⑧0 · ⑧7 · ⑧8 · ④7-5
-- 원칙
--   1) 추가만 해요. 기존 함수(bc_feed · rec_feed · ln_px …)는 고치지 않고 감싸는 새 함수(bc_feed2 · rec_feed2)를 만들어요.
--   2) 화면이 새 함수를 먼저 부르고, 없으면 옛 함수로 돌아가요. 그래서 화면 파일을 먼저 올려도 깨지지 않아요.
--   3) 기존 함수의 공개 실행 권한 회수(맨 아래 9단계)는 새 화면이 배포되고 하루 뒤에 따로 실행해요.
-- 적용 전에 확인 (회사 쪽 Claude):
--   · select pg_get_function_result('public.bc_feed'::regproc), pg_get_function_result('public.rec_feed'::regproc);  → 둘 다 jsonb 이어야 해요
--   · 운영실 시세 스위치가 저장되는 곳: select pg_get_functiondef('public.ops_price_display'::regproc);  → 아래 ln_price_on() 의 키 이름을 맞춰요
--   · 회차 표 이름 · 열: bc_episodes(id, program_id, air_date, picks jsonb, experts jsonb, published, canceled, video_url) 가정이에요. 다르면 맞춰요
--   · is_admin() 이 있다고 가정해요 (운영실이 이미 써요)
-- 모든 시각은 서버 시각(now()) 기준이에요. 브라우저 시계는 믿지 않아요.
-- ═══════════════════════════════════════════════════════════════════════════

create extension if not exists pgcrypto with schema extensions;

begin;

-- ───────── 1) 표 ─────────
-- 오픈카톡방 (방마다 다른 입장권 링크 · 유출 추적)
create table if not exists public.ln_rooms (
  id text primary key, name text not null, sort int not null default 0, active boolean not null default true,
  created_at timestamptz not null default now()
);
-- 입장권 (⑦1): 회차 × 방 × 본방/재방. 토큰은 서버가 만든 임의 문자열이라 위조할 수 없어요 (서버 서명과 같은 효과)
create table if not exists public.ln_tickets (
  id bigserial primary key,
  token text not null unique,
  ep_id bigint not null,
  room_id text not null references public.ln_rooms(id),
  kind text not null default 'main' check (kind in ('main', 're')),
  until timestamptz not null,
  created_at timestamptz not null default now(),
  created_by uuid
);
create index if not exists ln_tickets_ep on public.ln_tickets (ep_id);
-- 입장권으로 들어온 기록 (방별 유입 · 만료 뒤 시도)
create table if not exists public.ln_ticket_hits (
  id bigserial primary key, ticket_id bigint not null references public.ln_tickets(id) on delete cascade,
  at timestamptz not null default now(), late boolean not null default false, uid uuid
);
create index if not exists ln_ticket_hits_t on public.ln_ticket_hits (ticket_id, at);
-- 들어온 날 (⑦5 도장 · ⑦11 지난 회차 열람): 회원 1명 하루 1줄
create table if not exists public.ln_visits (uid uuid not null, day date not null, primary key (uid, day));
-- 제한 명단 (⑦6): 전화번호는 해시로만, 화면엔 뒤 4자리만
create table if not exists public.ln_limits (
  id bigserial primary key, kind text not null check (kind in ('uid', 'phone')), value_hash text not null, shown text not null,
  memo text, check_needed boolean not null default false, created_at timestamptz not null default now(), unique (kind, value_hash)
);
-- 테마 사전 · 종목별 테마 (⑧7)
create table if not exists public.themes (id serial primary key, name text not null unique, sort int not null default 100, active boolean not null default true);
create table if not exists public.stock_themes (
  stock_code text not null, theme_id int not null references public.themes(id) on delete cascade,
  source text not null default 'ai' check (source in ('ai', 'ops')), status text not null default 'pending' check (status in ('pending', 'ok')),
  updated_at timestamptz not null default now(), primary key (stock_code, theme_id)
);
-- 방송 용어 사전 (⑥4)
create table if not exists public.ln_terms (
  id serial primary key, word text not null unique, cat text, one text, easy text, heard text, near text,
  status text not null default 'draft' check (status in ('draft', 'published')), updated_at timestamptz not null default now()
);
-- 내가 산 가격 서버 저장 (④7-5) — 처리방침 수집 항목에 「관심종목별 내가 산 가격(선택)」 추가 필요
create table if not exists public.user_buy_prices (
  uid uuid not null, stock_code text not null, price numeric not null check (price > 0), qty numeric, updated_at timestamptz not null default now(),
  primary key (uid, stock_code)
);
-- 뉴스 탭 맨 위 「장 시작 전 · 장 마감 후 브리핑」 (12/10) — 재료 뉴스를 모으는 평일 예약 작업이 같이 채워요
--   tiles : [{g:'미국 증시', n:'다우', v:'50,735.17', c:'-3.63', p:'-0.01', at:'12/9 현지'}]  (g = 묶음, n = 이름, v = 값, c = 전일 대비, p = 등락률 %, at = 기준)
--   sched : [{t:'22:30', where:'미국', txt:'11월 소비자물가지수(CPI) 발표', hot:true}]
--   slot  : 'pre' (장 시작 전, 아침 8시 전후) · 'post' (장 마감 후, 오후 4시 전후)
create table if not exists public.market_brief (
  d date not null, slot text not null default 'pre' check (slot in ('pre', 'post')),
  tiles jsonb not null default '[]', sched jsonb not null default '[]', src text, made_at timestamptz not null default now(),
  primary key (d, slot)
);
alter table public.market_brief enable row level security;
drop policy if exists market_brief_read on public.market_brief;
create policy market_brief_read on public.market_brief for select using (true);   -- 재료 뉴스처럼 누구나 읽기 · 쓰기는 예약 작업(service role)만
grant select on public.market_brief to anon, authenticated;

-- 재료 뉴스 기준 시각 (⑤1b): timestamptz 로 저장
alter table public.material_news add column if not exists made_at timestamptz default now();

-- 공개 읽기 / 쓰기 막기 (RLS)
alter table public.ln_rooms enable row level security;
alter table public.ln_tickets enable row level security;
alter table public.ln_ticket_hits enable row level security;
alter table public.ln_visits enable row level security;
alter table public.ln_limits enable row level security;
alter table public.themes enable row level security;
alter table public.stock_themes enable row level security;
alter table public.ln_terms enable row level security;
alter table public.user_buy_prices enable row level security;
-- 용어 사전: 게시된 것만 누구나 읽기
drop policy if exists ln_terms_read on public.ln_terms;
create policy ln_terms_read on public.ln_terms for select using (status = 'published');
-- 내가 산 가격: 본인 것만 (익명 로그인은 제외)
drop policy if exists ubp_own on public.user_buy_prices;
create policy ubp_own on public.user_buy_prices for all
  using (uid = auth.uid() and coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false)
  with check (uid = auth.uid() and coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false);
-- 나머지 표(입장권 · 방문 · 제한 · 테마)는 정책 없음 = 바깥에서 못 읽어요. 아래 security definer 함수로만 다뤄요.

-- ───────── 2) 작은 함수 ─────────
-- 운영실 시세 스위치 (⑤0) — 키 이름은 ops_price_display 정의를 보고 맞춰요
create or replace function public.ln_price_on() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select (value ->> 'on')::boolean from site_config where key = 'price_display'), false)
$$;
-- 한글 초성 (히든 힌트)
create or replace function public.ln_choseong(t text) returns text
language plpgsql immutable as $$
declare out text := ''; ch text; c int; cho text[] := array['ㄱ','ㄲ','ㄴ','ㄷ','ㄸ','ㄹ','ㅁ','ㅂ','ㅃ','ㅅ','ㅆ','ㅇ','ㅈ','ㅉ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'];
begin
  foreach ch in array regexp_split_to_array(coalesce(t, ''), '') loop
    c := ascii(ch) - 44032;
    if c >= 0 and c < 11172 then out := out || cho[c / 588 + 1]; else out := out || ch; end if;
  end loop;
  return out;
end $$;
-- 지금 사람의 단계 (⑦0): public · ticket · member (제한 회원은 public + logged_in)
create or replace function public.ln_tier(p_t text)
returns table (tier text, ticket_id bigint, ticket_ep bigint, ticket_until timestamptz, uid uuid, logged_in boolean, limited boolean, bad_ticket boolean)
language plpgsql security definer set search_path = public as $$
declare u uuid := auth.uid(); anon boolean := coalesce((auth.jwt() ->> 'is_anonymous')::boolean, true); tk ln_tickets; lim boolean := false; on_ boolean;
begin
  uid := case when u is not null and not anon then u end; logged_in := uid is not null; bad_ticket := false;
  on_ := coalesce((select (value ->> 'on')::boolean from site_config where key = 'limit_switch'), false);
  if logged_in and on_ then lim := exists (select 1 from ln_limits l where l.kind = 'uid' and l.value_hash = encode(extensions.digest(uid::text, 'sha256'), 'hex'))
    or exists (select 1 from ln_limits l join auth.users a on a.id = uid where l.kind = 'phone' and a.phone is not null and l.value_hash = encode(extensions.digest(regexp_replace(a.phone, '\D', '', 'g'), 'sha256'), 'hex')); end if;
  limited := lim;
  if p_t is not null and length(p_t) between 16 and 64 then
    select * into tk from ln_tickets where token = p_t;
    if tk.id is not null then
      insert into ln_ticket_hits (ticket_id, late, uid) values (tk.id, now() > tk.until, uid);
      if now() <= tk.until and not lim then ticket_id := tk.id; ticket_ep := tk.ep_id; ticket_until := tk.until; end if;
    else bad_ticket := true; end if;
  end if;
  tier := case when lim then 'public' when logged_in then 'member' when ticket_id is not null then 'ticket' else 'public' end;
  return next;
end $$;
-- 지난 회차 열람 일수 (⑦11): 기본 7일 + 들어온 날 하루 3일, 최대 90일. 하루 1번만 셈(서버 날짜)
create or replace function public.ln_view_days(p_uid uuid) returns int
language sql stable security definer set search_path = public as $$
  select least(90, 7 + 3 * (select count(*)::int from ln_visits where uid = p_uid))
$$;

-- ───────── 3) bc_feed2 (⑦0 · ⑦2 · ⑦3 · ⑦9 · ⑦11 · ⑧8) ─────────
-- 응답 = bc_feed() + tier · ticket · view · me · stock_themes, 그리고 회차마다
--   locked(잠금이면 picks=[]) · pick_count · hidden_count · mentions(잠긴 회차: 종목명 · 횟수 · 전문가 id) · hints(히든: 초성 · 업종 · 시장 · 3지선다) · splits
--   secret(비공개 플래그, revealed=false)은 어느 단계에서도 안 나가요. 히든(kind='secret')은 ③ 로그인에서만 정답이 나가요.
create or replace function public.bc_feed2(p_t text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  me record; base jsonb; eps jsonb := '[]'::jsonb; e jsonb; picks jsonb; open_ boolean; vd int; vfrom date; today date := (now() at time zone 'Asia/Seoul')::date;
  added boolean := false; hints jsonb; ments jsonb; splits jsonb; themes jsonb; mon date;
begin
  select * into me from ln_tier(p_t);
  base := bc_feed();
  if me.tier = 'member' then
    insert into ln_visits (uid, day) values (me.uid, today) on conflict do nothing;
    get diagnostics vd = row_count; added := vd > 0;
    vd := ln_view_days(me.uid); vfrom := today - vd;
  end if;
  for e in select * from jsonb_array_elements(coalesce(base -> 'episodes', '[]')) loop
    picks := coalesce((select jsonb_agg(k) from jsonb_array_elements(coalesce(e -> 'picks', '[]')) k where coalesce((k ->> 'revealed')::boolean, true)), '[]');
    open_ := case me.tier when 'member' then (e ->> 'air_date')::date >= vfrom when 'ticket' then (e ->> 'id')::bigint = me.ticket_ep else false end;
    -- 히든 힌트 (정답 종목명은 넣지 않아요). 3지선다는 ② 입장권 회차에서만: 정답 + 같은 테마(없으면 아무) 다른 종목 2개, 순서는 섞어요
    hints := coalesce((select jsonb_agg(jsonb_build_object(
        'id', (e ->> 'id') || '-' || (o.n - 1), 'hint', ln_choseong(o.k ->> 'stock_name'), 'expert', o.k ->> 'expert_name',
        'sector', (select t.name from stock_themes st join themes t on t.id = st.theme_id where st.stock_code = o.k ->> 'stock_code' order by st.status desc, t.sort limit 1),
        'choices', case when me.tier = 'ticket' and open_ then (
            select jsonb_agg(nm order by md5(nm || (e ->> 'id'))) from (
              select o.k ->> 'stock_name' as nm
              union (select s.name from stocks s where s.code <> o.k ->> 'stock_code' and s.name is not null and s.name <> coalesce(o.k ->> 'stock_name', '') order by md5(s.code || (e ->> 'id')) limit 2)) c) end))
      from jsonb_array_elements(picks) with ordinality o(k, n) where o.k ->> 'kind' = 'secret'), '[]');
    -- 잠긴 회차: 종목명 · 횟수만 (히든은 빼요 · ⑧8)
    ments := coalesce((select jsonb_agg(jsonb_build_object('code', code, 'name', name, 'n', n, 'xs', xs)) from (
        select k ->> 'stock_code' code, max(k ->> 'stock_name') name, count(*) n, jsonb_agg(distinct k ->> 'expert_id') xs
        from jsonb_array_elements(picks) k where k ->> 'kind' <> 'secret' and k ->> 'stock_code' is not null group by 1) m), '[]');
    splits := coalesce((select jsonb_agg(jsonb_build_object('code', code, 'name', name, 'buy', b, 'sell', s)) from (
        select k ->> 'stock_code' code, max(k ->> 'stock_name') name,
          count(*) filter (where k ->> 'opinion' = 'buy' or (k ->> 'buy') is not null) b, count(*) filter (where k ->> 'opinion' = 'sell') s
        from jsonb_array_elements(picks) k where k ->> 'kind' <> 'secret' group by 1) x where b > 0 and s > 0), '[]');
    e := e || jsonb_build_object('pick_count', jsonb_array_length(picks), 'hidden_count', (select count(*) from jsonb_array_elements(picks) k where k ->> 'kind' = 'secret'),
      'hints', case when me.tier = 'member' and open_ then '[]'::jsonb else hints end, 'splits', splits, 'split_count', jsonb_array_length(splits));
    if open_ then
      e := e || jsonb_build_object('locked', false, 'mentions', null,
        'picks', case when me.tier = 'member' then picks else coalesce((select jsonb_agg(k) from jsonb_array_elements(picks) k where k ->> 'kind' <> 'secret'), '[]') end);
    else
      e := e || jsonb_build_object('locked', coalesce((e ->> 'published')::boolean, false), 'picks', '[]'::jsonb, 'mentions', ments);
    end if;
    eps := eps || jsonb_build_array(e);
  end loop;
  themes := coalesce((select jsonb_object_agg(code, names) from (
      select st.stock_code code, jsonb_agg(t.name order by t.sort) names from stock_themes st join themes t on t.id = st.theme_id where t.active group by 1) x), '{}');
  mon := date_trunc('week', today)::date;
  return base || jsonb_build_object(
    'episodes', eps, 'tier', me.tier, 'logged_in', me.logged_in, 'ticket_bad', me.bad_ticket,
    'ticket', case when me.ticket_id is not null then jsonb_build_object('ep_id', me.ticket_ep, 'until', me.ticket_until) end,
    'view', case when me.tier = 'member' then jsonb_build_object('days', vd, 'from', vfrom) end,
    'me', case when me.tier = 'member' then jsonb_build_object('view_days', vd, 'today_added', added,
        'stamps', (select coalesce(jsonb_agg(day order by day), '[]') from ln_visits where uid = me.uid and day >= mon),
        'streak', (select count(*) from (select day, day - (row_number() over (order by day))::int g from ln_visits where uid = me.uid) z
                   where g = (select day - (row_number() over (order by day))::int from ln_visits where uid = me.uid order by day desc limit 1)
                     and exists (select 1 from ln_visits where uid = me.uid and day >= today - 1))) end,
    'price_on', ln_price_on(), 'prices', case when ln_price_on() then base -> 'prices' else '{}'::jsonb end,   -- ⑤0 · ⑧0
    'stock_themes', themes);
end $$;

-- ───────── 4) rec_feed2 (⑦0 · ⑥7 · ⑦8) ─────────
-- 공개 · 제한: 기록(events) 없음 · 전문가 기본 정보는 그대로(검색 노출 유지) / 입장권: 그 회차 기록만 / 로그인: 열람 기간 안 기록
-- x_stats: 전문가별 개별 수익률 = 판매 완료 기록만, 전체 기간, 판정 1건당 평균, guessed 제외 → ② 이상에만
-- ※ events 의 lid · id 가 회차와 어떻게 이어지는지(bc{회차id}-{n}) 확인하고 맞춰요
create or replace function public.rec_feed2(p_t text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me record; base jsonb; ev jsonb; vfrom date; xs jsonb;
begin
  select * into me from ln_tier(p_t);
  base := rec_feed();
  if me.tier = 'member' then vfrom := (now() at time zone 'Asia/Seoul')::date - ln_view_days(me.uid); end if;
  ev := case me.tier
    when 'member' then coalesce((select jsonb_agg(x) from jsonb_array_elements(base -> 'events') x where left(x ->> 'at', 10)::date >= vfrom), '[]')
    when 'ticket' then coalesce((select jsonb_agg(x) from jsonb_array_elements(base -> 'events') x where x ->> 'id' like 'bc' || me.ticket_ep || '-%'), '[]')
    else '[]'::jsonb end;
  if me.tier in ('member', 'ticket') then
    xs := coalesce((select jsonb_object_agg(expert, jsonb_build_object('n', n, 'avg', round(avg_::numeric, 1))) from (
      select s ->> 'expert' expert, count(*) n, avg(((s ->> 'sell')::numeric / nullif((b ->> 'buy')::numeric, 0) - 1) * 100) avg_
      from jsonb_array_elements(base -> 'events') s join jsonb_array_elements(base -> 'events') b on b ->> 'lid' = s ->> 'lid' and b ->> 't' = 'buy'
      where s ->> 't' = 'sell' and (s ->> 'sell') is not null and (b ->> 'buy') is not null and coalesce((b ->> 'guessed')::boolean, false) = false
      group by 1) z), '{}');
  end if;
  return base || jsonb_build_object('events', ev, 'tier', me.tier, 'x_stats', xs,
    'price', coalesce(base -> 'price', '{}'::jsonb) || jsonb_build_object('on', ln_price_on()),
    'stocks', case when ln_price_on() then base -> 'stocks' else (select coalesce(jsonb_object_agg(k, jsonb_build_object('name', v ->> 'name', 'market', v ->> 'market')), '{}') from jsonb_each(base -> 'stocks') e2(k, v)) end);
end $$;

-- ───────── 5) 입장권 운영 (⑦1 · ⑦6) — 관리자만 ─────────
create or replace function public.ops_ticket_rooms() returns jsonb language plpgsql security definer set search_path = public as $$
begin if not is_admin() then raise exception '관리자만 할 수 있어요'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', name) order by sort, name) from ln_rooms where active), '[]'); end $$;
create or replace function public.ops_ticket_rooms_set(p_names text[]) returns void language plpgsql security definer set search_path = public as $$
declare n text; i int := 0;
begin if not is_admin() then raise exception '관리자만 할 수 있어요'; end if;
  update ln_rooms set active = false where active;   -- (12/11 고침) WHERE 없는 UPDATE 는 Supabase 가 막아요(방 목록 저장 오류의 원인)
  foreach n in array p_names loop i := i + 1;
    insert into ln_rooms (id, name, sort, active) values ('r' || substr(md5(n), 1, 8), n, i, true) on conflict (id) do update set name = excluded.name, sort = excluded.sort, active = true;
  end loop; end $$;
-- 최근 회차 + 이미 만든 입장권 + 히든 힌트
create or replace function public.ops_ticket_eps(p_days int default 10) returns jsonb language plpgsql security definer set search_path = public as $$
begin if not is_admin() then raise exception '관리자만 할 수 있어요'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'air_date', e.air_date, 'published', e.published, 'program_name', p.name,
      'pick_count', (select count(*) from jsonb_array_elements(e.picks) k where coalesce((k ->> 'revealed')::boolean, true)),
      'hints', (select coalesce(jsonb_agg(jsonb_build_object('hint', ln_choseong(k ->> 'stock_name'),
          'sector', (select t.name from stock_themes st join themes t on t.id = st.theme_id where st.stock_code = k ->> 'stock_code' order by t.sort limit 1))), '[]')
        from jsonb_array_elements(e.picks) k where k ->> 'kind' = 'secret' and coalesce((k ->> 'revealed')::boolean, true)),
      'tickets', (select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'room_name', r.name, 'kind', t.kind, 'until', t.until,
          'hits', (select count(*) from ln_ticket_hits h where h.ticket_id = t.id and not h.late), 'late_hits', (select count(*) from ln_ticket_hits h where h.ticket_id = t.id and h.late)) order by t.created_at desc), '[]')
        from ln_tickets t join ln_rooms r on r.id = t.room_id where t.ep_id = e.id)) order by e.air_date desc)
    from bc_episodes e join bc_programs p on p.id = e.program_id
    where not coalesce(e.canceled, false) and e.air_date >= (now() at time zone 'Asia/Seoul')::date - p_days), '[]'); end $$;
-- 입장권 만들기: 본방 = 정리 완료(지금) +30분, 재방 = 재방 끝 +30분 (재방 끝 시각을 모르면 지금 +30분)
create or replace function public.ops_ticket_issue(p_ep bigint, p_room text, p_kind text default 'main') returns jsonb
language plpgsql security definer set search_path = public as $$
declare t ln_tickets; tok text := replace(replace(encode(extensions.gen_random_bytes(18), 'base64'), '/', '_'), '+', '-');
begin if not is_admin() then raise exception '관리자만 할 수 있어요'; end if;
  if not exists (select 1 from bc_episodes where id = p_ep and published) then raise exception '정리가 끝난 회차만 링크를 만들 수 있어요'; end if;
  insert into ln_tickets (token, ep_id, room_id, kind, until, created_by) values (tok, p_ep, p_room, coalesce(p_kind, 'main'), now() + interval '30 minutes', auth.uid()) returning * into t;
  return jsonb_build_object('id', t.id, 'until', t.until, 'url', 'https://leadingnote.co.kr/app/?t=' || t.token || '#ln/bc');
end $$;
create or replace function public.ops_ticket_extend(p_id bigint, p_min int) returns void language plpgsql security definer set search_path = public as $$
begin if not is_admin() then raise exception '관리자만 할 수 있어요'; end if;
  update ln_tickets set until = case when p_min <= 0 then now() else greatest(until, now()) + make_interval(mins => p_min) end where id = p_id; end $$;
create or replace function public.ops_ticket_stats(p_days int default 7) returns jsonb language plpgsql security definer set search_path = public as $$
begin if not is_admin() then raise exception '관리자만 할 수 있어요'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('room_name', r.name, 'hits', coalesce(x.h, 0), 'late_hits', coalesce(x.l, 0), 'logins', coalesce(x.u, 0)) order by r.sort)
    from ln_rooms r left join (select t.room_id, count(*) filter (where not h.late) h, count(*) filter (where h.late) l, count(distinct h.uid) u
      from ln_ticket_hits h join ln_tickets t on t.id = h.ticket_id where h.at > now() - make_interval(days => p_days) group by 1) x on x.room_id = r.id where r.active), '[]'); end $$;
-- 제한 명단 (⑦6) — 전화번호 대조는 카카오 비즈 앱 + 동의항목(전화번호) 심사 뒤 site_config phone_ok = true 로 켜요
create or replace function public.ops_limit_list() returns jsonb language plpgsql security definer set search_path = public as $$
begin if not is_admin() then raise exception '관리자만 할 수 있어요'; end if;
  return jsonb_build_object('on', coalesce((select (value ->> 'on')::boolean from site_config where key = 'limit_switch'), false),
    'phone_ok', coalesce((select (value ->> 'on')::boolean from site_config where key = 'limit_phone_ok'), false),
    'rows', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'kind', kind, 'shown', shown, 'memo', memo, 'check', check_needed)) from ln_limits), '[]')); end $$;
create or replace function public.ops_limit_switch(p_on boolean) returns void language plpgsql security definer set search_path = public as $$
begin if not is_admin() then raise exception '관리자만 할 수 있어요'; end if;
  insert into site_config (key, value) values ('limit_switch', jsonb_build_object('on', p_on)) on conflict (key) do update set value = excluded.value; end $$;
create or replace function public.ops_limit_add(p_kind text, p_value text, p_memo text) returns void language plpgsql security definer set search_path = public as $$
declare v text := trim(p_value);
begin if not is_admin() then raise exception '관리자만 할 수 있어요'; end if;
  if p_kind = 'phone' then v := regexp_replace(v, '\D', '', 'g'); if length(v) < 10 then raise exception '전화번호를 확인해 주세요'; end if;
    if not coalesce((select (value ->> 'on')::boolean from site_config where key = 'limit_phone_ok'), false) then raise exception '전화번호 대조는 동의항목 심사 뒤에 켜져요'; end if; end if;
  insert into ln_limits (kind, value_hash, shown, memo) values (p_kind, encode(extensions.digest(v, 'sha256'), 'hex'), case when p_kind = 'phone' then '****' || right(v, 4) else left(v, 8) || '…' end, p_memo)
  on conflict (kind, value_hash) do update set memo = excluded.memo; end $$;
create or replace function public.ops_limit_del(p_id bigint) returns void language plpgsql security definer set search_path = public as $$
begin if not is_admin() then raise exception '관리자만 할 수 있어요'; end if; delete from ln_limits where id = p_id; end $$;

-- ───────── 6) 테마 (⑧7) ─────────
create or replace function public.ops_theme_dict() returns jsonb language plpgsql security definer set search_path = public as $$
begin if not is_admin() then raise exception '관리자만 할 수 있어요'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name, 'n', (select count(*) from stock_themes s where s.theme_id = t.id)) order by t.sort, t.name) from themes t where t.active), '[]'); end $$;
create or replace function public.ops_theme_pending(p_limit int default 200) returns jsonb language plpgsql security definer set search_path = public as $$
begin if not is_admin() then raise exception '관리자만 할 수 있어요'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', abs(hashtext(s.stock_code || ':' || s.theme_id)::bigint), 'stock_code', s.stock_code, 'stock_name', coalesce(k.name, s.stock_code), 'theme_id', s.theme_id, 'theme_name', t.name) order by s.updated_at)
    from (select * from stock_themes where status = 'pending' order by updated_at limit p_limit) s join themes t on t.id = s.theme_id left join stocks k on k.code = s.stock_code), '[]'); end $$;
create or replace function public.ops_theme_set(p_id bigint, p_theme int, p_ok boolean) returns void language plpgsql security definer set search_path = public as $$
declare r stock_themes;
begin if not is_admin() then raise exception '관리자만 할 수 있어요'; end if;
  select * into r from stock_themes where abs(hashtext(stock_code || ':' || theme_id)::bigint) = p_id and status = 'pending' limit 1;
  if r.stock_code is null then raise exception '이미 처리했어요'; end if;
  delete from stock_themes where stock_code = r.stock_code and theme_id = r.theme_id;
  if p_theme is not null then insert into stock_themes (stock_code, theme_id, source, status) values (r.stock_code, p_theme, 'ops', 'ok') on conflict (stock_code, theme_id) do update set status = 'ok', source = 'ops', updated_at = now(); end if; end $$;
create or replace function public.ops_theme_add(p_name text) returns void language plpgsql security definer set search_path = public as $$
begin if not is_admin() then raise exception '관리자만 할 수 있어요'; end if;
  insert into themes (name, sort) values (trim(p_name), (select coalesce(max(sort), 0) + 1 from themes)) on conflict (name) do update set active = true; end $$;
-- 테마 사전 처음 값 (20~30개에서 시작)
insert into public.themes (name, sort) values ('반도체', 1), ('반도체 장비', 2), ('2차전지', 3), ('전력기기', 4), ('원전', 5), ('조선', 6), ('방산', 7), ('로봇', 8), ('AI', 9),
  ('바이오', 10), ('제약', 11), ('자율주행', 12), ('우주항공', 13), ('신재생', 14), ('엔터', 15), ('게임', 16), ('통신', 17), ('보안', 18), ('건설', 19), ('화장품', 20),
  ('유리기판', 21), ('HBM', 22), ('비만치료제', 23), ('자동차', 24), ('금융', 25)
on conflict (name) do nothing;

-- ───────── 7) 용어 · 내가 산 가격 ─────────
create or replace function public.ops_term_list() returns jsonb language plpgsql security definer set search_path = public as $$
begin if not is_admin() then raise exception '관리자만 할 수 있어요'; end if;
  return coalesce((select jsonb_agg(to_jsonb(t) order by t.word) from ln_terms t), '[]'); end $$;
create or replace function public.ops_term_save(p_id int, p jsonb) returns void language plpgsql security definer set search_path = public as $$
begin if not is_admin() then raise exception '관리자만 할 수 있어요'; end if;
  if p_id is null then insert into ln_terms (word, status) values (trim(p ->> 'word'), 'draft') on conflict (word) do nothing; return; end if;
  update ln_terms set one = coalesce(p ->> 'one', one), easy = coalesce(p ->> 'easy', easy), heard = coalesce(p ->> 'heard', heard), near = coalesce(p ->> 'near', near),
    status = coalesce(p ->> 'status', status), updated_at = now() where id = p_id; end $$;

-- ───────── 8) 실행 권한 ─────────
grant execute on function public.bc_feed2(text), public.rec_feed2(text) to anon, authenticated;
revoke execute on function public.ln_tier(text), public.ln_view_days(uuid) from anon, authenticated, public;
grant select on public.ln_terms to anon, authenticated;
grant select, insert, update, delete on public.user_buy_prices to authenticated;

commit;

-- ───────── 9) (새 화면 배포 하루 뒤) 옛 공개 함수 닫기 ─────────
-- 옛 함수가 열려 있으면 누구나 bc_feed · rec_feed 를 직접 불러 잠긴 종목을 볼 수 있어요. 새 화면이 다 퍼진 뒤 실행해요.
-- bc_feed2 · rec_feed2 는 security definer(소유자 권한)라 안에서 옛 함수를 계속 부를 수 있어요.
--   revoke execute on function public.bc_feed() from anon, authenticated, public;
--   revoke execute on function public.rec_feed() from anon, authenticated, public;
--   revoke execute on function public.stock_opinion(text) from anon, authenticated, public;   -- 종목별 전문가 의견(30일)도 ② 이상 정보예요
-- ln_px 는 맨 앞에 한 줄 넣어요 (⑤0: 운영실 스위치가 꺼져 있으면 가격을 안 내려요):
--   if not ln_price_on() then return null; end if;
-- 되돌리기: 위 revoke 를 grant execute ... to anon, authenticated 로 바꿔 실행하면 예전처럼 열려요.
