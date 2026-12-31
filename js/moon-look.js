'use strict';
{
// 단추와 창의 모양을 한 곳에 (1.97, 사용자가 고른 C안: 금색 액자 창, 채운 단추, 홈의 둥근 금색 단추).
// 다른 파일의 모양보다 뒤에 와야 하므로 게임 파일들 다음에 불러온다. 새 창을 만들면 BOX나 BAR에 이름만 더한다.
const BAR = '#mm-result,#bub-result,#lg-result,#mc-result,#mm-guide,#bub-guide,#sb-guide-card'; // 화면 폭을 다 쓰는 낮은 판: 얇은 액자
const BOX = `.panel:not(${BAR}),.difficultyPanel,#soundPanel,#installGuide,#home-guide`; // 가운데 뜨는 창: 금색 액자
const GEM = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='28' height='28'%3E%3Cpath d='M14 1 27 14 14 27 1 14z' fill='%235a2d12'/%3E%3Cpath d='M14 4 24 14 14 24 4 14z' fill='%23fff0b8'/%3E%3Cpath d='M24 14 14 24 11 21 21 11z' fill='%23d8902c'/%3E%3C/svg%3E\")";
const GOLD = 'background:linear-gradient(#ffeaa4,#ffb83a)!important;color:#3a1a08!important;box-shadow:inset 0 -3px #cf7f1c!important';
const style = document.createElement('style'); style.textContent = `
:is(${BOX}){position:relative;overflow:visible!important;border:0!important;border-radius:6px!important;background:#1c0f3d!important;box-shadow:0 0 0 2px #4b230f,0 0 0 4px #ffe9a6,0 0 0 10px #e9a93c,0 0 0 12px #b86e22,0 0 0 14px #5a2d12,0 18px 34px 12px #000a!important}
:is(#soundPanel,#installGuide,#home-guide){position:fixed}
:is(${BOX})::before{content:'';position:absolute;inset:-21px;z-index:2;pointer-events:none;background:${GEM} 0 0,${GEM} 100% 0,${GEM} 0 100%,${GEM} 100% 100%;background-repeat:no-repeat}
:is(.panel:not(${BAR}),.difficultyPanel){padding:20px 16px!important}
:is(${BOX}) h2{margin:0 0 12px;color:#ffdc74!important;font-size:23px!important;line-height:1.2}
.panel:not(${BAR}) p{color:#fff!important;font-size:16px!important;line-height:1.4!important}
:is(${BAR}){border:0!important;border-radius:5px!important;background:#1c0f3d!important;box-shadow:0 0 0 1px #4b230f,0 0 0 3px #ffe9a6,0 0 0 6px #e9a93c,0 0 0 8px #5a2d12,0 8px 18px 8px #0008!important}
:is(${BAR}) h2{color:#ffdc74!important;font-size:20px!important}
:is(${BAR}) p{font-size:16px!important}
:is(${BAR},.panel,.difficultyPanel,#soundPanel) button{border:0!important;border-radius:8px!important;background:#3d2673!important;color:#fff!important;box-shadow:none!important;font-size:18px!important;line-height:1.1!important}
:is(.panel:not(${BAR}),.difficultyPanel) button{min-height:44px!important}
.difficultyPanel .tile{display:flex!important;flex-direction:row!important;align-items:center;justify-content:space-between!important;padding:0 16px!important;clip-path:none!important}
.difficultyPanel .tile:only-child,#difficulty .tile,#mm-diff .tile{justify-content:center!important}
.difficultyPanel .tile::before{content:none!important}
.difficultyPanel small{font-size:14px!important}
.difficultyPanel>button,.difficultyPanel :is(.mh-row,.mc-row,.lg-row) button{min-height:36px!important;padding:0 14px!important;font-size:16px!important}
:is(${BAR},.panel,.difficultyPanel,#soundPanel) button:is(.primary,.sel,#action,#sb-primary,#soundDone,#mm-next,#sb-guide-next,#sb-practice),#sb-difficulty-picker button[aria-pressed=true]{${GOLD}}
:is(${BAR}) :is(#mm-skip,#bub-skip){font-size:14px!important}
:is(.panel:not(${BAR}),.difficultyPanel){max-width:min(290px,calc(100% - 20px))!important}
.panel:has(#crew:not([hidden])){max-width:min(320px,calc(100% - 20px))!important}
#overlay .panel #finish{min-height:0!important;margin-top:12px;background:none!important;color:#ffe9a6!important;font-size:16px!important}
#overlay #crew .crewChoice[aria-pressed=true]{background:#5a3a9e!important;box-shadow:inset 0 0 0 2px #ffdc74!important}
#soundPanel button{padding:0 11px;min-height:40px}
:is(${BOX},${BAR}){word-break:keep-all;overflow-wrap:anywhere}
#home-guide{width:min(540px,calc(100% - 48px))}
.homeGuideLayout{max-height:min(640px,calc(var(--app-h,100dvh) - 64px - env(safe-area-inset-top) - env(safe-area-inset-bottom)))}
.homeGuideHeading,.homeGuideTabs{background:none}.homeGuideHeading h2{margin:0}
:is(.homeGuideHeading,.homeGuideTabs) button{min-height:36px;border:0;border-radius:8px;background:#3d2673;color:#fff;font-size:16px}
.homeGuideTabs button[aria-selected=true]{${GOLD}}
/* 게임 이름은 옆으로 밀지 않고 여러 줄로 다 보이게(컴퓨터에서 스크롤 막대가 단추를 덮던 것) */
.homeGuideHeading,.homeGuideTabs{flex:none}.homeGuideTabs{flex-wrap:wrap;gap:6px;overflow:visible;padding:0 12px 10px}
.homeGuideTabs button{flex:1 0 auto;min-height:32px;padding:0 9px;font-size:14px}
#home-guide [role=tabpanel]{flex:1;scrollbar-width:thin}
@media(max-height:480px){.homeGuideTabs{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none}.homeGuideTabs::-webkit-scrollbar{display:none}} /* 눕힌 폰은 한 줄 */
#sb-game.sb-ended #sb-panel .panel{padding:14px 12px!important}#sb-game.sb-ended #sb-panel button{font-size:16px!important;padding:0 6px}
#sb-intro .panel{max-width:285px}#sb-intro button{margin:2px 4px;padding:0 16px}
/* 게임 위쪽의 뒤로·멈춤 단추와 건너뛰기: 네모로직·카드·숨은그림과 같은 채운 모양 */
#mm-game :is(#mm-back,#mm-pause),#bub-hud button,#sb-game .sb-top button{border:0!important;background:#4a2d78!important;box-shadow:inset 0 -3px #2c1850,inset 0 2px #7d5bb8!important}
#mm-game :is(#mm-back,#mm-pause){flex:none;width:38px;height:38px;padding:0;border-radius:19px}
#lg-game #lg-skip{border:0!important;border-radius:8px!important}
#game header{gap:6px}#game header button{min-height:32px;border:0;border-radius:16px;padding:0 12px;background:#4a2d78;box-shadow:inset 0 -3px #2c1850,inset 0 2px #7d5bb8}
#lg-game #lg-tabs button{border:0!important;background:#4a2d78}#lg-game #lg-tabs button[aria-pressed=true]{background:#ffdc74}
#mm-stats span,#bub-hud .bub-pill{border:0!important}
.homeFrame{padding-top:min(26px,3dvh)}
#home-music,#home-guide-open{top:-10px;width:46px;height:46px;min-height:0;padding:0;display:grid;place-items:center;border:0;border-radius:50%;box-shadow:inset 0 -3px #cf7f1c,0 0 0 2px #5a2d12,0 4px 8px #000a;background:linear-gradient(#ffeaa4,#ffb83a);color:#ffe9a6;font-size:14px;font-weight:400}
#home-music{left:8px}#home-guide-open{right:8px}
:is(#home-music,#home-guide-open) svg{width:26px;height:26px;fill:#5a2d12}
:is(#home-music,#home-guide-open) span{position:absolute;top:51px;left:50%;translate:-50% 0;white-space:nowrap;text-shadow:0 1px 3px #000,0 0 6px #000}
#home-music.on{background:linear-gradient(#ffeaa4,#ffb83a);color:#ffe9a6;box-shadow:inset 0 -3px #cf7f1c,0 0 0 3px #fff,0 0 16px 4px #ffd36b}
#home-music.on svg{fill:#5a2d12}
.tileLabel{font-size:clamp(15px,4.7vw,19px)}
#album{min-height:32px;padding:0 10px;border:0;border-radius:8px;background:#3d2673;font-size:14px}
@media(min-aspect-ratio:1/1) and (max-height:760px){ /* 가로 화면: 네 칸씩 두 줄(두 칸이면 맨 아랫줄이 화면 밖으로 나감) */
.homeFrame{width:min(720px,calc(100% - 40px))}.tiles:not(.difficultyOptions){grid-template-columns:repeat(4,minmax(0,1fr));grid-auto-rows:clamp(66px,20dvh,150px)}
.tile:not([data-game=hidden],[data-game=theater]) .tileArt{object-fit:contain;padding-inline:0!important}
}
@media(max-aspect-ratio:1/1) and (max-height:760px){.tiles:not(.difficultyOptions){grid-auto-rows:clamp(64px,calc(var(--app-h,100dvh)*.187 - 32px),152px)}} /* 기록 줄과 버전 글씨가 겹치지 않게 */
@media(max-height:480px){ /* 눕힌 폰 */
#overlay{place-items:safe center}.homeFrame{padding-top:4px}#home-music{left:-64px;top:4px}#home-guide-open{right:-64px;top:4px}
#installGuide{padding:12px 20px 8px}#installGuide img{display:none}#installGuide h2{margin-bottom:6px}#installGuide .installWhy{gap:2px;margin-bottom:10px}#installGuide .installMain{min-height:48px}
:is(.panel:not(${BAR}),.difficultyPanel){padding:12px 16px!important}
.panel:has(#crew:not([hidden])){max-width:min(560px,calc(100% - 20px))!important}#crew{grid-template-columns:repeat(3,1fr)}
}
`; document.head.append(style);
// 글씨로 쓰던 ❮ 와 Ⅱ는 글씨체마다 모양이 달라 그림으로 통일
const ICON = {'❮': '<path d="M13.200 2.700a1.500 1.500 0 0 1 0 2.100L8 10l5.200 5.200a1.500 1.500 0 0 1-2.100 2.100l-6.300-6.200a1.500 1.500 0 0 1 0-2.200l6.300-6.200a1.500 1.500 0 0 1 2.100 0z"/>', 'Ⅱ': '<path d="M5.500 3h2A1.500 1.500 0 0 1 9 4.500v11A1.500 1.500 0 0 1 7.500 17h-2A1.500 1.500 0 0 1 4 15.500v-11A1.500 1.500 0 0 1 5.500 3zM12.500 3h2A1.500 1.500 0 0 1 16 4.500v11a1.500 1.500 0 0 1-1.500 1.500h-2a1.500 1.500 0 0 1-1.500-1.500v-11A1.500 1.500 0 0 1 12.500 3z"/>'};
for (const b of document.querySelectorAll('button')) { const k = b.textContent.trim(); if (ICON[k]) b.innerHTML = `<svg viewBox="0 0 20 20" width="18" height="18" fill="currentColor" aria-hidden="true" style="display:block;margin:auto">${ICON[k]}</svg>`; }
}
