-- 패치 18 테스트 (운영 DB에서 돌리지 마세요 · 테스트 DB 전용)
-- 준비: Supabase 흉내 + sql/12 + sql/13 를 적용한 테스트 DB에, 이 패치 전에 「옛 링크」 하나를 만들어 둔 뒤 sql/14 를 적용해요.
-- 시간은 바꿀 수 없어서, 회차 공개 시각 · 링크 발급 시각을 과거로 옮겨 가며 확인해요.
\set ON_ERROR_STOP 1
\pset tuples_only on
\pset format unaligned
create or replace function pg_temp.ok(c boolean, msg text) returns void language plpgsql as $$
begin if c is not true then raise exception '실패: %', msg; end if; raise notice '통과: %', msg; end $$;
select set_config('request.admin', '1', false);

-- ── A. 예전 링크가 그대로인지 (패치 전에 만든 것: 회차 1, until = 발급 +30분) ──
select pg_temp.ok((select until from ln_tickets where token = 'OLDTOKEN-aaaaaaaaaaaa') = (select created_at + interval '30 minutes' from ln_tickets where token = 'OLDTOKEN-aaaaaaaaaaaa'), 'A1 예전 링크 until 그대로');
select pg_temp.ok((select published_at from bc_episodes where id = 1) <= (select created_at from ln_tickets where token = 'OLDTOKEN-aaaaaaaaaaaa'), 'A2 공개된 회차 published_at 채움(첫 발급 이전)');
select pg_temp.ok((select tier from ln_tier('OLDTOKEN-aaaaaaaaaaaa')) = 'ticket', 'A3 예전 링크로 들어오면 ② 입장권');
select pg_temp.ok((select (bc_feed2('OLDTOKEN-aaaaaaaaaaaa') ->> 'tier')) = 'ticket', 'A4 bc_feed2 도 입장권');
select pg_temp.ok((select (rec_feed2('OLDTOKEN-aaaaaaaaaaaa') ->> 'tier')) = 'ticket', 'A5 rec_feed2 도 입장권');

-- ── B. 편성표 기준 미리 만들기 ──
-- 프로그램 gosu: 화요일(2) · 매주 / issue: 수요일(3) · 3주마다, 시작 2026-12-02
select pg_temp.ok(((ops_ticket_prepare('gosu', '2026-12-15')) ->> 'created')::boolean, 'B1 화요일 회차 새로 만듦');
select pg_temp.ok(not ((ops_ticket_prepare('gosu', '2026-12-15')) ->> 'created')::boolean, 'B2 같은 날 다시 누르면 있는 회차를 써요');
do $$ begin perform ops_ticket_prepare('gosu', '2026-12-16'); raise exception 'X'; exception when others then perform pg_temp.ok(sqlerrm like '%방송 요일이 아니에요%', 'B3 요일이 다르면 막아요'); end $$;
do $$ begin perform ops_ticket_prepare('issue', '2026-12-16'); raise exception 'X'; exception when others then perform pg_temp.ok(sqlerrm like '%방송 주가 아니에요%', 'B4 3주마다 방송: 쉬는 주는 막아요'); end $$;
select pg_temp.ok(((ops_ticket_prepare('issue', '2026-12-23')) ->> 'created')::boolean, 'B5 3주마다 방송: 방송 주는 만들어요');
select pg_temp.ok((select not published and picks = '[]' from bc_episodes where program_id = 'gosu' and air_date = '2026-12-15'), 'B6 미리 만든 회차는 정리 전 · 종목 없음');
select set_config('request.admin', '', false);
do $$ begin perform ops_ticket_prepare('gosu', '2026-12-22'); raise exception 'X'; exception when others then perform pg_temp.ok(sqlerrm like '%관리자만%', 'B7 관리자가 아니면 못 만들어요'); end $$;
select set_config('request.admin', '1', false);

-- ── C. 정리 전 회차에 본방 링크 미리 발급 (열림 시각 비움 = 정리 공개 순간) ──
create temp table v (k text primary key, val text);
insert into v select 'ep', id::text from bc_episodes where program_id = 'gosu' and air_date = '2026-12-15';
insert into v select 'c', ops_ticket_issue((select val::bigint from v where k = 'ep'), 'r1', 'main', null) ->> 'url';
insert into v select 'ct', split_part(split_part(val, 't=', 2), '#', 1) from v where k = 'c';
do $$ begin perform ops_ticket_issue((select val::bigint from v where k = 'ep'), 'r1', 're', null); raise exception 'X'; exception when others then perform pg_temp.ok(sqlerrm like '%재방 링크는 정리가 끝난%', 'C1 정리 전 회차는 재방 링크를 못 만들어요'); end $$;
select pg_temp.ok((ln_ticket_status((select val from v where k = 'ct')) ->> 'state') = 'wait', 'C2 정리 전: 상태 wait (아직 열리지 않았어요)');
select pg_temp.ok((select tier from ln_tier((select val from v where k = 'ct'))) = 'public', 'C3 정리 전: 종목은 안 열려요 (① 공개)');
select pg_temp.ok((select count(*) from ln_ticket_hits h join ln_tickets t on t.id = h.ticket_id where t.token = (select val from v where k = 'ct')) = 0, 'C4 열리기 전 누른 건 유입으로 안 세요');
select pg_temp.ok((select not (bc_feed2((select val from v where k = 'ct')) ? 'ticket') or (bc_feed2((select val from v where k = 'ct')) -> 'ticket') = 'null'::jsonb), 'C5 bc_feed2: 입장권 정보 없음');
do $$ begin perform ops_ticket_extend((select id from ln_tickets where token = (select val from v where k = 'ct')), 30); raise exception 'X'; exception when others then perform pg_temp.ok(sqlerrm like '%아직 열리지 않은%', 'C6 열리기 전에는 30분 늘리기 막음'); end $$;
-- 정리 공개 → 바로 열림, 닫힘 = 공개 +30분
update bc_episodes set published = true, picks = '[{"stock_code":"000660","stock_name":"SK하이닉스","kind":"open","expert_id":"x1","expert_name":"최서우"}]' where id = (select val::bigint from v where k = 'ep');
select pg_temp.ok((select published_at is not null from bc_episodes where id = (select val::bigint from v where k = 'ep')), 'C7 공개하면 published_at 자동 기록');
select pg_temp.ok((ln_ticket_status((select val from v where k = 'ct')) ->> 'state') = 'open', 'C8 공개 순간 열림');
select pg_temp.ok((select tier = 'ticket' and ticket_until = (select published_at + interval '30 minutes' from bc_episodes where id = (select val::bigint from v where k = 'ep')) from ln_tier((select val from v where k = 'ct'))), 'C9 닫힘 = 공개 +30분');
select pg_temp.ok(jsonb_array_length((select e -> 'picks' from jsonb_array_elements(bc_feed2((select val from v where k = 'ct')) -> 'episodes') e where (e ->> 'id')::bigint = (select val::bigint from v where k = 'ep'))) = 1, 'C10 bc_feed2: 그 회차 종목이 열려요');
-- 내용을 고쳐 저장해도(공개 상태 유지) 공개 시각은 그대로
update bc_episodes set published_at = published_at - interval '40 minutes' where id = (select val::bigint from v where k = 'ep');
update bc_episodes set note = '고침' where id = (select val::bigint from v where k = 'ep');
select pg_temp.ok((select now() - published_at > interval '39 minutes' from bc_episodes where id = (select val::bigint from v where k = 'ep')), 'C11 다시 저장해도 공개 시각이 안 바뀌어요');
-- 공개 +40분 → 닫힘 (발급은 그보다 앞서야 하니 발급 시각도 옮겨요)
update ln_tickets set created_at = now() - interval '2 hours' where token = (select val from v where k = 'ct');
select pg_temp.ok((ln_ticket_status((select val from v where k = 'ct')) ->> 'state') = 'closed', 'C12 공개 +30분 지나면 닫힘');
select pg_temp.ok((select tier from ln_tier((select val from v where k = 'ct'))) = 'public', 'C13 닫힌 뒤는 ① 공개');
select pg_temp.ok((select late from ln_ticket_hits h join ln_tickets t on t.id = h.ticket_id where t.token = (select val from v where k = 'ct') order by h.id desc limit 1), 'C14 닫힌 뒤 누른 건 「만료 뒤 시도」');
-- 닫힌 링크 30분 늘리기 → 지금 +30분
select ops_ticket_extend((select id from ln_tickets where token = (select val from v where k = 'ct')), 30);
select pg_temp.ok((ln_ticket_status((select val from v where k = 'ct')) ->> 'state') = 'open', 'C15 닫힌 링크도 30분 늘리면 다시 열려요');

-- ── D. 운영자가 정한 열림 시각 ──
-- D-1 정리 전에 만들고 열림 시각을 1시간 뒤로: 공개돼도 그 시각까지 wait, 그 뒤 +30분
insert into v select 'ep2', ops_ticket_prepare('gosu', '2026-12-22') ->> 'id';
do $$ begin perform ops_ticket_issue((select val::bigint from v where k = 'ep2'), 'r1', 'main', now() - interval '2 hours'); raise exception 'X'; exception when others then perform pg_temp.ok(sqlerrm like '%이미 지났어요%', 'D1 지난 시각으로는 못 정해요'); end $$;
insert into v select 'd', split_part(split_part(ops_ticket_issue((select val::bigint from v where k = 'ep2'), 'r2', 'main', now() + interval '1 hour') ->> 'url', 't=', 2), '#', 1);
update bc_episodes set published = true where id = (select val::bigint from v where k = 'ep2');
select pg_temp.ok((ln_ticket_status((select val from v where k = 'd')) ->> 'state') = 'wait', 'D2 공개됐어도 정한 시각 전이면 wait');
select pg_temp.ok(((ln_ticket_status((select val from v where k = 'd')) ->> 'opens_at')::timestamptz - now()) between interval '59 minutes' and interval '61 minutes', 'D3 화면에 열리는 시각을 알려 줘요');
-- 정한 시각이 지난 것처럼: opens_at · 발급 시각을 10분 전으로
update ln_tickets set opens_at = now() - interval '10 minutes', created_at = now() - interval '3 hours' where token = (select val from v where k = 'd');
update bc_episodes set published_at = now() - interval '20 minutes' where id = (select val::bigint from v where k = 'ep2');
select pg_temp.ok((select tier = 'ticket' and ticket_until = (select opens_at + interval '30 minutes' from ln_tickets where token = (select val from v where k = 'd')) from ln_tier((select val from v where k = 'd'))), 'D4 정한 시각에 열리고 +30분에 닫혀요');
-- D-2 정한 시각이 공개보다 이르면: 공개 순간에 열려요
insert into v select 'ep3', ops_ticket_prepare('gosu', '2026-12-29') ->> 'id';
insert into v select 'e', split_part(split_part(ops_ticket_issue((select val::bigint from v where k = 'ep3'), 'r1', 'main', now() + interval '5 minutes') ->> 'url', 't=', 2), '#', 1);
update ln_tickets set opens_at = now() - interval '5 minutes', created_at = now() - interval '1 hour' where token = (select val from v where k = 'e');
select pg_temp.ok((ln_ticket_status((select val from v where k = 'e')) ->> 'state') = 'wait', 'D5 정한 시각이 지나도 정리 전이면 안 열려요');
update bc_episodes set published = true where id = (select val::bigint from v where k = 'ep3');
select pg_temp.ok((select ticket_until = (select published_at + interval '30 minutes' from bc_episodes where id = (select val::bigint from v where k = 'ep3')) from ln_tier((select val from v where k = 'e'))), 'D6 그때는 공개 순간 +30분');
-- D-3 열림 시각 바꾸기 (열리기 전만)
insert into v select 'ep4', ops_ticket_prepare('gosu', '2027-01-05') ->> 'id';
insert into v select 'f', (ops_ticket_issue((select val::bigint from v where k = 'ep4'), 'r1', 'main', null) ->> 'id');
select ops_ticket_set_open((select val::bigint from v where k = 'f'), now() + interval '2 hours');
select pg_temp.ok((select opens_at > now() + interval '119 minutes' from ln_tickets where id = (select val::bigint from v where k = 'f')), 'D7 열리기 전에는 열림 시각을 바꿀 수 있어요');
do $$ begin perform ops_ticket_set_open((select id from ln_tickets where token = (select val from v where k = 'ct')), null); raise exception 'X'; exception when others then perform pg_temp.ok(sqlerrm like '%이미 열렸거나%', 'D8 열린 링크는 열림 시각을 못 바꿔요'); end $$;
-- D-4 열리기 전 「지금 닫기」 → 공개돼도 안 열려요
select ops_ticket_extend((select val::bigint from v where k = 'f'), 0);
update bc_episodes set published = true where id = (select val::bigint from v where k = 'ep4');
select pg_temp.ok((select state from ln_ticket_win((select t from ln_tickets t where id = (select val::bigint from v where k = 'f')))) = 'closed', 'D9 열리기 전에 닫은 링크는 공개돼도 닫혀 있어요');

-- ── E. 재방: 발급 +30분 ──
insert into v select 'r', split_part(split_part(ops_ticket_issue((select val::bigint from v where k = 'ep'), 'r1', 're', now() + interval '5 hours') ->> 'url', 't=', 2), '#', 1);
select pg_temp.ok((select tier = 'ticket' and abs(extract(epoch from ticket_until - (now() + interval '30 minutes'))) < 2 from ln_tier((select val from v where k = 'r'))), 'E1 재방은 바로 열리고 발급 +30분에 닫혀요 (열림 시각 무시)');
update ln_tickets set until = now() - interval '1 minute', created_at = now() - interval '31 minutes' where token = (select val from v where k = 'r');
select pg_temp.ok((select tier from ln_tier((select val from v where k = 'r'))) = 'public', 'E2 재방 +30분 지나면 닫힘');

-- ── F. 이미 정리된 회차에 지금 본방 링크 (예전 방식) = 발급 +30분 ──
insert into v select 'g', split_part(split_part(ops_ticket_issue(1, 'r2', 'main', null) ->> 'url', 't=', 2), '#', 1);
select pg_temp.ok((select tier = 'ticket' and abs(extract(epoch from ticket_until - (now() + interval '30 minutes'))) < 2 from ln_tier((select val from v where k = 'g'))), 'F1 정리 끝난 회차에 지금 만들면 지금 +30분 (예전과 같아요)');

-- ── G. 제한 회원 · 없는 링크 · 운영실 목록 ──
select pg_temp.ok((ln_ticket_status('NOPE-zzzzzzzzzzzzzzzz') ->> 'state') = 'bad', 'G1 없는 링크 bad');
select pg_temp.ok((select bad_ticket from ln_tier('NOPE-zzzzzzzzzzzzzzzz')), 'G2 ln_tier 도 bad_ticket');
insert into site_config values ('limit_switch', '{"on":true}') on conflict (key) do update set value = excluded.value;
insert into ln_limits (kind, value_hash, shown) values ('uid', encode(extensions.digest('11111111-1111-1111-1111-111111111111', 'sha256'), 'hex'), '1111…');
select set_config('request.uid', '11111111-1111-1111-1111-111111111111', false), set_config('request.jwt', '{"is_anonymous":false}', false);
select pg_temp.ok((ln_ticket_status((select val from v where k = 'g')) ->> 'state') = 'none', 'G3 제한 회원에게는 상태를 안 알려 줘요');
select pg_temp.ok((select tier from ln_tier((select val from v where k = 'g'))) = 'public', 'G4 제한 회원은 그대로 ① 공개');
select set_config('request.uid', '', false), set_config('request.jwt', '', false);
select pg_temp.ok((select count(*) from jsonb_array_elements(ops_ticket_eps(10)) e where e ->> 'program_id' = 'gosu' and (e ->> 'air_date')::date > current_date) >= 2, 'G5 운영실 목록에 미리 만든 회차가 나와요');
select pg_temp.ok((select bool_and(t ? 'state' and t ? 'url') from jsonb_array_elements(ops_ticket_eps(10)) e, jsonb_array_elements(e -> 'tickets') t), 'G6 운영실 목록에 링크 상태 · 주소');
-- 권한
select pg_temp.ok(not has_function_privilege('anon', 'public.ops_ticket_prepare(text, date)', 'execute'), 'G7 로그인 전(anon)은 운영 함수 실행 못 해요');
select pg_temp.ok(has_function_privilege('anon', 'public.ln_ticket_status(text)', 'execute'), 'G8 링크 상태는 누구나');
select pg_temp.ok(not has_function_privilege('anon', 'public.ln_ticket_win(public.ln_tickets)', 'execute'), 'G9 내부 계산 함수는 막혀 있어요');
select 'ALL PASS';
