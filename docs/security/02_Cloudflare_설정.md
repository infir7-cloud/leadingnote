# Cloudflare 앞단 설정 안내 (무료 플랜)

## 0. 네임서버 변경 — 이미 되어 있어요
leadingnote.co.kr은 이미 Cloudflare 네임서버(zahir.ns.cloudflare.com / keyla.ns.cloudflare.com)를 쓰고 있어요. 가비아에서 바꿀 것은 없어요.
확인만 해 주세요: Cloudflare 대시보드 → leadingnote.co.kr → **DNS → Records**
- [ ] 구글 서치콘솔 TXT 레코드(`google-site-verification=UJD1…`)가 있어요 (12/4 확인: 있음)
- [ ] 네이버 서치어드바이저를 쓰면 그 TXT/메타 인증도 남아 있어요

## 1. SSL/TLS
- [ ] SSL/TLS → Overview → 암호화 모드 **Full (strict)**
- [ ] SSL/TLS → Edge Certificates → **Always Use HTTPS** 켜기
- [ ] 같은 화면 → **Minimum TLS Version: TLS 1.2**
- (HSTS는 사이트 응답 헤더로 이미 넣었어요. 대시보드의 HSTS는 켜지 않아도 돼요)

## 2. 봇 차단
- [ ] Security → Bots → **Block AI bots** 켜기 (AI 학습 크롤러 차단)
- [ ] Security → Bots → **Bot Fight Mode**: 켜되, **켠 뒤 카카오톡에 리딩노트 링크(/l/…)를 보내 미리보기가 뜨는지 꼭 확인**하세요.
  카카오 미리보기 수집기는 '검증된 봇'이 아니라서 막힐 수 있어요. 미리보기가 안 뜨면 Bot Fight Mode는 끄세요(무료 플랜은 예외를 못 둬요).
  또 health-watch(GitHub)가 계속 실패하면 Bot Fight Mode 때문일 수 있어요. 알려 주시면 맞춰 고칠게요.
- [ ] Security → Settings → **Browser Integrity Check** 켜기(기본값)

## 3. WAF
- [ ] Security → WAF → **Managed rules**: 무료로 주는 "Cloudflare Free Managed Ruleset" 켜기(기본 켜짐)

### 사용자 정의 규칙 (Security → WAF → Custom rules → Create rule) — 무료 5개까지
위에서 아래 순서로 만들어요.

**규칙 1 · 검증된 검색봇 통과**
- 이름: 검색엔진 통과
- 식(Edit expression): `(cf.client.bot)`
- 동작: **Skip** → "All remaining custom rules" 선택
- 네이버 Yeti·Googlebot·Daum·bingbot은 Cloudflare 검증 봇 목록에 있어요.

**규칙 2 · AI·SEO 수집 봇 차단**
- 이름: 수집 봇 차단
- 식:
```
(http.user_agent contains "GPTBot") or (http.user_agent contains "ClaudeBot") or (http.user_agent contains "anthropic-ai") or (http.user_agent contains "CCBot") or (http.user_agent contains "Bytespider") or (http.user_agent contains "meta-externalagent") or (http.user_agent contains "cohere") or (http.user_agent contains "Diffbot") or (http.user_agent contains "Omgilibot") or (http.user_agent contains "Timpibot") or (http.user_agent contains "ImagesiftBot") or (http.user_agent contains "AhrefsBot") or (http.user_agent contains "SemrushBot") or (http.user_agent contains "MJ12bot") or (http.user_agent contains "DotBot") or (http.user_agent contains "PetalBot")
```
- 동작: **Block**

**규칙 3 · 운영실 잠금**
- 이름: 운영실
- 식: `(starts_with(http.request.uri.path, "/app/ops"))`
- 동작: **Managed Challenge** (사람 확인). 사무실·집 IP가 고정이면 대신
  `(starts_with(http.request.uri.path, "/app/ops") and not ip.src in {사무실IP 집IP})` → **Block**
- 더 단단하게: Zero Trust → Access → Applications → Self-hosted → 도메인 `leadingnote.co.kr`, 경로 `app/ops` → 정책 "Emails: 운영자 이메일" → 로그인 방식 One-time PIN (무료 50명).
- 참고: 이 잠금은 '운영실 화면'만 가려요. 운영 기능(서버 함수)은 Supabase 쪽에서 운영자 권한 + 2단계 인증으로 따로 막혀 있어요.

## 4. 요청 횟수 제한 (Security → WAF → Rate limiting rules) — 무료 1개
- 이름: 과다 요청
- 식: `(http.host eq "leadingnote.co.kr")`
- 기준: **같은 IP**, 10초에 **150회** 넘으면 → **Block**, 10초 동안
- 이유: 화면 한 번 여는 데 파일 20~30개를 받아요. 사람은 넘지 않고, 긁어 가는 프로그램만 걸리는 넉넉한 값이에요.
- 주의: 요청서의 `/api/*` 주소는 리딩노트에 없어요. 데이터 API는 Supabase(supabase.co) 주소라 Cloudflare 횟수 제한이 닿지 않아요.

## 5. 캐시
- 정적 파일 캐시는 사이트 응답 헤더(`_headers`)로 이미 설정돼 있어요: js·css 1년(주소에 지문), 화면 1분.
- [ ] Caching → Configuration → Browser Cache TTL: **Respect Existing Headers**
- [ ] Speed → Optimization: Brotli 켜기(기본)

## 6. 알림 (Notifications → Add)
- [ ] **HTTP DDoS Attack Alert** (무료)
- [ ] 무료 플랜은 403·429·5xx 급증 알림을 따로 주지 않아요. 대신 GitHub의 health-watch가 한 시간마다 사이트·서버를 확인하고, 실패하면 메일이 가요.

## 반영 후 확인 (제가 확인해 드릴 수 있어요)
- `curl -A "Yeti" https://leadingnote.co.kr/app/` → 200
- `curl -A "Googlebot" https://leadingnote.co.kr/app/` → 200
- `curl -A "GPTBot" https://leadingnote.co.kr/app/` → 403
- securityheaders.com 에서 leadingnote.co.kr 등급 확인
