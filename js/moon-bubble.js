(() => {
'use strict';
// 달토끼 버블건 (2026-12-14): 한 화면 발판 판에서 버블 총으로 악당을 가두고, 몸으로 부딪쳐 터뜨리는 게임.
// 장르만 빌림 — 이름·캐릭터·판은 달빛 오락실 것. 색은 시안 A(보라 벽돌+금 테두리), 화면은 시안 B(판 가득+단추 겹침).
const COLS = 12, VR = 20; // VR = 한 화면에 보이는 줄 수
let ROWS = 20; // 지금 판의 줄 수 (탑 오르기 판은 60)
// 난이도 숫자는 이 표 한 곳에서만 (단위: 칸, 초)
const TUNE = {
  run: 6, gravity: 42, jump: 19, fall: 15, coyote: .08, jumpBuffer: .12,
  shotSpeed: 17, shotTime: .26, floatUp: 1.4, bubbleLife: 9, fireGap: .2, fireBuffer: .15, maxBubbles: 14,
  enemySpeed: 2.2, speedFirst: .85, speedLast: 1.4, angryMul: 1.7, lapMul: .2, stageMul: .025, trapTime: 7, trapTimeMin: 5, hurryBase: 40, hurryPer: 3, chaserAfter: 25, // 서둘러요 = 40초+악당 수×3초, 유령은 그 25초 뒤 (1.79)
  invuln: 2.2, lives: 3, candy: 500, candyMax: 16000, extraLife: 30000,
  orbSpeed: 5, shotR: .5, trapR: .8, letterGap: 9, specialGap: 12, itemAt: 12, itemLife: 12, maxLives: 5, fullLifeBonus: 10000, heartAt: 15 // 버블 크기: 사용자 선택 '키운 것' (2026-12-14)
};
// 대장은 3번만 (사용자 1.76): 8판 M, 20판 W, 30판 Q — 그림이 다 다름. 같은 대장 반복 없음
const KINDS = {
  G: {img: 'cloud', w: 1.3, h: .95, speed: 1, jump: .35},
  F: {img: 'hedgehog', w: 1.2, h: .95, speed: 1.6, jump: .5},
  B: {img: 'bat', w: 1.2, h: .9, speed: 1.15, fly: true},
  // 새 악당 (사용자 선택 2026-12-14: 단순한 모양 4종)
  J: {img: 'jelly', w: 1.1, h: .9, speed: .9, jump: .8, hop: true},                 // 통통 젤리: 계속 통통 튐
  N: {img: 'snail', w: 1.3, h: .9, speed: .45, jump: 0, shell: true, faceLeft: true}, // 달팽이 투구: 첫 거품은 껍데기가 막음
  S: {img: 'meteor', w: 1.1, h: .8, speed: 1.5, meteor: true, faceLeft: true},       // 꼬마 별똥별: 비스듬히 떨어지다 튕김
  Y: {img: 'jellyfish', w: 1.1, h: 1.1, speed: .7, float: true, drip: 3.2},          // 둥실 해파리: 위아래로 떠다니며 방울 떨어뜨림
  M: {img: 'midboss', w: 2.6, h: 1.5, speed: 1.1, boss: true, hp: 8, fly: 4.65, gap: 2.6, shot: 'spread3', color: '#ffcf3a', trapR: 1.35},
  W: {img: 'boss', w: 2.6, h: 2.6, speed: .9, boss: true, hp: 10, fly: 5.2, gap: 2.2, shot: 'drop', color: '#b78cff', trapR: 1.45},
  Z: {img: 'finalboss', w: 3, h: 2.2, speed: 1, boss: true, hp: 14, fly: 5.0, gap: 2.4, shot: 'final', color: '#ff7ab0', trapR: 1.6},
  Q: {img: 'finalboss', w: 3.3, h: 2.4, speed: 1.1, boss: true, hp: 22, fly: 5.1, gap: 1.9, shot: 'final', color: '#ff7ab0', trapR: 1.75}
};
const WORD = '달토끼버블건'; // 글자 거품 6개: 다 모으면 목숨 +1, 다음 판으로
const ITEMS = {
  shoe: {icon: '👟', name: '운동화: 빨라져요!', w: 18},
  range: {icon: '🍭', name: '막대사탕: 거품이 멀리 날아가요!', w: 18},
  rapid: {icon: '🍬', name: '알사탕: 거품을 빨리 쏴요!', w: 18},
  book: {icon: '🎆', name: '무지개 폭죽: 악당이 모두 터져요!', w: 13},
  potion: {icon: '🧪', name: '보너스 물약: 별사탕 비!', w: 11},
  umbrella: {icon: '☂️', name: '우산: 3판 건너뛰기!', w: 7}
};
const isBossStage = i => /[MWZQ]/.test(LEVELS[i].join(''));
// 10판마다 바뀌는 맵 색 (사용자 요청 2026-12-14): 1~10 보라 밤 · 11~20 푸른 바다 밤 · 21~30 노을 성
const THEMES = [
  {sky: ['#0b0418', '#170c30'], brick: '#4a2f7e', light: '#6b49a8', dark: '#2e1a52', edge: '#ffdc74'},
  {sky: ['#03121c', '#0a2c3c'], brick: '#1f5f80', light: '#3f94b8', dark: '#113a52', edge: '#9ff0e0'},
  {sky: ['#16050d', '#3a0f22'], brick: '#8a3448', light: '#c25a6a', dark: '#561a2c', edge: '#ffd36b'}
];
const themeOf = s => THEMES[s.practice ? 0 : Math.floor(s.index/10) % THEMES.length];
const WINDS = [0, 0, 1, -1, 0, -1, 1, 1, -1, 0];
const L = s => s.trim().split(/\s+/);
const LEVELS = [ // 30판 (2026-12-14 새로 짬): 판마다 다른 모양, 대장은 8·20·30판, 5·10·15·25판은 화면 3개 높이 탑 오르기 (꼭대기 O = 달)
L(`####....#### #..........# #..........# #....G.....# #...####...# #..........# #........J.# ####....#### #..........# #.....J....# #..######..# #..........# #........G.# ####....#### #..........# #..........# #...####...# #..........# #.P........# ####....####`),
L(`####....#### #..........# #..........# #..#....#..# #..#..J.#..# #.########.# #..........# #..........# #.........G# ###..##..### #..........# #......J...# #..##..##..# #..........# #..........# #.G......G.# ####.##.#### #..........# #.P........# ####....####`),
L(`####....#### #..........# #..........# #.N........# ###..##.##.# #..........# #..........# #...G..J...# #..##.###..# #..........# #F.........# ###..##..### #..........# #..........# #...J..G...# #.###..###.# #..........# #..........# #.P........# ####....####`),
L(`####....#### #..........# #..........# #..........# #..F....F..# #..........# #.##....##.# #..........# #..........# ##........## #.#......#.# #..#.JN.#..# #...####...# #..........# #..........# #.G......G.# ####....#### #..........# #.P........# ####....####`),
L(`####....#### #..........# #....O.....# #...####...# #...###....# #..........# #..........# #......##### #..........# #........Y.# #...###....# #..........# #..........# ####.......# #..........# #........S.# #...###....# #..........# #..........# #......##### #..........# #..........# #...###....# #..........# #F.........# ####.......# #..........# #..........# #...###....# #..........# #..........# #......##### #..........# #...N......# #...###....# #..........# #..........# ####.......# #..........# #...G......# #...###....# #..........# #..........# #......##### #..........# #..........# #...###....# #..........# #J.........# ####.......# #..........# #..........# #...###....# #..........# #..........# #......##### #..........# #..........# #.P........# ############`),
L(`####....#### #..........# #.....###..# #...##.....# #..#....J..# #.#.....#### #.#........# ##...G.....# ##..####...# ##.........# #.#......Y.# #.#..G.....# #..#..####.# #...##..J..# #.....###### #..........# #....F..F..# #...###.#### #.P........# ####....####`),
L(`####....#### #..........# #..........# #.....J....# #....##....# #..........# #......G...# #...####...# #..........# #.Y......S.# #..######..# #..........# #.N......N.# ###.####.### #..........# #..........# #...F..F...# #..######..# #.P........# ####....####`),
L(`####....#### #..........# #..........# #..........# #.....M....# #..........# #.##....##.# #..........# ##........## ###......### ####.JJ.#### #...####...# #..........# #..........# #.G......N.# ###......### ####....#### #..........# #.P........# ####....####`),
L(`####....#### #..........# #..........# #.S......J.# #.......#### #..........# #....G.....# #...###....# #..........# #.J........# ####.......# #..........# #....N.....# #...###....# #..........# #.......YF.# #......##### #..........# #.P........# ####....####`),
L(`####....#### #..........# #....O.....# #...####...# ####.##.#### #.#..#...#.# #.#......#.# #.#..#...#.# #.#......#Y# #.#..#...#.# #.#......#.# #.#..#...#.# #.#......#.# ####.##.#### #.#......#S# #.#..#...#.# #.#......#.# #.#..#...#.# #.#......#.# #.#..#...#.# #.#..F...#.# #.#..#...#.# ####.##.#### #.#..#...#.# #.#......#.# #.#..#...#.# #.#..J...#.# #.#..#...#.# #.#......#.# #.#..#...#.# #.#......#.# ####.##.#### #.#..N...#.# #.#..#...#.# #.#......#.# #.#..#...#.# #.#......#.# #.#..#...#.# #.#..G...#.# #.#..#...#.# ####.##.#### #.#..#...#.# #.#......#.# #.#..#...#.# #.#..N...#.# #.#..#...#.# #.#......#.# #.#..#...#.# #.#......#.# ####.##.#### #.#..J...#.# #.#..#...#.# #.#......#.# #.#..#...#.# #.#......#.# #.#..#...#.# #.#......#.# #..........# #.P........# ############`),
L(`####....#### #..........# #..F....F..# #.##....##.# ##..#..#..## ##...##...## ##.Y....S.## #.#..JJ..#.# #..#.##.#..# #...#..#...# #....##....# #..........# #.G......G.# ####....#### #..........# #....N.....# #..######..# #..........# #.P........# ####....####`),
L(`####....#### #..........# #..........# #..........# #.F..SY..F.# #..........# #.##....##.# #..........# #..........# #.##....##.# ##..#..#..## ##..#..#..## #..........# #...J..N...# #..######..# #..........# #..G....G..# #..##..##..# #.P........# ####....####`),
L(`####....#### #..........# #..........# #....G...J.# ###.####.### #.#..#...#.# #..........# #.##....##.# #..........# #.Y.##..S..# #..........# #.N..F...N.# #.########.# #..#..#..#.# #..........# #....##....# #J..G..J...# ##..#..#...# #.P........# ####....####`),
L(`####....#### #..........# #G........G# ###......### #..#....#..# #...#..#...# #...J..J...# #...#..#...# #..#.S..#Y.# ###......### #..........# #..........# #...N..F...# #.########.# #..........# #..........# #..J....J..# #..##..##..# #.P........# ####....####`),
L(`####....#### #..........# #....O.....# #...####...# #......##..# #..........# #..........# #.##.......# #..........# #.Y........# #.....##...# #..........# #..........# #........### #..........# #.........S# #....##....# #..........# #..........# ###........# #..........# #..........# #......##..# #..........# #..F.......# #.##.......# #..........# #..........# #.....##...# #..........# #..........# #........### #..........# #....N.....# #....##....# #..........# #..........# ###........# #..........# #.......G..# #......##..# #..........# #..........# #.##.......# #..........# #..........# #.....##...# #..........# #........J.# #........### #..........# #..........# #....##....# #..........# #..........# ###........# #..........# #..........# #.P........# ############`),
L(`####....#### #..........# #..........# #..........# #.YF.S..FY.# #..........# #.##....##.# #..........# #..........# ###......### #....##....# #...####...# #..........# #.J......J.# ####....#### #..........# #....NN....# #...####...# #.P........# ####....####`),
L(`####....#### #..........# #.G....F...# ####...#...# ##.....#...# ##.....###.# ####...#...# #..J...N...# #.#######..# #...S...#..# #.#######..# #...J.Y....# #.#######..# #..........# #..........# #.N......F.# ###.####.### #..........# #.P........# ####....####`),
L(`####....#### #..........# #..........# #.###..###.# #.#J#..#G#.# #.###..###.# #..........# #...Y...F..# #####..##### #..........# #...###....# #...#N#..S.# #...###....# #..........# #.F......J.# ####....#### #..........# #....##....# #.P........# ####....####`),
L(`####....#### #..........# #..........# #.J..G...J.# ####.###.### #.#...#...## #.#...#...## ###.S.##..## #.#...#.Y.## #.#...#...## ####.###.### #..........# #.N...F..N.# #.#...#..#.# #.#...#..#.# #.#...#..#.# ####.###.### #..........# #.P........# ####....####`),
L(`####....#### #..........# #..........# #..........# #....W.....# #..........# #.##....##.# #..........# #..........# #J..N..J...# ##..#..#..## ############ #..........# #.##....##.# #.S......Y.# #...F..F...# #..######..# #..........# #.P........# ####....####`),
L(`####....#### #..........# #..F..J....# #.#######..# #.#.S....Y.# #.#######..# #.#..N.....# #.#######..# #....J.....# #....#.....# ##########.# #..........# #..........# #.G.....G..# ####...##### #..........# #..........# #...####...# #.P........# ####....####`),
L(`####....#### #.....J....# #.....#.#..# #......#...# #.....###..# #....####..# #....###...# #...###....# #...##..Y..# #S.##.G....# #..#..###..# #.#........# #..........# #....F..N..# #...######.# #..........# #J.........# ###.....##.# #.P........# ####....####`),
L(`####....#### #..........# #..G..J....# #########..# #..N....#..# #.#####.#..# #.#Y..#.#..# #.#.#F#.#..# #.#.###.#..# #.#J....#..# #.#######..# #..........# #........F.# #......##### #..........# #..........# #..J....G..# #..##...#### #.P........# ####....####`),
L(`####....#### #..........# #..........# #..........# #.YF.S.F.Y.# #..........# #.##....##.# #..........# #..........# ##.#.#.#.#.# #.#.#.#.#.## #..........# #..........# #.G..JJ..G.# ###.####.### #..........# #..N....N..# #..##..##..# #.P........# ####....####`),
L(`####....#### #..........# #....O.....# #...####...# #.##....##.# #..........# #..........# #....Y.....# #####..##### #..........# #..........# #..........# #...####...# #..........# #..........# #......S...# #.##....##.# #..........# #..........# #..........# #####..##### #..........# #..........# #....F.....# #...####...# #..........# #..........# #..........# #.##....##.# #..........# #..........# #........N.# #####..##### #..........# #..........# #..........# #...####...# #..........# #..........# #........G.# #.##....##.# #..........# #..........# #..........# #####..##### #..........# #..........# #...J......# #...####...# #..........# #..........# #..........# #.##....##.# #..........# #..........# #..........# #####..##### #..........# #.P........# ############`),
L(`####....#### #..........# #.J...N....# ####.###.#.# #..#...#.#.# #..#...#.#.# #S.#...#.#Y# ####.....#.# #........#.# #......##..# #.G..F.....# #######....# #..........# #......N.J.# #.....###### #..........# #..F.......# #..###..##.# #.P........# ####....####`),
L(`####....#### #..........# #.S..GG..Y.# #....##....# #...#..#...# #..#....#..# #.#..JJ..#.# ##..####..## #.#......#.# #..#....#..# #...#..#...# #....##....# #..........# #.N......N.# ###..##..### #..........# #....FF....# #...####...# #.P........# ####....####`),
L(`####....#### #..........# #..........# #..........# #.YF.S.SFY.# #..........# #.##....##.# #..........# #..........# #...J..###.# #..###.....# #.......N..# #......###.# #...F......# #..###.....# #..........# #..J....J..# #..##...#### #.P........# ####....####`),
L(`####....#### #..........# #..G...G...# ##.#.#.#.#.# ############ #..........# #.S..Y...S.# #...##.....# #..F...F...# ##.#.#.#.#.# ############ #..........# #..N....N..# #.##.##.##.# #..........# #J...J....J# ###..##..### #..........# #.P........# ####....####`),
L(`####....#### #..........# #..........# #..........# #.....Q....# #..........# #.##....##.# #..........# #..........# #..........# #...####...# #...#..#...# #.B......B.# ####....#### #..........# #..J....J..# #.###..###.# #..........# #.P........# ####....####`)
];
const PRACTICE = L(`############ #..........# #..........# #..........# #..........# #..........# #..........# #..........# #..........# #..........#
   #..........# #..........# #..........# #..........# #..........# #..........# ###......### #..........# #.P.....G..# ############`);

const KEY = 'moonlight-bubble-v1';
let saved;
try { saved = JSON.parse(localStorage.getItem(KEY)); } catch {}
const count = n => Number.isSafeInteger(n) && n >= 0 ? n : 0;
const rec = {bestScore: count(saved?.bestScore), bestStage: count(saved?.bestStage), plays: count(saved?.plays), learned: saved?.learned === true};
function save() { try { localStorage.setItem(KEY, JSON.stringify(rec)); } catch {} }

const IMG = {};
for (const [name, src] of [['rabbit', "assets/sprites/bubble-rabbit.png"], ['cloud', "assets/sprites/bubble-cloud.png"],
  ['hedgehog', "assets/sprites/bubble-hedgehog.png"], ['bat', "assets/sprites/bubble-bat.png"], ['boss', "assets/sprites/bubble-boss.png"],
  ['midboss', "assets/sprites/mid-boss.png"], ['finalboss', "assets/sprites/final-boss.png"],
  ['jelly', "assets/sprites/bubble-jelly.png"], ['snail', "assets/sprites/bubble-snail.png"], ['meteor', "assets/sprites/bubble-meteor.png"],
  ['jellyfish', "assets/sprites/bubble-jellyfish.png"], ['sp-thunder', "assets/sprites/bubble-sp-thunder.png"],
  ['sp-water', "assets/sprites/bubble-sp-water.png"], ['sp-star', "assets/sprites/bubble-sp-star.png"], ['chaser', "assets/sprites/bubble-chaser.png"], ['moves', "assets/sprites/bubble-rabbit-moves.png"]]) {
  const img = new Image(); img.src = src; IMG[name] = img;
}
const ready = img => img && img.complete && img.naturalWidth > 0;
const tinted = new Map();
function tint(name, color) { // 화난 악당: 붉은 빛을 덮은 그림 (한 번만 만들어 둠)
  const key = name + color, img = IMG[name];
  if (tinted.has(key)) return tinted.get(key);
  if (!ready(img)) return img;
  const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
  const q = c.getContext('2d'); q.drawImage(img, 0, 0);
  q.globalCompositeOperation = 'source-atop'; q.fillStyle = color; q.fillRect(0, 0, c.width, c.height);
  tinted.set(key, c); return c;
}

const style = document.createElement('style');
style.textContent = `
#bub-game,#bub-game *{box-sizing:border-box}
#bub-game[hidden],#bub-game [hidden]{display:none!important}
main:has(>#bub-game:not([hidden])){width:100vw;border-inline:0}
#bub-game,#bub-game *{-webkit-tap-highlight-color:transparent}#bub-pad button:focus,#bub-pad button:focus-visible,#bub-move:focus{outline:none}
#bub-game{position:relative;height:100%;overflow:hidden;background:#140a2a;color:#fff;font:750 16px/1.3 MoonJua,system-ui,sans-serif;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
#bub-canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
#bub-hud{position:absolute;left:8px;right:8px;top:max(8px,env(safe-area-inset-top));display:flex;gap:5px;align-items:center;z-index:3}
#bub-game button{font:inherit;color:#fff;cursor:pointer}
#bub-hud button{flex:none;width:36px;height:36px;padding:0;border-radius:18px;border:2px solid #b994f0;background:#3c2560}
#bub-hud .bub-pill{height:32px;padding:0 9px;border-radius:16px;background:#1d0e3ad9;border:2px solid #8a64c8;font-size:14px;display:flex;align-items:center;gap:4px;white-space:nowrap;font-variant-numeric:tabular-nums}
#bub-hud b,#bub-game .panel b{color:#ffdc74}
#bub-hud i{font-style:normal}.bub-narrow #bub-hud{left:4px;right:4px;gap:3px}.bub-narrow #bub-hud button{width:32px;height:32px}.bub-narrow #bub-hud .bub-pill{padding:0 6px}.bub-narrow .bub-lb{display:none}
#bub-pause{margin-left:auto}
#bub-rec{pointer-events:none;position:absolute;left:50%;transform:translateX(-50%);bottom:calc(max(4px,env(safe-area-inset-bottom)) + 26px);z-index:3;height:26px;padding:0 12px;border-radius:13px;background:#1d0e3ad9;border:2px solid #6b4aa3;font-size:14px;display:flex;align-items:center;gap:4px;white-space:nowrap;font-variant-numeric:tabular-nums;pointer-events:none}
#bub-rec b{color:#ffdc74}
#bub-word{position:absolute;left:50%;transform:translateX(-50%);top:calc(max(8px,env(safe-area-inset-top)) + 42px);z-index:3;display:flex;gap:4px;pointer-events:none}
#bub-word span{width:28px;height:28px;border-radius:14px;display:grid;place-items:center;font:900 15px/1 MoonJua,system-ui,sans-serif;background:#1d0e3ad9;border:2px solid #6b4aa3;color:#b79ae8}
#bub-word span.got{background:linear-gradient(135deg,#ff9fd6,#ffe094 50%,#7fd7ff);color:#2a1240;border-color:#fff6cf}
#bub-rec.new{border-color:#ffdc74;box-shadow:0 0 10px #ffd36b80}
#bub-pad #bub-fire svg{display:block;margin:auto;width:calc(56px*var(--k,1));height:calc(44px*var(--k,1));pointer-events:none}
#bub-pad{position:absolute;left:0;right:0;bottom:0;height:var(--ctrl,184px);z-index:3;padding-bottom:max(6px,env(safe-area-inset-bottom))}
#bub-pad button{position:absolute;border-radius:50%;border:3px solid #d8c4ff;background:#3c2560b8;font-weight:900;font-size:16px;padding:0;touch-action:none;box-shadow:0 4px 10px #0007}
#bub-pad button::after{content:'';position:absolute;inset:-12px;border-radius:50%}
#bub-pad button.on{transform:scale(.92);background:#6b49a8;border-color:#fff}
#bub-move{position:absolute;left:0;top:0;bottom:0;width:calc(100% - 198px*var(--k,1));touch-action:none;z-index:1}
#bub-stick{position:absolute;left:var(--sx,calc(78px*var(--k,1)));top:var(--sy,59px);width:calc(112px*var(--k,1));height:calc(112px*var(--k,1));transform:translate(-50%,-50%);border-radius:50%;border:3px solid transparent;background:transparent;pointer-events:none}#bub-move.held #bub-stick{border-color:#ffffff70;background:#00000045}
#bub-stick span{position:absolute;top:50%;transform:translateY(-50%);font-size:20px;font-weight:900;color:#fff}#bub-left{left:2px}#bub-right{right:2px}#bub-move.held #bub-stick span{opacity:0}#bub-stick span.bub-target{animation:bub-arrow .6s ease-in-out infinite alternate}@keyframes bub-arrow{to{color:#ffe094;transform:translateY(-50%) scale(1.35)}}
#bub-knob{position:absolute;left:50%;top:50%;width:calc(48px*var(--k,1));height:calc(48px*var(--k,1));margin:calc(-24px*var(--k,1)) 0 0 calc(-24px*var(--k,1));border-radius:50%;background:#ffe094;box-shadow:0 0 14px #ffd36b90;transform:translateX(var(--kx,0px))}
#bub-dock{position:absolute;right:calc(6px*var(--k,1));top:calc(22px - 12px*var(--k,1));width:calc(192px*var(--k,1));height:calc(106px*var(--k,1));border-radius:calc(53px*var(--k,1));background:#1d0e3ae0;border:3px solid #8a64c8;box-sizing:border-box;box-shadow:0 4px 12px #0008;pointer-events:none}@media (max-height:700px){#bub-dock{top:calc(14px - 12px*var(--k,1))}}@media (max-height:700px) and (pointer:coarse){#bub-rec{bottom:max(4px,env(safe-area-inset-bottom))}}#bub-pad #bub-jump{right:calc(16px*var(--k,1));top:22px;width:calc(82px*var(--k,1));height:calc(82px*var(--k,1));background:#cdb0ff;border-color:#f3ebff;box-shadow:0 0 16px #cdb0ff70}#bub-pad #bub-jump svg{display:block;margin:auto;width:calc(46px*var(--k,1));height:calc(46px*var(--k,1));pointer-events:none}#bub-pad #bub-jump.on{background:#e4d4ff;border-color:#fff}
#bub-pad #bub-fire{right:calc(104px*var(--k,1));top:22px;width:calc(82px*var(--k,1));height:calc(82px*var(--k,1));background:#ffe094!important;color:#2a1240;font-size:17px;border-color:#fff6cf!important;box-shadow:0 0 16px #ffd36b90!important}
#bub-fire.on{background:#fff2c0!important}
#bub-keys{position:absolute;left:0;right:0;bottom:max(4px,env(safe-area-inset-bottom));text-align:center;font-size:14px;color:#e9dcff;pointer-events:none}
@media (pointer:coarse){#bub-keys{display:none}}
@media (max-height:700px){#bub-game{--ctrl:140px;--sy:52px}#bub-pad #bub-jump,#bub-pad #bub-fire{top:14px}}
#bub-guide{position:absolute;left:10px;right:10px;top:84px;z-index:4;width:auto;box-sizing:border-box;max-width:none;padding:8px 10px;text-align:left;font:800 16px/1.4 MoonJua,system-ui,sans-serif;display:flow-root}
#bub-game #bub-skip{float:right;margin:0 0 3px 6px;font-size:14px;padding:0 10px;height:32px;border-radius:16px;border:2px solid #b994f0;background:#3c2560}
#bub-game #bub-pad button.bub-target{animation:bub-pulse .8s ease-in-out infinite alternate}
@keyframes bub-pulse{from{box-shadow:0 0 0 3px #ffdc74}to{box-shadow:0 0 0 6px #ffdc74,0 0 22px 6px #ffd36b}}
#bub-result{position:absolute;left:8px;right:8px;bottom:max(8px,env(safe-area-inset-bottom));z-index:5;max-width:none;width:auto;padding:12px 10px 10px;display:flex;flex-wrap:wrap;justify-content:center;align-items:baseline;gap:10px}
#bub-result h2{font-size:18px;margin:0}
#bub-result p{margin:0;min-height:0;font-size:14px;font-weight:700}
#bub-rrec{flex-basis:100%;margin:-6px 0 0!important;font-weight:800!important;color:#e8dcff!important;text-align:center}
#bub-ractions,#bub-actions{display:flex;gap:6px;flex-basis:100%}
#bub-actions{flex-direction:column}
#bub-ractions button,#bub-actions button{flex:1;margin:0;min-height:38px;padding:0 8px;border-radius:19px;border:2px solid #b994f0;background:#3c2560;font-weight:800}
#bub-game button.primary{background:#ffe094;color:#241639;border-color:#ffe094}
#bub-overlay{position:absolute;inset:0;z-index:6;background:#10071dc9;display:grid;place-items:center;padding:16px}
#bub-card{width:min(100%,290px)}
#bub-card p{font-size:14px}
#bub-toast{position:absolute;left:50%;bottom:calc(var(--ctrl,184px) + 6px);transform:translateX(-50%);z-index:4;max-width:94%;width:max-content;padding:8px 14px;border-radius:18px;background:#2a1240;border:2px solid #ffdc74;font-size:15px;font-weight:800;text-align:center;box-shadow:0 6px 18px #000a;pointer-events:none;animation:bub-toast 1.8s both}
@keyframes bub-toast{0%{opacity:0;transform:translate(-50%,-8px)}10%,80%{opacity:1;transform:translate(-50%,0)}100%{opacity:0}}
#bub-flash{position:absolute;inset:0;z-index:2;pointer-events:none;background:radial-gradient(circle at 50% 45%,#fff6cf 0,#ffd36bcc 30%,#ffd36b00 70%);animation:bub-flash .6s ease-out both}
@keyframes bub-flash{0%{opacity:0}15%{opacity:.9}100%{opacity:0}}
#bub-big{position:absolute;left:50%;top:42%;z-index:4;pointer-events:none;white-space:nowrap;font:900 44px/1 MoonJua,'Malgun Gothic',system-ui,sans-serif;letter-spacing:-.07em;color:#ffe9a0;-webkit-text-stroke:5px #5a1f7a;paint-order:stroke fill;text-shadow:0 5px 0 #5a1f7a,0 0 26px #ffd36b;animation:bub-big 2s both}
#bub-big.finale{top:36%;font-size:54px !important;animation:bub-big-finale 6s both}
@keyframes bub-big-finale{0%{transform:translate(-50%,-50%) scale(.2) rotate(-8deg);opacity:0}8%{transform:translate(-50%,-50%) scale(1.3) rotate(3deg);opacity:1}14%{transform:translate(-50%,-50%) scale(1) rotate(0)}50%{transform:translate(-50%,-50%) scale(1.08)}90%{transform:translate(-50%,-50%) scale(1);opacity:1}100%{transform:translate(-50%,-80%) scale(.85);opacity:0}}
#bub-sub{position:absolute;left:50%;top:47%;z-index:4;pointer-events:none;transform:translateX(-50%);width:max-content;max-width:92%;padding:8px 16px;border-radius:18px;background:#2a1240;border:3px solid #ffdc74;box-shadow:0 0 22px #ffd36b88,0 6px 18px #000a;color:#fff;font-size:17px;font-weight:900;text-align:center;animation:bub-sub 6s both}
@keyframes bub-sub{0%,10%{opacity:0;transform:translate(-50%,12px)}18%,90%{opacity:1;transform:translate(-50%,0)}100%{opacity:0}}
#bub-flash.finale{animation-duration:.7s}
@keyframes bub-big{0%{transform:translate(-50%,-50%) scale(.2) rotate(-8deg);opacity:0}18%{transform:translate(-50%,-50%) scale(1.25) rotate(3deg);opacity:1}30%{transform:translate(-50%,-50%) scale(1) rotate(0)}80%{transform:translate(-50%,-50%) scale(1);opacity:1}100%{transform:translate(-50%,-80%) scale(.85);opacity:0}}
`;
document.head.append(style);
const shell = document.createElement('section');
shell.id = 'bub-game'; shell.hidden = true; shell.tabIndex = -1;
shell.innerHTML = `<canvas id="bub-canvas"></canvas>
<div id="bub-hud"><button id="bub-back" aria-label="오락실로">❮</button><span class="bub-pill">판 <b id="bub-stage">1</b></span><span class="bub-pill"><i class="bub-lb">점수 </i><b id="bub-score">0</b></span><span class="bub-pill">♥ <b id="bub-lives">3</b></span><button id="bub-pause" aria-label="일시정지">Ⅱ</button></div>
<div id="bub-word" aria-label="모은 글자">${[...WORD].map(c => '<span>' + c + '</span>').join('')}</div>
<div id="bub-guide" class="panel" hidden><button id="bub-skip">건너뛰기</button><span id="bub-instruction" aria-live="polite"></span></div>
<div id="bub-pad"><div id="bub-move" aria-label="좌우 이동: 누른 곳에서 좌우로 밀기"><div id="bub-stick"><span id="bub-left">◀</span><i id="bub-knob"></i><span id="bub-right">▶</span></div></div><div id="bub-dock"></div><button id="bub-fire" aria-label="버블 총 쏘기"><svg viewBox="0 0 56 44" width="56" height="44" aria-hidden="true"><circle cx="47" cy="9" r="6.5" fill="#bfe9ff" stroke="#3a1e5c" stroke-width="2.2"/><circle cx="45" cy="7" r="1.8" fill="#fff"/><circle cx="51" cy="22" r="4" fill="#bfe9ff" stroke="#3a1e5c" stroke-width="2"/><path d="M14 30 l-3 11 h9 l3-11z" fill="#8a5ad8" stroke="#3a1e5c" stroke-width="2.4" stroke-linejoin="round"/><rect x="4" y="15" width="30" height="16" rx="7" fill="#b48cf2" stroke="#3a1e5c" stroke-width="2.4"/><rect x="7" y="17" width="20" height="4" rx="2" fill="#e2d2ff"/><path d="M34 14 h6 l3 -2 v22 l-3 -2 h-6z" fill="#7ad1ff" stroke="#3a1e5c" stroke-width="2.4" stroke-linejoin="round"/><path d="M18 19.5 l1.6 3.3 3.6.4-2.7 2.4.8 3.5-3.3-1.8-3.3 1.8.8-3.5-2.7-2.4 3.6-.4z" fill="#ffcf3a" stroke="#3a1e5c" stroke-width="1.2" stroke-linejoin="round"/></svg></button><button id="bub-jump" aria-label="점프"><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M11 24 L24 11 L37 24" fill="none" stroke="#2a1240" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><path d="M11 38 L24 25 L37 38" fill="none" stroke="#2a1240" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" opacity=".55"/></svg></button><div id="bub-rec">최고 점수 <b id="bub-best">0</b> · 최고 판 <b id="bub-bstage">0</b></div><div id="bub-keys">←→ 이동 · ↑/Space 점프 · X 쏘기 · Esc 멈춤</div></div>
<div id="bub-result" class="panel" hidden><h2 id="bub-rtitle"></h2><p id="bub-rmsg"></p><p id="bub-rrec" hidden></p><div id="bub-ractions"></div></div>
<div id="bub-toast" role="status" hidden></div>
<div id="bub-overlay" hidden><div id="bub-card" class="panel" role="dialog" aria-modal="true" aria-labelledby="bub-heading"><h2 id="bub-heading"></h2><p id="bub-message"></p><div id="bub-actions"></div></div></div>`;
document.querySelector('main').append(shell);
const el = name => shell.querySelector('#bub-' + name);
const canvas = el('canvas'), ctx = canvas.getContext('2d');

// ---------- 소리 (모두 2kHz 아래, 같은 음 반복 안 되게 음높이를 크게 섞음) ----------
// 배경음악 (사용자 선택 2026-12-14): 보통 판 = 무료 곡 'Stage 1'(CC0, Juhani Junkala)을 작게,
// 대장 판 = 8비트 '대장 등장'·'슈팅 대장전'·'별빛 마지막 판'을 번갈아. 서둘러! 때는 조금 빨라짐.
const MUSIC = {normal: "assets/audio/bubble-stage1.mp3", boss1: "assets/audio/boss-loop.mp3", boss2: "assets/blocks/starlight-stage-final.mp3"};
const tracks = {};
function track(key) {
  if (key === 'normal') { const pick = window.moonlightMusic?.track('bubble'); if (pick) return tracks.pick = pick; } // 음악 상자에서 고른 곡
  if (!tracks[key] && typeof Audio === 'function') { const a = new Audio(MUSIC[key]); a.loop = true; a.preload = 'none'; a.volume = key === 'normal' ? .14 : .2; tracks[key] = a; }
  return tracks[key];
}
function wantMusic() {
  if (!state || state.practice || !isBossStage(state.index)) return 'normal';
  const n = LEVELS.slice(0, state.index).filter((_, i) => isBossStage(i)).length;
  return ['boss0', 'boss1', 'boss2'][n % 3];
}
function syncMusic() {
  const on = !shell.hidden && !document.hidden && state && el('overlay').hidden && el('result').hidden && state.phase !== 'over';
  const want = on ? wantMusic() : null, fast = !!(on && state.hurried);
  const playing = want && want !== 'boss0' ? track(want) : null;
  for (const k in tracks) if (tracks[k] !== playing) tracks[k].pause();
  if (want !== 'boss0') chipStop();
  if (!want) return;
  if (want === 'boss0') { chipStart(fast); return; }
  const a = playing; if (!a) return;
  a.preservesPitch = false; a.playbackRate = fast ? 1.2 : 1;
  if (a.paused) a.play().catch(()=>{});
}
// 8비트 대장 곡 '대장 등장' (음 이름 8분음표 줄, 2kHz 아래)
const BOSS_SONG = {bpm: 162,
  mel: 'D5 D5 F5 D5 G5 F5 E5 C5 D5 D5 F5 D5 A5 G5 F5 E5 A#4 D5 F5 A#5 A5 F5 D5 F5 A4 C#5 E5 A5 G5 E5 C#5 A4'.split(' '),
  bass: 'D2 D3 D2 D3 D2 D3 D2 D3 D2 D3 D2 D3 D2 D3 D2 D3 A#1 A#2 A#1 A#2 A#1 A#2 A#1 A#2 A1 A2 A1 A2 A1 A2 A1 A2'.split(' ')};
const PITCH = {C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11};
const hzOf = s => { const m = s.match(/^([A-G]#?)(\d)$/); return m ? 440*2**((PITCH[m[1]] + (+m[2] + 1)*12 - 69)/12) : 0; };
let chipT = null, chipStep = 0, chipAt = 0, chipFast = false;
function chipStart(fast) {
  chipFast = fast;
  if (chipT || !audio) return;
  chipStep = 0; chipAt = audio.currentTime + .05; chipT = setInterval(chipTick, 40); chipTick();
}
function chipStop() { clearInterval(chipT); chipT = null; }
function chipTick() {
  if (!audio || audio.state !== 'running') return;
  const dur = 60/(BOSS_SONG.bpm*(chipFast ? 1.2 : 1))/2;
  if (chipAt < audio.currentTime) chipAt = audio.currentTime + .02;
  while (chipAt < audio.currentTime + .15) {
    const i = chipStep % BOSS_SONG.mel.length, at = chipAt - audio.currentTime, f = hzOf(BOSS_SONG.mel[i]);
    note(f, at, dur*.9, .03, 'square'); note(f/2, at, dur*.6, .02, 'triangle');
    note(hzOf(BOSS_SONG.bass[i]), at, dur*.8, .07, 'triangle');
    if (i % 4 === 0) note(150, at, .1, .12, 'triangle', 55);
    chipAt += dur; chipStep++;
  }
}document.addEventListener('visibilitychange', syncMusic);
let audio;
function unlock() {
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume().catch(()=>{});
  } catch {}
}
shell.addEventListener('pointerdown', unlock, true);
shell.addEventListener('keydown', unlock, true);
function note(hz, at = 0, len = .1, vol = .1, type = 'sine', to) {
  if (!audio || audio.state !== 'running') return;
  const t = audio.currentTime + at, o = audio.createOscillator(), g = audio.createGain();
  o.type = type; o.frequency.setValueAtTime(hz, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(.001, t); g.gain.exponentialRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(.001, t + len);
  o.connect(g).connect(audio.destination); o.start(t); o.stop(t + len + .02);
}
function thump(hz, len, vol) { // 낮은 '쿵': 찌그러뜨려 폰 스피커에서도 들리게
  if (!audio || audio.state !== 'running') return;
  const a = audio, now = a.currentTime, o = a.createOscillator(), g = a.createGain(), ws = a.createWaveShaper(), curve = new Float32Array(256);
  for (let k = 0; k < 256; k++) curve[k] = Math.tanh((k/128-1)*3);
  ws.curve = curve; o.type = 'triangle';
  o.frequency.setValueAtTime(hz, now); o.frequency.exponentialRampToValueAtTime(hz*.4, now+len);
  g.gain.setValueAtTime(.001, now); g.gain.exponentialRampToValueAtTime(vol, now+.01); g.gain.exponentialRampToValueAtTime(.001, now+len);
  o.connect(ws).connect(g).connect(a.destination); o.start(now); o.stop(now+len+.02);
}
const vary = (a, b) => a + Math.random()*(b-a);
const sfx = {
  shoot() { const f = vary(260, 400); note(f, 0, .13, .13, 'sine', f*1.9); note(f/2, 0, .1, .06, 'triangle'); },
  jump() { note(vary(240, 300), 0, .12, .07, 'triangle', 460); },
  trap() { note(220, 0, .2, .14, 'triangle', 660); note(330, .05, .2, .08, 'sine', 990); },
  pop(chain) { const scale = [523, 587, 659, 784, 880, 1046, 1175, 1319]; const f = scale[Math.min(7, chain)]; note(f, 0, .12, .14, 'sine', f*.35); note(f/2, 0, .16, .08, 'triangle'); thump(160, .14, .18); },
  popEmpty() { const f = vary(500, 750); note(f, 0, .08, .07, 'sine', f*.4); },
  candy() { const f = vary(660, 800); note(f, 0, .09, .1, 'triangle'); note(f*1.5, .07, .14, .1, 'triangle'); },
  release() { note(180, 0, .25, .12, 'sawtooth', 120); thump(140, .2, .2); },
  hurt() {
    thump(180, .35, .5);
    [[392,.25],[330,.5],[262,.75]].forEach(([hz,at],k)=>{ const len = k===2 ? .8 : .22; note(hz,at,len,.13,'triangle'); note(hz/2,at,len,.06,'sine'); });
  },
  bossHit() { thump(200, .18, .35); note(vary(300, 380), 0, .12, .08, 'square', 150); },
  jingle(big) {
    const steps = big ? [523,587,659,698,784,880,988,1046,1175,1319] : [523,587,659,698,784,880,988,1046];
    steps.forEach((hz,k)=>{ const len = k===steps.length-1 ? .9 : .2; note(hz,k/9,len,.13,'triangle'); note(hz/2,k/9,len,.05,'sine'); });
    thump(150, .3, .3);
  },
  life() { [659, 784, 1046].forEach((hz,k)=>note(hz, k*.09, .18, .12, 'triangle')); },
  // 단추·동작마다 어울리는 소리 (사용자 요청 2026-12-14: 음향 효과가 중요)
  step(k) { const f = k % 2 ? vary(150, 175) : vary(190, 220); note(f, 0, .06, .09, 'triangle', f*.7); },   // 걸음: 낮은 '톡·톡'
  land(hard) { thump(hard ? 150 : 190, hard ? .16 : .1, hard ? .3 : .18); },                                 // 착지: 몸통 '쿵'
  bounce() { const f = vary(240, 300); note(f, 0, .18, .14, 'sine', f*2.6); note(f/2, 0, .14, .07, 'triangle', f*1.3); }, // 거품 밟기: '뽀잉'
  ui() { note(520, 0, .07, .09, 'sine', 380); note(260, 0, .06, .05, 'triangle'); },                     // 메뉴 단추: 부드러운 '톡'
  start() { [392, 523, 659].forEach((hz,k)=>{ note(hz, k*.08, .16, .11, 'triangle'); note(hz/2, k*.08, .14, .05, 'sine'); }); },
  hurry() { [[440,0],[370,.16],[440,.32],[370,.48]].forEach(([hz,at])=>note(hz, at, .13, .1, 'square')); thump(160, .2, .2); },
  enemyJump() { note(vary(170, 220), 0, .12, .05, 'triangle', 300); },
  letter(i) { const f = [523, 587, 659, 698, 784, 880][i]; note(f, 0, .14, .13, 'triangle'); note(f*1.5, .08, .2, .11, 'triangle'); note(f/2, 0, .2, .06, 'sine'); }, // 글자: 딩-동
  zap() { note(700, 0, .25, .1, 'triangle', 150); note(350, .02, .3, .09, 'square', 80); thump(170, .2, .3); },                     // 번개: 지지직-쾅
  gurgle(fall) { // 물줄기 흐르는 소리: 보글보글 졸졸 (떨어질 때는 쏴아 내려감)
    if (fall) { const f = vary(520, 700); note(f, 0, .16, .05, 'sine', f*.45); note(f*.5, 0, .14, .04, 'triangle', f*.3); return; }
    const f = vary(260, 560); note(f, 0, .07, .06, 'sine', f*vary(1.3, 1.7)); if (Math.random() < .4) note(f*.6, .03, .06, .04, 'triangle', f*.9);
  },
  plop() { note(vary(300, 360), 0, .14, .09, 'sine', 140); thump(170, .12, .18); }, // 물줄기가 발판에 닿음: 첨벙
  splash(small) { if (small) { note(vary(380, 460), 0, .12, .09, 'sine', 200); return; } [600, 480, 380, 300].forEach((hz, k) => note(hz, k*.05, .16, .08, 'sine', hz*.6)); thump(150, .18, .2); },          // 물살: 쏴아
  boom() { thump(130, .5, .6); thump(90, .6, .4); note(300, 0, .4, .09, 'sawtooth', 60); },                                    // 별 폭탄·마법책: 펑
  crack() { note(420, 0, .06, .1, 'square', 200); note(260, .05, .1, .1, 'square', 120); thump(220, .1, .2); },                // 껍데기: 쩍
  chaser() { [[220, 0], [208, .25], [196, .5], [147, .75]].forEach(([hz, at]) => { note(hz, at, .3, .1, 'sawtooth'); note(hz/2, at, .3, .08, 'triangle'); }); }, // 추격자: 으스스
  item(appear) { (appear ? [784, 988, 1175] : [523, 659, 784, 1046]).forEach((hz, k) => note(hz, k*.06, appear ? .12 : .16, appear ? .08 : .11, appear ? 'sine' : 'triangle')); }
};

// ---------- 상태 ----------
let state = null, frame = 0, last = 0, acc = 0;
const keys = {left: false, right: false, jump: false, fire: false};
const touch = {left: false, right: false, jump: false, fire: false};
const held = k => keys[k] || touch[k];
let jumpQueued = 0, fireQueued = 0;
let view = {W: 390, H: 844, t: 32, ox: 0, oy: 0, dpr: 1};
let bgLayer = null;

function levelOf(s) { return s.practice ? PRACTICE : LEVELS[s.index]; }
function solid(lv, tx, ty) { ty = ((ty % ROWS) + ROWS) % ROWS; return lv[ty]?.[tx] === '#'; }

function newGame(practice = false) {
  cleanup();
  state = {practice, index: 0, lap: 0, score: 0, lives: TUNE.lives, nextLife: TUNE.extraLife, phase: 'play', paused: false,
    tutorial: practice ? 1 : 0, shake: 0, hitstop: 0, letters: Array(6).fill(false), power: {}, skip: 0};
  if (!practice) { rec.plays++; save(); }
  el('result').hidden = true; el('pad').hidden = false;
  el('guide').hidden = !practice;
  shell.querySelectorAll('.bub-target').forEach(b => b.classList.remove('bub-target'));
  loadStage();
  if (practice) teach(1);
  closeDialog();
  updateHud();
  syncMusic();
}
function loadStage() {
  const s = state, lv = levelOf(s);
  ROWS = lv.length; s.tower = ROWS > VR; s.cam = s.tower ? ROWS - VR : 0; s.moon = null;
  s.bubbles = []; s.enemies = []; s.candies = []; s.parts = []; s.popups = []; s.orbs = []; s.queue = [];
  s.t = 0; s.clearAt = null; s.hurried = false; s.cleared = false;
  s.bolts = []; s.waters = []; s.items = []; s.chaser = null;
  s.letterT = 5 + Math.random()*4; s.specialT = 8; s.itemT = TUNE.itemAt;
  s.heartT = (s.index + 1) % 4 === 0 && !isBossStage(s.index) && !s.tower ? TUNE.heartAt : 0;
  s.wind = s.practice || isBossStage(s.index) ? 0 : WINDS[s.index % 10];
  if (s.wordDone) { s.letters.fill(false); s.wordDone = false; }
  lv.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch === 'P') s.start = {x: x + .5, y: y + 1};
    if (ch === 'O') s.moon = {x: x + .5, y: y + .5};
    if (KINDS[ch]) {
      const k = KINDS[ch];
      s.enemies.push({kind: ch, x: x + .5, y: y + 1, vx: 0, vy: 0, dir: x < COLS/2 ? 1 : -1, ground: false, state: 'live', angry: false,
        w: k.w, h: k.h, baseY: y + 1, jumpT: 1 + Math.random()*2, turnT: 0, hp: k.boss ? k.hp + s.lap*4 : 0, maxHp: k.boss ? k.hp + s.lap*4 : 0, orbT: (k.gap || 0)*(.6 + .3*s.enemies.length % 2), seed: s.enemies.length*1.7, bossNo: k.boss ? s.enemies.filter(o => KINDS[o.kind].boss).length : 0, flash: 0,
        fx: k.fly || k.float ? (x < COLS/2 ? 1 : -1) : 0, fy: k.fly ? 1 : 0, still: s.practice});
    }
  }));
  s.player = {ride: null, x: s.start.x, y: s.start.y, w: .8, h: 1.2, vx: 0, vy: 0, face: 1, ground: false, coyote: 0, fireCd: 0, inv: s.practice ? 0 : 1.2, dead: 0, land: 0, moved: 0};
  s.hurryAt = TUNE.hurryBase + TUNE.hurryPer*s.enemies.length; s.chaserAt = s.hurryAt + TUNE.chaserAfter;
  bgLayer = null; layout();
  if (!s.practice) sfx.start();
  if (s.wind) later(() => { if (state === s) toast('바람이 ' + (s.wind > 0 ? '→ 오른쪽으로' : '← 왼쪽으로') + ' 불어요'); }, 600);
  updateWord(); syncMusic();
}
function updateWord() { const box = el('word'); box.hidden = state.practice; [...box.children].forEach((n, i) => n.classList.toggle('got', state.letters[i])); }
function stageNumber() { return state.practice ? 0 : state.lap*LEVELS.length + state.index + 1; }
function updateHud() {
  el('stage').textContent = state.practice ? '연습' : stageNumber();
  el('score').textContent = state.score.toLocaleString('ko-KR');
  el('lives').textContent = Math.max(0, state.lives);
  // 기존 최고 기록 (넘으면 지금 점수가 최고로 바뀌고 금색 테두리)
  const beat = !state.practice && state.score > rec.bestScore;
  el('best').textContent = Math.max(rec.bestScore, beat ? state.score : 0).toLocaleString('ko-KR');
  el('bstage').textContent = Math.max(rec.bestStage, state.practice ? 0 : stageNumber() - 1);
  el('rec').classList.toggle('new', beat);
}

// ---------- 화면 크기 ----------
function layout() {
  if (shell.hidden) return;
  const r = shell.getBoundingClientRect();
  const W = r.width, H = r.height, ctrl = el('pad').offsetHeight || 150;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const t = Math.max(12, Math.min(W / COLS, (H - ctrl - 46) / (VR - 1)));
  const oy0 = H - ctrl - VR*t;
  view = {W, H, t, ox: (W - COLS*t) / 2, oy0, oy: oy0 - (state?.cam || 0)*t, dpr, ctrl};
  // 작은 폰: 판 폭에 맞춰 단추 크기·간격을 함께 줄임 (겹침 방지)
  shell.style.setProperty('--k', Math.min(1, W/385, innerHeight <= 700 ? .9 : 1).toFixed(3)); shell.classList.toggle('bub-narrow', W < 340);
  canvas.width = Math.round(W*dpr); canvas.height = Math.round(H*dpr);
  bgLayer = null;
}
new ResizeObserver(layout).observe(shell);

// 벽돌 판(시안 A 색): 보라 벽돌 + 위가 비어 있으면 금색 테두리. 판 밖(위·아래·옆)도 벽돌로 채움.
function buildBg() {
  const {W, t, ox, dpr} = view, oy = view.oy0, lv = levelOf(state), th = themeOf(state), H = view.H + (ROWS - VR)*t;
  const c = document.createElement('canvas'); c.width = canvas.width; c.height = Math.round(H*dpr);
  const q = c.getContext('2d'); q.scale(dpr, dpr);
  const g = q.createLinearGradient(0, 0, 0, H); g.addColorStop(0, th.sky[0]); g.addColorStop(1, th.sky[1]);
  q.fillStyle = g; q.fillRect(0, 0, W, H);
  q.fillStyle = '#ffffff66';
  for (let k = 0; k < 60; k++) q.fillRect((k*97.3) % W, (k*53.7 + k*k*.7) % H, k % 7 ? 1.5 : 2.5, k % 7 ? 1.5 : 2.5);
  const s = Math.max(2, Math.round(t/9));
  const brick = (X, Y, x, y, topOpen) => {
    q.fillStyle = th.brick; q.fillRect(X, Y, t+.5, t+.5);
    q.fillStyle = th.light; q.fillRect(X, Y, t+.5, s*2);
    if (topOpen) { q.fillStyle = th.edge; q.fillRect(X, Y, t+.5, s); }
    q.fillStyle = th.dark; q.fillRect(X, Y+t-s, t+.5, s); q.fillRect(X + ((x+y) % 2 ? t*.4 : t*.8), Y+s*2, s, t-s*3);
  };
  const isB = (x, y) => y < 0 || y >= ROWS || x < 0 || x >= COLS || lv[y][x] === '#';
  const x0 = Math.floor(-ox/t) - 1, x1 = Math.ceil((W-ox)/t) + 1, y0 = Math.floor(-oy/t) - 1, y1 = Math.ceil((H-oy)/t) + 1;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const inside = x >= 0 && x < COLS && y >= 0 && y < ROWS;
    if (inside && lv[y][x] !== '#') continue;
    if (!inside && !(y < 0 || y >= ROWS || x < 0 || x >= COLS)) continue;
    brick(ox + x*t, oy + y*t, x, y, !isB(x, y-1));
  }
  // 바닥·천장 구멍(위아래로 이어짐) 표시: 은은한 화살표 빛
  q.fillStyle = '#ffdc7430';
  for (let x = 0; x < COLS; x++) if (lv[ROWS-1][x] !== '#') q.fillRect(ox + x*t, oy + ROWS*t - t*.3, t, t*.3);
  return c;
}

// ---------- 물리 ----------
function landOn(lv, e, y0, y1) {
  if (y1 < y0) return false;
  const a = Math.floor(e.x - e.w*.4 + .02), b = Math.floor(e.x + e.w*.4 - .02);
  for (let r = Math.ceil(y0 - 1e-6); r <= Math.floor(y1); r++) {
    for (let tx = a; tx <= b; tx++) if (tx > 0 && tx < COLS-1 && solid(lv, tx, r)) { e.y = r; e.vy = 0; return true; }
  }
  return false;
}
function moveBody(lv, e, dt) {
  e.vy = Math.min(TUNE.fall, e.vy + TUNE.gravity*dt);
  e.x += e.vx*dt;
  const minX = 1 + e.w*.4, maxX = COLS - 1 - e.w*.4;
  e.hitWall = e.x < minX ? -1 : e.x > maxX ? 1 : 0;
  e.x = Math.max(minX, Math.min(maxX, e.x));
  const y0 = e.y; e.y += e.vy*dt;
  const wasGround = e.ground;
  e.ground = e.vy >= 0 && landOn(lv, e, y0, e.y);
  if (e.y < 2.1 && e.vy < 0) { e.y = 2.1; e.vy = 0; }
  if (e.y > ROWS + .6) e.y -= ROWS; // 바닥 구멍으로 떨어지면 위에서 나옴
  return !wasGround && e.ground;
}

// ---------- 한 칸 진행 ----------
function step(dt) {
  const s = state;
  if (!s || s.phase === 'over' || s.paused) return;
  if (s.hitstop > 0) { s.hitstop -= dt; return; }
  // 판 넘김: 토끼가 거품에 싸여 위로 → 화면이 내려가고 다음 판이 위에서 내려옴
  if (s.lifting) { s.lift = Math.min(1, (s.lift || 0) + dt*1.1); s.player.y -= dt*7; s.player.inBubble = true; return; }
  if (s.arrive > 0) { s.arrive = Math.max(0, s.arrive - dt*1.5); s.lift = -s.arrive*s.arrive; s.player.inBubble = s.arrive > 0; }
  s.t += dt;
  const lv = levelOf(s), p = s.player;
  s.shake = Math.max(0, s.shake - dt);
  // 터짐 연쇄 처리
  const due = s.queue.filter(q => q.at <= s.t);
  s.queue = s.queue.filter(q => q.at > s.t);
  for (const q of due) popBubble(q.b, q.chain);

  // 토끼
  if (p.dead > 0) {
    p.dead -= dt;
    if (p.dead <= 0) {
      if (s.lives <= 0) { gameOver(); return; }
      Object.assign(p, {x: s.start.x, y: s.start.y, vx: 0, vy: 0, inv: TUNE.invuln, dead: 0});
    }
  } else if (p.ride) { // 물살에 실려 감
    const w = p.ride;
    if (w.dead || w.draining) { p.ride = null; p.vy = -8; p.inv = Math.max(p.inv, .8); }
    else { p.x = w.x; p.y = w.y; p.vx = p.vy = 0; p.ground = false; p.inv = Math.max(p.inv, .4); }
  } else {
    const dir = (held('right') ? 1 : 0) - (held('left') ? 1 : 0);
    p.vx = dir*TUNE.run*(s.power.shoe ? 1.35 : 1); if (dir) p.face = dir;
    if (dir) p.moved += Math.abs(p.vx*dt);
    if (dir && p.ground) { p.stepT = (p.stepT || 0) - dt; if (p.stepT <= 0) { p.stepT = .2; p.steps = (p.steps || 0) + 1; sfx.step(p.steps); } } else p.stepT = 0;
    p.coyote = p.ground ? TUNE.coyote : p.coyote - dt;
    jumpQueued = Math.max(0, jumpQueued - dt);
    if (jumpQueued > 0 && p.coyote > 0) {
      p.vy = -TUNE.jump; p.ground = false; p.coyote = 0; jumpQueued = 0; sfx.jump();
      if (s.tutorial === 2) teach(3);
    }
    if (!held('jump') && p.vy < -6) p.vy += TUNE.gravity*dt*.9; // 짧게 누르면 낮게
    p.air = p.ground ? 0 : (p.air || 0) + dt;
    const airTime = p.air;
    if (moveBody(lv, p, dt)) { p.land = .15; if (airTime > .18) sfx.land(airTime > .6); }
    p.land = Math.max(0, p.land - dt); p.shotPose = Math.max(0, (p.shotPose || 0) - dt);
    p.inv = Math.max(0, p.inv - dt);
    p.fireCd -= dt;
    fireQueued = Math.max(0, fireQueued - dt);
    if ((held('fire') || fireQueued > 0) && p.fireCd <= 0) { shoot(); fireQueued = 0; } // 톡 쳐도, 쉬는 중에 눌러도 놓치지 않음
    if (s.tutorial === 1 && p.moved > 1.5) teach(2);
  }

  // 악당
  const lapMul = (1 + s.lap*TUNE.lapMul)*(TUNE.speedFirst + (TUNE.speedLast - TUNE.speedFirst)*s.index/(LEVELS.length - 1)); // 1.78 (사용자): 판마다 고르게 빨라짐, 30판 1.73→1.4
  for (const e of s.enemies) {
    if (e.state !== 'live') continue;
    const k = KINDS[e.kind];
    e.flash = Math.max(0, e.flash - dt);
    if (e.still) { moveBody(lv, e, dt); continue; }
    const sp = TUNE.enemySpeed*k.speed*lapMul*(e.angry ? TUNE.angryMul : 1);
    if (k.boss) { bossStep(e, sp, dt); continue; }
    if (k.meteor) { // 별똥별: 꼬리 달고 비스듬히 떨어지다 발판에 튕김
      e.vx = e.dir*sp;
      if (moveBody(lv, e, dt)) { e.vy = -(8 + Math.random()*5); e.ground = false; }
      if (e.hitWall) e.dir = -e.hitWall;
      continue;
    }
    if (k.float) { // 해파리: 위아래로 둥실, 가끔 방울을 떨어뜨림
      e.x += e.fx*sp*.6*dt; e.y = e.baseY + Math.sin(s.t*1.4 + e.seed)*1.6;
      if (e.x < 1 + e.w/2) { e.x = 1 + e.w/2; e.fx = 1; } if (e.x > COLS-1-e.w/2) { e.x = COLS-1-e.w/2; e.fx = -1; }
      e.orbT = (e.orbT > 0 ? e.orbT : k.drip) - dt*(e.angry ? 1.6 : 1);
      if (e.orbT <= 0) { e.orbT = k.drip; s.orbs.push({x: e.x, y: e.y - .1, vx: 0, vy: 3.4, t: 0, color: '#ff9fd6'}); }
      continue;
    }
    if (k.fly) {
      e.x += e.fx*sp*dt; e.y += e.fy*sp*.8*dt;
      if (e.x < 1 + e.w/2) { e.x = 1 + e.w/2; e.fx = 1; } if (e.x > COLS-1-e.w/2) { e.x = COLS-1-e.w/2; e.fx = -1; }
      if (e.y < 2.6) { e.y = 2.6; e.fy = 1; } if (e.y > ROWS-1) { e.y = ROWS-1; e.fy = -1; }
      continue;
    }
    if (e.ground) {
      e.turnT -= dt;
      const ahead = e.x + e.dir*(e.w*.45);
      if (!solid(lv, Math.floor(ahead), Math.round(e.y)) && e.turnT <= 0) {
        if (Math.random() < (e.angry ? .5 : .25)) e.turnT = .6; else { e.dir *= -1; e.turnT = .25; }
      }
      e.jumpT -= dt;
      if (e.jumpT <= 0) {
        e.jumpT = k.hop ? .55 + Math.random()*.5 : 1.1 + Math.random()*1.6;
        if (p.y < e.y - 1 && Math.random() < k.jump*(e.angry ? 1.5 : 1)) { e.vy = -TUNE.jump; e.ground = false; if (Math.abs(e.y - p.y) < 8) sfx.enemyJump(); }
        else if (k.hop) { e.vy = -9; e.ground = false; if (Math.abs(p.x - e.x) < 4 && Math.random() < .5) e.dir = p.x > e.x ? 1 : -1; }
        else if (Math.abs(p.y - e.y) < .6 && Math.random() < .5) e.dir = p.x > e.x ? 1 : -1;
      }
    }
    e.vx = e.dir*sp*(e.ground ? 1 : .7);
    moveBody(lv, e, dt);
    if (e.hitWall) e.dir = -e.hitWall;
  }
  // 대장 구슬
  for (const o of s.orbs) { o.x += o.vx*lapMul*dt; o.y += o.vy*lapMul*dt; o.t += dt; }
  s.orbs = s.orbs.filter(o => o.y < ROWS + .5 && o.x > .5 && o.x < COLS - .5);

  // 거품
  for (const b of s.bubbles) {
    b.t += dt;
    if (b.phase === 'shot') {
      b.x += b.vx*dt;
      if (b.x < 1 + b.r || b.x > COLS-1-b.r) { b.x = Math.max(1+b.r, Math.min(COLS-1-b.r, b.x)); b.phase = 'float'; }
      if (b.t > b.range) b.phase = 'float';
      for (const e of s.enemies) {
        if (e.state !== 'live' || b.dead || b.phase !== 'shot') continue;
        const k = KINDS[e.kind], cy = e.y - e.h/2;
        if (k.boss) {
          if (Math.abs(b.x - e.x) < k.w*.5 + .3 && Math.abs(b.y - cy) < k.h/2 + 1.2) { b.dead = true; burst(b.x, b.y, '#dff4ff', 8); hitBoss(e); }
        } else if (Math.hypot(b.x - e.x, b.y - cy) < .8) trap(b, e);
      }
      for (const o of s.orbs) if (!b.dead && !o.dead && Math.hypot(b.x - o.x, b.y - o.y) < .7) { o.dead = b.dead = true; burst(o.x, o.y, o.color, 10); addScore(100, o.x, o.y); sfx.popEmpty(); }
    } else {
      b.vx *= Math.pow(.02, dt);
      b.vy += (-(b.rise || TUNE.floatUp)*(b.trapped ? .7 : 1) - b.vy)*Math.min(1, dt*3);
      b.x += b.vx*dt + Math.sin(b.t*2 + b.seed)*.35*dt + s.wind*1.2*dt;
      const by0 = b.y; b.y += b.vy*dt;
      if (s.tower && b.vy < 0 && Math.floor(by0 - b.r*.6) !== Math.floor(b.y - b.r*.6) && solid(lv, Math.floor(b.x), Math.floor(b.y - b.r*.6))) { b.y = by0; b.vy = 0; }
      if (b.y < 1.2 + b.r) { b.y = 1.2 + b.r; b.vy = 0; b.x += Math.sign((s.wind ? (s.wind > 0 ? COLS - 2 : 2) : COLS/2) - b.x)*.4*dt; }
      b.x = Math.max(1 + b.r, Math.min(COLS-1-b.r, b.x));
    }
    if (b.trapped) {
      const e = b.trapped; e.x = b.x; e.y = b.y + e.h/2;
      const limit = trapLimit();
      if (!s.practice && b.t > limit) release(b);
    } else if (b.t > (b.heart ? b.life : b.letter != null || b.special ? 18 : TUNE.bubbleLife)) { b.dead = true; burst(b.x, b.y, '#dff4ff', 5); }
  }
  // 떠 있는 거품끼리 살짝 밀어냄
  const fl = s.bubbles.filter(b => b.phase === 'float' && !b.dead);
  for (let i = 0; i < fl.length; i++) for (let j = i+1; j < fl.length; j++) {
    const a = fl[i], b = fl[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || .01, m = a.r + b.r;
    if (d < m) { const push = (m - d)/2*Math.min(1, dt*8); a.x -= dx/d*push; a.y -= dy/d*push; b.x += dx/d*push; b.y += dy/d*push; }
  }
  // 토끼와 거품
  if (p.dead <= 0) {
    const pcy = p.y - .6;
    for (const b of s.bubbles) {
      if (b.dead || (b.phase === 'shot' && b.t < .15)) continue;
      const d = Math.hypot(b.x - p.x, b.y - pcy);
      if (d > b.r + .5) continue;
      if (b.heart) { popBubble(b, {kills: 0, n: 0}); continue; } // 하트는 밟아도 먹음
      if (p.vy > 0 && p.y < b.y + b.r*.15 && (held('jump') || jumpQueued > 0)) { /* 위에서 내려오며 점프를 누르고 있거나 막 눌렀으면 밟고 튐 */ jumpQueued = 0; p.vy = -TUNE.jump*.82; b.vy += 3; b.squash = .2; sfx.bounce(); continue; }
      popBubble(b, {kills: 0, n: 0});
    }
  }
  s.bubbles = s.bubbles.filter(b => !b.dead);

  // 별사탕
  for (const c of s.candies) {
    c.t += dt;
    if (!c.ground) { moveBody(lv, c, dt); if (c.hitWall) c.vx = -c.vx*.7; }
    if (c.ground) c.vx = 0;
    if (p.dead <= 0 && c.t > .35 && Math.hypot(c.x - p.x, (c.y - .4) - (p.y - .6)) < .85) collect(c);
  }
  s.candies = s.candies.filter(c => !c.got);

  // 다침
  if (p.dead <= 0 && p.inv <= 0 && !s.practice && !s.cleared) {
    const pcy = p.y - .6;
    for (const e of s.enemies) {
      if (e.state !== 'live') continue;
      const reach = KINDS[e.kind].boss ? (e.low ? 0 : 1.05) : .72;
      if (Math.hypot(e.x - p.x, (e.y - e.h/2) - pcy) < reach) { hurt(); break; }
    }
    for (const o of s.orbs) if (!o.dead && Math.hypot(o.x - p.x, o.y - pcy) < .55) { hurt(); break; }
  }
  s.orbs = s.orbs.filter(o => !o.dead);

  // 효과
  for (const q of s.parts) { q.t += dt; q.x += q.vx*dt; q.y += q.vy*dt; q.vy += (q.g ?? 6)*dt; }
  s.parts = s.parts.filter(q => q.t < q.life);
  for (const q of s.popups) { q.t += dt; q.y -= dt*1.2; }
  s.popups = s.popups.filter(q => q.t < 1.1);

  stepExtras(dt, lv, p);
  // 서둘러!
  if (!s.practice && !s.hurried && s.t > s.hurryAt) {
    s.hurried = true; toast('서둘러요! 악당들이 화났어요'); sfx.hurry(); syncMusic();
    for (const e of s.enemies) if (e.state === 'live') e.angry = true;
  }
  // 탑 오르기: 화면이 토끼를 따라감, 꼭대기 달에 닿으면 클리어
  if (s.tower) {
    const want = Math.max(0, Math.min(ROWS - VR, p.y - 13));
    s.cam += (want - s.cam)*Math.min(1, dt*4);
    if (!s.cleared && s.moon && p.dead <= 0 && Math.hypot(p.x - s.moon.x, (p.y - .6) - s.moon.y) < 1.3) { addScore(5000, s.moon.x, s.moon.y); stageClear(); }
  }
  // 판 끝
  if (!s.tower && !s.cleared && s.enemies.every(e => e.state === 'dead') && !s.bubbles.some(b => b.trapped)) {
    s.clearAt ??= s.t + (s.candies.length ? 1.2 : .5); // 남은 간식은 판 끝에 저절로 모임
    if (!s.candies.length || s.t >= s.clearAt) stageClear();
  }
}
function shoot() {
  const s = state, p = s.player;
  p.fireCd = TUNE.fireGap*(s.power.rapid ? .55 : 1); p.shotPose = .14;
  const live = s.bubbles.filter(b => !b.trapped && !b.heart);
  if (live.length >= TUNE.maxBubbles) live[0].dead = true;
  s.bubbles.push({x: p.x + p.face*.55, y: p.y - .72, vx: p.face*TUNE.shotSpeed, vy: 0, r: TUNE.shotR, t: 0, range: TUNE.shotTime*(s.power.range ? 1.7 : 1), phase: 'shot', seed: Math.random()*6, trapped: null});
  sfx.shoot();
}
function trap(b, e) {
  if (KINDS[e.kind].shell && !e.cracked) { // 달팽이: 첫 거품은 껍데기가 막음
    e.cracked = true; b.dead = true; e.flash = .25; e.vy = -5; e.ground = false;
    burst(b.x, b.y, '#c9c3e0', 14); sfx.crack(); bigPop('껍데기 쩍!', e.x, e.y - e.h); return;
  }
  b.trapped = e; b.phase = 'float'; b.r = TUNE.trapR; b.t = 0; b.vx *= .2;
  e.state = 'trapped'; e.angry = false;
  state.hitstop = .05; burst(b.x, b.y, '#7ad1ff', 10); sfx.trap();
  if (state.tutorial === 3) teach(4);
}
function release(b) {
  const e = b.trapped; b.dead = true; b.trapped = null;
  e.state = 'live'; e.angry = true; e.vy = -6; e.ground = false;
  burst(b.x, b.y, '#ff7ab0', 12); sfx.release(); toast('악당이 빠져나왔어요! 빨라져요');
}
function popBubble(b, chain) {
  if (b.dead) return;
  b.dead = true;
  const s = state;
  chain.n++;
  if (b.heart) { burst(b.x, b.y, '#ff9fd6', 22, true); gainLife(b.x, b.y); }
  else if (b.letter != null) getLetter(b);
  else if (b.special) fireSpecial(b);
  else if (b.trapped) {
    const e = b.trapped; b.trapped = null; e.state = 'dead';
    if (KINDS[e.kind].boss && (s.index + 1) % 4 === 0) gainLife(b.x, b.y - 1);
    chain.kills++;
    const value = Math.min(TUNE.candyMax, TUNE.candy*2**(chain.kills - 1));
    s.candies.push({x: b.x, y: b.y + .3, vx: (Math.random() - .5)*7, vy: -10, w: .7, h: .7, value, t: 0, ground: false, hue: chain.kills % 3});
    burst(b.x, b.y, '#ffe9a0', 22, true);
    sfx.pop(chain.kills - 1);
    if (chain.kills >= 2) { s.hitstop = .08; s.shake = .25; bigPop('연쇄 ×' + chain.kills + '!', b.x, b.y); }
    if (s.tutorial === 4) teach(5);
  } else { burst(b.x, b.y, '#dff4ff', 8); sfx.popEmpty(); addScore(10, b.x, b.y, true); }
  // 닿아 있는 거품도 줄줄이 터짐
  for (const o of s.bubbles) if (!o.dead && o !== b && Math.hypot(o.x - b.x, o.y - b.y) < b.r + o.r + .35 && !s.queue.some(q => q.b === o))
    s.queue.push({b: o, chain, at: s.t + .07});
}
function collect(c) {
  c.got = true; addScore(c.value, c.x, c.y - .5); sfx.candy(); burst(c.x, c.y - .4, ['#ff9fd6', '#7ad1a8', '#ffdc74'][c.hue], 10);
  if (state.tutorial === 5) finishLesson();
}
function addScore(v, x, y, quiet) {
  const s = state; s.score += v;
  if (!quiet) s.popups.push({x, y, text: '+' + v.toLocaleString('ko-KR'), t: 0, big: v >= 2000});
  while (s.score >= s.nextLife && !s.practice) { s.nextLife += TUNE.extraLife; if (s.lives < TUNE.maxLives) toast('♥ 목숨 하나 더!'); gainLife(s.player.x, s.player.y - 1.6); }
  updateHud();
}
const BOSS_DIVE = {warn: 1.5, move: .6, stay: 2, depth: 3};
function bossStep(e, sp, dt) {
  const s = state;
  const k = KINDS[e.kind];
  // 1.75 (사용자): 보스가 높아 못 맞히던 문제 → 오르내림 폭 줄임, 8~10초마다 1.5초 예고 후 3칸 내려와 2초 머묾(내려온 동안 닿아도 안 다침, 쏘기 멈춤)
  e.diveT = (e.diveT ?? 6 + (e.bossNo || 0)*4.5) - dt;
  if (e.diveT <= 0 && !e.dive) { e.dive = {t: 0}; e.diveT = 9 + Math.random()*2; }
  let drop = 0;
  if (e.dive) {
    const d = e.dive; d.t += dt;
    if (d.t < BOSS_DIVE.warn) { e.warn = 1; if (!d.beep || d.t - d.beep > .45) { d.beep = d.t || .001; note(330, 0, .14, .12, 'triangle', 500); } }
    else {
      e.warn = 0; const t = d.t - BOSS_DIVE.warn, m = BOSS_DIVE.move;
      drop = BOSS_DIVE.depth*(t < m ? t/m : t < m + BOSS_DIVE.stay ? 1 : Math.max(0, 1 - (t - m - BOSS_DIVE.stay)/m));
      if (t >= m*2 + BOSS_DIVE.stay) e.dive = null;
    }
  }
  e.low = drop > .3;
  e.x += e.dir*sp*dt*(e.low ? .55 : 1); e.y = k.fly + (e.bossNo || 0)*3 + drop + Math.sin(s.t*1.3 + e.seed)*.25;
  if (e.x < 1 + e.w/2) { e.x = 1 + e.w/2; e.dir = 1; } if (e.x > COLS-1-e.w/2) { e.x = COLS-1-e.w/2; e.dir = -1; }
  if (!e.dive) e.orbT -= dt*(e.angry ? 1.5 : 1);
  if (e.orbT <= 0) {
    e.orbT = k.gap; e.volley = (e.volley || 0) + 1;
    const sp0 = TUNE.orbSpeed, at = (x, y, vx, vy) => s.orbs.push({x, y, vx, vy, t: 0, color: k.color});
    const fan = (n, spread, speed) => { for (let i = 0; i < n; i++) { const a = Math.PI/2 + (i - (n-1)/2)*spread; at(e.x, e.y - .4, Math.cos(a)*speed, Math.sin(a)*speed); } };
    if (k.shot === 'drop') at(e.x, e.y - .4, 0, sp0);
    else if (k.shot === 'spread3') fan(3, .45, sp0*.85);
    else if (e.volley % 2) fan(5, .38, sp0*.8); else { at(e.x - 1, e.y - .3, 0, sp0*1.1); at(e.x + 1, e.y - .3, 0, sp0*1.1); }
    note(140, 0, .25, .1, 'triangle', 90);
  }
}
// ---------- 원조식 재미 요소: 글자 거품·특수 거품·아이템·바람·그림자 유령 ----------
function stepExtras(dt, lv, p) {
  const s = state;
  if (s.practice) return;
  const busy = s.cleared;
  if (s.wind && Math.random() < dt*6) s.parts.push({x: s.wind > 0 ? 1 : COLS - 1, y: 2 + Math.random()*(ROWS - 3), vx: s.wind*8, vy: 0, g: 0, t: 0, life: 1.3, color: '#cfe8ff66', size: .1, streak: true});
  if (!busy) {
    s.letterT -= dt;
    if (s.letterT <= 0) {
      s.letterT = TUNE.letterGap + Math.random()*5;
      const miss = s.letters.map((v, i) => v ? -1 : i).filter(i => i >= 0);
      spawnFloater({letter: miss.length && Math.random() < .75 ? miss[Math.floor(Math.random()*miss.length)] : Math.floor(Math.random()*6)});
    }
    if (s.index >= 2 || s.lap) {
      s.specialT -= dt;
      if (s.specialT <= 0) {
        s.specialT = TUNE.specialGap + Math.random()*6;
        const pool = s.lap || s.index >= 6 ? ['thunder', 'water', 'star'] : s.index >= 4 ? ['thunder', 'water'] : ['thunder'];
        spawnFloater({special: pool[Math.floor(Math.random()*pool.length)]});
      }
    }
    if (s.itemT > 0) { s.itemT -= dt; if (s.itemT <= 0) spawnItem(lv); }
    if (s.heartT > 0) { s.heartT -= dt; if (s.heartT <= 0) { // 처음(4판 1바퀴)은 천천히·오래
      const easy = s.index === 3 && !s.lap; // 바닥에서 나오면 토끼가 바로 먹어 버림 → 천장 근처에 나타나 떠다니다 사라짐
      spawnFloater({heart: true, y: (s.cam || 0) + 3.1, vy: 0, rise: .01, life: easy ? 11 : 7, r: .6}); // 글자 줄 아래 높이에 머묾
      toast('♥ 하트 거품이 위에 나타났어요! 곧 사라져요'); note(784, 0, .12, .1, 'triangle'); note(1046, .1, .18, .1, 'triangle');
    } }
    if (!s.chaser && s.t > s.chaserAt) {
      s.chaser = {x: COLS/2, y: 1.5, sp: 1.3};
      toast('그림자 유령이 나타났어요! 빨리 끝내요'); sfx.chaser();
    }
  }
  if (s.chaser) {
    const c = s.chaser, dx = p.x - c.x, dy = (p.y - .6) - c.y, d = Math.hypot(dx, dy) || 1;
    c.sp = Math.min(4.6, c.sp + dt*.06); c.x += dx/d*c.sp*dt; c.y += dy/d*c.sp*dt;
    if (busy) { burst(c.x, c.y, '#8a64c8', 16); s.chaser = null; }
  }
  for (const b of s.bolts) {
    b.x += b.vx*dt; b.t += dt;
    for (const e of s.enemies) {
      const k = KINDS[e.kind];
      if (e.state !== 'dead' && !b.hit.has(e) && Math.abs(e.x - b.x) < (k.boss ? 1.3 : .8) && Math.abs((e.y - e.h/2) - b.y) < (k.boss ? 1.4 : .9)) { b.hit.add(e); strike(e, b.combo, 2); }
    }
  }
  s.bolts = s.bolts.filter(b => b.x > .5 && b.x < COLS - .5);
  for (const w of s.waters) { // 물살: 길을 따라 주르륵 흐르며 악당(과 토끼)을 싣고 감 (사용자 요청 2026-12-14)
    w.t += dt;
    if (!w.draining) {
      const y0 = w.y;
      w.dir ||= Math.sign(w.vx) || 1;
      w.vx = w.dir*(w.ground ? 7.5 : 1.4); // 발판 위는 옆으로 흐르고, 끝에서는 거의 똑바로 떨어짐
      const wasAir = w.vy > 4;
      if (moveBody(lv, w, dt) && wasAir) sfx.plop();
      if (w.hitWall) w.dir = -w.hitWall;
      w.snd = (w.snd || 0) - dt;
      if (w.snd <= 0) { w.snd = w.ground ? .06 + Math.random()*.06 : .11; sfx.gurgle(!w.ground); }
      if (w.y < y0 - 5 || w.t > 9) { w.draining = true; w.y = y0; }
      const last = w.trail[0];
      if (!last || Math.hypot(last.x - w.x, last.y - w.y) > .12) { w.trail.unshift({x: w.x, y: w.y}); if (w.trail.length > 50) w.trail.pop(); }
      if (w.vy > 3 && Math.random() < dt*25) s.parts.push({x: w.x + (Math.random() - .5)*.6, y: w.y - .2, vx: (Math.random() - .5)*3, vy: -2 - Math.random()*3, t: 0, life: .45, color: Math.random() < .5 ? '#7fd7ff' : '#d6f1ff', size: .14});
      for (const e of s.enemies) {
        if ((e.state !== 'live' && e.state !== 'trapped') || KINDS[e.kind].boss || Math.hypot(e.x - w.x, (e.y - e.h/2) - (w.y - .3)) > 1.1) continue;
        if (e.state === 'trapped') { strike(e, w.combo, 0); continue; }
        e.state = 'washed'; w.load.push(e); sfx.splash(true);
      }
      w.load.forEach((e, i) => { e.x = w.x - Math.sign(w.vx)*i*.4; e.y = w.y + .1; });
      if (!p.ride && p.dead <= 0 && w.t > .4 && w.trail.some(q => Math.hypot(q.x - p.x, q.y - p.y) < .6)) p.ride = w;
    } else {
      w.trail.pop(); w.trail.pop(); w.trail.pop();
      if (w.load.length) { for (const e of w.load) { e.state = 'live'; strike(e, w.combo, 0); } w.load = []; if (w.combo.kills >= 2) s.shake = .35; }
      if (!w.trail.length) w.dead = true;
    }
  }
  s.waters = s.waters.filter(w => !w.dead);
  for (const it of s.items) {
    it.t += dt;
    if (it.t > TUNE.itemLife) it.dead = true;
    else if (p.dead <= 0 && Math.hypot(it.x - p.x, (it.y - .45) - (p.y - .6)) < .9) { it.dead = true; useItem(it); }
  }
  s.items = s.items.filter(it => !it.dead);
  if (s.chaser && p.dead <= 0 && p.inv <= 0 && !s.cleared && Math.hypot(s.chaser.x - p.x, s.chaser.y - (p.y - .6)) < .8) hurt();
}
function spawnFloater(extra) { // 바닥에서 떠오르는 글자·특수 거품
  state.bubbles.push(Object.assign({x: 1.6 + Math.random()*(COLS - 3.2), y: (state.cam || 0) + VR - .3, vx: 0, vy: -1, r: .66, t: 0, phase: 'float', seed: Math.random()*6, trapped: null}, extra));
}
function spawnItem(lv = levelOf(state)) {
  const s = state, spots = [];
  for (let y = 3; y < ROWS - 1; y++) for (let x = 1; x < COLS - 1; x++) if (lv[y][x] === '#' && lv[y-1][x] !== '#' && lv[y-2][x] !== '#') spots.push({x: x + .5, y});
  if (!spots.length) return;
  const boss = isBossStage(s.index);
  const pool = Object.entries(ITEMS).filter(([k]) => !(k === 'umbrella' && (boss || s.index >= LEVELS.length - 4)) && !(k === 'potion' && boss));
  let r = Math.random()*pool.reduce((n, [, v]) => n + v.w, 0), kind = pool[0][0];
  for (const [k, v] of pool) if ((r -= v.w) < 0) { kind = k; break; }
  const spot = spots[Math.floor(Math.random()*spots.length)];
  s.items.push({kind, x: spot.x, y: spot.y, t: 0});
  burst(spot.x, spot.y - .5, '#ffe9a0', 12, true); sfx.item(true);
}
function useItem(it) {
  const s = state, info = ITEMS[it.kind];
  sfx.item(); bigPop(info.icon, it.x, it.y - 1); toast(info.name);
  if (it.kind === 'shoe' || it.kind === 'range' || it.kind === 'rapid') s.power[it.kind] = true;
  else if (it.kind === 'book') {
    const combo = {kills: 0, n: 0}; s.shake = .5; s.hitstop = .12; sfx.boom();
    for (const e of s.enemies) if (e.state !== 'dead') strike(e, combo, 5);
  } else if (it.kind === 'potion') {
    for (const e of s.enemies) if (!KINDS[e.kind].boss) e.state = 'dead';
    s.bubbles = s.bubbles.filter(b => !b.trapped);
    for (let k = 0; k < 26; k++) s.candies.push({x: 1.5 + Math.random()*(COLS - 3), y: 2 + Math.random()*3, vx: (Math.random() - .5)*4, vy: -2, w: .7, h: .7, value: 1000, t: 0, ground: false, hue: k % 3});
    s.clearAt = s.t + 9;
  } else if (it.kind === 'umbrella') { s.skip = 2; for (const e of s.enemies) e.state = 'dead'; s.bubbles = []; }
}
function strike(e, combo, bossDmg) { // 특수 거품·마법책: 악당을 바로 터뜨림
  const s = state, k = KINDS[e.kind];
  if (k.boss) { for (let i = 0; i < bossDmg && e.state === 'live'; i++) hitBoss(e); return; }
  if (e.state === 'trapped') { const b = s.bubbles.find(o => o.trapped === e); if (b) popBubble(b, combo); return; }
  if (e.state !== 'live') return;
  e.state = 'dead'; combo.kills++;
  const value = Math.min(TUNE.candyMax, TUNE.candy*2**(combo.kills - 1));
  s.candies.push({x: e.x, y: e.y - .3, vx: (Math.random() - .5)*7, vy: -10, w: .7, h: .7, value, t: 0, ground: false, hue: combo.kills % 3});
  burst(e.x, e.y - e.h/2, '#ffe9a0', 18, true); sfx.pop(combo.kills - 1);
  if (combo.kills >= 2) bigPop('연쇄 ×' + combo.kills + '!', e.x, e.y - e.h);
}
function fireSpecial(b) {
  const s = state, p = s.player, combo = {kills: 0, n: 0};
  if (b.special === 'thunder') { s.bolts.push({x: b.x, y: b.y, vx: (p.face || 1)*15, t: 0, hit: new Set(), combo}); sfx.zap(); bigPop('번개!', b.x, b.y); s.shake = .2; }
  else if (b.special === 'water') { s.waters.push({x: b.x, y: b.y, w: .6, h: .6, vx: (p.face || 1)*7.5, vy: 0, ground: false, t: 0, trail: [], load: [], combo}); sfx.splash(); bigPop('물살!', b.x, b.y); }
  else {
    s.shake = .5; s.hitstop = .1; sfx.boom(); bigPop('별 폭탄!', b.x, b.y);
    for (let k = 0; k < 3; k++) s.parts.push({x: b.x, y: b.y, vx: 0, vy: 0, g: 0, t: -k*.08, life: .6, ring: true, big: true, color: ['#ffe9a0', '#ffcf3a', '#ff9fd6'][k]});
    burst(b.x, b.y, '#ffdc74', 30, true);
    for (const e of s.enemies) if (e.state !== 'dead' && Math.hypot(e.x - b.x, (e.y - e.h/2) - b.y) < 3.4) strike(e, combo, 4);
  }
}
function gainLife(x, y) { // 1.76 (사용자): 목숨은 5개까지, 가득이면 +10,000점
  const s = state; sfx.life();
  if (s.lives < TUNE.maxLives) { s.lives++; s.popups.push({x, y, text: '♥ +1', t: 0, big: true}); }
  else { s.score += TUNE.fullLifeBonus; s.popups.push({x, y, text: '♥ 가득! +10,000', t: 0, big: true}); }
  updateHud();
}
function getLetter(b) {
  const s = state;
  s.letters[b.letter] = true; sfx.letter(b.letter); burst(b.x, b.y, '#ffe9a0', 16, true);
  bigPop(WORD[b.letter] + '!', b.x, b.y); updateWord();
  if (s.letters.every(Boolean) && !s.wordDone) { // 판이 끝나는 중에 마지막 글자를 먹어도 목숨은 꼭 늘림
    s.wordDone = true; gainLife(s.player.x, s.player.y - 1.6);
    if (!s.cleared) {
      toast('달토끼버블건 완성! ♥ 하나 더, 다음 판으로!');
      for (const e of s.enemies) e.state = 'dead';
      s.bubbles.forEach(o => { o.dead = true; o.trapped = null; });
    } else toast('달토끼버블건 완성! ♥ 하나 더!');
  }
}
function trapLimit() { const s = state; return Math.max(TUNE.trapTimeMin, TUNE.trapTime - s.lap - s.index*.15)*(s.hurried ? .6 : 1); }
function hitBoss(e) {
  e.hp--; e.flash = .15; state.shake = .12; sfx.bossHit(); addScore(100, e.x, e.y - e.h, true);
  if (e.hp <= Math.ceil(e.maxHp/2)) e.angry = true;
  if (e.hp <= 0) { // 큰 거품에 갇힘
    state.bubbles.push({x: e.x, y: e.y - e.h/2, vx: 0, vy: 0, r: KINDS[e.kind].trapR, t: 0, phase: 'float', seed: 1, trapped: e, boss: true});
    e.state = 'trapped'; state.hitstop = .2; state.shake = .4; bigPop('대장을 가뒀다!', e.x, e.y - e.h); sfx.trap();
  }
}
function hurt() {
  const s = state, p = s.player;
  s.lives--; s.power = {}; updateHud(); p.dead = 1.3; p.vy = -12; s.shake = .4;
  burst(p.x, p.y - .6, '#ff9fd6', 18); sfx.hurt(); navigator.vibrate?.(60);
}
function burst(x, y, color, n, stars) {
  for (let k = 0; k < n; k++) {
    const a = Math.random()*Math.PI*2, v = 2 + Math.random()*(stars ? 7 : 4);
    state.parts.push({x, y, vx: Math.cos(a)*v, vy: Math.sin(a)*v - (stars ? 3 : 1), t: 0, life: .5 + Math.random()*.5, color, star: stars && k % 3 !== 0, size: stars && k % 3 !== 0 ? .6 : .18});
  }
  if (stars) state.parts.push({x, y, vx: 0, vy: 0, g: 0, t: 0, life: .4, ring: true, color});
}
function bigPop(text, x, y) { state.popups = state.popups.filter(q => !q.gold); state.popups.push({x, y: y - .3, text, t: 0, big: true, gold: true}); }

// ---------- 판 끝·게임 끝 ----------
function stageClear() {
  const s = state;
  s.cleared = true;
  const left = s.candies.filter(c => !c.got);
  if (left.length) { // 남은 별사탕은 한 번에 모아서 점수 하나로 (글씨 겹침 방지)
    left.forEach(c => { c.got = true; burst(c.x, c.y - .4, '#ffdc74', 8); });
    addScore(left.reduce((n, c) => n + c.value, 0), COLS/2, ROWS*.66); sfx.candy();
  }
  if (s.practice) return;
  const last = s.index === LEVELS.length - 1;
  const stageNo = stageNumber();
  if (stageNo > rec.bestStage) { rec.bestStage = stageNo; save(); }
  celebrate(last ? '모두 깼다!' : '판 ' + stageNo + ' 클리어!', last);
  const wait = last ? 4200 : 0; // 마지막 판(30판)은 큰 축하가 끝난 뒤 다음 바퀴로 (사용자 요청 2026-12-17)
  later(() => { if (state === s && s.phase !== 'over') { s.lifting = true; sfx.bounce(); } }, 900 + wait);
  later(() => {
    if (!state || state !== s || s.phase === 'over') return;
    s.lifting = false; s.arrive = 1;
    if (last) { s.lap++; s.index = 0; toast(s.lap + 1 + '바퀴째! 악당이 더 빨라져요'); } else { s.index = Math.min(LEVELS.length - 1, s.index + 1 + s.skip); s.skip = 0; }
    loadStage(); updateHud();
  }, 2000 + wait);
}
function celebrate(text, big) {
  const s = state, {t} = view;
  const flash = document.createElement('div'); flash.id = 'bub-flash'; shell.append(flash);
  const word = document.createElement('div'); word.id = 'bub-big'; word.textContent = text; shell.append(word);
  if (big) word.style.fontSize = '48px';
  for (let k = 0; k < (big ? 70 : 44); k++) {
    const a = Math.random()*Math.PI*2, v = 4 + Math.random()*9;
    s.parts.push({x: COLS/2, y: ROWS*.45, vx: Math.cos(a)*v, vy: Math.sin(a)*v - 4, t: 0, life: 1.4 + Math.random()*.6,
      color: ['#ffe9a0', '#ffd36b', '#ff9fd6', '#7fd7ff', '#fff'][k % 5], star: true, size: .7 + Math.random()*.6});
  }
  s.shake = .3; sfx.jingle(big);
  if (big) { finale(word); return; }
  later(() => { flash.remove(); word.remove(); }, 2100);
  void t;
}
// 30판을 모두 깼을 때만: 불꽃이 다섯 번 더 터지고, 축하 글과 점수가 남아 있다가 다음 바퀴로 (사용자 요청 2026-12-17)
function finale(word) {
  const s = state;
  word.classList.add('finale');
  const sub = document.createElement('div'); sub.id = 'bub-sub';
  sub.textContent = '축하해요! ' + (s.lap ? s.lap + 1 + '바퀴째 ' : '') + LEVELS.length + '판 모두 깼어요 · 점수 ' + s.score.toLocaleString('ko-KR'); shell.append(sub);
  const spots = [[.25, .3], [.75, .25], [.5, .18], [.2, .55], [.8, .5]];
  spots.forEach(([fx, fy], k) => later(() => {
    if (state !== s) return;
    const x = COLS*fx, y = ROWS*fy, colors = ['#ffe9a0', '#ff9fd6', '#7fd7ff', '#b6ff9f', '#fff'];
    for (let n = 0; n < 60; n++) {
      const a = Math.random()*Math.PI*2, v = 3 + Math.random()*8;
      s.parts.push({x, y, vx: Math.cos(a)*v, vy: Math.sin(a)*v - 2, g: 4, t: 0, life: 1.2 + Math.random()*.7,
        color: colors[(n + k) % 5], star: n % 2 === 0, size: n % 2 ? .22 : .6 + Math.random()*.5});
    }
    for (let r = 0; r < 3; r++) s.parts.push({x, y, vx: 0, vy: 0, g: 0, t: -r*.1, life: .7, ring: true, big: true, color: colors[(k + r) % 5]});
    const f = document.createElement('div'); f.id = 'bub-flash'; f.className = 'finale'; shell.append(f); later(() => f.remove(), 700);
    s.shake = .35; thump(140, .35, .45); note([523, 659, 784, 880, 1046][k], 0, .5, .1, 'triangle', [523, 659, 784, 880, 1046][k]*.5);
  }, 700 + k*600));
  later(() => { // 팡파르: 도-미-솔-도 화음 + 쿵
    [[262, 330, 392, 523], [349, 440, 523, 698], [392, 494, 587, 784], [523, 659, 784, 1046]].forEach((ch, k) =>
      ch.forEach(hz => { note(hz, k*.28, k === 3 ? 1.4 : .3, .07, 'triangle'); note(hz/2, k*.28, k === 3 ? 1.4 : .3, .03, 'sine'); }));
    thump(130, .6, .5);
  }, 1300);
  later(() => { shell.querySelectorAll('#bub-flash').forEach(n => n.remove()); word.remove(); sub.remove(); }, 6000);
}
function gameOver() {
  const s = state;
  s.phase = 'over';
  const best = s.score > rec.bestScore;
  if (best) rec.bestScore = s.score;
  rec.bestStage = Math.max(rec.bestStage, stageNumber());
  save();
  showResult('게임 끝', (best ? '최고 점수! ' : '') + '점수 ' + s.score.toLocaleString('ko-KR') + ' · 판 ' + stageNumber(),
    [['오락실로', leave], ['처음부터', () => newGame(false)], ['이어하기', continueGame, true]]);
}
function continueGame() { // 1.78 (사용자): 이어하기 — 판은 그대로, 점수 0·목숨 처음대로
  const s0 = state;
  cleanup();
  state = {practice: false, index: s0.index, lap: s0.lap, score: 0, lives: TUNE.lives, nextLife: TUNE.extraLife, phase: 'play', paused: false,
    tutorial: 0, shake: 0, hitstop: 0, letters: Array(6).fill(false), power: {}, skip: 0};
  el('result').hidden = true; el('pad').hidden = false; el('guide').hidden = true;
  loadStage(); closeDialog(); updateHud(); syncMusic();
  toast('이어하기! ' + stageNumber() + '판부터, 점수는 0부터');
}
function showResult(title, message, buttons) {
  el('pad').hidden = true; el('result').hidden = false;
  el('rtitle').textContent = title; el('rmsg').textContent = message;
  const r = el('rrec');
  r.hidden = state.practice;
  r.textContent = '기록 · 최고 점수 ' + rec.bestScore.toLocaleString('ko-KR') + ' · 최고 판 ' + rec.bestStage;
  const actions = el('ractions'); actions.replaceChildren();
  for (const [label, fn, primary] of buttons) {
    const b = document.createElement('button'); b.textContent = label; b.onclick = fn; if (primary) b.className = 'primary';
    actions.append(b);
  }
  actions.lastChild.focus({preventScroll: true});
  syncMusic();
}

// ---------- 연습 판 ----------
const lesson = [
  ['왼쪽 아래를 누른 채 <b>좌우로 밀어</b> 걸어 보세요. (PC: ←→)', 'move'],
  ['<b>점프</b> 단추로 뛰어 보세요. 발판은 아래에서 뚫고 올라갈 수 있어요. (PC: ↑·Space)', 'jump'],
  ['<b>버블 총</b>으로 먹구름 도깨비를 쏴서 거품에 가둬요! (PC: X)', 'fire'],
  ['갇힌 거품에 <b>몸으로 부딪쳐</b> 터뜨려요. 거품은 위로 떠올라요.', null],
  ['떨어진 <b>별사탕</b>을 주워요. 여러 마리를 한 번에 터뜨리면 점수가 두 배씩!', null]
];
function teach(n) {
  const s = state; s.tutorial = n;
  shell.querySelectorAll('.bub-target').forEach(b => b.classList.remove('bub-target'));
  if (n > lesson.length) return;
  const [msg, target] = lesson[n-1];
  el('instruction').innerHTML = msg;
  if (target === 'move') { el('left').classList.add('bub-target'); el('right').classList.add('bub-target'); }
  else if (target) el(target).classList.add('bub-target');
}
function finishLesson() {
  state.tutorial = 9; teach(9); el('guide').hidden = true;
  celebrate('연습 끝!', false);
  later(() => showResult('연습 끝! 이제 진짜 판이에요', '악당 몸에 닿으면 목숨이 줄어요. 갇힌 악당은 오래 두면 빠져나와요.', [['시작하기', finishTutorial, true]]), 1500);
}
function finishTutorial() { rec.learned = true; save(); newGame(false); }
el('skip').onclick = finishTutorial;

// ---------- 그리기 ----------
function draw() {
  const s = state; if (!s) return;
  view.oy = view.oy0 - (s.cam || 0)*view.t;
  const {W, H, t, ox, oy, dpr} = view;
  bgLayer ||= buildBg();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const sy = Math.round((s.cam || 0)*t*dpr), lift = s.lift ? s.lift*H*dpr : 0;
  ctx.fillStyle = themeOf(s).sky[0]; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bgLayer, 0, sy, canvas.width, canvas.height, 0, lift, canvas.width, canvas.height);
  ctx.setTransform(dpr, 0, 0, dpr, 0, lift);
  if (s.shake > 0) { const m = s.shake*14; ctx.translate((Math.random() - .5)*m, (Math.random() - .5)*m); }
  ctx.imageSmoothingEnabled = false;
  const X = x => ox + x*t, Y = y => oy + y*t;
  const sprite = (img, cx, foot, w, flip, alpha = 1) => {
    if (!img || (img instanceof HTMLImageElement && !ready(img))) return false;
    const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height, h = w*ih/iw;
    ctx.save(); ctx.globalAlpha = alpha; ctx.translate(X(cx), Y(foot));
    if (flip) ctx.scale(-1, 1);
    ctx.drawImage(img, -w*t/2, -h*t, w*t, h*t); ctx.restore(); return true;
  };
  const now = s.t;
  // 별사탕
  for (const c of s.candies) {
    const color = ['#ff9fd6', '#7ad1a8', '#ffdc74'][c.hue];
    ctx.save(); ctx.translate(X(c.x), Y(c.y - .4 - (c.ground ? Math.abs(Math.sin(now*4 + c.x))*.15 : 0)));
    ctx.rotate(c.ground ? 0 : now*8); ctx.shadowColor = color; ctx.shadowBlur = 12;
    ctx.fillStyle = color; ctx.font = '900 ' + Math.round(t*.95) + 'px serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('✦', 0, 0); ctx.restore();
  }
  // 악당
  for (const e of s.enemies) {
    if (e.state !== 'live') continue;
    const k = KINDS[e.kind], bob = Math.abs(Math.sin(now*9 + e.x))*.08;
    let img = IMG[k.img];
    if (!ready(img)) img = IMG.cloud;
    if (e.cracked && !e.angry && !e.flash && ready(IMG[k.img])) img = tint(k.img, 'rgba(255,210,120,.35)');
    if (e.warn && Math.sin(state.t*18) > -.3 && ready(IMG[k.img])) img = tint(k.img, 'rgba(255,225,80,.75)');
    else if (e.angry || e.flash > 0) img = tint(ready(IMG[k.img]) ? k.img : 'cloud', e.flash > 0 ? 'rgba(255,255,255,.7)' : 'rgba(255,50,100,.5)');
    ctx.save();
    const facing = k.fly ? e.fx : e.dir;
    sprite(img, e.x, e.y - bob, k.w*1.05, (k.faceLeft ? facing > 0 : facing < 0) && k.img !== 'cloud' && !k.boss);
    ctx.restore();
    if (k.boss) { // 대장 체력 줄
      const full = e.maxHp, bw = 2.4*t;
      ctx.fillStyle = '#2a1240'; ctx.fillRect(X(e.x) - bw/2, Y(e.y - e.h) - 14, bw, 8);
      ctx.fillStyle = '#ff7ab0'; ctx.fillRect(X(e.x) - bw/2 + 1, Y(e.y - e.h) - 13, (bw - 2)*Math.max(0, e.hp)/full, 6);
      if (e.warn) { // 내려오기 예고: 큰 노란 ! 와 아래 화살표
        const cx = X(e.x), bx = cx + (e.x < COLS/2 ? 1 : -1)*1.9*t, by = Y(e.y - e.h*.6) - Math.abs(Math.sin(state.t*9))*6, r = 17*t/40;
        ctx.fillStyle = '#ffe14d'; ctx.strokeStyle = '#2a1240'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(bx, by, Math.max(16, r), 0, 7); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#2a1240'; ctx.font = '900 26px MoonJua,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('!', bx, by + 1);
        ctx.fillStyle = '#ffe14d'; const ay = Y(e.y) + 10 + Math.abs(Math.sin(state.t*9))*8; ctx.beginPath(); ctx.moveTo(cx - 16, ay); ctx.lineTo(cx + 16, ay); ctx.lineTo(cx, ay + 16); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
    }
  }
  // 대장 구슬
  for (const o of s.orbs) {
    ctx.save(); ctx.translate(X(o.x), Y(o.y)); ctx.rotate(o.t*6);
    ctx.shadowColor = o.color; ctx.shadowBlur = 14; ctx.fillStyle = '#2a1050';
    ctx.beginPath(); ctx.arc(0, 0, t*.32, 0, 7); ctx.fill();
    ctx.strokeStyle = o.color; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, t*.22, 0, 4.4); ctx.stroke(); ctx.restore();
  }
  // 아이템
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const it of s.items) {
    if (it.t > TUNE.itemLife - 3 && Math.floor(now*8) % 2) continue;
    ctx.font = Math.round(t*1.05) + 'px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",system-ui,sans-serif';
    ctx.fillText(ITEMS[it.kind].icon, X(it.x), Y(it.y - .55 - Math.abs(Math.sin(now*3))*.15));
  }
  // 물살
  for (const w of s.waters) { // 도트 물줄기: 픽셀 칸을 쌓고, 밝은 물빛이 흐름을 따라 움직임
    const px = Math.max(2, Math.round(t/8)), cells = new Map(), n = w.trail.length;
    w.trail.forEach((q, i) => {
      const R2 = Math.max(1.6, 3.3*(1 - i/Math.max(n, 1)*.45)), cx = Math.round(X(q.x)/px), cy = Math.round(Y(q.y - .3)/px), r = Math.ceil(R2);
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (dx*dx + dy*dy > R2*R2) continue;
        const k = (cx + dx) + ',' + (cy + dy);
        if (!cells.has(k) || cells.get(k) > i) cells.set(k, i);
      }
    });
    const flow = Math.floor(now*18);
    for (const [k, i] of cells) {
      const [gx, gy] = k.split(',').map(Number);
      const edge = !cells.has((gx-1) + ',' + gy) || !cells.has((gx+1) + ',' + gy) || !cells.has(gx + ',' + (gy-1)) || !cells.has(gx + ',' + (gy+1));
      const top = !cells.has(gx + ',' + (gy-2));
      ctx.fillStyle = edge ? '#1b4fb0' : (i*2 + gx + gy - flow) % 11 === 0 || (i - flow) % 9 === 0 && (gx + gy) % 2 ? '#e4f6ff' : top ? '#8fd8ff' : '#3a9cff';
      ctx.fillRect(gx*px, gy*px, px, px);
    }
    for (const e of w.load) { const img = IMG[KINDS[e.kind].img]; if (ready(img)) { ctx.save(); ctx.translate(X(e.x), Y(e.y - .5)); ctx.rotate(now*9 + e.seed); const z = t*.95; ctx.drawImage(img, -z/2, -z/2, z, z*img.naturalHeight/img.naturalWidth); ctx.restore(); } }
  }
  ctx.globalAlpha = 1;
  // 번개
  for (const b of s.bolts) {
    ctx.lineJoin = 'round'; ctx.beginPath();
    for (let i = 0; i <= 7; i++) { const xx = X(b.x - Math.sign(b.vx)*i*.38), yy = Y(b.y + (i % 2 ? .4 : -.4)*(Math.random()*.5 + .75)); i ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy); }
    ctx.strokeStyle = '#ffd23a'; ctx.lineWidth = Math.max(6, t*.3); ctx.stroke();
    ctx.strokeStyle = '#fff8c8'; ctx.lineWidth = Math.max(2, t*.1); ctx.stroke();
  }
  // 그림자 유령 (무적 추격자)
  if (s.chaser) sprite(ready(IMG.chaser) ? IMG.chaser : tint('boss', 'rgba(35,8,55,.8)'), s.chaser.x, s.chaser.y + 1.25 + Math.sin(s.t*5)*.12, 2.1, s.player.x < s.chaser.x, .97); // 먹구름 유령 (사용자 선택 D)
  // 토끼
  const p = s.player;
  if (!(p.dead > 0 && s.lives <= 0 && p.dead < .6)) {
    const blink = p.inv > 0 && Math.floor(now*12) % 2;
    const squash = p.land > 0 ? 1 - p.land*.4 : !p.ground ? 1.06 : 1 + Math.sin(now*14)*(p.vx ? .04 : .015);
    if (s.moon && !s.cleared) { // 탑 꼭대기 달: 반짝이며 둥실
    const mx = X(s.moon.x), my = Y(s.moon.y + Math.sin(now*2)*.15), R = t*.95;
    ctx.save(); ctx.fillStyle = '#ffdc7440'; ctx.beginPath(); ctx.arc(mx, my, R*1.8 + Math.sin(now*4)*t*.15, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = '#ffe28c'; ctx.beginPath(); ctx.arc(mx, my, R, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = themeOf(s).sky[0]; ctx.beginPath(); ctx.arc(mx + R*.45, my - R*.3, R*.8, 0, Math.PI*2); ctx.fill(); ctx.restore();
  }
  if (p.inBubble) { ctx.save(); ctx.strokeStyle = '#dff4ff'; ctx.lineWidth = Math.max(3, t*.12); ctx.fillStyle = '#7fd7ff33'; ctx.beginPath(); ctx.arc(X(p.x), Y(p.y - .6), t*1.05, 0, Math.PI*2); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#ffffffcc'; ctx.beginPath(); ctx.arc(X(p.x - .4), Y(p.y - 1.05), t*.18, 0, Math.PI*2); ctx.fill(); ctx.restore(); }
  ctx.save(); ctx.translate(X(p.x), Y(p.y)); ctx.scale(1/Math.sqrt(squash), squash);
    if (p.dead > 0) ctx.rotate((1.3 - p.dead)*8);
    const img = IMG.rabbit, w = 1.45, mv = IMG.moves;
    if (ready(mv)) { // 1.80 (사용자): 동작 그림 6장 — 0 서기 1·2 걷기 3 착지 4 점프 5 쏘기 (review/토끼동작시안.png ①②③④⑤⑧)
      const f = p.dead > 0 || p.inBubble ? 0 : p.shotPose > 0 ? 5 : !p.ground ? 4 : p.land > 0 ? 3 : p.vx ? [0, 1, 0, 2][Math.floor(p.moved/.6) % 4] : 0;
      const fw = mv.naturalWidth/6, fh = mv.naturalHeight, W = 1.8913*t, H = W*fh/fw; // 원본 그림과 같은 크기, 비율 그대로
      ctx.globalAlpha = blink ? .35 : 1; if (p.face < 0) ctx.scale(-1, 1);
      ctx.drawImage(mv, f*fw, 0, fw, fh, -W*.5153, -H*.989, W, H);
    } else if (ready(img)) {
      ctx.globalAlpha = blink ? .35 : 1; if (p.face < 0) ctx.scale(-1, 1);
      const h = w*img.naturalHeight/img.naturalWidth;
      ctx.drawImage(img, -w*t/2, -h*t, w*t, h*t);
    } else { ctx.fillStyle = '#fff6f8'; ctx.fillRect(-t*.4, -t*1.2, t*.8, t*1.2); }
    ctx.restore();
  }
  // 거품
  ctx.imageSmoothingEnabled = true;
  for (const b of s.bubbles) {
    const r = b.r*t*(1 + (b.phase === 'shot' ? Math.min(0, b.t*3 - .4) : 0));
    const x = X(b.x), y = Y(b.y);
    if (b.special && ready(IMG['sp-' + b.special])) { const z = r*2.3; ctx.drawImage(IMG['sp-' + b.special], x - z/2, y - z/2, z, z); continue; }
    if (b.heart) { // 1.77 (사용자): 투명 거품 안에 작은 하트 + 반짝이, 크기 줄임
      const left = b.life - b.t;
      if (left < 2 && Math.sin(b.t*22) < -.4) continue;
      const hs = r*.68, hy = y + Math.sin(b.t*3)*r*.06;
      ctx.save(); ctx.translate(x, hy); ctx.rotate(Math.sin(b.t*2.2)*.12);
      const hg = ctx.createLinearGradient(0, -hs, 0, hs);
      hg.addColorStop(0, '#ff9fcf'); hg.addColorStop(1, '#f0307e');
      ctx.fillStyle = hg; ctx.beginPath();
      ctx.moveTo(0, hs*.75); ctx.bezierCurveTo(-hs*1.25, -hs*.05, -hs*.62, -hs*1.05, 0, -hs*.42);
      ctx.bezierCurveTo(hs*.62, -hs*1.05, hs*1.25, -hs*.05, 0, hs*.75); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.ellipse(-hs*.42, -hs*.42, hs*.2, hs*.12, -.6, 0, 7); ctx.fill();
      ctx.restore();
      const twinkle = (sx, sy, z, ph, col) => { // 네 갈래 반짝이: 커졌다 작아짐
        const k = Math.max(0, Math.sin(b.t*4.5 + ph)); if (k < .05) return; const q = z*k;
        ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(sx, sy - q); ctx.lineTo(sx + q*.22, sy - q*.22); ctx.lineTo(sx + q, sy); ctx.lineTo(sx + q*.22, sy + q*.22);
        ctx.lineTo(sx, sy + q); ctx.lineTo(sx - q*.22, sy + q*.22); ctx.lineTo(sx - q, sy); ctx.lineTo(sx - q*.22, sy - q*.22); ctx.closePath(); ctx.fill();
      };
      twinkle(x + r*.5, hy - r*.5, r*.5, 0, '#fff');
      twinkle(x - r*.58, hy + r*.22, r*.36, 2.1, '#ffe9a0');
      twinkle(x + r*.4, hy + r*.55, r*.3, 4.2, '#fff');
      twinkle(x + r*1.15, hy - r*.8, r*.48, 1.2, '#ffe9a0'); // 거품 바깥 반짝
      twinkle(x - r*1.1, hy - r*.65, r*.36, 3.3, '#fff');
      // 아래로 내려가 보통 거품(투명)을 위에 덧그림
    }
    if (b.letter != null) { // 글자 거품: 무지개 거품 + 큰 글자
      const g2 = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
      ['#ff9fd6', '#ffe094', '#9ff0c0', '#7fd7ff', '#c9a3ff'].forEach((c, i) => g2.addColorStop(i/4, c));
      ctx.fillStyle = g2; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(2, t*.08); ctx.stroke();
      ctx.font = '900 ' + Math.round(r*1.15) + 'px MoonJua,system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 4; ctx.strokeStyle = '#4a1a6a'; ctx.strokeText(WORD[b.letter], x, y + 1); ctx.fillStyle = '#fff'; ctx.fillText(WORD[b.letter], x, y + 1);
      continue;
    }
    if (b.trapped) {
      const e = b.trapped, k = KINDS[e.kind], img = ready(IMG[k.img]) ? IMG[k.img] : IMG.cloud;
      if (ready(img)) {
        const w = b.r*1.45*t, h = w*img.naturalHeight/img.naturalWidth;
        ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(now*10 + b.seed)*.15); ctx.globalAlpha = .9;
        ctx.imageSmoothingEnabled = false; ctx.drawImage(img, -w/2, -h/2, w, h); ctx.restore();
      }
    }
    const limit = trapLimit();
    const warn = b.trapped && !s.practice && b.t > limit - 2 && Math.floor(now*8) % 2;
    const g = ctx.createRadialGradient(x - r*.35, y - r*.35, r*.1, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(.4, 'rgba(160,220,255,.18)'); g.addColorStop(1, warn ? 'rgba(255,90,140,.5)' : 'rgba(122,209,255,.42)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    ctx.strokeStyle = warn ? '#ff9fd6' : '#e6f7ff'; ctx.lineWidth = Math.max(2, t*.08); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(x - r*.42, y - r*.45, r*.16, r*.1, -.7, 0, 7); ctx.fill();
  }
  // 효과
  for (const q of s.parts) {
    const a = 1 - q.t/q.life;
    ctx.globalAlpha = Math.max(0, a);
    if (q.ring) { ctx.strokeStyle = q.color; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(X(q.x), Y(q.y), t*(.4 + Math.max(0, q.t)*(q.big ? 10 : 4)), 0, 7); ctx.stroke(); }
    else if (q.star) { ctx.fillStyle = q.color; ctx.shadowColor = q.color; ctx.shadowBlur = 10; ctx.font = '900 ' + Math.round(t*q.size*1.4) + 'px serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('✦', X(q.x), Y(q.y)); ctx.shadowBlur = 0; }
    else if (q.streak) { ctx.fillStyle = q.color; const z = t*q.size; ctx.fillRect(X(q.x) - z*4, Y(q.y) - z/2, z*8, z); }
    else { ctx.fillStyle = q.color; const z = t*q.size; ctx.fillRect(X(q.x) - z/2, Y(q.y) - z/2, z, z); }
  }
  ctx.globalAlpha = 1;
  // 점수 글씨
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const q of s.popups) {
    const size = q.big ? 24 : 16;
    ctx.globalAlpha = Math.min(1, (1.1 - q.t)*3);
    ctx.font = '900 ' + size + 'px MoonJua,system-ui,sans-serif'; ctx.lineWidth = 4; ctx.strokeStyle = '#4a1a6a';
    const x = Math.max(60, Math.min(W - 60, X(q.x)));
    ctx.strokeText(q.text, x, Y(q.y)); ctx.fillStyle = q.gold ? '#ffe9a0' : '#fff'; ctx.fillText(q.text, x, Y(q.y));
  }
  ctx.globalAlpha = 1;
  void H;
}

// ---------- 흐름 ----------
let pending = [];
function later(fn, ms) { pending.push(setTimeout(fn, ms)); }
function cleanup() {
  pending.forEach(clearTimeout); pending = [];
  shell.querySelectorAll('#bub-flash,#bub-big,#bub-sub').forEach(n => n.remove());
  for (const k in touch) touch[k] = false;
  acts.clear();
  shell.querySelectorAll('#bub-pad .on').forEach(b => b.classList.remove('on'));
}
function loop(now) {
  frame = requestAnimationFrame(loop);
  if (!state) return;
  const dt = Math.min(.1, (now - last)/1000 || 0); last = now;
  if (!state.paused && el('overlay').hidden) {
    acc += dt;
    while (acc >= 1/60) { step(1/60); acc -= 1/60; }
  }
  draw();
}
function start() {
  document.getElementById('home').hidden = true; shell.hidden = false;
  layout();
  newGame(!rec.learned);
  cancelAnimationFrame(frame); last = performance.now(); acc = 0; frame = requestAnimationFrame(loop);
  shell.focus({preventScroll: true});
}
function leave() {
  cleanup(); cancelAnimationFrame(frame);
  shell.hidden = true; state = null; syncMusic();
  document.getElementById('home').hidden = false;
  window.moonlightArcade.refreshHomeRecords?.();
  document.querySelector('[data-game="bubble"]')?.focus({preventScroll: true});
}
function dialog(title, message, buttons) {
  el('overlay').hidden = false; el('heading').textContent = title; el('message').textContent = message;
  const actions = el('actions'); actions.replaceChildren();
  for (const [label, fn, primary] of [...buttons].sort((a, b) => !!b[2] - !!a[2])) {
    const b = document.createElement('button'); b.textContent = label; b.onclick = fn; if (primary) b.className = 'primary';
    actions.append(b);
  }
  actions.firstChild.focus();
  syncMusic();
}
function closeDialog() { el('overlay').hidden = true; if (state) state.paused = false; shell.focus({preventScroll: true}); syncMusic(); }
function pause() {
  if (!state || state.phase === 'over' || !el('overlay').hidden || !el('result').hidden) return;
  state.paused = true;
  for (const k in touch) touch[k] = false;
  dialog('일시정지', 'PC: ←→ 이동 · ↑/Space 점프 · X 쏘기 · Esc 계속', [
    ['오락실로', leave], ...(state.practice ? [] : [['처음부터', () => newGame(false)]]),
    ['연습 다시 하기', () => newGame(true)], ['계속', closeDialog, true]]);
}
function toast(text) {
  const n = el('toast'); n.hidden = true; n.textContent = text; void n.offsetWidth; n.hidden = false;
  clearTimeout(toast.timer); toast.timer = setTimeout(() => { n.hidden = true; }, 1800);
}
document.addEventListener('visibilitychange', () => { if (document.hidden && state && !shell.hidden) pause(); });
el('back').onclick = leave; el('pause').onclick = pause;

// ---------- 조작: 단추(터치·마우스) ----------
// 건·점프: 엄지를 떼지 않고 건↔점프로 밀면 넘어가고, 두 단추 사이에 걸치면 둘 다 눌림
const acts = new Map();
function coverAt(x, y) {
  const o = {};
  for (const n of ['fire', 'jump']) { const r = el(n).getBoundingClientRect(); o[n] = Math.hypot(x - (r.left + r.width/2), y - (r.top + r.height/2)) <= r.width/2 + 9; }
  return o;
}
function syncActs() {
  const wasJump = touch.jump, wasFire = touch.fire;
  for (const n of ['fire', 'jump']) { touch[n] = [...acts.values()].some(a => a[n]); el(n).classList.toggle('on', touch[n]); }
  if (touch.jump && !wasJump) jumpQueued = TUNE.jumpBuffer; // 누르는 순간 바로 점프
  if (touch.fire && !wasFire) fireQueued = TUNE.fireBuffer;
}
for (const n of ['fire', 'jump']) {
  const b = el(n);
  b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture?.(e.pointerId); const c = coverAt(e.clientX, e.clientY); c[n] = true; acts.set(e.pointerId, c); syncActs(); });
  b.addEventListener('pointermove', e => { if (acts.has(e.pointerId)) { acts.set(e.pointerId, coverAt(e.clientX, e.clientY)); syncActs(); } });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, e => { if (acts.delete(e.pointerId)) syncActs(); });
}
// 방향키: 쉬는 자리(◀●▶) 근처를 누르면 그 자리가 가운데 → ◀ 쪽을 톡 치면 바로 왼쪽.
// 그 밖을 누르면 누른 곳에 생김. 살짝만 밀어도 몸이 돌고, 조금 더 밀면 걸음. 멀리 밀면 받침이 손가락을 따라옴.
const pad = el('move'), stick = el('stick');
let moveId = null, ox = 0, padK = 1;
function moveFrom(e) {
  const R = 34*padK, dead = 6*padK, turn = 2.5*padK;
  let dx = e.clientX - ox;
  if (Math.abs(dx) > R) { ox += dx - Math.sign(dx)*R; dx = Math.sign(dx)*R; stick.style.setProperty('--sx', (ox - pad.getBoundingClientRect().left) + 'px'); }
  stick.style.setProperty('--kx', dx + 'px');
  const right = dx > dead, left = dx < -dead;
  if (Math.abs(dx) > turn && state?.player && state.player.dead <= 0) state.player.face = Math.sign(dx);
  touch.left = left; touch.right = right;
  el('left').classList.toggle('on', left); el('right').classList.toggle('on', right);
}
pad.addEventListener('pointerdown', e => {
  e.preventDefault(); if (moveId !== null) return;
  moveId = e.pointerId; pad.setPointerCapture?.(e.pointerId);
  padK = parseFloat(getComputedStyle(shell).getPropertyValue('--k')) || 1;
  const r = pad.getBoundingClientRect(), sr = stick.getBoundingClientRect();
  const cx = sr.left + sr.width/2, cy = sr.top + sr.height/2;
  if (Math.abs(e.clientX - cx) < sr.width*.75 && Math.abs(e.clientY - cy) < sr.height*.75) {
    ox = cx; // 쉬는 자리 그대로: 누른 쪽으로 바로
  } else {
    ox = e.clientX;
    stick.style.setProperty('--sx', (e.clientX - r.left) + 'px');
    stick.style.setProperty('--sy', Math.max(40, Math.min(r.height - 44, e.clientY - r.top)) + 'px');
  }
  pad.classList.add('held'); moveFrom(e);
});
pad.addEventListener('pointermove', e => { if (e.pointerId === moveId) moveFrom(e); });
const moveOff = e => {
  if (e.pointerId !== moveId) return; moveId = null; touch.left = touch.right = false;
  el('left').classList.remove('on'); el('right').classList.remove('on'); pad.classList.remove('held');
  for (const v of ['--sx', '--sy', '--kx']) stick.style.removeProperty(v);
};
for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(ev, moveOff);
shell.addEventListener('contextmenu', e => e.preventDefault());
// 메뉴·결과·일시정지 단추를 누르면 부드러운 '톡'
shell.addEventListener('click', e => { if (e.target.closest?.('button') && !e.target.closest('#bub-pad')) { unlock(); sfx.ui(); } }, true);

// ---------- 조작: 키보드 ----------
const KEYMAP = {arrowleft: 'left', a: 'left', arrowright: 'right', d: 'right', arrowup: 'jump', w: 'jump', ' ': 'jump', x: 'fire', j: 'fire', k: 'fire', z: 'fire'};
shell.addEventListener('keydown', e => {
  if (!state) return;
  const key = e.key.toLowerCase();
  if (key === 'escape') {
    e.preventDefault(); if (e.repeat) return;
    if (!el('overlay').hidden && el('heading').textContent === '일시정지') closeDialog(); else pause();
    return;
  }
  const name = KEYMAP[key];
  if (!name || !el('overlay').hidden || e.target.closest?.('button') && key === ' ') return;
  e.preventDefault();
  if (name === 'jump' && !e.repeat) jumpQueued = TUNE.jumpBuffer;
  if (name === 'fire' && !e.repeat) fireQueued = TUNE.fireBuffer;
  keys[name] = true;
});
shell.addEventListener('keyup', e => { const name = KEYMAP[e.key.toLowerCase()]; if (name) keys[name] = false; });
window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

if (location.pathname.includes('/review/')) {
  window.__bub = () => state;
  window.__bubStage = n => { state.practice = false; state.tutorial = 0; el('guide').hidden = true; teach(99); state.index = (n - 1) % LEVELS.length; loadStage(); updateHud(); };
  window.__bubGod = () => { state.player.inv = 1e9; };
  window.__bubClear = () => { for (const e of state.enemies) e.state = 'dead'; };
  window.__bubApi = {trap, popBubble, hurt, spawnFloater, spawnItem, useItem, fireSpecial};
}
window.moonlightArcade.register('bubble', {start});
})();