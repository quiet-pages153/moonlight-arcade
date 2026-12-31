(() => {
'use strict';
// 숨은그림찾기 (2026-12-31). 기획은 moonlight-arcade-handoff.md 1.87절·1.90절.
// 카드 뒤집기의 숨은 그림 27장 위에 물건을 숨긴다. 단계마다 그림이 다르다(LIST). 지는 일은 없고 헛짚으면 별이 줄어든다.
// 유아용(baby): 큰 물건 그림을 얹는다. 나머지: 그 자리 색의 도트로 그린다(js/hidden-things.js, 그림마다 쉬움 12곳, 보통 13곳, 어려움 15곳).
// n 물건 수, mix [잘 보임, 중간, 어려움] 개수, veil 바탕색을 더 섞는 정도, size·tint 유아용 물건 크기·물드는 정도, slip [별 3개 헛짚기 한도, 별 2개 한도]
const TIERS = {
  baby: {name: '아주 쉬움', info: '큰 물건 6개', n: 6, size: 92, tint: .55, hints: 3, slip: [3, 8]},
  easy: {name: '쉬움', info: '물건 8개', n: 8, mix: [4, 3, 1], veil: 0, hints: 3, slip: [3, 8]},
  normal: {name: '보통', info: '물건 10개', n: 10, mix: [2, 5, 3], veil: 0, hints: 3, slip: [3, 8]},
  hard: {name: '어려움', info: '꼭꼭 숨은 12개', n: 12, mix: [1, 6, 5], veil: .22, hints: 3, slip: [4, 10]}
};
const SPOTS = window.moonlightHiddenSpots, THINGS = window.moonlightThings, PLACES = window.moonlightThingSpots, PICS = window.moonlightPictures;
// 단계마다 나오는 그림 여덟 장. 쉬움부터는 카드 뒤집기와 같은 단계, 아주 쉬움은 그 단계 세 장에 쉬움 다섯 장을 더한다
const LIST = {}; for (const t of Object.keys(TIERS)) LIST[t] = PICS.filter(p => p.tier === t);
for (const id of ['mochi', 'candy', 'carrot', 'picnic', 'umbrella']) LIST.baby.push(PICS.find(p => p.id === id));
const ALL = Object.values(LIST).reduce((s, l) => s + l.length, 0);
// assets/sprites/hidden-items.webp 안의 순서(가로 6칸)
const ITEMS = ['열쇠', '숟가락', '연필', '단추', '장갑', '양말', '찻주전자', '빗', '깃털', '고깔모자', '가위', '반지',
  '칫솔', '안경', '전구', '자석', '나비넥타이', '주사위', '슬리퍼', '바나나', '지팡이 사탕', '실타래', '나팔', '자물쇠'];
const BAN = {library: [6, 9], camp: [9], sea: [13], picnic: [1, 16], candy: [16], park: [9, 16], umbrella: [20], market: [14, 16]}; // 그림에 이미 비슷한 물건이 있어 헷갈리는 것
// 형체를 알아보기 힘들던 자리(PLACES의 순서). 흐린 색과 또렷한 색의 중간으로 그린다
const CLEAR = {mochi: [6], candy: [1, 2, 8, 10], carrot: [0, 5], picnic: [8], umbrella: [1, 7, 9], berry: [4, 9], train: [1, 3, 4, 9], cake: [4, 9], spa: [3, 5, 7], arcade: [8, 10], camp: [2, 8, 9, 10], fishing: [5, 9], sea: [4, 7, 8, 11], maple: [0, 2, 4, 5, 7, 8, 9, 11], concert: [2, 3, 4, 5, 8, 9, 11], balloon: [2, 3, 5, 8, 9, 11], library: [4, 6, 8, 10, 11, 13], snow: [1, 5, 13], park: [0, 4, 5, 8, 11, 13], whale: [3, 8, 10, 13], market: [5, 9, 11, 13], fleet: [1, 4, 6, 7, 8, 9, 11, 13, 14], garage: [1, 4, 6, 8, 9, 11, 13, 14], meteor: [1, 4, 6, 7, 8, 9, 11, 13, 14]};
const W = 800, H = 1200, CELL = 128, COLS = 6, REST_EVERY = 3;
const KEY = 'moonlight-hidden-v1';
const count = n => Number.isSafeInteger(n) && n >= 0 ? n : 0;

let saved;
try { saved = JSON.parse(localStorage.getItem(KEY)); } catch {}
if (typeof saved?.tier !== 'string' || typeof saved.last !== 'string' || typeof saved.day?.date !== 'string') saved = {music: saved?.music, effects: saved?.effects, fold: saved?.fold, done: saved?.done, ver: saved?.ver};
if (saved && saved.ver !== 2 && saved.done && typeof saved.done === 'object') saved.done = {...saved.done, baby: saved.done.baby || saved.done.easy, easy: {}}; // 1.89까지의 '쉬움'은 1.90에서 '유아용'이 됐다. 그 기록을 옮긴다

const records = {ver: 2, tier: Object.hasOwn(TIERS, saved?.tier) ? saved.tier : 'easy', music: saved?.music !== false, effects: saved?.effects !== false, fold: saved?.fold === true,
  day: {date: String(saved?.day?.date || ''), n: count(saved?.day?.n)}, last: String(saved?.last || ''), done: {baby: {}, easy: {}, normal: {}, hard: {}}, kept: saved?.kept && typeof saved.kept === 'object' ? saved.kept : {}};
for (const t of Object.keys(TIERS)) for (const [id, d] of Object.entries(saved?.done?.[t] || {})) if (!LIST[t].some(p => p.id === id)) (records.kept[t] ||= {})[id] = d; // 1.95까지 60판이던 때의 기록. 지우지 않고 따로 둔다
for (const t of Object.keys(TIERS)) for (const p of LIST[t]) {
  const d = saved?.done?.[t]?.[p.id];
  if (d && d.stars >= 1 && d.stars <= 3 && Number.isFinite(d.time) && d.time >= 0) records.done[t][p.id] = {stars: Math.floor(d.stars), time: d.time};
}
const laps = window.moonlightLaps(saved?.laps, Object.keys(TIERS), t => LIST[t], (t, p) => !!records.done[t][p.id]); records.laps = laps.laps;
function save() { try { localStorage.setItem(KEY, JSON.stringify(records)); } catch {} }
const totalDone = () => Object.values(records.done).reduce((s, d) => s + Object.keys(d).length, 0);

const ART = {sky: "assets/sprites/bg-sky.png", rabbit: "assets/sprites/hidden-rabbit.webp", items: "assets/sprites/hidden-items.webp"};
const style = document.createElement('style');
style.textContent = `
main:has(#mh-game:not([hidden])){width:100%;border-inline:0}
#mh-game,#mh-game *{box-sizing:border-box}
#mh-game [hidden],#mh-game[hidden]{display:none!important}
#mh-game{position:relative;height:100%;overflow:hidden;background:#3b2414 repeating-linear-gradient(90deg,#0000 0 62px,#2c1a0d 62px 64px);color:#fff;font:750 16px/1.3 MoonJua,system-ui,sans-serif;word-break:keep-all;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
/* 그림은 화면 가득, 아래는 접었다 펴는 탐정 수첩 */
#mh-stage{position:relative;height:100%;margin:auto;display:flex;flex-direction:column}
#mh-game .mh-top{height:38px;padding:0 12px;border:0;border-radius:22px;background:#4a2d78;box-shadow:inset 0 -3px #2c1850,inset 0 2px #7d5bb8;color:#fff;font:inherit;white-space:nowrap}
#mh-game .mh-top.round{width:38px;padding:0}
#mh-top{position:absolute;z-index:5;left:10px;right:10px;top:max(8px,env(safe-area-inset-top));display:flex;gap:6px;pointer-events:none}
#mh-top button{pointer-events:auto}
#mh-pause{margin-left:auto}
#mh-stars{display:flex;gap:2px;margin-left:auto}
#mh-stars i{font-style:normal;font-size:24px;line-height:1;translate:0 -2px;color:#d98200}
#mh-stars i.off{color:#cdb98f}
#mh-stars i.pop{animation:mh-star .7s}
@keyframes mh-star{0%{color:#d63c3c;transform:scale(2.4)}40%{color:#ffb03a;transform:scale(1.8) rotate(14deg)}}
#mh-board{position:relative;flex:1;min-height:0;overflow:hidden;outline:none;touch-action:none;cursor:crosshair}
#mh-board:focus-visible{box-shadow:inset 0 0 0 3px #fff}
#mh-view{position:absolute;left:0;top:0;transform-origin:0 0}
#mh-board.done #mh-view{box-shadow:0 0 0 3px #ffe9a6,0 0 40px 18px #ffc54a88}
#mh-pic{display:block;width:100%;height:100%}
#mh-zooms{position:absolute;right:8px;bottom:18px;display:flex;flex-direction:column;border-radius:21px;overflow:hidden;background:#2a1240;box-shadow:0 0 0 2px #ffdc74,0 4px 10px #0009}
#mh-zooms button{width:42px;height:42px;padding:0;border:0;border-radius:0;background:none;display:grid;place-items:center}
#mh-zooms button+button{border-top:2px solid #6b4a94}
#mh-zooms svg{width:22px;height:22px;fill:#ffdc74}
#mh-zooms button:disabled svg{fill:#8d78b8}
#mh-zooms button:active{background:#6b2a8a}
.mh-ring{position:absolute;translate:-50% -50%;border-radius:50%;pointer-events:none;border:4px solid #ffdc74;box-shadow:0 0 12px 3px #ffb52e,inset 0 0 10px #ffdc74;animation:mh-ring .7s ease-out both}
@keyframes mh-ring{0%{transform:scale(.2);opacity:1}60%{opacity:1}100%{transform:scale(1.9);opacity:0}}
.mh-no{position:absolute;translate:-50% -50%;pointer-events:none;width:34px;height:34px;animation:mh-no .7s both}
.mh-no::before,.mh-no::after{content:'';position:absolute;left:14px;top:0;width:6px;height:34px;border-radius:3px;background:#fff;box-shadow:0 0 0 2px #c22f55}
.mh-no::before{rotate:45deg}.mh-no::after{rotate:-45deg}
@keyframes mh-no{0%{transform:scale(1.8);opacity:0}25%{transform:none;opacity:1}70%{opacity:1}100%{opacity:0}}
.mh-hint{position:absolute;translate:-50% -50%;border-radius:50%;pointer-events:none;border:5px dashed #ffdc74;background:#ffdc7433;box-shadow:0 0 0 2px #6b2a8a,0 0 24px 6px #ffdc74aa;animation:mh-hint 3.2s both}
@keyframes mh-hint{0%{transform:scale(2.6);opacity:0}15%,85%{opacity:1}15%{transform:none}50%{transform:scale(1.08)}100%{transform:none;opacity:0}}
#mh-cursor{position:absolute;width:44px;height:44px;translate:-50% -50%;border:4px solid #fff;border-radius:50%;box-shadow:0 0 0 2px #6b2a8a;pointer-events:none}
#mh-paper{position:relative;z-index:3;flex:none;padding:20px 12px max(8px,env(safe-area-inset-bottom));color:#3a1a08;background:repeating-linear-gradient(#0000 0 31px,#d9b98a66 31px 32px),#fdf1d3;box-shadow:0 -5px 14px #0008}
#mh-paper::before{content:'';position:absolute;left:0;right:0;top:-9px;height:26px;pointer-events:none;background:radial-gradient(circle at 16px 19px,#3b2414 4.5px,#0000 5px),linear-gradient(90deg,#0000 12px,#8d97a8 12px 14px,#e8edf5 14px 18px,#8d97a8 18px 20px,#0000 20px);background-size:32px 26px}
#mh-game #mh-fold{position:absolute;left:10px;top:-34px;height:28px;padding:0 10px 0 8px;border:0;border-radius:14px;display:flex;align-items:center;gap:3px;background:#fdf1d3;color:#3a1a08;font:800 14px/1 MoonJua,system-ui,sans-serif;box-shadow:0 2px 8px #0008}
#mh-fold svg{width:16px;height:16px;fill:#8a4b1c;transition:rotate .2s}
.fold #mh-fold svg{rotate:180deg}
#mh-tray{--cell:58px;display:grid;grid-template-columns:repeat(var(--cols,4),minmax(0,1fr));gap:3px 4px}
.fold #mh-tray{--cell:min(32px,calc((100vw - 60px)/var(--n,8)));grid-template-columns:repeat(var(--n,8),minmax(0,1fr))}
.mh-item{position:relative;height:var(--cell)}
.mh-item::before{content:'';position:absolute;left:50%;top:0;width:var(--cell);height:var(--cell);translate:-50% 0;background:url("${ART.items}") var(--at)/${COLS*100}% 400% no-repeat}
.mh-item.dot::before{display:none}
.mh-item canvas{display:block;width:var(--cell);height:var(--cell);margin:auto;object-fit:contain;image-rendering:pixelated}
.mh-item.on::before,.mh-item.on canvas{opacity:.4}
.mh-item.on::after{content:'';position:absolute;left:50%;top:50%;width:calc(var(--cell)*1.02);height:calc(var(--cell)*.9);translate:-50% -50%;rotate:-12deg;border:4px solid #d63c3c;border-radius:50% 46% 53% 48%}
.fold .mh-item.on::after{border-width:3px}
.mh-item.get{animation:mh-get .5s}
@keyframes mh-get{40%{transform:translateY(-8px) scale(1.3)}}
#mh-row{display:flex;align-items:center;gap:10px;margin-top:8px;height:46px;font-weight:900;white-space:nowrap;font-variant-numeric:tabular-nums}
#mh-left{font-size:18px}
#mh-time{font-size:16px;font-weight:800}
#mh-game #mh-hint{position:relative;height:42px;padding:0 15px 0 52px;border:0;border-radius:21px;background:#5a2d12;box-shadow:inset 0 -3px #391a08;color:#fff;font:800 16px/1 MoonJua,system-ui,sans-serif}
#mh-hint:active{transform:translateY(2px)}
#mh-hint b{color:#ffdc74;margin-left:3px}
#mh-game #mh-hint:disabled{background:#8b7458;box-shadow:none}
#mh-face{position:absolute;left:-3px;bottom:0;width:52px;height:55px;background:url("${ART.rabbit}") -27px -2px/312px 104px no-repeat}
#mh-face.happy{background-position:-122px -2px;animation:mh-hop .45s 2}
#mh-face.shock{background-position:-228px -2px;animation:mh-shake .35s}
#mh-rabbit{position:absolute;z-index:4;left:4px;bottom:calc(100% + 4px);width:120px;height:120px;pointer-events:none;background:url("${ART.rabbit}") 50% 0/300% 100% no-repeat;animation:mh-hop .5s 5}
@keyframes mh-hop{50%{transform:translateY(-12px)}}
@keyframes mh-shake{20%,60%{transform:translateX(-6px)}40%,80%{transform:translateX(6px)}}
#mh-msg{position:absolute;z-index:4;left:50%;bottom:calc(100% + 46px);translate:-50% 0;max-width:calc(100% - 116px);width:max-content;padding:7px 15px;border-radius:18px;pointer-events:none;text-align:center;text-wrap:balance;font-size:16px;line-height:1.25;font-weight:800;background:#fff8ea;color:#3a1a08;box-shadow:0 3px 10px #0009}
#mh-msg:empty{visibility:hidden}
#mh-msg.gold{background:#ffdc74}
#mh-big{position:absolute;left:50%;top:15%;z-index:9;pointer-events:none;white-space:nowrap;font-size:min(46px,11vw);font-weight:900;color:#ffe9a0;text-shadow:2px 0 #6b2a8a,-2px 0 #6b2a8a,0 2px #6b2a8a,0 -2px #6b2a8a,1.5px 1.5px #6b2a8a,-1.5px 1.5px #6b2a8a,1.5px -1.5px #6b2a8a,-1.5px -1.5px #6b2a8a,0 5px 0 #6b2a8a,2px 5px 0 #6b2a8a,-2px 5px 0 #6b2a8a,0 0 24px #ffd36b;animation:mh-big 2.2s both}
#mh-big.quick{top:11%;font-size:34px;animation-duration:.95s}
@keyframes mh-big{0%{transform:translate(-50%,-50%) scale(.2) rotate(-8deg);opacity:0}18%{transform:translate(-50%,-50%) scale(1.25) rotate(3deg);opacity:1}30%,84%{transform:translate(-50%,-50%);opacity:1}100%{transform:translate(-50%,-80%) scale(.85);opacity:0}}
#mh-flash{position:absolute;inset:0;z-index:8;pointer-events:none;background:radial-gradient(circle at 50% 45%,#fff6cf 0,#ffd36bcc 30%,#ffd36b00 72%);animation:mh-flash .6s ease-out both}
@keyframes mh-flash{0%{opacity:0}15%{opacity:.85}100%{opacity:0}}
#mh-fx{position:absolute;inset:0;width:100%;height:100%;z-index:7;pointer-events:none}
#mh-result{padding:6px 0 4px;text-align:center}
#mh-result h2{margin:0;font-size:20px;color:#3a1a08}
#mh-result p{margin:4px 0 12px;min-height:0;font-size:16px;font-weight:800;color:#3a1a08}
.mh-row{display:flex;gap:6px}
.mh-row button{flex:1;min-height:38px;padding:0 4px;font-weight:800}
#mh-ractions{gap:8px} /* 늘 [다음][다시 하기] 두 개, 같은 자리. 그림책과 나가기는 위쪽 단추 */
#mh-ractions button{flex:1 1 0}
.mh-pick{display:grid;grid-template-columns:minmax(0,1fr) 48px;gap:6px}
.mh-pick.solo{grid-template-columns:1fr} /* 아직 한 판도 안 했으면 ↻ 없이 */
#mh-game .mh-first{min-height:0;width:48px;height:48px;padding:0;border:2px solid #a687ca;border-radius:7px;display:grid;place-items:center;background:#4a2d78}
.mh-first svg{width:26px;height:26px;fill:#ffdc74}
#mh-tip{display:flex;align-items:center;justify-content:center;gap:6px;margin:12px 0 0;font-size:16px;font-weight:800;color:#fff}
#mh-tip svg{width:26px;height:26px;fill:#ffdc74}
@media(max-height:430px){#mh-diff .difficultyPanel{padding-top:8px;padding-bottom:8px}#mh-diff h2{margin:0 0 6px}#mh-diff .difficultyOptions{gap:5px}#mh-tip{margin-top:6px}} /* 가로로 눕힌 폰 */
#mh-game #mh-result button{border:2px solid #8a4b1c;border-radius:12px;background:#fff8ea;color:#3a1a08}
#mh-game #mh-result button.primary{background:#5a2d12;border-color:#5a2d12;color:#fff}
#mh-game .primary{background:#ffe094;color:#241639;border-color:#ffe094}
#mh-overlay,#mh-diff{position:absolute;inset:0;z-index:12;overflow:auto;display:grid;place-items:center;padding:16px;background:#10071dd9}
#mh-card{width:min(100%,290px)}
#mh-message{white-space:pre-line}
#mh-actions{display:grid;grid-template-columns:1fr 1fr;gap:6px}
#mh-actions button{grid-column:1/-1;width:100%;min-height:40px;font-weight:800}
#mh-actions button.half{grid-column:auto}
#mh-diff .difficultyOptions .tile,#mh-diff .difficultyOptions .tile:first-child{display:flex;flex-direction:row;gap:9px;background:#8263ae;color:#fff}
#mh-diff .difficultyOptions .tile::before,#mh-diff .difficultyOptions .tile:first-child::before{background:#2b224d}
#mh-diff .difficultyOptions .tile.sel{background:#ffe1a0;color:#281a40}
#mh-diff .difficultyOptions .tile.sel::before{background:#d3a9f4}
#mh-diff small{font-size:14px;font-weight:800}
#mh-diff .mh-row{justify-content:center;gap:8px;margin-top:12px}
#mh-diff .mh-row button{flex:none;min-height:0;padding:4px 12px}
#mh-book{position:absolute;inset:0;z-index:11;overflow:auto;background:#170730 url("${ART.sky}") center top/cover no-repeat}
#mh-bookin{max-width:510px;margin:auto;padding:max(8px,env(safe-area-inset-top)) 12px calc(16px + env(safe-area-inset-bottom))}
#mh-booktop{display:flex;align-items:center;gap:8px}
#mh-booktop strong{font-size:20px;font-weight:900;color:#ffdc74}
#mh-tabs{display:flex;gap:6px;margin:10px 0 8px}
#mh-game #mh-tabs button{height:32px;min-height:0;padding:0 min(13px,3.2vw);white-space:nowrap;border:0;border-radius:16px;background:#4a2d78;color:#fff;font:800 16px/1 MoonJua,system-ui,sans-serif}
#mh-game #mh-tabs button[aria-selected=true]{background:#ffdc74;color:#2a1240}
#mh-list{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:4px}
.mh-pic{min-width:0;display:flex;flex-direction:column;align-items:center;gap:2px;padding:6px;border:0;background:none;color:#fff;font:800 14px/1.2 MoonJua,system-ui,sans-serif;text-shadow:0 1px 3px #170730}
.mh-pic .art{width:100%;aspect-ratio:2/3;margin-bottom:6px;display:grid;place-items:center;border-radius:4px;background:#1b0f36 center/cover no-repeat;box-shadow:0 0 0 3px #ffdc74,0 0 0 5px #6b2a8a;font-size:30px;font-weight:900}
.mh-pic .art.q{color:#a58fd6;box-shadow:0 0 0 3px #7d6390,0 0 0 5px #3a2356}
.mh-pic em{font-style:normal;color:#ffdc74}
@media(max-width:379px){#mh-row{gap:7px}#mh-stars i{font-size:20px}#mh-left{font-size:16px}}
@media(max-width:350px){#mh-row{gap:5px}#mh-stars{gap:0}#mh-stars i{font-size:18px}#mh-time{font-size:14px}#mh-game #mh-hint{padding-right:11px;font-size:14px}}
@media(max-height:700px){#mh-tray{--cell:46px}#mh-row{margin-top:4px}}
@media(min-aspect-ratio:1/1){#mh-stage{flex-direction:row;max-width:1100px}#mh-paper{width:350px;flex:none;display:flex;flex-direction:column;justify-content:center;box-shadow:-5px 0 14px #0008}#mh-game #mh-fold{display:none}#mh-tray{--cell:72px;--cols:3!important}#mh-row{margin-top:14px;gap:7px}#mh-stars i{font-size:20px}#mh-left{font-size:16px}#mh-msg{bottom:auto;top:14px;max-width:calc(100% - 124px)}#mh-rabbit{left:auto;right:16px;bottom:16px}}
@media(min-aspect-ratio:1/1) and (max-height:460px){#mh-tray{--cell:44px;--cols:5!important}#mh-row{margin-top:8px}#mh-msg{top:12px}#mh-rabbit{display:none}}
@media(prefers-reduced-motion:reduce){#mh-rabbit,#mh-face,.mh-item{animation-duration:.01s!important}}
`;
document.head.append(style);

const shell = document.createElement('section');
shell.id = 'mh-game';
shell.hidden = true;
const AGAIN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4a8 8 0 1 1-7.700 5.800l2.400.700A5.500 5.500 0 1 0 12 6.500V10L6.500 5.300 12 .800z"/></svg>';
shell.innerHTML = `<div id="mh-stage"><div id="mh-board" tabindex="0" role="application" aria-label="그림. 숨은 물건을 눌러요"><div id="mh-view"><canvas id="mh-pic" width="${W}" height="${H}"></canvas><div id="mh-cursor" hidden></div></div>
<div id="mh-zooms"><button id="mh-zin" aria-label="그림 크게"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M8.700 3.300a1.300 1.300 0 0 1 2.600 0v5.400h5.400a1.300 1.300 0 0 1 0 2.600h-5.400v5.400a1.300 1.300 0 0 1-2.600 0v-5.400H3.300a1.300 1.300 0 0 1 0-2.600h5.400z"/></svg></button><button id="mh-zout" aria-label="그림 작게"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3.300 8.700h13.400a1.300 1.300 0 0 1 0 2.600H3.300a1.300 1.300 0 0 1 0-2.600z"/></svg></button></div></div>
<div id="mh-top"><button id="mh-back" class="mh-top round" aria-label="오락실로">❮</button><button id="mh-bookopen" class="mh-top">그림첩</button><button id="mh-pause" class="mh-top round" aria-label="일시정지">Ⅱ</button></div>
<div id="mh-paper"><div id="mh-msg" role="status"></div><div id="mh-rabbit" aria-hidden="true" hidden></div>
<div id="mh-play"><button id="mh-fold"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3.700 7.300a1.200 1.200 0 0 1 1.700 0L10 11.900l4.600-4.600a1.200 1.200 0 0 1 1.700 1.700l-5.400 5.500a1.200 1.200 0 0 1-1.700 0L3.700 9a1.200 1.200 0 0 1 0-1.700z"/></svg><span id="mh-foldname"></span></button><div id="mh-tray" role="list" aria-label="찾을 물건"></div>
<div id="mh-row"><span id="mh-left"></span><span id="mh-time"></span><span id="mh-stars" role="img"></span><button id="mh-hint"><i id="mh-face" aria-hidden="true"></i>힌트<b id="mh-hints"></b></button></div></div>
<div id="mh-result" hidden><h2 id="mh-rtitle"></h2><p id="mh-rmsg"></p><div id="mh-ractions" class="mh-row"></div></div></div></div>
<div id="mh-book" hidden role="dialog" aria-modal="true" aria-labelledby="mh-booktitle"><div id="mh-bookin"><div id="mh-booktop"><button id="mh-bookback" class="mh-top round" aria-label="뒤로">❮</button><strong id="mh-booktitle"></strong></div><div id="mh-tabs" role="tablist" aria-label="난이도">${Object.keys(TIERS).map(t => `<button role="tab" data-tab="${t}">${TIERS[t].name}</button>`).join('')}</div><div id="mh-list"></div></div></div>
<div id="mh-diff" hidden role="dialog" aria-modal="true" aria-labelledby="mh-diff-title"><div class="difficultyPanel"><h2 id="mh-diff-title">난이도 선택</h2><div class="difficultyOptions">${Object.keys(TIERS).map(t => `<div class="mh-pick"><button class="tile" data-tier="${t}"></button><button class="mh-first" data-first="${t}" aria-label="${TIERS[t].name} 1번 그림부터 다시">${AGAIN}</button></div>`).join('')}</div><p id="mh-tip">${AGAIN}1번 그림부터 다시</p><div class="mh-row"><button data-go="book">그림첩</button><button data-go="home">돌아가기</button></div></div></div>
<div id="mh-overlay" hidden><div id="mh-card" class="panel" role="dialog" aria-modal="true" aria-labelledby="mh-heading"><h2 id="mh-heading">일시정지</h2><p id="mh-message"></p><div id="mh-actions"></div></div></div>
<canvas id="mh-fx" aria-hidden="true"></canvas>`;
document.querySelector('main').append(shell);
const el = name => shell.querySelector('#mh-' + name);
const board = el('board'), paper = el('paper'), view = el('view'), face = el('face'), pen = el('pic').getContext('2d');
const calm = matchMedia('(prefers-reduced-motion:reduce)');
let state = null, pending = [], clock = 0, bookFrom = 'diff', bookTier = 'easy';

/* ---------- 소리 ---------- */
const BGM_LIST = [["assets/audio/hidden-musicbox.mp3", .15], ["assets/audio/hidden-picnic.mp3", .13]]; // 달빛 오르골, 소풍 우쿨렐레(직접 지은 곡). 판마다 번갈아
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
  const own = bgms[bgmIndex], a = window.moonlightMusic?.track('hidden') || own; // 음악 상자에서 고른 곡이 있으면 그 곡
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
  if (!records.effects || !audio || audio.state !== 'running' || document.hidden) return;
  const t = audio.currentTime + at, o = audio.createOscillator(), g = audio.createGain();
  o.type = type; o.frequency.setValueAtTime(hz, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + length);
  g.gain.setValueAtTime(.001, t);
  g.gain.exponentialRampToValueAtTime(volume, t + .01);
  g.gain.exponentialRampToValueAtTime(.001, t + length);
  if (!speaker) { speaker = audio.createGain(); speaker.connect(audio.destination); }
  o.connect(g).connect(speaker); o.start(t); o.stop(t + length + .02);
}
const SCALE = [262, 294, 330, 392, 440, 523];
const sound = {
  start() { [262, 330, 392, 523].forEach((hz, k) => { note(hz, k*.09, .3, .1); note(hz/2, k*.09, .3, .06, 'sine'); }); },
  found(n) { const base = SCALE[Math.min(5, n - 1)]; [1, 1.5, 2].forEach((m, k) => { note(base*m, k*.07, k === 2 ? .5 : .2, .14); note(base*m/2, k*.07, .3, .09, 'sine'); }); if (n > 1) note(base*2.5, .24, .35, .08); },
  miss() { note(220, 0, .12, .12, 'triangle', 190); note(98, .02, .2, .09, 'sine'); },
  lost() { note(190, 0, .3, .26, 'triangle', 90); note(120, .02, .32, .18, 'sine', 65); },
  hint() { [392, 494, 587, 784].forEach((hz, k) => { note(hz, k*.07, .3, .1); note(hz/2, k*.07, .3, .05, 'sine'); }); },
  tap() { note(330, 0, .07, .08); },
  win() {
    [523, 659, 784, 698, 880, 784, 988, 1046].forEach((hz, k) => { const len = k === 7 ? 1.1 : .22; note(hz, k*.11, len, .13); note(hz/2, k*.11, len, .08, 'sine'); });
    [262, 330, 392, 523].forEach(hz => note(hz, .9, 1.4, .08));
  }
};

/* ---------- 빛 조각 ---------- */
const fx = el('fx'), ctx = fx.getContext('2d'), PART_COLORS = ['#ffe9a0', '#ffd36b', '#ff9fd6', '#7fd7ff', '#fff'];
let parts = [], fxFrame = 0;
function burst(x, y, number, speed, size) {
  if (calm.matches || !ctx) return;
  for (let k = 0; k < number && parts.length < 240; k++) {
    const a = Math.random()*Math.PI*2, v = speed*(.45 + Math.random()*.8);
    parts.push({x, y, vx: Math.cos(a)*v, vy: Math.sin(a)*v - speed*.35, size: size*(.6 + Math.random()*.8), c: PART_COLORS[k % 5], life: 1, fade: .9 + Math.random()*.8, spin: Math.random()*6});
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
function big(text, quick) {
  el('big')?.remove();
  const n = document.createElement('div'); n.id = 'mh-big'; n.textContent = text; if (quick) n.className = 'quick'; shell.append(n);
  later(() => n.remove(), quick ? 1000 : 2300);
}

/* ---------- 판 ---------- */
function later(fn, ms) { const id = setTimeout(() => { pending = pending.filter(v => v !== id); fn(); }, ms); pending.push(id); return id; }
function cleanup() {
  clearInterval(clock); pending.forEach(clearTimeout); pending = []; parts = []; touches.clear(); drag = null;
  speaker?.disconnect(); speaker = null;
  shell.querySelectorAll('#mh-flash,#mh-big,.mh-ring,.mh-no,.mh-hint').forEach(n => n.remove());
}
const closed = () => ['overlay', 'diff', 'book'].every(k => el(k).hidden);
function playable() { return !!state && state.phase === 'playing' && closed(); }
function elapsed() { return state.time + (state.since === null ? 0 : performance.now() - state.since); }
function format(ms) { const s = Math.floor(ms/1000); return [Math.floor(s/60), s % 60].map(v => String(v).padStart(2, '0')).join(':'); }
function showTime() { if (state) el('time').textContent = format(elapsed()); }
function freeze() { if (!state) return; state.time = elapsed(); state.since = null; clearInterval(clock); }
function runClock() { if (state.since === null) { state.since = performance.now(); clearInterval(clock); clock = setInterval(showTime, 250); } }
let sayTimer = 0, moodTimer = 0;
function say(text, gold, ms) {
  clearTimeout(sayTimer); el('msg').textContent = text; el('msg').classList.toggle('gold', !!gold);
  if (ms) sayTimer = setTimeout(() => { el('msg').textContent = ''; }, ms);
}
function mood(name, ms) {
  clearTimeout(moodTimer); face.className = ''; void face.offsetWidth; face.className = name;
  if (ms) moodTimer = setTimeout(() => { face.className = ''; }, ms);
}
function shuffle(list) { for (let k = list.length - 1; k > 0; k--) { const j = Math.floor(Math.random()*(k + 1)); [list[k], list[j]] = [list[j], list[k]]; } return list; }
const starsFor = (tier, slips) => slips <= TIERS[tier].slip[0] ? 3 : slips <= TIERS[tier].slip[1] ? 2 : 1;

const images = {};
function load(src) { // 실패하면 다음에 다시 받게 지운다
  return images[src] ||= new Promise((yes, no) => { const i = new Image(); i.onload = () => yes(i); i.onerror = () => { delete images[src]; no(); }; i.src = src; });
}
function hide(pic, tier) { // 자리와 물건을 고른다. 물건끼리는 멀찍이 떨어뜨리고, 위아래로 고르게 퍼뜨린다
  if (!tier.size) return tuck(pic, tier);
  const kinds = shuffle(ITEMS.map((_, k) => k).filter(k => !BAN[pic.id]?.includes(k))).slice(0, tier.n);
  for (let gap = 190; ; gap -= 4) {
    const spots = [], zone = [0, 0, 0], cap = Math.ceil(tier.n/3) + 1;
    for (const [x, y, tones] of shuffle([...SPOTS[pic.id]])) {
      if (gap > 70 && under(x, y, tier.size*.6)) continue; // 화면이 아주 작아 자리가 모자라면 단추 밑도 쓴다(끝없이 찾지 않게)
      const z = Math.min(2, Math.floor(y/(H/3)));
      if (zone[z] >= cap || spots.some(s => Math.hypot(s.x - x, s.y - y) < gap)) continue;
      zone[z]++; spots.push({x, y, tones});
      if (spots.length === tier.n) return spots.map((s, k) => ({...s, kind: kinds[k], name: ITEMS[kinds[k]], size: tier.size*(.94 + Math.random()*.12), turn: (Math.random() - .5)*1.5, found: false}));
    }
  }
}
function under(x, y, r) { // 그림 위에 놓인 단추(px)를 그림 좌표로 바꾼다. 그 밑에는 되도록 숨기지 않는다
  const q = W/((board.clientWidth ? base()*cover() : 360));
  return (y < 52*q + r && (x < 140*q + r || x > W - 54*q - r)) || (x > W - 56*q - r && y > H - 108*q - r) || (x < 82*q + r && y > H - 38*q - r);
}
function tuck(pic, tier) { // 정해 둔 12자리에서 단계별로 섞어 고른다. 모자란 단계는 가까운 단계로 채운다
  const all = shuffle(PLACES[pic.id].map(([name, x, y, big, level, pal, back], n) => {
    const rows = big === 1 ? THINGS[name][0].split('/') : grow(THINGS[name][0].split('/')), cell = big === 1.5 ? 3.75 : 5, size = Math.max(rows.length, rows[0].length)*cell;
    return {kind: name, name, x, y, level, pal: pal.split(' '), back, rows, cell, size, turn: 0, found: false, dot: true, clear: !!CLEAR[pic.id]?.includes(n)};
  })).sort((a, b) => under(a.x, a.y, a.size*.5) - under(b.x, b.y, b.size*.5)), out = [];
  tier.mix.forEach((n, k) => out.push(...all.filter(i => i.level === k + 1).slice(0, n)));
  const hard = tier.mix[2] > tier.mix[0], hidden = i => under(i.x, i.y, i.size*.5);
  const rest = all.filter(i => !out.includes(i)).sort((a, b) => hidden(a) - hidden(b) || (hard ? b.level - a.level : a.level - b.level));
  while (out.length < tier.n) out.push(rest.shift());
  for (let k = 0; k < out.length; k++) if (hidden(out[k]) && rest.length && !hidden(rest[0])) out[k] = rest.shift();
  return shuffle(out);
}
function grow(r) { // 도트를 매끈하게 두 배로(EPX). review/hidden/blend/place.py의 grow와 같다
  const g = (y, x) => r[y]?.[x] ?? '.', out = [];
  r.forEach((row, y) => { let t = '', b = ''; for (let x = 0; x < row.length; x++) {
    const p = g(y, x), A = g(y - 1, x), B = g(y, x + 1), C = g(y, x - 1), D = g(y + 1, x);
    t += (C === A && C !== D && A !== B ? A : p) + (A === B && A !== C && B !== D ? B : p); b += (D === C && D !== B && C !== A ? C : p) + (B === D && B !== A && D !== C ? D : p);
  } out.push(t, b); });
  return out;
}
const mixed = (a, b, t) => '#' + [0, 2, 4].map(k => Math.round(parseInt(a.substr(k, 2), 16)*(1 - t) + parseInt(b.substr(k, 2), 16)*t).toString(16).padStart(2, '0')).join('');
function dots(rows, colors, edge, thick = 1) { // 한 칸을 한 점으로 그린 작은 그림. 둘레에 테두리 자리 thick칸
  const c = document.createElement('canvas'), g = c.getContext('2d'), w = rows[0].length, h = rows.length, at = (y, x) => (rows[y]?.[x] ?? '.') !== '.';
  c.width = w + thick*2; c.height = h + thick*2;
  for (let y = -thick; y < h + thick; y++) for (let x = -thick; x < w + thick; x++) {
    let f = at(y, x) ? colors['abck'.indexOf(rows[y][x])] : '';
    if (!f && edge) for (let j = -thick; j <= thick && !f; j++) for (let i = -thick; i <= thick; i++) if (Math.abs(i) + Math.abs(j) <= thick && at(y + j, x + i)) { f = edge; break; }
    if (f) { g.fillStyle = f; g.fillRect(x + thick, y + thick, 1, 1); }
  }
  return c;
}
function lift(i) { // 바탕이 밝으면 어둡게, 어두우면 밝게 벌린 색. 셋째 칸은 테두리로도 쓴다
  const [r, g, b] = [0, 2, 4].map(k => parseInt(i.back.substr(k, 2), 16)), light = r*.3 + g*.59 + b*.11 > 120, far = light ? [.1, .3, .45, .6, .5] : [.42, .24, .1, 0, 0];
  const out = i.pal.map((c, n) => mixed(c, light ? '2a1030' : 'ffffff', far[n])); out[2] = mixed(out[2].slice(1), '1c0a28', light ? .25 : .45); return out;
}
function dress(i, veil) { // 숨은 모습(그 자리 색)과 제 색 모습
  const v = i.level < 3 ? veil : veil*.5, tone = i.pal.map(c => mixed(c, i.back, v)), sharp = i.clear && lift(i), thick = i.level === 1 && i.cell !== 5 || i.rows.length > 16 && i.level === 1 ? 2 : 1, own = THINGS[i.name][1].split(' ').map(c => '#' + c);
  const edge = i.level === 1 ? tone[4] : i.level === 2 ? tone[2] : '';
  if (sharp) i.dim = dots(i.rows, tone.map((c, n) => mixed(c.slice(1), sharp[n].slice(1), .5)), edge ? mixed(edge.slice(1), sharp[2].slice(1), .5) : sharp[2] + '80', thick);
  else i.dim = dots(i.rows, tone, edge, thick); i.bright = dots(i.rows, [...own, '#2a1240'], '#2a1240', thick);
  i.icon = dots(THINGS[i.name][0].split('/'), [...own, '#2a1240'], '#4a2412');
}
function paint(sheet, item, tint) { // 물건을 그 자리의 어두운·중간·밝은 색으로 물들인다
  const c = document.createElement('canvas'), g = c.getContext('2d', {willReadFrequently: true}); c.width = c.height = CELL;
  g.drawImage(sheet, item.kind % COLS*CELL, Math.floor(item.kind/COLS)*CELL, CELL, CELL, 0, 0, CELL, CELL);
  if (!tint) return c;
  let px; try { px = g.getImageData(0, 0, CELL, CELL); } catch { return c; } // 파일로 바로 열면 색을 못 읽는다 → 제 색 그대로
  const d = px.data, tone = [0, 6, 12].map(i => [0, 2, 4].map(j => parseInt(item.tones.substr(i + j, 2), 16)));
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    const l = (d[i]*.3 + d[i + 1]*.59 + d[i + 2]*.11)/255, k = l < .5 ? 0 : 1, u = l < .5 ? l*2 : l*2 - 1;
    for (let j = 0; j < 3; j++) d[i + j] = d[i + j]*(1 - tint) + (tone[k][j]*(1 - u) + tone[k + 1][j]*u)*tint;
  }
  g.putImageData(px, 0, 0); return c;
}
const SHINE = 1100; // 찾은 물건이 제 색으로 반짝이다 사라지는 시간. 그 뒤에는 원래 그림이 보인다
function fade(game) { if (state !== game) return; draw(); if (game.items.some(i => i.found && performance.now() - i.at < SHINE)) requestAnimationFrame(() => fade(game)); }
function draw() {
  const now = performance.now();
  pen.clearRect(0, 0, W, H); pen.drawImage(state.image, 0, 0, W, H);
  for (const i of [...state.items].sort((a, b) => a.found - b.found)) {
    const gone = i.found ? (now - i.at)/SHINE : 0; if (gone >= 1) continue;
    pen.save(); pen.translate(i.x, i.y);
    if (gone > .45) { pen.globalAlpha = (1 - gone)/.55; if (!calm.matches) pen.scale(1 + (gone - .45)*.9, 1 + (gone - .45)*.9); }
    if (i.found) { // 찾은 물건은 제 색으로 빛난 뒤 사라진다
      const r = i.size*.78, glow = pen.createRadialGradient(0, 0, r*.3, 0, 0, r); glow.addColorStop(0, '#fff6cf'); glow.addColorStop(.7, '#ffdc74cc'); glow.addColorStop(1, '#ffdc7400');
      pen.fillStyle = glow; pen.beginPath(); pen.arc(0, 0, r, 0, 7); pen.fill();
    }
    pen.rotate(i.turn); const s = i.size*(i.found ? 1.08 : 1); const art = i.found ? i.bright : i.dim;
    if (i.dot) { const k = i.cell*(i.found ? 1.08 : 1); pen.imageSmoothingEnabled = false; pen.drawImage(art, -art.width*k/2, -art.height*k/2, art.width*k, art.height*k); } else pen.drawImage(art, -s/2, -s/2, s, s);
    pen.restore();
  }
}
async function play(pic, tierName) {
  cleanup();
  const tier = TIERS[tierName], game = state = {pic, tier: tierName, phase: 'loading', items: [], left: tier.n, slips: 0, combo: 0, comboAt: 0, hints: tier.hints, time: 0, since: null, mash: [], rest: 0, zoom: {s: 1, x: 0, y: 0, own: false}, cursor: null};
  records.tier = tierName; records.last = pic.id; save();
  for (const k of ['overlay', 'diff', 'book', 'result']) el(k).hidden = true;
  el('stage').inert = false; el('play').hidden = el('zooms').hidden = false; el('rabbit').hidden = true; board.className = ''; el('cursor').hidden = true;
  pen.clearRect(0, 0, W, H); el('tray').replaceChildren(); el('left').textContent = ''; el('hints').textContent = tier.hints; el('hint').disabled = true;
  mood(''); say('그림을 펼치고 있어요'); showStars(); showTime(); fold(); layout(); syncMusic();
  let sheet;
  try { [game.image, sheet] = await Promise.all([load(pic.src), tier.size && load(ART.items)]); } catch {
    if (state !== game) return;
    game.phase = 'failed'; say(''); el('stage').inert = true; el('overlay').hidden = false; el('heading').textContent = '그림을 못 불러왔어요'; el('message').textContent = '인터넷 연결을 확인하고 다시 해 주세요.';
    buttons(el('actions'), [['다시 하기', () => play(pic, tierName), true], ['오락실로', leave]]); return;
  }
  if (state !== game) return;
  game.items = hide(pic, tier); for (const i of game.items) if (i.dot) dress(i, tier.veil); else { i.dim = paint(sheet, i, tier.tint); i.bright = paint(sheet, i, 0); }
  el('tray').style.setProperty('--n', tier.n); el('tray').style.setProperty('--cols', tier.n/2);
  el('tray').replaceChildren(...game.items.map(i => {
    const n = i.node = document.createElement('div'); n.className = 'mh-item'; n.setAttribute('role', 'listitem'); n.setAttribute('aria-label', i.name);
    if (i.dot) { n.classList.add('dot'); n.append(i.icon); return n; }
    n.style.setProperty('--at', `${i.kind % COLS/(COLS - 1)*100}% ${Math.floor(i.kind/COLS)/3*100}%`); return n;
  }));
  game.phase = 'playing'; draw(); layout(); showLeft(); showHints();
  if (closed()) { runClock(); board.focus({preventScroll: true}); } // 여는 동안 창을 띄웠으면 시계는 닫을 때 간다
  if (document.hidden) { pause(); return; }
  sound.start(); say(laps.open(tierName) ? `${TIERS[tierName].name} ${LIST[tierName].indexOf(pic) + 1}번째 그림이에요!` : tierName === 'hard' ? '꼭꼭 숨었어요. 크게 보면 잘 보여요!' : '수첩 속 물건을 찾아요!', true, 4500); syncMusic();
}
const base = () => Math.max(80, Math.min(board.clientWidth, board.clientHeight*W/H)); // 그림이 다 보이는 폭
const cover = () => { const w = base(); return Math.min(1.5, Math.max(board.clientWidth/w, board.clientHeight/(w*H/W))); }; // 빈틈없이 채우는 배율(너무 커지지 않게 1.5배까지)
function layout() {
  if (shell.hidden || !state) return;
  const w = base(); view.style.width = w + 'px'; view.style.height = w*H/W + 'px';
  if (state.phase === 'won') { state.zoom.s = 1; applyZoom(); } else if (!state.zoom.own) fill(); else applyZoom();
}
new ResizeObserver(layout).observe(board);
function fold() { paper.classList.toggle('fold', records.fold); el('foldname').textContent = records.fold ? '펴기' : '접기'; el('fold').setAttribute('aria-expanded', String(!records.fold)); }
function showStars(lost) {
  const n = starsFor(state.tier, state.slips);
  el('stars').innerHTML = [0, 1, 2].map(k => `<i class="${k < n ? '' : 'off'}${lost && k === n ? ' pop' : ''}">★</i>`).join('');
  el('stars').setAttribute('aria-label', '별 ' + n + '개');
}
function showLeft() { el('left').textContent = state.left + '개 남음'; }
function showHints() { el('hints').textContent = state.hints; el('hint').disabled = !state.hints; }

/* ---------- 크게 보기 ---------- */
const maxZoom = () => cover()*2.6;
function applyZoom() { // 손으로 옮길 때는 60px 더 밀 수 있다(단추 밑에 가린 가장자리도 보이게)
  if (!state) return;
  const z = state.zoom, w = base(), edge = z.own ? 60 : 0, fit = (at, size, room) => size <= room ? (room - size)/2 : Math.min(edge, Math.max(room - size - edge, at));
  z.s = Math.min(maxZoom(), Math.max(1, z.s)); z.x = fit(z.x, w*z.s, board.clientWidth); z.y = fit(z.y, w*H/W*z.s, board.clientHeight);
  view.style.transform = `translate(${z.x}px,${z.y}px) scale(${z.s})`;
  el('zin').disabled = z.s > maxZoom() - .01; el('zout').disabled = z.s < 1.01;
}
function centerOn(x, y) { const z = state.zoom, k = base()*z.s/W; z.x = board.clientWidth/2 - x*k; z.y = board.clientHeight/2 - y*k; applyZoom(); }
function fill() { state.zoom.s = cover(); centerOn(W/2, H/2); }
function zoomAt(s, px, py) { // 화면의 (px,py) 자리는 그대로 두고 키운다
  const z = state.zoom, n = Math.min(maxZoom(), Math.max(1, s)); z.own = true; z.x = px - (px - z.x)*n/z.s; z.y = py - (py - z.y)*n/z.s; z.s = n; applyZoom();
}
function step(k) { // + − 단추: 키보드 커서가 있으면 그 자리를, 없으면 화면 가운데를 키운다
  if (!playable()) return;
  sound.tap(); const c = state.cursor, z = state.zoom, q = base()*z.s/W; zoomAt(z.s*k, c ? z.x + c.x*q : board.clientWidth/2, c ? z.y + c.y*q : board.clientHeight/2);
}
const touches = new Map();
let drag = null;
const local = e => { const r = board.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
board.addEventListener('pointerdown', e => {
  if (!playable() || e.target.closest('#mh-zooms') || (e.pointerType === 'mouse' && e.button)) return;
  const [x, y] = local(e); touches.set(e.pointerId, {x, y}); try { board.setPointerCapture(e.pointerId); } catch {}
  if (touches.size === 1) drag = {x, y, zx: state.zoom.x, zy: state.zoom.y, moved: false, far: e.pointerType === 'mouse' ? 6 : 11};
  else if (drag) { drag.moved = true; drag.pinch = null; }
});
board.addEventListener('pointermove', e => {
  if (!touches.has(e.pointerId) || !drag || !playable()) return;
  const [x, y] = local(e); touches.set(e.pointerId, {x, y});
  if (touches.size >= 2) {
    const [a, b] = [...touches.values()], d = Math.hypot(a.x - b.x, a.y - b.y) || 1, mx = (a.x + b.x)/2, my = (a.y + b.y)/2, z = state.zoom;
    if (!drag.pinch) { drag.pinch = {d, s: z.s, mx, my}; return; }
    z.x += mx - drag.pinch.mx; z.y += my - drag.pinch.my; drag.pinch.mx = mx; drag.pinch.my = my; zoomAt(drag.pinch.s*d/drag.pinch.d, mx, my); return;
  }
  if (Math.hypot(x - drag.x, y - drag.y) > drag.far) drag.moved = true;
  if (drag.moved) { state.zoom.own = true; state.zoom.x = drag.zx + x - drag.x; state.zoom.y = drag.zy + y - drag.y; applyZoom(); }
});
function lift(e) {
  if (!touches.delete(e.pointerId)) return;
  if (touches.size) { const [t] = touches.values(); drag = state && {x: t.x, y: t.y, zx: state.zoom.x, zy: state.zoom.y, moved: true, far: 0}; return; } // 한 손가락만 남으면 이어서 옮긴다
  const d = drag; drag = null;
  if (e.type !== 'pointerup' || !d || d.moved || !playable()) return;
  const [ux, uy] = local(e); if (Math.hypot(ux - d.x, uy - d.y) > d.far) return;
  const z = state.zoom; state.cursor = null; el('cursor').hidden = true;
  const q = base()*z.s/W; pick((d.x - z.x)/q, (d.y - z.y)/q);
}
for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) board.addEventListener(t, lift);
board.addEventListener('wheel', e => { if (!playable()) return; e.preventDefault(); const [x, y] = local(e); zoomAt(state.zoom.s*(e.deltaY < 0 ? 1.18 : 1/1.18), x, y); }, {passive: false});

/* ---------- 찾기 ---------- */
function mark(kind, x, y, size, ms) { const n = document.createElement('div'); n.className = kind; n.style.cssText = `left:${x/W*100}%;top:${y/H*100}%` + (size ? `;width:${size/W*100}%;height:${size/H*100}%` : `;scale:${1/state.zoom.s}`); view.append(n); later(() => n.remove(), ms); }
function onScreen(x, y) { const b = view.getBoundingClientRect(), s = shell.getBoundingClientRect(); return [b.left - s.left + x/W*b.width, b.top - s.top + y/H*b.height]; }
const CHEERS = ['찾았어요!', '여기 있었네요!', '눈이 밝아요!', '좋아요!'];
function pick(x, y) {
  if (x < 0 || y < 0 || x > W || y > H) return; // 그림 밖
  if (!playable() || performance.now() < state.rest) return;
  const reach = 20*W/(base()*state.zoom.s); // 손끝이 빗나가도 되는 거리(화면 20px)
  const near = state.items.map(i => ({i, d: Math.hypot(i.x - x, i.y - y)})).filter(o => o.d <= Math.max(o.i.size*.56, reach)).sort((a, b) => a.i.found - b.i.found || a.d - b.d)[0];
  if (near?.i.found) return; // 이미 찾은 물건을 다시 누른 것은 헛짚기가 아니다
  if (near) found(near.i); else miss(x, y);
}
function found(i) {
  const game = state, now = elapsed(); i.found = true; i.at = performance.now(); game.left--; game.mash = [];
  game.combo = game.combo && now - game.comboAt < 6000 ? game.combo + 1 : 1; game.comboAt = now;
  view.querySelectorAll('.mh-hint').forEach(n => n.remove());
  fade(game); mark('mh-ring', i.x, i.y, i.size*1.5, 700); const [px, py] = onScreen(i.x, i.y); burst(px, py, Math.min(34, 18 + game.combo*4), 8, 24);
  i.node.classList.add('on', 'get'); i.node.setAttribute('aria-label', i.name + ' 찾음'); showLeft(); sound.found(game.combo); mood('happy', 1000);
  if (game.combo > 1) { big(game.combo + '연속!', true); say(i.name + '! 빠르게 찾았어요!', true, 1800); } else say(i.name + ', ' + CHEERS[game.left % CHEERS.length], false, 1800);
  if (!game.left) { freeze(); game.phase = 'clearing'; later(win, 700); }
}
function miss(x, y) {
  const game = state, before = starsFor(game.tier, game.slips), now = performance.now();
  game.slips++; game.combo = 0; mark('mh-no', x, y, 0, 700);
  const lost = starsFor(game.tier, game.slips) < before;
  game.mash = [...game.mash.filter(t => now - t < 1800), now];
  if (lost) { showStars(true); sound.lost(); mood('shock', 1100); say('별이 하나 줄었어요. 천천히 살펴봐요', true, 2600); }
  else sound.miss();
  if (game.mash.length >= 4) { game.mash = []; game.rest = now + 1500; mood('shock', 1400); say('마구 누르면 안 보여요. 잠깐 쉬어요!', true, 2200); } // 마구 누르기 막기
  else if (!lost) say('거기엔 없어요', false, 1300);
}
function hint() {
  if (!playable() || !state.hints) return;
  const list = state.items.filter(i => !i.found), i = list[Math.floor(Math.random()*list.length)], size = 270, off = () => (Math.random() - .5)*120;
  state.hints--; showHints(); view.querySelectorAll('.mh-hint').forEach(n => n.remove());
  const hx = i.x + off(), hy = i.y + off(); state.zoom.s = cover(); centerOn(hx, hy); state.zoom.own = true; mark('mh-hint', hx, hy, size, 3200); /* 동그라미가 보이게 그림을 옮긴다 */ sound.hint(); say(i.name + ', 동그라미 안에 있어요!', true, 3200);
}

/* ---------- 완성 ---------- */
function win() {
  const {pic, tier} = state, own = records.done[tier], time = Math.round(state.time), stars = starsFor(tier, state.slips), old = own[pic.id], bestTime = !!old && time < old.time;
  state.phase = 'won'; showTime(); syncMusic(); say('');
  own[pic.id] = {stars: Math.max(stars, old?.stars || 0), time: Math.min(time, old?.time ?? Infinity)};
  const lap = laps.mark(tier, pic);
  const today = new Date().toDateString();
  if (records.day.date !== today) records.day = {date: today, n: 0};
  const rest = ++records.day.n % REST_EVERY === 0 ? `오늘 ${records.day.n}판 했어요! 쉬었다 할까요?` : '';
  save();
  state.zoom.s = 1; applyZoom(); el('zooms').hidden = true; board.classList.add('done'); sound.win(); mood('happy'); big('모두 찾았어요!');
  if (!calm.matches) { const flash = document.createElement('div'); flash.id = 'mh-flash'; shell.append(flash); later(() => flash.remove(), 700); }
  state.items.forEach((i, k) => later(() => { const [x, y] = onScreen(i.x, i.y); burst(x, y, 22, 8, 24); }, 150 + k*90));
  later(() => {
    const total = totalDone(), all = ALL, next = nextPic(tier), tierDone = !old && LIST[tier].every(p => own[p.id]), allDone = !old && total === all, lapDone = lap && !laps.open(tier);
    if (tierDone || lapDone) { const w = shell.clientWidth, h = shell.clientHeight; for (let k = 0; k < 6; k++) later(() => { burst(w*(.15 + Math.random()*.7), h*(.15 + Math.random()*.4), 40, 9, 26); sound.found(k + 1); }, k*380); }
    el('play').hidden = true; el('result').hidden = el('rabbit').hidden = false;
    el('rtitle').textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars) + ' ' + pic.name;
    el('rmsg').textContent = allDone ? '네 난이도를 모두 끝냈어요! 정말 대단해요' : tierDone ? `${TIERS[tier].name} 그림을 모두 끝냈어요!` : lapDone ? `${TIERS[tier].name} 그림을 처음부터 끝까지 다 했어요!` : `걸린 시간 ${format(time)}${bestTime ? ' 최단 기록!' : ''} · ${lap ? TIERS[tier].name + ' ' + laps.count(tier) : `그림첩\u00a0${total}/${all}`}` + (rest ? ' · ' + rest : '');
    buttons(el('ractions'), [next ? [next.tier !== tier ? TIERS[next.tier].name + ' 시작' : '다음 그림', () => play(next.pic, next.tier), true] : [TIERS[tier].name + ' 처음부터', () => play(laps.begin(tier), tier), true], ['다시 하기', () => play(pic, tier)]]);
  }, 2100);
}
function nextPic(tier) { // 처음부터 도는 중이면 그 다음 그림 → 이 난이도의 남은 그림 → 다음 난이도의 남은 그림. 없으면 undefined
  const tiers = Object.keys(TIERS), t = laps.open(tier) ? tier : tiers.slice(tiers.indexOf(tier)).find(t => !laps.full(t));
  return t && {tier: t, pic: laps.next(t)};
}
function buttons(box, list) {
  box.replaceChildren(...list.map(([text, fn, primary]) => {
    const b = document.createElement('button'); b.textContent = text; b.onclick = fn; if (primary) b.className = 'primary'; return b;
  }));
  (box.querySelector('.primary') || box.firstChild).focus({preventScroll: true});
}

/* ---------- 창: 일시정지, 난이도, 그림첩 ---------- */
function pause() {
  if (!playable()) return;
  freeze(); touches.clear(); drag = null; el('stage').inert = true; el('overlay').hidden = false; el('heading').textContent = '일시정지';
  el('message').textContent = matchMedia('(pointer:fine)').matches ? '마우스로 누르기 · 휠로 크게 보기\n방향키·WASD 이동 · Space 고르기\nH 힌트 · + − 크기 · Esc 계속' : '나가면 이 판은 처음부터 다시 해요.';
  const toggle = (key, name) => [name + ' ' + (records[key] ? '켬' : '끔'), e => { records[key] = !records[key]; save(); e.target.textContent = name + ' ' + (records[key] ? '켬' : '끔'); if (key === 'effects') sound.hint(); }];
  buttons(el('actions'), [['계속', resume, true], ['처음부터 다시', () => play(state.pic, state.tier)], ['난이도 바꾸기', picker], toggle('music', '음악'), toggle('effects', '효과음'), ['오락실로', leave]]);
  for (const b of el('actions').children) b.classList.toggle('half', /^(음악|효과음)/.test(b.textContent));
  syncMusic();
}
function resume() { el('overlay').hidden = true; el('stage').inert = false; if (state.phase === 'playing') runClock(); board.focus({preventScroll: true}); syncMusic(); }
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
el('diff').onclick = e => {
  const b = e.target.closest('button');
  if (b?.dataset.first) { const t = b.dataset.first; play(laps.begin(t), t); return; }
  if (b?.dataset.tier) play(laps.next(b.dataset.tier) || laps.begin(b.dataset.tier), b.dataset.tier);
  else if (b?.dataset.go === 'book') openBook('diff'); else if (b?.dataset.go === 'home') leave();
};
function openBook(from) {
  if (from === 'play') { if (!playable()) return; freeze(); touches.clear(); drag = null; }
  bookFrom = from; bookTier = from === 'diff' ? records.tier : state.tier; el('diff').hidden = true; el('stage').inert = true; el('book').hidden = false;
  showShelf(); el('book').scrollTop = 0; el('bookback').focus({preventScroll: true}); syncMusic();
}
function showShelf() {
  el('booktitle').textContent = `탐정 그림첩 ${totalDone()}/${ALL}`;
  for (const b of el('tabs').children) b.setAttribute('aria-selected', String(b.dataset.tab === bookTier));
  el('list').replaceChildren(...LIST[bookTier].map((p, k) => {
    const b = document.createElement('button'), art = document.createElement('span'), stars = document.createElement('em'), d = records.done[bookTier][p.id];
    b.className = 'mh-pic'; art.className = 'art' + (d ? '' : ' q'); if (d) art.style.backgroundImage = `url("${p.src}")`; else art.textContent = k + 1;
    stars.textContent = d ? '★'.repeat(d.stars) + '☆'.repeat(3 - d.stars) : '\u00a0';
    b.setAttribute('aria-label', d ? `${p.name}, 별 ${d.stars}개` : `${k + 1}번째 그림, 아직 안 함`);
    b.append(art, stars); b.onclick = () => play(p, bookTier); return b;
  }));
}
el('tabs').onclick = e => { const b = e.target.closest('button'); if (b) { bookTier = b.dataset.tab; showShelf(); } };
function closeBook() {
  el('book').hidden = true;
  if (bookFrom === 'diff') { picker(); return; }
  el('stage').inert = false;
  if (bookFrom === 'play') resume(); else el('ractions').querySelector('button')?.focus({preventScroll: true});
}
function start() {
  document.getElementById('home').hidden = true; shell.hidden = false; cleanup(); state = null;
  pen.clearRect(0, 0, W, H); el('result').hidden = el('rabbit').hidden = el('zooms').hidden = true; el('play').hidden = false; el('tray').replaceChildren(); el('left').textContent = el('time').textContent = el('hints').textContent = ''; el('stars').replaceChildren(); fold(); say(''); picker();
}
function leave() {
  cleanup(); shell.hidden = true; state = null; syncMusic();
  document.getElementById('home').hidden = false;
  window.moonlightArcade.refreshHomeRecords?.();
  document.querySelector('[data-game="hidden"]')?.focus({preventScroll: true});
}

/* ---------- 키보드 ---------- */
shell.onkeydown = e => {
  const key = e.key.toLowerCase();
  if (key === 'escape') {
    e.preventDefault(); if (e.repeat) return;
    if (!el('book').hidden) closeBook(); else if (!el('diff').hidden) leave(); else if (!el('overlay').hidden) { if (state.phase === 'failed') leave(); else resume(); } else if (playable()) pause(); else if (state?.phase !== 'clearing') leave();
    return;
  }
  if (!playable() || e.target !== board) return;
  const way = {arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0], arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1]}[key];
  if (way) {
    e.preventDefault(); const c = state.cursor ||= {x: W/2, y: H/2}, far = 26; c.x = Math.min(W - 10, Math.max(10, c.x + way[0]*far)); c.y = Math.min(H - 10, Math.max(10, c.y + way[1]*far));
    el('cursor').hidden = false; el('cursor').style.cssText = `left:${c.x/W*100}%;top:${c.y/H*100}%;scale:${1/state.zoom.s}`; state.zoom.own = true; centerOn(c.x, c.y);
  } else if (key === ' ' || key === 'enter') { e.preventDefault(); if (!e.repeat && state.cursor) pick(state.cursor.x, state.cursor.y); }
  else if (key === 'h') { e.preventDefault(); if (!e.repeat) hint(); }
  else if ('+=-_'.includes(key)) { e.preventDefault(); step('+='.includes(key) ? 1.4 : 1/1.4); }
};
el('back').onclick = () => { if (state?.phase === 'clearing') return; if (playable() && state.left < state.items.length) pause(); else leave(); }; // 하던 판이 있으면 먼저 묻는다
el('pause').onclick = pause; el('hint').onclick = () => { hint(); board.focus({preventScroll: true}); }; el('zin').onclick = () => { step(1.4); board.focus({preventScroll: true}); }; el('zout').onclick = () => { step(1/1.4); board.focus({preventScroll: true}); };
el('fold').onclick = () => { records.fold = !records.fold; save(); sound.tap(); fold(); board.focus({preventScroll: true}); };
el('bookopen').onclick = () => openBook(state?.phase === 'won' ? 'result' : 'play');
el('bookback').onclick = closeBook;
document.addEventListener('visibilitychange', () => { if (document.hidden && playable()) pause(); else syncMusic(); });
window.moonlightHiddenHas = (t, id) => LIST[t].some(p => p.id === id); window.moonlightArcade.refreshHomeRecords?.(); // 홈 기록은 지금 있는 판만 센다
if (location.pathname.includes('/review/')) window.__mh = {state: () => state, records, PICS, LIST, TIERS, ITEMS, SPOTS, hide, pick, apply: applyZoom, play: (id, t) => play(PICS.find(p => p.id === id), t)};
window.moonlightArcade.register('hidden', {start});
})();
