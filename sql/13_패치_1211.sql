-- ═══════════════════════════════════════════════════════════════════════════
-- 리딩노트 12/11 패치 · 서버 (Supabase SQL)  —  요청서 ⑩ 여론 · ⑪ 시장 브리핑 편집 · ⑭ 뉴스 한 줄 요약 · ⑮ UPDATE 점검
-- 순서
--   0) 먼저 맨 아래 「⑮ 점검 쿼리」만 따로 실행해서 결과를 보고해요. (읽기만 해요. 아무것도 바꾸지 않아요)
--   1) 그다음 begin … commit 묶음을 실행해요. 추가만 해요(열 추가 · 새 함수). 기존 열·데이터는 지우거나 바꾸지 않아요.
-- 적용 전에 확인 (회사 쪽 Claude):
--   · material_news 에서 (d, ord, headline) 세 개로 한 줄이 정해지는지:
--       select d, ord, headline, count(*) from material_news group by 1,2,3 having count(*) > 1;   → 0줄이어야 해요
--   · 투표 표 이름 · 열:  select pg_get_functiondef('public.stock_vote'::regproc);
--       (12/11 확인) 실서버 public.stock_votes 는 (code, voter, choice, updated_at) 이고, stock_vote(p_code, p_choice, p_dev) 입니다. ⑩ 블록은 이 이름에 맞춰 두었어요
--       (표가 없으면 ⑩ 블록은 안내만 남기고 건너뛰어요. 다른 블록은 그대로 실행돼요)
--   · is_admin() 이 있다고 가정해요 (운영실이 이미 써요)
-- ═══════════════════════════════════════════════════════════════════════════

begin;

-- ───────── ⑮ 방 목록 저장 함수 (이미 운영 DB에는 고쳐 둔 것과 같은 내용 · 저장소 SQL과 맞춰 둬요) ─────────
create or replace function public.ops_ticket_rooms_set(p_names text[]) returns void language plpgsql security definer set search_path = public as $$
declare n text; i int := 0;
begin if not is_admin() then raise exception '관리자만 할 수 있어요'; end if;
  update ln_rooms set active = false where active;
  foreach n in array p_names loop
    n := trim(n); if n = '' then continue; end if; i := i + 1;
    insert into ln_rooms (id, name, sort, active) values ('r' || substr(md5(n), 1, 8), n, i, true) on conflict (id) do update set name = excluded.name, sort = excluded.sort, active = true;
  end loop; end $$;

-- ───────── 공통: 금지어 (추천 · 유망 · 수혜 기대 · 매수 구간 · 목표가 · 오를 테마) ─────────
create or replace function public.ln_banned(p text) returns text language sql immutable as $$
  select (regexp_match(coalesce(p, ''), '(추천|유망|수혜[[:space:]]*기대|매수[[:space:]]*구간|목표가|오를[[:space:]]*테마)'))[1] $$;

-- ───────── ⑪ 시장 브리핑 편집 ─────────
-- 예약 작업이 채우는 열(tiles · sched · src · made_at)은 그대로 두고, 운영자가 고친 값은 따로 둬요.
-- → 예약 작업이 다시 돌아도 운영자가 고친 제목 · 이슈 · 숨김은 지워지지 않아요.
--   title     : 제목 (비우면 「장 시작 전 브리핑」 같은 기본 제목)
--   issues    : 주요 이슈 직접 쓰기 [{t:'제목', s:'한 줄 설명', n:'종목1, 종목2', u:'https://…'}] (비우면 재료 뉴스에서 자동으로 골라요)
--   sched_ops : 일정 직접 쓰기 (비우면 예약 작업이 모은 sched)
--   tiles_off : 화면에서 뺄 지표 이름 ['WTI', '금']
--   hidden    : 이 브리핑 통째로 숨기기
alter table public.market_brief add column if not exists title text;
alter table public.market_brief add column if not exists issues jsonb not null default '[]';
alter table public.market_brief add column if not exists sched_ops jsonb;
alter table public.market_brief add column if not exists tiles_off text[] not null default '{}';
alter table public.market_brief add column if not exists hidden boolean not null default false;
alter table public.market_brief add column if not exists edited_at timestamptz;
alter table public.market_brief add column if not exists edited_by uuid;

create or replace function public.ops_brief_list(p_days int default 5) returns jsonb language plpgsql security definer set search_path = public as $$
begin if not is_admin() then raise exception '관리자만 할 수 있어요'; end if;
  return coalesce((select jsonb_agg(to_jsonb(b) order by b.d desc, b.slot desc) from market_brief b where b.d >= current_date - greatest(p_days, 1)), '[]'); end $$;

create or replace function public.ops_brief_save(p_d date, p_slot text, p jsonb) returns void language plpgsql security definer set search_path = public as $$
declare n int; bad text;
begin if not is_admin() then raise exception '관리자만 할 수 있어요'; end if;
  if p_slot not in ('pre', 'post') then raise exception '브리핑 구분이 잘못됐어요'; end if;
  bad := ln_banned(coalesce(p ->> 'title', '') || ' ' || coalesce((p -> 'issues')::text, '') || ' ' || coalesce((p -> 'sched_ops')::text, ''));
  if bad is not null then raise exception '쓸 수 없는 말이 있어요: %', bad; end if;
  -- 예약 작업이 아직 안 만든 날이면 빈 브리핑을 먼저 만들어요 (지표 · 일정은 예약 작업이 나중에 채워요)
  insert into market_brief (d, slot, src) values (p_d, p_slot, 'ops') on conflict (d, slot) do nothing;
  update market_brief set
      title     = case when p ? 'title' then nullif(trim(p ->> 'title'), '') else title end,
      issues    = case when p ? 'issues' then coalesce(p -> 'issues', '[]') else issues end,
      sched_ops = case when p ? 'sched_ops' then case when jsonb_typeof(p -> 'sched_ops') = 'array' and jsonb_array_length(p -> 'sched_ops') > 0 then p -> 'sched_ops' else null end else sched_ops end,
      tiles_off = case when p ? 'tiles_off' then coalesce(array(select jsonb_array_elements_text(p -> 'tiles_off')), '{}') else tiles_off end,
      hidden    = case when p ? 'hidden' then coalesce((p ->> 'hidden')::boolean, false) else hidden end,
      edited_at = now(), edited_by = auth.uid()
    where d = p_d and slot = p_slot;
  get diagnostics n = row_count;
  if n <> 1 then raise exception '브리핑을 찾지 못했어요 (% %)', p_d, p_slot; end if;
end $$;

-- ───────── ⑭ 뉴스 한 줄 구어체 요약 ─────────
--   one_line      : 한 줄 요약 (화면 · 복사 · 이미지에 원래 요약 대신 나와요. 비어 있으면 원래 요약)
--   one_line_src  : 'ai' (예약 작업) · 'ops' (운영자가 고침) — 운영자가 고친 줄은 예약 작업이 다시 덮지 않아요
--   one_line_flag : 예약 작업이 금지어 등으로 비워 둔 이유 (운영실 「확인 필요」에 떠요)
--   hidden        : 이 뉴스 숨기기 (화면 · 복사 · 이미지 어디에도 안 나와요)
alter table public.material_news add column if not exists one_line text;
alter table public.material_news add column if not exists one_line_src text check (one_line_src in ('ai', 'ops'));
alter table public.material_news add column if not exists one_line_flag text;
alter table public.material_news add column if not exists hidden boolean not null default false;

create or replace function public.ops_news_list() returns jsonb language plpgsql security definer set search_path = public as $$
declare day date;
begin if not is_admin() then raise exception '관리자만 할 수 있어요'; end if;
  select max(d) into day from material_news;
  return coalesce((select jsonb_agg(jsonb_build_object('d', m.d, 'ord', m.ord, 'kind', m.kind, 'headline', m.headline, 'summary', m.summary, 'one_line', m.one_line,
      'one_line_src', m.one_line_src, 'one_line_flag', m.one_line_flag, 'hidden', m.hidden, 'press', m.press, 'url', m.url) order by m.ord)
    from material_news m where m.d = day), '[]'); end $$;

create or replace function public.ops_news_save(p_d date, p_ord int, p_headline text, p_one text, p_hidden boolean default null) returns void language plpgsql security definer set search_path = public as $$
declare n int; bad text;
begin if not is_admin() then raise exception '관리자만 할 수 있어요'; end if;
  bad := ln_banned(p_one); if bad is not null then raise exception '쓸 수 없는 말이 있어요: %', bad; end if;
  update material_news set
      one_line = case when p_one is null then one_line else nullif(trim(p_one), '') end,
      one_line_src = case when p_one is null then one_line_src else 'ops' end,
      one_line_flag = case when p_one is null then one_line_flag else null end,
      hidden = coalesce(p_hidden, hidden)
    where d = p_d and ord = p_ord and headline = p_headline;
  get diagnostics n = row_count;
  if n <> 1 then raise exception '뉴스를 하나로 찾지 못했어요 (찾은 줄 %개)', n; end if;
end $$;

-- ───────── ⑩ 여론: 회원들이 방금 남긴 생각 (누가 남겼는지는 내보내지 않아요) ─────────
do $do$
begin
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'stock_votes' and column_name = 'code')
     and exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'stock_votes' and column_name = 'choice')
     and exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'stock_votes' and column_name = 'updated_at') then
    execute $f$
      create or replace function public.stock_vote_recent(p_code text default null, p_limit int default 5) returns jsonb language sql stable security definer set search_path = public as $q$
        select coalesce(jsonb_agg(jsonb_build_object('code', v.stock_code, 'name', coalesce(s.name, v.stock_code), 'choice', v.choice, 'at', v.created_at) order by v.created_at desc), '[]')
        from (select code as stock_code, choice, updated_at as created_at from stock_votes
              where (p_code is null or code = p_code) and choice in ('buy', 'wait', 'no') and updated_at > now() - interval '7 days'
              order by updated_at desc limit least(greatest(coalesce(p_limit, 5), 1), 10)) v
        left join stocks s on s.code = v.stock_code
      $q$;
      grant execute on function public.stock_vote_recent(text, int) to anon, authenticated;
    $f$;
  else
    raise notice '⑩ 건너뜀: public.stock_votes(code, choice, updated_at) 표를 못 찾았어요. stock_vote 함수 본문에서 표 이름을 확인해 맞춰 주세요';
  end if;
  -- 로그인한 회원만 투표 (화면에서도 막아요). 로그인 전(anon) 실행 권한을 뺍니다
  if to_regprocedure('public.stock_vote(text,text,text)') is not null then
    execute 'revoke execute on function public.stock_vote(text,text,text) from anon, public';
    execute 'grant execute on function public.stock_vote(text,text,text) to authenticated';
  else
    raise notice '⑩ 확인 필요: stock_vote(text,text,text) 모양이 달라요. pg_get_function_identity_arguments 로 확인해 anon 권한만 빼 주세요';
  end if;
end $do$;

-- ───────── 실행 권한 ─────────
revoke execute on function public.ops_brief_list(int), public.ops_brief_save(date, text, jsonb), public.ops_news_list(), public.ops_news_save(date, int, text, text, boolean) from anon, public;
grant execute on function public.ops_brief_list(int), public.ops_brief_save(date, text, jsonb), public.ops_news_list(), public.ops_news_save(date, int, text, text, boolean) to authenticated;

commit;

-- ═══════════════════════════════════════════════════════════════════════════
-- ⑮ 점검 쿼리 — WHERE 없는 UPDATE · DELETE 가 들어 있는 함수 찾기 (읽기만 해요)
--   · 함수 본문을 ; 로 나눠 문장마다 봐요. 'on conflict … do update' 는 빼요(그건 한 줄만 바꿔요)
--   · 결과가 0줄이면 끝. 나오면 함수 이름과 문장을 그대로 보고해 주세요. 고칠지는 하나씩 보고 정해요
-- ═══════════════════════════════════════════════════════════════════════════
-- select p.proname as 함수, trim(regexp_replace(st, '\s+', ' ', 'g')) as 문장
-- from pg_proc p join pg_namespace n on n.oid = p.pronamespace,
--      lateral regexp_split_to_table(p.prosrc, ';') as st
-- where n.nspname = 'public' and p.prokind = 'f'
--   and st ~* '(^|[^a-z_])(update[[:space:]]+[a-z_."]+[[:space:]]+set|delete[[:space:]]+from)[[:space:]]'
--   and st !~* 'do[[:space:]]+update'
--   and st !~* '(^|[^a-z_])where([^a-z_]|$)'
-- order by 1;
--
-- 트리거 함수도 같이 봐요 (위와 같지만 prokind 조건 없이): 트리거는 보통 NEW/OLD 한 줄만 다뤄서 대부분 괜찮아요.
-- 앱 쪽(브라우저)에서 직접 고치는 곳은 12/11에 전부 봤어요: .update() · .delete() 6곳 모두 .eq() 조건이 붙어 있어요.
