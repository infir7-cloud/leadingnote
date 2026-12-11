-- ═══════════════════════════════════════════════════════════════════════════
-- 리딩노트 일괄 패치 18 · 입장권: 프로그램·날짜 선택과 미리 발급 · 서버 (Supabase SQL)
-- 결정 (12/11)
--   1) 링크 열림 시점: 운영자가 시간을 정해요. 비우면 「정리 공개 순간」. 정리 전에는 정한 시간이 와도 열리지 않아요(볼 종목이 없으니까).
--      → 열림 = 정리 공개 시각 · 정한 열림 시각 · 발급 시각 중 가장 늦은 때, 닫힘 = 열림 +30분
--   2) 재방 닫힘: 발급 +30분 (지금과 같아요). 재방 링크는 정리가 끝난 회차만 만들어요.
--   3) DB 변경: 아래 묶음은 저장소 sql/12·13 위에서 테스트했어요 (sql/14_테스트.sql).
-- 원칙
--   · 추가 위주예요. 표에는 열만 더하고(ln_tickets.opens_at · bc_episodes.published_at), 지우는 열·데이터는 없어요.
--   · 이미 만든 링크는 그대로 움직여요 (닫힘 시각 until 이 그대로 쓰여요).
--   · 고치는 함수 4개(ln_tier · ops_ticket_issue · ops_ticket_extend · ops_ticket_eps)가 저장소 sql/12 와 다르면 아무것도 바꾸지 않고 멈춰요.
--     멈추면 나온 메시지를 그대로 보내 주세요. 운영 DB에서 따로 고친 게 있다는 뜻이라, 그걸 보고 맞춰요.
-- 적용 순서: 이 SQL 먼저 → 화면(main 합치기) 배포. 화면을 먼저 올리면 운영실 「미리 만들기」만 오류가 나고 회원 화면은 그대로예요.
-- 모든 시각은 서버 시각(now()) 기준이에요.
-- ═══════════════════════════════════════════════════════════════════════════

begin;

-- ───────── 0) 운영 DB 함수가 저장소와 같은지 확인 (공백은 무시하고 비교해요) ─────────
do $chk$
declare r record; bad text := '';
begin
  for r in select * from (values
      ('ln_tier', '0de450ff06b8462b121438093b2d59a0'),
      ('ops_ticket_issue', 'f08b37145241d08a10e732e019e37f9a'),
      ('ops_ticket_extend', 'cdfca2019c77ad3df0bb8afe1cf0d7aa'),
      ('ops_ticket_eps', 'a12fa066eacabf03266b8687dff2f780')) v(fn, want) loop
    if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                   where n.nspname = 'public' and p.proname = r.fn and md5(regexp_replace(p.prosrc, '\s+', '', 'g')) = r.want) then
      bad := bad || ' ' || r.fn;
    end if;
  end loop;
  if bad <> '' then
    raise exception '멈춤: 운영 DB의 함수가 저장소(sql/12)와 달라요 →%. 아무것도 바꾸지 않았어요. 이 메시지와 pg_get_functiondef 결과를 보내 주세요', bad;
  end if;
end $chk$;

-- ───────── 1) 회차 공개 시각 (공개될 때 자동 기록) ─────────
alter table public.bc_episodes add column if not exists published_at timestamptz;
-- 이미 공개된 회차: 그 회차의 첫 링크 발급 시각(없으면 지금)으로 채워요 → 이미 만든 링크의 열림 · 닫힘이 바뀌지 않아요
update public.bc_episodes e set published_at = least(now(), coalesce((select min(t.created_at) from public.ln_tickets t where t.ep_id = e.id), now()))
  where e.published and e.published_at is null;

create or replace function public.ln_ep_pubstamp() returns trigger language plpgsql as $$
begin
  if coalesce(new.published, false) then
    if tg_op = 'INSERT' or not coalesce(old.published, false) or new.published_at is null then new.published_at := coalesce(case when tg_op = 'UPDATE' and coalesce(old.published, false) then old.published_at end, now()); end if;
  else
    new.published_at := null;
  end if;
  return new;
end $$;
drop trigger if exists ln_ep_pubstamp on public.bc_episodes;
create trigger ln_ep_pubstamp before insert or update on public.bc_episodes for each row execute function public.ln_ep_pubstamp();

-- ───────── 2) 입장권: 열림 시각 · 닫힘 시각은 나중에 정해질 수 있어요 ─────────
--   opens_at : 운영자가 정한 열림 시각 (비우면 정리 공개 순간)
--   until    : 닫힘 시각. 미리 만든 본방 링크는 비워 두고 「열림 +30분」으로 계산해요. 30분 늘리기 · 지금 닫기를 하면 채워져요
alter table public.ln_tickets add column if not exists opens_at timestamptz;
alter table public.ln_tickets alter column until drop not null;

-- 링크 하나의 지금 상태: wait(열리기 전) · open · closed
create or replace function public.ln_ticket_win(t public.ln_tickets, out opens timestamptz, out closes timestamptz, out state text)
language plpgsql stable security definer set search_path = public as $$
declare pub timestamptz;
begin
  select case when e.published and not coalesce(e.canceled, false) then e.published_at end into pub from bc_episodes e where e.id = t.ep_id;
  if pub is null then   -- 정리 전 (또는 공개 취소 · 방송 취소): 열지 않아요
    opens := t.opens_at; closes := null;
    state := case when t.until is not null and t.until <= now() then 'closed' else 'wait' end;
    return;
  end if;
  opens := greatest(pub, coalesce(t.opens_at, pub), t.created_at);
  closes := coalesce(t.until, opens + interval '30 minutes');
  state := case when now() < opens and closes > opens then 'wait' when now() <= closes and closes > opens then 'open' else 'closed' end;
end $$;

-- ───────── 3) ln_tier: 열림 · 닫힘을 위 계산으로 봐요 (돌려주는 모양은 그대로) ─────────
create or replace function public.ln_tier(p_t text)
returns table (tier text, ticket_id bigint, ticket_ep bigint, ticket_until timestamptz, uid uuid, logged_in boolean, limited boolean, bad_ticket boolean)
language plpgsql security definer set search_path = public as $$
declare u uuid := auth.uid(); anon boolean := coalesce((auth.jwt() ->> 'is_anonymous')::boolean, true); tk ln_tickets; lim boolean := false; on_ boolean; w record;
begin
  uid := case when u is not null and not anon then u end; logged_in := uid is not null; bad_ticket := false;
  on_ := coalesce((select (value ->> 'on')::boolean from site_config where key = 'limit_switch'), false);
  if logged_in and on_ then lim := exists (select 1 from ln_limits l where l.kind = 'uid' and l.value_hash = encode(extensions.digest(uid::text, 'sha256'), 'hex'))
    or exists (select 1 from ln_limits l join auth.users a on a.id = uid where l.kind = 'phone' and a.phone is not null and l.value_hash = encode(extensions.digest(regexp_replace(a.phone, '\D', '', 'g'), 'sha256'), 'hex')); end if;
  limited := lim;
  if p_t is not null and length(p_t) between 16 and 64 then
    select * into tk from ln_tickets where token = p_t;
    if tk.id is not null then
      select * into w from ln_ticket_win(tk);
      -- 열리기 전에 누른 건 유입으로 세지 않아요 (방별 유입 숫자가 부풀지 않게)
      if w.state <> 'wait' then insert into ln_ticket_hits (ticket_id, late, uid) values (tk.id, w.state = 'closed', uid); end if;
      if w.state = 'open' and not lim then ticket_id := tk.id; ticket_ep := tk.ep_id; ticket_until := w.closes; end if;
    else bad_ticket := true; end if;
  end if;
  tier := case when lim then 'public' when logged_in then 'member' when ticket_id is not null then 'ticket' else 'public' end;
  return next;
end $$;

-- ───────── 4) 회원 화면: 링크 상태만 알려 주기 (「아직 열리지 않았어요」) ─────────
-- 종목 · 힌트는 내보내지 않아요. 유입 기록도 남기지 않아요. 제한 회원에게는 아무것도 알려 주지 않아요(눈치 못 채게).
create or replace function public.ln_ticket_status(p_t text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare tk ln_tickets; w record; lim boolean; nm text; ad date;
begin
  if p_t is null or length(p_t) not between 16 and 64 then return jsonb_build_object('state', 'bad'); end if;
  select * into tk from ln_tickets where token = p_t;
  if tk.id is null then return jsonb_build_object('state', 'bad'); end if;
  select limited into lim from ln_tier(null);
  if lim then return jsonb_build_object('state', 'none'); end if;
  select * into w from ln_ticket_win(tk);
  select p.name, e.air_date into nm, ad from bc_episodes e join bc_programs p on p.id = e.program_id where e.id = tk.ep_id;
  return jsonb_build_object('state', w.state, 'ep_id', tk.ep_id, 'program_name', nm, 'air_date', ad,
    'opens_at', case when w.state = 'wait' then w.opens end, 'closes_at', case when w.state = 'open' then w.closes end);
end $$;

-- ───────── 5) 운영실: 프로그램 · 날짜로 회차 미리 만들기 (편성표 기준) ─────────
create or replace function public.ops_ticket_prepare(p_program text, p_date date) returns jsonb
language plpgsql security definer set search_path = public as $$
declare p bc_programs; e bc_episodes; n int; today date := (now() at time zone 'Asia/Seoul')::date;
begin if not is_admin() then raise exception '관리자만 할 수 있어요'; end if;
  select * into p from bc_programs where id = p_program;
  if p.id is null then raise exception '프로그램을 찾지 못했어요'; end if;
  if p_date is null then raise exception '날짜를 골라 주세요'; end if;
  if p_date < today - 10 or p_date > today + 60 then raise exception '최근 10일부터 60일 뒤까지만 만들 수 있어요'; end if;
  select * into e from bc_episodes where program_id = p.id and air_date = p_date order by id limit 1;
  if e.id is not null then
    if coalesce(e.canceled, false) then raise exception '이 회차는 방송 취소로 표시돼 있어요'; end if;
    return jsonb_build_object('id', e.id, 'created', false);
  end if;
  -- 편성표 확인: 요일 · 몇 주마다 (운영실 편성표와 같은 규칙)
  if extract(isodow from p_date)::int <> p.weekday then raise exception '% 은(는) % 방송 요일이 아니에요', p_date, p.name; end if;
  n := coalesce(p.every_weeks, 1);
  if n > 1 and (p.start_date is null or p_date < p.start_date or ((p_date - p.start_date) / 7) % n <> 0) then
    raise exception '% 은(는) % 방송 주가 아니에요 (%주마다)', p_date, p.name, n; end if;
  insert into bc_episodes (program_id, air_date, picks, experts, published, canceled) values (p.id, p_date, '[]', '[]', false, false) returning * into e;
  return jsonb_build_object('id', e.id, 'created', true);
end $$;

-- ───────── 6) 입장권 만들기 ─────────
--   본방: 정리 전에도 만들 수 있어요. 열림 = max(정리 공개, p_opens, 발급), 닫힘 = 열림 +30분
--   재방: 정리가 끝난 회차만. 발급 +30분에 닫혀요 (p_opens 는 쓰지 않아요)
drop function if exists public.ops_ticket_issue(bigint, text, text);
create or replace function public.ops_ticket_issue(p_ep bigint, p_room text, p_kind text default 'main', p_opens timestamptz default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare t ln_tickets; w record; e bc_episodes; k text := coalesce(p_kind, 'main');
  tok text := replace(replace(encode(extensions.gen_random_bytes(18), 'base64'), '/', '_'), '+', '-');
begin if not is_admin() then raise exception '관리자만 할 수 있어요'; end if;
  select * into e from bc_episodes where id = p_ep;
  if e.id is null then raise exception '회차를 찾지 못했어요'; end if;
  if coalesce(e.canceled, false) then raise exception '방송 취소된 회차예요'; end if;
  if not exists (select 1 from ln_rooms where id = p_room and active) then raise exception '오픈카톡방을 찾지 못했어요'; end if;
  if k = 're' then
    if not e.published then raise exception '재방 링크는 정리가 끝난 회차만 만들 수 있어요'; end if;
    insert into ln_tickets (token, ep_id, room_id, kind, until, opens_at, created_by) values (tok, p_ep, p_room, 're', now() + interval '30 minutes', null, auth.uid()) returning * into t;
  else
    if p_opens is not null and p_opens < now() - interval '1 minute' then raise exception '열림 시각이 이미 지났어요. 비우면 정리 공개 순간에 열려요'; end if;
    insert into ln_tickets (token, ep_id, room_id, kind, until, opens_at, created_by) values (tok, p_ep, p_room, 'main', null, p_opens, auth.uid()) returning * into t;
  end if;
  select * into w from ln_ticket_win(t);
  return jsonb_build_object('id', t.id, 'kind', t.kind, 'state', w.state, 'opens', w.opens, 'until', w.closes, 'opens_at', t.opens_at,
    'url', 'https://leadingnote.co.kr/app/?t=' || t.token || '#ln/bc');
end $$;

-- 열리기 전 링크의 열림 시각 바꾸기 (비우면 정리 공개 순간)
create or replace function public.ops_ticket_set_open(p_id bigint, p_opens timestamptz) returns void
language plpgsql security definer set search_path = public as $$
declare t ln_tickets; w record;
begin if not is_admin() then raise exception '관리자만 할 수 있어요'; end if;
  select * into t from ln_tickets where id = p_id;
  if t.id is null then raise exception '링크를 찾지 못했어요'; end if;
  if t.kind <> 'main' then raise exception '재방 링크는 발급 +30분이라 열림 시각이 없어요'; end if;
  select * into w from ln_ticket_win(t);
  if w.state <> 'wait' then raise exception '이미 열렸거나 닫힌 링크예요'; end if;
  if p_opens is not null and p_opens < now() - interval '1 minute' then raise exception '열림 시각이 이미 지났어요'; end if;
  update ln_tickets set opens_at = p_opens where id = p_id;
end $$;

-- 30분 늘리기 · 지금 닫기
create or replace function public.ops_ticket_extend(p_id bigint, p_min int) returns void
language plpgsql security definer set search_path = public as $$
declare t ln_tickets; w record;
begin if not is_admin() then raise exception '관리자만 할 수 있어요'; end if;
  select * into t from ln_tickets where id = p_id;
  if t.id is null then raise exception '링크를 찾지 못했어요'; end if;
  if p_min <= 0 then update ln_tickets set until = now() where id = p_id; return; end if;
  select * into w from ln_ticket_win(t);
  if w.state = 'wait' then raise exception '아직 열리지 않은 링크예요. 열린 뒤에 늘려 주세요'; end if;
  update ln_tickets set until = greatest(w.closes, now()) + make_interval(mins => p_min) where id = p_id;
end $$;

-- 최근 회차(미리 만든 회차 포함) + 링크 상태
create or replace function public.ops_ticket_eps(p_days int default 10) returns jsonb language plpgsql security definer set search_path = public as $$
begin if not is_admin() then raise exception '관리자만 할 수 있어요'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'air_date', e.air_date, 'published', e.published, 'published_at', e.published_at,
      'program_id', p.id, 'program_name', p.name, 'air_time', p.air_time, 'duration_min', p.duration_min,
      'pick_count', (select count(*) from jsonb_array_elements(e.picks) k where coalesce((k ->> 'revealed')::boolean, true)),
      'hints', (select coalesce(jsonb_agg(jsonb_build_object('hint', ln_choseong(k ->> 'stock_name'),
          'sector', (select t.name from stock_themes st join themes t on t.id = st.theme_id where st.stock_code = k ->> 'stock_code' order by t.sort limit 1))), '[]')
        from jsonb_array_elements(e.picks) k where k ->> 'kind' = 'secret' and coalesce((k ->> 'revealed')::boolean, true)),
      'tickets', (select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'room_name', r.name, 'kind', t.kind, 'opens_at', t.opens_at,
          'state', w.state, 'opens', w.opens, 'until', w.closes, 'url', 'https://leadingnote.co.kr/app/?t=' || t.token || '#ln/bc',
          'hits', (select count(*) from ln_ticket_hits h where h.ticket_id = t.id and not h.late), 'late_hits', (select count(*) from ln_ticket_hits h where h.ticket_id = t.id and h.late)) order by t.created_at desc), '[]')
        from ln_tickets t join ln_rooms r on r.id = t.room_id cross join lateral ln_ticket_win(t) w where t.ep_id = e.id)) order by e.air_date desc, p.sort)
    from bc_episodes e join bc_programs p on p.id = e.program_id
    where not coalesce(e.canceled, false) and e.air_date >= (now() at time zone 'Asia/Seoul')::date - p_days), '[]'); end $$;

-- ───────── 7) 실행 권한 ─────────
revoke execute on function public.ln_ticket_win(public.ln_tickets), public.ln_ep_pubstamp() from anon, authenticated, public;
grant execute on function public.ln_ticket_status(text) to anon, authenticated;
revoke execute on function public.ops_ticket_prepare(text, date), public.ops_ticket_issue(bigint, text, text, timestamptz), public.ops_ticket_set_open(bigint, timestamptz),
  public.ops_ticket_extend(bigint, int), public.ops_ticket_eps(int) from anon, public;
grant execute on function public.ops_ticket_prepare(text, date), public.ops_ticket_issue(bigint, text, text, timestamptz), public.ops_ticket_set_open(bigint, timestamptz),
  public.ops_ticket_extend(bigint, int), public.ops_ticket_eps(int) to authenticated;

commit;

-- ═══════════════════════════════════════════════════════════════════════════
-- 적용 뒤 확인 (읽기만 해요)
--   select id, ep_id, kind, until, opens_at from ln_tickets order by id desc limit 5;          → 예전 링크의 until 이 그대로예요
--   select id, published, published_at from bc_episodes where published order by id desc limit 5;   → published_at 이 채워져 있어요
--   select tgname from pg_trigger where tgrelid = 'public.bc_episodes'::regclass and not tgisinternal;   → ln_ep_pubstamp 가 있어요
-- 되돌리기 (필요할 때만): 화면을 이전 배포로 돌린 뒤
--   drop function public.ops_ticket_issue(bigint, text, text, timestamptz); 하고 sql/12 의 ops_ticket_issue · ops_ticket_extend · ops_ticket_eps · ln_tier 를 다시 실행해요.
--   미리 만든 본방 링크(until 이 빈 것)는 먼저 정리해요: update ln_tickets set until = now() where until is null;
--   그다음 alter table ln_tickets alter column until set not null;
--   추가한 열(opens_at · published_at)과 트리거는 남겨 둬도 괜찮아요.
-- ═══════════════════════════════════════════════════════════════════════════
