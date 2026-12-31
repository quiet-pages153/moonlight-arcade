/* 달빛 극장: 게임 캐릭터가 나오는 짧은 애니메이션. 새 편은 SHOWS에 한 줄 더한다(그림은 영상의 재미있는 장면을 540x540으로 자른 것). 들어오면 목록, 고르면 상영. */
(() => {
const SHOWS = [
  {title: '친구들을 돌려줘!', src: "assets/video/theater-shoot1.mp4", art: "assets/video/theater-shoot1.webp", length: 29, game: 'rabbit', gameName: '달토끼 슈팅'},
  {title: '마지막 고깔', src: "assets/video/theater-shoot2.mp4", art: "assets/video/theater-shoot2.webp", length: 32, game: 'rabbit', gameName: '달토끼 슈팅'},
  {title: '내 당근 내놔!', src: "assets/video/theater-1.mp4", art: "assets/video/theater-1.webp", length: 22, game: 'bubble', gameName: '달토끼 버블건'},
  {title: '내 귀가 왜 이래!', src: "assets/video/theater-bubble2.mp4", art: "assets/video/theater-bubble2.webp", length: 29, game: 'bubble', gameName: '달토끼 버블건'}
];
let show = SHOWS[0];
const style = document.createElement('style');
style.textContent = `
main:has(>#mt-theater:not([hidden])){width:100vw;border-inline:0}
#mt-theater{height:100%;display:flex;flex-direction:column;background:#1a0830;color:#fff;font:750 16px/1.3 MoonJua,system-ui,sans-serif;word-break:keep-all;user-select:none;-webkit-user-select:none}
#mt-theater button{border:0;font:inherit;color:#fff;cursor:pointer;touch-action:manipulation}
#mt-theater button:focus-visible{outline:3px solid #fff;outline-offset:2px}
#mt-player{display:contents}
#mt-player[hidden],#mt-list[hidden]{display:none}
#mt-list{grid-area:1/1/-1/-1;flex:1;min-height:0;overflow:auto;background:linear-gradient(#0000 60%,#120522),repeating-linear-gradient(90deg,#4a1140 0 14px,#380c31 14px 24px,#581850 24px 32px)}
#mt-listin{max-width:560px;margin:auto;padding:0 14px calc(18px + env(safe-area-inset-bottom))}
#mt-listtop{display:flex;align-items:center;gap:10px;margin:0 -14px 16px;padding:max(8px,env(safe-area-inset-top)) 10px 10px;background:#1a0830;box-shadow:0 3px #ffdc74}
#mt-listtop b{font-size:20px;font-weight:900;color:#ffdc74}
#mt-shows{display:grid;grid-template-columns:repeat(auto-fill,minmax(136px,1fr));gap:16px 14px;align-items:start}
#mt-theater .mt-show{min-width:0;padding:0;background:none;text-align:left;font-weight:900;line-height:1.3}
.mt-show .art{position:relative;display:block;aspect-ratio:1;margin-bottom:8px;border-radius:10px;background:#120a35 center/cover;box-shadow:0 0 0 3px #ffdc74,0 6px 14px #000a}
.mt-show .art i{position:absolute;right:7px;top:7px;width:38px;height:38px;border-radius:50%;display:grid;place-items:center;background:#ffdc74;box-shadow:0 3px 0 #b87a12,0 4px 10px #000a}
.mt-show .art svg{width:19px;height:19px;fill:#3a1a08}
.mt-show .art em{position:absolute;left:7px;top:7px;padding:2px 9px;border-radius:12px;background:#120522d9;font-style:normal;font-size:14px;font-weight:800}
.mt-show small{display:block;margin-top:2px;font-size:14px;font-weight:750;color:#f0dcff}
.mt-show:active .art{transform:scale(.97)}
#mt-theater #mt-back{height:38px;padding:0 15px 0 12px;border-radius:19px;white-space:nowrap;background:#4a2d78;box-shadow:inset 0 -3px #2c1850,inset 0 2px #7d5bb8}
#mt-top{flex:none;display:flex;align-items:center;gap:10px;padding:max(8px,env(safe-area-inset-top)) 10px 8px}
#mt-top b{flex:1;min-width:0;font-size:18px;color:#ffdc74}
#mt-theater .mt-round{flex:none;width:38px;height:38px;padding:0;border-radius:50%;display:grid;place-items:center;background:#4a2d78;box-shadow:inset 0 -3px #2c1850,inset 0 2px #7d5bb8}
.mt-round svg{width:20px;height:20px;fill:#fff}
#mt-hall{container-type:size;position:relative;flex:1;min-height:0;display:grid;place-items:center;overflow:hidden;background:repeating-linear-gradient(90deg,#7c1f5e 0 14px,#5e1449 14px 24px,#92296f 24px 32px)}
#mt-screen{position:relative;width:min(100cqw,56.25cqh);aspect-ratio:9/16;background:#120a35;box-shadow:0 0 0 3px #ffdc74,0 0 30px 8px #0009}
#mt-video{display:block;width:100%;height:100%;object-fit:contain}
#mt-play{position:absolute;inset:0;width:100%;height:100%;padding:0;background:none;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px}
#mt-play.still{background:#0d042399}
#mt-play i{display:none;width:76px;height:76px;border-radius:50%;background:#ffdc74;box-shadow:0 5px 0 #b87a12,0 8px 20px #000a}
#mt-play.still i{display:grid;place-items:center}
#mt-play svg{width:38px;height:38px;fill:#3a1a08}
#mt-play span{font-size:18px;font-weight:900}
#mt-play:not(.still) span:not(.busy){display:none}
#mt-play span.busy{padding:7px 15px;border-radius:18px;background:#1a0830dd;font-size:16px}
#mt-bar{flex:none;height:6px;background:#4a2d78}
#mt-bar i{display:block;height:100%;background:#ffdc74;transform-origin:0 50%;transform:scaleX(0)}
#mt-foot{flex:none;display:flex;align-items:center;justify-content:center;gap:10px;padding:10px 12px max(10px,env(safe-area-inset-bottom))}
#mt-theater #mt-go{height:42px;padding:0 20px;white-space:nowrap;border-radius:12px;background:#ffdc74;box-shadow:inset 0 -3px #d99a22;color:#3a1a08;font-weight:900}
#mt-go.call{animation:mt-call .6s 4}
@keyframes mt-call{50%{transform:scale(1.08)}}
@media(max-height:460px){#mt-theater{display:grid;grid-template:auto 1fr auto auto/1fr 220px}#mt-hall{grid-row:1/5;grid-column:1}#mt-top,#mt-bar,#mt-foot{grid-column:2}#mt-bar{grid-row:3}#mt-top{align-items:flex-start;flex-wrap:wrap;justify-content:space-between}#mt-top b{order:3;flex:1 0 100%}#mt-foot{flex-wrap:wrap;align-content:center}#mt-theater #mt-go{order:-1;width:100%;padding:0}}
@media(prefers-reduced-motion:reduce){#mt-go.call{animation:none}}
`;
document.head.append(style);
const PLAY = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 3.300v13.400a1.300 1.300 0 0 0 2 1.100l10.500-6.700a1.300 1.300 0 0 0 0-2.200L7 2.200a1.300 1.300 0 0 0-2 1.100z"/></svg>';
const AGAIN = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 3.200a6.800 6.800 0 1 0 6.800 6.800 1.250 1.250 0 0 0-2.500 0A4.300 4.300 0 1 1 10 5.700h.6v1.500a.8.8 0 0 0 1.300.6l3.300-2.750a.8.8 0 0 0 0-1.200L11.900 1.100a.8.8 0 0 0-1.300.6v1.500z"/></svg>';
const LOUD = '<path d="M10 3.300v13.400a.9.9 0 0 1-1.500.7L4.900 14H3a1.500 1.500 0 0 1-1.500-1.500v-5A1.500 1.500 0 0 1 3 6h1.900l3.600-3.400a.9.9 0 0 1 1.500.7z"/>';
const shell = document.createElement('section');
shell.id = 'mt-theater'; shell.hidden = true; shell.setAttribute('aria-label', '달빛 극장');
shell.innerHTML = `<div id="mt-list"><div id="mt-listin"><div id="mt-listtop"><button id="mt-home" class="mt-round" aria-label="오락실로">❮</button><b>달빛 극장</b></div><div id="mt-shows">${SHOWS.map((s, i) => `<button class="mt-show" data-show="${i}"><span class="art"><em>${s.length}초</em><i>${PLAY}</i></span>${i + 1}화 ${s.title}<small>${s.gameName}</small></button>`).join('')}</div></div></div>
<div id="mt-player" hidden><div id="mt-top"><button id="mt-back">❮ 목록</button><b id="mt-title"></b><button id="mt-sound" class="mt-round"></button></div>
<div id="mt-hall"><div id="mt-screen"><video id="mt-video" playsinline webkit-playsinline preload="none" disablepictureinpicture></video><button id="mt-play"><i></i><span></span></button></div></div>
<div id="mt-bar" aria-hidden="true"><i></i></div><div id="mt-foot"><button id="mt-prev" class="mt-round" aria-label="앞 이야기"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M15 3.300v13.400a1.300 1.300 0 0 1-2 1.100L2.500 11.100a1.300 1.300 0 0 1 0-2.200L13 2.200a1.300 1.300 0 0 1 2 1.100z"/></svg></button><button id="mt-go"></button><button id="mt-next" class="mt-round" aria-label="다음 이야기">${PLAY}</button></div></div>`;
shell.querySelectorAll('.mt-show .art').forEach((n, i) => { n.style.backgroundImage = `url("${SHOWS[i].art}")`; });
document.querySelector('main').append(shell);
const el = id => shell.querySelector('#mt-' + id), video = el('video'), play = el('play');
let failed = false, frame = 0;

function source() { // 한 파일판에서는 영상이 글자(data:)로 들어 있어 파일 모양으로 되돌려 튼다
  if (show.url || !show.src.startsWith('data:')) return show.url || show.src;
  const raw = atob(show.src.slice(show.src.indexOf(',') + 1)), bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return show.url = URL.createObjectURL(new Blob([bytes], {type: 'video/mp4'}));
}
function face(icon, text, name) { // 가운데 큰 단추: icon이 없으면 숨기고 글만 보인다
  play.classList.toggle('still', Boolean(icon)); play.querySelector('i').innerHTML = icon || '';
  const span = play.querySelector('span'); span.textContent = text; span.className = icon || !text ? '' : 'busy'; play.setAttribute('aria-label', name);
}
function sync() {
  if (failed) face(AGAIN, '영상을 불러오지 못했어요', '다시 불러오기');
  else if (video.ended) face(AGAIN, '다시 보기', '다시 보기');
  else if (video.paused) face(PLAY, video.currentTime > 0 ? '이어 보기' : '보기', '재생');
  else face('', video.readyState < 3 ? '불러오는 중' : '', '멈춤');
  el('sound').innerHTML = `<svg viewBox="0 0 20 20" aria-hidden="true">${LOUD}${video.muted ? '<path d="M12.300 7.100a.9.9 0 0 1 1.300 0L15 8.600l1.400-1.500a.9.9 0 0 1 1.300 1.300L16.300 9.800l1.400 1.500a.9.9 0 0 1-1.300 1.300L15 11.100l-1.400 1.500a.9.9 0 0 1-1.300-1.300l1.400-1.500-1.400-1.400a.9.9 0 0 1 0-1.300z"/>' : '<path d="M12.300 6.700a1 1 0 0 1 1.400.1 4.900 4.900 0 0 1 0 6.400 1 1 0 0 1-1.500-1.300 2.900 2.900 0 0 0 0-3.800 1 1 0 0 1 .1-1.400z"/><path d="M14.700 4a1 1 0 0 1 1.400 0 8.500 8.500 0 0 1 0 12 1 1 0 0 1-1.400-1.400 6.500 6.500 0 0 0 0-9.200 1 1 0 0 1 0-1.400z"/>'}</svg>`;
  el('sound').setAttribute('aria-label', video.muted ? '소리 켜기' : '소리 끄기');
  el('go').classList.toggle('call', video.ended);
}
function bar() { el('bar').firstChild.style.transform = `scaleX(${video.duration ? video.currentTime/video.duration : 0})`; frame = video.paused ? 0 : requestAnimationFrame(bar); }
function run() {
  failed = false;
  if (!video.getAttribute('src') || video.error) video.src = source();
  video.play().catch(() => sync()); sync(); // 막히면 가운데에 재생 단추가 남는다
}
const toggle = () => { if (failed || video.paused || video.ended) run(); else video.pause(); };
function choose(i) {
  show = SHOWS[(i + SHOWS.length)%SHOWS.length]; video.pause(); video.src = source(); failed = false;
  el('title').textContent = SHOWS.indexOf(show) + 1 + '화 ' + show.title; el('go').textContent = show.gameName + ' 하러 가기'; el('bar').firstChild.style.transform = 'scaleX(0)';
}
function start() {
  document.getElementById('home').hidden = true; shell.hidden = false; listing(0);
}
function listing(i = SHOWS.indexOf(show)) { // 목록으로. 보던 편에 표시가 가 있다
  video.pause(); el('player').hidden = true; el('list').hidden = false; shell.querySelectorAll('.mt-show')[i].focus({preventScroll: true});
}
function watch(i) { el('list').hidden = true; el('player').hidden = false; choose(i); run(); play.focus({preventScroll: true}); }
el('shows').onclick = e => { const b = e.target.closest('.mt-show'); if (b) watch(Number(b.dataset.show)); };
function leave() {
  video.pause(); shell.hidden = true; document.getElementById('home').hidden = false;
  window.moonlightArcade.refreshHomeRecords?.(); document.querySelector('[data-game="theater"]')?.focus({preventScroll: true});
}
for (const name of ['playing', 'pause', 'ended', 'waiting', 'canplay', 'volumechange']) video.addEventListener(name, sync);
video.addEventListener('playing', () => { cancelAnimationFrame(frame); bar(); });
video.addEventListener('ended', bar);
video.addEventListener('error', () => { failed = true; sync(); });
play.onclick = toggle; el('back').onclick = () => listing(); el('home').onclick = leave;
el('sound').onclick = () => { video.muted = !video.muted; };
const turn = by => { choose(SHOWS.indexOf(show) + by); run(); };
el('prev').onclick = () => turn(-1); el('next').onclick = () => turn(1);
el('go').onclick = () => { leave(); window.moonlightArcade.open(show.game); };
shell.onkeydown = e => {
  const key = e.key.toLowerCase();
  if (key === 'escape') { e.preventDefault(); if (e.repeat) return; if (el('list').hidden) listing(); else leave(); }
  else if (el('player').hidden) { // 목록: 방향키로 고르고 Enter로 본다
    const all = [...shell.querySelectorAll('.mt-show')], by = {arrowleft: -1, arrowup: -1, arrowright: 1, arrowdown: 1}[key];
    if (by) { e.preventDefault(); all[(Math.max(0, all.indexOf(document.activeElement)) + by + all.length)%all.length].focus(); }
  }
  else if (key === 'arrowleft' || key === 'arrowright') { e.preventDefault(); if (!e.repeat) turn(key === 'arrowleft' ? -1 : 1); }
  else if (key === 'm') { if (!e.repeat) video.muted = !video.muted; }
  else if (key === ' ' && e.target === play && e.repeat) e.preventDefault();
};
document.addEventListener('visibilitychange', () => { if (document.hidden) video.pause(); });
window.moonlightArcade.register('theater', {start});
})();
