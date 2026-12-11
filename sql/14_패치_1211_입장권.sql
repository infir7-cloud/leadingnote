-- 리딩노트 12/11 운영실 입장권 게시 단순화 (14_패치_1211_입장권.sql)
-- 화면: 「링크 만들기」 → 프로그램 · 시작 시각 · 종료 시각 → 확인 (정리 전 · 미래 방송도 미리 만들 수 있어요)
-- 확인 한 번에 활성 오픈카톡방마다 링크를 1개씩 만들어요(방별 유입 집계 그대로).
-- 바뀌는 것: ln_tickets.starts_at 열 추가 · ops_ticket_issue_all 새 함수 · ops_ticket_eps(starts_at 내보내기) · ln_tier(시작 전 링크는 무효)
-- ※ ln_tier 는 12_패치_1209.sql 원본에서 조건 한 줄만 바꿨어요. 실서버 정의가 원본과 다르면 적용하지 말고 먼저 대조해 주세요:
--    select pg_get_functiondef('public.ln_tier(text)'::regprocedure);
-- 이 SQL 을 올려야 링크 만들기가 동작해요.
begin;

alter table public.ln_tickets add column if not exists starts_at timestamptz;

-- 이전 판(회차 id 받던 함수)은 지워요
drop function if exists public.ops_ticket_issue_all(bigint, timestamptz, timestamptz);
-- 프로그램 · 시작 · 종료만 받아요. 정리 완료 여부와 상관없이 미리 만들 수 있어요.
-- 그 날(시작 시각 기준 한국 날짜) 회차가 없으면 빈 회차를 만들어 둬요(정리 전 상태). 정리가 끝나면 같은 링크로 종목이 보여요.
create or replace function public.ops_ticket_issue_all(p_program bigint, p_from timestamptz, p_until timestamptz) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r record; t ln_tickets; tok text; out_ jsonb := '[]'::jsonb; ep bigint; d date := (p_from at time zone 'Asia/Seoul')::date;
begin if not is_admin() then raise exception '관리자만 할 수 있어요'; end if;
  if p_from is null or p_until is null then raise exception '시작 · 종료 시각을 넣어 주세요'; end if;
  if p_until <= p_from then raise exception '종료 시각이 시작 시각보다 늦어야 해요'; end if;
  if not exists (select 1 from bc_programs where id = p_program) then raise exception '프로그램을 찾을 수 없어요'; end if;
  if not exists (select 1 from ln_rooms where active) then raise exception '오픈카톡방을 먼저 등록해 주세요'; end if;
  select id into ep from bc_episodes where program_id = p_program and air_date = d order by id limit 1;
  if ep is null then
    perform ops_bc_episode_save(jsonb_build_object('program_id', p_program, 'air_date', d, 'experts', '[]'::jsonb, 'picks', '[]'::jsonb,
      'video_url', '', 'canceled', false, 'published', false, 'note', ''));
    select id into ep from bc_episodes where program_id = p_program and air_date = d order by id limit 1;
    if ep is null then raise exception '회차를 만들지 못했어요'; end if;
  end if;
  for r in select id, name from ln_rooms where active order by sort, name loop
    tok := replace(replace(encode(extensions.gen_random_bytes(18), 'base64'), '/', '_'), '+', '-');
    insert into ln_tickets (token, ep_id, room_id, kind, starts_at, until, created_by)
      values (tok, ep, r.id, 'main', p_from, p_until, auth.uid()) returning * into t;
    out_ := out_ || jsonb_build_array(jsonb_build_object('id', t.id, 'room_name', r.name, 'starts_at', t.starts_at, 'until', t.until,
      'url', 'https://leadingnote.co.kr/app/?t=' || t.token || '#ln/bc'));
  end loop;
  return out_;
end $$;
revoke all on function public.ops_ticket_issue_all(bigint, timestamptz, timestamptz) from public, anon;
grant execute on function public.ops_ticket_issue_all(bigint, timestamptz, timestamptz) to authenticated;

create or replace function public.ops_ticket_eps(p_days int default 10) returns jsonb language plpgsql security definer set search_path = public as $$
begin if not is_admin() then raise exception '관리자만 할 수 있어요'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'air_date', e.air_date, 'published', e.published, 'program_name', p.name,
      'pick_count', (select count(*) from jsonb_array_elements(e.picks) k where coalesce((k ->> 'revealed')::boolean, true)),
      'hints', (select coalesce(jsonb_agg(jsonb_build_object('hint', ln_choseong(k ->> 'stock_name'),
          'sector', (select t.name from stock_themes st join themes t on t.id = st.theme_id where st.stock_code = k ->> 'stock_code' order by t.sort limit 1))), '[]')
        from jsonb_array_elements(e.picks) k where k ->> 'kind' = 'secret' and coalesce((k ->> 'revealed')::boolean, true)),
      'tickets', (select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'room_name', r.name, 'kind', t.kind, 'starts_at', t.starts_at, 'until', t.until,
          'hits', (select count(*) from ln_ticket_hits h where h.ticket_id = t.id and not h.late), 'late_hits', (select count(*) from ln_ticket_hits h where h.ticket_id = t.id and h.late)) order by t.created_at desc), '[]')
        from ln_tickets t join ln_rooms r on r.id = t.room_id where t.ep_id = e.id)) order by e.air_date desc)
    from bc_episodes e join bc_programs p on p.id = e.program_id
    where not coalesce(e.canceled, false) and e.air_date >= (now() at time zone 'Asia/Seoul')::date - p_days), '[]'); end $$;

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
      if now() <= tk.until and now() >= coalesce(tk.starts_at, '-infinity'::timestamptz) and not lim then ticket_id := tk.id; ticket_ep := tk.ep_id; ticket_until := tk.until; end if;
    else bad_ticket := true; end if;
  end if;
  tier := case when lim then 'public' when logged_in then 'member' when ticket_id is not null then 'ticket' else 'public' end;
  return next;
end $$;

commit;
