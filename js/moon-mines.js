(() => {
'use strict';

const DIFF = {
  easy: {cols: 9, rows: 9, mines: 10, name: '쉬움'},
  normal: {cols: 9, rows: 13, mines: 20, name: '보통'},
  hard: {cols: 10, rows: 16, mines: 32, name: '어려움'}
};
const KEY = 'moonlight-mines-v1';
let saved;
try { saved = JSON.parse(localStorage.getItem(KEY)); } catch {}
const records = {difficulty: Object.hasOwn(DIFF, saved?.difficulty) ? saved.difficulty : 'easy', byDifficulty: {}};
records.learned = saved?.learned === true;
for (const key of Object.keys(DIFF)) {
  const entry = saved?.byDifficulty?.[key];
  const count = n => Number.isSafeInteger(n) && n >= 0 ? n : 0;
  records.byDifficulty[key] = {plays: count(entry?.plays), wins: count(entry?.wins),
    bestTime: Number.isFinite(entry?.bestTime) && entry.bestTime >= 0 ? entry.bestTime : null,
    bestStreak: count(entry?.bestStreak)};
}
let streak = 0; // 지금 연속으로 깬 판 수 (단계 없음, 사용자 선택 2026-12-14)
function save() { try { localStorage.setItem(KEY, JSON.stringify(records)); } catch {} }

function neighbors(cols, rows) {
  return Array.from({length: cols * rows}, (_, i) => {
    const around = [], x = i % cols, y = Math.floor(i / cols);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if ((dx || dy) && x+dx >= 0 && x+dx < cols && y+dy >= 0 && y+dy < rows)
        around.push(i + dy*cols + dx);
    }
    return around;
  });
}

// Simulated player: only read a clue after proving its square safe.
function solvable(board, near, first, total) {
  const seen = new Int8Array(board.length); // 0 unknown, 1 safe, 2 mine
  const clues = [first];
  seen[first] = 1;
  function infer(cells, remaining) {
    if (remaining !== 0 && remaining !== cells.length) return;
    for (const i of cells) if (!seen[i]) {
      seen[i] = remaining ? 2 : 1;
      if (!remaining) clues.push(i);
      progress = true;
    }
  }
  let progress;
  do {
    progress = false;
    const rules = [];
    for (const i of clues) {
      let n = board[i];
      const unknown = [];
      for (const j of near[i]) {
        if (!seen[j]) unknown.push(j);
        else if (seen[j] === 2) n--;
      }
      if (unknown.length) {
        if (n === 0 || n === unknown.length) infer(unknown, n);
        else rules.push({unknown, n});
      }
    }
    if (clues.length === board.length - total) return true;
    if (!progress) for (const a of rules) for (const b of rules) {
      if (a.unknown.length < b.unknown.length && a.unknown.every(i => b.unknown.includes(i)))
        infer(b.unknown.filter(i => !a.unknown.includes(i)), b.n - a.n);
    }
  } while (progress);
  return false;
}
function generate(near, first, total) {
  const pool = near.map((_, i) => i).filter(i => i !== first && !near[first].includes(i));
  const board = new Int8Array(near.length);
  for (let attempt = 0; attempt < 300; attempt++) {
    board.fill(0);
    for (let k = 0; k < total; k++) {
      const pick = k + Math.floor(Math.random() * (pool.length-k));
      [pool[k], pool[pick]] = [pool[pick], pool[k]];
      board[pool[k]] = -1;
    }
    for (let k = 0; k < total; k++) for (const j of near[pool[k]]) if (board[j] >= 0) board[j]++;
    if (solvable(board, near, first, total)) break;
  }
  return board;
}

const style = document.createElement('style');
style.textContent = `
main:has(#mm-game:not([hidden])){width:100%;border-inline:0}
#mm-game,#mm-game *{box-sizing:border-box}
#mm-game [hidden],#mm-game[hidden]{display:none!important}
#mm-game{position:relative;height:100%;background:radial-gradient(1px 1px at 20% 30%,#fff 50%,transparent),radial-gradient(1px 1px at 70% 60%,#fff 50%,transparent),linear-gradient(#1d0f3a,#140a2a);color:white;font:750 16px/1.3 MoonJua,system-ui,sans-serif}
#mm-stage{max-width:510px;height:100%;margin:auto;display:flex;flex-direction:column;gap:8px;padding:max(8px,env(safe-area-inset-top)) 10px calc(15px + max(8px,env(safe-area-inset-bottom)))}
#mm-game button:not(.tile):not(.mm-plain),#mm-stats span{font:inherit;color:white;border:2px solid #b994f0;background:#3c2560;border-radius:22px;padding:0 12px;height:34px;cursor:pointer}
#mm-game b,#mm-title,#mm-hold{color:#ffdc74}
#mm-top,#mm-stats,#mm-modes{display:flex;align-items:center;gap:6px}
#mm-title{flex:1;font-size:20px;font-weight:900;text-shadow:0 2px #5a2d8a}
#mm-stats span{display:flex;align-items:center;gap:5px;border-radius:10px;border-color:#8a64c8;background:#33204f;cursor:default;font-variant-numeric:tabular-nums}
#mm-stats span{white-space:nowrap;flex:0 0 auto}
@media (max-width:360px){#mm-stats{gap:4px}#mm-stats span{padding:0 7px;gap:3px;font-size:14px}}
#mm-level{margin-left:auto}
#mm-space{position:relative;flex:1;min-height:0;display:flex;align-items:center;justify-content:center}
#mm-board{position:relative;display:grid;width:max-content;margin:auto;gap:var(--gap);padding:var(--pad);border:0;border-radius:14px;background:#0b0418;box-shadow:0 0 0 1px #0b0418,0 6px 18px #0008;touch-action:none;user-select:none;-webkit-touch-callout:none;grid-template-columns:repeat(var(--cols),var(--cell));grid-auto-rows:var(--cell)}
#mm-board .mm-cell{position:relative;border-radius:5px;display:grid;place-items:center;font-size:calc(var(--cell)*.55);font-weight:900;background:linear-gradient(#6b49a8,#4a2f7e);box-shadow:inset 0 -3px #2e1a52,inset 0 2px #9b7bd8}
#mm-board .open{background:#22133d;box-shadow:none;animation:mm-pop .22s backwards;animation-delay:var(--delay)}
#mm-board .moon::after{content:'';width:58%;height:58%;border-radius:50%;background:radial-gradient(circle at 66% 30%,transparent 41%,#ffdc74 43%);filter:drop-shadow(0 0 3px gold);animation:mm-mark .3s}
#mm-board .cloud{background:linear-gradient(#8a2a5e,#521438);box-shadow:inset 0 0 0 2px #ff7ab0,0 0 10px #ff5a8a80;animation:mm-mark .3s}
#mm-board .wrong{color:#ff9fd6}
#mm-board:focus-visible .cursor{outline:3px solid #ffdc74;outline-offset:-3px;z-index:1}
#mm-board:focus{outline:none}
#mm-board.blast{animation:mm-shake .35s}
#mm-board .cloud::before{content:'';width:76%;height:58%;background:radial-gradient(circle at 34% 52%,#241a33 26%,transparent 27%),radial-gradient(circle at 62% 40%,#241a33 33%,transparent 34%),linear-gradient(#241a33,#241a33) 50% 100%/86% 42% no-repeat;filter:drop-shadow(0 0 2px #ff9fd6)}
#mm-board .burst{background:linear-gradient(#ff7aa8,#c8285f)!important;box-shadow:0 0 0 2px #ffd0e2,0 0 18px #ff5a8a!important;z-index:1}
#mm-board .burst::after{content:'';position:absolute;inset:-20%;border-radius:50%;background:radial-gradient(circle,#ffd0e2 0 30%,#ff5a8a 31% 55%,transparent 56%);animation:mm-burst .6s both;pointer-events:none}
#mm-board .mm-win{animation:mm-winglow .75s var(--wd) both}
@keyframes mm-winglow{0%{transform:scale(1)}35%{background:#ffe9a0;color:#2a1240;box-shadow:0 0 18px 4px #ffd36b;transform:scale(1.14)}100%{background:#2e1c52;transform:scale(1)}}
#mm-flash{position:absolute;inset:0;z-index:40;pointer-events:none;background:radial-gradient(circle at 50% 45%,#fff6cf 0,#ffd36bcc 30%,#ffd36b00 70%);animation:mm-flash .55s ease-out both}
@keyframes mm-flash{0%{opacity:0}15%{opacity:.85}100%{opacity:0}}
/* 테두리는 text-stroke 대신 그림자 여러 겹 (폰 한글 글꼴에서 획 겹친 곳에 줄이 보였음, 2026-12-17) */
#mm-big{position:absolute;left:50%;top:45%;z-index:42;pointer-events:none;white-space:nowrap;font-size:44px;font-weight:900;color:#ffe9a0;text-shadow:2px 0 #6b2a8a,-2px 0 #6b2a8a,0 2px #6b2a8a,0 -2px #6b2a8a,1.5px 1.5px #6b2a8a,-1.5px 1.5px #6b2a8a,1.5px -1.5px #6b2a8a,-1.5px -1.5px #6b2a8a,0 5px 0 #6b2a8a,2px 5px 0 #6b2a8a,-2px 5px 0 #6b2a8a,0 0 24px #ffd36b;animation:mm-big 1.9s both}
@keyframes mm-big{0%{transform:translate(-50%,-50%) scale(.2) rotate(-8deg);opacity:0}18%{transform:translate(-50%,-50%) scale(1.25) rotate(3deg);opacity:1}30%{transform:translate(-50%,-50%) scale(1) rotate(0)}80%{transform:translate(-50%,-50%) scale(1);opacity:1}100%{transform:translate(-50%,-80%) scale(.85);opacity:0}}
#mm-burst{position:absolute;inset:0;width:100%;height:100%;z-index:41;pointer-events:none}
#mm-stars{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
#mm-hint{background:#2a1a46;padding:7px 10px;border-radius:10px;font-size:14px}
#mm-hold{display:block;text-align:center;font-size:14px}
#mm-modes button{flex:1}
#mm-game #mm-open{display:none}
/* 먹구름 표시 단추: 오른쪽 아래, 판 칸과 같은 모양 + 금색 달 (사용자 선택 2026-12-14) */
#mm-game #mm-modes{justify-content:flex-end;padding-right:8px;gap:10px}
#mm-game #mm-modes button#mm-mark{flex:0 0 auto;width:60px;height:60px;padding:0;border:0;border-radius:12px;display:flex;align-items:center;justify-content:center;background:linear-gradient(#6b49a8,#4a2f7e);box-shadow:inset 0 -4px #2e1a52,inset 0 3px #9b7bd8,0 4px 10px #0008}
#mm-game #mm-modes button#mm-mark::before{content:'';width:34px;height:34px;border-radius:50%;background:radial-gradient(circle at 66% 30%,transparent 41%,#ffdc74 43%);filter:drop-shadow(0 0 3px gold)}
#mm-game #mm-modes button#mm-mark[aria-pressed=true]{background:linear-gradient(#6b49a8,#4a2f7e);box-shadow:inset 0 -4px #2e1a52,inset 0 3px #9b7bd8,0 0 0 3px #ffdc74,0 0 18px 4px #ffd36b99}
#mm-marklbl{font-size:14px;font-weight:800;color:#e8dcff;cursor:pointer}
#mm-modes:has(#mm-mark[aria-pressed=true]) #mm-marklbl{color:#ffdc74}
/* 연습 판 안내 테두리는 단추 바깥 빛으로 (단추의 ::before는 달 그림) */
#mm-game #mm-modes button#mm-mark.mm-target::before{position:static;inset:auto;box-shadow:none;animation:none}
#mm-game #mm-modes button#mm-mark.mm-target{animation:mm-markpulse 1s ease-in-out infinite alternate}
@keyframes mm-markpulse{from{box-shadow:inset 0 -4px #2e1a52,inset 0 3px #9b7bd8,0 0 0 3px #ffdc74}to{box-shadow:inset 0 -4px #2e1a52,inset 0 3px #9b7bd8,0 0 0 5px #ffdc74,0 0 16px 4px #ffd36b}}
#mm-toast{position:absolute;left:50%;bottom:6px;transform:translateX(-50%);z-index:3;max-width:94%;width:max-content;padding:8px 14px;border-radius:18px;background:#2a1240;border:2px solid #ffdc74;color:#fff;font-size:15px;font-weight:800;text-align:center;box-shadow:0 6px 18px #000a;pointer-events:none;animation:mm-toast 2.2s both}
#mm-toast[hidden]{display:none}
@keyframes mm-toast{0%{opacity:0;transform:translate(-50%,8px)}10%,80%{opacity:1;transform:translate(-50%,0)}100%{opacity:0}}
#mm-game #mm-modes button[aria-pressed=true]{background:#ffdc74;color:#2a1240;border-color:#ffdc74}
#mm-game #mm-hint{display:none}
#mm-guide{max-width:none;padding:8px 10px;text-align:left;color:white;font:800 16px/1.4 MoonJua,system-ui,sans-serif;display:flow-root}
#mm-game #mm-skip{float:right;margin:0 0 3px 6px;font-size:14px;padding:0 8px;height:32px}
#mm-game #mm-next{margin-left:6px;height:32px}
#mm-game .mm-target{position:relative}
#mm-game .mm-target::before{content:'';position:absolute;inset:0;pointer-events:none;border-radius:inherit;box-shadow:inset 0 0 0 4px #ffdc74;animation:mm-guide-pulse 1s ease-in-out infinite alternate}
@keyframes mm-guide-pulse{to{box-shadow:inset 0 0 0 5px #ffc440,inset 0 0 12px 5px #ffdc7470}}
#mm-result{max-width:none;width:100%;padding:12px 10px 10px;text-align:center;display:flex;flex-wrap:wrap;justify-content:center;align-items:baseline;gap:12px 10px}
#mm-result[hidden],#mm-modes[hidden],#mm-hint[hidden]{display:none}
#mm-result h2{font-size:18px;margin:0}
#mm-result p{margin:0;min-height:0;font-size:14px;font-weight:700}
#mm-rrec{flex-basis:100%;margin:-8px 0 0;font-size:14px;font-weight:800;color:#e8dcff}
#mm-rrec[hidden]{display:none}
#mm-ractions{flex-basis:100%;display:flex;gap:6px}#mm-ractions button{flex:1}
#mm-ractions button{margin:0;min-height:38px;padding:0 6px;font-weight:800}
#mm-ractions button.primary{background:#ffe094;color:#241639;border-color:#ffe094}
#mm-modes button[aria-pressed=true]{background:#ffdc74;color:#2a1240;border-color:#ffdc74}
#mm-diff{position:absolute;inset:0;z-index:5;display:grid;place-items:center;padding:22px;background:#100a22c9}
#mm-diff[hidden]{display:none}
#mm-diff .difficultyOptions .tile:first-child{background:#8263ae;color:#d6b7e9}
#mm-diff .difficultyOptions .tile:first-child::before{background:#2b224d}
#mm-diff .difficultyOptions .tile.sel{background:#ffe1a0;color:#281a40}
#mm-diff .difficultyOptions .tile.sel::before{background:#d3a9f4}
#mm-diff .difficultyOptions .tile:focus-visible::before,#mm-diff .difficultyOptions .tile:hover::before{background:#ae85da}
#mm-diff .mm-plain{display:block;margin:12px auto 0;padding:4px 12px}
#mm-overlay{position:absolute;inset:0;background:#10071dc9;display:grid;place-items:center;padding:16px;z-index:4}
#mm-card{width:min(100%,290px)}
#mm-actions{display:grid;gap:6px}
#mm-actions button{width:100%;margin:0;min-height:40px;font-weight:800}
#mm-actions button.primary{background:#ffe094;color:#241639;border-color:#ffe094}
@keyframes mm-pop{0%{transform:scale(.8);background:#6b49a8}65%{transform:scale(1.08)}}
@keyframes mm-mark{50%{transform:scale(1.16);filter:brightness(1.6)}}
@keyframes mm-shake{20%,60%{transform:translateX(-4px);box-shadow:0 0 22px #ff69a9}40%,80%{transform:translateX(4px)}}
@keyframes mm-burst{to{transform:scale(4);opacity:0}}
@media(max-height:620px){#mm-stage{gap:3px;padding:3px 5px}#mm-hint{padding:2px 6px}#mm-hold{position:absolute;top:82px;left:50%;transform:translateX(-50%);background:#2a1240;padding:4px 10px;border-radius:12px;white-space:nowrap;pointer-events:none;z-index:1}}
`;
document.head.append(style);
const shell = document.createElement('section');
shell.id = 'mm-game';
shell.hidden = true;
shell.innerHTML = `<div id="mm-stage"><div id="mm-top"><button id="mm-back" aria-label="오락실로">❮</button><strong id="mm-title">별빛 지뢰찾기</strong><button id="mm-pause" aria-label="일시정지">Ⅱ</button></div>
<div id="mm-stats"><span>먹구름 <b id="mm-left"></b></span><span>⏱ <b id="mm-time"></b></span><span>연속 <b id="mm-streak">0</b></span><span id="mm-level"></span></div>
<div id="mm-guide" class="panel" hidden><button id="mm-skip">건너뛰기</button><span id="mm-instruction" aria-live="polite"></span><button id="mm-next" hidden>다음</button></div>
<div id="mm-space"><div id="mm-board" tabindex="0" role="group" aria-label="밤하늘 판"></div><div id="mm-toast" role="status" hidden></div></div>
<div id="mm-hint">숫자 = 둘레 8칸에 숨은 <b>먹구름</b> 수. 먹구름을 다 피해 칸을 다 열면 <b>별자리</b>가 밝아져요. <span id="mm-hold">길게 누르면 먹구름 표시</span></div>
<div id="mm-modes"><button id="mm-open">✦ 칸 열기</button><label id="mm-marklbl" for="mm-mark">먹구름 표시</label><button id="mm-mark" aria-label="먹구름 표시"></button></div><div id="mm-result" class="panel" hidden><h2 id="mm-rtitle"></h2><p id="mm-rmsg"></p><p id="mm-rrec" hidden></p><div id="mm-ractions"></div></div></div>
<div id="mm-diff" hidden role="dialog" aria-modal="true" aria-labelledby="mm-diff-title"><div class="difficultyPanel"><h2 id="mm-diff-title">난이도 선택</h2><div class="difficultyOptions"><button class="tile" data-diff="easy">쉬움</button><button class="tile" data-diff="normal">보통</button><button class="tile" data-diff="hard">어려움</button></div><button class="mm-plain" data-diff="back">돌아가기</button></div></div><div id="mm-overlay" hidden><div id="mm-card" class="panel" role="dialog" aria-modal="true" aria-labelledby="mm-heading"><h2 id="mm-heading"></h2><p id="mm-message"></p><div id="mm-actions"></div></div></div>`;
document.querySelector('main').append(shell);
const el = name => shell.querySelector('#mm-' + name);
const grid = el('board'), space = el('space');
el('diff').onclick = e => { const b = e.target.closest('[data-diff]'); if (b) pickDifficulty(b.dataset.diff); };
// 배경 음악 (2026-12-15): Spark Rush와 Cloud Circuit(블록의 원래 귀여운 곡, 같은 117 BPM)을 판마다 번갈아. 한 판 안에서는 한 곡만(사용자: 도중에 바뀌면 놀람).
// 덜 질리게: 새 판은 곡 중간 아무 곳에서 시작, 곡이 끝나면 3초 쉬었다가 같은 곡을 처음부터. 고르기·결과·일시정지 창에서는 멈춤.
const BGM_LIST = [["assets/blocks/starlight-spark-rush.mp3", .25], ["assets/blocks/starlight-cloud-circuit.mp3", .21]];
const bgms = typeof Audio === 'function' ? BGM_LIST.map(([src, volume]) => { const a = new Audio(src); a.loop = false; a.volume = volume; a.preload = 'none'; return a; }) : [];
const BGM_REST = 3000;
let bgmIndex = Math.floor(Math.random() * BGM_LIST.length), bgm = bgms[bgmIndex] || null, bgmGame = null, bgmRest = 0;
function switchBgm() { if (bgm) bgm.pause(); bgmIndex = (bgmIndex + 1) % bgms.length; bgm = bgms[bgmIndex]; }
bgms.forEach(a => a.addEventListener('ended', () => {
  if (a !== bgm) return;
  clearTimeout(bgmRest);
  bgmRest = setTimeout(() => { bgmRest = 0; bgm.currentTime = 0; syncMusic(); }, BGM_REST);
}));
function syncMusic() {
  if (!bgm) return;
  const on = !shell.hidden && !document.hidden && state && el('overlay').hidden && el('diff').hidden && ['ready','playing'].includes(state.phase);
  const pick = window.moonlightMusic?.track('mines'); // 음악 상자에서 고른 곡이 있으면 그 곡
  if (pick) { if (!on) pick.pause(); else if (pick.paused) pick.play().catch(()=>{}); return; }
  if (!on) { bgm.pause(); return; }
  if (bgmGame !== state) {
    bgmGame = state;
    clearTimeout(bgmRest); bgmRest = 0;
    switchBgm();
    const a = bgm, seek = () => { if (a.duration) a.currentTime = Math.random() * a.duration * .8; };
    if (a.readyState >= 1) seek(); else a.addEventListener('loadedmetadata', seek, {once:true});
  }
  if (bgmRest) return;
  if (bgm.paused) bgm.play().catch(()=>{});
}
document.addEventListener('visibilitychange', syncMusic);
let state, tiles, audio, clock, pending = [], frame, press;
function layout() {
  if (shell.hidden || !state) return;
  const {cols, rows} = state;
  const compact = space.clientHeight < rows*29+18;
  const gap = compact ? 1 : 3, pad = compact ? 2 : 6;
  const fit = (size, count) => (size-6-2*pad-(count-1)*gap)/count;
  const cell = Math.floor(Math.min(44, fit(space.clientWidth,cols), fit(space.clientHeight,rows)));
  for (const [name,value] of Object.entries({gap,pad,cell:Math.max(24,cell)}))
    grid.style.setProperty('--'+name,value+'px');
}
new ResizeObserver(layout).observe(space);
function tone(hz, offset=0, length=.09, volume=.09) {
  if (!audio || audio.state !== 'running') return;
  const t = audio.currentTime+offset, osc = audio.createOscillator(), gain = audio.createGain();
  osc.frequency.value = hz;
  gain.gain.setValueAtTime(.001,t);
  gain.gain.exponentialRampToValueAtTime(volume,t+.008);
  gain.gain.exponentialRampToValueAtTime(.001,t+length);
  osc.connect(gain).connect(audio.destination);
  osc.start(t); osc.stop(t+length);
}
// 실패 소리 F1 (사용자 선택 2026-12-14): 찌그러뜨린 낮은 '퐁' + 솔-미-도 내려가는 3음
function sadTune() {
  if (!audio || audio.state !== 'running') return;
  const a = audio, now = a.currentTime;
  const o = a.createOscillator(), g = a.createGain(), ws = a.createWaveShaper(), curve = new Float32Array(256);
  for (let k=0;k<256;k++) curve[k] = Math.tanh((k/128-1)*3);
  ws.curve = curve; o.type = 'triangle';
  o.frequency.setValueAtTime(180,now); o.frequency.exponentialRampToValueAtTime(70,now+.35);
  g.gain.setValueAtTime(.001,now); g.gain.exponentialRampToValueAtTime(.5,now+.01); g.gain.exponentialRampToValueAtTime(.001,now+.35);
  o.connect(ws).connect(g).connect(a.destination); o.start(now); o.stop(now+.37);
  const note = (hz, at, len, vol, type, to) => {
    const t = now+at, x = a.createOscillator(), y = a.createGain();
    x.type = type; x.frequency.setValueAtTime(hz,t); if (to) x.frequency.exponentialRampToValueAtTime(to,t+len);
    y.gain.setValueAtTime(.001,t); y.gain.exponentialRampToValueAtTime(vol,t+.012); y.gain.exponentialRampToValueAtTime(.001,t+len);
    x.connect(y).connect(a.destination); x.start(t); x.stop(t+len+.02);
  };
  [[392,.25],[330,.5],[262,.75]].forEach(([hz,at],k)=>{ const len = k===2 ? .8 : .22; note(hz,at,len,.13,'triangle'); note(hz/2,at,len,.06,'sine'); });
  note(262,.75,.8,.05,'triangle',247);
}
function unlock() {
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume().catch(()=>{});
  } catch {}
}
shell.addEventListener('pointerdown',unlock,true);
shell.addEventListener('keydown',unlock,true);
function cancelPress() { if (press) clearTimeout(press.timer); press = null; }
function cleanup() {
  cancelPress(); clearInterval(clock); cancelAnimationFrame(frame);
  pending.forEach(clearTimeout); pending = [];
  shell.querySelectorAll('#mm-flash,#mm-big,#mm-burst').forEach(n=>n.remove());
}
function later(fn,ms) { pending.push(setTimeout(fn,ms)); }
function dialog(title, message, buttons) {
  cancelPress();
  el('stage').inert = true; el('overlay').hidden = false;
  el('heading').textContent = title; el('message').textContent = message;
  const actions = el('actions');
  actions.replaceChildren();
  for (const [label, fn, primary] of [...buttons].sort((a,b)=>!!b[2]-!!a[2])) {
    const b = document.createElement('button');
    b.textContent = label; b.onclick = fn;
    b.className = primary ? 'mm-plain primary' : 'mm-plain';
    actions.append(b);
  }
  (actions.querySelector('.primary') || actions.firstChild).focus();
  syncMusic();
}
// 결과는 판을 가리지 않게 아래 띠로 (판을 끝까지 보며 어디서 틀렸는지 확인)
function showResult(title, message, buttons) {
  el('hint').hidden = el('modes').hidden = true; el('result').hidden = false;
  el('rtitle').textContent = title; el('rmsg').textContent = message;
  // 이 난이도의 기록 한 줄 (사용자 요청 2026-12-14: 게임 안에서도 기록 보기). 연습 판에는 안 보임.
  const rec = el('rrec'), r = records.byDifficulty[state.difficulty];
  rec.hidden = !!state.tutorial || !r;
  if (!rec.hidden) rec.textContent = DIFF[state.difficulty].name+' 기록 · 최단 '+(r.bestTime===null?'—':format(r.bestTime))+' · 최고 연속 '+(r.bestStreak||0)+'판';
  const actions = el('ractions'); actions.replaceChildren();
  for (const [label, fn, primary] of [...buttons].sort((a,b)=>!!b[2]-!!a[2])) {
    const b = document.createElement('button');
    b.textContent = label; b.onclick = fn; b.className = primary ? 'mm-plain primary' : 'mm-plain';
    actions.append(b);
  }
  actions.firstChild.focus({preventScroll:true});
  syncMusic();
}
function closeDialog() { el('stage').inert = false; el('overlay').hidden = true; grid.focus({preventScroll:true}); syncMusic(); }
function picker() {
  cancelPress();
  el('overlay').hidden = true; el('stage').inert = true; el('diff').hidden = false;
  const buttons = [...el('diff').querySelectorAll('.tile')];
  buttons.forEach(b=>b.classList.toggle('sel',b.dataset.diff===records.difficulty));
  (buttons.find(b=>b.classList.contains('sel'))||buttons[0]).focus({preventScroll:true});
  syncMusic();
}
function pickDifficulty(key) {
  el('diff').hidden = true;
  if (key==='back') leave(); else reset(key);
}
function start() {
  document.getElementById('home').hidden = true; shell.hidden = false;
  if (!records.learned) { startTutorial(); return; }
  el('diff').hidden = false; reset(records.difficulty); picker();
}
function leave() {
  cleanup(); shell.hidden = true; state = null; syncMusic();
  document.getElementById('home').hidden = false;
  window.moonlightArcade.refreshHomeRecords?.();
  document.querySelector('[data-game="mines"]')?.focus({preventScroll:true});
}
function setMode(mode) {
  state.mode = mode;
  for (const key of ['open','mark']) el(key).setAttribute('aria-pressed',String(key===mode));
}
const lesson = [
  ['보라 칸을 눌러 뒤집어 보세요. 이게 <b>칸 열기</b>예요.',0],
  ['<b>1</b>은 둘레 8칸에 먹구름이 하나란 뜻이에요. 이 1 옆에 닫힌 칸은 하나뿐이니 거기가 먹구름!',13,8,'next'],
  ['<b>먹구름 표시</b> 단추를 눌러요.','mark'],
  ['이제 그 칸을 눌러 <b>금색 달</b>을 붙여요.',8],
  ['<b>먹구름 표시</b> 단추를 한 번 더 눌러 꺼요. 그럼 칸을 누를 때 다시 열려요.','mark'],
  ['이 칸은 숫자로 보면 안전해요. 눌러서 열어요.',2],
  ['이 칸을 <b>길게</b> 눌러 보세요. 단추 없이 먹구름을 표시해요. PC는 오른쪽 클릭도 돼요.',9],
  ['남은 칸을 모두 열면 이겨요! 직접 해 보세요.']
];
function teach(step) {
  state.tutorial = step;
  shell.querySelectorAll('.mm-target').forEach(node=>node.classList.remove('mm-target'));
  el('next').hidden = step !== 2;
  el('guide').hidden = step === 9;
  if (step === 9) return;
  const [message,...targets] = lesson[step-1];
  el('instruction').innerHTML = message;
  for (const target of targets) (typeof target === 'number' ? tiles[target] : el(target)).classList.add('mm-target');
}
function nudge(node) {
  node.animate([{transform:'translateX(-3px)'},{transform:'translateX(3px)'},{transform:'none'}],180);
}
function startTutorial() {
  el('diff').hidden = true;
  reset(records.difficulty,true,true);
}
function finishTutorial() {
  records.learned = true; save(); picker();
}
el('skip').onclick = finishTutorial;
el('next').onclick = ()=>{ if (state.tutorial === 2) teach(3); };
function reset(key, keep = false, training = false) {
  cleanup();
  if (!keep) streak = 0;
  el('streak').textContent = streak;
  el('result').hidden = true; el('hint').hidden = el('modes').hidden = false;
  el('stats').hidden = training; el('guide').hidden = !training;
  shell.querySelectorAll('.mm-target').forEach(node=>node.classList.remove('mm-target'));
  const {cols, rows, mines, name} = training ? {cols:6,rows:6,mines:3,name:'연습'} : DIFF[key];
  state = {difficulty:key,cols,rows,mines,near:neighbors(cols,rows),board:null,open:new Set(),flags:new Set(),
    phase:'ready',elapsed:0,since:null,cursor:0};
  if (training) {
    const clouds = [8,9,10];
    state.board = Int8Array.from(state.near,(around,i)=>clouds.includes(i) ? -1 : around.filter(j=>clouds.includes(j)).length);
    state.phase = 'playing';
  } else { records.difficulty = key; save(); }
  el('hold').hidden = Object.values(records.byDifficulty).some(r=>r.plays>0);
  grid.replaceChildren(); grid.classList.remove('blast');
  grid.style.setProperty('--cols',cols);
  tiles = state.near.map((_,i)=>{
    const tile = document.createElement('div');
    tile.className = i===0 ? 'mm-cell cursor' : 'mm-cell'; tile.dataset.i = i;
    grid.append(tile); return tile;
  });
  setMode('open'); el('level').textContent = name;
  if (training) teach(1);
  el('left').textContent = mines; updateTime(); closeDialog(); layout();
}
function elapsed() { return state.elapsed + (state.since===null ? 0 : performance.now()-state.since); }
function format(ms) {
  const sec = Math.floor(ms/1000);
  return [Math.floor(sec/60),sec%60].map(v=>String(v).padStart(2,'0')).join(':');
}
function updateTime() { el('time').textContent = format(elapsed()); }
function freeze() { state.elapsed = elapsed(); state.since = null; clearInterval(clock); updateTime(); }
function runClock() { state.since = performance.now(); clock = setInterval(updateTime,200); }
function playable() { return state && el('overlay').hidden && el('diff').hidden && ['ready','playing'].includes(state.phase); }
function resume() { closeDialog(); if (state.phase==='playing' && !state.tutorial) runClock(); }
function pause() {
  if (!playable()) return;
  freeze();
  dialog('일시정지','방향키/WASD 이동 · Space/Enter 열기 · F 먹구름 표시 · Esc 계속',[
    ['오락실로',leave],...(state.tutorial ? [] : [['다시 하기',()=>reset(state.difficulty)]]),
    ['연습 다시 하기',startTutorial],['계속',resume,true]]);
}
function mark(i, shortcut = false) {
  if (!playable()) return;
  const step = state.tutorial;
  if (step && step < 8 && !(step === 4 && i === 8 && !shortcut) && !(step === 7 && i === 9 && shortcut)) {
    nudge(tiles[i]); return;
  }
  if (state.open.has(i)) return;
  if (state.flags.has(i)) state.flags.delete(i); else state.flags.add(i);
  tiles[i].classList.toggle('moon',state.flags.has(i));
  el('left').textContent = state.mines-state.flags.size; tone(880,0,.17);
  if (step === 4 || step === 7) teach(step+1);
}
const scale = [330,392,440,523,587];
const colors = ['','#7fd7ff','#8bf29a','#ffd36b','#ff9fd6','#ff8a7a'];
function openAt(i) {
  if (!playable()) return;
  const step = state.tutorial;
  if (step && step < 8 && !(step === 1 && i === 0) && !(step === 6 && i === 2)) { nudge(tiles[i]); return; }
  if (state.flags.has(i)) return;
  if (!state.board) {
    el('hold').hidden = true;
    runClock();
    state.board = generate(state.near,i,state.mines);
    state.phase = 'playing'; records.byDifficulty[state.difficulty].plays++; save();
  }
  const {board,near,open,flags} = state;
  let wave = [i];
  if (open.has(i)) {
    if (!board[i] || near[i].filter(j=>flags.has(j)).length !== board[i]) return;
    wave = near[i].filter(j=>!flags.has(j) && !open.has(j));
  }
  const hit = wave.find(j=>board[j]===-1);
  if (hit!==undefined) {
    if (step) { nudge(tiles[hit]); el('instruction').textContent = '거기는 먹구름이에요! 먹구름 표시를 해 주세요.'; }
    else lose(hit);
    return;
  }
  let depth = 0, sounds = 0;
  while (wave.length) {
    const next = [];
    for (const j of wave) {
      if (open.has(j) || flags.has(j)) continue;
      open.add(j);
      const n = board[j], tile = tiles[j];
      tile.style.setProperty('--delay',depth*18+'ms');
      tile.classList.add('open'); tile.textContent = n || '';
      tile.style.color = colors[Math.min(5,n)];
      if (!n) next.push(...near[j]);
      if (sounds < 12) {
        const hz = wave.length===1 && depth===0 ? 300+(j*137)%401 : scale[sounds%5]*2**Math.floor(sounds/5);
        tone(Math.min(1760,hz),sounds*.032,.09,.16); sounds++; // 사용자: '톡'은 빼고 원래 소리만 키움 (2026-12-14)
      }
    }
    wave = next; depth++;
  }
  if (open.size===board.length-state.mines) win();
  else if (step === 1 || step === 6) teach(step+1);
  else if (step === 8) el('instruction').innerHTML = lesson[7][0];
}
function constellation() {
  const canvas = document.createElement('canvas');
  canvas.id = 'mm-stars'; grid.append(canvas);
  const w = canvas.width = grid.clientWidth, h = canvas.height = grid.clientHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const safe = [...state.open];
  const stars = Array.from({length:8},(_,k)=>{
    const angle = k*Math.PI/4-.8, r = .22+.12*Math.random();
    const x = w*(.5+r*Math.cos(angle)), y = h*(.5+r*Math.sin(angle));
    let best, dist = Infinity;
    for (const i of safe) {
      const px = tiles[i].offsetLeft+tiles[i].offsetWidth/2, py = tiles[i].offsetTop+tiles[i].offsetHeight/2;
      const d = (px-x)**2+(py-y)**2;
      if (d<dist) { best=[px,py]; dist=d; }
    }
    return best;
  });
  const t0 = performance.now();
  function draw(now) {
    const t = (now-t0)/1000;
    ctx.clearRect(0,0,w,h);
    ctx.lineCap=ctx.lineJoin='round';
    ctx.shadowColor='#ffcf5c'; ctx.shadowBlur=16;
    for (const [color,lw] of [['rgba(255,190,80,.55)',11],['#ffe398',5]]) {
      ctx.strokeStyle=color; ctx.lineWidth=lw;
      ctx.beginPath(); ctx.moveTo(...stars[0]);
      stars.forEach(([x,y],k)=>{
        if (!k) return;
        const [px,py]=stars[k-1], f=Math.min(1,Math.max(0,t*9-k+1));
        ctx.lineTo(px+(x-px)*f,py+(y-py)*f);
      });
      ctx.stroke();
    }
    ctx.fillStyle='#fff1b5';
    stars.forEach(([x,y],k)=>{
      if (t*9<k) return;
      ctx.font='900 '+(34+8*Math.sin(t*10+k))+'px serif'; ctx.textAlign='center'; ctx.textBaseline='middle';
      ctx.fillStyle='#fff1b5'; ctx.fillText('✦',x,y);
      ctx.fillStyle='#ffd36b';
      for (let p=0;p<8;p++) {
        const a=p*.785+k, r=12+(t*40+p*7)%40;
        ctx.fillRect(x+r*Math.cos(a)-2.5,y+r*Math.sin(a)-2.5,5,5);
      }
    });
    if (t<1.5) frame=requestAnimationFrame(draw);
  }
  frame=requestAnimationFrame(draw);
}
// 깼을 때 연출 (사용자 요청 2026-12-14: 정답 맞히면 음악·화면 효과). 기존 띠링 소리 위에 겹침.
// 깼을 때 소리 (사용자 요청 2026-12-14): 별자리 별이 하나 뜰 때마다 한 음씩 다다다다 올라가고,
// 마지막 '팡'(블록 효과음)은 거칠다고 해서 뺌 → 마지막 음만 길게 울림. 별은 1/9초마다 하나씩 뜸(constellation과 맞춤).
function jingle() {
  const step = 1/9;
  if (audio && audio.state === 'running') {
    const play = (hz, at, len, vol, type) => {
      const t = audio.currentTime+at, o = audio.createOscillator(), g = audio.createGain();
      o.type = type; o.frequency.value = hz;
      g.gain.setValueAtTime(.001,t); g.gain.exponentialRampToValueAtTime(vol,t+.01); g.gain.exponentialRampToValueAtTime(.001,t+len);
      o.connect(g).connect(audio.destination); o.start(t); o.stop(t+len+.02);
    };
    // 도레미파솔라시도 (중음역, 2kHz 아래) + 한 옥타브 아래 몸통
    [523,587,659,698,784,880,988,1046].forEach((hz,k)=>{ const len = k===7 ? .9 : .2; play(hz,k*step,len,.13,'triangle'); play(hz/2,k*step,len,.05,'sine'); });
  }
}
function celebrate() {
  const {cols} = state, rows = state.rows, cx=(cols-1)/2, cy=(rows-1)/2;
  tiles.forEach((t,i)=>{
    if (state.board[i]===-1) return;
    t.style.setProperty('--wd',Math.hypot(i%cols-cx,Math.floor(i/cols)-cy)*55+'ms');
    t.classList.add('mm-win');
  });
  const flash=document.createElement('div'); flash.id='mm-flash'; shell.append(flash);
  const big=document.createElement('div'); big.id='mm-big'; big.textContent='연속 '+streak+'판!'; shell.append(big);
  const canvas=document.createElement('canvas'); canvas.id='mm-burst'; shell.append(canvas);
  const w=canvas.width=shell.clientWidth, h=canvas.height=shell.clientHeight, ctx=canvas.getContext('2d');
  const b=grid.getBoundingClientRect(), sb=shell.getBoundingClientRect();
  const ox=b.left-sb.left+b.width/2, oy=b.top-sb.top+b.height/2;
  const colors=['#ffe9a0','#ffd36b','#ff9fd6','#7fd7ff','#fff'];
  const parts=Array.from({length:44},(_,k)=>{const a=Math.random()*Math.PI*2, v=4+Math.random()*7;
    return {x:ox,y:oy,vx:Math.cos(a)*v,vy:Math.sin(a)*v-3,size:16+Math.random()*18,c:colors[k%colors.length],spin:Math.random()*6};});
  const t0=performance.now();
  (function draw(now){
    const t=(now-t0)/1000; if (!ctx || t>2 || !canvas.isConnected) { canvas.remove(); return; }
    ctx.clearRect(0,0,w,h); ctx.globalAlpha=Math.max(0,1-t/2);
    ctx.textAlign='center'; ctx.textBaseline='middle';
    for (const p of parts) {
      p.x+=p.vx; p.y+=p.vy; p.vy+=.18; p.vx*=.99;
      ctx.save(); ctx.translate(p.x,p.y); ctx.rotate(p.spin*t); ctx.fillStyle=p.c;
      ctx.shadowColor=p.c; ctx.shadowBlur=12; ctx.font='900 '+p.size+'px serif'; ctx.fillText('✦',0,0); ctx.restore();
    }
    requestAnimationFrame(draw);
  })(t0);
  later(()=>{flash.remove(); big.remove(); canvas.remove();},2100);
}
function win() {
  freeze(); state.phase='won'; syncMusic();
  state.board.forEach((n,i)=>{ if (n===-1) {state.flags.add(i); tiles[i].classList.add('moon');} });
  el('left').textContent=0;
  if (state.tutorial) {
    teach(9); constellation();
    later(()=>showResult('연습 끝! 이제 진짜 판이에요','',[['시작하기',finishTutorial,true]]),1500);
    return;
  }
  const r=records.byDifficulty[state.difficulty], ms=Math.round(state.elapsed);
  const best=r.bestTime===null || ms<r.bestTime;
  streak++; el('streak').textContent=streak;
  const bestRun=streak>r.bestStreak;
  r.wins++; if (best) r.bestTime=ms; if (bestRun) r.bestStreak=streak; save();
  constellation(); celebrate(); jingle();
  later(()=>showResult('연속 '+streak+'판 성공!',(bestRun?'최고 기록! ':'')+'⏱ '+format(ms),[
    ['오락실로',leave],['난이도',picker],['다음 판',()=>reset(state.difficulty,true),true]]),2300);
}
function lose(hit) {
  freeze(); state.phase='lost'; grid.classList.add('blast'); syncMusic();
  [165,330,495,660,825].forEach((hz,k)=>tone(hz,0,.32-k*.035,.15/(k+1))); sadTune();
  const mines=[hit];
  state.board.forEach((n,i)=>{
    if (n===-1 && i!==hit) mines.push(i);
    if (n!==-1 && state.flags.has(i)) {
      tiles[i].classList.remove('moon'); tiles[i].classList.add('wrong'); tiles[i].textContent='✕';
    }
  });
  mines.forEach((i,k)=>later(()=>{
    tiles[i].classList.remove('moon'); tiles[i].classList.add('cloud');
    if (!k) tiles[i].classList.add('burst');
    tiles[i].textContent='';
  },60*k));
  later(()=>showResult('먹구름이 터졌어요',(streak?'연속 '+streak+'판에서 멈춤 · ':'')+'⏱ '+format(state.elapsed),[
    ['오락실로',leave],['다시 하기',()=>reset(state.difficulty),true]]),60*mines.length+420);
}
function move(i) {
  tiles[state.cursor].classList.remove('cursor'); state.cursor=i; tiles[i].classList.add('cursor');
}
grid.oncontextmenu = e=>{ e.preventDefault(); };
grid.onpointerdown = e=>{
  const tile=e.target.closest('[data-i]');
  if (!playable() || !tile || !e.isPrimary) return;
  const i=Number(tile.dataset.i);
  grid.focus({preventScroll:true}); move(i);
  if (e.button===2) { mark(i,true); return; }
  if (e.button!==0) return;
  cancelPress();
  press={id:e.pointerId,i,x:e.clientX,y:e.clientY,long:false};
  grid.setPointerCapture(e.pointerId);
  if (e.pointerType!=='mouse') press.timer=setTimeout(()=>{
    press.long=true; mark(i,true); navigator.vibrate?.(15);
  },350);
};
grid.onpointermove=e=>{
  if (press?.id===e.pointerId && Math.hypot(e.clientX-press.x,e.clientY-press.y)>12) cancelPress();
};
grid.onpointerup=e=>{
  if (press?.id!==e.pointerId) return;
  const {i,long}=press; cancelPress();
  if (!long) {
    if (state.mode==='open' || state.open.has(i)) openAt(i);
    else mark(i);
  }
};
grid.onlostpointercapture=grid.onpointercancel=cancelPress;
shell.onkeydown=e=>{
  if (!state) return;
  const key=e.key.toLowerCase();
  if (key==='escape') {
    e.preventDefault();
    if (e.repeat) return;
    if (!el('diff').hidden) { pickDifficulty('back'); return; }
    if (playable()) pause();
    else if (!el('overlay').hidden && el('heading').textContent==='일시정지') resume();
    return;
  }
  if (!playable() || e.target!==grid) return;
  const {cursor,cols,rows}=state;
  let x=cursor%cols,y=Math.floor(cursor/cols);
  switch (key) {
    case 'arrowleft': case 'a': x--; break;
    case 'arrowright': case 'd': x++; break;
    case 'arrowup': case 'w': y--; break;
    case 'arrowdown': case 's': y++; break;
    case 'f': if (!e.repeat) mark(cursor,true); break;
    case ' ': case 'enter': if (!e.repeat) {
      if (state.tutorial && state.mode==='mark' && !state.open.has(cursor)) mark(cursor); else openAt(cursor);
    } break;
    default: return;
  }
  e.preventDefault(); move(Math.max(0,Math.min(rows-1,y))*cols+Math.max(0,Math.min(cols-1,x)));
};
el('back').onclick=leave; el('pause').onclick=pause;
// 아래 단추는 [먹구름 표시] 하나: 누를 때마다 켬/끔 (칸 열기 단추는 사용자 결정으로 뺌, 2026-12-14)
el('mark').onclick=()=>{
  const mode = state.mode === 'mark' ? 'open' : 'mark';
  const step = state.tutorial;
  if (step && step < 8) {
    if (!(step === 3 && mode === 'mark') && !(step === 5 && mode === 'open')) { nudge(el('mark')); return; }
    teach(step+1);
  }
  setMode(mode); grid.focus({preventScroll:true});
  if (!step || step >= 8) toast(mode==='mark' ? '☾ 먹구름 표시 켬: 칸을 누르면 금색 달이 붙어요' : '먹구름 표시 끔: 칸을 누르면 열려요');
};
// 모드 단추를 눌렀을 때 무엇이 바뀌었는지 짧게 알려 줌 (단추만 눌러서는 판에 변화가 없어 헷갈림)
function toast(text) {
  const t = el('toast');
  t.hidden = true; t.textContent = text; void t.offsetWidth; t.hidden = false;
  clearTimeout(toast.timer); toast.timer = setTimeout(()=>{ t.hidden = true; }, 2200);
}
document.addEventListener('visibilitychange',()=>{if(document.hidden && playable()) pause();});
if (location.pathname.includes('/review/')) {
  window.__mm=()=>state;
  window.__mmSolve=()=>{
    if (!playable()) return;
    for (const i of [...state.flags]) mark(i);
    if (!state.board) openAt(state.cursor);
    state.board.forEach((n,i)=>{if(n>=0 && !state.open.has(i)) openAt(i);});
  };
}
window.moonlightArcade.register('mines',{start});
})();
