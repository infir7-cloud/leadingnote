// ln-v3.js 만들기: head.js + (01 CSS 가공 + legacy-map.css)
// 다시 만들기: node scripts/ln-v3-gen.mjs design/ln-v3-src/01_ln-ui-v3.css app/ln-v3.js
// (색·부품을 바꿀 때는 design/ 쪽 원본을 고친 뒤 이 명령으로 app/ln-v3.js 를 새로 만들어요)
import { readFileSync, writeFileSync } from "node:fs";
const [src01, out] = process.argv.slice(2);
const lines = readFileSync(src01, "utf8").split("\n");
const sec = (a, b) => lines.slice(a - 1, b - 1).join("\n"); // 1-based [a, b)
const find = (t) => lines.findIndex((l) => l.includes(t)) + 1;
const L = find("라이트 = Silver Blue"), D = find("다크 = Navy Mirage"), SYS = find("기기 설정 따르기"), SZ = find("===== 글자 크기"), BG = find("===== 바탕"), TX = find("===== 글자 =====");
if (![L, D, SYS, SZ, BG, TX].every((n) => n > 0)) throw new Error("01 CSS 구획을 찾지 못했어요");
let light = sec(L, D).replace(':root, :root[data-theme="light"] {', "html:root:root:root {");
let dark = sec(D, SYS).replace(':root[data-theme="dark"] {', 'html:root:root:root[data-v3="dark"] {');
if (!light.includes("html:root:root:root {") || !dark.includes('[data-v3="dark"]')) throw new Error("선택자 바꾸기 실패");
// 옛 색 --raise 자리 (카드보다 살짝 들어간 칸)
// (12/9) 2030 스킨: 값이 바뀌어도 --ln-inset 줄 바로 뒤에 넣어요
light = light.replace(/(--ln-inset: #[0-9A-Fa-f]{6};)/, "$1\n  --ln-raise: #F7F8FA;");
dark = dark.replace(/(--ln-inset: #[0-9A-Fa-f]{6};)/, "$1\n  --ln-raise: #1C2540;");
if (!light.includes("--ln-raise") || !dark.includes("--ln-raise")) throw new Error("--ln-raise 넣기 실패");
// 다크에 글꼴·카카오 변수가 빠져 있어 라이트 값을 그대로 써요(같은 문서라 상속됨) — 확인만
const rest = sec(SZ, BG) + "\n" + lines.slice(TX - 1).join("\n");
const map = readFileSync(new URL("../design/ln-v3-src/legacy-map.css", import.meta.url), "utf8");
const css = [light, dark, rest, map].join("\n")
  .replace(/\/\*[\s\S]*?\*\//g, "")   // 주석 빼기 (원문은 design/ 에 있어요)
  .replace(/\n\s*\n+/g, "\n").trim();
const head = readFileSync(new URL("../design/ln-v3-src/head.js", import.meta.url), "utf8");
writeFileSync(out, head.replace("__CSS__", JSON.stringify(css)) + "})();\n");
console.log("ok", out, css.length, "chars");
