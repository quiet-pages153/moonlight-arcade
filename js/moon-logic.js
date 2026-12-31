(() => {
'use strict';
// 별빛 네모로직 (2026-12-27). 문제는 js/logic-puzzles.js, 문제 검사는 review/logic/check.js.
// 규칙: 칠한 칸이 틀리면 바로 알려 주고 하트 -1. 끝났을 때 남은 하트 = 별. ✕는 메모라서 틀려도 벌이 없다.
const PUZZLES = window.moonlightLogicPuzzles;
if (!PUZZLES) return; // 문제 파일을 못 받았으면 다른 게임은 그대로 두고 여기서 멈춤
const TIERS = {easy: '쉬움', normal: '보통', hard: '어려움'};
const REST_EVERY = 3; // 오늘 새 그림을 이만큼 모을 때마다 토끼가 쉬어 가자고 말한다
const HEARTS = 3, HINTS = 3, LONG_PRESS = 350;
const KEY = 'moonlight-logic-v1';
const byTier = t => PUZZLES.filter(p => p.tier === t);
const findPuzzle = id => PUZZLES.find(p => p.id === id);

let saved;
try { saved = JSON.parse(localStorage.getItem(KEY)); } catch {}
const records = {tier: Object.hasOwn(TIERS, saved?.tier) ? saved.tier : 'easy', learned: saved?.learned === true,
  music: saved?.music !== false, effects: saved?.effects !== false, tipX: saved?.tipX === true, day: {date: String(saved?.day?.date || ''), n: Math.max(0, saved?.day?.n | 0)}, done: {}, current: {}};
for (const p of PUZZLES) {
  const d = saved?.done?.[p.id];
  if (d && d.stars >= 1 && d.stars <= 3 && Number.isFinite(d.time) && d.time >= 0) records.done[p.id] = {stars: Math.floor(d.stars), time: d.time};
}
// 하던 판은 그림마다 따로 저장한다 (다른 그림을 골라도 지워지지 않게)
for (const p of PUZZLES) {
  const c = saved?.current?.[p.id], sol = p.rows.join('');
  if (c && typeof c.cells === 'string' && c.cells.length === sol.length && /^[0-3]+$/.test(c.cells) && [...c.cells].every((v, i) => v === '1' ? sol[i] !== '.' : v !== '3' || sol[i] === '.') && [...sol].some((k, i) => k !== '.' && c.cells[i] !== '1'))
    records.current[p.id] = {cells: c.cells, at: Number.isFinite(c.at) ? c.at : 0, hearts: Math.min(HEARTS, Math.max(0, c.hearts | 0)), hints: Math.min(HINTS, Math.max(0, c.hints | 0)), time: Number.isFinite(c.time) && c.time >= 0 ? c.time : 0};
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(records)); } catch {} }

function clueOf(line) {
  const out = []; let n = 0;
  for (const v of line) { if (v) n++; else if (n) { out.push(n); n = 0; } }
  if (n) out.push(n);
  return out;
}
// 한 줄에서 지금 확정할 수 있는 칸 (0 모름, 1 칠함, 2 빈칸). 힌트가 쓴다.
function solveLine(clue, line) {
  const L = line.length, memo = new Map(), fill = new Uint8Array(L), blank = new Uint8Array(L);
  function go(k, p) {
    const key = k * 100 + p;
    if (memo.has(key)) return memo.get(key);
    let ok = false;
    if (k === clue.length) {
      ok = !line.slice(p).includes(1);
      if (ok) for (let i = p; i < L; i++) blank[i] = 1;
    } else for (let s = p; s + clue[k] <= L; s++) {
      if (s > p && line[s-1] === 1) break;
      const e = s + clue[k];
      if (line.slice(s, e).includes(2) || (e < L && line[e] === 1)) continue;
      if (go(k+1, Math.min(L, e+1))) {
        ok = true;
        for (let i = p; i < s; i++) blank[i] = 1;
        for (let i = s; i < e; i++) fill[i] = 1;
        if (e < L) blank[e] = 1;
      }
    }
    memo.set(key, ok);
    return ok;
  }
  go(0, 0);
  return line.map((v, i) => v || (fill[i] && !blank[i] ? 1 : blank[i] && !fill[i] ? 2 : 0));
}

// 그림: 밤하늘, 달토끼 화가(보통·기쁨·놀람 3칸)
const ART = {sky: "assets/sprites/bg-sky.png", rabbit: "assets/sprites/logic-rabbit.png"};
const style = document.createElement('style');
style.textContent = `
main:has(#lg-game:not([hidden])){width:100%;border-inline:0}
#lg-game,#lg-game *{box-sizing:border-box}
#lg-game [hidden],#lg-game[hidden]{display:none!important}
#lg-game{position:relative;height:100%;overflow:hidden;background:#170730 url("${ART.sky}") center top/cover no-repeat;color:#fff;font:750 16px/1.3 MoonJua,system-ui,sans-serif;word-break:keep-all}
#lg-stage{position:relative;max-width:510px;height:100%;margin:auto;display:flex;flex-direction:column;gap:8px;padding:max(8px,env(safe-area-inset-top)) 10px max(10px,env(safe-area-inset-bottom))}
#lg-game button:not(.tile):not(.lg-plain):not(.lg-key):not(.lg-pic){font:inherit;color:#fff;border:2px solid #b994f0;background:#3c2560;border-radius:22px;padding:0 12px;height:34px;cursor:pointer;white-space:nowrap}
#lg-game #lg-top button,#lg-game #lg-bookback{height:38px;border:0;background:#4a2d78;box-shadow:inset 0 -3px #2c1850,inset 0 2px #7d5bb8}
#lg-game #lg-back,#lg-game #lg-pause,#lg-game #lg-bookback{width:38px;padding:0}
#lg-top{position:relative;display:flex;align-items:center;gap:6px}
#lg-pause{margin-left:auto}
#lg-hearts{position:absolute;left:50%;top:0;height:38px;translate:-50% 0;display:flex;align-items:center;gap:6px}
#lg-hearts i{font-style:normal;font-size:27px;line-height:1;color:#ff7aa8;text-shadow:0 2px 0 #5c1440}
#lg-hearts i.off{color:#56407c;text-shadow:none}
#lg-hearts i.pop{animation:lg-heart .7s}
@keyframes lg-heart{0%{color:#fff;transform:scale(2.4)}40%{color:#ff3d7d;transform:scale(1.8) rotate(14deg)}100%{transform:none}}
#lg-floor{position:relative;flex:none;height:150px}
#lg-rabbit{position:absolute;left:-6px;bottom:0;width:142px;height:142px;background:url("${ART.rabbit}") 0 0/300% 100% no-repeat}
#lg-rabbit.happy{background-position:50% 0;animation:lg-hop .45s 2}
#lg-rabbit.shock{background-position:100% 0;animation:lg-shake .35s}
@keyframes lg-hop{50%{transform:translateY(-16px)}}
#lg-msg{position:absolute;left:128px;right:0;bottom:78px;min-height:40px;padding:6px 12px;border-radius:14px;display:flex;align-items:center;justify-content:center;text-align:center;font-size:15px;line-height:1.3;font-weight:800;background:#fff8ea;color:#3a1a52;box-shadow:0 4px 10px #0007}
#lg-msg,#lg-instruction{text-wrap:balance}
#lg-msg:empty{visibility:hidden}
#lg-msg::before{content:'';position:absolute;left:-9px;bottom:13px;border:7px solid transparent;border-right-color:#fff8ea;border-left:0}
#lg-floor.end{height:112px}
#lg-floor.end #lg-rabbit{width:112px;height:112px}
#lg-floor.end #lg-msg{left:104px;bottom:40px}
#lg-msg.gold{background:#ffdc74}
#lg-msg.gold::before{border-right-color:#ffdc74}
#lg-floor.teach{height:auto;padding-bottom:142px}
#lg-guide{position:relative;padding:9px 12px;border-radius:14px;background:#fff8ea;color:#3a1a52;font-weight:800;line-height:1.4;box-shadow:0 4px 10px #0007;display:flow-root}
#lg-guide::before{content:'';position:absolute;left:58px;bottom:-9px;border:8px solid transparent;border-top-color:#fff8ea;border-bottom:0}
#lg-guide b{color:#a33a00}
#lg-game #lg-skip{float:right;margin:0 0 3px 6px;font-size:14px;padding:0 10px;height:32px}
#lg-game #lg-next{margin-left:6px;height:32px}
#lg-space{position:relative;flex:1;min-height:0;display:flex;align-items:center;justify-content:center}
#lg-board{position:relative;z-index:0;display:grid;width:max-content;gap:var(--gap);padding:var(--pad);margin-bottom:23px;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;outline:none;grid-template-columns:var(--cw) repeat(var(--w),var(--cell));grid-template-rows:var(--ch) repeat(var(--h),var(--cell))}
/* 밤하늘에 걸린 금색 액자: 테두리, 모서리 보석, 이름표 */
#lg-frame{position:absolute;z-index:-1;background:#140a2c;box-shadow:0 0 0 2px #4b230f,0 0 0 4px #ffe9a6,0 0 0 9px #e9a93c,0 0 0 11px #b86e22,0 0 0 13px #5a2d12,0 14px 26px 10px #0009;transition:box-shadow .5s}
#lg-board.framed #lg-frame{box-shadow:0 0 0 2px #4b230f,0 0 0 4px #ffe9a6,0 0 0 9px #e9a93c,0 0 0 11px #b86e22,0 0 0 13px #5a2d12,0 0 44px 20px #ffc54a88}
#lg-frame i{position:absolute;width:17px;height:17px;margin:-8.5px;rotate:45deg;background:#fff0b8;box-shadow:inset -3px -3px #d8902c,0 0 0 2px #5a2d12}
#lg-frame i:nth-child(1){left:-6px;top:-6px}#lg-frame i:nth-child(2){right:-6px;top:-6px}#lg-frame i:nth-child(3){left:-6px;bottom:-6px}#lg-frame i:nth-child(4){right:-6px;bottom:-6px}
#lg-tag{position:absolute;z-index:3;translate:-50% 0;height:30px;padding:0 14px;display:flex;align-items:center;gap:9px;border-radius:5px;background:linear-gradient(#ffe7a0,#e2a03a);box-shadow:inset 0 0 0 2px #fff3c4,0 0 0 2px #5a2d12,0 5px 10px #0008;color:#3a1a08;font-size:16px;font-weight:900;white-space:nowrap;font-variant-numeric:tabular-nums}
#lg-time{font-size:14px;font-weight:800}
.lg-clue{display:flex;border-radius:6px;color:#f6ecff;font-size:var(--cf);line-height:1;font-weight:900;font-variant-numeric:tabular-nums}
#lg-board.framed>:not(#lg-frame):not(#lg-tag):not(#lg-pic){visibility:hidden}
.lg-clue.row{align-items:center;justify-content:flex-end;gap:5px;padding-right:6px;margin-right:12px}
.lg-clue.col{flex-direction:column;align-items:center;justify-content:flex-end;gap:2px;padding-bottom:4px;margin-bottom:12px}
.lg-clue i{font-style:normal}
.lg-clue i.ok{color:#a58fd6}
.lg-clue.at{background:#5b3a92}
.lg-clue.hint,.lg-clue.lg-target{background:#ffdc74;color:#2a1240}
.lg-clue.hint i.ok,.lg-clue.lg-target i.ok{color:#7a4c12}
.lg-cell{position:relative;border-radius:3px;display:grid;place-items:center;background:#45317c;box-shadow:inset 0 2px #5d469c}
.lg-cell.x,.lg-cell.bad{background:#1f1343;box-shadow:none}
.lg-cell.x::after,.lg-cell.bad::after,#lg-mark::after{content:'';width:40%;aspect-ratio:1;background:#9a80d0;clip-path:polygon(16% 0,50% 34%,84% 0,100% 16%,66% 50%,100% 84%,84% 100%,50% 66%,16% 100%,0 84%,34% 50%,0 16%)}
.lg-cell.bad{background:#5e1640}
.lg-cell.bad::after{background:#ff9fc6}
.lg-cell.on{background:linear-gradient(#ffeaa4,#ffb83a);box-shadow:inset 0 -3px #cf7f1c,inset 0 2px #fff7d6}
.lg-cell.new{animation:lg-pop .3s var(--d,0ms) backwards}
.lg-cell.x.new{animation-name:lg-xpop}
.lg-cell.sweep{animation:lg-sweep .5s var(--d,0ms)}
.lg-cell.boom{z-index:2;animation:lg-boom .5s}
.lg-cell.pre{background:#ffdc74;box-shadow:inset 0 0 0 3px #fff6cf}
.lg-cell.prex{background:#8b5fd0;box-shadow:inset 0 0 0 3px #e2cfff}
.lg-cell.hint{box-shadow:inset 0 0 0 3px #ffdc74}
.lg-cell.lg-target{animation:lg-target 1s ease-in-out infinite alternate}
#lg-board:focus-visible .cursor{outline:3px solid #fff;outline-offset:-3px;z-index:1}
#lg-board.shake{animation:lg-shake .35s}
@keyframes lg-pop{0%{transform:scale(.4);background:#fff}60%{transform:scale(1.22);box-shadow:0 0 18px 6px #ffd36b}}
@keyframes lg-xpop{0%{transform:scale(.6)}60%{transform:scale(1.1)}}
@keyframes lg-sweep{35%{transform:scale(1.2);filter:brightness(1.7);box-shadow:0 0 20px 7px #ffe9a0;z-index:1}}
@keyframes lg-boom{0%{transform:scale(1.7);background:#fff}40%{transform:scale(1.3);background:#ff3d7d;box-shadow:0 0 24px 8px #ff5a8a}}
@keyframes lg-target{from{box-shadow:inset 0 0 0 3px #ffdc74}to{background:#6a4da8;box-shadow:inset 0 0 0 5px #ffc440}}
@keyframes lg-shake{20%,60%{transform:translateX(-6px)}40%,80%{transform:translateX(6px)}}
.lg-line{position:absolute;background:#a98be0;border-radius:2px;pointer-events:none;z-index:1}
#lg-count{position:absolute;z-index:6;min-width:44px;height:40px;padding:0 10px;display:grid;place-items:center;border-radius:14px;background:#ffdc74;color:#2a1240;font-size:24px;font-weight:900;box-shadow:0 4px 14px #000a;pointer-events:none;transform:translate(-50%,-100%)}
#lg-count.x{background:#8b5fd0;color:#fff}
#lg-pic{position:absolute;z-index:2;image-rendering:pixelated;pointer-events:none;opacity:0;animation:lg-pic .6s .1s forwards}
@keyframes lg-pic{to{opacity:1}}
#lg-fx{position:absolute;inset:0;width:100%;height:100%;z-index:7;pointer-events:none}
#lg-flash{position:absolute;inset:0;z-index:8;pointer-events:none;background:radial-gradient(circle at 50% 50%,#fff6cf 0,#ffd36bcc 30%,#ffd36b00 72%);animation:lg-flash .6s ease-out both}
@keyframes lg-flash{0%{opacity:0}15%{opacity:.85}100%{opacity:0}}
#lg-big{position:absolute;left:50%;top:15%;z-index:9;pointer-events:none;white-space:nowrap;font-size:46px;font-weight:900;color:#ffe9a0;text-shadow:2px 0 #6b2a8a,-2px 0 #6b2a8a,0 2px #6b2a8a,0 -2px #6b2a8a,1.5px 1.5px #6b2a8a,-1.5px 1.5px #6b2a8a,1.5px -1.5px #6b2a8a,-1.5px -1.5px #6b2a8a,0 5px 0 #6b2a8a,2px 5px 0 #6b2a8a,-2px 5px 0 #6b2a8a,0 0 24px #ffd36b;animation:lg-big 2.2s both}
@keyframes lg-big{0%{transform:translate(-50%,-50%) scale(.2) rotate(-8deg);opacity:0}18%{transform:translate(-50%,-50%) scale(1.25) rotate(3deg);opacity:1}30%,84%{transform:translate(-50%,-50%);opacity:1}100%{transform:translate(-50%,-80%) scale(.85);opacity:0}}
#lg-modes{position:absolute;right:0;bottom:4px;display:flex;gap:10px}
.lg-key{position:relative;width:92px;height:64px;padding:0 0 3px;border:0;border-radius:12px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;color:#fff;font:800 14px/1 MoonJua,system-ui,sans-serif;white-space:nowrap;background:linear-gradient(#6b49a8,#4a2f7e);box-shadow:inset 0 -4px #2e1a52,inset 0 3px #9b7bd8,0 4px 10px #0008}
.lg-key:active{transform:translateY(2px)}
.lg-key svg{width:26px;height:26px;fill:#ffdc74}
#lg-mark::after{width:22px;margin:2px;order:-1;background:#fff}
#lg-mark[aria-pressed=true]{color:#ffdc74}
#lg-mark[aria-pressed=true]{box-shadow:inset 0 -4px #2e1a52,inset 0 3px #9b7bd8,0 0 0 3px #ffdc74,0 0 18px 4px #ffd36b99}
#lg-mark[aria-pressed=true]::after{background:#ffdc74}
.lg-key.lg-target{animation:lg-keypulse 1s ease-in-out infinite alternate}
@keyframes lg-keypulse{from{box-shadow:inset 0 -4px #2e1a52,0 0 0 3px #ffdc74}to{box-shadow:inset 0 -4px #2e1a52,0 0 0 5px #ffdc74,0 0 16px 4px #ffd36b}}
#lg-result{max-width:none;width:100%;padding:12px 10px 10px;text-align:center}
#lg-result h2{font-size:18px}
#lg-result p{margin:4px 0 10px;min-height:0;font-size:15px;font-weight:800;color:#fff}
#lg-rest{display:none;color:#ffdc74}
#lg-ractions{display:flex;gap:6px}
#lg-ractions button{flex:1;min-height:38px;padding:0 4px;font-weight:800}
#lg-game .primary{background:#ffe094;color:#241639;border-color:#ffe094}
#lg-overlay,#lg-diff{position:absolute;inset:0;z-index:12;overflow:auto;display:grid;place-items:center;padding:16px;background:#10071dd9}
#lg-card{width:min(100%,290px)}
#lg-actions{display:grid;grid-template-columns:1fr 1fr;gap:6px}
#lg-actions button{grid-column:1/-1}
#lg-actions button.half{grid-column:auto}
#lg-message{white-space:pre-line}
#lg-actions button{width:100%;min-height:40px;font-weight:800}
#lg-diff .difficultyOptions .tile,#lg-diff .difficultyOptions .tile:first-child{display:flex;flex-direction:row;gap:9px;background:#8263ae;color:#fff}
#lg-diff .difficultyOptions .tile::before,#lg-diff .difficultyOptions .tile:first-child::before{background:#2b224d}
#lg-diff .difficultyOptions .tile.sel{background:#ffe1a0;color:#281a40}
#lg-diff .difficultyOptions .tile.sel::before{background:#d3a9f4}
#lg-diff small{font-size:14px;font-weight:800}
#lg-diff .lg-row{display:flex;justify-content:center;gap:8px;margin-top:12px}
#lg-diff .lg-plain{padding:4px 12px;font-weight:800}
#lg-book{position:absolute;inset:0;z-index:13;background:#170730 url("${ART.sky}") center top/cover no-repeat}
#lg-bookin{max-width:510px;height:100%;margin:auto;display:flex;flex-direction:column;gap:10px;padding:max(8px,env(safe-area-inset-top)) 10px 0}
#lg-booktop{display:flex;align-items:center;gap:8px}
#lg-booktop strong{flex:1;font-size:20px;font-weight:900;color:#ffdc74}
#lg-tabs{display:flex;gap:6px}
#lg-game #lg-tabs button{flex:1;padding:0 4px}
#lg-game #lg-tabs button[aria-pressed=true]{background:#ffdc74;color:#2a1240;border-color:#ffdc74}
#lg-list{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain;display:grid;grid-template-columns:repeat(auto-fill,minmax(100px,1fr));gap:4px 10px;align-content:start;padding-top:6px;padding-bottom:calc(16px + env(safe-area-inset-bottom));scrollbar-color:#ad83cf #25143e}
/* 밤하늘에 걸린 금색 액자 */
.lg-pic{display:flex;flex-direction:column;align-items:center;gap:7px;padding:6px 0;border:0;background:none;color:#fff;font:800 14px/1.2 MoonJua,system-ui,sans-serif;text-shadow:0 1px 3px #170730,0 0 6px #170730}
.lg-pic .art{width:92px;height:92px;margin:8px;display:grid;place-items:center;background:#1b0f36;box-shadow:0 0 0 2px #ffe9a6,0 0 0 6px #e9a93c,0 0 0 8px #5a2d12,0 8px 12px 4px #0007}
.lg-pic .art.q{box-shadow:0 0 0 2px #7d6390,0 0 0 6px #523c6c,0 0 0 8px #241238}
.lg-pic.next .art{color:#ffdc74;box-shadow:0 0 0 2px #ffe9a6,0 0 0 6px #e9a93c,0 0 0 8px #5a2d12,0 0 24px 10px #ffd36b66}
.lg-pic canvas{max-width:84px;max-height:84px;image-rendering:pixelated}
.lg-pic .q{font-size:34px;font-weight:900;color:#a58fd6}
.lg-pic em{font-style:normal;color:#ffdc74;letter-spacing:1px}
@media(max-width:350px){#lg-hearts{position:static;translate:none;margin:auto}#lg-hearts i{font-size:23px}#lg-pause{margin-left:0}}
@media(max-height:700px){#lg-stage{gap:4px;padding-top:6px;padding-bottom:6px}#lg-floor{height:106px}#lg-floor.teach{padding-bottom:106px}#lg-floor.end{display:none}#lg-rest{display:block}#lg-rabbit{width:106px;height:106px}#lg-msg{left:100px;bottom:62px;font-size:14px;padding:4px 10px}.lg-key{height:54px}.lg-key svg{width:22px;height:22px}#lg-mark::after{width:18px}}
@media(max-height:620px){#lg-floor{height:94px}#lg-floor.teach{padding-bottom:94px}#lg-rabbit{width:92px;height:92px}#lg-msg{left:88px;bottom:54px;min-height:36px}.lg-key{height:48px;gap:3px}}
/* 눕힌 폰: 판을 오른쪽에 크게 */
@media(max-height:460px) and (orientation:landscape){#lg-hearts{position:static;translate:none;margin:auto}#lg-pause{margin-left:0}#lg-stage{display:grid;max-width:760px;grid-template-columns:300px minmax(0,1fr);grid-template-rows:auto minmax(0,1fr);column-gap:20px}#lg-stage>*{grid-column:1}#lg-space{grid-column:2!important;grid-row:1/-1}#lg-floor,#lg-result{grid-row:2;align-self:end}}
@media(prefers-reduced-motion:reduce){#lg-board.shake,#lg-rabbit,.lg-cell,#lg-pic{animation-duration:.01s!important}}
`;
document.head.append(style);

const shell = document.createElement('section');
shell.id = 'lg-game';
shell.hidden = true;
shell.innerHTML = `<div id="lg-stage"><div id="lg-top"><button id="lg-back" aria-label="오락실로">❮</button><button id="lg-bookopen">그림책</button><span id="lg-hearts" role="img"></span><button id="lg-pause" aria-label="일시정지">Ⅱ</button></div>
<div id="lg-space"><div id="lg-board" tabindex="0" role="group" aria-label="네모로직 판"><div id="lg-frame" aria-hidden="true"><i></i><i></i><i></i><i></i></div><div id="lg-tag"><span id="lg-level"></span><span id="lg-time"></span></div></div></div>
<div id="lg-floor"><div id="lg-rabbit" aria-hidden="true"></div>
<div id="lg-guide" hidden><button id="lg-skip">건너뛰기</button><span id="lg-instruction" aria-live="polite"></span><button id="lg-next" hidden>다음</button></div>
<div id="lg-msg" role="status"></div>
<div id="lg-modes"><button id="lg-hint" class="lg-key"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a7 7 0 0 0-4.3 12.5c.7.6 1.1 1.2 1.3 2l.1.5h5.8l.1-.5c.2-.8.6-1.4 1.3-2A7 7 0 0 0 12 2zM9.4 18.5l.2 1.2A2.4 2.4 0 0 0 12 21.8a2.4 2.4 0 0 0 2.4-2.1l.2-1.2z"/></svg><span id="lg-hintlbl"></span></button><button id="lg-mark" class="lg-key" aria-pressed="false">✕ 표시</button></div></div>
<div id="lg-result" class="panel" hidden><h2 id="lg-rtitle"></h2><p id="lg-rmsg"></p><div id="lg-ractions"></div></div></div>
<div id="lg-diff" hidden role="dialog" aria-modal="true" aria-labelledby="lg-diff-title"><div class="difficultyPanel"><h2 id="lg-diff-title">난이도 선택</h2><div class="difficultyOptions">${Object.keys(TIERS).map(t => `<button class="tile" data-tier="${t}"></button>`).join('')}</div><div class="lg-row"><button class="lg-plain" data-go="book">그림책</button><button class="lg-plain" data-go="home">돌아가기</button></div></div></div>
<div id="lg-overlay" hidden><div id="lg-card" class="panel" role="dialog" aria-modal="true" aria-labelledby="lg-heading"><h2 id="lg-heading"></h2><p id="lg-message"></p><div id="lg-actions"></div></div></div>
<div id="lg-book" hidden role="dialog" aria-modal="true" aria-labelledby="lg-booktitle"><div id="lg-bookin"><div id="lg-booktop"><button id="lg-bookback" aria-label="뒤로">❮</button><strong id="lg-booktitle"></strong></div><div id="lg-tabs"></div><div id="lg-list"></div></div></div>
<canvas id="lg-fx" aria-hidden="true"></canvas>`;
document.querySelector('main').append(shell);
const el = name => shell.querySelector('#lg-' + name);
const grid = el('board'), space = el('space'), easel = [...grid.children], rabbit = el('rabbit');
const calm = matchMedia('(prefers-reduced-motion:reduce)');
let state = null, tiles = [], rowClues = [], colClues = [], press = null, clock = 0, pending = [], bookTier = 'easy', bookFrom = 'diff';

/* ---------- 소리 ---------- */
const BGM_LIST = [["assets/audio/logic-attic.mp3", .15]]; // 별 헤는 다락방(직접 지은 곡, 사용자가 고름)
const bgms = typeof Audio === 'function' ? BGM_LIST.map(([src, volume]) => { const a = new Audio(src); a.volume = volume; a.preload = 'none'; return a; }) : [];
let bgmIndex = Math.floor(Math.random() * BGM_LIST.length), bgmGame = null, bgmRest = 0, audio, speaker = null;
bgms.forEach(a => a.addEventListener('ended', () => {
  clearTimeout(bgmRest);
  bgmRest = setTimeout(() => { bgmRest = 0; a.currentTime = 0; syncMusic(); }, 3000);
}));
function syncMusic() {
  const on = records.music && !shell.hidden && !document.hidden && playable();
  if (on && bgmGame !== state) {
    bgms[bgmIndex]?.pause();
    bgmGame = state; clearTimeout(bgmRest); bgmRest = 0;
    bgmIndex = (bgmIndex + 1) % BGM_LIST.length;
    if (bgms[bgmIndex]?.readyState) bgms[bgmIndex].currentTime = 0;
  }
  const own = bgms[bgmIndex], a = window.moonlightMusic?.track('logic') || own; // 음악 상자에서 고른 곡이 있으면 그 곡
  if (!a) return;
  if (!on) a.pause(); else if ((!bgmRest || a !== own) && a.paused) a.play().catch(() => {});
}
function unlock() {
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume().catch(() => {});
  } catch {}
}
shell.addEventListener('pointerdown', unlock, true);
shell.addEventListener('keydown', unlock, true);
function note(hz, at = 0, length = .12, volume = .12, type = 'triangle', to = 0) {
  if (!records.effects || !audio || audio.state !== 'running') return;
  const t = audio.currentTime + at, o = audio.createOscillator(), g = audio.createGain();
  o.type = type; o.frequency.setValueAtTime(hz, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + length);
  g.gain.setValueAtTime(.001, t);
  g.gain.exponentialRampToValueAtTime(volume, t + .01);
  g.gain.exponentialRampToValueAtTime(.001, t + length);
  if (!speaker) { speaker = audio.createGain(); speaker.connect(audio.destination); }
  o.connect(g).connect(speaker); o.start(t); o.stop(t + length + .02);
}
const SCALE = [262, 294, 330, 392, 440];
const pitch = k => SCALE[k % 5] * 2 ** Math.floor(k / 5);
const sound = {
  tick(n, x) { note(x ? 220 + n*8 : pitch(Math.min(11, n)), 0, .1, x ? .07 : .12); },
  fill(n, key) { for (let k = 0; k < Math.min(8, n); k++) { const hz = pitch(key % 4 + k); note(hz, k*.045, .16, .13); note(hz/2, k*.045, .2, .09, 'sine'); } },
  mark(key) { note(196 + key % 5 * 22, 0, .09, .11); note(130, 0, .1, .08, 'sine'); },
  erase() { note(260, 0, .1, .09, 'triangle', 170); },
  line(key) { const base = [262, 294, 330, 349, 392][key % 5]; [1, 1.25, 1.5, 2].forEach((m, k) => { note(base*m, .1 + k*.06, k === 3 ? .4 : .18, .13); note(base*m/2, .1 + k*.06, .25, .07, 'sine'); }); },
  wrong() { note(190, 0, .3, .32, 'triangle', 75); note(120, .02, .35, .22, 'sine', 60); note(311, .12, .16, .1); note(233, .26, .3, .11); },
  over() { [[392, .2], [330, .45], [262, .7]].forEach(([hz, at], k) => { note(hz, at, k === 2 ? .8 : .24, .14); note(hz/2, at, k === 2 ? .8 : .24, .08, 'sine'); }); },
  hint() { [392, 494, 587].forEach((hz, k) => { note(hz, k*.09, .28, .11); note(hz/2, k*.09, .28, .06, 'sine'); }); },
  win() {
    [523, 587, 659, 698, 784, 880, 988, 1046].forEach((hz, k) => { const len = k === 7 ? 1.1 : .22; note(hz, k*.1, len, .13); note(hz/2, k*.1, len, .08, 'sine'); });
    [262, 330, 392, 523].forEach(hz => note(hz, .82, 1.4, .08));
  }
};

/* ---------- 빛 조각 ---------- */
const fx = el('fx'), ctx = fx.getContext('2d'), PART_COLORS = ['#ffe9a0', '#ffd36b', '#ff9fd6', '#7fd7ff', '#fff'];
let parts = [], fxFrame = 0;
function burst(x, y, count, speed, size, colors = PART_COLORS) {
  if (calm.matches || !ctx) return;
  for (let k = 0; k < count && parts.length < 240; k++) {
    const a = Math.random()*Math.PI*2, v = speed*(.45 + Math.random()*.8);
    parts.push({x, y, vx: Math.cos(a)*v, vy: Math.sin(a)*v - speed*.35, size: size*(.6 + Math.random()*.8), c: colors[k % colors.length], life: 1, fade: .9 + Math.random()*.8, spin: Math.random()*6});
  }
  if (!fxFrame) { let last = performance.now(); fxFrame = requestAnimationFrame(function draw(now) {
    const dt = Math.min(.04, (now - last)/1000); last = now;
    if (fx.width !== shell.clientWidth || fx.height !== shell.clientHeight) { fx.width = shell.clientWidth; fx.height = shell.clientHeight; }
    ctx.clearRect(0, 0, fx.width, fx.height);
    parts = parts.filter(p => (p.life -= dt*p.fade) > 0);
    for (const p of parts) {
      p.x += p.vx*dt*60; p.y += p.vy*dt*60; p.vy += 9*dt; p.spin += dt*4;
      const r = p.size/2;
      ctx.save(); ctx.globalAlpha = Math.min(1, p.life*1.6); ctx.translate(p.x, p.y); ctx.rotate(p.spin); ctx.fillStyle = p.c;
      ctx.beginPath();
      for (let k = 0; k < 8; k++) { const q = k*Math.PI/4, d = k % 2 ? r*.36 : r; ctx.lineTo(Math.cos(q)*d, Math.sin(q)*d); }
      ctx.fill(); ctx.restore();
    }
    fxFrame = parts.length ? requestAnimationFrame(draw) : 0;
    if (!fxFrame) ctx.clearRect(0, 0, fx.width, fx.height);
  }); }
}
function center(i) {
  const a = tiles[i].getBoundingClientRect(), b = shell.getBoundingClientRect();
  return [a.left - b.left + a.width/2, a.top - b.top + a.height/2];
}

/* ---------- 판 ---------- */
const HEART_PUZZLE = {id: 'practice', tier: 'practice', name: '하트', pal: {r: '#ff6f96', w: '#ffc4d6'}, rows: ['.w.r.', 'wrrrr', 'rrrrr', '.rrr.', '..r..']};
function later(fn, ms) { pending.push(setTimeout(fn, ms)); }
function cleanup() {
  cancelPress(); clearInterval(clock); pending.forEach(clearTimeout); pending = []; parts = [];
  speaker?.disconnect(); speaker = null; // 예약해 둔 소리가 나간 뒤에 울리지 않게
  shell.querySelectorAll('#lg-flash,#lg-big,#lg-pic').forEach(n => n.remove());
}
function playable() { return !!state && state.phase === 'playing' && el('overlay').hidden && el('diff').hidden && el('book').hidden; }
function elapsed() { return state.time + (state.since === null ? 0 : performance.now() - state.since); }
function format(ms) { const s = Math.floor(ms/1000); return [Math.floor(s/60), s % 60].map(v => String(v).padStart(2, '0')).join(':'); }
function showTime() { el('time').textContent = format(elapsed()); }
function freeze() { if (!state) return; state.time = elapsed(); state.since = null; clearInterval(clock); }
function runClock() { if (state.since === null && !state.lesson) { state.since = performance.now(); clearInterval(clock); clock = setInterval(showTime, 250); } }
function keep() { // 하던 판 저장
  if (!state || state.lesson || state.phase === 'won') return;
  if (state.touched) records.current[state.p.id] = {at: Date.now(), cells: state.cells.join(''), hearts: state.hearts, hints: state.hints, time: Math.round(elapsed())};
  save();
}
function lineCells(line) { // 0..H-1 가로줄, H.. 세로줄
  const {W, H} = state;
  return line < H ? Array.from({length: W}, (_, x) => line*W + x) : Array.from({length: H}, (_, y) => y*W + line - H);
}
const clueFor = line => line < state.H ? state.rows[line] : state.cols[line - state.H];
const clueNode = line => line < state.H ? rowClues[line] : colClues[line - state.H];
let sayTimer = 0, moodTimer = 0;
function say(text, gold, ms) { // 토끼 말풍선. ms를 주면 그 뒤에 사라진다
  clearTimeout(sayTimer); el('msg').textContent = text; el('msg').classList.toggle('gold', !!gold);
  if (ms) sayTimer = setTimeout(() => { el('msg').textContent = ''; }, ms);
}
function mood(name, ms) { // '' 보통, happy 기쁨, shock 놀람
  clearTimeout(moodTimer); rabbit.className = ''; void rabbit.offsetWidth; rabbit.className = name;
  if (ms) moodTimer = setTimeout(() => { rabbit.className = ''; }, ms);
}
const CHEERS = ['한 줄 완성!', '맞았어요!', '잘 찾았어요!', '좋아요!'];

function begin(p, resume) {
  cleanup();
  const H = p.rows.length, W = p.rows[0].length;
  const sol = p.rows.flatMap(r => [...r].map(c => c !== '.'));
  state = {p, W, H, sol, rows: p.rows.map(r => clueOf([...r].map(c => c !== '.'))),
    cols: Array.from({length: W}, (_, x) => clueOf(p.rows.map(r => r[x] !== '.'))),
    cells: resume ? [...resume.cells].map(Number) : Array(W*H).fill(0), hearts: resume ? resume.hearts : HEARTS, hints: resume ? resume.hints : HINTS,
    time: resume ? resume.time : 0, since: null, touched: !!resume, phase: 'playing', mode: 'fill', cursor: 0, hint: null, lesson: 0};
  if (p.tier !== 'practice') { records.tier = p.tier; save(); }
  grid.replaceChildren(document.createElement('div'), ...easel); grid.classList.remove('framed'); mood(''); el('mark').classList.remove('lg-target');
  const clue = (nums, kind) => {
    const n = document.createElement('div'); n.className = 'lg-clue ' + kind;
    n.innerHTML = (nums.length ? nums : [0]).map(v => `<i>${v}</i>`).join(''); return n;
  };
  colClues = state.cols.map(c => clue(c, 'col')); rowClues = state.rows.map(c => clue(c, 'row'));
  grid.append(...colClues); tiles = [];
  for (let y = 0; y < H; y++) {
    grid.append(rowClues[y]);
    for (let x = 0; x < W; x++) { const t = document.createElement('div'); t.className = 'lg-cell'; tiles.push(t); grid.append(t); }
  }
  const step = W === 8 ? 4 : 5;
  for (let x = step; x < W; x += step) addLine('v', x);
  for (let y = step; y < H; y += step) addLine('h', y);
  tiles[0].classList.add('cursor');
  el('result').hidden = true; el('modes').hidden = false; el('overlay').hidden = el('diff').hidden = el('book').hidden = true;
  el('stage').inert = false; el('guide').hidden = true; el('msg').hidden = false; el('floor').className = ''; el('hearts').hidden = el('time').hidden = el('bookopen').hidden = p.tier === 'practice';
  el('level').textContent = p.tier === 'practice' ? '연습' : TIERS[p.tier] + ' ' + (byTier(p.tier).indexOf(p) + 1) + '번';
  for (let i = 0; i < W*H; i++) paint(i);
  for (let l = 0; l < W + H; l++) finishLine(l, true);
  setMode('fill'); showHearts(); showHints(); showTime(); layout();
  say(resume ? (resume.hearts ? '하던 판을 이어서 해요' : '하트가 없어서 별 1개로 이어서 해요') : Object.keys(records.done).length < 4 ? '큰 숫자 줄부터 찾아 칠해요!' : '어떤 그림이 나올까요?');
  grid.focus({preventScroll: true}); syncMusic();
  if (resume && !state.hearts) state.free = true;
}
function addLine(dir, at) { const n = document.createElement('div'); n.className = 'lg-line'; n.dataset.dir = dir; n.dataset.at = at; grid.append(n); }
function paint(i) {
  const v = state.cells[i], c = tiles[i].classList;
  c.toggle('on', v === 1); c.toggle('x', v === 2); c.toggle('bad', v === 3);
}
function layout() {
  if (shell.hidden || !state) return;
  const {W, H, rows, cols} = state, gap = 2, lead = 4, trim = 15, plate = 23; // lead 숫자 쪽 여백, trim 액자 테두리, plate 이름표 자리
  const small = space.clientHeight < H*25 + 110 || space.clientWidth < 330, cf = space.clientHeight < 260 ? 11 : small ? 14 : 16;
  const hung = grid.classList.contains('framed'); // 다 풀면 숫자를 치우고 그림책에서 보던 크기로 액자에 건다
  const cw = hung ? 0 : Math.max(...rows.map(r => r.reduce((s, n) => s + (n > 9 ? cf*1.16 : cf*.6) + 5, 7)), 24) + 12;
  const ch = hung ? 0 : Math.max(...cols.map(c => c.length*(cf + 2) + 6), 24) + 12;
  const top = hung ? Math.round(Math.min(150, Math.max(112, Math.min(space.clientWidth, space.clientHeight)*.3))/Math.max(W, H)) : state.p?.tier === 'easy' ? Math.max(W > 5 ? 28 : 36, Math.min(space.clientWidth, space.clientHeight)*(W > 5 ? .07 : .09)) : 60; // 쉬움은 판이 확대돼 보이지 않게 작게. 그림책에서 보는 그림 느낌이 나도록
  const cell = Math.max(hung ? 5 : 11, Math.floor(Math.min(top, (space.clientWidth - lead - trim - cw - W*gap)/W, (space.clientHeight - plate - lead - trim - ch - H*gap)/H)));
  for (const [k, v] of Object.entries({gap, cw: Math.ceil(cw), ch: Math.ceil(ch), cell, cf})) grid.style.setProperty('--' + k, v + 'px');
  grid.style.setProperty('--pad', `${lead}px ${trim}px ${trim}px ${lead}px`); grid.style.setProperty('--w', W); grid.style.setProperty('--h', H);
  const x0 = lead + Math.ceil(cw) + gap, y0 = lead + Math.ceil(ch) + gap, pitchPx = cell + gap;
  state.geo = {x0, y0, pitch: pitchPx, cell, w: W*pitchPx - gap, h: H*pitchPx - gap};
  el('frame').style.cssText = `left:${x0}px;top:${y0}px;width:${state.geo.w}px;height:${state.geo.h}px`;
  el('tag').style.cssText = `left:${x0 + state.geo.w/2}px;top:${y0 + state.geo.h + 7}px`;
  for (const n of grid.querySelectorAll('.lg-line')) {
    const at = n.dataset.at*pitchPx - gap;
    n.style.cssText = n.dataset.dir === 'v' ? `left:${x0 + at}px;top:${y0}px;width:${gap}px;height:${state.geo.h}px` : `left:${x0}px;top:${y0 + at}px;height:${gap}px;width:${state.geo.w}px`;
  }
  const pic = el('pic'); if (pic) placePic(pic);
}
new ResizeObserver(layout).observe(space);
function showHearts(lost = -1) {
  el('hearts').innerHTML = Array.from({length: HEARTS}, (_, k) => `<i class="${k < state.hearts ? '' : 'off'}${k === lost ? ' pop' : ''}">♥</i>`).join('');
  el('hearts').setAttribute('aria-label', '하트 ' + state.hearts + '개');
}
function showHints() { el('hintlbl').textContent = state.hint && state.hints ? '한 번 더!' : '힌트 ' + state.hints; }
function setMode(mode) { state.mode = mode; el('mark').setAttribute('aria-pressed', String(mode === 'x')); }

// 숫자 하나하나 끝난 표시 + 줄이 끝나면 남은 칸에 ✕ 자동. 새로 끝났으면 true
function finishLine(line, quiet) {
  const ids = lineCells(line), clue = clueFor(line), node = clueNode(line), nums = [...node.children], v = ids.map(i => state.cells[i]);
  const done = ids.every(i => !state.sol[i] || state.cells[i] === 1);
  const scan = (vals, count, mark) => { // 끝에서부터 칸이 다 정해진 곳까지의 숫자만
    let k = 0, i = 0;
    while (i < vals.length && k < count) {
      if (vals[i] >= 2) { i++; continue; }
      if (vals[i] === 0) return;
      let n = 0; while (vals[i] === 1) { n++; i++; }
      if (n !== mark(k)) return;
      if (i < vals.length && vals[i] === 0) return;
      mark(k++, true);
    }
  };
  nums.forEach(n => n.classList.toggle('ok', done));
  if (!done) {
    scan(v, clue.length, (k, set) => { if (set) nums[k].classList.add('ok'); return clue[k]; });
    scan([...v].reverse(), clue.length, (k, set) => { const j = clue.length - 1 - k; if (set) nums[j].classList.add('ok'); return clue[j]; });
  }
  const fresh = done && !node.classList.contains('done');
  node.classList.toggle('done', done);
  if (fresh) ids.forEach((i, k) => {
    if (!state.cells[i]) { state.cells[i] = 2; paint(i); if (!quiet) pop(i, k*22); }
    else if (!quiet && state.cells[i] === 1) sweep(i, 120 + k*30);
  });
  return fresh && !quiet && clue.length > 0;
}
function pop(i, delay = 0) { animate(i, 'new', delay); }
function sweep(i, delay) { animate(i, 'sweep', delay); }
function animate(i, name, delay) {
  const t = tiles[i];
  t.classList.remove('new', 'sweep', 'boom'); void t.offsetWidth;
  t.style.setProperty('--d', delay + 'ms'); t.classList.add(name);
}
function clearHint() {
  if (!state.hint) return;
  state.hint = null; shell.querySelectorAll('.hint').forEach(n => n.classList.remove('hint')); say(''); showHints();
}

/* ---------- 칠하기 ---------- */
function commit(path, kind) {
  if (!playable() || !path.length) return;
  if (state.lesson) { teachTry(path, kind); return; }
  apply(path, kind);
}
function apply(path, kind) {
  clearHint(); runClock(); state.touched = true;
  const changed = []; let wrong = -1;
  for (const i of path) {
    const v = state.cells[i];
    if (kind === 'fill') {
      if (v) continue;
      if (!state.sol[i]) { wrong = i; state.cells[i] = 3; paint(i); break; }
      state.cells[i] = 1;
    } else if (kind === 'x') { if (v) continue; state.cells[i] = 2; }
    else { if (v !== 2) continue; state.cells[i] = 0; }
    paint(i); changed.push(i);
  }
  changed.forEach((i, k) => { if (kind !== 'erase') pop(i, k*18); if (kind === 'fill') burst(...center(i), 5, 3.2, 15); });
  const {W, H} = state, lines = new Set();
  for (const i of wrong >= 0 ? [...changed, wrong] : changed) { lines.add(Math.floor(i/W)); lines.add(H + i % W); }
  let finished = 0, last = 0;
  for (const l of lines) if (finishLine(l)) {
    finished++; last = l;
    lineCells(l).forEach(i => { if (state.cells[i] === 1) burst(...center(i), 3, 5, 20); });
  }
  // 자동 ✕가 다른 줄의 숫자 표시에도 영향을 준다
  if (finished) for (let l = 0; l < W + H; l++) if (!lines.has(l)) finishLine(l);
  if (changed.length) { if (kind === 'fill') sound.fill(changed.length, changed[0]); else if (kind === 'x') sound.mark(changed[0]); else sound.erase(); }
  if (state.sol.every((s, i) => !s || state.cells[i] === 1)) {
    if (wrong >= 0 && !state.free) { state.hearts--; showHearts(state.hearts); sound.wrong(); }
    win(); return;
  }
  if (finished) { sound.line(last); if (wrong < 0) { mood('happy', 1100); if (records.tipX && !state.lesson) tellX(); else if (!el('mark').classList.contains('lg-target')) say(CHEERS[last % CHEERS.length], false, 1600); } }
  if (wrong >= 0) mistake(wrong);
  keep(); syncMusic();
}
function tellX() { // ✕ 표시 단추가 무엇인지 (연습을 건너뛴 사람에게 한 번만)
  records.tipX = false; save();
  say('빈칸이 확실하면 ✕\u00a0표시를 켜고 눌러 두세요', true, 8000); el('mark').classList.add('lg-target');
  later(() => el('mark').classList.remove('lg-target'), 8000);
}
function mistake(i) {
  animate(i, 'boom', 0); burst(...center(i), 22, 6, 18, ['#ff5a8a', '#ff9fc6', '#fff']);
  grid.classList.remove('shake'); void grid.offsetWidth; grid.classList.add('shake');
  navigator.vibrate?.(40); sound.wrong(); mood('shock', 1500);
  if (state.free) { say('거기는 빈칸이에요', false, 3500); return; }
  state.hearts--; showHearts(state.hearts);
  if (state.hearts > 0) { say('앗, 거기는 빈칸이에요!', false, 3500); return; }
  freeze(); state.phase = 'lost'; syncMusic(); sound.over(); mood('shock'); say('괜찮아요, 이어서 할 수 있어요');
  later(() => showResult('하트를 다 썼어요', '이어 하면 그림은 모으고 별은 1개예요.', [['오락실로', leave], ['다시 하기', restart], ['이어 하기', () => {
    state.free = true; state.phase = 'playing'; el('result').hidden = true; el('modes').hidden = false; el('floor').className = ''; mood(''); say(''); runClock(); grid.focus({preventScroll: true}); syncMusic();
  }, true]]), 700);
}
function restart() { const p = state.p; delete records.current[p.id]; save(); begin(p); }

/* ---------- 힌트: 처음엔 볼 줄만 알려 주고(공짜), 한 번 더 누르면 한 칸을 열어 준다 ---------- */
function useHint() {
  if (!playable() || state.lesson) return;
  cancelPress(); runClock();
  const known = i => state.cells[i] === 1 ? 1 : state.cells[i] ? 2 : 0;
  const wrongX = state.cells.findIndex((v, i) => v === 2 && state.sol[i]);
  if (wrongX >= 0 && !state.hint?.bad) { // 틀린 ✕: 먼저 줄만 알려 준다
    clearHint(); const line = Math.floor(wrongX/state.W);
    state.hint = {bad: true, line}; clueNode(line).classList.add('hint'); lineCells(line).forEach(i => tiles[i].classList.add('hint'));
    say('금색 줄에 잘못 붙인 ✕가 있어요', true); showHints(); sound.hint(); return;
  }
  if (wrongX >= 0 && state.hints) {
    state.hints--; state.touched = true; clearHint(); state.cells[wrongX] = 0; paint(wrongX); animate(wrongX, 'boom', 0);
    const W = state.W; finishLine(Math.floor(wrongX/W)); finishLine(state.H + wrongX % W);
    say('잘못 붙인 ✕를 지웠어요', true); showHints(); sound.hint(); keep(); return;
  }
  if (state.hint) {
    if (!state.hints) { say('힌트를 다 썼어요. 금색 줄을 잘 보세요!', true); return; }
    const {cells, fill} = state.hint; state.hints--; sound.hint();
    apply(fill ? [cells[Math.floor(cells.length/2)]] : cells, fill ? 'fill' : 'x'); return;
  }
  let best = null;
  for (let l = 0; l < state.W + state.H; l++) {
    const ids = lineCells(l), now = ids.map(known), next = solveLine(clueFor(l), now);
    const fills = ids.filter((_, k) => !now[k] && next[k] === 1), blanks = ids.filter((_, k) => !now[k] && next[k] === 2);
    const score = fills.length*100 + blanks.length;
    if (score && (!best || score > best.score)) best = {score, line: l, fill: fills.length > 0, cells: fills.length ? fills : blanks};
  }
  if (!best) return;
  state.hint = best; clueNode(best.line).classList.add('hint'); lineCells(best.line).forEach(i => tiles[i].classList.add('hint'));
  say(best.fill ? `금색 줄에 꼭 칠할 칸이 ${best.cells.length}개 있어요` : '금색 줄에 꼭 빈칸인 곳이 있어요', true); showHints(); sound.hint();
}

/* ---------- 완성 ---------- */
function drawPic(p) {
  const c = document.createElement('canvas'), W = c.width = p.rows[0].length, H = c.height = p.rows.length, g = c.getContext('2d');
  g.fillStyle = '#1b0f36'; g.fillRect(0, 0, W, H);
  p.rows.forEach((r, y) => [...r].forEach((k, x) => { if (k !== '.') { g.fillStyle = p.pal[k]; g.fillRect(x, y, 1, 1); } }));
  return c;
}
function placePic(pic) { 
  const g = state.geo; pic.style.cssText = `left:${g.x0}px;top:${g.y0}px;width:${g.w}px;height:${g.h}px`; }
function win() {
  freeze(); state.phase = 'won'; showTime(); syncMusic(); say('');
  const {p, W, H} = state, time = Math.round(state.time), stars = Math.max(1, state.hearts), practice = p.tier === 'practice';
  const before = records.done[p.id];
  let bestTime = false, rest = '';
  if (!practice) {
    bestTime = !!before && time < before.time;
    records.done[p.id] = {stars: Math.max(stars, before?.stars || 0), time: Math.min(time, before?.time ?? Infinity)};
    if (!before) {
      const today = new Date().toDateString();
      if (records.day.date !== today) records.day = {date: today, n: 0};
      if (++records.day.n % REST_EVERY === 0) rest = `오늘 ${records.day.n}장 모았어요! 쉬었다 할까요?`;
    }
    delete records.current[p.id]; save();
  }
  // 가운데서 바깥으로 금색 칸이 그림 색으로 뒤집힌다
  const cx = (W-1)/2, cy = (H-1)/2; let longest = 0;
  tiles.forEach((t, i) => {
    const x = i % W, y = Math.floor(i/W), d = Math.hypot(x - cx, y - cy)*60; longest = Math.max(longest, d);
    later(() => {
      const c = p.rows[y][x]; t.className = 'lg-cell'; t.style.background = c === '.' ? '#1b0f36' : p.pal[c]; t.style.boxShadow = 'none';
      if (c !== '.') { animate(i, 'sweep', 0); if (i % 2 === 0) burst(...center(i), 2, 4, 16, [p.pal[c], '#fff']); }
    }, d);
  });
  sound.win(); mood('happy');
  later(() => {
    say(practice ? '하트가 나왔어요!' : rest || '제가 액자에 걸어 둘게요!');
    const pic = drawPic(p); pic.id = 'lg-pic'; grid.append(pic); grid.classList.add('framed'); layout(); placePic(pic); el('level').textContent = p.name;
    if (!calm.matches) { const flash = document.createElement('div'); flash.id = 'lg-flash'; shell.append(flash); later(() => flash.remove(), 700); }
    const big = document.createElement('div'); big.id = 'lg-big'; big.textContent = p.name + '!'; shell.append(big); later(() => big.remove(), 2300);
    const [x, y] = center(Math.floor(H/2)*W + Math.floor(W/2));
    burst(x, y, 60, 11, 28); later(() => burst(x, y - 60, 40, 9, 24), 350); later(() => burst(x, y + 40, 40, 9, 24), 650);
  }, longest + 250);
  later(() => {
    if (practice) { showResult('연습 끝! 하트를 찾았어요', '이제 숨은 그림을 하나씩 모아 봐요.', [['시작하기', endLesson, true]]); return; }
    const total = Object.keys(records.done).length, left = nextPuzzle(p);
    const head = p.name + ' 완성! ' + '★'.repeat(stars) + '☆'.repeat(3 - stars);
    const allDone = total === PUZZLES.length && !before, tierDone = !before && byTier(p.tier).every(q => records.done[q.id]);
    if (allDone || tierDone) { const w = shell.clientWidth, h = shell.clientHeight; for (let k = 0; k < 6; k++) later(() => { burst(w*(.15 + Math.random()*.7), h*(.15 + Math.random()*.4), 40, 9, 26); sound.fill(5, k); }, k*380); }
    const text = allDone ? `그림 ${total}장을 모두 모았어요! 정말 대단해요` : tierDone ? `${TIERS[p.tier]} 그림을 모두 모았어요!` : `⏱ ${format(time)}${bestTime ? ' 최단 기록!' : ''} · 모은 그림 ${total}/${PUZZLES.length}`;
    showResult(head, text, [['오락실로', leave], ['그림책', () => openBook('result')], left ? [left.tier === p.tier ? '다음 그림' : TIERS[left.tier] + ' 시작', () => play(left), true] : ['다시 하기', restart, true]]);
    if (rest) { const n = document.createElement('span'); n.id = 'lg-rest'; n.textContent = rest; el('rmsg').append(n); } // 토끼가 안 보이는 낮은 화면용
  }, longest + 2000);
}
function nextPuzzle(p) {
  const own = byTier(p.tier), at = own.indexOf(p), order = [...own.slice(at + 1), ...own.slice(0, at)];
  const tiers = Object.keys(TIERS), k = tiers.indexOf(p.tier);
  return [...order, ...tiers.slice(k + 1).flatMap(byTier), ...tiers.slice(0, k).flatMap(byTier)].find(q => !records.done[q.id]) || null;
}
function buttons(box, list) {
  box.replaceChildren(...list.map(([label, fn, primary]) => {
    const b = document.createElement('button'); b.textContent = label; b.onclick = fn; b.className = primary ? 'lg-plain primary' : 'lg-plain'; return b;
  }));
  (box.querySelector('.primary') || box.firstChild).focus({preventScroll: true});
}
function showResult(title, message, list) {
  el('modes').hidden = true; el('floor').className = 'end'; el('result').hidden = false; el('rtitle').textContent = title; el('rmsg').textContent = message;
  buttons(el('ractions'), [...list].sort((a, b) => !!b[2] - !!a[2]));
}

/* ---------- 창: 일시정지, 난이도, 그림책 ---------- */
function pause() {
  if (!playable()) return;
  cancelPress(); freeze(); keep();
  el('stage').inert = true; el('overlay').hidden = false; el('heading').textContent = '일시정지';
  el('message').textContent = matchMedia('(pointer:fine)').matches ? '방향키·WASD 이동 · Space 칠하기\nX 키 ✕ 표시 · H 힌트 · Esc 계속' : '하던 판은 저절로 저장돼요.';
  const lesson = state.lesson;
  buttons(el('actions'), [['계속', resume, true], ...(lesson ? [] : [['처음부터 다시', restart], ['난이도 바꾸기', picker]]), ['연습 다시 하기', startLesson],
    ['음악 ' + (records.music ? '켬' : '끔'), e => { records.music = !records.music; save(); e.target.textContent = '음악 ' + (records.music ? '켬' : '끔'); }],
    ['효과음 ' + (records.effects ? '켬' : '끔'), e => { records.effects = !records.effects; save(); e.target.textContent = '효과음 ' + (records.effects ? '켬' : '끔'); sound.hint(); }],
    ['오락실로', leave]]);
  for (const b of el('actions').children) b.classList.toggle('half', /^(음악|효과음)/.test(b.textContent));
  syncMusic();
}
function resume() {
  el('overlay').hidden = true; el('stage').inert = false;
  if (state.touched) runClock();
  grid.focus({preventScroll: true}); syncMusic();
}
function picker() {
  cancelPress(); el('overlay').hidden = el('book').hidden = true; el('stage').inert = true; el('diff').hidden = false;
  for (const b of shell.querySelectorAll('[data-tier]')) {
    const t = b.dataset.tier, all = byTier(t);
    b.innerHTML = `${TIERS[t]}<small>${doing(t) ? '하던 판 · ' : ''}${all.filter(p => records.done[p.id]).length}/${all.length}</small>`;
    b.classList.toggle('sel', t === records.tier);
    if (t === records.tier) b.focus({preventScroll: true});
  }
  syncMusic();
}
function doing(t) { return byTier(t).filter(p => records.current[p.id]).sort((a, b) => records.current[b.id].at - records.current[a.id].at)[0]; }
function play(p) { begin(p, records.current[p.id]); }
function pickTier(t) {
  const p = doing(t) || byTier(t).find(q => !records.done[q.id]);
  if (p) play(p); else { bookTier = t; openBook('diff'); }
}
el('diff').onclick = e => {
  const b = e.target.closest('button');
  if (b?.dataset.tier) pickTier(b.dataset.tier); else if (b?.dataset.go === 'book') { bookTier = records.tier; openBook('diff'); } else if (b?.dataset.go === 'home') leave();
};
function openBook(from) {
  cancelPress();
  if (from !== 'diff') bookTier = state.p.tier;
  if (from === 'play') { if (!playable()) return; freeze(); keep(); }
  bookFrom = from; el('diff').hidden = true; el('stage').inert = true; el('book').hidden = false; drawBook(); el('bookback').focus({preventScroll: true}); syncMusic();
}
function drawBook() {
  el('booktitle').textContent = `별그림 책 ${Object.keys(records.done).length}/${PUZZLES.length}`;
  el('tabs').replaceChildren(...Object.keys(TIERS).map(t => {
    const b = document.createElement('button'), all = byTier(t);
    b.textContent = `${TIERS[t]} ${all.filter(p => records.done[p.id]).length}/${all.length}`;
    b.setAttribute('aria-pressed', String(t === bookTier)); b.onclick = () => { bookTier = t; drawBook(); el('tabs').querySelector('[aria-pressed=true]').focus({preventScroll: true}); }; return b;
  }));
  const all = byTier(bookTier), next = all.find(p => !records.done[p.id]);
  el('list').replaceChildren(...all.map((p, k) => {
    const b = document.createElement('button'), art = document.createElement('span'), name = document.createElement('span'), mark = document.createElement('em');
    const d = records.done[p.id], going = !!records.current[p.id];
    b.className = 'lg-pic' + (p === next ? ' next' : ''); art.className = 'art';
    if (d) { const c = drawPic(p), s = Math.floor(84/Math.max(c.width, c.height)); c.style.width = c.width*s + 'px'; c.style.height = c.height*s + 'px'; art.append(c); }
    else { art.classList.add('q'); art.textContent = '?'; }
    name.textContent = d ? p.name : (k + 1) + '번 ' + p.rows[0].length + '×' + p.rows.length;
    mark.textContent = going ? '하는 중' : d ? '★'.repeat(d.stars) + '☆'.repeat(3 - d.stars) : p === next ? '할 차례' : '\u00a0';
    b.append(art, name, mark); b.onclick = () => play(p); return b;
  }));
  el('list').scrollTop = 0;
}
function closeBook() {
  el('book').hidden = true;
  if (bookFrom === 'diff') { picker(); return; }
  el('stage').inert = false;
  if (bookFrom === 'play') resume(); else el('ractions').querySelector('button')?.focus({preventScroll: true});
}
function start() {
  document.getElementById('home').hidden = true; shell.hidden = false;
  if (!records.learned) { startLesson(); return; }
  const p = doing(records.tier) || byTier(records.tier).find(q => !records.done[q.id]) || byTier(records.tier)[0];
  play(p); picker();
}
function leave() {
  if (state) { freeze(); keep(); }
  cleanup(); shell.hidden = true; state = null; syncMusic();
  document.getElementById('home').hidden = false;
  window.moonlightArcade.refreshHomeRecords?.();
  document.querySelector('[data-game="logic"]')?.focus({preventScroll: true});
}

/* ---------- 연습 판 (하트) ---------- */
const row = y => [0, 1, 2, 3, 4].map(x => y*5 + x);
const LESSON = [null,
  {text: '왼쪽 <b>5</b>는 이 줄에서 이어서 5칸을 칠하란 뜻이에요. 줄이 5칸이니 전부! <b>누른 채 끝까지 밀어</b> 보세요.', clue: 1, cells: row(1), kind: 'fill'},
  {text: '이 줄도 <b>5</b>예요. 똑같이 밀어서 칠해요.', clue: 2, cells: row(2), kind: 'fill'},
  {text: '위쪽 숫자는 <b>세로줄</b>이에요. <b>2</b>인 줄은 두 칸을 다 찾아서, 남은 칸에 <b>✕(빈칸)</b>가 저절로 붙었어요.', clue: 5, cells: [], next: true},
  {text: '이 줄은 <b>3</b>. ✕를 빼면 딱 세 칸이 남죠? 칠해요.', clue: 3, cells: [16, 17, 18], kind: 'fill'},
  {text: '<b>1 1</b>은 한 칸, <b>띄고</b>, 한 칸이에요. 남은 세 칸 중 가운데는 빈칸! <b>✕ 표시</b> 단추를 눌러요.', clue: 0, cells: [], key: 'x'},
  {text: '가운데 칸을 눌러 <b>✕</b>를 붙여요.', clue: 0, cells: [2], kind: 'x'},
  {text: '<b>✕ 표시</b>를 한 번 더 눌러 꺼요. (단추 없이 칸을 <b>길게</b> 눌러도 ✕가 돼요)', clue: 0, cells: [], key: 'fill'},
  {text: '이제 양쪽 칸을 칠해요.', clue: 0, cells: [1, 3], kind: 'fill'},
  {text: '마지막 한 칸! 위쪽 숫자 <b>4</b>를 보면 어디인지 알 수 있어요.', clue: 7, cells: [22], kind: 'fill', quiet: true}
];
function startLesson() {
  if (state) { freeze(); keep(); }
  begin(HEART_PUZZLE); say(''); el('msg').hidden = true; el('guide').hidden = false; el('floor').className = 'teach'; teach(1);
}
function endLesson() { records.learned = true; save(); const p = byTier(records.tier).find(q => !records.done[q.id]) || byTier(records.tier)[0]; play(p); picker(); }
function teach(step) {
  state.lesson = step;
  shell.querySelectorAll('.lg-target').forEach(n => n.classList.remove('lg-target'));
  const l = LESSON[step];
  el('instruction').innerHTML = l.text; el('next').hidden = !l.next;
  clueNode(l.clue).classList.add('lg-target');
  if (!l.quiet) l.cells.forEach(i => { if (!state.cells[i]) tiles[i].classList.add('lg-target'); });
  if (l.key) el('mark').classList.add('lg-target');
}
function nudge(n) { n.animate([{transform: 'translateX(-4px)'}, {transform: 'translateX(4px)'}, {transform: 'none'}], 180); }
function teachTry(path, kind) {
  const step = state.lesson, l = LESSON[step], ok = path.filter(i => l.cells.includes(i) && !state.cells[i]);
  if (l.kind !== kind || !ok.length || path.some(i => !state.cells[i] && !l.cells.includes(i))) { nudge(l.key ? el('mark') : grid); return; }
  ok.forEach(i => tiles[i].classList.remove('lg-target'));
  apply(ok, kind);
  if (state.phase === 'won') { shell.querySelectorAll('.lg-target').forEach(n => n.classList.remove('lg-target')); el('guide').hidden = true; el('msg').hidden = false; el('floor').className = ''; return; }
  if (l.cells.every(i => state.cells[i])) teach(step + 1);
}
el('skip').onclick = () => { if (!records.learned) records.tipX = true; endLesson(); };
el('next').onclick = () => { if (LESSON[state.lesson]?.next) teach(state.lesson + 1); };

/* ---------- 손가락·마우스 ---------- */
function cellAt(e) {
  const b = grid.getBoundingClientRect(), g = state.geo;
  return [Math.floor((e.clientX - b.left - g.x0 + 1)/g.pitch), Math.floor((e.clientY - b.top - g.y0 + 1)/g.pitch)];
}
function preview() {
  tiles.forEach(t => t.classList.remove('pre', 'prex'));
  shell.querySelectorAll('.lg-clue.at').forEach(n => n.classList.remove('at'));
  let bubble = el('count');
  if (!press || !press.path.length) { bubble?.remove(); return; }
  const {W, H} = state, {path, kind, axis} = press, end = path[path.length - 1];
  for (const i of path) if (kind === 'erase' ? state.cells[i] === 2 : !state.cells[i]) tiles[i].classList.add(kind === 'fill' ? 'pre' : 'prex');
  rowClues[Math.floor(end/W)].classList.add('at'); colClues[end % W].classList.add('at');
  if (path.length < 2 || kind === 'erase') { bubble?.remove(); return; }
  // 이미 칠한 칸과 이어진 전체 길이를 보여 준다
  let count = path.length;
  if (kind === 'fill') {
    const ids = lineCells(axis === 'x' ? Math.floor(end/W) : H + end % W), on = ids.map(i => state.cells[i] === 1 || (path.includes(i) && !state.cells[i]));
    let a = ids.indexOf(end), b = a; if (on[a]) { while (on[a-1]) a--; while (on[b+1]) b++; count = b - a + 1; }
  }
  if (!bubble) { bubble = document.createElement('div'); bubble.id = 'lg-count'; grid.append(bubble); }
  const g = state.geo; bubble.className = kind === 'x' ? 'x' : ''; bubble.textContent = count;
  bubble.style.left = g.x0 + (end % W + .5)*g.pitch + 'px'; bubble.style.top = g.y0 + Math.floor(end/W)*g.pitch - 18 + 'px';
}
function cancelPress() { if (!press) return; clearTimeout(press.timer); press = null; if (state) preview(); }
function moveCursor(i) { tiles[state.cursor].classList.remove('cursor'); state.cursor = i; tiles[i].classList.add('cursor');
  grid.setAttribute('aria-label', `네모로직 판, ${Math.floor(i/state.W) + 1}줄 ${i % state.W + 1}칸, ${['모름', '칠함', '빈칸', '빈칸'][state.cells[i]]}`); }
grid.oncontextmenu = e => e.preventDefault();
grid.onpointerdown = e => {
  if (!playable() || !e.isPrimary || press || (e.button !== 0 && e.button !== 2)) return;
  const [x, y] = cellAt(e), {W, H} = state;
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  e.preventDefault();
  const i = y*W + x, v = state.cells[i];
  grid.focus({preventScroll: true}); moveCursor(i);
  const kind = v === 2 ? 'erase' : e.button === 2 || state.mode === 'x' ? 'x' : 'fill';
  press = {id: e.pointerId, x, y, px: e.clientX, py: e.clientY, kind, axis: null, path: [i]};
  try { grid.setPointerCapture(e.pointerId); } catch {}
  if (kind === 'fill' && !v && e.pointerType !== 'mouse') press.timer = setTimeout(() => { if (press) { press.kind = 'x'; navigator.vibrate?.(15); sound.tick(1, true); preview(); } }, LONG_PRESS);
  sound.tick(0, kind !== 'fill'); preview();
};
grid.onpointermove = e => {
  if (!press || press.id !== e.pointerId) return;
  if (Math.hypot(e.clientX - press.px, e.clientY - press.py) > 10) clearTimeout(press.timer);
  const {W, H} = state; let [x, y] = cellAt(e);
  if (!press.axis && (x !== press.x || y !== press.y)) press.axis = Math.abs(e.clientX - press.px) >= Math.abs(e.clientY - press.py) ? 'x' : 'y';
  let path = [press.y*W + press.x];
  if (press.axis) {
    const off = press.axis === 'x' ? Math.abs(y - press.y) : Math.abs(x - press.x);
    if (off > 3) path = []; // 줄에서 멀리 벗어나 떼면 취소
    else {
      const from = press.axis === 'x' ? press.x : press.y, to = Math.max(0, Math.min((press.axis === 'x' ? W : H) - 1, press.axis === 'x' ? x : y)), dir = Math.sign(to - from);
      for (let k = from; k !== to;) { k += dir; path.push(press.axis === 'x' ? press.y*W + k : k*W + press.x); }
    }
  }
  if (path.length === press.path.length && path[path.length-1] === press.path[press.path.length-1]) return;
  if (path.length > press.path.length) sound.tick(path.length - 1, press.kind !== 'fill');
  press.path = path; preview();
};
grid.onpointerup = e => {
  if (!press || press.id !== e.pointerId) return;
  const {path, kind} = press; cancelPress();
  if (path.length) moveCursor(path[path.length - 1]);
  commit(path, kind);
};
grid.onpointercancel = grid.onlostpointercapture = e => { if (press?.id === e.pointerId) cancelPress(); };

/* ---------- 키보드 ---------- */
let held = null;
shell.onkeydown = e => {
  if (!state) return;
  const key = e.key.toLowerCase();
  if (key === 'escape') {
    e.preventDefault(); if (e.repeat) return;
    if (!el('book').hidden) closeBook(); else if (!el('diff').hidden) leave(); else if (!el('overlay').hidden) resume(); else pause();
    return;
  }
  if (!playable() || e.target !== grid || press) return;
  const {cursor, W, H} = state; let x = cursor % W, y = Math.floor(cursor/W);
  switch (key) {
    case 'arrowleft': case 'a': x--; break;
    case 'arrowright': case 'd': x++; break;
    case 'arrowup': case 'w': y--; break;
    case 'arrowdown': case 's': y++; break;
    case 'h': e.preventDefault(); if (!e.repeat) useHint(); return;
    case ' ': case 'enter': case 'x': case 'f':
      e.preventDefault();
      if (!e.repeat) { const v = state.cells[cursor]; held = v === 2 ? 'erase' : key === 'x' || key === 'f' || state.mode === 'x' ? 'x' : 'fill'; commit([cursor], held); }
      return;
    default: return;
  }
  e.preventDefault();
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  moveCursor(y*W + x);
  if (held) { const before = state.hearts; commit([y*W + x], held); if (state && state.hearts < before) held = null; }
};
shell.onkeyup = e => { if ([' ', 'enter', 'x', 'f'].includes(e.key.toLowerCase())) held = null; };
grid.onblur = () => { held = null; };

el('back').onclick = leave; el('pause').onclick = pause; el('hint').onclick = useHint;
el('bookopen').onclick = () => openBook(state.phase === 'playing' ? 'play' : 'result');
el('bookback').onclick = closeBook;
el('mark').onclick = () => {
  if (!playable()) return;
  const mode = state.mode === 'x' ? 'fill' : 'x', l = LESSON[state.lesson];
  if (l && l.key !== mode) { nudge(el('mark')); return; }
  setMode(mode); grid.focus({preventScroll: true}); el('mark').classList.remove('lg-target');
  if (l) teach(state.lesson + 1); else { clearHint(); say(mode === 'x' ? '칸을 누르면 빈칸 ✕가 붙어요' : '칸을 누르면 칠해요'); }
};
document.addEventListener('visibilitychange', () => { if (document.hidden && playable()) pause(); else syncMusic(); });
window.addEventListener('pagehide', () => { if (state) keep(); });
if (location.pathname.includes('/review/')) window.__lg = {state: () => state, records, play: id => play(findPuzzle(id)), solveLine, apply};
window.moonlightArcade.register('logic', {start});
})();
