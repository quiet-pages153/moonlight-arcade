(() => {
'use strict';
// 음악 상자 (1.89). 홈의 '음악 상자' 단추로 연다. 음악만 듣기 + 게임마다 나올 곡 고르기.
// 새 곡은 SONGS에 한 줄. lufs는 파일의 소리 크기(ffmpeg ebur128)이고, 곡마다 크기가 달라서 비슷하게 맞추는 데 쓴다.
const SONGS = [
  {id: 'attic', name: '별 헤는 다락방', from: 'logic', sec: 73, lufs: -17.5, src: "assets/audio/logic-attic.mp3"},
  {id: 'hop', name: '깡충깡충', from: 'cards', sec: 61, lufs: -16.6, src: "assets/audio/cards-hop.mp3"},
  {id: 'musicbox', name: '달빛 오르골', from: 'hidden', sec: 74, lufs: -17.5, src: "assets/audio/hidden-musicbox.mp3"},
  {id: 'ukulele', name: '소풍 우쿨렐레', from: 'hidden', sec: 60, lufs: -16.3, src: "assets/audio/hidden-picnic.mp3"},
  {id: 'spark', name: '반짝반짝 질주', from: 'mines', sec: 49, lufs: -20.4, src: "assets/blocks/starlight-spark-rush.mp3"},
  {id: 'cloud', name: '구름 산책', from: 'mines', sec: 66, lufs: -19, src: "assets/blocks/starlight-cloud-circuit.mp3"},
  {id: 'joy', name: '신나는 별빛', from: 'blocks', sec: 93, lufs: -17.2, src: "assets/blocks/starlight-stage-final.mp3"},
  {id: 'park', name: '별빛 놀이공원', from: 'blocks', sec: 64, lufs: -16.5, src: "assets/blocks/starlight-stage-mid.mp3"},
  {id: 'puzzle', name: '우주 퍼즐', from: 'blocks', sec: 80, lufs: -16.1, src: "assets/blocks/starlight-stage-hard.mp3"},
  {id: 'bubble', name: '방울방울 모험', from: 'bubble', sec: 41, lufs: -12.2, src: "assets/audio/bubble-stage1.mp3"},
  {id: 'battle', name: '달토끼 출동', from: 'rabbit', sec: 26, lufs: -18.5, src: "assets/audio/battle.mp3"},
  {id: 'friend', name: '친구를 구하자', from: 'rabbit', sec: 106, lufs: -22.5, src: "assets/audio/friend-loop.mp3"},
  {id: 'boss', name: '대장이 나타났다', from: 'rabbit', sec: 111, lufs: -20.5, src: "assets/audio/boss-loop.mp3"}
];
// own 원래 나오는 곡, loud 그 게임에서 음악이 들리는 크기(원래 곡의 크기 + 게임이 정한 음량)
const GAMES = [
  {id: 'rabbit', name: '달토끼 슈팅', own: '달토끼 출동', loud: -18.5, note: '대장이 나오거나 친구를 구할 때는 원래 음악이 나와요.'},
  {id: 'blocks', name: '별빛 블록', own: '난이도마다 다른 곡', loud: -28.6},
  {id: 'mines', name: '별빛 지뢰찾기', own: '두 곡 번갈아', loud: -32.5},
  {id: 'bubble', name: '달토끼 버블건', own: '방울방울 모험', loud: -29.3, note: '대장 판에서는 원래 음악이 나와요.'},
  {id: 'logic', name: '별빛 네모로직', own: '별 헤는 다락방', loud: -34},
  {id: 'cards', name: '카드 뒤집기', own: '깡충깡충', loud: -33.7},
  {id: 'hidden', name: '숨은그림찾기', own: '두 곡 번갈아', loud: -33.8}
];
for (const g of GAMES) g.art = document.querySelector(`[data-game="${g.id}"] .tileArt`)?.src || ''; // 홈 그림을 같이 쓴다
const KEY = 'moonlight-music-v1', MODES = {all: '차례로', one: '한 곡만', mix: '섞어서'}, TIMES = 3;
let raw; try { raw = JSON.parse(localStorage.getItem(KEY)); } catch {}
const songOf = id => SONGS.find(s => s.id === id);
const saved = {mode: Object.hasOwn(MODES, raw?.mode) ? raw.mode : 'all', last: songOf(raw?.last) ? raw.last : SONGS[0].id, games: {}, picks: SONGS.filter(s => Array.isArray(raw?.picks) && raw.picks.includes(s.id)).map(s => s.id), repeat: raw?.repeat !== false}; // repeat 3번 돌고 꺼짐(끄면 한 번만), picks 골라 듣기: 비어 있으면 모든 곡
for (const g of GAMES) if (songOf(raw?.games?.[g.id])) saved.games[g.id] = raw.games[g.id];
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch {} };
const level = (song, loud) => Math.min(1, 10**((loud - song.lufs)/20));

/* ---------- 게임이 부르는 곳: 고른 곡이 없으면 null → 게임은 원래 곡을 그대로 쓴다 ---------- */
const players = {};
window.moonlightMusic = {
  song(game) { const s = songOf(saved.games[game]); return s ? {src: s.src, volume: level(s, GAMES.find(g => g.id === game).loud)} : null; },
  track(game) {
    const pick = this.song(game); if (!pick || typeof Audio !== 'function') return null;
    let a = players[game];
    if (!a || a.pick !== pick.src) { a?.pause(); a = players[game] = new Audio(pick.src); a.pick = pick.src; a.loop = true; a.preload = 'none'; }
    a.volume = pick.volume; return a;
  }
};

/* ---------- 화면 ---------- */
const style = document.createElement('style');
style.textContent = `
#mb-box,#mb-box *{box-sizing:border-box}
#mb-box[hidden],#mb-box [hidden]{display:none!important}
#mb-box{position:absolute;inset:0;z-index:20;display:flex;flex-direction:column;background:radial-gradient(circle at 6% 9%,#ffe6a7 0 1.5px,#0000 2.5px),radial-gradient(circle at 93% 5%,#e2a8ff 0 1.5px,#0000 2.5px),radial-gradient(circle at 71% 2%,#ffe6a7 0 1px,#0000 2px),radial-gradient(circle at 97% 46%,#ffe6a7 0 1.5px,#0000 2.5px),radial-gradient(circle at 3% 58%,#d690ff 0 1.5px,#0000 2.5px),linear-gradient(#1c0a3a,#11032a);color:#fff;font:750 16px/1.3 MoonJua,system-ui,sans-serif;word-break:keep-all;text-align:left}
#mb-box button{font:inherit;color:inherit;border:0;background:none;padding:0}
#mb-in{width:100%;max-width:510px;margin:auto;height:100%;display:flex;flex-direction:column;padding:max(8px,env(safe-area-inset-top)) 12px 0}
#mb-top{display:flex;align-items:center;gap:8px}
#mb-top strong{font-size:20px;font-weight:900;color:#ffdc74}
#mb-box #mb-back{width:38px;height:38px;border-radius:50%;background:#4a2d78;box-shadow:inset 0 -3px #2c1850,inset 0 2px #7d5bb8}
/* 지금 나오는 곡 */
#mb-now{position:relative;flex:none;margin-top:10px;padding:12px;border-radius:18px;background:#3a1d63;box-shadow:0 0 0 2px #ffdc74,0 6px 16px #0008;display:grid;grid-template-columns:auto 1fr;gap:4px 14px;align-items:center}
#mb-disc{position:relative;grid-row:span 2;width:104px;height:104px;border-radius:50%;background:center/150% #210d32;box-shadow:0 0 0 5px #1a0a30,0 0 0 8px #ffdc74;margin:8px}
#mb-disc::after{content:'';position:absolute;inset:40px;border-radius:50%;background:#ffdc74;box-shadow:0 0 0 4px #1a0a30}
.play #mb-disc{animation:mb-turn 9s linear infinite}
@keyframes mb-turn{to{rotate:1turn}}
#mb-name{align-self:end;font-size:20px;font-weight:900;color:#fff}
#mb-from{align-self:start;font-size:14px;color:#ffe4a2}
#mb-bar{grid-column:1/-1;display:flex;align-items:center;gap:8px;font-size:14px;font-variant-numeric:tabular-nums}
#mb-seek{flex:1;min-width:0;height:26px;margin:0;accent-color:#ffdc74}
#mb-keys{position:relative;grid-column:1/-1;display:flex;align-items:center;justify-content:center;gap:16px}
#mb-keys button{display:grid;place-items:center;width:44px;height:44px;border-radius:50%;background:#5a3589}
#mb-keys svg{width:22px;height:22px;fill:#fff}
#mb-box #mb-play{width:60px;height:60px;background:#ffdc74}
#mb-play svg{width:30px;height:30px;fill:#2a1240}
#mb-keys button:active{transform:translateY(2px)}
.mb-pills{flex:none;display:flex;gap:6px;margin:12px 0 8px}
#mb-box .mb-pills button{height:32px;padding:0 14px;border-radius:16px;background:#4a2d78;color:#fff;font-weight:800;line-height:1}
#mb-box .mb-pills button[aria-selected=true],#mb-box .mb-pills button[aria-pressed=true]{background:#ffdc74;color:#2a1240}
#mb-modes{grid-column:1/-1;justify-content:center;margin:2px 0 0}
#mb-box #mb-repeat{position:absolute;right:0;top:50%;translate:0 -50%;width:46px;height:46px;border-radius:7px;background:#2b1450;box-shadow:inset 0 0 0 2px #7d5bb8;align-content:center;gap:2px;font-size:14px;font-weight:850;line-height:1;font-variant-numeric:tabular-nums}
#mb-repeat svg{width:20px;height:20px}
#mb-box #mb-repeat:active{transform:none}
#mb-box #mb-repeat[aria-checked=true]{background:#ffdc74;color:#2a1240;box-shadow:none}
#mb-repeat[aria-checked=true] svg{fill:#2a1240}
/* 여러 곡 골라 듣기 */
#mb-pickbar{flex:none;display:flex;align-items:center;gap:6px;min-height:32px;margin:0 0 8px}
#mb-pickbar span{flex:1;min-width:0;color:#ffe4a2}
#mb-box #mb-pickbar button{height:32px;padding:0 12px;border-radius:7px;background:#4a2d78;color:#fff;font-weight:800;line-height:1;white-space:nowrap}
#mb-box #mb-pickbar #mb-picked{background:#ffdc74;color:#2a1240}
.mb-row{display:flex;gap:4px}
.mb-row+.mb-row{margin-top:4px}
#mb-box .mb-check{flex:none;display:grid;place-items:center;width:40px;border-radius:12px;background:#2b1450}
.mb-check i{display:grid;place-items:center;width:24px;height:24px;border-radius:6px;background:#1a0a30;box-shadow:inset 0 0 0 2px #c7a5f0}
.mb-check svg{display:none;width:18px;height:18px;fill:#2a1240}
.mb-check[aria-checked=true] i{background:#ffdc74;box-shadow:none}
.mb-check[aria-checked=true] svg{display:block}
#mb-list{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain;margin:0 -12px;padding:2px 12px calc(16px + env(safe-area-inset-bottom));scrollbar-color:#ad83cf #0000}
#mb-box .mb-song{display:flex;align-items:center;gap:10px;flex:1;min-width:0;min-height:44px;padding:4px 12px 4px 8px;border-radius:12px;background:#2b1450;text-align:left}
.mb-song img{flex:none;width:42px;height:32px;border-radius:7px;object-fit:cover}
.mb-song span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mb-song em{font-style:normal;font-size:14px;color:#e5d2ff;font-variant-numeric:tabular-nums}
#mb-box .mb-song.on{background:#ffdc74;color:#2a1240}
.mb-song.on em{color:#2a1240}
.mb-beat{display:none;flex:none;align-items:end;gap:2px;height:16px}
.on .mb-beat{display:flex}
.mb-beat i{width:4px;height:5px;border-radius:2px;background:#8a2a78}
.play .on .mb-beat i{animation:mb-beat .7s ease-in-out infinite alternate}
.mb-beat i:nth-child(2){animation-delay:-.35s!important}.mb-beat i:nth-child(3){animation-delay:-.55s!important}
@keyframes mb-beat{to{height:16px}}
/* 게임별 곡 */
.mb-game{border-radius:14px;background:#2b1450;overflow:hidden}
.mb-game+.mb-game{margin-top:6px}
#mb-box .mb-head{display:flex;align-items:center;gap:10px;width:100%;padding:7px 12px 7px 8px;text-align:left}
.mb-head img{flex:none;width:56px;height:42px;border-radius:8px;object-fit:cover}
.mb-head span{flex:1;min-width:0;font-weight:850}
.mb-head small{display:block;font-size:14px;font-weight:750;color:#ffe4a2;text-wrap:balance}
.mb-head svg{flex:none;width:18px;height:18px;fill:#ffdc74;transition:rotate .2s}
.mb-game.open .mb-head svg{rotate:180deg}
.mb-picks{padding:2px 8px 10px;display:flex;flex-direction:column;gap:3px}
.mb-picks p{margin:0 4px 5px;font-size:14px;color:#fff}
#mb-box .mb-pick{display:flex;align-items:center;gap:10px;width:100%;min-height:38px;padding:0 10px;border-radius:10px;background:#432370;text-align:left}
.mb-pick::before{content:'';flex:none;width:20px;height:20px;border-radius:50%;background:#1a0a30;box-shadow:inset 0 0 0 2px #c7a5f0}
.mb-pick[aria-checked=true]{background:#5f3699!important}
.mb-pick[aria-checked=true]::before{background:radial-gradient(#ffdc74 0 5px,#1a0a30 5.6px);box-shadow:inset 0 0 0 2px #ffdc74}
/* 홈 단추 */
#home-music{position:absolute;z-index:1;top:4px;left:0;display:flex;align-items:center;gap:3px;min-height:30px;height:30px;padding:0 9px 0 6px;border-radius:15px;line-height:1;background:#392057;color:#ffe4a2;font-size:13px;font-weight:800}
#home-music svg{width:16px;height:16px;fill:#ffdc74}
#home-music.on{background:#ffdc74;color:#2a1240}
#home-music.on svg{fill:#2a1240;animation:mb-nod .6s ease-in-out infinite alternate}
@keyframes mb-nod{to{translate:0 -3px;rotate:10deg}}
@media(max-height:700px){#mb-disc{width:72px;height:72px;margin:6px}#mb-disc::after{inset:27px}#mb-now{padding:8px 12px;margin-top:6px;gap:0 12px}#mb-box #mb-play{width:50px;height:50px}.mb-pills{margin:8px 0 6px}}
@media(min-aspect-ratio:1/1) and (max-height:520px){#mb-in{max-width:860px;display:grid;grid-template:auto auto auto 1fr/minmax(0,340px) minmax(0,1fr);column-gap:14px}#mb-top{grid-column:1/-1}#mb-now{grid-row:2/5;align-self:start}#mb-pickbar{grid-area:3/2}#mb-list{grid-area:4/2;margin-right:0}}
@media(prefers-reduced-motion:reduce){.play #mb-disc,.play .on .mb-beat i,#home-music.on svg{animation:none}}
`;
document.head.append(style);
const ICON = {
  note: '<path d="M16.200 1.800a1 1 0 0 1 1.300 1v11.200a3 3 0 1 1-2-2.800V6.400L8.500 8.300v7.700a3 3 0 1 1-2-2.800V4.900a1 1 0 0 1 .700-1z"/>',
  play: '<path d="M5 3.300c0-1.100 1.200-1.800 2.200-1.300l11.200 6.700c1 .600 1 2 0 2.600L7.200 18c-1 .600-2.200-.100-2.200-1.300z"/>',
  pause: '<path d="M5.500 2.500h2A1.500 1.500 0 0 1 9 4v12a1.500 1.500 0 0 1-1.500 1.500h-2A1.500 1.500 0 0 1 4 16V4a1.500 1.500 0 0 1 1.500-1.500zM12.500 2.500h2A1.500 1.500 0 0 1 16 4v12a1.500 1.500 0 0 1-1.500 1.500h-2A1.500 1.500 0 0 1 11 16V4a1.500 1.500 0 0 1 1.500-1.500z"/>',
  prev: '<path d="M4 3a1 1 0 0 1 2 0v5.700l9.400-5.900A1 1 0 0 1 17 3.600v12.800a1 1 0 0 1-1.600.800L6 11.300V17a1 1 0 0 1-2 0z"/>',
  next: '<path d="M16 3a1 1 0 0 0-2 0v5.700L4.600 2.800A1 1 0 0 0 3 3.600v12.800a1 1 0 0 0 1.600.800l9.400-5.900V17a1 1 0 0 0 2 0z"/>',
  repeat: '<path d="M13 1.600v2.600H6.500A4.500 4.500 0 0 0 2 8.700v1.500a1 1 0 0 0 2 0V8.700a2.500 2.500 0 0 1 2.500-2.500H13v2.600l4.600-3.600zM7 18.400v-2.600h6.500a4.500 4.500 0 0 0 4.500-4.500V9.800a1 1 0 0 0-2 0v1.500a2.500 2.500 0 0 1-2.500 2.500H7v-2.600l-4.600 3.600z"/>',
  check: '<path d="M3.400 10.200a1 1 0 0 1 1.400 0L8 13.400l7.200-7.200a1 1 0 0 1 1.400 1.400l-7.900 7.900a1 1 0 0 1-1.400 0l-3.900-3.900a1 1 0 0 1 0-1.400z"/>',
  down: '<path d="M3.700 7.300a1.200 1.200 0 0 1 1.700 0L10 11.900l4.600-4.600a1.200 1.200 0 0 1 1.700 1.700l-5.400 5.500a1.200 1.200 0 0 1-1.700 0L3.700 9a1.200 1.200 0 0 1 0-1.700z"/>'
};
const svg = k => `<svg viewBox="0 0 20 20" aria-hidden="true">${ICON[k]}</svg>`;
const home = document.getElementById('home'), guide = document.getElementById('home-guide-open');
const opener = document.createElement('button');
opener.id = 'home-music'; opener.type = 'button'; opener.innerHTML = svg('note') + '<span>음악 상자</span>';
guide.before(opener);

const box = document.createElement('section');
box.id = 'mb-box'; box.hidden = true; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-labelledby', 'mb-title');
box.innerHTML = `<div id="mb-in"><div id="mb-top"><button id="mb-back" aria-label="오락실로">❮</button><strong id="mb-title">음악 상자</strong></div>
<div id="mb-now"><div id="mb-disc" aria-hidden="true"></div><div id="mb-name" role="status"></div><div id="mb-from"></div>
<div id="mb-bar"><span id="mb-at">0:00</span><input id="mb-seek" type="range" min="0" max="100" step="1" value="0" aria-label="곡 위치"><span id="mb-end"></span></div>
<div id="mb-keys"><button id="mb-prev" aria-label="앞 곡">${svg('prev')}</button><button id="mb-play"></button><button id="mb-next" aria-label="다음 곡">${svg('next')}</button><button id="mb-repeat" role="checkbox" aria-label="3번 듣고 끄기">${svg('repeat')}<span></span></button></div>
<div id="mb-modes" class="mb-pills" role="group" aria-label="듣는 차례">${Object.keys(MODES).map(m => `<button data-mode="${m}">${MODES[m]}</button>`).join('')}</div></div>
<div id="mb-tabs" class="mb-pills" role="tablist"><button role="tab" data-tab="songs">노래 듣기</button><button role="tab" data-tab="games">게임 음악 고르기</button></div>
<div id="mb-pickbar"><span role="status"></span><button id="mb-picked">고른 곡 듣기</button><button id="mb-pickall"></button></div>
<div id="mb-list"></div></div>`;
document.querySelector('main').append(box);
const el = k => box.querySelector('#mb-' + k), list = el('list');
const gameOf = id => GAMES.find(g => g.id === id), clockOf = s => Math.floor(s/60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
let radio = null, now = songOf(saved.last), tab = 'songs', open = null, queue = null, played = 0, failed = false, wanted = false, dragging = false, stamp = 0;

/* ---------- 듣기 ---------- */
function player() {
  if (radio) return radio;
  radio = new Audio(); radio.preload = 'auto';
  radio.addEventListener('ended', () => { ended(); });
  for (const t of ['play', 'pause', 'loadedmetadata']) radio.addEventListener(t, show);
  radio.addEventListener('timeupdate', showTime);
  return radio;
}
function play(song) {
  const a = player(), again = a.pick !== song.src, mine = ++stamp; now = song; saved.last = song.id; save(); failed = false; wanted = true;
  if (again) { a.pick = song.src; a.src = song.src; } else if (a.ended || a.error) { if (a.error) a.load(); a.currentTime = 0; }
  a.volume = level(song, -20);
  a.play().catch(e => { if (mine === stamp && e?.name !== 'AbortError') { failed = true; wanted = false; show(); } });
  if ('mediaSession' in navigator && typeof MediaMetadata === 'function') try { // 폰 잠금 화면에 곡 이름과 단추
    navigator.mediaSession.metadata = new MediaMetadata({title: song.name, artist: '달빛 오락실 · ' + gameOf(song.from).name});
    for (const [k, fn] of [['play', () => play(now)], ['pause', stop], ['previoustrack', () => step(-1)], ['nexttrack', () => step(1)]]) navigator.mediaSession.setActionHandler(k, fn);
  } catch {}
  show();
}
function stop() { wanted = false; stamp++; radio?.pause(); show(); }
const pool = () => saved.picks.length ? saved.picks.map(songOf) : SONGS; // 고른 곡이 있으면 그 안에서만 돈다
const round = () => saved.mode === 'one' ? 1 : pool().length, limit = () => round()*(saved.repeat ? TIMES : 1);
function restart() { played = 0; queue = null; } // 새로 고르면 1바퀴째부터 다시 센다
function mixed(songs) { for (let k = songs.length - 1; k > 0; k--) { const j = Math.floor(Math.random()*(k + 1)); [songs[k], songs[j]] = [songs[j], songs[k]]; } return songs; }
function near(way) { // 앞이나 뒤의 곡
  const songs = pool();
  if (saved.mode === 'mix' && way > 0) { // 모두 한 번씩 나온 뒤에 다시 섞는다
    if (!queue) queue = mixed(songs.filter(s => s !== now));
    if (!queue.length) { queue = mixed([...songs]); if (queue.at(-1) === now) queue.unshift(queue.pop()); } // 같은 곡이 이어 나오지 않게
    return queue.pop();
  }
  let k = SONGS.indexOf(now); do k = (k + way + SONGS.length) % SONGS.length; while (!songs.includes(SONGS[k])); return SONGS[k];
}
function ended() { // 곡이 저절로 끝났을 때만 여기로 온다. 다 돌았으면 끈다
  if (saved.mode === 'one' || pool().includes(now)) played++;
  const over = played >= limit(), next = saved.mode === 'one' ? now : near(1);
  if (!over) { play(next); return; }
  restart(); now = next; saved.last = now.id; save(); stop();
}
function step(way) {
  if (way < 0 && radio?.currentTime > 4) { radio.currentTime = 0; play(now); return; }
  if (saved.mode !== 'one') played = Math.max(0, Math.min(limit() - 1, played + way)); else played = 0;
  const next = near(way); if (next === now && radio) radio.currentTime = 0; // 한 곡만 골랐으면 그 곡을 처음부터
  play(next);
}
const sounding = () => wanted && !!radio && !radio.paused;

/* ---------- 그리기 ---------- */
function showTime() {
  const a = radio?.pick === now.src ? radio : null, total = a?.duration > 0 && Number.isFinite(a.duration) ? a.duration : now.sec, at = a?.currentTime || 0;
  if (!dragging) { el('seek').max = Math.floor(total); el('seek').value = at; el('at').textContent = clockOf(at); }
  el('end').textContent = clockOf(total);
}
function show() {
  const on = sounding(); box.classList.toggle('play', on); opener.classList.toggle('on', on); opener.setAttribute('aria-label', on ? '음악 상자, ' + now.name + ' 나오는 중' : '음악 상자');
  el('disc').style.backgroundImage = `url("${gameOf(now.from).art}")`; el('name').textContent = now.name;
  el('from').textContent = failed ? '못 불러왔어요. 인터넷을 확인하고 다시 눌러 주세요' : gameOf(now.from).name;
  const rep = el('repeat'), turn = Math.floor(played/round()) + 1; rep.setAttribute('aria-checked', String(saved.repeat)); rep.lastChild.textContent = saved.repeat && (on || played) ? `${turn}/${TIMES}` : TIMES + '번';
  el('play').innerHTML = svg(on ? 'pause' : 'play'); el('play').setAttribute('aria-label', on ? '멈추기' : '듣기');
  for (const b of el('modes').children) b.setAttribute('aria-pressed', String(b.dataset.mode === saved.mode));
  for (const b of list.querySelectorAll('.mb-song')) { b.classList.toggle('on', b.dataset.song === now.id); b.setAttribute('aria-current', String(b.dataset.song === now.id)); }
  showTime();
}
function showPicks() {
  const n = saved.picks.length, bar = el('pickbar'); bar.hidden = tab !== 'songs';
  bar.firstChild.textContent = n ? `${n}곡 · ${clockOf(saved.picks.reduce((t, id) => t + songOf(id).sec, 0))}` : '들을 곡을 골라 보세요';
  el('picked').hidden = !n; el('pickall').textContent = n ? '모두 풀기' : '모두 고르기';
  for (const b of list.querySelectorAll('.mb-check')) b.setAttribute('aria-checked', String(saved.picks.includes(b.dataset.check)));
}
function setPicks(ids) { saved.picks = SONGS.filter(s => ids.includes(s.id)).map(s => s.id); restart(); save(); showPicks(); show(); }
function rows() {
  for (const b of el('tabs').children) b.setAttribute('aria-selected', String(b.dataset.tab === tab));
  list.innerHTML = tab === 'songs' ? SONGS.map(s => `<div class="mb-row"><button class="mb-check" role="checkbox" data-check="${s.id}" aria-label="${s.name} 고르기"><i>${svg('check')}</i></button><button class="mb-song" data-song="${s.id}"><img src="${gameOf(s.from).art}" alt=""><span>${s.name}</span><b class="mb-beat" aria-hidden="true"><i></i><i></i><i></i></b><em>${clockOf(s.sec)}</em></button></div>`).join('')
    : GAMES.map(g => {
      const pick = saved.games[g.id], up = open === g.id;
      return `<div class="mb-game${up ? ' open' : ''}"><button class="mb-head" data-open="${g.id}" aria-expanded="${up}"><img src="${g.art}" alt=""><span>${g.name}<small>${pick ? songOf(pick).name : '원래 음악 · ' + g.own}</small></span>${svg('down')}</button>${up ? `<div class="mb-picks" role="radiogroup" aria-label="${g.name} 음악">${g.note ? `<p>${g.note}</p>` : ''}${[{id: '', name: '원래 음악'}, ...SONGS].map(s => `<button class="mb-pick" role="radio" data-pick="${s.id}" aria-checked="${s.id === (pick || '')}">${s.name}</button>`).join('')}</div>` : ''}</div>`;
    }).join('');
  showPicks(); show();
}
list.onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  const {song, pick, check} = b.dataset;
  if (check) setPicks(saved.picks.includes(check) ? saved.picks.filter(id => id !== check) : [...saved.picks, check]);
  else if (song) { if (song === now.id && sounding()) stop(); else { if (song !== now.id || !played) restart(); play(songOf(song)); } }
  else if (b.dataset.open) { const id = b.dataset.open; open = open === id ? null : id; rows(); const h = list.querySelector(`[data-open="${id}"]`); h.focus({preventScroll: true}); if (open) h.parentNode.scrollIntoView({block: 'nearest'}); }
  else if (pick !== undefined) { // 고르면 바로 들려준다
    const top = list.scrollTop; restart(); if (pick) { saved.games[open] = pick; play(songOf(pick)); } else { delete saved.games[open]; stop(); }
    save(); rows(); list.scrollTop = top; list.querySelector(`[data-pick="${pick}"]`).focus({preventScroll: true});
  }
};
el('tabs').onclick = e => { const b = e.target.closest('button'); if (b) { tab = b.dataset.tab; rows(); list.scrollTop = 0; } };
el('picked').onclick = () => { // 섞어서일 때는 고른 곡 가운데 아무 곡부터
  const ids = saved.picks; if (saved.mode === 'one') { saved.mode = 'all'; save(); }
  restart(); const first = songOf(ids[saved.mode === 'mix' ? Math.floor(Math.random()*ids.length) : 0]);
  if (first === now && radio) radio.currentTime = 0;
  play(first);
};
el('pickall').onclick = () => setPicks(saved.picks.length ? [] : SONGS.map(s => s.id));
el('modes').onclick = e => { const b = e.target.closest('button'); if (b) { saved.mode = b.dataset.mode; restart(); save(); show(); } };
el('play').onclick = () => { if (sounding()) stop(); else play(now); };
el('repeat').onclick = () => { saved.repeat = !saved.repeat; played %= round(); save(); show(); };
el('prev').onclick = () => step(-1); el('next').onclick = () => step(1);
el('seek').oninput = () => { dragging = true; el('at').textContent = clockOf(+el('seek').value); };
el('seek').onchange = () => { dragging = false; if (radio?.pick === now.src) radio.currentTime = +el('seek').value; showTime(); };
opener.onclick = () => { box.hidden = false; home.inert = true; rows(); list.querySelector('.on')?.scrollIntoView({block: 'nearest'}); el('back').focus({preventScroll: true}); };
function close() { box.hidden = true; home.inert = false; opener.focus({preventScroll: true}); } // 닫아도 홈에서는 음악이 이어진다
el('back').onclick = close;
box.onkeydown = e => {
  const key = e.key;
  if (key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
  else if (key === ' ' && e.target.tagName !== 'BUTTON') { e.preventDefault(); if (!e.repeat) el('play').click(); }
  else if ((key === 'ArrowLeft' || key === 'ArrowRight') && e.target !== el('seek')) { e.preventDefault(); if (!e.repeat) step(key === 'ArrowLeft' ? -1 : 1); }
};
new MutationObserver(() => { if (home.hidden) { if (wanted) stop(); if (!box.hidden) { box.hidden = true; home.inert = false; } } }).observe(home, {attributes: true, attributeFilter: ['hidden']}); // 게임이나 극장에 들어가면 멈춘다
show();
})();
