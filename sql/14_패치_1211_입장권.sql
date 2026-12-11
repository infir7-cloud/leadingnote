-- 리딩노트 12/11 운영실 입장권 「링크 만들기」 (실서버 적용 완료: migration ticket_fixed_window_1211)
-- 화면: 링크 만들기 → 프로그램 · 시작 시각 · 종료 시각 → 확인. 정리 여부 · 방송 요일과 상관없이 미리 만들 수 있어요.
-- ln_tickets.fixed = true 인 링크는 opens_at ~ until 에만 열려요(ln_ticket_win 맨 앞 분기). 기존 링크 동작은 그대로예요.
-- 실제 적용 SQL 전문은 Supabase 마이그레이션 기록(ticket_fixed_window_1211)에 있어요.
alter table public.ln_tickets add column if not exists fixed boolean not null default false;
-- ln_ticket_win: if t.fixed and t.opens_at is not null and t.until is not null then (시작~종료로 판정) 분기 추가
-- ops_ticket_issue_all(p_program text, p_from timestamptz, p_until timestamptz): 그 날 회차가 없으면 빈 회차를 만들고, 활성 방마다 fixed 링크 1개씩
-- (추가) ticket_after_midnight_1211: 새벽 6시 전 시작이면 전날 회차에 붙여요(자정 넘은 재방)
