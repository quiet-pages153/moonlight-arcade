(() => {
'use strict';
// 카드 뒤집기 (2026-12-29). 기획은 moonlight-arcade-handoff.md 1.84절.
// 규칙: 짝은 대부분 같은 단에 있고 몇 쌍(mix)은 윗단과 바로 아랫단에 나뉘어 있다. 나눌 때 끝까지 풀리는 판인지 확인한다(deck).
// 지는 일은 없다. 이미 본 카드로 틀렸을 때만 실수로 세고, 실수가 쌓이면 별이 줄어든다.
const place = (cols, rows, off, skip) => Array.from({length: cols*rows}, (_, i) => [i % cols + off, Math.floor(i/cols) + off]).filter(([x, y]) => !skip || x !== skip[0] || y !== skip[1]);
// w·h 판 크기(카드 수), layers 아래 단부터 카드 자리, ships 우주선 토끼 최대 수, peeks 살짝 보기, slip [별 3개 실수 한도, 별 2개 한도], mix [k] k단과 k+1단에 나뉜 짝 수, glimpse 새로 열린 카드를 보여 주는 시간(ms)
const TIERS = {
  baby: {name: '아주 쉬움', info: '큰 카드 6장', w: 2, h: 3, layers: [place(2, 3, 0)], ships: 1, peeks: 2, mix: [], glimpse: 0, slip: [2, 4], show: 3000},
  easy: {name: '쉬움', info: '한 면 12장', w: 3, h: 4, layers: [place(3, 4, 0)], ships: 1, peeks: 1, mix: [], glimpse: 0, slip: [2, 5]},
  normal: {name: '보통', info: '2단 24장', w: 4, h: 4, layers: [place(4, 4, 0), place(3, 3, .5, [1.5, 1.5])], ships: 2, peeks: 2, mix: [2], glimpse: 2000, slip: [4, 9]},
  hard: {name: '어려움', info: '3단 38장', w: 4, h: 5, layers: [place(4, 5, 0), place(3, 4, .5), place(2, 3, 1)], ships: 6, peeks: 3, mix: [2, 2], glimpse: 2500, slip: [6, 14]}
};
// 숨은 그림. 출시 뒤 id 변경 금지(기록이 끊긴다)
const PICS = [
  {id: 'chick', tier: 'baby', name: '병아리 농장', src: "assets/sprites/card-16.jpg"},
  {id: 'bubble', tier: 'baby', name: '버블건 퐁퐁', src: "assets/sprites/card-17.jpg"},
  {id: 'slide', tier: 'baby', name: '무지개 미끄럼틀', src: "assets/sprites/card-18.jpg"},
  {id: 'mochi', tier: 'easy', name: '달나라 떡방아', src: "assets/sprites/card-01.jpg"},
  {id: 'candy', tier: 'easy', name: '별사탕 가게', src: "assets/sprites/card-02.jpg"},
  {id: 'carrot', tier: 'easy', name: '당근밭의 밤', src: "assets/sprites/card-03.jpg"},
  {id: 'picnic', tier: 'easy', name: '구름 위 소풍', src: "assets/sprites/card-04.jpg"},
  {id: 'umbrella', tier: 'easy', name: '비 오는 날 산책', src: "assets/sprites/card-13.jpg"},
  {id: 'berry', tier: 'easy', name: '딸기밭 나들이', src: "assets/sprites/card-19.jpg"},
  {id: 'train', tier: 'easy', name: '우주 기차', src: "assets/sprites/card-20.jpg"},
  {id: 'cake', tier: 'easy', name: '달콤 케이크 가게', src: "assets/sprites/card-21.jpg"},
  {id: 'spa', tier: 'normal', name: '오로라 온천', src: "assets/sprites/card-05.jpg"},
  {id: 'arcade', tier: 'normal', name: '달빛 오락실', src: "assets/sprites/card-06.jpg"},
  {id: 'camp', tier: 'normal', name: '별똥별 캠핑', src: "assets/sprites/card-07.jpg"},
  {id: 'fishing', tier: 'normal', name: '은하수 낚시', src: "assets/sprites/card-08.jpg"},
  {id: 'sea', tier: 'normal', name: '바닷속 조개 마을', src: "assets/sprites/card-14.jpg"},
  {id: 'maple', tier: 'normal', name: '단풍 숲 도토리', src: "assets/sprites/card-22.jpg"},
  {id: 'concert', tier: 'normal', name: '달밤 음악회', src: "assets/sprites/card-23.jpg"},
  {id: 'balloon', tier: 'normal', name: '열기구 여행', src: "assets/sprites/card-24.jpg"},
  {id: 'library', tier: 'hard', name: '마법사의 서재', src: "assets/sprites/card-09.jpg"},
  {id: 'snow', tier: 'hard', name: '눈 내리는 달 마을', src: "assets/sprites/card-10.jpg"},
  {id: 'park', tier: 'hard', name: '별빛 놀이공원', src: "assets/sprites/card-11.jpg"},
  {id: 'whale', tier: 'hard', name: '우주 고래 여행', src: "assets/sprites/card-12.jpg"},
  {id: 'market', tier: 'hard', name: '달빛 야시장', src: "assets/sprites/card-15.jpg"},
  {id: 'fleet', tier: 'hard', name: '우주선 총출동', src: "assets/sprites/card-25.jpg"},
  {id: 'garage', tier: 'hard', name: '우주선 정비소', src: "assets/sprites/card-26.jpg"},
  {id: 'meteor', tier: 'hard', name: '별똥별 작전', src: "assets/sprites/card-27.jpg"}
];
window.moonlightPictures = PICS; // 숨은그림찾기는 이 가운데 물건 자리가 있는 15장만 쓴다
// 카드 그림: assets/sprites/card-faces.webp 안의 순서(가로 8칸). 앞 6개가 우주선 토끼
const FACES = ['달토끼 우주선', '초록 우주선', '파란 우주선', '노란 로켓', '초승달 우주선', '분홍 우주선', '버블건 토끼', '화가 토끼',
  '번개 박쥐', '번개 구름', '불꽃 고슴도치', '초록 젤리', '분홍 해파리', '달팽이', '심술 초승달',
  '보라 나방', '별똥별', '보라 별', '떡', '당근', '별사탕 병', '우주 펭귄', '아기 고래',
  '아기 여우', '아기 고양이', '버섯', '선물 상자', '무지개', '딸기 케이크', '병아리', '보름달'];
const SHIPS = 6, FACE_COLS = 8, FACE_ROWS = 4, REST_EVERY = 3;
const TINTS = ['#ffe3ee', '#dff3ff', '#fff0c4', '#e3f7dc', '#ece2ff', '#ffe6d2'];
// 처음부터 돌기: 난이도마다 1번 그림부터 차례로 다시 한다. 별과 모은 그림은 지우지 않는다. 숨은그림찾기도 같이 쓴다
window.moonlightLaps = (saved, tiers, list, has) => {
  const laps = {};
  for (const t of tiers) if (Array.isArray(saved?.[t]?.ids)) laps[t] = {ids: list(t).map(p => p.id).filter(id => saved[t].ids.includes(id))};
  const full = t => list(t).every(p => has(t, p)), open = t => !!laps[t] && laps[t].ids.length < list(t).length; // open: 처음부터 도는 중
  return {
    laps, full, open,
    next: t => open(t) ? list(t).find(p => !laps[t].ids.includes(p.id)) : list(t).find(p => !has(t, p)), // 다 했으면 undefined
    begin(t) { laps[t] = {ids: []}; return list(t)[0]; },
    mark(t, p) { if (!open(t)) return false; if (!laps[t].ids.includes(p.id)) laps[t].ids.push(p.id); return true; }, // 돌던 중이면 true
    count: t => (open(t) ? laps[t].ids.length : list(t).filter(p => has(t, p)).length) + '/' + list(t).length,
    any: () => tiers.some(t => list(t).some(p => has(t, p)))
  };
};
const KEY = 'moonlight-cards-v1';
const byTier = t => PICS.filter(p => p.tier === t);
const count = n => Number.isSafeInteger(n) && n >= 0 ? n : 0;

let saved;
try { saved = JSON.parse(localStorage.getItem(KEY)); } catch {}
const records = {tier: Object.hasOwn(TIERS, saved?.tier) ? saved.tier : 'easy', music: saved?.music !== false, effects: saved?.effects !== false,
  day: {date: String(saved?.day?.date || ''), n: count(saved?.day?.n)}, last: String(saved?.last || ''), done: {}};
for (const p of PICS) {
  const d = saved?.done?.[p.id];
  if (d && d.stars >= 1 && d.stars <= 3 && Number.isFinite(d.time) && d.time >= 0) records.done[p.id] = {stars: Math.floor(d.stars), time: d.time};
}
const laps = window.moonlightLaps(saved?.laps, Object.keys(TIERS), byTier, (t, p) => !!records.done[p.id]); records.laps = laps.laps;
function save() { try { localStorage.setItem(KEY, JSON.stringify(records)); } catch {} }

const ART = {sky: "assets/sprites/bg-sky.png", rabbit: "assets/sprites/card-rabbit.webp", faces: "assets/sprites/card-faces.webp"};
// 뒷면: 단마다 색만 다르고 달과 별 무늬는 같다
const back = (a, b) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 120' preserveAspectRatio='none'><rect width='100' height='120' rx='13' fill='#2a1240'/><rect x='3' y='3' width='94' height='114' rx='11' fill='#ffdc74'/><rect x='8' y='8' width='84' height='104' rx='8' fill='${a}'/><path d='M60 34a28 28 0 1 0 14 44a24 24 0 1 1-14-44z' fill='#ffdc74'/><path d='M67 42l3.5 9.500 9.500 3.500-9.500 3.500-3.500 9.500-3.500-9.500-9.500-3.500 9.500-3.500z' fill='#fff'/><path d='M20 15l2 5 5 2-5 2-2 5-2-5-5-2 5-2zM80 91l2 5 5 2-5 2-2 5-2-5-5-2 5-2zM80 15l2 5 5 2-5 2-2 5-2-5-5-2 5-2zM20 91l2 5 5 2-5 2-2 5-2-5-5-2 5-2z' fill='${b}'/></svg>`)}")`;
const style = document.createElement('style');
style.textContent = `
main:has(#mc-game:not([hidden])){width:100%;border-inline:0}
#mc-game,#mc-game *{box-sizing:border-box}
#mc-game [hidden],#mc-game[hidden]{display:none!important}
#mc-game{position:relative;height:100%;overflow:hidden;background:#170730 url("${ART.sky}") center top/cover no-repeat;color:#fff;font:750 16px/1.3 MoonJua,system-ui,sans-serif;word-break:keep-all;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
#mc-stage{position:relative;max-width:510px;height:100%;margin:auto;display:flex;flex-direction:column;gap:8px;padding:max(8px,env(safe-area-inset-top)) 10px max(10px,env(safe-area-inset-bottom))}
#mc-game .mc-top{height:38px;padding:0 12px;border:0;border-radius:22px;background:#4a2d78;box-shadow:inset 0 -3px #2c1850,inset 0 2px #7d5bb8;color:#fff;font:inherit;white-space:nowrap}
#mc-game .mc-top.round{width:38px;padding:0}
#mc-top{position:relative;display:flex;align-items:center;gap:6px}
#mc-pause{margin-left:auto}
#mc-stars{position:absolute;left:50%;top:0;height:38px;translate:-50% 0;display:flex;align-items:center;gap:5px}
#mc-stars i{font-style:normal;font-size:27px;line-height:1;translate:0 -3px;color:#ffdc74;text-shadow:0 2px 0 #7a4c12}
#mc-stars i.off{color:#56407c;text-shadow:none}
#mc-stars i.pop{animation:mc-star .7s}
@keyframes mc-star{0%{color:#fff;transform:scale(2.4)}40%{color:#ffb03a;transform:scale(1.8) rotate(14deg)}}
#mc-space{position:relative;isolation:isolate;flex:1;min-height:0;display:flex;align-items:center;justify-content:center}
#mc-board{position:relative;margin-bottom:22px;outline:none;touch-action:manipulation;background:#140a2c center/cover no-repeat;box-shadow:0 0 0 2px #4b230f,0 0 0 4px #ffe9a6,0 0 0 9px #e9a93c,0 0 0 11px #b86e22,0 0 0 13px #5a2d12,0 14px 26px 10px #0009;transition:box-shadow .5s}
#mc-board.framed{box-shadow:0 0 0 2px #4b230f,0 0 0 4px #ffe9a6,0 0 0 9px #e9a93c,0 0 0 11px #b86e22,0 0 0 13px #5a2d12,0 0 44px 20px #ffc54a88}
#mc-board>b{position:absolute;width:17px;height:17px;margin:-8.5px;rotate:45deg;background:#fff0b8;box-shadow:inset -3px -3px #d8902c,0 0 0 2px #5a2d12}
#mc-board>b:nth-of-type(1){left:-6px;top:-6px}#mc-board>b:nth-of-type(2){right:-6px;top:-6px}#mc-board>b:nth-of-type(3){left:-6px;bottom:-6px}#mc-board>b:nth-of-type(4){right:-6px;bottom:-6px}
#mc-tag{position:absolute;z-index:40;left:50%;top:calc(100% + 7px);translate:-50% 0;height:30px;padding:0 14px;display:flex;align-items:center;gap:9px;border-radius:5px;background:linear-gradient(#ffe7a0,#e2a03a);box-shadow:inset 0 0 0 2px #fff3c4,0 0 0 2px #5a2d12,0 5px 10px #0008;color:#3a1a08;font-size:16px;font-weight:900;white-space:nowrap;font-variant-numeric:tabular-nums}
#mc-left,#mc-time{font-size:14px;font-weight:800}
/* 맨 아래 단 자리마다 깔린 가림판: 그 자리의 짝을 맞춰야 걷히고 숨은 그림이 보인다 */
.mc-slot{position:absolute;z-index:0;background:#241043;transition:opacity .4s}
.mc-slot.off{opacity:0}
.mc-card{position:absolute;padding:0;border:0;background:none;perspective:600px;transition:filter .3s}
.mc-in{position:absolute;inset:1.5px;transform-style:preserve-3d;transition:transform .28s cubic-bezier(.3,.7,.3,1.15)}
.mc-in>*{position:absolute;inset:0;border-radius:13%/11%;backface-visibility:hidden;-webkit-backface-visibility:hidden}
.mc-back{background:center/100% 100% no-repeat}
.mc-card[data-z="0"] .mc-back{background-image:${back('#7a3fc4', '#c9a0f5')}}
.mc-card[data-z="1"] .mc-back{background-image:${back('#1f7fc0', '#9fdcff')}}
.mc-card[data-z="2"] .mc-back{background-image:${back('#cf3f86', '#ffb6d8')}}
/* 그림자는 filter로 주지 않는다: 3D가 납작해져 앞면이 안 보인다 */
.mc-card:not([data-z="0"]) .mc-back{box-shadow:0 5px 6px #000b}
.mc-face{transform:rotateY(180deg);display:grid;place-items:center;border:2px solid #2a1240;background:var(--tint) padding-box;box-shadow:inset 0 0 0 3px #fff8ea,0 5px 6px #0008}
.mc-face::after{content:'';width:80%;aspect-ratio:1;background:url("${ART.faces}") var(--at)/${FACE_COLS*100}% ${FACE_ROWS*100}% no-repeat}
.mc-card.open .mc-in{transform:rotateY(180deg)}
.mc-card.shut{filter:brightness(.45) saturate(.7)}
.mc-card.pick .mc-face{box-shadow:inset 0 0 0 4px #ffb52e}
.mc-card.free{animation:mc-free .55s}
.mc-card.deal{animation:mc-deal .4s var(--d,0ms) backwards}
.mc-card.miss{animation:mc-shake .35s}
.mc-card.hit{pointer-events:none;animation:mc-hit .55s forwards}
#mc-board:focus-visible .mc-card.cursor{outline:4px solid #fff;outline-offset:-2px;border-radius:12px}
@keyframes mc-deal{from{transform:translateY(-60vh) rotate(-25deg)}}
@keyframes mc-free{40%{transform:scale(1.1);filter:brightness(1.7)}}
@keyframes mc-hit{30%{transform:scale(1.32);filter:brightness(1.35) drop-shadow(0 0 16px #ffd36b);opacity:1}50%{transform:scale(1.25) rotate(4deg);filter:brightness(1.9) drop-shadow(0 0 22px #ffd36b);opacity:1}100%{transform:scale(.2) rotate(200deg);opacity:0}}
@keyframes mc-shake{20%,60%{transform:translateX(-6px)}40%,80%{transform:translateX(6px)}}
#mc-floor{position:relative;flex:none;height:136px}
#mc-rabbit{position:absolute;left:-6px;bottom:0;width:130px;height:130px;background:url("${ART.rabbit}") 0 0/300% 100% no-repeat}
#mc-rabbit.happy{background-position:50% 0;animation:mc-hop .45s 2}
#mc-rabbit.shock{background-position:100% 0;animation:mc-shake .35s}
@keyframes mc-hop{50%{transform:translateY(-16px)}}
#mc-msg{position:absolute;left:120px;right:0;bottom:70px;min-height:40px;padding:6px 12px;border-radius:14px;display:flex;align-items:center;justify-content:center;text-align:center;text-wrap:balance;font-size:15px;line-height:1.3;font-weight:800;background:#fff8ea;color:#3a1a52;box-shadow:0 4px 10px #0007}
#mc-msg:empty{visibility:hidden}
#mc-msg.gold{background:#ffdc74}
#mc-msg::before{content:'';position:absolute;left:-9px;bottom:13px;border:7px solid transparent;border-right-color:#fff8ea;border-left:0}
#mc-msg.gold::before{border-right-color:#ffdc74}
#mc-peek{position:absolute;right:0;bottom:4px;width:128px;height:56px;padding:0 0 4px;border:0;border-radius:12px;display:flex;align-items:center;justify-content:center;gap:7px;color:#fff;font:800 14px/1.25 MoonJua,system-ui,sans-serif;text-align:left;background:linear-gradient(#6b49a8,#4a2f7e);box-shadow:inset 0 -4px #2e1a52,inset 0 3px #9b7bd8,0 4px 10px #0008}
#mc-peek:active{transform:translateY(2px)}
#mc-peek svg{width:28px;height:28px;fill:#ffdc74}
#mc-peek b{display:block;color:#ffdc74}
#mc-peek:disabled{background:#33224f;box-shadow:inset 0 -4px #1d1033;color:#cbb9ea}
#mc-peek:disabled b{color:#cbb9ea}#mc-peek:disabled svg{fill:#8d78b8}
#mc-floor.end{height:108px}
#mc-floor.end #mc-rabbit{width:108px;height:108px}
#mc-floor.end #mc-msg{left:100px;bottom:38px}
#mc-big{position:absolute;left:50%;top:15%;z-index:9;pointer-events:none;white-space:nowrap;font-size:min(46px,11vw);font-weight:900;color:#ffe9a0;text-shadow:2px 0 #6b2a8a,-2px 0 #6b2a8a,0 2px #6b2a8a,0 -2px #6b2a8a,1.5px 1.5px #6b2a8a,-1.5px 1.5px #6b2a8a,1.5px -1.5px #6b2a8a,-1.5px -1.5px #6b2a8a,0 5px 0 #6b2a8a,2px 5px 0 #6b2a8a,-2px 5px 0 #6b2a8a,0 0 24px #ffd36b;animation:mc-big 2.2s both}
#mc-big.quick{top:10%;font-size:36px;animation-duration:.95s}
@keyframes mc-big{0%{transform:translate(-50%,-50%) scale(.2) rotate(-8deg);opacity:0}18%{transform:translate(-50%,-50%) scale(1.25) rotate(3deg);opacity:1}30%,84%{transform:translate(-50%,-50%);opacity:1}100%{transform:translate(-50%,-80%) scale(.85);opacity:0}}
#mc-flash{position:absolute;inset:0;z-index:8;pointer-events:none;background:radial-gradient(circle at 50% 45%,#fff6cf 0,#ffd36bcc 30%,#ffd36b00 72%);animation:mc-flash .6s ease-out both}
@keyframes mc-flash{0%{opacity:0}15%{opacity:.85}100%{opacity:0}}
#mc-fx{position:absolute;inset:0;width:100%;height:100%;z-index:7;pointer-events:none}
#mc-result{max-width:none;width:100%;padding:12px 10px 10px;text-align:center}
#mc-result h2{font-size:18px}
#mc-result p{margin:4px 0 10px;min-height:0;font-size:15px;font-weight:800;color:#fff}
#mc-rest{display:none;color:#ffdc74}
.mc-row{display:flex;gap:6px}
.mc-row button{flex:1;min-height:38px;padding:0 4px;font-weight:800}
#mc-ractions{gap:8px} /* 늘 [다음][다시 하기] 두 개, 같은 자리. 그림책과 나가기는 위쪽 단추 */
#mc-ractions button{flex:1 1 0}
.mc-pick{display:grid;grid-template-columns:minmax(0,1fr) 48px;gap:6px}
.mc-pick.solo{grid-template-columns:1fr} /* 아직 한 판도 안 했으면 ↻ 없이 */
#mc-game .mc-first{min-height:0;width:48px;height:48px;padding:0;border:2px solid #a687ca;border-radius:7px;display:grid;place-items:center;background:#4a2d78}
.mc-first svg{width:26px;height:26px;fill:#ffdc74}
#mc-tip{display:flex;align-items:center;justify-content:center;gap:6px;margin:12px 0 0;font-size:16px;font-weight:800;color:#fff}
#mc-tip svg{width:26px;height:26px;fill:#ffdc74}
@media(max-height:430px){#mc-diff .difficultyPanel{padding-top:8px;padding-bottom:8px}#mc-diff h2{margin:0 0 6px}#mc-diff .difficultyOptions{gap:5px}#mc-tip{margin-top:6px}} /* 가로로 눕힌 폰 */
#mc-game .primary{background:#ffe094;color:#241639;border-color:#ffe094}
#mc-overlay,#mc-diff,#mc-view{position:absolute;inset:0;z-index:12;overflow:auto;display:grid;place-items:center;padding:16px;background:#10071dd9}
#mc-card{width:min(100%,290px)}
#mc-message{white-space:pre-line}
#mc-actions{display:grid;grid-template-columns:1fr 1fr;gap:6px}
#mc-actions button{grid-column:1/-1;width:100%;min-height:40px;font-weight:800}
#mc-actions button.half{grid-column:auto}
#mc-diff .difficultyOptions .tile,#mc-diff .difficultyOptions .tile:first-child{display:flex;flex-direction:row;gap:9px;background:#8263ae;color:#fff}
#mc-diff .difficultyOptions .tile::before,#mc-diff .difficultyOptions .tile:first-child::before{background:#2b224d}
#mc-diff .difficultyOptions .tile.sel{background:#ffe1a0;color:#281a40}
#mc-diff .difficultyOptions .tile.sel::before{background:#d3a9f4}
#mc-diff small{font-size:14px;font-weight:800}
#mc-diff .mc-row{justify-content:center;gap:8px;margin-top:12px}
#mc-diff .mc-row button{flex:none;min-height:0;padding:4px 12px}
#mc-book{position:absolute;inset:0;z-index:11;overflow:auto;background:#170730 url("${ART.sky}") center top/cover no-repeat}
#mc-bookin{max-width:510px;margin:auto;padding:max(8px,env(safe-area-inset-top)) 12px calc(16px + env(safe-area-inset-bottom))}
#mc-booktop{display:flex;align-items:center;gap:8px}
#mc-booktop strong{font-size:20px;font-weight:900;color:#ffdc74}
#mc-bookin h3{margin:12px 0 4px;font-size:16px;font-weight:900;color:#fff}
.mc-shelf{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:4px}
.mc-pic{min-width:0;display:flex;flex-direction:column;align-items:center;gap:2px;padding:6px;border:0;background:none;color:#fff;font:800 14px/1.2 MoonJua,system-ui,sans-serif;text-shadow:0 1px 3px #170730,0 0 6px #170730}
.mc-pic .art{width:100%;aspect-ratio:2/3;margin-bottom:8px;display:grid;place-items:center;background:#1b0f36 center/cover no-repeat;box-shadow:0 0 0 2px #ffe9a6,0 0 0 5px #e9a93c,0 0 0 6px #5a2d12;font-size:32px;font-weight:900}
.mc-pic .art.q{color:#a58fd6;box-shadow:0 0 0 2px #7d6390,0 0 0 5px #523c6c,0 0 0 6px #241238}
.mc-pic em{font-style:normal;color:#ffdc74}
#mc-viewin{display:flex;flex-direction:column;align-items:center;gap:20px}
#mc-viewin img{display:block;max-width:min(100%,440px);max-height:calc(100dvh - 130px);box-shadow:0 0 0 2px #4b230f,0 0 0 4px #ffe9a6,0 0 0 9px #e9a93c,0 0 0 12px #5a2d12}
#mc-viewin .mc-row{width:min(100%,300px)}
@media(max-width:350px){#mc-stars{position:static;translate:none;margin:auto}#mc-stars i{font-size:23px}#mc-pause{margin-left:0}}
@media(max-height:700px){#mc-stage{gap:4px;padding-top:6px;padding-bottom:6px}#mc-floor{height:100px}#mc-floor.end{display:none}#mc-rest{display:block}#mc-rabbit{width:100px;height:100px}#mc-msg{left:92px;bottom:56px;font-size:14px;padding:4px 10px}#mc-peek{height:46px}}
@media(max-height:620px){#mc-floor{height:88px}#mc-rabbit{width:88px;height:88px}#mc-msg{left:82px;bottom:48px;min-height:36px}#mc-peek{height:42px}}
@media(max-height:460px) and (orientation:landscape){#mc-stars{position:static;translate:none;margin:auto}#mc-pause{margin-left:0}#mc-stage{display:grid;max-width:760px;grid-template-columns:300px minmax(0,1fr);grid-template-rows:auto minmax(0,1fr);column-gap:20px}#mc-stage>*{grid-column:1}#mc-space{grid-column:2!important;grid-row:1/-1}#mc-floor,#mc-result{grid-row:2;align-self:end}}
@media(prefers-reduced-motion:reduce){.mc-card,.mc-in,#mc-rabbit{animation-duration:.01s!important;animation-delay:0s!important;transition-duration:.01s!important}}
`;
document.head.append(style);

const shell = document.createElement('section');
shell.id = 'mc-game';
shell.hidden = true;
const AGAIN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4a8 8 0 1 1-7.700 5.800l2.400.700A5.500 5.500 0 1 0 12 6.500V10L6.500 5.300 12 .800z"/></svg>';
shell.innerHTML = `<div id="mc-stage"><div id="mc-top"><button id="mc-back" class="mc-top round" aria-label="오락실로">❮</button><button id="mc-bookopen" class="mc-top">그림책</button><span id="mc-stars" role="img"></span><button id="mc-pause" class="mc-top round" aria-label="일시정지">Ⅱ</button></div>
<div id="mc-space"><div id="mc-board" tabindex="0" role="group" aria-label="카드 판"></div></div>
<div id="mc-floor"><div id="mc-rabbit" aria-hidden="true"></div><div id="mc-msg" role="status"></div>
<button id="mc-peek"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5C6.500 5 2.700 9.300 1.500 12c1.200 2.700 5 7 10.500 7s9.300-4.300 10.500-7C21.300 9.300 17.500 5 12 5zm0 11.500a4.500 4.500 0 1 1 0-9 4.500 4.500 0 0 1 0 9zm0-2.200a2.300 2.300 0 1 0 0-4.600 2.300 2.300 0 0 0 0 4.600z"/></svg><span>살짝 보기<b id="mc-peeks"></b></span></button></div>
<div id="mc-result" class="panel" hidden><h2 id="mc-rtitle"></h2><p id="mc-rmsg"></p><div id="mc-ractions" class="mc-row"></div></div></div>
<div id="mc-book" hidden role="dialog" aria-modal="true" aria-labelledby="mc-booktitle"><div id="mc-bookin"><div id="mc-booktop"><button id="mc-bookback" class="mc-top round" aria-label="뒤로">❮</button><strong id="mc-booktitle"></strong></div><div id="mc-list"></div></div></div>
<div id="mc-view" hidden role="dialog" aria-modal="true" aria-label="그림 크게 보기"><div id="mc-viewin"><img id="mc-viewimg" alt=""><div id="mc-viewacts" class="mc-row"></div></div></div>
<div id="mc-diff" hidden role="dialog" aria-modal="true" aria-labelledby="mc-diff-title"><div class="difficultyPanel"><h2 id="mc-diff-title">난이도 선택</h2><div class="difficultyOptions">${Object.keys(TIERS).map(t => `<div class="mc-pick"><button class="tile" data-tier="${t}"></button><button class="mc-first" data-first="${t}" aria-label="${TIERS[t].name} 1번 그림부터 다시">${AGAIN}</button></div>`).join('')}</div><p id="mc-tip">${AGAIN}1번 그림부터 다시</p><div class="mc-row"><button data-go="book">그림책</button><button data-go="home">돌아가기</button></div></div></div>
<div id="mc-overlay" hidden><div id="mc-card" class="panel" role="dialog" aria-modal="true" aria-labelledby="mc-heading"><h2 id="mc-heading">일시정지</h2><p id="mc-message"></p><div id="mc-actions"></div></div></div>
<canvas id="mc-fx" aria-hidden="true"></canvas>`;
document.querySelector('main').append(shell);
const el = name => shell.querySelector('#mc-' + name);
const board = el('board'), space = el('space'), rabbit = el('rabbit');
const calm = matchMedia('(prefers-reduced-motion:reduce)');
let state = null, pending = [], clock = 0, bookFrom = 'diff';

/* ---------- 소리 ---------- */
const BGM_LIST = [["assets/audio/cards-hop.mp3", .14], ["assets/blocks/starlight-stage-mid.mp3", .14]]; // 깡충깡충(직접 지은 곡, 사용자가 고름), 별빛 놀이공원(블록 보통 곡). 판마다 번갈아
const bgms = typeof Audio === 'function' ? BGM_LIST.map(([src, volume]) => { const a = new Audio(src); a.volume = volume; a.preload = 'none'; return a; }) : [];
let bgmIndex = Math.floor(Math.random()*BGM_LIST.length), bgmGame = null, bgmRest = 0, audio, speaker = null;
bgms.forEach(a => a.addEventListener('ended', () => {
  clearTimeout(bgmRest);
  bgmRest = setTimeout(() => { bgmRest = 0; a.currentTime = 0; syncMusic(); }, 3000);
}));
function syncMusic() {
  const on = records.music && !shell.hidden && !document.hidden && playable();
  if (on && bgmGame !== state) {
    bgms[bgmIndex]?.pause(); bgmGame = state; clearTimeout(bgmRest); bgmRest = 0;
    bgmIndex = (bgmIndex + 1) % BGM_LIST.length;
    if (bgms[bgmIndex]?.readyState) bgms[bgmIndex].currentTime = 0;
  }
  const own = bgms[bgmIndex], a = window.moonlightMusic?.track('cards') || own; // 음악 상자에서 고른 곡이 있으면 그 곡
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
const sound = {
  flip(i) { const hz = SCALE[i % 5]; note(hz*.75, 0, .07, .13, 'triangle', hz*1.25); note(hz, .05, .14, .1); note(hz/2, .03, .14, .08, 'sine'); },
  match(n) { const base = SCALE[Math.min(4, n - 1)]; [1, 1.25, 1.5, 2].forEach((m, k) => { note(base*m, k*.06, k === 3 ? .45 : .18, .14); note(base*m/2, k*.06, .28, .08, 'sine'); }); if (n > 1) [2, 2.5].forEach((m, k) => note(base*m, .26 + k*.07, .3, .08)); },
  miss() { note(247, 0, .14, .1, 'triangle', 220); note(196, .12, .22, .1, 'triangle', 175); note(98, .12, .22, .07, 'sine'); },
  slip() { note(190, 0, .3, .26, 'triangle', 90); note(120, .02, .32, .18, 'sine', 65); },
  no() { note(175, 0, .09, .1); note(150, .08, .1, .09); },
  peek() { [392, 494, 587, 784].forEach((hz, k) => { note(hz, k*.06, .28, .1); note(hz/2, k*.06, .28, .05, 'sine'); }); },
  deal(n) { for (let k = 0; k < Math.min(9, n); k++) note(SCALE[k % 5]*(k > 4 ? 1.5 : 1)*.75, k*.06, .08, .07); },
  win() {
    [523, 659, 784, 698, 880, 784, 988, 1046].forEach((hz, k) => { const len = k === 7 ? 1.1 : .22; note(hz, k*.11, len, .13); note(hz/2, k*.11, len, .08, 'sine'); });
    [262, 330, 392, 523].forEach(hz => note(hz, .9, 1.4, .08));
  }
};

/* ---------- 빛 조각 ---------- */
const fx = el('fx'), ctx = fx.getContext('2d'), PART_COLORS = ['#ffe9a0', '#ffd36b', '#ff9fd6', '#7fd7ff', '#fff'];
let parts = [], fxFrame = 0;
function burst(x, y, number, speed, size, colors = PART_COLORS) {
  if (calm.matches || !ctx) return;
  for (let k = 0; k < number && parts.length < 240; k++) {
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
function center(node) {
  const a = node.getBoundingClientRect(), b = shell.getBoundingClientRect();
  return [a.left - b.left + a.width/2, a.top - b.top + a.height/2];
}
function big(text, quick) {
  el('big')?.remove();
  const n = document.createElement('div'); n.id = 'mc-big'; n.textContent = text; if (quick) n.className = 'quick'; shell.append(n);
  later(() => n.remove(), quick ? 1000 : 2300);
}

/* ---------- 판 ---------- */
function later(fn, ms) { const id = setTimeout(() => { pending = pending.filter(v => v !== id); fn(); }, ms); pending.push(id); return id; }
function cleanup() {
  clearInterval(clock); pending.forEach(clearTimeout); pending = []; parts = [];
  speaker?.disconnect(); speaker = null; // 예약해 둔 소리가 나간 뒤에 울리지 않게
  shell.querySelectorAll('#mc-flash,#mc-big').forEach(n => n.remove());
}
const closed = () => ['overlay', 'diff', 'book', 'view'].every(k => el(k).hidden);
function playable() { return !!state && state.phase === 'playing' && closed(); }
function elapsed() { return state.time + (state.since === null ? 0 : performance.now() - state.since); }
function format(ms) { const s = Math.floor(ms/1000); return [Math.floor(s/60), s % 60].map(v => String(v).padStart(2, '0')).join(':'); }
function showTime() { el('time').textContent = format(elapsed()); }
function freeze() { if (!state) return; state.time = elapsed(); state.since = null; clearInterval(clock); }
function runClock() { state.started = true; if (state.since === null) { state.since = performance.now(); clearInterval(clock); clock = setInterval(showTime, 250); } }
let sayTimer = 0, moodTimer = 0;
function say(text, gold, ms) {
  clearTimeout(sayTimer); el('msg').textContent = text; el('msg').classList.toggle('gold', !!gold);
  if (ms) sayTimer = setTimeout(() => { el('msg').textContent = ''; }, ms);
}
function mood(name, ms) {
  clearTimeout(moodTimer); rabbit.className = ''; void rabbit.offsetWidth; rabbit.className = name;
  if (ms) moodTimer = setTimeout(() => { rabbit.className = ''; }, ms);
}
function shuffle(list) { for (let k = list.length - 1; k > 0; k--) { const j = Math.floor(Math.random()*(k + 1)); [list[k], list[j]] = [list[j], list[k]]; } return list; }
function pickFaces(number, ships) {
  const crew = shuffle([...Array(SHIPS).keys()]).slice(0, ships), rest = shuffle(FACES.map((_, k) => k).filter(k => k >= SHIPS));
  return shuffle([...rest.slice(0, Math.max(0, number - crew.length)), ...crew]).slice(0, number);
}
const starsFor = (tier, slips) => slips <= TIERS[tier].slip[0] ? 3 : slips <= TIERS[tier].slip[1] ? 2 : 1;
const over = (c, card) => c.z > card.z && Math.abs(c.x - card.x) < 1 && Math.abs(c.y - card.y) < 1; // c가 card 위에 걸쳐 있나
function covered(card) { return state.cards.some(c => (!c.gone || c.leaving) && over(c, card)); }
function solvable(cards) { // 그림마다 두 장뿐이라, 열린 짝을 아무 순서로 치워도 결과가 같다 → 한 번만 풀어 보면 된다
  let left = cards;
  while (left.length) {
    const open = left.filter(a => !left.some(b => over(b, a))), pair = open.filter(a => open.some(b => b !== a && b.face === a.face));
    if (!pair.length) return false;
    left = left.filter(c => !pair.includes(c));
  }
  return true;
}
function deck(tier) {
  const total = tier.layers.reduce((s, l) => s + l.length, 0), faces = pickFaces(total/2, tier.ships);
  for (let t = 0; ; t++) {
    const pool = shuffle([...faces]), hands = tier.layers.map(() => []);
    if (t < 200) tier.mix.forEach((n, z) => { for (let k = 0; k < n; k++) { const f = pool.pop(); hands[z].push(f); hands[z + 1].push(f); } });
    tier.layers.forEach((spots, z) => { while (hands[z].length < spots.length) { const f = pool.pop(); hands[z].push(f, f); } shuffle(hands[z]); });
    const cards = tier.layers.flatMap((spots, z) => spots.map(([x, y], k) => ({x, y, z, face: hands[z][k], gone: false, seen: false, node: null})));
    if (solvable(cards)) return cards;
  }
}
const freeCards = () => state.cards.filter(c => !c.gone && !covered(c));

function begin(pic) {
  cleanup();
  const tier = TIERS[pic.tier], cards = deck(tier);
  state = {pic, tier: pic.tier, cards, first: null, wrong: null, wrongTimer: 0, lock: true, slips: 0, combo: 0, peeks: tier.peeks, left: cards.length/2, time: 0, since: null, phase: 'playing', cursor: null};
  records.tier = pic.tier; records.last = pic.id; save();
  board.className = ''; board.style.backgroundImage = 'none'; new Image().src = pic.src; // 카드가 다 깔린 뒤에 그림을 놓는다(미리 보이지 않게)
  const tag = document.createElement('div'); tag.id = 'mc-tag'; tag.innerHTML = '<span id="mc-level"></span><span id="mc-left"></span><span id="mc-time"></span>';
  board.replaceChildren(...[1, 2, 3, 4].map(() => document.createElement('b')), tag, ...cards.map((c, i) => {
    const n = c.node = document.createElement('button'); n.type = 'button'; n.tabIndex = -1; n.className = 'mc-card deal'; n.dataset.z = c.z; n.dataset.i = i;
    n.style.setProperty('--d', Math.min(800, i*28) + 'ms'); n.style.setProperty('--tint', TINTS[c.face % TINTS.length]);
    n.style.setProperty('--at', `${c.face % FACE_COLS/(FACE_COLS - 1)*100}% ${Math.floor(c.face/FACE_COLS)/(FACE_ROWS - 1)*100}%`);
    n.innerHTML = '<span class="mc-in"><span class="mc-back"></span><span class="mc-face"></span></span>'; return n;
  }));
  for (const c of cards) if (!c.z) { c.slot = document.createElement('div'); c.slot.className = 'mc-slot'; board.prepend(c.slot); }
  for (const k of ['overlay', 'diff', 'book', 'view', 'result']) el(k).hidden = true;
  el('stage').inert = false; el('floor').className = ''; el('peek').hidden = false; el('stars').hidden = false;
  el('level').textContent = tier.name + (laps.open(pic.tier) ? ` ${byTier(pic.tier).indexOf(pic) + 1}/${byTier(pic.tier).length}` : ''); mood(''); say('');
  showStars(); showLeft(); showPeeks(); showTime(); refresh(); layout(); board.focus({preventScroll: true});
}
function deal() { // 카드를 깔고 맨 위 단을 잠깐 보여 준다
  const game = state; sound.deal(game.cards.length); syncMusic();
  say('카드를 잘 봐 두세요!', true);
  later(() => {
    board.style.backgroundImage = `url("${game.pic.src}")`; game.cards.forEach(c => c.node.classList.remove('deal'));
    reveal(TIERS[game.tier].show || (game.tier === 'easy' ? 2600 : 2200), () => {
      const layered = TIERS[game.tier].layers.length > 1;
      say(layered ? '짝이 아래 단에 숨어 있기도 해요!' : '같은 그림 두 장을 찾아요!', layered, layered ? 6000 : 4000);
    });
  }, 1250);
}
function layout() {
  if (shell.hidden || !state) return;
  const {w, h} = TIERS[state.tier], trim = 15, most = w < 3 ? 150 : 112;
  const cw = Math.max(30, Math.floor(Math.min(most, (space.clientWidth - trim*2)/w, (space.clientHeight - trim*2 - 23)/h*5/6))), ch = Math.floor(cw*6/5);
  board.style.width = cw*w + 'px'; board.style.height = ch*h + 'px';
  for (const c of state.cards) if (c.slot) c.slot.style.cssText = `left:${c.x*cw}px;top:${c.y*ch}px;width:${cw}px;height:${ch}px`;
  for (const c of state.cards) c.node.style.cssText += `;left:${c.x*cw}px;top:${c.y*ch - c.z*3}px;width:${cw}px;height:${ch}px;z-index:${c.z*8 + 1}`;
}
new ResizeObserver(layout).observe(space);
function refresh() { // 새로 열린 카드를 돌려준다
  const fresh = [];
  for (const c of state.cards) {
    if (c.gone) continue;
    const shut = covered(c), was = c.node.classList.contains('shut');
    c.node.classList.toggle('shut', shut);
    if (was && !shut) { fresh.push(c); c.node.classList.remove('free'); void c.node.offsetWidth; c.node.classList.add('free'); }
    label(c);
  }
  return fresh;
}
function label(c) {
  const shut = c.node.classList.contains('shut'), open = c.node.classList.contains('open');
  c.node.setAttribute('aria-label', open ? FACES[c.face] : (shut ? '아래에 깔린 카드 ' : '카드 ') + (Math.floor(c.y) + 1) + '줄 ' + (Math.floor(c.x) + 1) + '번째');
}
function showStars(lost) {
  const n = starsFor(state.tier, state.slips);
  el('stars').innerHTML = [0, 1, 2].map(k => `<i class="${k < n ? '' : 'off'}${lost && k === n ? ' pop' : ''}">★</i>`).join('');
  el('stars').setAttribute('aria-label', '별 ' + n + '개');
}
function showLeft() { el('left').textContent = '남은 짝 ' + state.left; }
function showPeeks() { el('peeks').textContent = state.peeks + '번'; el('peek').disabled = !state.peeks; }
function turn(c, open) { c.node.classList.toggle('open', open); label(c); }

function reveal(ms, done) { // 열 수 있는 카드를 잠깐 보여 준다. 본 것으로 세지 않아서 실수가 늘지 않는다
  const game = state, list = freeCards().filter(c => c !== game.first);
  game.lock = true; list.forEach((c, k) => later(() => turn(c, true), k*25));
  list.forEach(c => { c.glimpse = false; });
  hold(ms + list.length*25, () => { list.forEach(c => turn(c, false)); later(() => { game.lock = false; done?.(); }, 260); });
}
function hold(ms, fn) { // 창을 열어 둔 동안에는 시간이 줄지 않는다
  let left = ms;
  const tick = () => { if (playable()) left -= 100; if (left > 0) later(tick, 100); else fn(); };
  later(tick, 100);
}
function glimpse(list) { // 위 카드가 사라져 새로 열린 카드를 잠깐 보여 준다. 그동안에도 누를 수 있다
  list.forEach(c => { c.glimpse = true; turn(c, true); });
  if (list.length) hold(TIERS[state.pic.tier].glimpse, () => list.forEach(c => { if (c.glimpse) { c.glimpse = false; turn(c, false); } }));
}
function peek() {
  if (!playable() || state.lock || !state.peeks) return;
  settle(); state.peeks--; showPeeks(); runClock(); sound.peek(); say('지금이에요, 잘 보세요!', true, 1800); reveal(state.tier === 'baby' || state.tier === 'easy' ? 1700 : 1500);
}
function settle() { // 틀려서 열려 있는 두 장을 바로 덮는다
  if (!state.wrong) return;
  clearTimeout(state.wrongTimer); state.wrong.forEach(c => { c.node.classList.remove('miss', 'pick'); turn(c, false); }); state.wrong = null;
}
function nudge(node) { node.animate([{transform: 'translateX(-4px)'}, {transform: 'translateX(4px)'}, {transform: 'none'}], 180); }
const CHEERS = ['짝을 찾았어요!', '맞았어요!', '잘 기억했어요!', '좋아요!'];
function flip(c) {
  if (!playable() || state.lock || c.gone) return;
  if (state.wrong) { const same = state.wrong.includes(c); settle(); if (same) return; }
  if (c === state.first) return;
  if (covered(c)) { nudge(c.node); sound.no(); say('위에 놓인 카드부터 열어요', false, 2200); return; }
  const first = state.first;
  c.glimpse = false; runClock(); turn(c, true); c.node.classList.add('pick'); state.cursor = c; showCursor(); sound.flip(c.face);
  if (!first) { state.first = c; return; }
  state.first = null;
  if (first.face === c.face) match(first, c); else miss(first, c);
}
function match(a, b) {
  const game = state; a.gone = b.gone = a.leaving = b.leaving = true; game.left--;
  const combo = ++game.combo, last = !game.left;
  if (last) { freeze(); game.phase = 'clearing'; } // 마지막 짝: 사라지는 동안 멈춤·시간이 끼어들지 않게
  later(() => {
    for (const c of [a, b]) {
      c.node.style.zIndex = 30; c.node.classList.add('hit'); const [x, y] = center(c.node);
      later(() => c.slot?.classList.add('off'), 160); later(() => burst(x, y, Math.min(34, 18 + combo*4), 8 + Math.min(4, combo), 26), 140);
    }
    sound.match(combo); showLeft(); mood('happy', 1000);
    if (combo > 1) { big(combo + '연속!', true); say(combo + '번 연속으로 맞았어요!', true, 1800); } else say(CHEERS[game.left % CHEERS.length], false, 1500);
    later(() => { a.leaving = b.leaving = false; a.node.remove(); b.node.remove(); glimpse(refresh()); if (last) win(); else if (Math.max(a.z, b.z) && game.cards.every(c => c.gone || c.z < Math.max(a.z, b.z))) say('한 단을 다 걷어 냈어요!', true, 2200); }, 520);
  }, 260);
}
function miss(a, b) {
  const game = state, mate = c => game.cards.find(m => m !== c && m.face === c.face);
  const buried = covered(mate(a)), known = !buried && (b.seen || mate(a).seen); // 이미 본 카드로 풀 수 있었는데 틀렸을 때만 실수. 짝이 아래에 깔려 있으면 실수가 아니다
  const before = starsFor(game.tier, game.slips);
  a.seen = b.seen = true; game.combo = 0; game.wrong = [a, b]; if (known) game.slips++;
  const lost = starsFor(game.tier, game.slips) < before;
  later(() => {
    if (game.wrong?.[0] !== a || game.wrong[1] !== b) return;
    a.node.classList.add('miss'); b.node.classList.add('miss');
  }, 280);
  later(() => {
    if (known) { sound.slip(); mood('shock', 1100); } else sound.miss();
    if (lost) { showStars(true); say('별이 하나 줄었어요. 천천히 떠올려 봐요', true, 2600); }
    else if (buried) say(FACES[a.face] + ' 짝은 아래에 숨어 있어요!', true, 2400);
    else say(known ? '아까 본 카드예요. 떠올려 봐요!' : '괜찮아요, 자리를 기억해 두세요', false, 2000);
  }, 280);
  game.wrongTimer = later(() => { if (state === game) settle(); }, 1250);
}

/* ---------- 완성 ---------- */
function win() {
  freeze(); state.phase = 'won'; showTime(); syncMusic(); say('');
  const {pic, tier} = state, time = Math.round(state.time), stars = starsFor(tier, state.slips), old = records.done[pic.id], bestTime = !!old && time < old.time;
  records.done[pic.id] = {stars: Math.max(stars, old?.stars || 0), time: Math.min(time, old?.time ?? Infinity)};
  const lap = laps.mark(tier, pic);
  const today = new Date().toDateString();
  if (records.day.date !== today) records.day = {date: today, n: 0};
  const rest = ++records.day.n % REST_EVERY === 0 ? `오늘 ${records.day.n}판 했어요! 쉬었다 할까요?` : '';
  save();
  board.classList.add('framed'); el('level').textContent = pic.name; el('left').textContent = ''; el('left').hidden = el('time').hidden = true;
  sound.win(); mood('happy'); big(pic.name + '!');
  if (!calm.matches) { const flash = document.createElement('div'); flash.id = 'mc-flash'; shell.append(flash); later(() => flash.remove(), 700); }
  const [x, y] = center(board);
  burst(x, y, 60, 11, 28); later(() => burst(x, y - 70, 40, 9, 24), 350); later(() => burst(x, y + 60, 40, 9, 24), 650);
  say(rest || '숨은 그림을 찾았어요!');
  later(() => {
    const total = Object.keys(records.done).length, own = byTier(tier), next = nextPic(tier), lapDone = lap && !laps.open(tier);
    const allDone = !old && total === PICS.length, tierDone = !old && own.every(p => records.done[p.id]);
    if (allDone || tierDone || lapDone) { const w = shell.clientWidth, h = shell.clientHeight; for (let k = 0; k < 6; k++) later(() => { burst(w*(.15 + Math.random()*.7), h*(.15 + Math.random()*.4), 40, 9, 26); sound.match(k % 5 + 1); }, k*380); }
    el('peek').hidden = true; el('floor').className = 'end'; el('result').hidden = false;
    el('rtitle').textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars) + ' ' + pic.name;
    el('rmsg').textContent = allDone ? `그림 ${total}장을 모두 모았어요! 정말 대단해요` : tierDone ? `${TIERS[tier].name} 그림을 모두 모았어요!` : lapDone ? `${TIERS[tier].name} 그림을 처음부터 끝까지 다 했어요!` : `⏱ ${format(time)}${bestTime ? ' 최단 기록!' : ''} · ${lap ? TIERS[tier].name + ' ' + laps.count(tier) : `모은 그림 ${total}/${PICS.length}`}`;
    if (rest) { const n = document.createElement('span'); n.id = 'mc-rest'; n.textContent = rest; el('rmsg').append(n); }
    buttons(el('ractions'), [next ? [next.tier !== tier ? TIERS[next.tier].name + ' 시작' : '다음 그림', () => play(next), true] : [TIERS[tier].name + ' 처음부터', () => play(laps.begin(tier)), true], ['다시 하기', () => play(pic)]]);
  }, 1900);
}
function nextPic(tier) { // 처음부터 도는 중이면 그 다음 그림 → 아직 못 찾은 그림 → 다음 난이도의 못 찾은 그림. 없으면 undefined
  if (laps.open(tier)) return laps.next(tier);
  const tiers = Object.keys(TIERS), t = tiers.slice(tiers.indexOf(tier)).find(t => !laps.full(t));
  return t && laps.next(t);
}
function buttons(box, list) {
  box.replaceChildren(...list.map(([text, fn, primary]) => {
    const b = document.createElement('button'); b.textContent = text; b.onclick = fn; if (primary) b.className = 'primary'; return b;
  }));
  (box.querySelector('.primary') || box.firstChild).focus({preventScroll: true});
}

/* ---------- 창: 일시정지, 난이도, 그림책 ---------- */
function pause() {
  if (!playable()) return;
  freeze(); el('stage').inert = true; el('overlay').hidden = false;
  el('message').textContent = matchMedia('(pointer:fine)').matches ? '방향키·WASD 이동 · Space 뒤집기\nH 살짝 보기 · Esc 계속' : '나가면 이 판은 처음부터 다시 해요.';
  const toggle = (key, name) => [name + ' ' + (records[key] ? '켬' : '끔'), e => { records[key] = !records[key]; save(); e.target.textContent = name + ' ' + (records[key] ? '켬' : '끔'); if (key === 'effects') sound.peek(); }];
  buttons(el('actions'), [['계속', resume, true], ['처음부터 다시', () => play(state.pic)], ['난이도 바꾸기', picker], toggle('music', '음악'), toggle('effects', '효과음'), ['오락실로', leave]]);
  for (const b of el('actions').children) b.classList.toggle('half', /^(음악|효과음)/.test(b.textContent));
  syncMusic();
}
function resume() {
  el('overlay').hidden = true; el('stage').inert = false;
  if (state.started) runClock();
  board.focus({preventScroll: true}); syncMusic();
}
function showTiers() { // 한 판이라도 했으면 몇 장째인지와 ↻(1번부터 다시)를 보여 준다
  const any = laps.any(); el('tip').hidden = !any;
  for (const b of shell.querySelectorAll('[data-tier]')) {
    const t = b.dataset.tier; b.innerHTML = `${TIERS[t].name}<small>${any ? laps.count(t) : TIERS[t].info}</small>`;
    b.classList.toggle('sel', t === records.tier); b.parentNode.classList.toggle('solo', !any); b.nextSibling.hidden = !any;
  }
}
function picker() {
  showTiers();
  freeze(); el('overlay').hidden = el('book').hidden = true; el('stage').inert = true; el('diff').hidden = false;
  shell.querySelector(`[data-tier="${records.tier}"]`).focus({preventScroll: true});
  syncMusic();
}
function play(pic) { begin(pic); deal(); }
el('diff').onclick = e => {
  const b = e.target.closest('button');
  if (b?.dataset.first) { const t = b.dataset.first; play(laps.begin(t)); return; }
  if (b?.dataset.tier) { const t = b.dataset.tier; play(laps.next(t) || laps.begin(t)); }
  else if (b?.dataset.go === 'book') openBook('diff'); else if (b?.dataset.go === 'home') leave();
};
function openBook(from) {
  if (from === 'play') { if (!playable()) return; freeze(); }
  bookFrom = from; el('diff').hidden = true; el('stage').inert = true; el('book').hidden = false;
  el('booktitle').textContent = `카드 그림책 ${Object.keys(records.done).length}/${PICS.length}`;
  el('list').replaceChildren(...Object.keys(TIERS).flatMap(t => {
    const head = document.createElement('h3'), shelf = document.createElement('div'); head.textContent = TIERS[t].name; shelf.className = 'mc-shelf';
    shelf.append(...byTier(t).map(p => {
      const b = document.createElement('button'), art = document.createElement('span'), mark = document.createElement('em'), d = records.done[p.id];
      b.className = 'mc-pic'; art.className = 'art' + (d ? '' : ' q'); if (d) art.style.backgroundImage = `url("${p.src}")`; else art.textContent = '?';
      mark.textContent = d ? '★'.repeat(d.stars) + '☆'.repeat(3 - d.stars) : '\u00a0';
      b.setAttribute('aria-label', d ? `${p.name}, 별 ${d.stars}개` : `${TIERS[t].name} 아직 못 찾은 그림`);
      b.append(art, mark); b.onclick = () => d ? view(p) : play(p); return b;
    }));
    return [head, shelf];
  }));
  el('book').scrollTop = 0; el('bookback').focus({preventScroll: true}); syncMusic();
}
function closeBook() {
  el('book').hidden = true;
  if (bookFrom === 'diff') { picker(); return; }
  el('stage').inert = false;
  if (bookFrom === 'play') resume(); else el('ractions').querySelector('button')?.focus({preventScroll: true});
}
function view(p) {
  el('viewimg').src = p.src; el('viewimg').alt = p.name; el('view').hidden = false; el('book').inert = true;
  buttons(el('viewacts'), [['닫기', closeView, true], ['다시 하기', () => { el('book').inert = false; play(p); }]]);
}
function closeView() { el('view').hidden = true; el('book').inert = false; el('bookback').focus({preventScroll: true}); }
function start() {
  document.getElementById('home').hidden = true; shell.hidden = false;
  begin(laps.next(records.tier) || byTier(records.tier)[0]); picker();
}
function leave() {
  cleanup(); shell.hidden = true; state = null; syncMusic();
  document.getElementById('home').hidden = false;
  window.moonlightArcade.refreshHomeRecords?.();
  document.querySelector('[data-game="cards"]')?.focus({preventScroll: true});
}

/* ---------- 누르기와 키보드 ---------- */
board.onclick = e => { const n = e.target.closest('.mc-card'); if (n && state) { flip(state.cards[n.dataset.i]); board.focus({preventScroll: true}); } };
function showCursor() { board.querySelector('.cursor')?.classList.remove('cursor'); state.cursor?.node.classList.add('cursor'); }
function move(dx, dy) {
  const list = freeCards(); if (!list.length) return;
  const at = state.cursor;
  if (!at) { state.cursor = list[0]; showCursor(); return; }
  let best = null, score = Infinity;
  for (const c of list) {
    const along = (c.x - at.x)*dx + (c.y - at.y)*dy, side = Math.abs((c.x - at.x)*dy) + Math.abs((c.y - at.y)*dx);
    if (c !== at && along > .1 && along + side*2.5 < score) { best = c; score = along + side*2.5; }
  }
  if (best || at.gone) { state.cursor = best || list[0]; showCursor(); }
}
shell.onkeydown = e => {
  if (!state) return;
  const key = e.key.toLowerCase();
  if (key === 'escape') {
    e.preventDefault(); if (e.repeat) return;
    if (!el('view').hidden) closeView(); else if (!el('book').hidden) closeBook(); else if (!el('diff').hidden) leave(); else if (!el('overlay').hidden) resume(); else if (state.phase === 'won') leave(); else pause();
    return;
  }
  if (!playable() || e.target !== board) return;
  const step = {arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0], arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1]}[key];
  if (step) { e.preventDefault(); move(...step); }
  else if (key === ' ' || key === 'enter') { e.preventDefault(); if (e.repeat) return; if (!state.cursor || state.cursor.gone) move(0, 1); else flip(state.cursor); }
  else if (key === 'h') { e.preventDefault(); if (!e.repeat) peek(); }
};
el('back').onclick = () => { if (state?.phase === 'clearing') return; if (playable() && state.cards.some(c => c.gone)) pause(); else leave(); }; // 하던 판이 있으면 먼저 묻는다
el('pause').onclick = pause; el('peek').onclick = peek;
el('bookopen').onclick = () => openBook(state.phase === 'playing' ? 'play' : 'result');
el('bookback').onclick = closeBook;
document.addEventListener('visibilitychange', () => { if (document.hidden && playable()) pause(); else syncMusic(); });
if (location.pathname.includes('/review/')) window.__mc = {state: () => state, records, PICS, play: id => play(PICS.find(p => p.id === id)), covered, flip, deck, TIERS, FACES};
window.moonlightArcade.register('cards', {start});
})();
