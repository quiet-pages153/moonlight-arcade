(() => {
const get=id=>document.getElementById(id);
const miniGames={};
const current=window.MOONLIGHT_VERSION;
const online=Boolean(document.currentScript?.getAttribute('src'))&&/^https?:$/.test(location.protocol);
const home=get('home');
const updateStrip=get('home-update');
const seenKey='moonlight-arcade.seen-version';
const tryKey='moonlight-arcade.update-try';
let attemptedVersion, dismissedAttempt;
let seenVersion, updateChecked=false, latest, checking=false, offer;
if(current){
  const [,month,day]=current.date.split('-');
  get('home-version').textContent='버전 '+current.version+' · '+Number(month)+'.'+day;
  try { seenVersion=localStorage.getItem(seenKey); } catch {}
  try { attemptedVersion=sessionStorage.getItem(tryKey); } catch {}
}
function showUpdate(info,available){
  const preparing=available&&info.version===attemptedVersion;
  if(preparing&&dismissedAttempt===info.version){
    if(offer)updateStrip.hidden=true;
    offer=undefined;
    return;
  }
  offer=available?info.version:undefined;
  get('home-update-title').textContent=preparing?'새 버전을 준비 중이에요. 잠시 뒤 다시 열어 주세요':
    available?'새 버전 '+info.version+'이 나왔어요':info.version+'로 업데이트됐어요';
  const notes=get('home-update-notes');
  notes.hidden=preparing;
  notes.replaceChildren(...info.notes.slice(0,3).map(note=>{
    const li=document.createElement('li');
    li.textContent=note;
    return li;
  }));
  const button=get('home-update-action');
  button.textContent=available&&!preparing?'업데이트 하기':'닫기';
  button.onclick=()=>{
    if(available&&!preparing){
      const url=new URL(location.href);
      url.searchParams.set('v',info.version);
      url.searchParams.set('r',Date.now());
      try { sessionStorage.setItem(tryKey,info.version); } catch {}
      location.replace(url.href);
    }else{
      if(preparing)dismissedAttempt=info.version;
      updateStrip.hidden=true;
      offer=undefined;
      if(latest&&!home.hidden&&!document.hidden)showUpdate(latest,true);
    }
  };
  updateStrip.hidden=false;
}
async function checkVersion(){
  if(!online||!current||home.hidden||document.hidden||navigator.onLine===false)return;
  if(!updateChecked){
    updateChecked=true;
    const previous=seenVersion;
    seenVersion=current.version;
    try { localStorage.setItem(seenKey,seenVersion); } catch {}
    if(Number(attemptedVersion)>Number(current.version)){
      showUpdate({version:attemptedVersion,notes:[]},true);
    }else if((previous&&Number(previous)<Number(current.version))||
        (!previous&&new URLSearchParams(location.search).get('v')===current.version)){
      showUpdate(current,false);
    }
  }
  if(latest&&(offer||updateStrip.hidden))showUpdate(latest,true);
  if(checking)return;
  checking=true;
  try {
    const response=await fetch('version.json?t='+Date.now(),{cache:'no-store'});
    if(!response.ok)return;
    const info=await response.json();
    if(typeof info.version!=='string'||!/^\d+\.\d{2}$/.test(info.version))return;
    if(Number(info.version)<=Number(current.version)){
      latest=undefined;
      if(offer&&offer!==attemptedVersion){
        updateStrip.hidden=true;
        offer=undefined;
      }
    }else if(Array.isArray(info.notes)){
      latest=info;
      if(!home.hidden&&!document.hidden&&(updateStrip.hidden||offer))showUpdate(info,true);
    }
  } catch {
    // Updates are optional when the connection is unavailable.
  } finally {
    checking=false;
  }
}
if(online){
  document.addEventListener('visibilitychange',checkVersion);
  new MutationObserver(checkVersion).observe(home,{attributes:true,attributeFilter:['hidden']});
  checkVersion();
}
const blocksRecordKey='moonlight-starlight-blocks-v1';
const minesRecordKey='moonlight-mines-v1';
const bubbleRecordKey='moonlight-bubble-v1';
const logicRecordKey='moonlight-logic-v1';
const cardsRecordKey='moonlight-cards-v1';
const hiddenRecordKey='moonlight-hidden-v1';
const homeCardKey='moonlight-arcade.home-card';
const gameCards=[...document.querySelectorAll('[data-game]')];
function readBlocksRecord(){
  try { return JSON.parse(localStorage.getItem(blocksRecordKey)) || {}; }
  catch { return {}; }
}
let recordGame;
try { recordGame=localStorage.getItem(homeCardKey); } catch {}
if(!gameCards.some(card=>card.dataset.game===recordGame))recordGame='rabbit';
function refreshHomeRecords(){
  const rabbit=recordGame==='rabbit';
  const blocks=recordGame==='blocks';
  const mines=recordGame==='mines';
  const bubble=recordGame==='bubble';
  const logic=recordGame==='logic';
  const cards=recordGame==='cards';
  const hidden=recordGame==='hidden';
  const theater=recordGame==='theater';
  get('home-rabbit-records').hidden=!rabbit;
  get('home-block-records').hidden=!blocks;
  get('home-mines-records').hidden=!mines;
  get('home-bubble-records').hidden=!bubble;
  get('home-logic-records').hidden=!logic;
  get('home-cards-records').hidden=!cards;
  get('home-hidden-records').hidden=!hidden;
  get('home-theater-records').hidden=!theater;
  get('home-pending-records').hidden=rabbit||blocks||mines||bubble||logic||cards||hidden||theater;
  get('album').hidden=!rabbit;
  if(!rabbit){
    get('collection').hidden=true;
    get('album').setAttribute('aria-expanded','false');
  }
  if(blocks){
    const saved=readBlocksRecord();
    const level=['normal','hard'].includes(saved.difficulty)?saved.difficulty:'easy';
    const {score=0,bestTime=null,wins=0}=level==='easy'?saved:(saved.byDifficulty?.[level]||{});
    get('home-block-level').textContent={easy:'쉬움',normal:'보통',hard:'어려움'}[level];
    get('home-block-score').textContent=Number(score).toLocaleString('ko-KR');
    const tenths=Math.floor(bestTime/100);
    const minutes=String(Math.floor(tenths/600)).padStart(2,'0');
    const seconds=String(Math.floor(tenths/10)%60).padStart(2,'0');
    get('home-block-time').textContent=bestTime===null?'—':minutes+':'+seconds+'.'+tenths%10;
    get('home-block-wins').textContent=Number(wins).toLocaleString('ko-KR')+'회';
  }
  if(bubble){
    let saved={};
    try { saved=JSON.parse(localStorage.getItem(bubbleRecordKey))||{}; } catch {}
    get('home-bubble-score').textContent=Number(saved.bestScore||0).toLocaleString('ko-KR');
    get('home-bubble-stage').textContent=Number(saved.bestStage||0).toLocaleString('ko-KR');
  }
  if(logic){
    let done=[];
    try { const all=JSON.parse(localStorage.getItem(logicRecordKey))?.done||{}; done=(window.moonlightLogicPuzzles||[]).map(p=>all[p.id]).filter(d=>d&&d.stars>=1&&d.stars<=3); } catch {}
    get('home-logic-count').textContent=done.length+'/'+(window.moonlightLogicPuzzles?.length||60);
    get('home-logic-stars').textContent='★ '+done.reduce((sum,d)=>sum+(Number(d?.stars)||0),0);
  }
  if(cards){
    let done=[];
    try { done=Object.values(JSON.parse(localStorage.getItem(cardsRecordKey))?.done||{}).filter(d=>d&&d.stars>=1&&d.stars<=3&&Number.isFinite(d.time)); } catch {}
    get('home-cards-count').textContent=done.length+'/27';
    get('home-cards-stars').textContent='★ '+done.reduce((sum,d)=>sum+Math.floor(Number(d.stars)),0);
  }
  if(hidden){
    let done=[];
    try { const all=JSON.parse(localStorage.getItem(hiddenRecordKey))?.done||{}; done=['baby','easy','normal','hard'].flatMap(t=>Object.entries(all[t]||{}).filter(([id])=>window.moonlightHiddenHas?.(t,id)).map(([,d])=>d)).filter(d=>d&&d.stars>=1&&d.stars<=3&&Number.isFinite(d.time)); } catch {}
    get('home-hidden-count').textContent=done.length+'/32';
    get('home-hidden-stars').textContent='★ '+done.reduce((sum,d)=>sum+Math.floor(Number(d.stars)),0);
  }
  if(mines){
    let saved={};
    try { saved=JSON.parse(localStorage.getItem(minesRecordKey))||{}; } catch {}
    const level=['normal','hard'].includes(saved.difficulty)?saved.difficulty:'easy';
    const {bestTime=null,bestStreak=0}=saved.byDifficulty?.[level]||{};
    get('home-mines-level').textContent={easy:'쉬움',normal:'보통',hard:'어려움'}[level];
    const sec=Math.floor(bestTime/1000);
    get('home-mines-time').textContent=bestTime===null?'—':String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0');
    get('home-mines-wins').textContent=Number(bestStreak).toLocaleString('ko-KR')+'판';
  }
}
window.moonlightArcade=Object.freeze({
  register(id,game){miniGames[id]=game;},
  open:launch, // 극장에서 게임으로 바로 가기
  refreshHomeRecords,
  showRabbitRecords(bests,perfectRescues){
    get('difficultyRecords').querySelectorAll('b').forEach((value,i)=>{
      value.textContent=bests[i];
      value.title=value.textContent;
    });
    const marks=get('perfectRecords');
    marks.textContent=Array.from({length:5},(_,id)=>perfectRescues.has(id)?'✦':'◇').join('');
    const areas=Array.from(perfectRescues).sort().map(id=>(id+1)+'구역');
    marks.setAttribute('aria-label',areas.length?'완벽 구출 '+areas.join(', '):'완벽 구출 기록 없음');
  }
});
refreshHomeRecords();
const difficultyButtons=[...get('difficulty').querySelectorAll('[data-mode]')];
function closeDifficulty(){
  get('difficulty').hidden=true;
  get('home').inert=false;
}
function launch(id){
  const game=miniGames[id];
  if(id==='rabbit'&&game.unlocked?.()){
    get('home').inert=true;
    get('difficulty').hidden=false;
    difficultyButtons[0]?.focus();
  }else game.start(0);
}
let selectedCard = null;
for(const card of gameCards){
  card.onclick=()=>{
    const id=card.dataset.game;
    recordGame=id;
    try { localStorage.setItem(homeCardKey,id); } catch {}
    refreshHomeRecords();
    const game=miniGames[id];
    for(const option of gameCards){
      option.setAttribute('aria-pressed',String(option===card));
      option.classList.toggle('armed',option===card&&Boolean(game?.start));
    }
    if (selectedCard !== card || !game?.start) {
      selectedCard = card;
      return;
    }
    selectedCard = null;
    card.setAttribute('aria-pressed','false');
    card.classList.remove('armed');
    launch(id);
  };
}
for(const button of difficultyButtons){
  button.onclick=()=>{
    if(!miniGames.rabbit?.unlocked?.()||get('difficulty').hidden)return;
    const mode=Number(button.dataset.mode);
    closeDifficulty();
    miniGames.rabbit.start(mode);
  };
}
get('difficultyBack').onclick=()=>{
  closeDifficulty();
  gameCards.find(card=>card.dataset.game==='rabbit')?.focus();
};
get('difficulty').addEventListener('keydown',e=>{
  if(e.key==='Escape')get('difficultyBack').onclick();
});

get('album').onclick=()=>{
  const album=get('collection');
  album.hidden=!album.hidden;
  get('album').setAttribute('aria-expanded',String(!album.hidden));
};
})();
