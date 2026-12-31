(() => {
const get = id => document.getElementById(id);
const board = get('board'), bombButton = get('bomb');
// 1.59 (사용자 선택): 보스 체력 줄·우정 게이지는 판 위에 겹쳐 띄움 → 판 칸 크기가 늘 같아 눌리거나 작아지지 않음
const bombCount = bombButton.querySelector('.bombCount');
const friendshipMeter=document.createElement('div');
const friendshipFill=document.createElement('span');
friendshipMeter.hidden=true;
friendshipMeter.setAttribute('role','progressbar');
friendshipMeter.setAttribute('aria-label','우정 게이지');
friendshipMeter.setAttribute('aria-valuenow','0');
Object.assign(friendshipMeter.style,{height:'8px',background:'#38294f',borderRadius:'4px',overflow:'hidden',margin:'4px 8px 0'});
Object.assign(friendshipFill.style,{display:'block',height:'100%',background:'#ffaddb',width:'0%'});
friendshipMeter.append(friendshipFill);
const fieldTop=document.createElement('div');fieldTop.id='fieldTop';
get('field').prepend(fieldTop);fieldTop.append(friendshipMeter,get('bossHud'));
const ctx = board.getContext('2d');
const W = 360, H = 710, startY = 648, minY = 385, maxY = 679;
const boardCorners = [[6,6],[W-10,6],[6,H-10],[W-10,H-10]];
const warningDash = [4,5], solidLine = [];
const combatTimers = ['heavyShake','enemyKillShake','bossFlash','pickupRing','hurtFlash','specialFlash','bossBanner','squadNotice','bombTime'];
const shipWidths = [44,49,60,73];
const shotPitches = [0,1,-1,.5].map(semitones=>2**(semitones/12)); // 사용자: 너무 튀면 듣기 싫음 → 1음 안쪽만
// 1.37 (사용자 지시): 몹 체력 +20%, 적 탄속 +5%, 몹 수 +15%
const mobHpBoost=1.2, mobCountBoost=1.15;
const enemyFireInterval=.77, enemyBulletSpeed=1.13*1.05, enemyDurability=1.15, bossDurability=1.30, entryDuration=.70;
const doubleDamagePowers = [2,4,6,8];
// 1.52 밸런스: 무기 단계마다 세기가 확실히 오르게(한 발 피해), 적·보스 체력은 구역마다 오름
const weaponDamage=[1,.75,2,1.1,2.6,1.4,3.2,1.7,4,3.6];
const areaHpScale=[1.2,1.8,2.4,3,3.6], areaBossScale=[.9,1,1.1,1.2,1.3];
function areaHp(){return areaHpScale[(run?.area||1)-1]??1;}
const dropMilestones = [2,5,8];
const combatWarning=.8, meteorWarning=.9, meteorSpacing=1.1;
const straightVolley = [0], satelliteVolley = [-40,40];
const extraVolleys = [[-36,28],[-55,0,55]];
const bossVolley = [-75,0,75], bossPortVolley = [-111,-74,-37,0,37,74,111];
const bossFans = [[-110,-55,0,55,110],[-74,-28,32,88],[-125,-84,-34,25,93]];
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const storageKey = 'moonlight-arcade.best.v1';
const challengeKey='moonlight-arcade.perfect-rescues.v1';
const perfectRescues=new Set();
try{
  const saved=JSON.parse(localStorage.getItem(challengeKey));
  if(Array.isArray(saved))for(const id of saved)if(Number.isInteger(id)&&id>=0&&id<5)perfectRescues.add(id);
}catch{}
const rescueNames=['솜이','레미','블루','민티','루나','용기별'];
const supportNames=['3방향','집중탄','쌍발','유도탄','교차탄'];
const clearKey='moonlight-arcade.campaign-clear.v1';
let cleared=false,mode=0;
try{cleared=localStorage.getItem(clearKey)==='1';}catch{}
const difficulties=['쉬움','보통','어려움'];
const bestKeys=difficulties.map(difficulty=>'moonlight-arcade.best.'+difficulty+'.v1');
const difficultyBests=bestKeys.map(key=>{
  try{return Math.max(0,Number(localStorage.getItem(key))||0);}catch{return 0;}
});
const pressure=[
  {speed:.08,interval:.1,opening:0,extraEvery:4, // 1.44: 쉬움 적도 조금 더 쏨
  bossHp:[20,36,12]}, // 1.44: 원래의 쉬움 1.2배·보통 1.5배·어려움 1.8배
  {speed:.23,interval:.24,opening:.49,extraEvery:3,bossHp:[36,58,22]},
  {speed:.38,interval:.36,opening:.72,extraEvery:1,bossHp:[56,86,36]} // 1.40: 휘어지는 탄 매번(2→1)
];
const albumKey='moonlight-arcade.rescue.v1';
const unlocked=new Set();
try {
  const saved=JSON.parse(localStorage.getItem(albumKey));
  if(Array.isArray(saved))for(const id of saved)if(Number.isInteger(id)&&id>=0&&id<6)unlocked.add(id);
} catch {}
const itemColors={shield:'#8fd6ff',star:'#ffe17c',bolt:'#b8a2ff',comet:'#8efbe9',preview:'#fff2b4',bomb:'#ffcd74'};
const itemLabels={star:'무기 강화',bolt:'연사 6초',comet:'유도탄 6초',preview:'최대 무기 8초'};
let best = 0;
try { best = Math.max(0, Number(localStorage.getItem(storageKey)) || 0); } catch {}
const maxShots=96,maxBullets=192,maxBursts=24,maxParticles=220;
const hookRadius=34,shardRange=70,shardSpeed=340;
const muzzleDuration=.050,hitFlashDuration=.060,enemyHitFlashDuration=.090;
const enemyKillShakeDuration=.12,scorePopupDuration=.6;
const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
const shotColors=['#94ffdc','#dc9fff','#ffdc78'];
const weapons=[
  {name:'가는 단발',color:'#94ffdc',length:12,width:3,lanes:[[0,0]]},
  {name:'가는 쌍발',color:'#b2f9ed',length:13,width:3,lanes:[[-6,0],[6,0]]},
  {name:'굵은 단발',color:'#9ee4ff',length:19,width:7,lanes:[[0,0]]},
  {name:'교차 쌍발',color:'#a7b4ff',length:19,width:4,lanes:[[-8,18],[8,-18]]},
  {name:'갈고리탄',color:'#d1a4ff',length:20,width:6,shape:'arrow',lanes:[[0,0]]},
  {name:'긴 쌍발',color:'#e8abff',length:26,width:5,lanes:[[-10,0],[10,0]]},
  {name:'물결 단발',color:'#ffabd8',length:28,width:7,shape:'diamond',lanes:[[0,0]]},
  {name:'별가루 쌍발',color:'#ffc4aa',length:28,width:5,shape:'diamond',lanes:[[-9,-11],[9,11]]},
  {name:'중앙 포격',color:'#ffe9aa',length:34,width:10,shape:'arrow',lanes:[[0,0]]},
  {name:'금빛 3방향',color:'#ffdc78',length:36,width:6,shape:'arrow',lanes:[[-11,-145],[0,0],[11,145]]}
];
const companions=[
  {name:'솜이',color:'#ffaddb',length:19,width:5,shape:'diamond',lanes:[[-7,-90],[0,0],[7,90]]},
  {name:'레미',color:'#ffe375',length:45,width:8,shape:'arrow',lanes:[[0,0]]},
  {name:'블루',color:'#8fd6ff',length:27,width:4,shape:'diamond',lanes:[[-7,-25],[7,25]]},
  {name:'민티',color:'#8df2e3',length:20,width:8,lanes:[[0,0]],cadence:.54,shotOptions:{homing:true,damage:1}},
  {name:'루나',color:'#ffd3a6',length:34,width:9,lanes:[[-9,20],[9,-20]],cadence:.52}
];
const maxPower=weapons.length-1;
// 1.52 (사용자 선택): 구역별 최대 무기 단계 1구역 Lv4·2구역 Lv6·3구역 Lv8·4구역부터 Lv10. 상한에서 별은 보호막
const areaPowerCap=[3,5,7,9,9];
function powerCap(r=run){return Math.min(maxPower,areaPowerCap[(r.area||1)-1]??maxPower);}
const friendshipGoal=28, friendshipRadius=43;
const specialNames=['부채꼴 폭죽','관통 광선','별빛 방어막','두 배 연사','X자 교차 탄막'];
const specialDurations=[.4,1.2,3,4,2];
const specialSounds=[
  [[550,1320,.18,.15],[1000,470,.19,.10,'square',.18]],
  [[290,810,.7,.16,'sawtooth'],[580,1020,.43,.1,'sine',.12]],
  [[440,660,.34,.14,'sine'],[660,880,.42,.11,'sine',.12]],
  [[440,620,.09,.11],[620,830,.09,.11,'triangle',.09],[830,1240,.15,.12,'triangle',.18]],
  [[1047,392,.42,.13],[330,988,.42,.13]]
];
const fanStyle={...companions[0],lanes:Array.from({length:15},(_,i)=>[0,(i-7)*48])};
const crossStyle={...companions[4],lanes:[[-22,175],[22,-175]]};
function companionIndex(area){return area-1;}
function companion(){return companions[companionIndex(run.area)];}
function launch(style,x,y,options={}){
  if(run.shots.length+style.lanes.length>maxShots)return;
  // 1.52: 동료·특수 탄은 적 체력이 오른 만큼 같이 세짐 (내 무기는 weaponDamage 표)
  const opts=options.player?options:{...options,damage:(options.damage||1)*areaHp()};
  for(const [offset,vx] of style.lanes)run.shots.push({x:x+offset,y,vx,style,age:0,...opts});
}
const stars = Array.from({length: 49}, (_, i) => [(i*83+19)%W,(i*193+31)%H,i%4===0?2:1]);
let state = 'home', run, last = 0, drag = null, dragTarget = null;
const keys = new Set();
const moveKeys = new Map([
  ['ArrowLeft','left'],['ArrowRight','right'],['ArrowUp','up'],['ArrowDown','down'],
  ['KeyA','left'],['KeyD','right'],['KeyW','up'],['KeyS','down']
]);
function focusBoard(){board.focus({preventScroll:true});}
function loadSprite(url){
  const image=new Image();
  image.src=url;
  return image;
}
function loadBackgroundCutout(url,tolerance,brightness){
  const image=loadSprite(url);
  const layer=document.createElement('canvas');
  layer.width=layer.height=0;
  image.addEventListener('load',()=>{
    layer.width=image.naturalWidth;
    layer.height=image.naturalHeight;
    const g=layer.getContext('2d');
    g.drawImage(image,0,0);
    const pixels=g.getImageData(0,0,layer.width,layer.height);
    const {data}=pixels;
    const red=data[0],green=data[1],blue=data[2];
    for(let i=0;i<data.length;i+=4){
      const distance=Math.max(Math.abs(data[i]-red),Math.abs(data[i+1]-green),Math.abs(data[i+2]-blue));
      if(distance<=tolerance){
        data[i+3]=0;
      }else if(brightness!==1){
        data[i]*=brightness;
        data[i+1]*=brightness;
        data[i+2]*=brightness;
      }
    }
    g.putImageData(pixels,0,0);
  },{once:true});
  return layer;
}
const skyArt=loadSprite("assets/sprites/bg-sky.png");
const bigMoonArt=loadBackgroundCutout("assets/sprites/bg-bigmoon.png",8,1);
const terrainArt=loadBackgroundCutout("assets/sprites/bg-moon.png",13,.85);
const skyTrim=24;
let backgroundTime=0;
const playerArt=[
  loadSprite("assets/sprites/player-base.png"), loadSprite("assets/sprites/player-cannon.png"),
  loadSprite("assets/sprites/player-pods.png"), loadSprite("assets/sprites/player-gold.png")
];
const crewShips=[
  loadSprite("assets/sprites/som.png"), loadSprite("assets/sprites/lemon.png"),
  loadSprite("assets/sprites/grape.png"), loadSprite("assets/sprites/dash.png"),
  loadSprite("assets/sprites/moon.png")
];
const crewPortraits=[
  loadSprite("assets/sprites/som-pilot.png"), loadSprite("assets/sprites/lemon-pilot.png"),
  loadSprite("assets/sprites/grape-pilot.png"), loadSprite("assets/sprites/dash-pilot.png"),
  loadSprite("assets/sprites/moon-pilot.png")
];
const enemiesArt={
  gold:loadSprite("assets/sprites/star-gold.png"), purple:loadSprite("assets/sprites/star-purple.png"),
  diving:loadSprite("assets/sprites/star-dive.png"), moth:loadSprite("assets/sprites/moth.png"),
  shield:loadSprite("assets/sprites/shield.png"), commander:loadSprite("assets/sprites/commander.png"),
  midBoss:loadSprite("assets/sprites/mid-boss.png"), finalBoss:loadSprite("assets/sprites/final-boss.png"),
  satellite:loadSprite("assets/sprites/satellite.png")
};
function drawSprite(g,image,x,y,maxWidth,maxHeight){
  if(!image?.complete||!image.naturalWidth)return;
  const scale=Math.min(maxWidth/image.naturalWidth,maxHeight/image.naturalHeight);
  const w=Math.round(image.naturalWidth*scale),h=Math.round(image.naturalHeight*scale);
  g.imageSmoothingEnabled=false;
  g.drawImage(image,Math.round(x-w/2),Math.round(y-h/2),w,h);
}
const whiteSprites=new WeakMap();
function enemyArt(e){
  if(e.commander)return enemiesArt.commander;
  if(e.phase==='escort')return enemiesArt.moth;
  const danger=e.phase==='dive'||(e.phase==='warning'&&Math.floor(e.time*14)%2===0);
  return danger?enemiesArt.diving:(e.kind==='rear'?e.open:!(e.row%2))?enemiesArt.gold:enemiesArt.purple;
}
function enemyFlashing(enemy){
  return !reducedMotion.matches&&(enemy.whiteFrames||enemy.hitFlashUntil>run.clock||
    enemy.weaponFlashUntil>run.clock);
}
let entryGuardTime=1.5; // 1.50: 적마다 화면에 나타난 뒤 1초 무적(탄 통과·사격 안 함)
function entryGuarded(e){return !!e&&e.guard>0;}
function updateEntryGuard(r,dt){
  for(const e of r.enemies){
    if(e.guard===undefined){
      if(e.phase==='escort'||e.counterFoe)e.guard=0;
      else if(e.y>2&&e.x>-2&&e.x<W+2){e.guard=entryGuardTime;e.seenAt=r.clock;e.seenWave=r.waveId;
        e.showGuard=!!(e.big||e.tough||e.commander);} // 1.52 (사용자 지시): 고리는 큰별·큰 몹·지휘별에만
    }else if(e.guard>0)e.guard=Math.max(0,e.guard-dt);
  }
}
function entryPath(e,route,fromX,fromY,fx,fy,t){ // 1.50: 나선·지퍼·지네·아래 기습 등장 길 (끝점은 원래 자리)
  const ease=k=>k<=0?0:k>=1?1:k*k*(3-2*k);
  const bez=(ax,ay,bx,by,cx,cy,k)=>{e.x=(1-k)*(1-k)*ax+2*(1-k)*k*bx+k*k*cx;e.y=(1-k)*(1-k)*ay+2*(1-k)*k*by+k*k*cy;};
  if(route==='spiral'){
    const cx=W/2,cy=175,k=ease(t),a=(1-k)*Math.PI*2,vx=fx-cx,vy=fy-cy,s=.5+.5*k; // 1.52: 덜 뭉치게
    let px=cx+(vx*Math.cos(a)-vy*Math.sin(a))*s,py=cy+(vx*Math.sin(a)+vy*Math.cos(a))*s;
    if(t<.25){const m=t/.25;px=fromX+(px-fromX)*m;py=fromY+(py-fromY)*m;}
    e.x=px;e.y=py;return true;
  }
  if(route==='zipper'){bez(fromX,fromY,fromX<0?W-30:30,fy+60,fx,fy,ease(t));return true;}
  if(route==='snake'){
    if(t<.7){const s=t/.7;e.x=W/2+Math.sin(s*Math.PI*2)*120;e.y=-30+s*300;}
    else{const m=ease((t-.7)/.3);e.x=W/2+(fx-W/2)*m;e.y=270+(fy-270)*m;}
    return true;
  }
  if(route==='rise'){
    if(t<.55){e.x=fromX;e.y=fromY+(140-fromY)*(t/.55);}
    else bez(fromX,140,fromX,40,fx,fy,(t-.55)/.45);
    return true;
  }
  return false;
}
function enemySprite(image,enemy,width,height){
  // 1.52: 등장 무적 고리는 일부 몹(큰별·큰 몹·지휘별)에만, 빛 덩어리 없이 고리만
  if(!(enemy.guard>0&&enemy.showGuard))return enemySpriteBase(image,enemy,width,height);
  const rad=Math.max(width,height)*.62*(enemy.tough?1.2:1),blink=Math.floor(performance.now()/70)%2;
  enemySpriteBase(image,enemy,width,height); // 적은 또렷하게, 테두리만 깜빡임
  ctx.save();ctx.shadowBlur=blink?12:0;ctx.shadowColor='#fff';ctx.strokeStyle=blink?'#fff':'#ffe17c';ctx.lineWidth=blink?3.5:2.5;
  ctx.beginPath();ctx.arc(enemy.x,enemy.y,rad,0,Math.PI*2);ctx.stroke();ctx.restore();
}
function enemySpriteBase(image,enemy,width,height){
  if(enemy.tough){width*=1.2;height*=1.2;}else if(enemy.fragile){width*=.86;height*=.86;}
  if(enemy.splitter){
    // 분열 몹 표시: 분홍 겹 고리(채운 면)
    ctx.save();ctx.globalAlpha=.42;ctx.fillStyle='#ff7fc8';
    ctx.beginPath();ctx.arc(enemy.x,enemy.y,width*.62,0,Math.PI*2);ctx.fill();
    ctx.globalAlpha=.5;ctx.fillStyle='#2a0f3d';
    ctx.beginPath();ctx.arc(enemy.x,enemy.y,width*.48,0,Math.PI*2);ctx.fill();
    ctx.restore();
  }
  if(!enemyFlashing(enemy)||!image.complete||!image.naturalWidth){
    drawSprite(ctx,image,enemy.x,enemy.y,width,height);return;
  }
  let white=whiteSprites.get(image);
  if(!white){
    white=document.createElement('canvas');
    white.width=image.naturalWidth;white.height=image.naturalHeight;
    const mask=white.getContext('2d');
    mask.drawImage(image,0,0);
    mask.globalCompositeOperation='source-in';
    mask.fillStyle='#fff';mask.fillRect(0,0,white.width,white.height);
    whiteSprites.set(image,white);
  }
  const scale=Math.min(width/white.width,height/white.height);
  const w=Math.round(white.width*scale),h=Math.round(white.height*scale);
  ctx.imageSmoothingEnabled=false;
  const flashLeft=Math.max(0,(enemy.weaponFlashUntil??0)-run.clock);
  const jolt=flashLeft?2*Math.cos((1-flashLeft/enemyHitFlashDuration)*Math.PI*3):0;
  ctx.drawImage(white,Math.round(enemy.x-w/2)+jolt,Math.round(enemy.y-h/2),w,h);
}
const shieldGain=3,shieldMax=6; // 1.49: 보호막 1개 3초, 최대 6초
function gainShield(r){r.shield=Math.min(shieldMax,(r.shield||0)+shieldGain);}
function shieldMark(g){ // 1.49: 방패 모양(아이템 구슬·보호막 배지 공용)
  g.beginPath();g.moveTo(-8.5,-8.5);g.quadraticCurveTo(0,-5.5,8.5,-8.5);g.lineTo(8.5,0);g.quadraticCurveTo(7,7,0,11);g.quadraticCurveTo(-7,7,-8.5,0);g.closePath();
  g.fillStyle='#16306e';g.fill();g.lineWidth=2;g.strokeStyle='#fff';g.stroke();
  g.fillStyle='#fff';g.fillRect(-1.2,-5.5,2.4,12);g.fillRect(-5.5,-1.5,11,2.4);
}
function paintShieldBubble(x,y){
  const r=27,beat=.5+.5*Math.sin((run.clock||0)*5);
  ctx.save();
  const f=ctx.createRadialGradient(x,y,8,x,y,r);
  f.addColorStop(0,'rgba(143,214,255,0)');f.addColorStop(.7,'rgba(143,214,255,.18)');f.addColorStop(1,'rgba(169,249,232,.55)');
  ctx.fillStyle=f;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
  ctx.shadowBlur=10+beat*6;ctx.shadowColor='#8fd6ff';ctx.strokeStyle='#c9f6ff';ctx.lineWidth=4;
  ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.stroke();
  ctx.shadowBlur=0;ctx.translate(x+24,y-24);ctx.scale(.75,.75);
  ctx.fillStyle='#8fd6ff';ctx.beginPath();ctx.arc(0,0,13,0,Math.PI*2);ctx.fill();
  shieldMark(ctx);
  ctx.restore();
}
function ship(g,x,y,power){
  const stage=power===maxPower?3:power>=5?2:power>=2?1:0;
  drawSprite(g,playerArt[stage],x,y-3,shipWidths[stage],47);
}
function canUseBomb(){
  return state==='playing'&&get('overlay').hidden&&!get('soundPanel').open&&
    run.bombs>0&&!run.bombPending&&!run.escort?.result&&run.boss?.victoryTime===undefined;
}
function syncBombButton(){
  const count=String(run?.bombs??0);
  const counter=bombCount??bombButton;
  const text=bombCount?count:'폭탄 '+count;
  if(counter.textContent!==text)counter.textContent=text;
  const label='폭탄 '+count+'개';
  if(bombButton.getAttribute('aria-label')!==label)bombButton.setAttribute('aria-label',label);
  const disabled=!canUseBomb();
  if(bombButton.disabled!==disabled)bombButton.disabled=disabled;
}
function hud(){
  syncBombButton();
  friendshipMeter.hidden=!run.escorts.length;
  const charge=Math.floor(run.friendship*100/friendshipGoal)+'%';
  if(friendshipFill.style.width!==charge){
    friendshipFill.style.width=charge;
    friendshipMeter.setAttribute('aria-valuenow',charge.slice(0,-1));
  }
  get('score').textContent='점수 '+String(run.score).padStart(4,'0');
  get('level').textContent=run.area+'구역';
  const boss=run.boss;
  get('bossHud').hidden=!(boss?.hp>0);
  if(boss?.hp>0){
    const ratio=Math.round(100*boss.hp/boss.maxHp);
    get('bossName').textContent=boss.name;
    get('bossFill').style.width=ratio+'%';
    get('bossMeter').setAttribute('aria-valuenow',String(ratio));
  }
  get('hearts').textContent='♥'.repeat(run.hp)+'♡'.repeat(3-run.hp);
  const effects=[];
  if(run.shield>0)effects.push('보호막 '+Math.ceil(run.shield)+'초');
  if(run.bolt>0)effects.push('연사 '+Math.ceil(run.bolt)+'초');
  if(run.comet>0)effects.push('유도 '+Math.ceil(run.comet)+'초');
  if(run.preview>0)effects.push('Lv.10 체험 '+Math.ceil(run.preview)+'초');
  else if(run.power>=powerCap())effects.unshift('MAX');
  // 1.46: 지금 무기 단계를 아이템과 같은 Lv 구슬로, 오르면 한 번 반짝
  const weaponText=[weapons[run.power].name,...effects].join(' · ');
  const weaponHtml='무기<span class="lvNum'+(run.power>(run.shownPower??run.power)?' up':'')+'">'+(run.power+1)+'</span> · '+weaponText; // 1.47: 구슬 → 큰 숫자
  if(run.shownPower!==run.power||get('weapon').dataset.t!==weaponText){
    get('weapon').innerHTML=weaponHtml;get('weapon').dataset.t=weaponText;run.shownPower=run.power;
  }
  const wingNames=run.wings.map(id=>companions[id].name).join(' · ');
  const mission=run.breakthrough
    ? breakthroughLabel()
    : run.extra
    ? (run.extra.kind==='cross'
      ? (run.stage===0?'구역 이동 · 기습 편대':'교차 편대')
      : '방패 편대 · '+(run.extra.broken?'방패 해제!':(run.extra.side<0?'왼쪽':'오른쪽')+' 빈틈 / 빛나는 지휘 별'))
    :run.escort
    ? companion().name+' 구출 · '+(run.escort.result==='counter'?'합동 반격!':run.escort.result==='join'?'편대 합류 중':'수정 방패')
    : run.boss
      ? run.boss.name+' · '+(run.boss.open?'핵이 열렸어요!':wingNames||'공격을 피하세요')
      : run.area+'/5구역 · 편대 '+run.stage+'/'+formationWaves+(run.support>0?' · '+wingNames+' 지원':'');
  if(get('mission').textContent!==mission)get('mission').textContent=mission;
  const weight=run.escort?'700':'';
  if(get('mission').style.fontWeight!==weight)get('mission').style.fontWeight=weight;
}
function show(title, detail, action){
  get('title').textContent=title;
  const rescueRetry=state==='rescueRetry';
  const message=get('detail'),button=get('action');
  message.textContent=detail;
  message.style.color=rescueRetry?'#ffe6ab':'';
  message.style.fontWeight=rescueRetry?'700':'';
  button.textContent=action;
  button.style.backgroundColor=rescueRetry?'#432857':'';
  button.style.color=rescueRetry?'#ffe6ab':'';
  get('finish').hidden=state!=='finalSelect';
  get('crew').hidden=true;
  get('overlay').hidden=false;
  syncSound();
  syncBombButton();
}
function release(){
  drag=dragTarget=null;keys.clear();
  if(run)run.bombPending=false;
}
const battleMusic=new Audio("assets/audio/battle.mp3");
battleMusic.loop=true;
const battleSource=battleMusic.src;
let battleLevel=1;
function pickBattleMusic(){ // 음악 상자에서 고른 곡이 있으면 평소 음악만 바꾼다(대장·구출 음악은 그대로)
  const pick=window.moonlightMusic?.song('rabbit');
  const source=pick?pick.src:battleSource;
  battleLevel=pick?pick.volume:1;
  if((battleMusic.picked||battleSource)!==source){battleMusic.picked=source;battleMusic.src=source;}
}
const soundKey='moonlight-arcade.sound';
let hapticsOn=true;
const shotVariation={pitches:[],lastPitch:0};
const shotAccents=[
  {gaps:[2,3,4],remaining:[],countdown:0},
  {gaps:[2,3,4],remaining:[],countdown:0}
];
try{hapticsOn=localStorage.getItem(soundKey+'.haptics')!=='off';}catch{}
function vibrate(pattern){
  if(hapticsOn&&typeof navigator!=='undefined'&&typeof navigator.vibrate==='function'){
    navigator.vibrate(pattern);
  }
}
let soundOn=true,musicVolume=33,effectsVolume=78,audioContext,effectsBus,shotBus;
let musicSilenceUntil=0;
const bossIntroDuration=6.180,bossLoopDuration=111.245,bossFadeMs=600;
const friendLoopDuration=105.93,friendLevelMatch=1.178;
let bossMusicLoad,bossMusicTracks,bossMusicGain,bossMusicSession,bossMusicLoadBoss;
let bossMusicLoadAttempts=0;
let bossMusicMix=0,bossMusicTarget=0,bossFadeTime=0,bossMusicBlurred=false;
let friendMusicLoad,friendMusicTrack,friendMusicGain,friendMusicSession;
let friendMusicMix=0,friendMusicTarget=0,friendFadeTime=0,friendRetryAt=0;
async function decodeMusic(url,duration){
  const response=await fetch(url);
  if(!response.ok)throw new Error('Music unavailable');
  const data=await response.arrayBuffer();
  const buffer=await new Promise((resolve,reject)=>audioContext.decodeAudioData(data,resolve,reject));
  // Untagged LAME MP3s retain 576 encoder samples and 529 decoder samples.
  const start=1105/44100;
  if(buffer.duration<start+duration)throw new Error('Incomplete music');
  return {buffer,start};
}
function loadBossMusic(){
  bossMusicLoad=Promise.all([
    decodeMusic("assets/audio/boss-intro.mp3",bossIntroDuration),
    decodeMusic("assets/audio/boss-loop.mp3",bossLoopDuration)
  ]).then(tracks=>{
    bossMusicGain=audioContext.createGain();
    bossMusicGain.connect(audioContext.destination);
    bossMusicTracks=tracks;
    syncBattleTone();
  }).catch(()=>{bossMusicLoad=null;});
}
function startBossMusic(session){
  const [intro,loop]=bossMusicTracks;
  startMusicSession(session,bossMusicGain,loop,bossLoopDuration,intro,bossIntroDuration);
}
function startMusicSession(session,gain,loop,loopDuration,intro,introDuration=0){
  const now=audioContext.currentTime;
  const remainingIntro=Math.max(0,introDuration-session.position);
  const loopSource=audioContext.createBufferSource();
  loopSource.buffer=loop.buffer;
  loopSource.loop=true;
  loopSource.loopStart=loop.start;
  loopSource.loopEnd=loop.start+loopDuration;
  loopSource.connect(gain);
  const loopOffset=Math.max(0,session.position-introDuration)%loopDuration;
  loopSource.start(now+remainingIntro,loop.start+loopOffset);
  session.sources=[loopSource];
  if(remainingIntro){
    const introSource=audioContext.createBufferSource();
    introSource.buffer=intro.buffer;
    introSource.connect(gain);
    introSource.start(now,intro.start+session.position,remainingIntro);
    session.sources.push(introSource);
  }
  session.started=now;
}
function pauseMusicSession(session){
  if(!session?.sources)return;
  session.position+=audioContext.currentTime-session.started;
  for(const source of session.sources){
    source.stop();
    source.disconnect();
  }
  session.sources=null;
}
function resetBossMusic(){
  pauseMusicSession(bossMusicSession);
  bossMusicSession=null;
  bossMusicLoadBoss=null;
  bossMusicMix=bossMusicTarget=bossFadeTime=0;
  if(bossMusicGain)bossMusicGain.gain.value=0;
}
function loadFriendMusic(){
  friendMusicLoad=decodeMusic("assets/audio/friend-loop.mp3",friendLoopDuration).then(track=>{
    friendMusicGain=audioContext.createGain();
    friendMusicGain.gain.value=0;
    friendMusicGain.connect(audioContext.destination);
    friendMusicTrack=track;
    syncBattleTone();
  }).catch(()=>{
    friendMusicLoad=null;
    friendRetryAt=performance.now()+2000;
  });
}
function resetFriendMusic(){
  pauseMusicSession(friendMusicSession);
  friendMusicSession=null;
  friendMusicMix=friendMusicTarget=friendFadeTime=0;
  if(friendMusicGain)friendMusicGain.gain.value=0;
}
function rescueMusicWanted(){
  return Boolean(run?.escort&&!run.rescued||run?.friendMusicTail>0);
}
function rescueMusicOverlay(){
  return state==='rescueRetry'||state==='finalSelect';
}
function syncFriendMusic(now,playing,paused,ready,volume){
  const overlay=rescueMusicOverlay();
  if(overlay)battleMusic.pause();
  const tail=state==='finalSelect'&&run?.friendMusicTail>0;
  const overlayFade=overlay&&(tail||friendMusicMix>0);
  if(!playing&&!paused&&!overlayFade){
    resetFriendMusic();
    return;
  }
  const wanted=rescueMusicWanted()&&(!overlay||tail);
  const advancing=playing||overlayFade;
  const target=wanted&&friendMusicTrack&&(friendMusicSession||advancing&&ready)?1:0;
  if(target!==friendMusicTarget){friendMusicTarget=target;friendFadeTime=now;}
  if(advancing){
    const step=friendFadeTime?(now-friendFadeTime)/bossFadeMs:0;
    friendMusicMix=clamp(friendMusicMix+(target?step:-step),0,1);
  }
  friendFadeTime=advancing?now:0;
  if(target&&!friendMusicSession)friendMusicSession={position:0};
  if(!ready||!advancing||!(target||friendMusicMix))pauseMusicSession(friendMusicSession);
  else if(!friendMusicSession.sources)startMusicSession(friendMusicSession,friendMusicGain,friendMusicTrack,friendLoopDuration);
  if(!target&&!friendMusicMix)friendMusicSession=null;
  if(friendMusicGain)friendMusicGain.gain.value=friendMusicSession?.sources?
    volume*friendLevelMatch*friendMusicMix*(1-bossMusicMix):0;
}
function syncBattleTone(){
  const now=performance.now();
  const playing=state==='playing';
  const paused=state==='paused'||state==='soundSettings';
  if(!playing&&!paused)resetBossMusic();
  const boss=run?.boss?.hp>0&&(playing||paused)?run.boss:null;
  const audible=soundOn&&musicVolume>0&&!document.hidden&&!bossMusicBlurred;
  const ready=audible&&audioContext?.state==='running';
  if(soundOn&&audioContext?.state==='running'&&!friendMusicLoad&&now>=friendRetryAt)loadFriendMusic();
  const volume=soundOn&&now>=musicSilenceUntil?musicVolume/100*.65:0;
  if(!boss||!ready)bossMusicLoadBoss=null;
  if(boss&&playing&&ready&&!bossMusicLoad&&bossMusicLoadBoss!==boss&&bossMusicLoadAttempts<3){
    bossMusicLoadBoss=boss;
    bossMusicLoadAttempts++;
    loadBossMusic();
  }
  if(boss&&playing&&ready&&bossMusicTracks){
    if(bossMusicSession?.boss!==boss){
      pauseMusicSession(bossMusicSession);
      bossMusicSession={boss,position:0};
    }
    if(!bossMusicSession.sources)startBossMusic(bossMusicSession);
  }
  const target=boss&&bossMusicSession?.boss===boss?1:0;
  if(target!==bossMusicTarget){
    bossMusicTarget=target;
    bossFadeTime=now;
  }
  if(!ready||!playing)pauseMusicSession(bossMusicSession);
  else if(!boss&&bossMusicMix&&bossMusicSession&&!bossMusicSession.sources)startBossMusic(bossMusicSession);
  if(playing){
    const step=bossFadeTime?(now-bossFadeTime)/bossFadeMs:0;
    bossMusicMix=target?Math.min(1,bossMusicMix+step):Math.max(0,bossMusicMix-step);
  }
  bossFadeTime=playing?now:0;
  if(!target&&!bossMusicMix){
    pauseMusicSession(bossMusicSession);
    bossMusicSession=null;
  }
  if(bossMusicGain)bossMusicGain.gain.value=bossMusicSession?.sources?volume*bossMusicMix:0;
  syncFriendMusic(now,playing,paused,ready,volume);
  battleMusic.playbackRate=boss?1.06:1;
  battleMusic.volume=volume*battleLevel*(1-bossMusicMix)*(1-friendMusicMix);
}
let shotDuckUntil=0;
function duckShots(now,hold){
  if(!shotBus)return;
  const gain=shotBus.gain;
  shotDuckUntil=Math.max(shotDuckUntil,now+hold);
  gain.cancelScheduledValues(now);
  gain.setValueAtTime(.48,now);
  gain.setValueAtTime(.48,shotDuckUntil);
  gain.linearRampToValueAtTime(1,shotDuckUntil+.03);
}
let resumeAfterSound=false,audioRetry=false,audioAttempt=0,lastCombatSound=-Infinity,combatPriority=0,killSoundPlayed=false;
try{
  soundOn=localStorage.getItem(soundKey)!=='off';
  const levels=JSON.parse(localStorage.getItem(soundKey+'.levels'));
  if(Number.isFinite(levels?.music))musicVolume=clamp(levels.music,0,100);
  if(Number.isFinite(levels?.effects))effectsVolume=clamp(levels.effects,0,100);
}catch{}
function saveSound(){
  try{
    localStorage.setItem(soundKey,soundOn?'on':'off');
    localStorage.setItem(soundKey+'.levels',JSON.stringify({music:musicVolume,effects:effectsVolume}));
  }catch{}
}
function showSoundButton(){
  const button=get('sound');
  button.textContent=audioRetry&&soundOn?'소리 켜기':soundOn?'소리 켬':'소리 끔';
  button.setAttribute('aria-label',audioRetry&&soundOn?'소리 켜기':'게임 소리 설정');
}
function syncSound(onFailure=()=>{}){
  if(battleMusic.paused)pickBattleMusic();
  showSoundButton();
  syncBattleTone();
  if(effectsBus)effectsBus.gain.value=soundOn?effectsVolume/100:0;
  const playing=state==='playing'||(resumeAfterSound&&get('soundPanel').open);
  if(soundOn&&musicVolume>0&&playing&&!document.hidden){
    if(battleMusic.paused)battleMusic.play().catch(onFailure);
  }else battleMusic.pause();
}
function activateSound(onFailure=()=>{}){
  if(!soundOn)return;
  try{
    if(navigator.audioSession&&navigator.audioSession.type!=='playback')navigator.audioSession.type='playback';
  }catch{}
  const Context=window.AudioContext||window.webkitAudioContext;
  if(Context&&!audioContext){
    try{
      audioContext=new Context();
      effectsBus=audioContext.createGain();
      const limiter=audioContext.createDynamicsCompressor();
      effectsBus.connect(limiter);limiter.connect(audioContext.destination);
      shotBus=audioContext.createGain();shotBus.connect(effectsBus);
      audioContext.addEventListener('statechange',syncBattleTone);
    }catch{onFailure();}
  }
  if(audioContext&&audioContext.state!=='running')audioContext.resume().catch(onFailure);
}
function resumeGameAudio(){
  const attempt=++audioAttempt;
  audioRetry=false;
  const onFailure=()=>{
    if(attempt!==audioAttempt||state!=='playing'||!soundOn)return;
    audioRetry=true;showSoundButton();
  };
  activateSound(onFailure);syncSound(onFailure);
}
function showSoundLevels(){
  get('musicVolume').value=musicVolume;get('musicValue').value=musicVolume+'%';
  get('effectsVolume').value=effectsVolume;get('effectsValue').value=effectsVolume+'%';
  get('soundMute').textContent=soundOn?'음소거':'소리 켜기';
  get('vibrationToggle').textContent=hapticsOn?'진동 켬':'진동 끔';
  get('vibrationToggle').setAttribute('aria-pressed',String(hapticsOn));
  get('vibrationToggle').hidden=typeof navigator==='undefined'||typeof navigator.vibrate!=='function';
}
get('sound').onclick=()=>{
  if(audioRetry){audioRetry=false;showSoundButton();}
  const panel=get('soundPanel');
  if(panel.open)return;
  resumeAfterSound=state==='playing';
  if(resumeAfterSound){release();state='soundSettings';}
  showSoundLevels();panel.showModal();activateSound();syncSound();
};
get('musicVolume').oninput=e=>{
  musicVolume=Number(e.target.value);showSoundLevels();saveSound();syncSound();
};
get('effectsVolume').oninput=e=>{
  effectsVolume=Number(e.target.value);showSoundLevels();saveSound();syncSound();
};
get('effectsVolume').onchange=()=>{activateSound();combatSound('kill',true);};
get('soundMute').onclick=()=>{
  soundOn=!soundOn;showSoundLevels();saveSound();activateSound();syncSound();
};
get('vibrationToggle').onclick=()=>{
  hapticsOn=!hapticsOn;
  try{localStorage.setItem(soundKey+'.haptics',hapticsOn?'on':'off');}catch{}
  showSoundLevels();
  if(hapticsOn)vibrate(16);
  else if(typeof navigator!=='undefined')navigator.vibrate?.(0);
};
get('soundDone').onclick=()=>get('soundPanel').close();
get('soundPanel').addEventListener('close',()=>{
  if(resumeAfterSound){
    state='playing';
    if(document.hidden||!document.hasFocus())pause();
    else{focusBoard();activateSound();}
  }
  resumeAfterSound=false;syncSound();
});
function soundLayers(parts,volume=1,startTime=audioContext?.currentTime,attack=.003,pitch=1,bus=effectsBus){
  if(!soundOn||!effectsVolume||!effectsBus||audioContext.state!=='running')return;
  for(const [from,to,length,gain,type='triangle',delay=0] of parts){
    const t=startTime+delay;
    const tone=audioContext.createOscillator(),envelope=audioContext.createGain();
    tone.type=type;tone.frequency.setValueAtTime(from*pitch,t);
    tone.frequency.exponentialRampToValueAtTime(to*pitch,t+length);
    envelope.gain.setValueAtTime(.0001,t);
    envelope.gain.linearRampToValueAtTime(gain*volume,t+attack);
    envelope.gain.exponentialRampToValueAtTime(.0001,t+length);
    tone.connect(envelope);envelope.connect(bus);
    tone.start(t);tone.stop(t+length);
    tone.onended=()=>{tone.disconnect();envelope.disconnect();};
  }
}
let shotClick,lastHitTick=-Infinity;
function shotClickBuffer(){
  if(!shotClick){
    const length=Math.round(audioContext.sampleRate*.012);
    shotClick=audioContext.createBuffer(1,length,audioContext.sampleRate);
    const samples=shotClick.getChannelData(0);
    let seed=421,previous=0;
    for(let i=0;i<length;i++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const noise=seed/2147483648-1;
      samples[i]=(noise-previous)*.5*Math.min(1,i/12)*(1-i/length)**2;
      previous=noise;
    }
  }
  return shotClick;
}
function nextShotPitch(){
  const {pitches,lastPitch}=shotVariation;
  if(!pitches.length)pitches.push(...shotPitches);
  const repeat=pitches.indexOf(lastPitch);
  let index=Math.floor(Math.random()*(pitches.length-Number(repeat>=0)));
  if(repeat>=0&&index>=repeat)index++;
  [shotVariation.lastPitch]=pitches.splice(index,1);
  return shotVariation.lastPitch;
}
function nextShotAccent(rapid){
  const pattern=shotAccents[rapid?1:0];
  if(pattern.countdown>0){
    pattern.countdown--;
    return false;
  }
  const {gaps,remaining}=pattern;
  if(!remaining.length)remaining.push(...gaps);
  const index=Math.floor(Math.random()*remaining.length);
  pattern.countdown=remaining.splice(index,1)[0]-1;
  return true;
}
function playPopShot(now,pitch,strength,body,cutoff){
  for(const [from,to,length,gain,type] of [[430,370,.085,.068,'square'],[215,185,.11,.09*body,'sine']]){
    const tone=audioContext.createOscillator(),envelope=audioContext.createGain();
    tone.type=type;
    tone.frequency.setValueAtTime(from*pitch,now);
    tone.frequency.exponentialRampToValueAtTime(to*pitch,now+length);
    let filter;
    if(type==='square'){
      filter=audioContext.createBiquadFilter();
      filter.type='lowpass';filter.frequency.value=cutoff;filter.Q.value=.55;
      tone.connect(filter);filter.connect(envelope);
    }else tone.connect(envelope);
    envelope.gain.setValueAtTime(0,now);
    envelope.gain.linearRampToValueAtTime(gain*strength,now+.009);
    envelope.gain.exponentialRampToValueAtTime(.0001,now+length-.004);
    envelope.gain.linearRampToValueAtTime(0,now+length);
    envelope.connect(shotBus);
    tone.start(now);tone.stop(now+length);
    tone.onended=()=>{tone.disconnect();filter?.disconnect();envelope.disconnect();};
  }
}
function shotSound(power,rapid){
  if(!soundOn||!effectsVolume||!shotBus||audioContext.state!=='running')return;
  const level=power+1,now=audioContext.currentTime;
  const pitch=nextShotPitch(),accent=nextShotAccent(rapid);
  const volume=rapid?(accent?.49:.25):(accent?.90:.57);
  if(level<=7){
    const popMix=level<=4?[.85,.82,.84,.81][power]:[.60,.48,.36][level-5];
    const variation=.96+Math.random()*.08;
    const trim=rapid&&level>=6?.88:1;
    const rapidScale=rapid?volume/(accent?.90:.57):1;
    playPopShot(now,pitch,(accent?1:.81)*variation*popMix*rapidScale*trim,
      .18+power/9*.82,level<=4?2450:1500);
    if(level<=4)return;
    const long=weapons[power].length>=26;
    const duration=long?(rapid?.082:.155):.072;
    const parts=long?[[405,715,duration,.13,'sine']]:[[990,500,duration,.105,'sine']];
    if(accent)parts.push(long?[203,360,duration,.065,'sine']:[490,295,.077,.047,'sine']);
    const originalMix=[.60,.70,.82][level-5];
    soundLayers(parts,volume*originalMix*variation*trim,now,long?.014:.008,pitch,shotBus);
    return;
  }

  const weight=level-8;
  const duration=rapid?.070:.132;
  const parts=[[405,715,duration,.111-weight*.006,'sine']];
  if(accent)parts.push([203,360,duration,.048-weight*.003,'sine']);
  soundLayers(parts,volume,now,.005,pitch,shotBus);
  soundLayers([[940+weight*40,410,.023,.046,'sine']],volume,now,.002,pitch,shotBus);
  const bodyGain=(accent?.112:.074)+weight*.013;
  const bodyLength=(rapid?.060:.086)+weight*.004;
  const body=[[158-weight*8,76-weight*6,bodyLength,bodyGain,'sine']];
  if(level===10)body.push([98,62,bodyLength,accent?.038:.024,'sine']);
  soundLayers(body,volume,now,.006,1,shotBus);
}
if(location.pathname.includes('/review/')){
  window.__moonTestShot=(power,rapid)=>shotSound(power,rapid);
  window.__moonTestShield=(on=true,secs=shieldMax)=>{if(state==='playing')run.shield=on?secs:0;}; // 1.49: 보호막 시험
  window.__moonTestPower=level=>{if(state==='playing')run.power=clamp((level|0)-1,0,maxPower);}; // 1.50: 무기 단계(1~10)
  window.__moonTestGuard=secs=>{entryGuardTime=secs;}; // 1.50: 등장 무적 시간(0=끔)
  window.__moonStatsStart=()=>{window.__moonStats=[];};
  window.__moonTestTeam=ids=>{if(run)run.team=[...ids];}; // 1.51: 구출한 동료 정하기
  let autoTimer=0; // 1.50: 자동 조종(가장 아래 적을 따라감) — 입구 처치 비율 재기용
  window.__moonTestAuto=on=>{clearInterval(autoTimer);if(!on)return;
    autoTimer=setInterval(()=>{if(state!=='playing')return;
      const t=run.enemies.filter(e=>!e.dead&&e.y>0&&e.x>0&&e.x<W).sort((a,b)=>b.y-a.y)[0];
      if(t)run.x=clamp(run.x+clamp(t.x-run.x,-12,12),13,W-13);},30);};
  window.__moonTestBoss=(ratio,team)=>{const b=run.boss;if(!b)return null;if(team)run.team=team;if(ratio!==undefined)b.hp=Math.max(1,b.maxHp*ratio);return {hp:b.hp,maxHp:b.maxHp,drops:run.drops.map(d=>d.type),shield:run.shield,team:run.team.length};};
  window.__moonTestJump=(area,phase)=>{
    if(state!=='playing'||!Number.isInteger(area)||area<1||area>5)return;
    release();
    resetCombatEffects();
    resetBossMusic();
    resetFriendMusic();
    run.team=run.team.filter(id=>id<companionIndex(area));
    Object.assign(run,{area,stage:area===1?1:0,rescued:false,
      joinVolleys:0,drops:[],pickup:null,bombDropChance:0,bolt:0,comet:0,preview:0,friendMusicTail:0});
    setWings(run.team.slice(-1));
    run.extraCleared.delete(area);
    run.midBossCleared=area===3&&phase==='rescue';
    if(phase==='rescue'||phase==='boss'&&area===3){
      run.extraCleared.add(area);
      run.stage=rescueStage;
    }else if(phase==='boss'&&area===5){
      run.stage=rescueStage+breakthroughCount+1;
    }
    run.level=(formationWaves+2)*(area-1)+run.stage;
    wave();
    hud();
  };
  get('moon-shot-test')?.addEventListener('click',event=>{
    if(!event.target.closest('button[data-power]'))return;
    activateSound();
    syncSound();
  },{capture:true});
}
const hitBody=[[330,150,.065,.10,'sine'],[180,95,.075,.07,'sine',.006]];
const combatSounds={
  hookPop:[[380,145,.052,.075,'sine'],[720,310,.024,.026,'triangle']],
  hit:[[820,310,.046,.115,'square']],
  block:[[1440,2100,.07,.11]],

  hurt:[[154,53,.16,.21,'sine'],[87,42,.10,.09]],
  stagger:[[139,43,.19,.23,'sine'],[96,52,.11,.12]],
  rescue:[[520,390,.065,.11],[523,600,.16,.18,'sine',.08],[659,760,.17,.17,'sine',.18],[784,1046,.22,.18,'sine',.28]],
  warning:[[490,620,.12,.15,'sine'],[620,830,.14,.12,'sine',.13]],
  breakthrough:[[540,710,.10,.13,'triangle'],[810,1060,.13,.14,'triangle',.08]],
  level:[[523,587,.12,.10,'sine'],[659,698,.14,.12,'triangle',.07],[784,880,.18,.12,'sine',.14]],
  siren:[[370,830,.22,.13,'triangle'],[830,430,.22,.11,'sine',.22],[430,690,.18,.08,'triangle',.44]],
  escortBlock:[[1550,2350,.087,.13,'sine']],
  bomb:[[108,32,.46,.45,'sine'],[67,31,.32,.24,'triangle',.065]],
  pickup:[[650,880,.095,.11],[880,1320,.14,.13,'triangle',.065]]
};
let bossBlast,killNoise,bombNoise;
const killBursts=[];
function playKillSound(now,heavy=false){
  if(!killNoise){
    const length=Math.round(audioContext.sampleRate*.026);
    killNoise=audioContext.createBuffer(1,length,audioContext.sampleRate);
    const samples=killNoise.getChannelData(0);
    for(let i=0;i<length;i++){
      const t=i/length;
      samples[i]=((Math.random()*2-1)*.62+Math.sin(t*6*Math.PI)*.38)*(1-t)**2;
    }
  }
  // 1.35 (사용자 선택 H): 날카로운 '딱' 부분만 절반, 나머지 기존 소리는 그대로 + 둥근 '퍼엉' 덧소리
  playCombatBuffer(killNoise,.27*killCrack,now);
  playCombatBuffer(shotClickBuffer(),.13*killCrack,now);
  playRoundBoom(now,heavy);
  soundLayers(killThump,1,now,.004);
  const length=heavy?.18:.13;
  const burstIndex=Number(heavy);
  if(!killBursts[burstIndex]){
    const frames=Math.round(audioContext.sampleRate*length);
    const buffer=audioContext.createBuffer(1,frames,audioContext.sampleRate);
    const samples=buffer.getChannelData(0);
    for(let i=0;i<frames;i++){
      const t=i/frames;
      samples[i]=(Math.random()*2-1)*Math.min(1,i/(audioContext.sampleRate*.003))*(1-t)**2;
    }
    killBursts[burstIndex]=buffer;
  }
  playCombatBuffer(killBursts[burstIndex],(heavy?.83:.66)*killCrack,now,effectsBus,heavy?950:1350);
  soundLayers([[160,45,length,heavy?.58:.44,'sine']],1,now,.006);
  duckShots(now,heavy?.15:.105);
}
const killThump=[[119,43,.15,.20,'sine']];
// 둥근 '퍼엉': 찌그러뜨린 낮은 삼각파(배음이 300~900Hz라 폰 스피커에서도 들림) + 저역 잡음.
// 리미터에 눌리지 않게 따로 연결, 1.8kHz 저역 통과로 날카로운 소리 없음.
const killCrack=.45;
const boomPitches=[1,.78,1.18,.89,1.12,.83],boomLengths=[1,.76,1.13,.86,1.05,.8];
let boomBus,boomIndex=0;
const boomClipCurve=Float32Array.from({length:2049},(_,i)=>.89*Math.tanh(2.8*(i/1024-1)));
const boomPunchCurve=Float32Array.from({length:2049},(_,i)=>{const s=i/1024-1;return Math.tanh(2*s+.8*s*s);});
function boomFilter(type,frequency,q=-3){
  const filter=audioContext.createBiquadFilter();
  filter.type=type;filter.frequency.value=frequency;filter.Q.value=q;
  return filter;
}
function playRoundBoom(time,heavy){
  if(!soundOn||!effectsVolume||audioContext?.state!=='running')return;
  if(!boomBus){
    boomBus=audioContext.createGain();
    const clip=audioContext.createWaveShaper();
    clip.curve=boomClipCurve;clip.oversample='2x';
    boomBus.connect(clip).connect(boomFilter('lowpass',1800,-6)).connect(audioContext.destination);
  }
  boomBus.gain.value=.5*effectsVolume/78;
  const i=boomIndex++%boomPitches.length;
  const pitch=boomPitches[i]*(heavy?.84:1);
  const length=.3*boomLengths[i]*(heavy?1.25:1);
  const level=heavy?1.15:1;
  const body=audioContext.createGain();
  body.gain.setValueAtTime(0,time);
  body.gain.linearRampToValueAtTime(1.7*level,time+.007);
  body.gain.exponentialRampToValueAtTime(.45*level,time+length*.35);
  body.gain.exponentialRampToValueAtTime(.01,time+length-.01);
  body.gain.linearRampToValueAtTime(0,time+length);
  const shape=audioContext.createWaveShaper();
  shape.curve=boomPunchCurve;shape.oversample='2x';
  const high=boomFilter('highpass',150),low=boomFilter('lowpass',1100);
  shape.connect(high).connect(low).connect(body).connect(boomBus);
  const tones=[1,1.013].map(detune=>{
    const tone=audioContext.createOscillator();
    tone.type='triangle';
    tone.frequency.setValueAtTime(230*pitch*detune,time);
    tone.frequency.exponentialRampToValueAtTime(78*pitch*detune,time+length*.8);
    tone.connect(shape);tone.start(time);tone.stop(time+length);
    return tone;
  });
  tones[0].onended=()=>{for(const node of [...tones,shape,high,low,body])node.disconnect();};
  const noiseLength=length*.85,noiseStart=time+.004;
  const noise=audioContext.createBufferSource();
  noise.buffer=audioContext.createBuffer(1,Math.ceil(noiseLength*audioContext.sampleRate),audioContext.sampleRate);
  const samples=noise.buffer.getChannelData(0);
  for(let k=0;k<samples.length;k++)samples[k]=Math.random()*2-1;
  const envelope=audioContext.createGain();
  envelope.gain.setValueAtTime(0,noiseStart);
  envelope.gain.linearRampToValueAtTime(1.9*level,noiseStart+.026);
  envelope.gain.exponentialRampToValueAtTime(1.9*level*.018,noiseStart+noiseLength-.012);
  envelope.gain.linearRampToValueAtTime(0,noiseStart+noiseLength);
  const nh=boomFilter('highpass',130*pitch),nl1=boomFilter('lowpass',Math.min(560,520*pitch)),nl2=boomFilter('lowpass',Math.min(560,520*pitch));
  noise.connect(nh).connect(nl1).connect(nl2).connect(envelope).connect(boomBus);
  noise.start(noiseStart);
  noise.onended=()=>{for(const node of [noise,nh,nl1,nl2,envelope])node.disconnect();};
}
function playCombatBuffer(buffer,gain,now,bus=effectsBus,lowpass){
  const source=audioContext.createBufferSource(),volume=audioContext.createGain();
  source.buffer=buffer;volume.gain.setValueAtTime(gain,now);
  let filter;
  if(lowpass){
    filter=audioContext.createBiquadFilter();
    filter.type='lowpass';filter.frequency.value=lowpass;filter.Q.value=0;
    source.connect(filter);filter.connect(volume);
  }else source.connect(volume);
  volume.connect(bus);
  source.start(now);
  source.onended=()=>{source.disconnect();filter?.disconnect();volume.disconnect();};
}
function explosionSound(now){
  if(!bossBlast){
    const bytes=atob(window.moonlightBlasts[1]);
    bossBlast=audioContext.createBuffer(1,bytes.length/2,22050);
    const samples=bossBlast.getChannelData(0);
    for(let i=0;i<samples.length;i++){
      const sample=bytes.charCodeAt(i*2)|(bytes.charCodeAt(i*2+1)<<8);
      samples[i]=(sample>=32768?sample-65536:sample)/32768;
    }
  }
  playCombatBuffer(bossBlast,.78,now);
  duckShots(now,.32);
}
function playBombSound(now){
  if(!bombNoise){
    const length=Math.round(audioContext.sampleRate*.42);
    bombNoise=audioContext.createBuffer(1,length,audioContext.sampleRate);
    const samples=bombNoise.getChannelData(0);
    let low=0;
    for(let i=0;i<length;i++){
      const noise=Math.random()*2-1,t=i/length;
      low+=(noise-low)*.16;
      samples[i]=(low*.8+noise*.2)*(1-t)**2*Math.min(1,i/96);
    }
  }
  playCombatBuffer(bombNoise,.55,now);
  duckShots(now,.32);
  soundLayers(combatSounds.bomb);
}
function combatSound(kind,preview=false,heavy=false){
  if(!soundOn||!effectsVolume||!effectsBus||audioContext.state!=='running')return;
  const now=audioContext.currentTime;
  if(kind==='hit'){
    if(now-lastHitTick<.045)return;
    lastHitTick=now;
    // 사용자: 예전 맞음 소리가 좋음, 쨍한 고음은 싫음 → 원래 소리를 조금 키우고 낮은 몸통만 겹침
    soundLayers(combatSounds.hit,1.35,now,.001);
    soundLayers(hitBody,1,now,.002);
    return;
  }
  if(kind==='rescue'||kind==='level')duckShots(now,.27);
  if(kind==='kill'){
    if(preview||!killSoundPlayed)playKillSound(now,heavy);
    if(!preview)killSoundPlayed=true;
    return;
  }
  if(kind==='bomb'){playBombSound(now);return;}
  if(kind==='escortBlock'){soundLayers(combatSounds.escortBlock);return;}
  if(kind==='shieldBreak'){playKillSound(now,true);return;}
  if(kind==='stagger'||kind==='hurt'){soundLayers(combatSounds[kind]);return;}
  const priority=kind==='rescue'?5:kind==='boss'?4:(kind==='pickup'||kind==='warning')?2:1;
  if(!preview&&kind!=='level'&&kind!=='siren'&&kind!=='boss'&&kind!=='breakthrough'&&now-lastCombatSound<.065&&priority<=combatPriority)return;
  lastCombatSound=now;combatPriority=priority;
  if(kind==='boss')explosionSound(now);
  else soundLayers(combatSounds[kind]);
}
function home(){
  audioAttempt++;audioRetry=false;
  if(run){resetItemCompanions();resetCombatEffects();}
  friendshipMeter.hidden=true;
  state='home';release();musicSilenceUntil=0;syncSound();battleMusic.currentTime=0;
  get('home').hidden=false;get('game').hidden=true;
  get('record').textContent='최고점 '+best;
  window.moonlightArcade.showRabbitRecords(difficultyBests,perfectRescues);
  get('difficulty').hidden=true;
  get('home').inert=false;
  get('album').textContent='구조 도감 '+companions.filter((_,id)=>unlocked.has(id)).length+'/5';
  const records=document.createElement('li');
  records.className='challengeSummary';
  records.textContent='완벽 구출 '+perfectRescues.size+'/5 · 재도전 없이 기체 무피격';
  get('collection').replaceChildren(records,...rescueNames.flatMap((name,id)=>{
    if(id>=companions.length&&!unlocked.has(id))return [];
    const li=document.createElement('li');
    li.textContent=unlocked.has(id)?'✦ '+name+(perfectRescues.has(id)?' · 완벽 구출':''):'◇ '+name+' · '+(id+1)+'구역 구출';
    return li;
  }));
}
const rescueInstruction='수정을 깨서 동료를 구해요!';
const crystalTick=[[380,145,.058,.16,'sine']];
const crystalCrash=[[135,43,.38,.43,'sine'],[260,64,.24,.19,'sine']];
const counterBody=[[170,62,.42,.29,'sine'],[330,165,.22,.10,'sine']];
const recruitChime=[[660,440,.32,.10,'sine'],[880,660,.27,.075,'sine',.06]];
function setWings(ids){
  const r=run;
  r.escortOrder=r.escortOrder.filter(id=>r.escorts.includes(id));
  ids=ids.filter(id=>companions[id]&&!r.escorts.includes(id)); // 1.51: 없는 동료 번호는 버림
  const replacements=[];
  for(const id of ids){
    // 1.44b: 6초 지원 동료는 기존 동행 동료를 밀어내지 않음(전에는 영구 동료가 사라졌음)
  }
  r.wings=ids; r.wingShots=ids.map((_,i)=>i*.24);
  r.support=ids.length?6:0;
  if(replacements.length)itemPickup(replacements.join('\n'),companions[ids.at(-1)].color);
}
function selectCrew(){
  resetBombEffects();
  release();state='finalSelect';
  run.selected=run.team.at(-1);
  show('최종전 출격','선택 동료와 무작위 동료가 지원해요.','돌파전 출격');
  const buttons=run.team.map(id=>{
    const button=document.createElement('button');
    button.className='crewChoice';button.dataset.crew=String(id);
    button.style.setProperty('--shot',companions[id].color);
    const portrait=document.createElement('img');
    portrait.src=crewPortraits[id].src;portrait.alt='';
    const name=document.createElement('b');name.textContent=companions[id].name;
    const weapon=document.createElement('small');weapon.textContent=supportNames[id];
    button.append(portrait,name,weapon);
    button.setAttribute('aria-pressed',String(run.selected===id));
    button.onclick=()=>{
      run.selected=id;
      for(const [i,choice] of buttons.entries())choice.setAttribute('aria-pressed',String(run.team[i]===id));
    };
    return button;
  });
  get('crew').replaceChildren(...buttons);
  get('crew').hidden=false;
}
function recruit(){
  const id=companionIndex(run.area);
  if(run.team.includes(id))return;
  run.team.push(id);run.rescued=true;
  run.friendMusicTail=4;
  run.joinVolleys=2;
  addScore(300);unlock(id);
  saveBest();
  if(!run.rescueMistakes.has(run.area)){
    perfectRescues.add(id);
    try{localStorage.setItem(challengeKey,JSON.stringify([...perfectRescues]));}catch{}
  }
  combatSound('rescue');soundLayers(recruitChime);vibrate([20,45,26]);
  syncBattleTone();
}
// 1.39 (사용자 지시): 동료를 구출할 때마다 폭탄 1개가 선물로 떨어짐(먹어야 얻음). 처음 1구역은 시작할 때 1개.
function giftBomb(){
  run.drops.push({x:W/2+(Math.random()-.5)*120,y:70,type:'bomb',gift:true});
}
function advanceArea(){
  resetCombatEffects();
  run.area++;run.bombDropChance=0;run.stage=0;run.level++;run.rescued=false;
  run.bolt=0;run.comet=0;run.drops=[];run.pickup=null;run.invincible=Math.max(run.invincible,.8);
  setWings([run.team.at(-1)]);
  wave();
}
function makeBoss(){
  resetBombEffects();
  const final=run.area===5;
  const profile=pressure[run.mode];
  const baseHp=Math.round(Math.round(profile.bossHp[final?1:0]*(final?1.6:1.3))*bossDurability);
  const hp=Math.round((final?baseHp:baseHp*1.8)*(areaBossScale[run.area-1]??1)); // 1.52: 구역별 보스 체력
  const name=final?'최종 보스':'중간 보스 · 달그림자';
  run.boss={x:W/2,y:final?126:118,hp,maxHp:hp,open:false,name};
  run.bossBanner=1.2;
  musicSilenceUntil=0;syncBattleTone();combatSound('siren');
  if(final){
    const sideHp=Math.round(Math.round(profile.bossHp[2]*1.3)*bossDurability);
    run.satellite={x:46,y:190,hp:sideHp,maxHp:sideHp,lastVolley:-1,warning:false};
  }
}
const formationWaves=3,rescueStage=formationWaves+1;
const breakthroughRoutes=['s','cross','v','shield','sweep'];
const breakthroughCount=breakthroughRoutes.length,breakthroughRest=1.2;
const shieldHealth=[4,6,8];
// 1.38: 폭탄 연출을 .72→1.6초로 길게(연출 전용 타이머, 피해·무적은 그대로)
const bombCapacity=3,bombDamage=12,bombBossRate=.10,bombDuration=1.6,escortBlocks=3;
const bombStretch=bombDuration/.72;
const joinDuration=.85,crystalBreakDuration=.4;
const mothCounts=[3,4,4,5,6], mothRadius=48, mothReturnDelay=7, mothEntryWarning=.8;
const mothWarning=.6, counterDuration=5, crystalRadius=20;
function baseFormationSize(area){return area>=4?15:10;}
function previousFormationSize(area){
  const previousSize=Math.round(baseFormationSize(area)*(run.mode===0?1.15:1.35));
  return Math.round(previousSize*enemyDurability);
}
function formationSize(area){return Math.round(previousFormationSize(area)*1.1*mobCountBoost);} // 1.52 (사용자 지시): 몹이 너무 많음 1.5→1.1
// 1.38 (사용자 지시): 방패 구간을 뺀 모든 전투에서 10%는 잘 터지는 몹(체력 1, 조금 작게),
// 10%는 체력 30% 높은 몹(조금 크게)
function variedMob(enemy){
  const roll=Math.random();
  if(roll<.1){enemy.fragile=true;enemy.hp=1;}
  else if(roll<.3){enemy.tough=true; // 1.45: 큰 적 10%→20%
   enemy.hp=Math.max(enemy.hp+1,Math.round(enemy.hp*1.3));}
  // 1.40 (사용자 지시): 어려움은 몹 체력을 낮추되(regularEnemyHp에서 +20% 뺌), 각 전투 몹의 20%는 지금의 높은 체력(×1.2 올림)
  if(run.mode===2&&!enemy.fragile&&!enemy.tough&&Math.random()<.2/.8)enemy.hp=Math.ceil(enemy.hp*mobHpBoost);
  if(run.mode===2&&!enemy.fragile&&Math.random()<splitChance)enemy.splitter=true;
  return enemy;
}
function regularEnemyHp(base,index){
  // Spread whole HP across the formation so a 1 HP enemy doesn't always take two hits.
  // 1.40: 어려움은 +20% 체력을 빼서 잘 터지게(단단함 대신 특징으로 어렵게)
  const boosted=base*enemyDurability*(run.mode===2?1:mobHpBoost)*areaHp(); // 1.52: 구역별 체력
  return Math.round((index+1)*boosted)-Math.round(index*boosted);
}
const transferSize=Math.round(20*enemyDurability);
const shieldFormationSize=Math.round(14*enemyDurability);
const shieldRearSize=shieldFormationSize-6;
function breakthroughRate(group){return 1+.30*(group-1)/(breakthroughCount-1);}
function breakthroughSize(group){return Math.round(previousFormationSize(5)*breakthroughRate(group)*mobCountBoost);}
function breakthroughLabel(){return '돌파 '+run.breakthrough.group+'/'+breakthroughCount;}
function formationEnemyCount(){
  const area=run.area;
  const other=(area>1?transferSize:0)+(area===2?transferSize:area===4?shieldFormationSize:0);
  const finalSize=area===5?breakthroughRoutes.reduce((total,_,i)=>total+breakthroughSize(i+1),0):0;
  return formationSize(area)*formationWaves+other+finalSize;
}
function companionDropChance(){
  const area=run.area;
  // Transfer waves, special formations and the final breakthrough also drop companions.
  const previousOther=(area>1?20:0)+(area===2?20:area===4?14:0);
  const previousFinalSize=area===5?30:0;
  return .55*.045*(baseFormationSize(area)*2+previousOther+previousFinalSize)/formationEnemyCount();
}
const victoryBursts=[
  [.34,-32,5],[.72,29,-12],[1.08,-16,-19],
  [1.49,35,14],[1.93,-24,15],[2.42,0,0]
];
const victoryDuration=4.15;
const endingDuration=8.4;
function moveBreakthrough(e){
  const time=run.clock-e.started;
  const travel=clamp((time-e.leadIn-e.slot*.23)/(1.65*entryDuration),0,1);
  e.entry=travel<1;
  const center=180+e.side*42;
  const slot=center+(e.slot-2)*25;
  const edge=e.side<0?-39:W+39;
  const weave=Math.sin(time*1.42)*27*travel;
  e.x=edge+(slot-edge)*travel+weave;
  e.entered=e.x>12&&e.x<W-12;
  e.y=108+(e.slot%2)*38+Math.sin(time*1.2+e.slot*.35)*15;
}
function addBullet(bullet){
  if(run.bullets.length>=maxBullets)return;
  bullet.vx*=enemyBulletSpeed;bullet.vy*=enemyBulletSpeed;
  if(bullet.irregular)bullet.bend*=enemyBulletSpeed;
  run.bullets.push(bullet);
}
function fireFormationVolley(x,y,aim,vy,offsets){
  fireVolley(x,y,aim,vy,offsets,false,false,true);
}
function fireAimedShots(x,y,aim,vy,offsets,side=false,scale=false,place=addBullet){
  const rescued=scale?run.team.length:0;
  const bonus=scale==='full'||run.mode!==0?rescued:Math.floor(rescued/2);
  if(!bonus){
    for(const offset of offsets)place({x,y,vx:aim+offset,vy,side});
    return;
  }
  const count=offsets.length+bonus;
  const center=Math.atan2(aim,vy),speed=Math.hypot(aim,vy);
  for(let i=0;i<count;i++){
    const angle=center+(i-(count-1)/2)*Math.PI/18;
    place({x,y,vx:Math.sin(angle)*speed,vy:Math.cos(angle)*speed,side});
  }
}
function fireVolley(x,y,aim,vy,offsets,irregular=false,side=false,scale=false,place=addBullet){
  const r=run;
  fireAimedShots(x,y,aim,vy,offsets,side,scale,place);
  r.volleyCount++;
  if(!irregular&&r.volleyCount%pressure[r.mode].extraEvery!==0)return;
  const drift=Math.random()<.5?-1:1;
  const skew=drift*(44+Math.random()*79);
  addBullet({
    x,y,vx:aim+skew,vy:vy*(.88+Math.random()*.24),
    bend:-drift*(72+Math.random()*66),irregular:true,side
  });
}
function breakthroughWing(){
  const wing=run.combat.wing;
  if(!wing)return 0;
  return run.enemies.some(e=>!e.dead&&e.wing===wing)?wing:-wing;
}
function breakthroughAttack(speed){
  const r=run,f=r.combat;
  const activeWing=breakthroughWing();
  if(activeWing&&activeWing!==f.warnedWing){
    f.warnedWing=activeWing;
    f.wingWarningAt=r.clock;
  }
  if(r.enemyTimer>0)return;
  if(activeWing&&r.clock<Math.max(f.wingWarningAt,r.warningRestart)+combatWarning)return;
  const firing=r.enemies.filter(e=>!entryGuarded(e)&&!e.shieldHp&&e.phase!=='dive'&&e.x>=14&&e.x<=W-14&&e.y>32);
  if(!firing.length)return;
  const shooters=activeWing?firing.filter(e=>e.wing===activeWing):firing;
  if(!shooters.length)return;
  const shooter=shooters[Math.floor(Math.random()*shooters.length)];
  const vy=192*speed;
  const aim=clamp((r.x-shooter.x)*vy/(r.y-shooter.y),-170,170);
  const group=r.breakthrough.group;
  fireFormationVolley(shooter.x,shooter.y+12,aim,vy,group===2||group===4?extraVolleys[1]:straightVolley);
  if(f.wing){f.wing=-activeWing;f.wingTurnAt=r.clock;}
  r.enemyTimer=enemyFireInterval*(shooter.entry?1.3:1)*(1.18-pressure[r.mode].interval)/breakthroughRate(r.breakthrough.group);
}
function extraFormation(kind=run.area===2?'cross':'shield',size=transferSize){
  const r=run,cross=kind==='cross',descending=kind==='descending';
  const layout=r.layouts[r.area];
  r.extra={kind,side:r.stage===0?-layout.side:layout.side,variant:layout.variant,broken:false};
  r.enemyTimer=2.2*enemyFireInterval;r.waveWait=.55;
  if(descending){
    for(let i=0;i<size;i++){
      const row=Math.floor(i/5),slot=i%5;
      r.enemies.push(variedMob({x:180,y:-34,phase:'extra',kind:'descending',row,slot,hp:regularEnemyHp(1,i)}));
    }
  }else if(cross){
    const ambush=r.area===2&&r.stage===rescueStage;
    if(ambush)r.combat.ambushAt=3.15;
    for(let row=0;row<2;row++){
      const slots=row?Math.floor(size/2):Math.ceil(size/2);
      for(let slot=0;slot<slots;slot++){
        const index=slot+(row?Math.ceil(size/2):0);
        const delayed=ambush&&index>=size-4;
        const firstRow=r.area===2?r.layouts[2].variant:0;
        const side=delayed?(firstRow?1:-1)*r.extra.side:(row?-1:1)*r.extra.side;
        const stagger=r.stage===0&&slot>=5?.85:0;
        const lead=1.05+slot*.15+stagger+(r.area===2&&row!==firstRow?.55:0);
        r.enemies.push(variedMob({x:side<0?-26:W+26,y:-35,phase:'extra',kind:'cross',row,slot,side,
          lead,delayed,hp:regularEnemyHp(1,index)}));
      }
    }
  }else{
    r.enemies.push({x:180,y:100,phase:'extra',kind:'leader',hp:Math.round((8+r.mode*2)*bossDurability)});
    for(let slot=0;slot<5;slot++){
      r.enemies.push({x:0,y:-35,phase:'extra',kind:'plate',slot,hp:regularEnemyHp(2,slot),shieldHp:shieldHealth[r.mode]});
    }
    for(let row=0;row<2;row++){
      const slots=row?Math.floor(shieldRearSize/2):Math.ceil(shieldRearSize/2);
      for(let slot=0;slot<slots;slot++){
        r.enemies.push({x:0,y:-35,phase:'extra',kind:'rear',row,slot,slots,
          hp:regularEnemyHp(2+r.mode,slot+(row?Math.ceil(shieldRearSize/2):0))});
      }
    }
  }
}
function shieldPhase(){
  const age=run.clock+run.extra.variant*.68;
  const cycle=Math.floor(age/3.4),phase=age%3.4;
  const next=run.extra.side*(cycle%2?-1:1);
  return {phase,side:cycle&&phase<1.72?-next:next,next};
}
function crossStart(e){
  return e.delayed?run.combat.ambushAt+(e.slot%4)*.12:e.lead;
}
function descendingStart(e){
  return e.row*1.65+e.slot*.19+.35;
}
function descendingX(e,age){
  const side=run.extra.side*(e.row%2?-1:1);
  return 62+e.slot*59+side*(clamp(age*.85,0,1)*48-24);
}
function moveExtra(e,exposedByRow,shield){
  const r=run, f=r.extra;
  if(e.kind==='descending'){
    const age=r.clock-descendingStart(e);
    e.x=descendingX(e,age);
    const stop=252-e.row*35;
    const drop=clamp(age*102/entryDuration,0,stop+34);
    e.y=-34+drop+(drop>=stop+34?Math.sin(age*2+e.slot)*8:0);
    return;
  }
  if(e.kind==='cross'){
    const side=e.side;
    const entry=clamp((r.clock-crossStart(e))/(1.5*entryDuration),0,1);
    const target=180+side*Math.sin(r.clock*(f.variant?1.08:.84)+e.slot*.34)*104;
    e.x=(side<0?-26:W+26)*(1-entry)+target*entry;
    if(!entry){e.y=-35;return;}
    e.y=93+e.row*101+(e.slot%5)*13+Math.floor(e.slot/5)*27+Math.sin(r.clock*2+e.slot)*10;
  }else{
    const center=180+Math.sin(r.clock*.76)*28;

    const {phase,side}=shield;
    if(e.kind==='leader'){
      const peek=f.broken?1:Math.min(clamp((phase-1.40)/.32,0,1),clamp((3.4-phase)/.25,0,1));
      e.open=f.broken||phase>=1.72&&phase<3.24;
      e.x=center+side*62*peek;e.y=105+21*peek;
    }else if(e.kind==='plate'){
      const lanes=[-100,-51,0,51,100];
      e.x=center+lanes[e.slot]+Math.sin(r.clock*.85+e.slot)*9;
      e.y=(e.slot%2?231:263)+Math.sin(r.clock*1.1+e.slot)*5;
    }else{
      const exposed=exposedByRow[e.row];
      e.open=f.broken||e===exposed;
      e.x=e===exposed&&!f.broken?center+side*(114+e.row*9):center+(e.slot-(e.slots-1)/2)*37;
      e.y=210-e.row*44;
    }
  }
}
function extraAttack(speed){
  const r=run;
  if(!r.extra||r.enemyTimer>0)return;
  const firing=r.enemies.filter(e=>!entryGuarded(e)&&!e.shieldHp&&e.x>=14&&e.x<=W-14&&e.y>32);
  if(!firing.length)return;
  const f=r.combat;
  if(f.shieldRush&&r.clock<Math.max(f.shieldRush,r.warningRestart)+combatWarning)return;
  const rear=f.shieldRush?firing.filter(e=>e.kind==='rear'):[];
  const shooters=rear.length?rear:firing;
  const e=shooters[Math.floor(Math.random()*shooters.length)];
  const vy=184*speed;
  const aim=unit=>clamp((r.x-unit.x)*vy/(r.y-unit.y),-125,125);
  const offsets=extraVolleys[r.area===2?0:1];
  if(f.shieldRush){
    const second=shooters.find(unit=>unit!==e);
    let index=0;
    fireVolley(e.x,e.y+14,aim(e),vy,offsets,false,false,true,bullet=>{
      if(second&&index++%2){
        bullet.x=second.x;bullet.y=second.y+14;bullet.vx+=aim(second)-aim(e);
      }
      addBullet(bullet);
    });
    f.shieldRush=0;
  }else fireFormationVolley(e.x,e.y+14,aim(e),vy,offsets);
  r.enemyTimer=enemyFireInterval*Math.max(.62,(r.area===2?1.38:1.12)-pressure[r.mode].interval);
}
function resetBombEffects(){
  if(run.bombTime>0){run.hitStop=0;run.heavyShake=0;}
  run.bombPending=false;run.bombBursts=[];run.bombAge=0;run.bombRain=[];run.bombTime=0;
  run.sparks=run.sparks.filter(s=>!s.bomb);
}
function resetCombatEffects(){
  resetBombEffects();
  resetFormationCombat();
  for(const key of combatTimers)run[key]=0;
  run.hitStop=0;
  run.sparks=[];run.scorePopups=[];run.flash=0;run.muzzle=0;
}
function resetFormationCombat(){
  run.combat={};
  run.warningRestart=-Infinity;
}
function wave(){
  musicSilenceUntil=0;
  resetBombEffects();
  resetFormationCombat();
  run.waveId=(run.waveId||0)+1;run.clock=0;run.enemyTimer=.85*enemyFireInterval;run.diveTimer=1.5;run.waveWait=.45; // 1.44: 편대 사이 빈 시간 절반
  run.enemies=[];run.bullets=[];run.shots=[];run.hitGhosts=[];run.defeated=0;run.volleyCount=0;
  run.entryEnd=0;run.entryBonus=0;run.quickClear=false;
  run.intruderQueue=[];
  run.escort=null;run.boss=null;run.breakthrough=null;run.satellite=null;run.extra=null;run.bossBanner=0;
  if(run.stage!==rescueStage)syncBattleTone();
  if(run.stage===0){
    // Each transfer has one two-row crossing wave, before the destination's normal waves.
    extraFormation(run.area===3?'descending':'cross');return;
  }
  if(run.stage===rescueStage&&(run.area===2||run.area===4)&&!run.extraCleared.has(run.area)){
    extraFormation();syncBattleTone();return;
  }
  if(run.stage===rescueStage){
    if(run.area===3&&!run.midBossCleared)makeBoss();
    else startRescue();
    return;
  }
  const size=formationSize(run.area);
  const route=['s','v','sweep'][(run.area+run.stage-2)%formationWaves];
  const group=run.stage-rescueStage;
  if(run.area===5&&group>0){
    if(group>breakthroughCount){
      if(run.support>0)run.support=6;
      makeBoss();return;
    }
    if(group===1){
      if(run.support>0)run.support=30;
      run.preview=Math.max(run.preview,6);
      if(run.power===maxPower)run.bolt=Math.max(run.bolt,6);
    }
    const layout=run.layouts[5];
    const routeIndex=layout.variant&&(group===2||group===3)?5-group:group;
    const entry=breakthroughRoutes[routeIndex-1],count=breakthroughSize(group);
    if(group===5)Object.assign(run.combat,{
      wing:layout.side,warnedWing:layout.side,wingWarningAt:2.2*enemyFireInterval-combatWarning
    });
    run.breakthrough={group};
    if(entry==='cross'||entry==='shield')extraFormation(entry,count);
    if(entry!=='cross')normalFormation(count-run.enemies.length,entry==='shield'?'v':entry,entry==='shield'?42:89);
    run.waveWait=breakthroughRest;run.enemyTimer=2.2*enemyFireInterval;
    combatSound('breakthrough');
    return;
  }
  run.entryBonus=size*100*.20;
  if(run.area===3&&run.stage===2){
    run.combat.meteor={index:0,at:1.95};
  }
  const plan=stagePlan[run.area-1][run.stage-1]; // 1.52: 원래 편대 일부를 새 패턴·큰별로 교체
  if(plan==='burst')burstFormation();
  else normalFormation(size,plan==='old'?route:plan);
  scheduleIntruders();
}
const firstRoutes=['spiral','snake','zipper','rise','spiral']; // 1.50: 1~5구역 첫 편대 등장(나선·지네·지퍼·아래 기습·나선)
// 1.52 (사용자 지시): 구역마다 원래 편대는 1개만 남기고 새 패턴·큰별 터지기로 교체
const stagePlan=[['spiral','old','burst'],['snake','zipper','old'],['zipper','old','burst'],['rise','old','spiral'],['spiral','burst','old']];
const burstChildren=10; // 1.53 (사용자 지시): 큰별 1개 → 작은 별 10개, 안쪽·바깥 두 겹
function burstFormation(){ // 큰별이 내려와 자리 잡고, 터지면 작은 별 7개가 사방으로 흩어짐(작은 별은 쏘지 않음, 한 방)
  const n=run.area<=2?3:4,hp=Math.round(10*areaHp());
  for(let i=0;i<n;i++){
    const x=W/2+(i-(n-1)/2)*(n===3?100:78),y=120+(i%2)*38;
    const entry={route:'drop',fromX:x,fromY:-40,delay:i*(n===4?1.1:.45),duration:1.3}; // 1.53: 4개면 차례로(동시에 터지지 않게)
    run.entryEnd=Math.max(run.entryEnd,entry.delay+entry.duration+3);
    run.enemies.push({baseX:x,baseY:y,x,y:-40,row:0,lane:i-(n-1)/2,wing:0,big:true,hp,phase:'formation',time:0,entry});
  }
}
function burstStar(r,t){
  for(let i=0;i<burstChildren;i++){
    const outer=i%2,a=i/burstChildren*Math.PI*2+Math.random()*.25,sp=outer?150+Math.random()*40:85+Math.random()*30;
    r.enemies.push({x:t.x,y:t.y,phase:'intruder',row:i%2,hp:1,split:true,fragile:true,small:true,guard:0,
      vx:Math.cos(a)*sp,vy:Math.sin(a)*sp*.7+55,fires:Infinity});
  }
}
function normalFormation(size,route,top=89){
  const mix=run.area>=3?run.layouts[run.area]:null;
  const command=run.area===4&&run.stage===2;
  const leader=7+run.layouts[run.area].side;
  const rows=Math.ceil(size/5);
  const rowSpacing=Math.min(48,(315-top)/Math.max(1,rows-1));
  for(let row=0;row<rows;row++){
    const columns=Math.min(5,size-row*5);
    for(let column=0;column<columns;column++){
      const lane=column-(columns-1)/2;
      const x=W/2+lane*49+(mix?mix.side*(row%2?14:-10):0);
      const y=top+row*rowSpacing+(mix&&mix.variant?(column%2?9:-5):0);
      const side=run.area%2?-1:1;
      const order=route==='v'?Math.abs(lane):side<0?column:columns-1-column;
      let delay=order*.09+row*.17,duration=1.55*entryDuration;
      let fromX=route==='v'?W/2:side<0?-24:W+24;
      let fromY=route==='v'?-24:y+(route==='sweep'?18:-42);
      const slotIndex=row*5+column;
      if(route==='spiral'){fromX=W/2;fromY=-24;delay=slotIndex*.11;duration=2.2*entryDuration;}
      else if(route==='zipper'){fromX=slotIndex%2?W+24:-24;fromY=y-70;delay=slotIndex*.1;duration=1.9*entryDuration;}
      else if(route==='snake'){fromX=W/2;fromY=-30;delay=slotIndex*.1;duration=3*entryDuration;}
      else if(route==='rise'){fromX=slotIndex%2?W-22:22;fromY=H+30;delay=Math.floor(slotIndex/2)*.12;duration=2.4*entryDuration;}
      const entry={route,fromX,fromY,delay,duration};
      run.entryEnd=Math.max(run.entryEnd,delay+duration+3); // 1.50: 등장 무적 때문에 '빠른 격추'는 자리 잡은 뒤 3초 안
      const index=row*5+column;
      const commander=command&&index===leader;
      const donor=command&&index===9; // Transfer 1 HP from the formation's 2 HP enemy.
      const hp=regularEnemyHp(1,index)+Number(commander)-Number(donor);
      const wing=run.combat.wing?(lane<0||lane===0&&row%2?-1:1):0;
      const mob={baseX:x,baseY:y,x:fromX,y:fromY,row,lane,wing,commander,hp,phase:'formation',time:0,entry};
      run.enemies.push(commander?mob:variedMob(mob));
    }
  }
}
function scheduleIntruders(){
  const {area,stage,intruderQueue}=run;
  const routes=[
    ['side'],
    area>=2?['plunge']:['side'],
    area>=3?['rear']:['side']
  ][stage-1];
  if(area>=2&&stage===1)routes.push(area>=4?'rear':'side');
  if(area>=4&&stage===3)routes.push('plunge');
  for(const [index,route] of routes.entries()){
    const count=2+Math.floor(Math.random()*3);
    const side=Math.random()<.5?-1:1;
    intruderQueue.push({route,count,side,at:1.8+index*2.45+Math.random()*.55,
      x:62+Math.random()*(W-124),y:145+Math.random()*145});
  }
}
function updateIntruders(){
  const r=run,group=r.intruderQueue[0];
  if(!group||r.clock<group.at-combatWarning)return;
  if(!group.warned){
    if(group.route==='rear')group.x=r.x<W/2?W-45:45;
    group.warned=true;
    group.at=r.clock+combatWarning;
    return;
  }
  if(r.clock<group.at)return;
  // After the relocated warning, commit to its marked lanes.
  if(group.route==='rear'&&!group.relocated&&Math.abs(group.x-r.x)<70+(group.count-1)*9){
    if(group.delayed){
      group.x=r.x<W/2?W-45:45;
      group.relocated=true;
    }else group.delayed=true;
    group.at=r.clock+combatWarning;
    return;
  }
  r.intruderQueue.shift();
  for(let i=0;i<group.count;i++){
    const lane=i-(group.count-1)/2;
    const side=group.route==='side',rear=group.route==='rear';
    const x=side?(group.side<0?-22:W+22)-group.side*i*24:group.x+lane*18;
    const y=side?group.y+lane*15:rear?H+22+i*16:-22-i*16;
    r.enemies.push({x,y,phase:'intruder',row:i,hp:i%2+1,
      vx:side?group.side*228:0,vy:side?0:rear?-235:275,
      fires:r.clock+(rear?.62:.55)+i*.1});
  }
}
// 1.40 (사용자 선택): 보통·어려움 난이도 특징
// 복수탄: 적이 터질 때 토끼 쪽으로 작은 탄(보통 20% 1발, 어려움 75% 1발·큰 적은 3발). 토끼와 90px 이상 떨어진 적만.
// 분열: 어려움에서 일부 적이 터지면 작은 적 2마리로 나뉘어 양옆 아래로 흩어짐(웨이브 종료는 막지 않음).
const revengeChance=[0,.2,.75],splitChance=.15;
function difficultyKillEffects(t){
  const r=run;
  if(!r.mode||t.phase==='escort'||t.phase==='shadowMinion'||t.kind==='leader'||t.kind==='plate'||t.kind==='rear')return;
  if(t.y<r.y-90&&Math.random()<revengeChance[r.mode]){
    const spread=r.mode===2&&t.tough?[-.24,0,.24]:[0];
    const aim=Math.atan2(r.x-t.x,r.y-t.y),speed=165+10*r.area;
    for(const offset of spread)addBullet({x:t.x,y:t.y+8,vx:Math.sin(aim+offset)*speed,vy:Math.cos(aim+offset)*speed});
  }
  if(t.splitter&&!t.split){
    for(const side of [-1,1]){
      r.enemies.push({x:t.x+side*8,y:t.y,phase:'intruder',row:0,hp:1,split:true,fragile:true,
        vx:side*(105+Math.random()*40),vy:120+Math.random()*40,fires:r.clock+.7});
    }
  }
}
function moveIntruder(e,dt){
  e.x+=e.vx*dt;e.y+=e.vy*dt;
  if((e.vx>0&&e.x>W+35)||(e.vx<0&&e.x<-35)||
    (e.vy>0&&e.y>H+35)||(e.vy<0&&e.y<-35)){
    e.dead=true;
    return;
  }
  if(run.clock<e.fires||e.x<14||e.x>W-14||e.y<28||e.y>run.y-55)return;
  e.fires=Infinity;
  const vy=160*enemyBulletSpeed;
  addBullet({x:e.x,y:e.y+10,vx:clamp((run.x-e.x)*vy/(run.y-e.y),-145,145),vy});
}
function start(){
  resetBossMusic();
  resetFriendMusic();
  friendRetryAt=0;
  run={x:W/2,y:startY,flash:0,muzzle:0,area:1,stage:1,mode,extraCleared:new Set(),rescueMistakes:new Set(),layouts:Object.fromEntries([1,2,3,4,5].map(area=>[area,{side:Math.random()<.5?-1:1,variant:Math.floor(Math.random()*2)}])),rescued:false,team:[],wings:[],wingShots:[],selected:0,support:0,pickup:null,preview:0,level:1,score:0,hp:3,power:0,bombs:1,bombDropChance:0,shield:0,bolt:0,comet:0,cometShot:0,shots:[],drops:[],sparks:[],fireTimer:0,invincible:0};
  resetItemCompanions();
  resetCombatEffects();
  release();wave();
  state='playing';get('overlay').hidden=true;hud();focusBoard();activateSound();syncSound();
}
function pause(){
  if(state!=='playing')return;
  run.warningRestart=run.clock;
  const meteor=run.combat.meteor;
  if(meteor&&meteor.index<3&&meteor.at-run.clock<meteorWarning)meteor.at=run.clock+meteorWarning;
  if(run.combat.ambushAt>run.clock&&run.combat.ambushAt-run.clock<meteorWarning){
    run.combat.ambushAt=run.clock+meteorWarning;
  }
  release();state='paused';show('잠깐 쉬기','현재 레벨 '+run.level,'이어 하기');
}
function unlock(id){
  if(unlocked.has(id))return;
  unlocked.add(id);
  try{localStorage.setItem(albumKey,JSON.stringify([...unlocked]));}catch{}
}
function addScore(points){
  run.score+=points;
  if(!run.escort||run.escort.result)saveBest();
}
function saveBest(){
  const {score,mode}=run;
  if(score>best){
    best=score;
    try{localStorage.setItem(storageKey,String(best));}catch{}
  }
  if(score>difficultyBests[mode]){
    difficultyBests[mode]=score;
    try{localStorage.setItem(bestKeys[mode],String(score));}catch{}
  }
}
function bossAttack(dt,speed){
  const r=run,b=r.boss;
  if(!b||b.hp<=0)return;
  if(b.shadowPhase){
    midBossAttack(r,b,speed);
    return;
  }
  b.x=W/2+Math.sin(r.clock*(.96+Math.min(8,Math.max(0,r.area-2))*.045))*94;
  if(b.phase2At!==undefined){
    const elapsed=(r.clock-b.phase2At)/enemyFireInterval,cycle=Math.floor(elapsed/3.6),beat=elapsed%3.6;
    const side=r.layouts[5].side*(cycle%2?-1:1);
    const portAt=Math.max(combatWarning,r.warningRestart+combatWarning-b.phase2At-cycle*3.6*enemyFireInterval);
    b.x=180+Math.sin(elapsed*1.9)*42;
    const extension=r.satellite?.hp<=0?.35:0;
    const opensAt=1.60+pressure[r.mode].opening*.45-extension;
    b.open=beat>=opensAt;
    const portPending=b.portCycle!==cycle&&!b.open&&portAt<opensAt*enemyFireInterval;
    b.portWarning=portPending&&beat*enemyFireInterval<portAt?side:0;
    if(b.portWarning&&b.warnedCycle!==cycle){
      b.warnedCycle=cycle;combatSound('warning');
    }
    if(portPending&&beat*enemyFireInterval>=portAt){
      b.portCycle=cycle;
      const x=b.x+side*35,vy=232*speed;
      const aim=clamp((r.x-x)*vy/(r.y-b.y),-160,160);
      const gap=1+Math.floor(Math.random()*(r.mode?5:4)); // 1.49: 한 줄 벽에 빠져나갈 틈(쉬움 2칸, 보통·어려움 1칸)
      const holed=bossPortVolley.filter((_,i)=>i!==gap&&!(r.mode===0&&i===gap+1));
      fireVolley(x,b.y+22,aim,vy,holed,false);
    }
    if(!b.open)bossSpiral(b,elapsed,opensAt-beat,speed);
    return;
  }
  const phase=r.clock%4;
  const opening=r.satellite&&r.satellite.hp<=0?.9:1.6;
  const profile=pressure[r.mode],final=r.area===5;
  b.open=phase>=(r.area===3&&r.mode===1?1.9:opening+profile.opening);
  const cycle=Math.floor(r.clock/4);
  const counter=!final&&cycle>0&&b.counterCycle!==cycle;
  if(b.open){ // 1.44: 약점이 열려 있어도 느린 조준탄(쉬움 드물게, 어려울수록 자주)
    if(r.clock>=(b.openShotAt||0)){
      b.openShotAt=r.clock+(final?[2.0,1.3,.9]:[1.25,.85,.6])[r.mode]; // 1.44b: 최종 보스는 더 드물게
      const ovy=120*speed,oaim=clamp((r.x-b.x)*ovy/(r.y-b.y),-150,150);
      fireAimedShots(b.x,b.y+26,oaim,ovy,r.mode?[-40,40]:[0]);
    }
    return;
  }
  if(r.enemyTimer>0||counter&&r.clock<r.warningRestart+combatWarning)return;
  r.enemyTimer=enemyFireInterval*Math.max(.40,.73-Math.max(0,r.area-2)*.03-profile.interval)*(b.hp<b.maxHp/2?(final?[.95,.85,.75]:[.85,.72,.6])[r.mode]:1); // 1.44b: 최종 보스 분노 약하게 // 1.44: 체력 절반 아래면 화나서 빨라짐
  const vy=175*speed;
  const side=r.layouts[r.area].side*(cycle%2?1:-1);
  const x=b.x+(counter?side*32:0);
  if(counter)b.counterCycle=cycle;
  const aim=clamp((r.x-x)*vy/(r.y-b.y),-170,170);
  const pattern=final?bossFans[Math.floor(Math.random()*bossFans.length)]:bossVolley;
  fireVolley(x,b.y+26,aim,vy,pattern,final);
}
const midBossWarning=.6, midBossPatternDuration=2.4;
function midBossAttack(r,b,speed){
  const phase=b.shadowPhase;
  const elapsed=r.clock-phase.started;
  const pattern=Math.floor(elapsed/midBossPatternDuration);
  const age=elapsed-pattern*midBossPatternDuration-midBossWarning;
  if(phase.pattern!==pattern){
    phase.pattern=pattern;
    phase.shots=0;
    phase.fromX=b.x;
  }
  phase.warning=age<0;
  b.open=age>=.85;
  if(phase.warning)return;
  const x=b.x,y=b.y+26;
  if(pattern%3===0){
    const near=phase.fromX<W/2?38:W-38, far=W-near;
    const travel=clamp(age/.36,0,3);
    const path=[phase.fromX,near,far,near];
    const leg=Math.min(2,Math.floor(travel));
    const t=travel-leg;
    b.x=path[leg]+(path[leg+1]-path[leg])*t*t*(3-2*t);
    while(phase.shots<2&&age>=.36+phase.shots*.36){
      const edge=path[++phase.shots];
      fireAimedShots(edge,y,0,165*speed,[-96,-48,0,48,96]);
    }
  }else if(pattern%3===1){
    if(phase.shots)return;
    phase.shots=1;
    const existing=r.enemies.filter(e=>e.phase==='shadowMinion'&&!e.dead);
    for(const side of [-1,1]){
      if(existing.some(e=>e.side===side))continue;
      r.enemies.push({phase:'shadowMinion',side,x:W/2+side*75,y:154,
        row:1,hp:1+Number(r.mode===2),started:r.clock});
    }
  }else{
    while(phase.shots<3&&age>=phase.shots*.22){
      phase.shots++;
      const vy=185*speed;
      const aim=(r.x-x)*vy/Math.max(20,r.y-y);
      fireAimedShots(x,y,aim,vy,[0]);
    }
  }
}
function bossSpiral(b,elapsed,closedFor,speed){
  const duration=.42,count=run.mode===0?10:16;
  const scheduled=b.nextSpiral??3;
  if(!b.spiral&&elapsed>=scheduled&&closedFor>=duration+.032){
    b.spiral={started:elapsed,angle:Math.PI/2+elapsed*.65,shot:0};
    b.nextSpiral=scheduled+3;
  }
  const spiral=b.spiral;
  if(!spiral)return;
  const due=Math.min(count,1+Math.floor((elapsed-spiral.started)*count/duration));
  while(spiral.shot<due){
    const angle=spiral.angle+spiral.shot++*2*Math.PI/count;
    const velocity=164*speed;
    addBullet({x:b.x,y:b.y+22,vx:Math.cos(angle)*velocity,vy:Math.sin(angle)*velocity,spiral:true});
  }
  if(spiral.shot===count)b.spiral=null;
}
function bossReinforcements(){
  const r=run,b=r.boss;
  if(r.area!==5||!b?.hp)return;
  const phase=b.phase2At===undefined?1:2;
  const age=phase===1?r.clock:r.clock-b.phase2At;
  if(b.starPhase===phase||age<1.35)return;
  b.starPhase=phase;
  for(const side of [-1,1]){
    for(let slot=0;slot<3;slot++){
      r.enemies.push(variedMob({x:side<0?-40:W+40,y:-35,row:slot%2,phase:'breakthrough',
        side,slot,started:r.clock,leadIn:side<0?.05:.78,entered:false,hp:regularEnemyHp(1,slot+(side>0?3:0))}));
    }
  }
}
function satelliteAttack(speed){
  const r=run,s=r.satellite;
  if(!s||s.hp<=0||r.boss.hp<=0)return;
  const time=r.clock/enemyFireInterval;
  const cycle=Math.floor(time/4),phase=time%4;
  const arc=Math.sin(phase*Math.PI/4);
  s.x=W/2-146*Math.cos(time*Math.PI/4);
  s.y=188+arc*161;
  s.warning=phase>=2.35&&phase<3.05;
  if(phase<3.05||s.lastVolley===cycle)return;
  s.lastVolley=cycle;
  const vy=210*speed;
  const aim=clamp((r.x-s.x)*vy/Math.max(100,r.y-s.y),-185,185);
  fireVolley(s.x,s.y+13,aim,vy,satelliteVolley,false,true);
}
// Maximum filled horizontal extent from the shot point, before playerShotScale.
// Includes halo geometry, trail bends and lane angles, and the level 8 side sparks.
const playerShotDrawnHalfWidths=[
  8.5, 9.5, 12, 13, 14, 17.48, 20.64, 21.74, 19.04, 18.81
];
function shotHalfWidth(shot){
  const level=shot.shard||shot.bomb?0:weaponLevels.get(shot.style);
  return level?playerShotDrawnHalfWidths[level-1]*playerShotScale*.7:
    Math.min(3,(shot.style?.width||0)/2);
}
function shotTouchesEnemy(shot,e){
  if(e.dead||e.y<=0||(e.phase==='breakthrough'&&!e.entered)||entryGuarded(e))return false; // 1.50: 등장 1초는 탄 통과
  const halfX=(e.big?25:e.phase==='escort'?16:13)+shotHalfWidth(shot);
  const halfY=e.big?24:13;
  const travel=shot.prevY-shot.y;
  if(travel<=0)return Math.abs(shot.x-e.x)<=halfX&&Math.abs(shot.y-e.y)<=halfY;
  if(shot.prevY<e.y-halfY||shot.y>e.y+halfY)return false;
  const enter=clamp((shot.prevY-e.y-halfY)/travel,0,1);
  const exit=clamp((shot.prevY-e.y+halfY)/travel,0,1);
  const dx=shot.x-shot.prevX;
  const x0=shot.prevX+dx*enter,x1=shot.prevX+dx*exit;
  return Math.min(x0,x1)<=e.x+halfX&&Math.max(x0,x1)>=e.x-halfX;
}
function startRescue(){
  const r=run;
  r.rescueScore=r.score;r.rescueBombs=r.bombs;
  r.rescueHealth={hp:r.hp,power:r.power};
  r.drops=[];
  r.rescueCompanions=snapshotItemCompanions();
  // 1.41 (사용자: 구출이 쉬움): 난이도별 구출 강화 — 수정 체력·공격 간격
  const maxHp=Math.round((12+2*(r.area-1))*enemyDurability/1.15*1.1*[1,1.15,1.3][r.mode]);
  const attackInterval=(32-2.5*(r.area-1))/10/rescueHeat();
  r.escort={x:W/2,y:157,hp:maxHp,maxHp,attackInterval,nextAttack:attackInterval,
    attackIndex:0,result:'',returns:[]};
  for(let slot=0;slot<mothCounts[r.area-1]+wildMothTotal();slot++)spawnRescueMoth(slot);
  syncBattleTone();
}
// 1.41: 구출 난이도 배율(쉬움 1 · 보통 1.2 · 어려움 1.45) — 공격·사격 간격을 이만큼 줄임
function rescueHeat(){return [1,1.2,1.45][run.mode];}
function wildMothTotal(){return wildMothCount+Number(run.mode===2);}
// 1.37: 원을 도는 나방 외에 변칙적으로 날아다니는 나방 2마리(구역마다 +2)
// 1.38: 나방 체력 +10%(1.4→1.54), 구역마다 8%씩 더 단단해짐
const wildMothCount=2, mothHpBoost=1.54, counterFoeScore=60;
// 1.39: 반격 나방 떼는 처음 2초 동안 반짝이며 무적으로 내려오다가 그 뒤에 맞음
const counterFoeShield=2;
function mothAreaBoost(){return (1+.08*(run.area-1))*[1,1.1,1.2][run.mode];}
function isWildMoth(slot){return slot>=mothCounts[run.area-1];}
function wildMothPoint(m){
  const r=run;
  if(!m.wander||r.clock>=m.wander.until){
    const leftHalf=m.slot%2===0;
    m.wander={fx:m.x,fy:m.y,at:r.clock,until:r.clock+.55+Math.random()*.55,
      x:leftHalf?28+Math.random()*(W*.55):W*.45+Math.random()*(W*.55-28),
      y:96+Math.random()*(H*.42)};
  }
  const w=m.wander,t=clamp((r.clock-w.at)/(w.until-w.at),0,1),ease=t*t*(3-2*t);
  return {x:w.fx+(w.x-w.fx)*ease,y:w.fy+(w.y-w.fy)*ease};
}
function mothOrbit(slot){
  const e=run.escort,angle=run.clock*1.05+slot*Math.PI*2/mothCounts[run.area-1]+.45;
  return {x:e.x+Math.cos(angle)*mothRadius,y:e.y+Math.sin(angle)*mothRadius};
}
function spawnRescueMoth(slot,returning=false){
  const r=run,side=(slot%2?1:-1)*r.layouts[r.area].side;
  const wild=isWildMoth(slot);
  const position=returning?{x:side<0?-20:W+20,y:r.escort.y+slot*9-12}
    :wild?{x:slot%2?W-40:40,y:118}:mothOrbit(slot);
  r.enemies.push({...position,slot,wild,nextShot:r.clock+1.2+Math.random(),phase:'escort',hp:3*enemyDurability*mothHpBoost*mothAreaBoost(),
    action:returning?{kind:'entry',at:r.clock,from:position,side}:null});
}
function startMothAttack(e){
  const r=run;
  const available=r.enemies.filter(m=>!m.dead&&!m.action);
  if(!available.length)return;
  const kind=['warn','flank','aim'][e.attackIndex++%3];
  if(kind==='flank'&&available.length>=2){
    available.sort((a,b)=>a.x-b.x);
    for(const [index,m] of [available[0],available.at(-1)].entries()){
      const side=index?1:-1;
      m.action={kind,at:r.clock,from:{x:m.x,y:m.y},side,
        x:clamp(r.x+side*103,25,W-25),y:H*.48+index*20,fired:false};
    }
  }else{
    const m=available.reduce((a,b)=>a.y>b.y?a:b);
    m.action={kind:kind==='flank'?'aim':kind,at:r.clock,from:{x:m.x,y:m.y},shots:0};
  }
  // 1.41: 어려움은 공격할 때 다른 나방 하나가 같이 조준 사격
  if(r.mode===2){
    const extra=r.enemies.find(m=>!m.dead&&!m.action&&!m.counterFoe);
    if(extra)extra.action={kind:'aim',at:r.clock,from:{x:extra.x,y:extra.y},shots:0};
  }
}
function mothVolley(m,speed,spread){
  const aim=Math.atan2(run.x-m.x,run.y-m.y);
  for(const offset of spread){
    const angle=aim+offset;
    addBullet({x:m.x,y:m.y+8,vx:Math.sin(angle)*speed,vy:Math.cos(angle)*speed});
  }
}
function moveRescueMoths(speed){
  const r=run,e=r.escort;
  if(!e||e.result)return;
  // 1.38: 나방이 다 부서져 수정만 남으면 수정(동료 비행기)이 좌우로 크게 움직이며 쏨, 구역마다 세짐
  const alone=!r.enemies.some(m=>!m.dead&&!m.counterFoe);
  const stepDt=clamp(r.clock-(e.lastClock??r.clock),0,.05);e.lastClock=r.clock;
  e.swing=clamp((e.swing??0)+(alone?1.4:-1.4)*stepDt,0,1);
  const amp=54+(60+6*r.area)*e.swing,rate=.72+(.7+.08*r.area)*e.swing;
  e.phaseT=(e.phaseT??r.clock*.72)+rate*stepDt;
  e.x=W/2+amp*Math.sin(e.phaseT)*r.layouts[r.area].side;
  if(alone){
    e.nextShot??=r.clock+.8;
    if(r.clock>=e.nextShot){
      const spread=r.area>=4?[-.3,0,.3]:r.area>=2?[-.16,.16]:[0];
      const aim=Math.atan2(r.x-e.x,r.y-e.y),shotSpeed=(230+12*r.area)*speed;
      for(const offset of spread)addBullet({x:e.x,y:e.y+18,vx:Math.sin(aim+offset)*shotSpeed,vy:Math.cos(aim+offset)*shotSpeed});
      e.nextShot=r.clock+Math.max(.55,(1.35-.13*(r.area-1))/rescueHeat());
    }
  }else e.nextShot=undefined;
  while(e.returns[0]?.at<=r.clock)spawnRescueMoth(e.returns.shift().slot,true);
  if(r.clock>=e.nextAttack){
    startMothAttack(e);
    e.nextAttack+=e.attackInterval;
  }
  for(const m of r.enemies){
    const orbit=m.wild?wildMothPoint(m):mothOrbit(m.slot),a=m.action;
    if(!a){
      Object.assign(m,orbit);
      if(m.wild&&r.clock>=m.nextShot&&m.y<r.y-80){
        mothVolley(m,250*speed,r.mode===2?[-.24,0,.24]:[-.16,.16]);
        m.nextShot=r.clock+(1.5+Math.random()*.9)/rescueHeat();
      }
      continue;
    }
    const age=r.clock-a.at;
    const move=(x,y,t)=>{
      const f=clamp(t,0,1);
      m.x=a.from.x+(x-a.from.x)*f;m.y=a.from.y+(y-a.from.y)*f;
    };
    const next=(kind,details={})=>{
      m.action={kind,at:r.clock,from:{x:m.x,y:m.y},...details};
    };
    if(a.kind==='warn'){
      if(age>=mothWarning){
        const slope=(r.x-m.x)/Math.max(1,r.y-m.y);
        next('charge',{vx:slope*680,side:r.x<W/2?-1:1});
      }
    }else if(a.kind==='charge'){
      m.x=a.from.x+a.vx*age;m.y=a.from.y+680*age;
      if(m.y>=H+24)next('loop',{side:a.side});
    }else if(a.kind==='loop'){
      const x=a.side<0?17:W-17;
      if(age<.28)move(x,H+24,age/.28);
      else{
        m.x=x;m.y=H+24+(orbit.y-(H+24))*clamp((age-.28)/1.05,0,1);
        if(age>=1.33)next('return');
      }
    }else if(a.kind==='flank'){
      move(a.x,a.y,age/.64);
      const fireAt=a.side<0?.72:1.03;
      if(!a.fired&&age>=fireAt){
        a.fired=true;mothVolley(m,265*speed,r.mode===2?[-.5,-.25,0,.25,.5]:[-.29,0,.29]);
      }
      if(age>=1.25)next('return');
    }else if(a.kind==='aim'){
      if(a.shots<2&&age>=.14+a.shots*.22){
        a.shots++;mothVolley(m,290*speed,r.mode?[-.12,.12]:[0]);
      }
      if(age>=.54)next('return');
    }else{
      const t=(age-(a.kind==='entry'?mothEntryWarning:0))/.62;
      move(orbit.x,orbit.y,t);
      if(t>=1)m.action=null;
    }
  }
}
function resolveRescueShot(r,s){
  const e=r.escort;
  let target=null,first=Infinity;
  for(const moth of r.enemies){
    if(!shotTouchesEnemy(s,moth))continue;
    const contact=enemyContactTime(s,moth,16);
    if(contact<first){first=contact;target=moth;}
  }
  const crystalContact=enemyContactTime(s,e,crystalRadius,crystalRadius);
  if(target&&first<=crystalContact)hitEnemy(r,s,target);
  else if(crystalContact<Infinity){s.dead=true;hitRescueCrystal(r,s);}
}
function hitRescueCrystal(r,s){
  const e=r.escort;
  if(e.result)return;
  e.hp=Math.max(0,e.hp-(s.damage||1));
  e.flashUntil=r.clock+.09;
  soundLayers(crystalTick);
  if(e.hp>0)return;
  e.result='counter';e.launched=r.clock;
  e.wingSide=r.x<W/2?1:-1;
  e.chain=r.enemies.filter(m=>!m.dead);
  r.bullets=[];r.bombPending=false;
  r.specialNotice=0;
  const id=companionIndex(r.area);
  e.special={id,next:0,volleys:0,bossDamage:new Map(),counter:true};
  const softSound=specialSounds[id].map(([from,to,duration,gain,,delay])=>[from,to,duration,gain,'sine',delay]);
  soundLayers(crystalCrash);soundLayers(softSound);soundLayers(counterBody);
  impact(0,5);vibrate([24,35,20]);
}
function rescueStep(){
  const r=run,e=r.escort;
  if(!e.result)return;
  const age=r.clock-e.launched;
  while(e.chain.length&&age>=.12+.13*(e.chainIndex??0)){
    const moth=e.chain.shift();
    hitEnemy(r,{damage:moth.hp},moth);
    e.chainIndex=(e.chainIndex??0)+1;
  }
  // 1.37: 합동 반격 동안 쏠 적이 없던 문제 → 나방 떼가 위에서 몰려와 쓸어 낼 수 있게
  if(e.result==='counter'){
    const total=10+2*r.area;
    e.foeIndex??=0;
    while(e.foeIndex<total&&age>=.3+e.foeIndex*(2/total)){
      const i=e.foeIndex++;
      const baseX=36+((i*97)%(W-72));
      r.enemies.push({x:baseX,y:-22,baseX,born:r.clock,vy:105+(i%3)*28,sway:(i%2?1:-1)*(18+(i%4)*6),
        slot:-1,phase:'escort',counterFoe:true,hp:1});
    }
    for(const m of r.enemies){
      if(!m.counterFoe||m.dead)continue;
      const t=r.clock-m.born;
      m.y=-22+m.vy*t;m.x=m.baseX+Math.sin(t*2.6)*m.sway;
      if(m.y>H+30)m.dead=true;
    }
  }
  if(age>=counterDuration&&e.result==='counter'){
    for(const m of r.enemies)if(m.counterFoe&&!m.dead&&m.y>-10)hitEnemy(r,{damage:99},m);
    for(const m of r.enemies)if(m.counterFoe)m.dead=true;
    e.result='join';
    e.joinFrom=rescueWingPosition();
    r.shots=[];
  }
  if(age>=counterDuration+joinDuration){
    recruit();
    // 1.58 (사용자 지시): 최종 동료 선택 화면 없앰 → 바로 다음 단계, 시작할 때 동료 아이템 1개
    if(r.area===5){resetBombEffects();r.stage=rescueStage+1;wave();giftBomb();finalCompanionGift(r);}
    else{advanceArea();giftBomb();}
  }
}
function rescueWingPosition(){
  const e=run.escort;
  const t=clamp((run.clock-e.launched)/crystalBreakDuration,0,1),ease=t*t*(3-2*t);
  const x=clamp(run.x+e.wingSide*42,22,W-22);
  return {x:e.x+(x-e.x)*ease,y:e.y+(run.y+3-e.y)*ease};
}
function retryRescue(){
  run.rescueMistakes.add(run.area);
  resetBombEffects();resetFormationCombat();release();state='rescueRetry';
  hud();
  show('구출을 다시 시도해요',rescueInstruction,'구출 다시 도전');
}
function visibleItemCount(){
  if(run.escort)return Math.min(run.escorts.length,1);
  const wingCount=run.support>0?run.wings.length:0; // 1.49: 지원 동료와 합쳐 화면에 최대 2명
  return Math.min(run.escorts.length,Math.max(0,2-wingCount));
}
function wingX(i=0){
  const side=run.wings.length===2?(i===0?-1:1):run.escorts.length?1:(run.x>W*.7?-1:1);
  return clamp(run.x+side*36,13,W-13);
}
function itemCompanionX(i){
  return clamp(run.x+(i===0?-36:36),13,W-13);
}
function itemCompanionY(x){
  const overlapsWing=run.support>0&&!run.escort&&run.wings.some((_,i)=>Math.abs(wingX(i)-x)<29);
  return run.y+3+(overlapsWing?-34:0);
}
function resetItemCompanions(){
  Object.assign(run,{escorts:[],escortOrder:[],escortShots:[],escortHealth:[],escortContacts:[],friendship:0,nextSpecial:null,lastSpecial:-1,special:null,specialNotice:0});
  run.drops=run.drops.filter(d=>d.type!=='companion');
}
function snapshotItemCompanions(source=run){
  const {escorts,escortOrder,escortShots,escortHealth,friendship,nextSpecial,lastSpecial,wings,wingShots,support,
    shield,invincible,special,specialNotice,companionGlow,bolt,comet,cometShot,preview}=source;
  return {escorts:[...escorts],escortOrder:[...escortOrder],escortShots:[...escortShots],escortHealth:[...escortHealth],
    escortContacts:escorts.map(()=>new Set()),friendship,nextSpecial,lastSpecial,wings:[...wings],wingShots:[...wingShots],support,
    shield,invincible,special:snapshotSpecial(special),specialNotice,companionGlow,bolt,comet,cometShot,preview};
}
function snapshotSpecial(special){
  return special&&{...special,bossDamage:new Map(special.bossDamage)};
}
function dropCompanion(target){
  const r=run;
  if(!r.team.length||r.drops.some(d=>d.type==='companion')||Math.random()>=companionDropChance())return;
  const available=r.team.filter(id=>!r.escorts.includes(id)&&!(r.support>0&&r.wings.includes(id)));
  const pool=available.length?available:r.team;
  r.drops.push({x:target.x,y:target.y,type:'companion',id:pool[Math.floor(Math.random()*pool.length)]});
}
function removeItemCompanion(slot){
  const r=run,id=r.escorts[slot];
  r.escortOrder=r.escortOrder.filter(member=>member!==id);
  if(r.nextSpecial===id)r.nextSpecial=r.escorts[slot+1]??(slot>0?r.escorts[0]:null);
  r.escorts.splice(slot,1);
  r.escortShots.splice(slot,1);
  r.escortHealth.splice(slot,1);
  r.escortContacts.splice(slot,1);
}
function collectCompanion(id){
  const r=run,friend=companions[id];
  combatSound('pickup');
  r.invincible=Math.max(r.invincible,3);
  r.companionGlow=3;
  let message=friend.name+' 동행!';
  const slot=r.escorts.indexOf(id);
  const wing=r.wings.indexOf(id);
  const wingsFull=r.support>0&&!r.escort&&r.wings.length>=2; // 1.49: 지원 동료 2명이면 3번째 대신 보호막
  if(slot!==-1||(r.support>0&&wing!==-1)||wingsFull){
    if(slot!==-1)r.escortHealth[slot]=escortBlocks;
    message=r.shield>=shieldMax?'+300':'보호막 +'+shieldGain+'초';
    gainShield(r);
    addScore(300);
  }else{
    const itemOrder=r.escortOrder.filter(member=>r.escorts.includes(member)); // 1.44b: 6초 지원 동료는 칸 계산에서 뺌
    if(itemOrder.length>=2){
      const oldest=itemOrder[0],itemSlot=r.escorts.indexOf(oldest);
      if(itemSlot!==-1){
        const x=itemCompanionX(itemSlot);
        burst(x,itemCompanionY(x),0,0,companions[oldest].color,'hit');
        removeItemCompanion(itemSlot);
      }else{
        const wingSlot=r.wings.indexOf(oldest);
        burst(wingX(wingSlot),r.y+3,0,0,companions[oldest].color,'hit');
        r.wings.splice(wingSlot,1);
        r.wingShots.splice(wingSlot,1);
        r.escortOrder.shift();
      }
      message=companions[oldest].name+' → '+friend.name+' 교대!';
    }
    r.escortShots.push(r.escorts.length*.24);
    if(r.nextSpecial===null)r.nextSpecial=id;
    r.escorts.push(id);
    r.escortOrder.push(id);
    r.escortHealth.push(escortBlocks);
    r.escortContacts.push(new Set());
  }
  itemPickup(message,friend.color);
}
function hitItemCompanions(){
  const r=run;
  const bodies=[...r.enemies,r.boss,r.satellite].filter(unit=>unit&&!unit.dead&&unit.hp>0);
  for(let i=visibleItemCount()-1;i>=0;i--){
    const x=itemCompanionX(i),y=itemCompanionY(x);
    const touches=unit=>(unit.x-x)**2+(unit.y-y)**2<=14**2;
    const contacts=new Set(bodies.filter(touches));
    // 1.44b: 맞은 동료는 잠깐(보스전 1.5초, 평소 1초) 무적 → 난사에도 바로 사라지지 않음
    r.escortSafe=r.escortSafe||{};
    if(r.clock<(r.escortSafe[r.escorts[i]]||0)){r.escortContacts[i]=contacts;continue;}
    let hits=0;
    for(const unit of contacts){
      if(hits>=r.escortHealth[i])break;
      if(r.escortContacts[i].has(unit))continue;
      hits++;
      if(unit.phase==='dive'){unit.phase='return';unit.time=0;}
    }
    r.escortContacts[i]=contacts;
    for(const bullet of r.bullets){
      if(hits>=r.escortHealth[i])break;
      if(!bullet.dead&&touches(bullet)){bullet.dead=true;hits++;}
    }
    if(!hits)continue;
    hits=1;r.escortSafe[r.escorts[i]]=r.clock+(r.boss?1.5:1);
    r.escortHealth[i]-=hits;
    const id=r.escorts[i],friend=companions[id];
    burst(x,y,0,0,'#fff0b9','hit');
    combatSound('escortBlock');
    if(r.escortHealth[i]>0)continue;
    removeItemCompanion(i);
    r.pickup={text:friend.name+' 귀환…',color:friend.color,time:1.2};
  }
}
function wingCadence(friend,count){
  return (friend.cadence||.48)+(count===2?.12:0);
}
function wingSupport(dt){
  const r=run;
  const active=!r.escort&&(r.boss?r.boss.open&&r.boss.hp>0:r.enemies.length>0);
  const boosted=active&&r.support>0;
  if(boosted){
    r.support=Math.max(0,r.support-dt);
    for(const [i,id] of r.wings.entries()){
      r.wingShots[i]-=dt;
      if(r.wingShots[i]>0)continue;
      const friend=companions[id];
      r.wingShots[i]=wingCadence(friend,r.wings.length);
      const joined=r.joinVolleys>0;
      launch(friend,wingX(i),r.y-10,joined?{...friend.shotOptions,joined:true}:friend.shotOptions);
      if(joined)r.joinVolleys--;
    }
    if(r.support===0){
      r.wings=[];r.wingShots=[];
      r.escortOrder=r.escortOrder.filter(id=>r.escorts.includes(id));
    }
  }
  if(r.escort?.result)return;
  for(const [i,id] of r.escorts.slice(0,visibleItemCount()).entries()){
    r.escortShots[i]-=dt;
    if(r.escortShots[i]>0)continue;
    const friend=companions[id];
    r.escortShots[i]=wingCadence(friend,r.escorts.length);
    const x=itemCompanionX(i);
    launch(friend,x,itemCompanionY(x)-13,friend.shotOptions);
  }
}
function chargeFriendship(){
  const r=run;
  if(r.escorts.length)r.friendship=Math.min(friendshipGoal,r.friendship+1);
}
function updateFriendship(dt){
  const r=run;
  if(r.specialNotice>0)r.specialNotice=Math.max(0,r.specialNotice-dt);
  if(r.special){
    r.special.time-=dt;
    if(r.special.time<=0)r.special=null;
  }
  const count=visibleItemCount();
  if(!r.special&&count&&r.friendship===friendshipGoal&&!r.escort?.result){
    const i=Math.max(0,r.escorts.slice(0,count).indexOf(r.nextSpecial));
    const id=r.escorts[i];
    r.nextSpecial=r.escorts[(i+1)%r.escorts.length];
    r.friendship=0;r.lastSpecial=id;r.specialNotice=.7;r.specialFlash=.25;
    r.special={id,time:specialDurations[id],next:0,volleys:0,bossDamage:new Map()};
    soundLayers(specialSounds[id]);
  }
  const counter=r.escort?.result==='counter'?r.escort.special:null;
  const special=counter||r.special;
  if(!special||r.escort?.result==='join')return;
  special.next-=dt;
  if(special.next>0)return;
  const {id}=special;
  const {x,y}=counter?rescueWingPosition():r;
  const damage=counter?3:undefined;
  if(id===0&&(counter||special.volleys<2)){
    if(r.shots.length+15>maxShots)r.shots.splice(0,r.shots.length+15-maxShots);
    special.next=counter?.28:.24;special.volleys++;
    launch(fanStyle,x,y-22,{special,damage});
  }else if(id===1&&r.shots.length<maxShots){
    special.next=counter?.09:.15;
    r.shots.push({x,y:y-22,style:companions[1],ray:true,special,damage:(counter?4:2)*areaHp()});
  }else if(id===2&&counter){ // 1.44: 블루도 합동 반격 때 쏘기(전에는 빛만 두르고 안 쏨)
    special.next=.09;
    launch(companions[2],x,y-20,{special,damage});
  }else if(id===3&&counter){
    special.next=.07;
    launch(companions[3],x,y-20,{special,damage,homing:true});
  }else if(id===4){
    special.next=counter?.085:.14;
    launch(crossStyle,x,y-20,{special,damage});
  }
}
function bossShotDamage(shot,boss){
  const damage=shot.damage||1;
  if(!shot.special)return damage;
  const totals=shot.special.bossDamage;
  const used=totals.get(boss)||0;
  const allowed=Math.min(damage,boss.hp,Math.max(0,boss.maxHp*.08-used));
  totals.set(boss,used+allowed);
  return allowed;
}
function beginEnding(){
  resetBombEffects();
  release();state='ending';run.ending=0;
  syncSound();
  get('overlay').hidden=true;
}
function updateVictory(dt){
  const r=run,b=r.boss;
  r.flash=Math.max(0,r.flash-dt);
  r.sparks=r.sparks.filter(s=>(s.t-=dt)>0);
  b.victoryTime+=dt;
  while(b.victoryIndex<victoryBursts.length){
    const [at,x,y]=victoryBursts[b.victoryIndex];
    if(b.victoryTime<at)break;
    b.victoryIndex++;
    const final=b.victoryIndex===victoryBursts.length;
    burst(b.x+x,b.y+y,2,0,final?'#fff0ad':'#ffbb76',final?'heavy':'normal');
    combatSound(final?'boss':'kill');
    r.flash=.13;
  }
  if(b.victoryTime>=victoryDuration)beginEnding();
}
// 1.42 손맛(히트스톱·흔들림): 0 꺼짐 · 1 약 · 2 중 · 3 강. 시험판에서는 window.moonSetFeel(n)로 바꿈.
const feelPresets=[
  {small:0,smallShake:0,big:.05,bigShake:3},
  {small:.025,smallShake:1.5,big:.045,bigShake:3},
  {small:.035,smallShake:2.5,big:.06,bigShake:4.5},
  {small:.05,smallShake:4,big:.08,bigShake:6}
];
let feelLevel=2;
if(window.MOON_FEEL_TEST)window.moonSetFeel=level=>{feelLevel=clamp(level|0,0,3);};
function killFeel(r,big){
  if(reducedMotion.matches)return;
  const p=feelPresets[feelLevel];
  const hold=big?p.big:p.small,shake=big?p.bigShake:p.smallShake;
  // 여러 마리가 연달아 터져도 느려지지 않게: 작은 멈춤은 0.14초에 한 번만
  if(hold&&(big||!(r.clock-(r.lastKillStop??-9)<.14))){
    r.hitStop=Math.max(r.hitStop||0,hold);
    r.lastKillStop=r.clock;
  }
  if(shake){
    r.killShakePx=r.enemyKillShake>0?Math.max(r.killShakePx||0,shake):shake;
    r.enemyKillShake=enemyKillShakeDuration;
  }
}
function impact(hold,strength,flash=0){
  if(!reducedMotion.matches){
    run.hitStop=Math.max(run.hitStop||0,hold);
    run.heavyShake=.22;run.shakeStrength=strength;
    if(flash)run.bossFlash=flash;
  }
}
function canHomeOn(r,s,target){
  if(!target||target.dead||target.hp<=0||target.y>=s.y||entryGuarded(target))return false;
  if(target===r.boss)return target.open;
  if(target===r.satellite)return r.boss?.hp>0;
  if(target.y<=0||(target.phase==='breakthrough'&&!target.entered))return false;
  if(target.phase==='extra'&&(target.kind==='leader'||target.kind==='rear')){
    return target.shieldHp>0||target.open;
  }
  return true;
}
function playerHitFeedback(target,x=target.x,y=target.y,color){
  const enemy=target!==run.boss&&target!==run.satellite;
  if(enemy)target.weaponFlashUntil=run.clock+enemyHitFlashDuration;
  else target.hitFlashUntil=run.clock+hitFlashDuration;
  combatSound('hit');
  burst(x,y,0,0,color,enemy?'enemyHit':'hit');
}
function normalWeaponTarget(r,e){
  if(e===r.boss||e===r.satellite||e.dead||e.hp<=0||e.y<=0)return false;
  if(e.phase==='breakthrough')return e.entered;
  if(e.phase==='extra')return e.kind==='descending'||e.kind==='cross';
  return e.phase==='formation'||e.phase==='warning'||e.phase==='dive'||e.phase==='return'||e.phase==='intruder'||e.phase==='shadowMinion';
}
function enemyContactTime(s,e,radiusX=13,halfY=13){
  const halfX=radiusX+shotHalfWidth(s);
  const dx=s.x-s.prevX,dy=s.y-s.prevY;
  const left=e.x-halfX,right=e.x+halfX,top=e.y-halfY,bottom=e.y+halfY;
  if((!dx&&(s.prevX<left||s.prevX>right))||(!dy&&(s.prevY<top||s.prevY>bottom)))return Infinity;
  const enterX=dx?((dx>0?left:right)-s.prevX)/dx:-Infinity;
  const exitX=dx?((dx>0?right:left)-s.prevX)/dx:Infinity;
  const enterY=dy?((dy>0?top:bottom)-s.prevY)/dy:-Infinity;
  const exitY=dy?((dy>0?bottom:top)-s.prevY)/dy:Infinity;
  const enter=Math.max(0,enterX,enterY);
  return enter<=Math.min(1,exitX,exitY)?enter:Infinity;
}
let lastHookPop=-Infinity;
function playerWeaponImpact(r,s,target){
  const contact=enemyContactTime(s,target);
  const t=Number.isFinite(contact)?contact:1;
  const x=s.prevX+(s.x-s.prevX)*t,y=s.prevY+(s.y-s.prevY)*t;
  if(s.weaponImpact==='hook'){
    burst(x,y,0,0,s.style.color,'hook');
    const now=audioContext?.currentTime;
    if(audioContext?.state==='running'&&soundOn&&effectsVolume&&now-lastHookPop>=.060){
      lastHookPop=now;
      soundLayers(combatSounds.hookPop);
    }
    const splash={damage:areaHp(),style:s.style};
    let hits=0;
    for(const enemy of r.enemies){
      if(enemy===target||!normalWeaponTarget(r,enemy)||
        (enemy.x-x)**2+(enemy.y-y)**2>hookRadius**2)continue;
      hitEnemy(r,splash,enemy);
      if(++hits===2)break;
    }
  }else if(r.shots.length+2<=maxShots){
    // Each of the two single-hit lanes can release one pair.
    for(const side of [-1,1]){
      r.shots.push({x,y,vx:side*Math.sqrt(3)/2*shardSpeed,vy:-shardSpeed/2,
        remaining:shardRange,shard:true,originTarget:target,damage:areaHp(),style:s.style});
    }
  }
}
function moveShard(r,s,dt){
  const travel=Math.min(s.remaining,shardSpeed*dt);
  s.prevX=s.x;s.prevY=s.y;
  s.x+=s.vx*travel/shardSpeed;s.y+=s.vy*travel/shardSpeed;
  s.remaining-=travel;
  let target,first=Infinity;
  for(const enemy of r.enemies){
    if(enemy===s.originTarget||!normalWeaponTarget(r,enemy))continue;
    const contact=enemyContactTime(s,enemy);
    if(contact<first){first=contact;target=enemy;}
  }
  if(target)hitEnemy(r,s,target);
  else if(s.remaining<=0)s.dead=true;
}
function hitEnemy(r,s,target){
  if(target.dead||(entryGuarded(target)&&!s.bomb))return; // 1.50: 등장 1초 무적(폭탄만 맞음)
  s.dead=true;
  if(target.phase==='shadowMinion'){
    target.hp-=s.damage||1;
    if(target.hp>0){
      if(!s.bomb)playerHitFeedback(target,target.x,target.y,s.style?.color);
    }else{
      target.dead=true;
      burst(target.x,target.y,1,0,'#c8abef','enemyKill');
    }
    return;
  }
  if(target.phase==='escort'){
    target.hp-=s.damage||1;
    if(target.hp>0){if(!s.bomb)playerHitFeedback(target,target.x,target.y,s.style?.color);return;}
    if(!r.escort.result)r.escort.returns.push({slot:target.slot,at:r.clock+mothReturnDelay/[1,1.15,1.4][r.mode]});
  }
  if(target.phase==='extra'){
    if(target.shieldHp>0){
      target.shieldHp=s.bomb?0:target.shieldHp-1;
      if(s.bomb)target.whiteFrames=2;
      else{
        target.weaponFlashUntil=r.clock+enemyHitFlashDuration;
        burst(target.x,target.y,0,0,s.style?.color,'enemyHit');
      }
      if(target.shieldHp===0){
        addScore(50);
        if(s.bomb)s.points=50;
        else{combatSound('shieldBreak');burst(target.x,target.y,1,50,'#9aaeea','shield');}
      }else{
        combatSound('block');burst(target.x,target.y,0,0,'#bdc8ff');
      }
      if(!s.bomb)return;
    }
    const blocked=!s.bomb&&(target.kind==='leader'||target.kind==='rear')&&!target.open;
    if(blocked){
      if(!target.hitUntil||target.hitUntil<r.clock){
        target.hitUntil=r.clock+.15;combatSound('block');burst(target.x,target.y,0,0,'#bdc8ff');
      }
      return;
    }
    target.hp-=s.damage||1;target.hitUntil=r.clock+.13;
    if(target.hp>0){if(!s.bomb)playerHitFeedback(target,target.x,target.y,s.style?.color);return;}
    const lastRear=target.kind==='rear'&&!r.enemies.some(e=>e!==target&&!e.dead&&e.kind==='rear');
    if((target.kind==='leader'||lastRear)&&!r.extra.broken){
      r.extra.broken=true;
      if(r.area===4)r.combat.shieldRush=r.clock;
      for(const plate of r.enemies.filter(e=>e.shieldHp>0)){
        plate.shieldHp=0;
        if(!s.bomb)burst(plate.x,plate.y,1,0,'#9aaeea','shield');
      }
      r.pickup={text:'방패 편대 해제!',color:'#ffe9a6',time:1.1};
    }
  }
  if(target.phase==='breakthrough'){
    target.hp-=s.damage||1;target.hitUntil=r.clock+.12;
    if(target.hp>0){if(!s.bomb)playerHitFeedback(target,target.x,target.y,s.style?.color);return;}
  }
  if(target.phase==='formation'||target.phase==='warning'||target.phase==='dive'||target.phase==='return'||target.phase==='intruder'){
    target.hp=(target.hp??1)-(s.damage||1);
    if(target.hp>0){if(!s.bomb)playerHitFeedback(target,target.x,target.y,s.style?.color);return;}
  }
  target.dead=true;
  if(target.phase!=='escort')chargeFriendship();
  const heavy=target.kind==='leader'||target.big; // 1.52: 큰별은 크게 터짐
  const swell=!heavy||target.big;
  if(!s.bomb){
    killFeel(r,heavy||target.tough||target.splitter||target.commander||target.big);
    if(heavy)combatSound('stagger');
    combatSound('kill',false,heavy);
    if(swell&&!reducedMotion.matches){
      target.whiteFrames=feelLevel>=2?2:1;
      r.hitGhosts.push(target);
    }
  }
  const diving=target.phase==='dive';
  const points=target.counterFoe?counterFoeScore:target.phase==='escort'?20:diving?180:100;
  addScore(points);
  const color=diving?'#ffac99':enemyArt(target)===enemiesArt.gold?'#ffcf89':
    target.phase==='escort'?'#b5d8ff':'#c8abef';
  if(s.bomb){s.points=(s.points??0)+points;}
  else{
    burst(target.x,target.y,1,0,color,heavy||target.tough?'bigEnemyKill':'enemyKill');
    if(target.big){burst(target.x,target.y,1,0,'#fff2b4','heavy');impact(.05,7,.12);} // 1.53: 큰별은 크게 펑
    if(r.scorePopups.length>=maxBursts)r.scorePopups.shift();
    r.scorePopups.push({x:target.x,y:target.y,points,t:scorePopupDuration,heavy});
  }
  if(!s.bomb)difficultyKillEffects(target);
  if(target.big)burstStar(r,target); // 1.52: 큰별 터지기
  if(target.phase==='intruder'&&!target.small)return; // 작은 별은 처치 수에 넣어 아이템이 그대로 나옴
  r.defeated++;
  const dropPosition=s.bomb?{x:clamp(target.x,22,W-22),y:clamp(target.y,0,r.y-22)}:target;
  if(!r.escort){
    dropCompanion(dropPosition);
    // 1.45: 폭탄은 처음 1개 + 동료 구출 선물로만 (적이 떨어뜨리는 폭탄 없앰, 사용자 지시)
  }
  if(!r.escort&&!r.breakthrough&&!r.extra&&dropMilestones.includes(r.defeated)){
    const type=r.defeated!==8?'star':r.stage===1
      ? (r.area%2===1?'preview':'bolt') : 'comet';
    r.drops.push({x:dropPosition.x,y:dropPosition.y,type});
  }
}
function hitSatellite(r,side,damage,color){
  side.hp=Math.max(0,side.hp-damage);
  if(!side.hp){
    addScore(450);chargeFriendship();combatSound('stagger');burst(side.x,side.y,2,450,'#b9d8ff');impact(.045,8);
    r.bullets=r.bullets.filter(b=>!b.side);
    r.pickup={text:'위성 격파 · 핵 개방 연장',color:'#ffe49a',time:1.25};
  }else playerHitFeedback(side,side.x,side.y,color);
}
function finalCompanionGift(r){
  if(!r.team.length)return;
  const available=r.team.filter(id=>!r.escorts.includes(id));
  const pool=available.length?available:r.team;
  r.drops.push({x:W/2,y:70,type:'companion',id:pool[Math.floor(Math.random()*pool.length)],fall:.75});
}
function bossGifts(r,boss){ // 1.49: 보스전 중간 선물 — 체력 2/3에 동료, 1/3에 방패(기존 아이템과 별도)
  if(boss.hp<=0)return;
  if(!boss.giftFriend&&boss.hp<=boss.maxHp*2/3){
    boss.giftFriend=true;
    if(r.team.length&&!r.drops.some(d=>d.type==='companion')){
      const available=r.team.filter(id=>!r.escorts.includes(id)&&!(r.support>0&&r.wings.includes(id)));
      const pool=available.length?available:r.team;
      r.drops.push({x:boss.x,y:boss.y+30,type:'companion',id:pool[Math.floor(Math.random()*pool.length)]});
    }
  }
  if(!boss.giftShield&&boss.hp<=boss.maxHp/3){
    boss.giftShield=true;
    r.drops.push({x:boss.x,y:boss.y+30,type:'shield'});
  }
}
function hitBoss(r,boss,damage,x,y){
  const previousHp=boss.hp;
  boss.hp=Math.max(0,boss.hp-damage);
  if(r.area===5&&boss.phase2At===undefined&&boss.hp<=boss.maxHp/2){
    boss.hp=boss.maxHp/2;boss.open=false;boss.phase2At=r.clock;
    musicSilenceUntil=performance.now()+100;syncBattleTone();
    r.pickup={text:'포대 전개!',color:'#ffc58c',time:1.2};
  }
  if(r.area===3&&!boss.shadowPhase&&boss.hp<=boss.maxHp/2){
    boss.hp=Math.ceil(boss.maxHp/2);
    boss.open=false;
    boss.shadowPhase={started:r.clock,warning:true};
  }
  if(boss.hp>0&&Math.ceil(previousHp/boss.maxHp*4)>Math.ceil(boss.hp/boss.maxHp*4)){
    impact(.035,7);
    combatSound('stagger');
    burst(boss.x,boss.y,2,0,'#dfc2ff','heavy');
  }
  bossGifts(r,boss);
  if(boss.hp===0){
    if(r.area===3){
      r.midBossCleared=true;
      r.enemies=r.enemies.filter(e=>e.phase!=='shadowMinion');
    }
    if(r.area===5){
      cleared=true;
      try{localStorage.setItem(clearKey,'1');}catch{}
    }
    addScore(750);chargeFriendship();combatSound('boss');
    musicSilenceUntil=0;syncBattleTone();impact(.055,11,.22);
    if(r.area===3)burst(boss.x,boss.y,2,750,'#e6c9ff','heavy').scale=.7;
    else burst(boss.x,boss.y,2,750,'#e6c9ff');
    r.flash=.13;
    r.bullets=[];r.waveWait=.7;
    if(r.area===5){
      vibrate([25,55,75]);
      boss.victoryTime=0;boss.victoryIndex=0;
      r.shots=[];r.drops=[];r.enemies=[];r.muzzle=0;hud();
      return true;
    }
  }else playerHitFeedback(boss,x,y,'#ffe5aa');
}
function triggerBomb(){
  if(!canUseBomb())return;
  run.bombPending=true;
  syncBombButton();
}
function useBomb(r){
  r.bombPending=false;
  r.bombs--;
  r.invincible=Math.max(r.invincible,2);
  const clearedBullets=r.bullets.filter(b=>!b.dead&&b.x>=0&&b.x<=W&&b.y>=0&&b.y<=H);
  r.bullets=[];
  const distance=enemy=>Math.hypot(enemy.x-r.x,enemy.y-r.y);
  const targets=r.enemies.filter(e=>!e.dead&&e.x>=-10&&e.x<=W+10&&e.y>=-10&&e.y<=H+10);
  const bursts=targets.map(enemy=>{
    const shot={bomb:true,damage:bombDamage,style:{color:itemColors.bomb}};
    hitEnemy(r,shot,enemy);
    return {x:clamp(enemy.x,4,W-4),y:clamp(enemy.y,4,H-4),distance:distance(enemy),points:shot.points??0};
  }).sort((a,b)=>a.distance-b.distance);
  bursts.forEach((blast,i)=>{blast.at=r.bombAge+i*.025;});
  r.bombBursts.push(...bursts);
  r.bombBursts.sort((a,b)=>a.at-b.at);
  const side=r.satellite,boss=r.boss;
  if(side?.hp>0)hitSatellite(r,side,side.maxHp*bombBossRate,itemColors.bomb);
  const victory=boss?.hp>0&&boss.open&&hitBoss(r,boss,boss.maxHp*bombBossRate,boss.x,boss.y);
  r.bombTime=bombDuration;
  r.bombRain=reducedMotion.matches?[]:makeBombRain(bursts,clearedBullets);
  impact(.085,0);
  combatSound('bomb');
  syncBombButton();
  return victory;
}
function advanceBomb(dt){
  if(!run.bombBursts?.length)return;
  run.bombAge+=dt;
  let sounded=false;
  while(run.bombBursts[0]?.at<=run.bombAge){
    const {x,y,points}=run.bombBursts.shift();
    burst(x,y,1,points,itemColors.bomb,'bomb');
    sounded=true;
  }
  if(sounded)combatSound('kill');
}
function rearSwapAt(side){
  return side===run.layouts[1].side?1.95:2.35;
}
function stairSide(){
  const side=run.layouts[1].side;
  return Math.floor(Math.max(0,run.clock-.8)/.72)%2?-side:side;
}
function formationPosition(e,speed,activeWing){
  const r=run;
  let x=e.baseX+Math.sin(r.clock*1.7*speed)*48; // 1.45: 편대 흔들림 크게(40→48, 위아래 6→10)
  let y=e.baseY+Math.sin(r.clock*2+e.row)*10;
  if(r.area===1&&r.stage===1){
    x=e.baseX+Math.sin(r.clock*1.7)*26+Math.sign(e.lane)*15;
  }else if(r.area===1&&r.stage===2&&r.clock>=.8){
    const step=(Math.max(0,r.clock-.8)/.72)%1;
    if(Math.sign(e.lane)===stairSide())y+=18*clamp(step*5,0,1);
    else if(e.lane&&r.clock>=1.52)y+=18*(1-clamp(step*5,0,1));
  }else if(r.area===1&&r.stage===3&&Math.abs(e.lane)===2&&e.row<2){
    const swap=clamp((r.clock-rearSwapAt(Math.sign(e.lane)))/.38,0,1);
    y+=(e.row?-48:48)*swap;
  }
  if(e.wing){
    const turn=r.combat.wingTurnAt;
    const age=turn===undefined?r.clock-(2.2*enemyFireInterval-combatWarning):r.clock-turn;
    const shift=24*clamp(age/.28,0,1);
    y=clamp(y+(e.wing===activeWing?shift-16:turn===undefined?-16:8-shift),42,239);
  }
  return {x,y};
}
function meteorLane(index){
  const layout=run.layouts[3];
  return (2+layout.variant+layout.side*(index+1)+5)%5;
}
function releaseMeteor(speed){
  const r=run,m=r.combat.meteor;
  if(!m||m.index>=3||r.clock<m.at)return;
  if(m.reserved&&r.enemies.length){
    addBullet({x:36+72*meteorLane(m.index),y:28,vx:0,vy:210*speed,meteor:true});
  }
  m.index++;m.at+=meteorSpacing;m.reserved=false;
}
function formationAttack(speed){
  const r=run,f=r.combat;
  if(r.enemyTimer>0)return;
  const firing=r.enemies.filter(e=>!entryGuarded(e)&&(e.phase==='formation'||(r.boss?.hp>0&&e.phase==='breakthrough'))&&
    e.x>=14&&e.x<=W-14&&e.y>32&&e.y<H);
  if(!firing.length)return;
  const pair=r.area===2&&r.stage===2&&!f.crossfireDone;
  if(pair&&r.clock<Math.max(f.crossfire?.at??0,r.warningRestart)+combatWarning)return;
  let preferred=[];
  if(r.area===1&&r.stage===2){
    preferred=firing.filter(e=>Math.sign(e.lane)===stairSide());
  }else if(pair){
    const side=f.crossfire?-f.crossfire.side:r.layouts[2].side;
    preferred=firing.filter(e=>Math.sign(e.x-W/2)===side);
  }else if((r.volleyCount+1)%3===0){
    preferred=firing.filter(e=>e.commander);
  }
  const shooters=preferred.length?preferred:firing;
  const e=shooters[Math.floor(Math.random()*shooters.length)];
  r.enemyTimer=enemyFireInterval*(e.entry?1.3:1)*
    Math.max(r.mode===2?.65:.51,1.13-Math.max(0,r.area-2)*.055-pressure[r.mode].interval)*
    (r.mode?.9:1); // 1.40: 보통·어려움은 조준탄을 10% 더 자주
  const vy=210*speed;
  const target=pair&&f.crossfire&&preferred.length?f.crossfire:r;
  const vx=r.level>=2?clamp((target.x-e.x)*vy/(target.y-e.y),-170,170):0;
  if(pair){
    if(f.crossfire){f.crossfireDone=true;f.crossfire=null;}
    else f.crossfire={x:r.x,y:r.y,side:Math.sign(e.x-W/2)||r.layouts[2].side,at:r.clock};
  }
  const m=f.meteor;
  if(m&&m.index<3&&!m.reserved&&r.clock>=m.at-meteorWarning&&r.clock<=m.at){
    // Reserve one ordinary projectile. The rest of the scaled volley still fires on this turn.
    let first=true;
    fireVolley(e.x,e.y+10,vx,vy,straightVolley,false,false,true,bullet=>{
      if(first){m.reserved=true;first=false;}
      else addBullet(bullet);
    });
  }else fireFormationVolley(e.x,e.y+10,vx,vy,straightVolley);
  // 1.40: 어려움은 세 번에 한 번 다른 적이 느린 5갈래 부채꼴 탄을 함께 쏨
  if(r.mode===2&&r.volleyCount%3===0&&firing.length>1){
    const other=firing.filter(x=>x!==e)[Math.floor(Math.random()*(firing.length-1))];
    const aim=Math.atan2(r.x-other.x,Math.max(30,r.y-other.y)),fan=150*speed/enemyBulletSpeed*.85;
    for(const offset of [-.5,-.25,0,.25,.5])
      addBullet({x:other.x,y:other.y+10,vx:Math.sin(aim+offset)*fan,vy:Math.cos(aim+offset)*fan});
  }
}
function update(dt){
  const r=run;
  r.invincible=Math.max(0,r.invincible-dt);
  if(r.companionGlow>0)r.companionGlow=Math.max(0,r.companionGlow-dt);
  if(r.boss?.victoryTime!==undefined){updateVictory(dt);return;}
  if(dragTarget){
    r.x=dragTarget.x;
    r.y=dragTarget.y;
    dragTarget=null;
  }
  r.clock+=dt;
  r.flash=Math.max(0,r.flash-dt);
  r.muzzle=Math.max(0,r.muzzle-dt);
  const held = new Set([...keys].map(key=>moveKeys.get(key)));
  const dx=Number(held.has('right'))-Number(held.has('left'));
  const dy=Number(held.has('down'))-Number(held.has('up'));
  const step=345*dt/(Math.hypot(dx,dy)||1);
  r.x=clamp(r.x+dx*step,22,W-22);
  r.y=clamp(r.y+dy*step,minY,maxY);
  r.bolt=Math.max(0,r.bolt-dt);r.comet=Math.max(0,r.comet-dt);
  if(r.shield>0){r.shield=Math.max(0,r.shield-dt);if(!r.shield)r.shieldBreakAt=r.clock;} // 1.49: 보호막은 시간제
  r.preview=Math.max(0,r.preview-dt);
  updateFriendship(dt);
  if(r.pickup)r.pickup.time-=dt;
  r.cometShot-=dt;
  const firingAllowed=!r.escort?.result||r.escort.result==='counter';
  if(r.comet>0&&r.cometShot<=0&&firingAllowed){
    r.cometShot=1.1;
    launch(companions[1],r.x,r.y-24,{homing:true});
  }
  r.fireTimer-=dt;
  const joinVolley=r.joinVolleys>0&&!r.escort&&r.support>0&&
    (r.boss?r.boss.open&&r.boss.hp>0:r.enemies.length>0)&&r.wingShots.some(time=>time<=dt);
  if((r.fireTimer<=0||joinVolley)&&firingAllowed){
    const power=r.preview>0?maxPower:r.power;
    const weapon=weapons[power];
    const mint=r.special?.id===3?r.special:null;
    const interval=r.bolt>0?.095:weapon.lanes.length===1?.24:.21;
    const nextShot=mint?interval/2+Math.max(-dt,Math.min(0,r.fireTimer)):interval;
    // Move an upcoming volley onto the support shot, keeping its scheduled interval.
    r.fireTimer=nextShot+Math.max(0,r.fireTimer);
    r.muzzle=muzzleDuration;
    r.muzzleWeapon=weapon;
    const damage=weaponDamage[power]??1;
    const extraShot=mint&&++mint.volleys%2===0;
    const weaponImpact=power===4?'hook':power===7?'stardust':null;
    launch(weapon,r.x,r.y-20,{player:true,damage:damage*(1+r.mode*.20),special:extraShot?mint:null,weaponImpact});
    shotSound(power,r.bolt>0);
  }
  const speed=1+Math.min(8,Math.max(0,r.area-2))*.075+pressure[r.mode].speed;
  updateIntruders();
  const exposedByRow=[];
  const shield=r.extra?.kind==='shield'?shieldPhase():null;
  if(shield&&!r.extra.broken){
    for(const e of r.enemies){
      if(e.kind!=='rear'||e.dead)continue;
      const exposed=exposedByRow[e.row];
      if(!exposed||shield.side*(e.slot-exposed.slot)>0)exposedByRow[e.row]=e;
    }
  }
  updateEntryGuard(r,dt);
  const activeWing=breakthroughWing();
  for(const e of r.enemies){
    if(e.phase==='escort')continue;
    if(e.phase==='shadowMinion'){
      const age=r.clock-e.started;
      e.x=W/2+e.side*(75+Math.sin(age*2)*28);
      e.y=154+Math.min(age*92,90)+Math.sin(age*3)*9;
      if(age>=.8&&!e.fired){
        e.fired=true;
        const vy=145*speed;
        fireAimedShots(e.x,e.y+11,clamp((r.x-e.x)*vy/Math.max(20,r.y-e.y),-120,120),vy,[0]);
      }
      continue;
    }
    if(e.phase==='intruder'){moveIntruder(e,dt);continue;}
    if(e.phase==='breakthrough'){moveBreakthrough(e);continue;}
    if(e.phase==='extra'){moveExtra(e,exposedByRow,shield);continue;}
    e.time+=dt;
    const {x:fx,y:fy}=formationPosition(e,speed,activeWing);
    if(e.entry){
      const {route,fromX,fromY,delay,duration}=e.entry;
      const t=clamp((e.time-delay)/duration,0,1);
      if(t<1&&entryPath(e,route,fromX,fromY,fx,fy,t))continue; // 1.50: 새 등장 패턴
      if(t<1){
        e.x=fromX+(fx-fromX)*t;
        e.y=fromY+(fy-fromY)*t;
        if(route==='s')e.y+=Math.sin(t*Math.PI*2)*43;
        if(route==='v')e.x=fromX+(fx-fromX)*t*t;
        continue;
      }
      e.entry=null;
    }
    if(e.phase==='formation'||e.phase==='warning'){
      e.x=fx;e.y=fy;
      if(e.phase==='warning'&&e.time>=.58){
        e.phase='dive';e.time=0;e.startX=e.x;e.startY=e.y;e.targetX=r.x;
      }
    }else if(e.phase==='dive'){
      const t=e.time*speed/1.52;
      e.x=e.startX+(e.targetX-e.startX)*Math.min(1,t)+Math.sin(t*Math.PI)*36;
      e.y=e.startY+(H+22-e.startY)*t;
      if(t>=1){e.phase='return';e.time=0;}
    }else{
      e.x=fx;e.y=-20+(fy+20)*Math.min(1,e.time/.55);
      if(e.time>=.55)e.phase='formation';
    }
  }
  r.enemyTimer-=dt;r.diveTimer-=dt;
  bossAttack(dt,speed);
  satelliteAttack(speed);
  bossReinforcements();
  if(r.breakthrough)breakthroughAttack(speed);
  else extraAttack(speed);
  moveRescueMoths(speed);
  wingSupport(dt);
  if(!r.breakthrough)formationAttack(speed);
  releaseMeteor(speed);
  const formation=r.enemies.filter(e=>e.phase==='formation'&&!e.big&&e.y>0&&!e.entry&&!entryGuarded(e));
  // 1.40 돌격대: 쉬움은 그대로(2구역부터 1마리), 보통은 1구역부터 조금 더 자주 1마리, 어려움은 자주 2~3마리가 한꺼번에
  const diveFromArea=1; // 1.44: 쉬움도 1구역부터 돌진
  if(r.diveTimer<=0&&r.area>=diveFromArea&&formation.length&&!r.enemies.some(e=>e.phase==='warning'||e.phase==='dive')){
    r.diveTimer=r.mode===2?Math.max(1.5,2.6-(r.area-1)*.2):r.mode===1?Math.max(1.8,3.2-(r.area-1)*.2):Math.max(2.0,3.4-(r.area-1)*.2); // 1.44: 돌진 더 자주
    const divers=r.mode===2?Math.min(formation.length,2+Number(r.area>=3)):1;
    for(let i=0;i<divers;i++){
      const e=formation.splice(Math.floor(Math.random()*formation.length),1)[0];
      e.phase='warning';e.time=-i*.12;
    }
  }
  let bombCleared=false;
  if(r.bombPending){
    if(useBomb(r))return;
    bombCleared=r.enemies.every(e=>e.phase==='intruder'||e.dead);
  }
  for(const s of r.shots){
    if(s.shard){moveShard(r,s,dt);continue;}
    if(s.homing){
      const side=r.satellite;
      let target;
      if(s.style===companions[3]){
        let nearest=Infinity;
        for(const enemy of [side,r.boss,...r.enemies]){
          if(!canHomeOn(r,s,enemy))continue;
          const distance=(enemy.x-s.x)**2+(enemy.y-s.y)**2;
          if(distance>=nearest)continue;
          nearest=distance;
          target=enemy;
        }
      }else if(canHomeOn(r,s,side)&&Math.abs(side.x-s.x)<100)target=side;
      else if(canHomeOn(r,s,r.boss))target=r.boss;
      else target=r.enemies.find(e=>canHomeOn(r,s,e));
      s.vx=target?clamp((target.x-s.x)*4,-200,200):0;
    }
    s.prevX=s.x;s.prevY=s.y;
    if(s.ray){s.y=-30;s.dead=true;}
    else{s.age+=dt;s.x+=s.vx*dt;s.y-=(s.homing?380:565)*dt;}
    const boss=r.boss, side=r.satellite;
    const halfWidth=weaponLevels.has(s.style)&&!s.special?shotHalfWidth(s):0;
    if(side?.hp>0&&boss.hp>0&&Math.abs(s.x-side.x)<18+halfWidth&&
      (s.ray?side.y<s.prevY:Math.abs(s.y-side.y)<17)){
      hitSatellite(r,side,s.damage||1,s.style?.color);s.dead=true;
      if(!s.ray)continue;
    }
    if(boss?.hp>0&&Math.abs(s.x-boss.x)<30+halfWidth&&
      (s.ray?boss.y<s.prevY:Math.abs(s.y-boss.y)<22)){
      s.dead=true;
      const damage=boss.open?bossShotDamage(s,boss):0;
      if(damage>0){
        if(hitBoss(r,boss,damage,clamp(s.x,boss.x-29,boss.x+29),
          s.ray?boss.y+18:clamp(s.y,boss.y-21,boss.y+21)))return;
      }else if(!boss.open)combatSound('block');
      if(!s.ray)continue;
    }
    if(r.escort){
      if(!r.escort.result)resolveRescueShot(r,s);
      else if(r.escort.result==='counter'){
        // 1.38: 반격 때 몰려오는 나방도 실제로 맞아서 터지게
        for(const target of r.enemies){
          if(target.dead||!target.counterFoe||r.clock-target.born<counterFoeShield||!shotTouchesEnemy(s,target))continue;
          hitEnemy(r,s,target);
          if(!s.ray){s.dead=true;break;}
        }
      }
      continue;
    }
    if(s.ray){
      for(const target of r.enemies){
        if(shotTouchesEnemy(s,target))hitEnemy(r,s,target);
      }
    }else{
      let target=null;
      for(const enemy of r.enemies){
        if((!target||enemy.y>target.y)&&shotTouchesEnemy(s,enemy))target=enemy;
      }
      if(target){
        const weaponImpact=s.weaponImpact&&normalWeaponTarget(r,target);
        hitEnemy(r,s,target);
        if(weaponImpact)playerWeaponImpact(r,s,target);
      }
    }
  }
  r.shots=r.shots.filter(s=>!s.dead&&s.y>-20&&s.x>-20&&s.x<W+20);
  const hadEnemies=r.enemies.some(e=>e.phase!=='intruder');
  if(window.__moonStats)for(const e of r.enemies)if(e.dead&&e.hp<=0&&e.seenAt!==undefined&&e.seenWave===r.waveId)window.__moonStats.push(r.clock-e.seenAt);
  r.enemies=r.enemies.filter(e=>!e.dead);
  const formationCleared=hadEnemies&&!r.enemies.some(e=>e.phase!=='intruder');
  if(formationCleared){
    r.intruderQueue.length=0;
    if(r.breakthrough)r.bullets=[];
    else if(r.combat.meteor){
      r.combat.meteor=null;
      r.bullets=r.bullets.filter(b=>!b.meteor);
    }
  }
  if(formationCleared&&!r.escort&&!r.breakthrough&&!r.boss){
    r.squadNotice=1.1;
    r.quickClear=!bombCleared&&r.clock<r.entryEnd;
    if(r.quickClear)addScore(r.entryBonus);
  }
  for(const b of r.bullets){
    if(b.irregular)b.vx=clamp(b.vx+b.bend*dt,-270*enemyBulletSpeed,270*enemyBulletSpeed);
    b.x+=b.vx*dt;b.y+=b.vy*dt;
    if(r.special?.id===2&&(b.x-r.x)**2+(b.y-r.y)**2<friendshipRadius**2)b.dead=true;
  }
  const hit=(x,y,radius)=>Math.abs(x-r.x)<radius&&Math.abs(y-(r.y+1))<radius;
  for(const d of r.drops){
    // 1.53 (사용자 지시): 아이템마다 떨어지는 성격을 다르게(빠름·보통·느림·도망) — 뭉치지 않고 반갑고도 긴장되게
    if(d.fall===undefined){const k=Math.random(),safe=d.type==='companion'||d.type==='bomb'||d.type==='shield';
      d.fall=safe?1:k<.2?1.55:k<.65?1:k<.85?.62:d.type==='star'?'dodge':1;d.born=r.clock;d.x0=d.x;d.home=d.x;} // 동료·폭탄·보호막은 늘 보통, 도망은 무기 별만
    const dodge=d.fall==='dodge';
    d.y+=(r.enemies.length?146:335)*(dodge?.8:d.fall)*dt;
    if(dodge){
      const t=r.clock-d.born;d.x0+=0;d.x=clamp(d.x0+Math.sin(t*3.2)*26,18,W-18);
      if(Math.abs(r.x-d.x)<70&&r.y-d.y<230&&r.y>d.y){d.x0=clamp(d.x0+(d.x<r.x?-1:1)*48*dt,Math.max(18,d.home-50),Math.min(W-18,d.home+50));} // 살짝만 피함(최대 50px)
    }
    if(d.type==='companion'&&hit(d.x,d.y,22)){
      d.dead=true;
      collectCompanion(d.id);
    }
  }
  hitItemCompanions();
  if(!r.invincible&&!r.escort?.result){
    const bullet=r.bullets.find(b=>!b.dead&&hit(b.x,b.y,11));
    if(bullet||r.enemies.some(e=>(e.phase==='dive'||e.action?.kind==='charge')&&hit(e.x,e.y,19))){
      if(bullet)bullet.dead=true;
      combatSound(run.shield?'block':'hurt');
      if(r.escort)r.rescueMistakes.add(r.area);
      vibrate(r.shield?12:r.power>0?18:34);
      if(r.shield){ // 1.49: 보호막 시간 동안은 맞아도 막고 유지
        burst(r.x,r.y-2,0,0,'#8fd6ff','shield');
      }else{
        r.hurtFlash=.6; // 1.43: 맞은 티를 더 길게
        impact(0,9);
        if(r.power>0&&!(r.mode===0&&r.power===5)){r.power--;r.pickup={text:'무기 -1',color:'#ff6b8a',time:1,duration:1};} // 1.45: 깎인 걸 보여 줌 // 1.44: 쉬움은 무기 5단계 아래로 안 깎임(그때부터 하트)
        else r.hp--;
      }
      r.invincible=1.35;
      burst(r.x,r.y,0,0);
      if(!r.hp){
        if(r.escort){retryRescue();return;}
        resetBombEffects();resetFormationCombat();resetItemCompanions();saveBest();hud();release();state='over';show('비행 종료','점수 '+r.score+' · 최고 '+best,'다시 하기');return;
      }
    }
  }
  r.bullets=r.bullets.filter(b=>!b.dead&&b.y<H+15&&b.x>-15&&b.x<W+15);
  for(const d of r.drops){
    if(d.type==='companion')continue;
    if(hit(d.x,d.y,22)){
      d.dead=true;
      if(d.type==='bomb'){
        const full=r.bombs===bombCapacity;
        if(full)addScore(500);
        else r.bombs++;
        combatSound('pickup');
        itemPickup(full?'달빛 폭탄 +500':'달빛 폭탄 획득',itemColors.bomb);
        continue;
      }
      if(d.type==='shield'){ // 1.49: 보스전 선물 방패
        combatSound('pickup');gainShield(r);itemPickup('보호막 +'+shieldGain+'초',itemColors.shield);continue;
      }
      const cap=powerCap(r);if(r.power>cap)r.power=cap;
      const levelUp=d.type==='star'&&r.power<cap;
      combatSound(levelUp?'level':'pickup');
      const gainsShield=d.type==='star'&&r.power>=cap;
      if(d.type==='bolt')r.bolt=6;
      else if(d.type==='comet'){r.comet=6;r.cometShot=0;}
      else if(d.type==='preview')r.preview=8;
      else if(r.power<cap)r.power++;
      else gainShield(r);
      itemPickup(d.type==='star'?(gainsShield?'MAX · 보호막 +'+shieldGain+'초':'무기 Lv. '+(r.power+1)+(r.power>=cap?' MAX':'')):itemLabels[d.type],
        itemColors[d.type]);
    }
  }
  r.drops=r.drops.filter(d=>!d.dead&&d.y<H+18);
  r.sparks=r.sparks.filter(s=>(s.t-=dt)>0);
  if(r.escort){
    rescueStep();
  }
  else if(!r.enemies.length&&!(r.boss?.hp>0)){
    if(r.breakthrough||r.boss||!r.drops.some(d=>d.y<r.y+22))r.waveWait-=dt;
    if(r.waveWait<=0){
      if(r.extra&&!r.breakthrough){
        if(r.stage===0){r.stage=1;r.level++;}
        else r.extraCleared.add(r.area);
        wave();
      }else if(r.boss){
        if(r.area===3)wave();
        else beginEnding();
      }else{
        r.stage++;r.level++;wave();
      }
    }
  }
  hud();
}
function burst(x,y,power,points,color=shotColors[power],effect){
  const enemyKill=effect==='enemyKill'||effect==='bigEnemyKill';
  const enemyHit=effect==='enemyHit';
  const bigEnemy=effect==='bigEnemyKill';
  const heavy=effect==='heavy'||points>=450;
  const bomb=effect==='bomb';
  const destroyed=heavy||effect==='normal'||effect==='shield'||bomb;
  const reduced=reducedMotion.matches;
  const hook=effect==='hook';
  const life=enemyKill?(bigEnemy?.38:.30):enemyHit?.13:hook?.25:bomb?.22:reduced?.19:heavy?.58:destroyed?.36:effect==='hit'?.15:.28;
  const shotImpact=enemyHit||enemyKill||effect==='hit'||effect==='normal'||effect==='heavy';
  const count=enemyKill?(bigEnemy?24:20):enemyHit?10:hook?(reduced?0:10):heavy?(reduced?6:effect==='heavy'?16:12):effect==='normal'?(reduced?4:10):
    effect==='hit'?(reduced?3:6):destroyed?3+Math.floor(Math.random()*3):effect==='pickup'?9:3+power*2;
  const bursts=run.sparks;
  let activeParticles=bursts.reduce((total,s)=>total+s.particles.length,0);
  while(bursts.length>=maxBursts||activeParticles+count>maxParticles){
    activeParticles-=bursts.shift().particles.length;
  }
  const particles=Array.from({length:count},(_,i)=>{
    const angle=i*2.39996;
    const spread=shotImpact?(i*7%17)/17:Math.random();
    const spin=shotImpact?(i*11%17)/17:Math.random();
    const speed=enemyKill?(bigEnemy?105:93)+spread*105:enemyHit?105+spread*60:hook?hookRadius/life*(.65+.35*spread):
      (destroyed?(shotImpact?54:46):shotImpact?32:26)+spread*(heavy?109:68);
    return {vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,
      spin:(i%2?-1:1)*(4+spin*8),size:(bigEnemy?5:enemyKill?4:enemyHit?3:heavy?4:2)+i%3};
  });
  const sparks={x,y,t:life,life,color,particles,points,destroyed,heavy,hook,bomb,
    hit:effect==='hit',kill:effect==='normal',enemyKill,enemyHit,bigEnemy};
  bursts.push(sparks);
  return sparks;
}
function itemPickup(text,color){
  const {x,y}=run;
  const duration=1.2;
  run.pickup={text,color,time:duration,duration};
  run.pickupRing=.42;
  run.pickupOrigin={x,y,color};
  burst(x,y,1,0,color,'pickup');
}
function softRing(x,y,radius,width,color,alpha){
  const glow=ctx.createRadialGradient(x,y,radius-width,x,y,radius+width);
  glow.addColorStop(0,color+'00');
  glow.addColorStop(.5,color);
  glow.addColorStop(1,color+'00');
  ctx.globalAlpha=alpha;
  ctx.fillStyle=glow;
  ctx.fillRect(x-radius-width,y-radius-width,2*(radius+width),2*(radius+width));
  ctx.globalAlpha=1;
}
const weaponLevels=new Map(weapons.map((weapon,index)=>[weapon,index+1]));
function filledShotTrail(length,lean,width,bends){
  ctx.beginPath();
  for(let i=0;i<bends.length;i++){
    const progress=i/(bends.length-1);
    const center=bends[i]-lean*progress;
    const half=width*(.5-.42*progress);
    if(i===0)ctx.moveTo(center-half,0);
    else ctx.lineTo(center-half,length*progress);
  }
  for(let i=bends.length-1;i>=0;i--){
    const progress=i/(bends.length-1);
    ctx.lineTo(bends[i]-lean*progress+width*(.5-.42*progress),length*progress);
  }
  ctx.closePath();ctx.fill();
}
function muzzleFlash(x,y,weapon,remaining){
  const fade=remaining/muzzleDuration;
  const radius=weapon===weapons[9]?7:5;
  const color=Number.parseInt(weapon.color.slice(1),16);
  const warm=[255,241,220];
  const tint=warm.map((channel,i)=>Math.round(channel*.45+((color>>((2-i)*8))&255)*.55));
  const glow=ctx.createRadialGradient(x,y,0,x,y,radius);
  glow.addColorStop(0,`rgba(${tint.join(',')},0.6)`);
  glow.addColorStop(.45,`rgba(${tint.join(',')},0.3)`);
  glow.addColorStop(1,`rgba(${tint.join(',')},0)`);
  ctx.save();
  ctx.globalAlpha=fade;
  ctx.fillStyle=glow;
  ctx.beginPath();
  ctx.arc(x,y,radius,0,Math.PI*2);
  ctx.fill();
  ctx.restore();
}
function pixelStar(x,y,radius){
  ctx.fillRect(x-radius,y-1,radius*2+1,3);
  ctx.fillRect(x-1,y-radius,3,radius*2+1);
}
const shotDiamond=[[0,-1.3],[1,0],[0,1],[-1,0]];
const shotShell=[[-.5,-1],[.5,-1],[1,-.4],[1,.45],[.62,1],[-.62,1],[-1,.45],[-1,-.4]];
const shotPlus=[[-.29,-1],[.29,-1],[.29,-.29],[1,-.29],[1,.29],[.29,.29],
  [.29,1],[-.29,1],[-.29,.29],[-1,.29],[-1,-.29],[-.29,-.29]];
const shotArrow=[[0,-1.2],[1,.6],[.35,.31],[.25,1],[-.25,1],[-.35,.31],[-1,.6]];
const shotSpark=[[0,-1],[.27,-.27],[1,0],[.27,.27],[0,1],[-.27,.27],[-1,0],[-.27,-.27]];
const straightShot=[0,0];
const weaponBeamLooks=[
  {width:17,head:4.5,tail:22,glow:'#16ffb5',shape:shotDiamond,bends:straightShot},
  {width:19,head:5.25,tail:25,glow:'#24ffd9',shape:shotDiamond,bends:straightShot},
  {width:24,head:7.5,tail:32,glow:'#23bdff',shape:shotShell,bends:straightShot},
  {width:26,head:8.5,tail:36,glow:'#637dff',shape:shotPlus,bends:straightShot},
  {width:28,head:9.5,tail:40,glow:'#ab54ff',shape:shotArrow,bends:[0,0,-4,-8]},
  {width:30,head:10,tail:46,glow:'#d64dff',shape:shotDiamond,bends:[0,5,-5,5,-4,1]},
  {width:32,head:11,tail:50,glow:'#ff50b2',shape:shotDiamond,bends:[0,5,8,5,0,-5,-8,-5,0]},
  {width:34,head:12,tail:54,glow:'#ff805b',shape:shotSpark,bends:straightShot},
  {width:38,head:14,tail:59,glow:'#ffc438',shape:shotShell,bends:straightShot},
];
function filledShotHead(shape,radius){
  ctx.beginPath();
  ctx.moveTo(shape[0][0]*radius,shape[0][1]*radius);
  for(let i=1;i<shape.length;i++)ctx.lineTo(shape[i][0]*radius,shape[i][1]*radius);
  ctx.closePath();ctx.fill();
}
function weaponBeam(s,level){
  const {x,y,age,style}=s;
  const {width,head,tail,glow,shape,bends}=weaponBeamLooks[level-1];
  const reduced=reducedMotion.matches;
  const length=Math.min(tail,10+age*565);
  const lean=s.vx*length/565;
  const radius=head+(level===3&&!reduced?.65*Math.sin(age*46):0);
  ctx.save();
  ctx.translate(x,y);
  ctx.globalAlpha*=clamp((y+20)/40,0,1);
  // Screen blending keeps the halo bright over the dark sky.
  ctx.save();
  ctx.globalCompositeOperation='screen';
  ctx.globalAlpha*=.58;
  ctx.fillStyle=glow;
  filledShotTrail(length,lean,width,bends);
  filledShotHead(shape,radius*1.36);
  ctx.restore();

  ctx.fillStyle=style.color;
  filledShotTrail(length*.89,lean*.89,width*.57,bends);
  filledShotHead(shape,radius);
  ctx.fillStyle='#fff9f4';
  filledShotTrail(length*.62,lean*.62,width*.24,bends);
  filledShotHead(shape,radius*.54);

  if(level===8){
    const phase=reduced?0:Math.floor(age*22);
    for(let i=1;i<=4;i++){
      const progress=i/5;
      const dx=-lean*progress+(i%2?1:-1)*(10+i);
      const size=(i+phase)%3===0?5:3.5;
      ctx.save();
      ctx.translate(dx,length*progress);
      ctx.fillStyle=glow;
      filledShotHead(shape,size*1.38);
      ctx.fillStyle=style.color;
      filledShotHead(shape,size);
      ctx.restore();
    }
  }
  ctx.restore();
}
function goldenBeamTrail(width,start,end,stops){
  const fill=ctx.createLinearGradient(0,start,0,end);
  for(const [position,color] of stops)fill.addColorStop(position,color);
  ctx.fillStyle=fill;
  ctx.beginPath();
  ctx.roundRect(-width/2,start,width,end-start,width/2);
  ctx.fill();
}
function goldenBeam(s){
  const outer=s.vx!==0;
  const length=outer?56:61;
  const reduced=reducedMotion.matches;
  ctx.save();
  ctx.translate(s.x,s.y);
  ctx.rotate(Math.atan2(s.vx,-(s.vy??-565)));
  // Fade the visible tail before the shot reaches the existing top-edge cutoff.
  ctx.globalAlpha*=clamp((s.y+20)/40,0,1);
  goldenBeamTrail(25,-9,length+8,[[0,'#ff9d493b'],[.28,'#ffad454c'],[1,'#ff9d4900']]);
  goldenBeamTrail(16,-7,length,[[0,'#ffe398'],[.32,'#ffc052'],[.7,'#ff9e35b8'],[1,'#ff9e3500']]);
  goldenBeamTrail(8.5,-5,length*.76,[[0,'#fffef7'],[.34,'#fff7d9'],[.68,'#ffe6a6d9'],[1,'#ffe6a600']]);
  const sparkles=outer?[[Math.sign(s.vx)*4,11,4]]:[[-3,8,5],[4,22,3.5]];
  for(const [x,distance,size] of sparkles){
    const pulse=reduced?.85:.83+.15*Math.sin(s.age*24+x*.6);
    ctx.save();
    ctx.translate(x,length+distance);
    ctx.globalAlpha*=pulse;
    ctx.fillStyle='#ffda83';
    filledShotHead(shotSpark,size*1.38);
    ctx.fillStyle='#fff8df';
    filledShotHead(shotSpark,size);
    ctx.restore();
  }
  ctx.restore();
}
const playerShotScale=.8; // 사용자 요청: 새 탄 모양을 20% 작게(화면 공간 확보)
function drawShard(s){
  const {x,y}=s;
  ctx.save();
  if(!reducedMotion.matches){
    const tail=Math.min(12,shardRange-s.remaining);
    ctx.strokeStyle='#ffe8dc';
    ctx.lineWidth=2;
    ctx.beginPath();
    ctx.moveTo(x-s.vx/shardSpeed*tail,y-s.vy/shardSpeed*tail);
    ctx.lineTo(x,y);
    ctx.stroke();
  }
  ctx.fillStyle=s.style.color;
  ctx.beginPath();
  ctx.moveTo(x,y-5);ctx.lineTo(x+1.5,y-1.5);
  ctx.lineTo(x+5,y);ctx.lineTo(x+1.5,y+1.5);
  ctx.lineTo(x,y+5);ctx.lineTo(x-1.5,y+1.5);
  ctx.lineTo(x-5,y);ctx.lineTo(x-1.5,y-1.5);
  ctx.closePath();ctx.fill();
  ctx.restore();
}
function beam(s){
  if(s.shard){drawShard(s);return;}
  const level=weaponLevels.get(s.style);
  if(level){
    ctx.save();
    ctx.translate(s.x,s.y);ctx.scale(playerShotScale,playerShotScale);ctx.translate(-s.x,-s.y);
    if(level===10){ctx.globalAlpha*=.72;goldenBeam(s);}else weaponBeam(s,level); // 1.45: 10단계 탄 살짝 비치게(적이 묻히지 않게)
    ctx.restore();
    return;
  }
  const style=s.style||weapons[0];
  const length=Math.min(style.length,5+s.age*565);
  const lean=s.vx*length/565;
  ctx.save();ctx.lineCap='round';
  ctx.strokeStyle=style.color;
  ctx.globalAlpha=.23;
  ctx.lineWidth=style.width+5;
  ctx.beginPath();ctx.moveTo(s.x-lean,s.y+length);ctx.lineTo(s.x,s.y);ctx.stroke();
  ctx.globalAlpha=.86;ctx.lineWidth=style.width;ctx.stroke();
  const size=style.shape==='diamond'?style.width*.78:style.width*.59;
  ctx.fillStyle=style.color;
  if(s.joined){
    ctx.beginPath();ctx.arc(s.x,s.y-3,size+3,0,Math.PI*2);ctx.fill();
  }
  ctx.beginPath();ctx.arc(s.x,s.y-3,size,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#fff9eb';
  ctx.beginPath();ctx.arc(s.x,s.y-4,Math.max(1,size*.38),0,Math.PI*2);ctx.fill();
  ctx.restore();
}
function drawCompanion(x,y,friend=companion(),portrait=false){
  const id=companions.indexOf(friend);
  drawSprite(ctx,portrait?crewPortraits[id]:crewShips[id],x,y,portrait?25:29,portrait?32:33);
}
function rescueShape(x,y,points,color){
  ctx.fillStyle=color;
  ctx.beginPath();
  ctx.moveTo(x+points[0][0],y+points[0][1]);
  for(const [dx,dy] of points.slice(1))ctx.lineTo(x+dx,y+dy);
  ctx.closePath();ctx.fill();
}
const crystalOutline=[[0,-20],[17,-12],[20,8],[10,17],[0,20],[-10,17],[-20,8],[-17,-12]];
const crystalFacet=[[0,-17],[14,-10],[6,-5],[0,-10],[-7,-5],[-14,-10]];
const crystalBase=[[17,7],[8,15],[0,18],[-8,15],[-17,7],[0,11]];
const crystalCracks=[
  [[-8,-14],[-3,-15],[0,-6],[-2,0],[6,6],[3,9],[-7,1],[-4,-6]],
  [[0,-5],[8,-6],[16,-12],[18,-8],[10,-1],[2,0]],
  [[-6,-1],[-12,3],[-17,3],[-17,7],[-10,8],[-4,5],[0,18],[5,17],[2,8]]
];
const rescueShard=[[-5,-8],[7,-3],[3,7],[-6,3]];
function paintCrystalShards(x,y,age){
  const t=age/crystalBreakDuration;
  const spread=reducedMotion.matches?.4:t;
  ctx.save();ctx.globalAlpha=t<.6?1:1-(t-.6)/.4;
  ctx.shadowBlur=14;ctx.shadowColor='#ffe27a';
  rescueShape(x,y,[[0,-53],[16,-20],[48,-16],[23,5],[31,39],[0,24],[-35,42],[-24,6],[-51,-13],[-16,-21]],'#fffbea');
  for(let i=0;i<10;i++){
    const angle=i*Math.PI/5+.2,radius=19+spread*(60+i%3*14);
    rescueShape(x+Math.cos(angle)*radius,y+Math.sin(angle)*radius,
      rescueShard,i%2?'#fff0a3':'#dabaff');
  }
  ctx.restore();
}
function fillStar(x,y,r){ // 1.46: 경고 표시용 채운 다섯 꼭지 별
  ctx.beginPath();
  for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,rr=i%2?r*.5:r;ctx.lineTo(x+Math.cos(a)*rr,y+Math.sin(a)*rr);}
  ctx.closePath();ctx.fill();
}
function paintMothArrow(x,y,targetX,targetY){
  ctx.save();
  // 1.46: 각진 화살표 → 통통한 꺾쇠 세 개(사용자 선택 C)
  ctx.translate(x,y);ctx.rotate(Math.atan2(targetY-y,targetX-x));
  ctx.lineCap='round';ctx.lineJoin='round';
  const step=reducedMotion.matches?0:Math.floor(run.clock*6)%3;
  for(let i=0;i<3;i++){
    const ox=18+i*17;ctx.globalAlpha=i===step?1:.55+i*.15;
    ctx.beginPath();ctx.moveTo(ox,-9);ctx.lineTo(ox+9,0);ctx.lineTo(ox,9);
    ctx.strokeStyle='#2d1029';ctx.lineWidth=11;ctx.stroke();
    ctx.strokeStyle='#ff9ab8';ctx.lineWidth=6;ctx.stroke();
  }
  ctx.restore();
}
function paintRescueMoth(m){
  if(m.counterFoe&&run.clock-m.born<counterFoeShield){
    const t=run.clock-m.born,blink=reducedMotion.matches?.5:.5+.5*Math.sin(t*22);
    ctx.save();
    paintBombGlow(m.x,m.y,30,26,.45+.35*blink);
    ctx.filter=`brightness(${1.25+.75*blink})`;
    enemySprite(enemiesArt.moth,m,44,36);
    ctx.restore();
    return;
  }
  const a=m.action;
  if(a?.kind==='entry'&&run.clock-a.at<mothEntryWarning){
    const x=a.side<0?-9:W+9;
    paintMothArrow(x,m.y,W/2,m.y);
    return;
  }
  if(a?.kind==='warn'){
    paintMothArrow(m.x,m.y,run.x,run.y);
    ctx.save();
    if(reducedMotion.matches||Math.floor((run.clock-a.at)*12)%2===0){
      ctx.filter='brightness(0) saturate(100%) invert(52%) sepia(84%) saturate(2200%) hue-rotate(320deg)';
    }
    enemySprite(enemiesArt.moth,m,44,36);
    ctx.restore();
  }else enemySprite(enemiesArt.moth,m,44,36);
}
function paintEscort(e){
  const {x,y}=e;
  if(e.result==='join'){
    const t=clamp((run.clock-e.launched-counterDuration)/joinDuration,0,1);
    const ease=t*t*(3-2*t);
    const from=e.joinFrom;
    drawCompanion(from.x+(wingX()-from.x)*ease,from.y+(run.y+3-from.y)*ease);
    return;
  }
  if(e.result==='counter'){
    const age=run.clock-e.launched;
    const wing=rescueWingPosition();
    drawCompanion(wing.x,wing.y);
    if(age<crystalBreakDuration)paintCrystalShards(x,y,age);
    return;
  }
  drawSprite(ctx,crewShips[companionIndex(run.area)],x,y-14,46,46);
  rescueShape(x,y,crystalOutline,e.flashUntil>run.clock?'#fffdf4':'#a66cf4');
  if(!(e.flashUntil>run.clock)){
    rescueShape(x,y,crystalFacet,'#f1d2ff');
    rescueShape(x,y,crystalBase,'#d9a8ff');
    const cracks=Math.floor((1-e.hp/e.maxHp)*4);
    for(const crack of crystalCracks.slice(0,cracks))rescueShape(x,y,crack,'#36174e');
  }
  if(run.clock<1.6){
    ctx.fillStyle='#241531';ctx.fillRect(W/2-112,27,224,29);
    ctx.fillStyle='#ffdc78';ctx.font='bold 16px MoonJua,system-ui';ctx.textAlign='center';
    ctx.fillText(rescueInstruction,W/2,47);
  }
}
function paintItem(d){
  ctx.save();ctx.translate(d.x,d.y);
  const color=d.type==='companion'?companions[d.id].color:itemColors[d.type];
  ctx.fillStyle=color;ctx.strokeStyle=color;
  ctx.shadowBlur=11;ctx.shadowColor=color;
  if(d.type==='companion'){
    ctx.beginPath();ctx.arc(0,0,14,0,Math.PI*2);ctx.fill();
    ctx.shadowBlur=0;
    drawSprite(ctx,crewPortraits[d.id],0,0,16,21);
  }else if(d.type==='bomb'){
    const shade=ctx.createRadialGradient(-4,-5,1,0,2,13);
    shade.addColorStop(0,'#a98cdb');shade.addColorStop(1,'#32204f');
    ctx.fillStyle=shade;ctx.lineWidth=2;ctx.strokeStyle='#d7aff9';
    ctx.beginPath();ctx.arc(0,3,11,0,Math.PI*2);ctx.fill();ctx.stroke();
    ctx.strokeStyle='#ffcf70';ctx.lineCap='round';ctx.beginPath();
    ctx.moveTo(3,-7);ctx.quadraticCurveTo(4,-16,10,-13);ctx.stroke();
    ctx.fillStyle='#ffe7a2';pixelStar(11,-13,3);
  }else if(d.type==='star'||d.type==='shield'){ // 1.46: 별 → 'Lv + 다음 단계' 구슬(사용자 선택 O), 10단계면 보호막 표시
    const shield=d.type==='shield'||run.power>=powerCap();
    // 1.49: 잘 안 보인다는 의견 → 밝게 채운 큰 구슬 + 진한 큰 글씨 + 뛰는 빛 고리
    const orb=shield?'#8fd6ff':color,beat=.5+.5*Math.sin((run.clock||0)*7);
    ctx.shadowBlur=9+beat*6;ctx.shadowColor=orb;
    ctx.fillStyle=orb;ctx.globalAlpha=.32+beat*.22;ctx.beginPath();ctx.arc(0,0,14+beat*2,0,Math.PI*2);ctx.fill();
    ctx.globalAlpha=1;ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(0,0,12,0,Math.PI*2);ctx.fill();
    ctx.shadowBlur=0;ctx.fillStyle=orb;ctx.beginPath();ctx.arc(0,0,10.5,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='rgba(255,255,255,.55)';ctx.beginPath();ctx.ellipse(-3.5,-5,3.5,2,-.5,0,Math.PI*2);ctx.fill();
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#2a1238';
    if(shield){ // 1.50: 구슬을 줄여서 방패도 같이 줄임
      ctx.save();ctx.scale(.78,.78);shieldMark(ctx);ctx.restore();
    }else{
      ctx.font='900 15px MoonJua,system-ui';ctx.fillText('+1',-.3,1);ctx.fillText('+1',.3,1);
    }
    ctx.textBaseline='alphabetic';
  }else if(d.type==='bolt'){
    ctx.beginPath();ctx.moveTo(1,-13);ctx.lineTo(-8,1);ctx.lineTo(-2,1);
    ctx.lineTo(-4,13);ctx.lineTo(9,-3);ctx.lineTo(2,-3);ctx.fill();
  }else if(d.type==='comet'){
    ctx.lineWidth=3;ctx.lineCap='round';ctx.beginPath();
    ctx.moveTo(-2,3);ctx.lineTo(-10,11);ctx.moveTo(2,5);ctx.lineTo(-4,12);ctx.stroke();
    ctx.beginPath();ctx.arc(4,-3,7,0,Math.PI*2);ctx.fill();
  }else{
    ctx.beginPath();ctx.moveTo(-13,-8);ctx.lineTo(-6,-4);ctx.lineTo(0,-12);
    ctx.lineTo(6,-4);ctx.lineTo(13,-8);ctx.lineTo(10,8);ctx.lineTo(-10,8);ctx.fill();
    ctx.shadowBlur=0;ctx.fillStyle='#372346';ctx.font='bold 10px MoonJua,system-ui';ctx.textAlign='center';
    ctx.fillText('10',0,6);
  }
  ctx.restore();
}
function paintEntry(e){
  let wait,x,y;
  const clock=run.clock;
  if(e.entry){
    const {delay,fromX,fromY}=e.entry;
    wait=delay+.24-e.time;
    x=clamp(fromX,13,W-13);y=clamp(fromY,13,H-13);
  }else if(e.phase==='extra'&&e.kind==='descending'){
    wait=descendingStart(e)+14*entryDuration/102-clock;
    x=descendingX(e,0);y=13;
  }else if(e.phase==='extra'&&e.kind==='cross'){
    const side=e.side;
    const start=crossStart(e);
    wait=start+.25-clock;
    x=side<0?13:W-13;
    y=93+e.row*101+(e.slot%5)*13+Math.floor(e.slot/5)*27+Math.sin(start*2+e.slot)*10;
  }else if(e.phase==='breakthrough'){
    const lead=e.leadIn+e.slot*.23;
    wait=e.started+Math.max(.4,lead+.35)-clock;
    x=e.side<0?13:W-13;
    y=108+(e.slot%2)*38+Math.sin(lead*1.2+e.slot*.35)*15;
  }
  if(!(wait>0&&wait<=.4))return;
  ctx.fillStyle='#fff0b6';
  ctx.globalAlpha=.35+.65*(1-wait/.4);
  pixelStar(x,y,wait>.2?3:5);
  ctx.globalAlpha=1;
}
function paintIntruderWarning(){
  const group=run.intruderQueue[0];
  if(!group?.warned)return;
  const side=group.route==='side',rear=group.route==='rear';
  ctx.save();
  ctx.translate(side?(group.side<0?16:W-16):group.x,side?group.y:rear?H-16:16);
  // 1.46: 동그라미 속 삼각형 → 말풍선 '!'(사용자 선택 C), 꼬리가 적이 오는 쪽을 가리킴
  const tailTurn=side?(group.side<0?Math.PI/2:-Math.PI/2):rear?0:Math.PI;ctx.rotate(tailTurn);
  ctx.globalAlpha=reducedMotion.matches||Math.floor(run.clock*8)%2===0?1:.6;
  ctx.fillStyle='#38132e';ctx.beginPath();ctx.ellipse(0,0,22,18,0,0,Math.PI*2);ctx.fill();
  ctx.beginPath();ctx.moveTo(-6,14);ctx.lineTo(0,27);ctx.lineTo(6,14);ctx.fill();
  ctx.fillStyle=rear?'#ffc2dc':'#fff1b8';ctx.beginPath();ctx.ellipse(0,0,17,13,0,0,Math.PI*2);ctx.fill();
  ctx.beginPath();ctx.moveTo(-4,11);ctx.lineTo(0,21);ctx.lineTo(4,11);ctx.fill();
  ctx.rotate(-tailTurn);
  ctx.fillStyle='#38132e';ctx.font='900 17px MoonJua,system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillText('!',0,1);ctx.textBaseline='alphabetic';
  ctx.restore();
}
function paintFormationWarnings(){
  const r=run,f=r.combat;
  // 1.53 (사용자 지시): 등장 무적이 왜 안 맞는지 알려 주는 문구
  if(r.stage===1&&!r.boss&&!r.escort&&!r.extra&&!r.breakthrough&&r.enemies.some(e=>e.guard>0&&(e.phase==='formation'||e.big))){ // 구역 첫 편대만
    const y=r.area===1&&r.clock<combatWarning?112:78;
    ctx.fillStyle='rgba(42,18,64,.88)';ctx.fillRect(86,y,W-172,26);
    ctx.fillStyle='#fff2c2';ctx.font='bold 15px MoonJua,system-ui';ctx.textAlign='center';
    ctx.fillText('적 출현 중 · 잠깐 무적',W/2,y+18);
  }
  const label=side=>side<0?'왼쪽':'오른쪽';
  const edge=side=>side<0?43:W-43;
  const marker=(x,y)=>{
    ctx.fillStyle='#3c2052';ctx.fillRect(x-15,y-11,30,22);
    ctx.fillStyle='#ffc575';ctx.beginPath();
    ctx.moveTo(x-10,y-6);ctx.lineTo(x+10,y-6);ctx.lineTo(x,y+7);ctx.fill();
  };
  const banner=(text,y=78)=>{
    ctx.fillStyle='#452459';ctx.fillRect(42,y,W-84,29);
    ctx.fillStyle='#ffe5a4';ctx.font='bold 17px MoonJua,system-ui';ctx.textAlign='center';
    ctx.fillText(text,W/2,y+20);
  };
  if(!r.escort&&!r.extra&&r.area===1&&r.enemies.length){
    if(r.clock<combatWarning&&r.stage<3)banner(r.stage===1?({spiral:'나선 등장',snake:'지그재그 등장',zipper:'지퍼 등장',rise:'아래에서 기습'}[firstRoutes[r.area-1]]||'V자 양쪽 전개'):'계단 대형 · '+label(stairSide())+' 먼저');
    if(r.stage===3){
      for(const side of [-1,1]){
        const at=rearSwapAt(side);
        if(r.clock>=at-combatWarning&&r.clock<at)marker(edge(side),65);
      }
    }
  }
  if(r.stage===0&&r.clock<1.05&&r.extra?.kind==='cross'&&r.area===2){
    const side=r.layouts[2].variant?-r.extra.side:r.extra.side;
    banner(label(side)+' 교차 편대 먼저 진입',21);
  }
  if(r.stage===0&&r.clock<1.02&&r.extra?.kind==='descending'){
    banner('대각 하강 · '+label(r.extra.side)+' 쪽으로 이동',21);
  }
  if(r.area===2&&r.stage===2&&!f.crossfireDone&&!f.crossfire&&r.enemies.length){
    const side=r.layouts[2].side;
    marker(edge(side),25);
    banner(label(side)+' 첫 사격',21);
  }
  if(f.crossfire){
    const side=-f.crossfire.side;
    marker(edge(side),66);
    banner(label(side)+' 협공 · 이전 위치 조준');
  }
  if(f.ambushAt>r.clock&&f.ambushAt-r.clock<=meteorWarning){
    const side=(r.layouts[2].variant?1:-1)*r.extra.side;
    marker(edge(side),25);
    banner(label(side)+' 복병 접근',21);
  }
  const m=f.meteor;
  if(m&&m.index<3&&m.at-r.clock<=meteorWarning){
    banner('운석 접근 · '+(meteorLane(m.index)+1)+'번 통로',21);
    marker(36+72*meteorLane(m.index),65);
  }
  if(r.area===4&&r.stage===2&&r.clock<combatWarning){
    banner('금빛 지휘기 · 세 번째마다 사격',21);
  }
  if(r.area===4&&r.extra?.kind==='shield'&&!r.extra.broken){
    const {phase,next}=shieldPhase();
    if(phase>=1.72-combatWarning&&phase<1.72){
      marker(edge(next),66);
      banner(label(next)+' 측면 개방');
    }
  }
  if(f.shieldRush&&r.enemies.length)banner('방패 붕괴 · 후열 일제 사격');
  if(f.wing&&r.enemies.length&&r.clock>=2.2*enemyFireInterval-combatWarning){
    const wing=breakthroughWing();
    const both=r.enemies.some(e=>e.wing===-wing);
    banner(label(wing)+' 날개 사격'+(both?' · '+label(-wing)+' 대기':''));
    marker(edge(wing),64);
    if(both)marker(edge(-wing),40);
  }
  const b=r.boss;
  if(b?.hp>0){
    let port=b.portWarning;
    if(r.area===3&&!b.shadowPhase){
      const cycle=Math.floor(r.clock/4),phase=r.clock%4;
      if(phase>=4-combatWarning)port=r.layouts[3].side*(cycle%2?-1:1);
      else if(cycle>0&&b.counterCycle!==cycle&&!b.open)port=r.layouts[3].side*(cycle%2?1:-1);
    }
    if(port)marker(b.x+port*(r.area===3?32:35),b.y+33);
  }
}
function paintCombatNotices(){
  if(!reducedMotion.matches){
    if(run.bossFlash>0||run.specialFlash>0){
      const bloom=ctx.createRadialGradient(W/2,H*.48,10,W/2,H*.48,H*.57);
      bloom.addColorStop(0,'#fff2d9');bloom.addColorStop(1,'#e6c5ff00');
      ctx.globalAlpha=Math.max((run.bossFlash||0)/.22*.28,(run.specialFlash||0)/.25*.22);
      ctx.fillStyle=bloom;ctx.fillRect(0,0,W,H);
    }
    if(run.hurtFlash>0){
      ctx.globalAlpha=Math.min(1,run.hurtFlash/.6*1.1);
      for(const [x,y,dx,dy,w,h] of [[0,0,64,0,64,H],[W,0,-64,0,64,H],[0,0,0,76,W,76],[0,H,0,-76,W,76]]){
        const edge=ctx.createLinearGradient(x,y,x+dx,y+dy);
        edge.addColorStop(0,'#ff2f5f');edge.addColorStop(.5,'#9e549776');edge.addColorStop(1,'#9e549700');
        ctx.fillStyle=edge;ctx.fillRect(Math.min(x,x+dx),Math.min(y,y+dy),w,h);
      }
    }
    ctx.globalAlpha=1;
  }
  ctx.textAlign='center';
  if(run.squadNotice>0){
    const notice=run.quickClear?'빠른 격추! · +'+run.entryBonus:'편대 전멸!';
    ctx.font='bold 28px MoonJua,system-ui';ctx.lineWidth=5;ctx.strokeStyle='#281841';ctx.fillStyle='#ffe7a6';
    ctx.strokeText(notice,W/2,294);
    ctx.fillText(notice,W/2,294);
  }
  if(run.bossBanner>0){
    ctx.save();ctx.translate(0,34); // 1.59: 위에 겹친 보스 체력 줄 아래로
    const mid=run.area===3;
    ctx.beginPath();ctx.roundRect(8,23,W-16,47,12);
    ctx.fillStyle=mid?'#321550':'#4e2476';ctx.fill();
    ctx.strokeStyle=mid?'#ffbe52':'#ffd67d';ctx.lineWidth=2;ctx.stroke();
    ctx.fillStyle='#ffe6a6';
    ctx.beginPath();
    ctx.arc(42,46,8,-Math.PI/3,Math.PI/3,true);
    ctx.quadraticCurveTo(38,46,46,39);
    ctx.fill();
    pixelStar(55,41,2);pixelStar(W-44,46,4);pixelStar(W-32,40,2);
    ctx.font='bold 23px MoonJua,system-ui';
    ctx.fillText(mid?run.boss.name:run.boss.name+' 출현!',W/2,55);
    ctx.restore();
  }else if(run.breakthrough&&run.clock<1){
    ctx.fillStyle='#402752';ctx.fillRect(8,23,W-16,47);
    ctx.strokeStyle='#e9b5f4';ctx.lineWidth=2;ctx.strokeRect(9,24,W-18,45);
    ctx.fillStyle='#ffe6a6';pixelStar(41,46,6);pixelStar(W-41,46,6);
    ctx.font='bold 23px MoonJua,system-ui';
    ctx.fillText(breakthroughLabel(),W/2,55);
  }
  if(run.specialNotice>0){
    const id=run.lastSpecial;
    ctx.fillStyle='#402752';ctx.fillRect(40,83,W-80,32); // 1.43: 띠를 작게
    ctx.fillStyle=companions[id].color;ctx.fillRect(40,83,W-80,3);
    ctx.font='bold 19px MoonJua,system-ui';
    ctx.fillText(companions[id].name+'의 '+specialNames[id]+'!',W/2,105);
  }
}
function paintBackground(){
  ctx.fillStyle='#1a1035';ctx.fillRect(0,0,W,H);
  const time=backgroundTime;
  const hasSky=skyArt.complete&&skyArt.naturalWidth>0;
  if(hasSky){
    const sourceHeight=skyArt.naturalHeight-2*skyTrim;
    const tileHeight=sourceHeight*W/skyArt.naturalWidth;
    const offset=Math.floor((time*12)%tileHeight);
    for(let y=offset-tileHeight;y<H;y+=tileHeight){
      ctx.drawImage(skyArt,0,skyTrim,skyArt.naturalWidth,sourceHeight,0,y,W,tileHeight);
    }
  }
  ctx.fillStyle='#5a487a';
  for(let i=0;i<stars.length;i+=hasSky?2:1){
    const [x,y,size]=stars[i];
    ctx.fillRect(x,y,size,size);
  }
  if(bigMoonArt.width)ctx.drawImage(bigMoonArt,279+Math.sin(time*.14)*6,-30+Math.sin(time*.11)*5,120,120);
  if(terrainArt.width)ctx.drawImage(terrainArt,0,H-110,W,110);
}
function paintEnemyBurst(s,elapsed){
  const progress=elapsed/s.life;
  if(s.enemyKill&&!reducedMotion.matches){
    const ringProgress=Math.min(1,elapsed/(s.bigEnemy?.20:.16));
    if(ringProgress<1){
      const radius=10+(s.bigEnemy?43:35)*ringProgress;
      const thickness=(s.bigEnemy?10:8)*(1-ringProgress*.65);
      ctx.globalAlpha=.9*(1-ringProgress);
      ctx.fillStyle=s.color;
      ctx.beginPath();
      ctx.arc(s.x,s.y,radius,0,Math.PI*2);
      ctx.moveTo(s.x+radius-thickness,s.y);
      ctx.arc(s.x,s.y,radius-thickness,0,Math.PI*2);
      ctx.fill('evenodd');
    }
    if(elapsed<.067){
      ctx.globalAlpha=.9*(1-elapsed/.067);
      ctx.fillStyle='#fff9e9';
      ctx.beginPath();ctx.arc(s.x,s.y,s.bigEnemy?27:20,0,Math.PI*2);ctx.fill();
    }
  }
  const age=s.enemyKill?elapsed*(1-progress*.32):elapsed;
  ctx.globalAlpha=s.enemyHit?Math.min(1,(1-progress)*2.8):Math.min(1,(1-progress)*2);
  for(const p of s.particles){
    const x=s.x+p.vx*age,y=s.y+p.vy*age+(s.enemyKill?elapsed*elapsed*80:0);
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(p.spin*elapsed);
    ctx.fillStyle=s.color;
    filledShotHead(shotDiamond,p.size);
    ctx.fillStyle='#fff9ed';
    filledShotHead(shotDiamond,p.size*.44);
    ctx.restore();
  }
}
function paintScorePopups(){
  ctx.save();
  ctx.textAlign='center';
  ctx.lineJoin='round';
  ctx.lineWidth=3;
  ctx.strokeStyle='#35214d';
  ctx.fillStyle='#fff8b9';
  for(const popup of run.scorePopups){
    const progress=1-popup.t/scorePopupDuration;
    const x=clamp(popup.x,24,W-24),y=Math.max(17,popup.y-18-(reducedMotion.matches?0:progress*24));
    ctx.globalAlpha=Math.min(1,popup.t/.30);
    ctx.font=popup.heavy?'bold 22px MoonJua,system-ui':'bold 18px MoonJua,system-ui';
    const text='+'+popup.points;
    ctx.strokeText(text,x,y);ctx.fillText(text,x,y);
  }
  ctx.restore();
}
const bombMoonY=82,bombFlashAt=.11;
let bombGlowGradient;
const bombCraters=[[-22,-17,12],[20,-26,7],[24,15,14],[-13,27,7],[-37,11,4],[4,-5,4]];
function makeBombRain(enemies,bullets){
  const rain=[];
  const add=(x,y,hit)=>{
    const i=rain.length;
    const delay=.12+(i*17%61)/61*.55;
    const end=delay+.3+clamp(y/H,0,1)*.55;
    const size=10+(i*19%23)/23*9;
    rain.push({x,y,delay,end,size,hit,origin:W/2+(i*13%41)-20,spin:i*2.4});
  };
  // Stagger lanes and offscreen endpoints to fill the entire playfield.
  for(let i=0;i<84;i++)add(-12+(i*37%67)/66*(W+24),H+20+i*17%110,false);
  for(const enemy of enemies.slice(0,40))add(enemy.x,enemy.y,true);
  const count=Math.min(bullets.length,maxBullets,maxParticles-rain.length);
  for(let i=0;i<count;i++){
    const bullet=bullets[Math.floor(i*bullets.length/count)];
    add(bullet.x,bullet.y,true);
  }
  return rain;
}
function paintBombGlow(x,y,rx,ry,alpha){
  ctx.save();
  ctx.translate(x,y);ctx.scale(rx,ry);
  if(!bombGlowGradient){
    bombGlowGradient=ctx.createRadialGradient(0,0,0,0,0,1);
    bombGlowGradient.addColorStop(0,'#ffe5a0');
    bombGlowGradient.addColorStop(.45,'#ffcb655c');
    bombGlowGradient.addColorStop(1,'#ffb84d00');
  }
  ctx.globalAlpha*=alpha;
  ctx.fillStyle=bombGlowGradient;ctx.fillRect(-1,-1,2,2);
  ctx.restore();
}
// 1.37: 1.34에서 10단계 그림을 바꿀 때 같이 지워져 폭탄이 멈추던 문제 → 폭탄 별 그리기용으로 되살림
const goldenStarPoints=Array.from({length:10},(_,i)=>{
  const angle=i*Math.PI/5-Math.PI/2,arm=i%2?.52:1;
  return [Math.cos(angle)*arm,Math.sin(angle)*arm];
});
function goldenStar(radius,color){
  ctx.fillStyle=color;
  ctx.beginPath();
  ctx.moveTo(0,-radius);
  for(let i=1;i<goldenStarPoints.length;i++){
    const [x,y]=goldenStarPoints[i];
    ctx.lineTo(x*radius,y*radius);
  }
  ctx.closePath();ctx.fill();
}
function paintBombStar(x,y,size,angle,color){
  ctx.save();
  ctx.translate(x,y);ctx.rotate(angle);
  goldenStar(size,color);
  ctx.restore();
}
function paintBombEnemyBurst(s,elapsed){
  const reduced=reducedMotion.matches;
  const fade=clamp(s.t/s.life,0,1);
  ctx.save();
  ctx.globalAlpha=fade;
  paintBombGlow(s.x,s.y,38,38,.72);
  paintBombStar(s.x,s.y,17*(.55+.45*fade),reduced?0:elapsed*3,'#fff1bc');
  for(const [i,p] of s.particles.entries()){
    const travel=reduced?.13:.09+elapsed*1.9;
    paintBombStar(s.x+p.vx*travel,s.y+p.vy*travel,p.size*(.8+.7*fade),
      reduced?i:elapsed*p.spin+i,i%2?'#ffd06a':'#ffecaa');
  }
  if(s.points){
    ctx.globalAlpha=Math.min(1,s.t*5);
    ctx.fillStyle='#fff3c5';ctx.font='bold 13px MoonJua,system-ui';ctx.textAlign='center';
    ctx.fillText('+'+s.points,s.x,s.y-17-(reduced?0:elapsed*55));
  }
  ctx.restore();
}
function paintBombCurtain(age,flash){
  if(reducedMotion.matches)return;
  ctx.save();
  if(flash>0){
    ctx.globalAlpha=.26*flash;ctx.fillStyle='#ffc477';ctx.fillRect(0,0,W,H);
  }
  const sweep=clamp((age-.025)/(.38*bombStretch),0,1);
  const edge=42+(H+108)*sweep;
  ctx.globalAlpha=clamp(age/.07,0,1)*clamp((.63*bombStretch-age)/(.28*bombStretch),0,1);
  paintBombGlow(W/2,edge-20,W*.92,142,.48);
  for(let i=0;i<5;i++){
    paintBombGlow(34+i*73,(edge+48)/2,64,Math.max(35,(edge-48)/2+35),.24);
  }
  ctx.restore();
}
function paintBombMoon(age,flash){
  const reduced=reducedMotion.matches;
  const rise=clamp(age/.10,0,1);
  const y=bombMoonY+(reduced?0:30*(1-rise)**2);
  // 1.38: 달은 작게(61→40), 대신 달에서 원으로 퍼지는 빛살과 고리
  const radius=40+flash*3;
  const x=W/2;
  ctx.save();
  ctx.globalAlpha=(reduced?1:clamp(.3+rise,0,1))*clamp((bombDuration-age)/.31,0,1);
  if(!reduced)paintBombRays(x,y,age);
  paintBombGlow(x,y,96,84,.68+.32*flash);
  const disk=ctx.createLinearGradient(x-25,y-radius,x+28,y+radius);
  disk.addColorStop(0,flash>.35?'#fff7d3':'#ffedba');
  disk.addColorStop(1,flash>.35?'#ffd88a':'#edb36c');
  ctx.fillStyle=disk;ctx.beginPath();ctx.arc(x,y,radius,0,Math.PI*2);ctx.fill();
  const sc=radius/61;
  ctx.fillStyle='#dba36b';
  for(const [dx,dy,r] of bombCraters){
    ctx.beginPath();ctx.ellipse(x+dx*sc,y+dy*sc,r*sc,r*.84*sc,0,0,Math.PI*2);ctx.fill();
  }
  ctx.fillStyle='#efc48f';
  for(const [dx,dy,r] of bombCraters){
    ctx.beginPath();ctx.ellipse(x+(dx-1)*sc,y+(dy+2)*sc,r*.73*sc,r*.51*sc,0,0,Math.PI*2);ctx.fill();
  }
  ctx.restore();
}
// 1.38: 달에서 원으로 퍼지는 굵은 빛살 14줄(채운 쐐기, 천천히 돎) + 퍼져 나가는 빛 고리 2개
function paintBombRays(x,y,age){
  const grow=clamp((age-.04)/.5,0,1),ease=1-(1-grow)**3;
  const fade=clamp((bombDuration-.1-age)/.5,0,1);
  if(fade<=0||ease<=0)return;
  const reach=(H+120)*ease,count=14,turn=age*.35;
  ctx.save();
  ctx.globalCompositeOperation='lighter';
  for(let i=0;i<count;i++){
    const angle=turn+i*Math.PI*2/count;
    const wide=i%2?.05:.075;
    const beam=ctx.createLinearGradient(x,y,x+Math.cos(angle)*reach,y+Math.sin(angle)*reach);
    beam.addColorStop(0,`rgba(255,244,200,${.75*fade})`);
    beam.addColorStop(.55,`rgba(255,206,110,${.42*fade})`);
    beam.addColorStop(1,'rgba(255,180,90,0)');
    ctx.fillStyle=beam;
    ctx.beginPath();ctx.moveTo(x,y);
    ctx.arc(x,y,reach,angle-wide,angle+wide);
    ctx.closePath();ctx.fill();
  }
  for(const delay of [.05,.32]){
    const t=clamp((age-delay)/.75,0,1);
    if(t<=0||t>=1)continue;
    const r=50+t*(H*.95),band=18*(1-t)+6;
    ctx.globalAlpha=(1-t)*.7*fade;
    ctx.fillStyle='#ffe3a0';
    ctx.beginPath();ctx.arc(x,y,r+band,0,Math.PI*2);ctx.arc(x,y,r,0,Math.PI*2,true);ctx.fill();
  }
  ctx.restore();
}
function paintBombRain(age){
  if(reducedMotion.matches)return;
  ctx.save();
  for(const drop of run.bombRain){
    const {x,y,delay,end,size,hit,origin,spin}=drop;
    if(age<delay)continue;
    if(age>=end){
      const pop=(age-end)/.13;
      if(!hit||pop>=1)continue;
      ctx.globalAlpha=(1-pop)**1.5;
      paintBombStar(x,y,size*(.9-.55*pop),spin,'#fff0b7');
      for(let i=0;i<3;i++){
        const angle=spin+i*Math.PI*2/3,reach=5+pop*16;
        paintBombStar(x+Math.cos(angle)*reach,y+Math.sin(angle)*reach,4*(1-pop),angle,'#ffd170');
      }
      continue;
    }
    const progress=(age-delay)/(end-delay);
    const sx=origin+(x-origin)*progress;
    const sourceY=Math.min(bombMoonY,y);
    const sy=sourceY+(y-sourceY)*progress;
    const fade=clamp((age-delay)/.045,0,1)*clamp((bombDuration-.08-age)/.3,0,1);
    ctx.globalAlpha=fade;
    paintBombGlow(sx,sy-4,size*2.05,size*2.55,.72);
    paintBombStar(sx,sy,size,spin+progress,hit?'#fff1bd':'#ffe08a');
  }
  ctx.restore();
}
function paint(){
  paintBackground();
  const bombActive=run.bombTime>0;
  const bombAge=bombDuration-run.bombTime;
  const bombFlash=bombActive&&!reducedMotion.matches?clamp(1-Math.abs(bombAge-bombFlashAt)/.055,0,1):0;
  ctx.save();
  if(!reducedMotion.matches){
    if(bombFlash>0){
      const kick=3*bombFlash,angle=bombAge*130;
      ctx.translate(Math.cos(angle)*kick,Math.sin(angle)*kick*.65);
    }else if(run.heavyShake>0){
      const t=run.heavyShake,kick=t/.22*run.shakeStrength;
      ctx.translate(Math.sin(t*155)*kick,Math.cos(t*115)*kick*.42);
    }else if(run.enemyKillShake>0){
      const t=run.enemyKillShake,kick=(run.killShakePx||3)*t/enemyKillShakeDuration;
      ctx.translate(Math.sin(t*155)*kick,Math.cos(t*120)*kick*.35);
    }else if(run.flash)ctx.translate(Math.sin(run.flash*140)*run.flash*18,0);
  }
  if(bombActive)paintBombCurtain(bombAge,bombFlash);
  if(run.escort)paintEscort(run.escort);
  if(run.extra&&run.clock<1.25){
    ctx.fillStyle='#ffe9ab';ctx.font='bold 22px MoonJua,system-ui';ctx.textAlign='center';
    if(run.extra.kind==='shield'){
      ctx.fillText('방패 편대',W/2,330);
      ctx.font='14px MoonJua,system-ui';ctx.fillStyle='#dbc9f5';
      ctx.fillText('방패를 깨거나 빛나는 지휘 별을 공격',W/2,354);
    }
  }
  for(const e of run.enemies){
    paintEntry(e);
    if(e.y<=-20)continue;
    if(e.phase==='escort'){
      if(!e.dead)paintRescueMoth(e);
      continue;
    }
    if(e.shieldHp>0){
      enemySprite(enemiesArt.shield,e,30,27);
      const ratio=e.shieldHp/shieldHealth[run.mode];
      if(ratio<=2/3){
        ctx.strokeStyle=enemyFlashing(e)?'#63567d':'#fff2c2';
        ctx.lineWidth=1.5;ctx.beginPath();
        ctx.moveTo(e.x+2,e.y-10);ctx.lineTo(e.x-3,e.y-3);
        ctx.lineTo(e.x+1,e.y+1);ctx.lineTo(e.x-5,e.y+8);
        if(ratio<=1/3){
          ctx.moveTo(e.x-3,e.y-3);ctx.lineTo(e.x-10,e.y-5);
          ctx.moveTo(e.x+1,e.y+1);ctx.lineTo(e.x+7,e.y+2);ctx.lineTo(e.x+10,e.y+7);
        }
        ctx.stroke();
      }
      continue;
    }
    if(e.phase==='extra'&&e.kind==='leader'){
      enemySprite(enemiesArt.commander,e,35,35);
      ctx.strokeStyle=e.open?'#ffefbb':'#8a84a8';ctx.strokeRect(e.x-18,e.y-18,36,36);continue;
    }
    if(e.phase==='warning'){
      ctx.strokeStyle='#ff9479';ctx.setLineDash(warningDash);ctx.beginPath();
      ctx.moveTo(e.x,e.y+16);ctx.lineTo(run.x,run.y-30);ctx.stroke();ctx.setLineDash(solidLine);
    }
    if(e.commander){ctx.fillStyle='#ffc76b';pixelStar(e.x,e.y,23);}
    const size=e.big?56:e.small?24:e.phase==='shadowMinion'?23:31; // 1.52: 큰별·작은 별
    enemySprite(enemyArt(e),e,size,size);
    if(e.kind==='rear'&&e.open){ctx.strokeStyle='#9ef9e7';ctx.strokeRect(e.x-17,e.y-17,34,34);}
  }
  for(const e of run.hitGhosts){
    const scale=1.2,base=e.big?56:e.small?24:31;
    const art=enemyArt(e);
    enemySprite(art,e,base*scale,base*scale);
  }
  const defeatedBoss=run.boss;
  if(defeatedBoss?.victoryTime!==undefined&&defeatedBoss.victoryTime<2.42){
    ctx.save();
    ctx.globalAlpha=.88-defeatedBoss.victoryTime*.23;
    const shake=reducedMotion.matches?0:Math.sin(defeatedBoss.victoryTime*39)*2;
    drawSprite(ctx,enemiesArt.finalBoss,defeatedBoss.x+shake,defeatedBoss.y,88,62);
    ctx.restore();
  }
  if(run.boss?.hp>0){
    const b=run.boss;
    const final=run.area===5;
    if(b.shadowPhase?.warning){
      const age=(run.clock-b.shadowPhase.started)%midBossPatternDuration;
      const twitch=reducedMotion.matches?0:Math.sin(age*52)*3*(1-age/midBossWarning);
      ctx.save();
      ctx.translate(twitch,0);
      ctx.filter='brightness('+(reducedMotion.matches?1.4:1.55+Math.sin(age*25)*.45)+')';
    }
    enemySprite(final?enemiesArt.finalBoss:enemiesArt.midBoss,b,final?88:76,final?62:50);
    const coreY=b.y+(final?4:2);
    if(b.open){
      ctx.strokeStyle='#fff2ac';ctx.strokeRect(b.x-10,coreY-9,20,18);
    }else{
      ctx.fillStyle='#52336f';ctx.fillRect(b.x-7,coreY-6,14,12);
      ctx.strokeStyle='#8770aa';ctx.strokeRect(b.x-8,coreY-7,16,14);
    }
    if(b.shadowPhase?.warning)ctx.restore();
  }
  if(run.satellite?.hp>0&&run.boss?.hp>0){
    const s=run.satellite;
    enemySprite(enemiesArt.satellite,s,42,33);
    ctx.fillStyle='#51394e';ctx.fillRect(s.x-15,s.y-23,30,3);
    ctx.fillStyle='#ffb6d7';ctx.fillRect(s.x-15,s.y-23,30*s.hp/s.maxHp,3);
    if(s.warning){
      ctx.fillStyle='#fff2a6';ctx.font='bold 13px MoonJua,system-ui';ctx.textAlign='center';
      ctx.fillText('!',s.x,s.y-29);
    }
  }
  paintFormationWarnings();
  for(const s of run.shots)beam(s);
  for(const d of run.drops){
    if(d.fall===1.55&&d.type!=='companion'){ // 1.53: 빠른 아이템은 꼬리 빛
      const g=ctx.createLinearGradient(d.x,d.y-46,d.x,d.y-6);g.addColorStop(0,'rgba(255,255,255,0)');g.addColorStop(1,itemColors[d.type]||'#fff');
      ctx.save();ctx.globalAlpha=.75;ctx.fillStyle=g;ctx.fillRect(d.x-4,d.y-46,8,40);ctx.restore();
    }
    paintItem(d);
  }
  for(const s of run.sparks){
    const elapsed=s.life-s.t,fade=Math.min(1,s.t*5);
    const staticDebris=reducedMotion.matches&&(s.enemyHit||s.enemyKill||s.hit||s.destroyed||s.kill);
    if(s.bomb){
      paintBombEnemyBurst(s,elapsed);
      continue;
    }
    if(staticDebris){
      ctx.globalAlpha=s.t/s.life;
      ctx.fillStyle=s.color;
      for(const p of s.particles.slice(0,3)){
        ctx.fillRect(s.x+p.vx*.07,s.y+p.vy*.07,p.size,p.size);
      }
    }else if(s.enemyHit||s.enemyKill){
      paintEnemyBurst(s,elapsed);
      continue;
    }
    if(s.hook){
      const reduced=reducedMotion.matches;
      const radius=reduced?hookRadius:hookRadius*(.76+.24*elapsed/s.life);
      ctx.globalAlpha=s.t/s.life*(reduced?.55:1);
      ctx.fillStyle=s.color;
      ctx.beginPath();
      ctx.arc(s.x,s.y,radius,0,Math.PI*2);
      ctx.moveTo(s.x+radius-5,s.y);
      ctx.arc(s.x,s.y,radius-5,0,Math.PI*2);
      ctx.fill('evenodd');
    }
    if(s.scale){
      ctx.save();ctx.translate(s.x,s.y);ctx.scale(s.scale,s.scale);ctx.translate(-s.x,-s.y);
    }
    if((s.heavy||s.kill)&&!reducedMotion.matches){
      if(s.kill)softRing(s.x,s.y,10+elapsed*94,5,s.color,fade*.62);
      else softRing(s.x,s.y,15+elapsed*105,7,s.color,fade*.65);
    }
    if(!staticDebris&&!s.hook&&elapsed<(s.destroyed?.075:.055)){
      const radius=s.heavy&&!reducedMotion.matches?19:s.destroyed?14:s.hit?9:5;
      const glow=ctx.createRadialGradient(s.x,s.y,0,s.x,s.y,radius);
      glow.addColorStop(0,'#fff4db');glow.addColorStop(.4,s.color);glow.addColorStop(1,s.color+'00');
      ctx.globalAlpha=.8-elapsed*7;ctx.fillStyle=glow;
      ctx.fillRect(s.x-radius,s.y-radius,radius*2,radius*2);
    }
    if(!staticDebris)ctx.globalAlpha=fade;
    if(!staticDebris)for(const p of s.particles){
      const age=s.destroyed?elapsed*(1-elapsed*.45):elapsed;
      const x=s.x+p.vx*age,y=s.y+p.vy*age+(s.destroyed?elapsed*elapsed*135:0);
      ctx.fillStyle=p.size%3===1?'#fff0c6':s.color;
      if(s.destroyed){
        ctx.save();ctx.translate(x,y);ctx.rotate(p.spin*elapsed);
        ctx.fillRect(-p.size/2,-p.size/2,p.size*1.5,p.size);
        ctx.restore();
      }else ctx.fillRect(x,y,p.size,p.size);
    }
    if(s.scale)ctx.restore();
    if(s.points){
      ctx.fillStyle='#fff3c5';ctx.font='bold 13px MoonJua,system-ui';ctx.textAlign='center';
      ctx.fillText('+'+s.points,s.x,s.y-17-(reducedMotion.matches?0:elapsed*55));
    }
  }
  ctx.globalAlpha=1;
  paintScorePopups();
  if(bombActive){
    paintBombMoon(bombAge,bombFlash);
    paintBombRain(bombAge);
  }
  for(const b of run.bullets){
    if(b.meteor){
      ctx.fillStyle='#ea754d';pixelStar(b.x,b.y,14);
      ctx.fillStyle='#ffe39e';pixelStar(b.x,b.y,7);
      continue;
    }
    // 1.50: 큰 탄 없앰(사용자) → 한 가지 크기, 색 두 가지(주황 6 : 노랑 4). 판정 크기는 그대로
    if(b.tint===undefined)b.tint=Math.random()<.4;
    const body=b.spiral?'#a28cff':b.irregular?'#ef81d0':b.tint?'#ffd84d':'#ff806f';
    ctx.fillStyle=body;ctx.fillRect(b.x-5,b.y-6,10,12);
    ctx.fillStyle=b.irregular?'#fff0f4':b.tint?'#fffbe0':'#ffe0b0';ctx.fillRect(b.x-2.5,b.y-3.5,5,6);
    if(b.irregular){
      ctx.fillStyle='#ae538e';ctx.fillRect(b.x-b.vx*.033-1,b.y-9,3,4);
    }
  }
  if(run.pickupRing>0){
    const {x,y,color}=run.pickupOrigin;
    const progress=1-run.pickupRing/.42;
    softRing(x,y-3,23+progress*(reducedMotion.matches?12:43),6,color,(1-progress)*.7);
  }
  if(run.companionGlow>0){
    const pulse=reducedMotion.matches?.5:.5+.5*Math.sin(run.companionGlow*10);
    softRing(run.x,run.y-2,32+pulse*3,8,'#ffb9dc',.36+pulse*.24);
    softRing(run.x,run.y-2,26,5,'#ffe1a6',.48);
  }
  if(bombActive&&!reducedMotion.matches)paintBombGlow(run.x,run.y-2,32,29,.48*run.bombTime/bombDuration);
  const flicker=run.companionGlow>0?(run.companionGlow>.8?6:14):14;
  if(!run.invincible||run.hitStop>0||reducedMotion.matches||Math.floor(run.invincible*flicker)%2===0){
    const power=run.preview>0?maxPower:run.power;
    ship(ctx,run.x,run.y,power);
    if(run.shield>0&&(run.shield>1||Math.floor(run.shield*8)%2===0))paintShieldBubble(run.x,run.y-2); // 1.49: 사용자 선택 B(빛 방울+방패 배지)
  }
  const broke=run.clock-(run.shieldBreakAt??-9);
  if(broke>=0&&broke<.4){ // 1.49: 보호막 깨짐 — 고리가 크게 퍼지며 사라짐
    const k=broke/.4;
    ctx.save();ctx.globalAlpha=1-k;ctx.shadowBlur=16;ctx.shadowColor='#8fd6ff';
    ctx.strokeStyle='#e8fbff';ctx.lineWidth=6*(1-k)+1;
    ctx.beginPath();ctx.arc(run.x,run.y-2,27+k*34,0,Math.PI*2);ctx.stroke();ctx.restore();
  }
  if(run.muzzle&&!reducedMotion.matches)muzzleFlash(run.x,run.y-20,run.muzzleWeapon,run.muzzle);
  const showWings=run.support>0&&!run.escort;
  if(showWings){
    for(const [i,id] of run.wings.entries())drawCompanion(wingX(i),run.y+3,companions[id]);
  }
  for(const [i,id] of run.escorts.slice(0,visibleItemCount()).entries()){
    const x=itemCompanionX(i);
    const y=itemCompanionY(x);
    drawCompanion(x,y,companions[id]);
    for(let block=0;block<escortBlocks;block++){
      ctx.fillStyle=block<run.escortHealth[i]?'#ffe39a':'#392751';
      ctx.strokeStyle='#ffe39a';ctx.lineWidth=1;
      ctx.beginPath();ctx.arc(x+(block-1)*8,y+20,2.5,0,Math.PI*2);ctx.fill();ctx.stroke();
    }
  }
  const counter=run.escort?.result==='counter'?run.escort.special:null;
  const special=run.escort?.result==='join'?null:counter||run.special;
  if(special?.id===1){
    const {x,y}=counter?rescueWingPosition():run;
    const w=counter?15:9,bottom=y-26;
    ctx.save();ctx.globalAlpha=.55; // 1.43: 광선 기둥을 반쯤 비치게(적·탄이 보이게)
    ctx.fillStyle='#ffe375';ctx.fillRect(x-w,4,2*w,bottom);
    ctx.globalAlpha=.85;ctx.fillStyle='#fff5d3';ctx.fillRect(x-w/3,4,2*w/3,bottom);
    ctx.restore();
  }else if(special?.id===2&&counter){
    const {x,y}=rescueWingPosition();
    const radius=63+5*Math.sin((run.clock-run.escort.launched)*9);
    ctx.fillStyle='#75d5ff66';
    ctx.beginPath();ctx.arc(x,y,radius,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#b7edff40';
    ctx.beginPath();ctx.arc(x,y,radius-9,0,Math.PI*2);ctx.fill();
  }else if(special?.id===2){
    ctx.strokeStyle='#8fd6ff';ctx.lineWidth=3;
    ctx.beginPath();ctx.arc(run.x,run.y,friendshipRadius,0,Math.PI*2);ctx.stroke();
  }
  if(run.pickup?.time>0){
    const {text,color,time,duration}=run.pickup;
    ctx.fillStyle=color;ctx.textAlign='center';ctx.font=duration?'bold 21px MoonJua,system-ui':'bold 15px MoonJua,system-ui';
    const lines=text.split('\n');
    const margin=Math.min(W/2,Math.ceil(Math.max(...lines.map(line=>ctx.measureText(line).width))/2)+8);
    const x=clamp(run.x,margin,W-margin),y=run.y-43-(duration&&!reducedMotion.matches?(duration-time)*21:0);
    ctx.strokeStyle='#2d1c43';ctx.lineWidth=4;
    lines.forEach((line,i)=>{
      const baseline=y-(lines.length-1-i)*23;
      ctx.strokeText(line,x,baseline);ctx.fillText(line,x,baseline);
    });
  }
  ctx.restore();
  // 1.37: 사용자 요청으로 끼어들기 경고 화살표는 그리지 않음(등장 타이밍은 그대로)
  paintCombatNotices();
  if(run.escort?.result==='counter'&&run.clock-run.escort.launched<.9){ // 1.43: 가운데 → 위쪽 띠, 작고 짧게
    ctx.fillStyle='#2c153d';ctx.fillRect(W/2-78,84,156,34);
    ctx.fillStyle='#fff0a1';ctx.font='900 21px MoonJua,system-ui';ctx.textAlign='center';
    ctx.fillText('합동 반격!',W/2,108);
  }
  if(!run.squadNotice&&!run.escort&&!run.enemies.length&&(run.boss?.hp<=0||run.breakthrough?.group===breakthroughCount)){
    ctx.fillStyle='#ffe6a6';ctx.font='bold 20px MoonJua,system-ui';ctx.textAlign='center';
    ctx.fillText(run.boss?(run.boss.victoryTime<2.42?'':run.boss.name+' 격파!') : '돌파 성공!',W/2,294);
  }
}
window.moonlightArcade.register('rabbit',{
  unlocked:()=>true,
  start(difficulty=0){
    mode=difficulty;
    get('home').hidden=true;get('game').hidden=false;start();paint();
  }
});
get('back').onclick=home;
get('finish').onclick=home;
get('pause').onclick=pause;
bombButton.onclick=triggerBomb;
get('action').onclick=()=>{
  if(state==='over')start();
  else if(['finalSelect','rescueRetry'].includes(state)){
    if(state==='finalSelect'){
      const others=run.team.filter(id=>id!==run.selected);
      setWings(others.length?[run.selected,others[Math.floor(Math.random()*others.length)]]:[run.selected]); // 1.51: 다른 동료가 없으면 빈 칸이 들어가 화면이 멈추던 오류
      run.stage=rescueStage+1;
    }else{
      resetCombatEffects();
      run.drops=[];run.pickup=null;
      run.score=run.rescueScore;
      run.bombs=run.rescueBombs;
      Object.assign(run,run.rescueHealth);
      Object.assign(run,snapshotItemCompanions(run.rescueCompanions));
    }
    const finalGift=state==='finalSelect';
    wave();state='playing';get('overlay').hidden=true;hud();focusBoard();
    if(finalGift)giftBomb();
    resumeGameAudio();
  }
  else if(state==='paused'){
    state='playing';get('overlay').hidden=true;syncBombButton();focusBoard();resumeGameAudio();
  }
};
board.onpointerdown=e=>{
  if(state!=='playing'||drag)return;
  focusBoard();
  const {left,top,width,height}=board.getBoundingClientRect();
  const shipX=dragTarget?.x??run.x;
  let shipY=dragTarget?.y??run.y;
  if(e.pointerType==='touch'&&width&&height){
    const fingerY=(e.clientY-top)*H/height;
    const fingerX=(e.clientX-left)*W/width;
    const clearance=38*H/height;
    if(Math.abs(shipX-fingerX)<50&&Math.abs(shipY-fingerY)<clearance){
      shipY=clamp(Math.min(shipY,fingerY-clearance),minY,maxY);
      dragTarget={x:shipX,y:shipY};
    }
  }
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,
    shipX,shipY,width,height};
  board.setPointerCapture(e.pointerId);
};
function resizeDrag(){
  if(!drag)return;
  const {width,height}=board.getBoundingClientRect();
  if(width===drag.width&&height===drag.height)return;
  Object.assign(drag,{width,height,x:drag.lastX,y:drag.lastY,
    shipX:dragTarget?.x??run.x,shipY:dragTarget?.y??run.y});
}
new ResizeObserver(resizeDrag).observe(board);
board.onpointermove=e=>{
  if(drag?.id===e.pointerId&&state==='playing'){
    resizeDrag();
    if(!drag.width||!drag.height)return;
    drag.lastX=e.clientX;drag.lastY=e.clientY;
    dragTarget={
      x:clamp(drag.shipX+(e.clientX-drag.x)*W/drag.width,22,W-22),
      y:clamp(drag.shipY+(e.clientY-drag.y)*H/drag.height,minY,maxY)
    };
  }
};
board.onlostpointercapture=board.onpointerup=board.onpointercancel=e=>{
  if(drag?.id===e.pointerId)drag=null;
};
function inputKey(event){
  return moveKeys.has(event.code)?event.code:event.key;
}
document.addEventListener('keydown',e=>{
  const key=inputKey(e);
  if(state==='playing'&&moveKeys.has(key)&&!e.ctrlKey&&!e.altKey&&!e.metaKey){
    e.preventDefault();
    keys.add(key);
  }
  if(!e.ctrlKey&&!e.altKey&&!e.metaKey){
    const space=e.code==='Space'||e.key===' ';
    if(space&&state==='playing'&&get('overlay').hidden&&!get('soundPanel').open)e.preventDefault();
    if(!e.repeat&&(space||['KeyB','KeyZ','KeyX'].includes(e.code)||['b','z','x'].includes(e.key?.toLowerCase()))&&canUseBomb()){
      e.preventDefault();
      triggerBomb();
    }
  }
  if(e.key==='Escape'&&!e.repeat)pause();
},true);
document.addEventListener('keyup',e=>keys.delete(inputKey(e)),true);
window.addEventListener('blur',()=>{
  bossMusicBlurred=true;
  pause();
  syncBattleTone();
});
window.addEventListener('focus',()=>{
  bossMusicBlurred=false;
  syncBattleTone();
});
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();syncSound();});
function paintEnding(){
  const t=run.ending;
  ctx.fillStyle='#1f1536';ctx.fillRect(0,0,W,H);
  ctx.fillStyle='#9874bb';
  for(const [x,y,size] of stars)ctx.fillRect(x,y,size,size);
  ctx.fillStyle='#ffe5a9';ctx.beginPath();ctx.arc(180,230,77,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#bd87cf';ctx.fillRect(155,227,50,35);
  ctx.fillStyle='#8b5b9e';ctx.beginPath();
  ctx.moveTo(150,230);ctx.lineTo(180,203);ctx.lineTo(210,230);ctx.fill();
  ctx.fillStyle='#fff1b6';ctx.fillRect(163,235,8,8);ctx.fillRect(188,235,8,8);
  ctx.fillStyle='#6f468b';ctx.fillRect(175,243,10,19);
  const travel=clamp((t-2.6)/4.1,0,1);
  const y=420-183*travel;
  const spread=1-.69*travel;
  ship(ctx,180,y+49,0);
  for(const [i,id] of run.team.entries()){
    const x=180+(i-2)*47*spread;
    const bounce=Math.sin(t*8+i)*9*(1-travel);
    drawCompanion(x,y+bounce,companions[id],travel===0);
    if(travel===0){ctx.fillStyle=companions[id].color;ctx.fillRect(x-2,y-39+Math.sin(t*6+i)*8,4,4);}
  }
  ctx.fillStyle='#fff0c7';ctx.font='bold 25px MoonJua,system-ui';ctx.textAlign='center';
  ctx.fillText(t<2.6?'다섯 토끼가 다시 모였어요!':'우리 집으로!',180,100);
  ctx.font='16px MoonJua,system-ui';ctx.fillText(difficulties[run.mode]+' 완주 · 점수 '+run.score,180,135);
}
let lastAudioState;
function frame(now){
  const dt=Math.min(.032,(now-last)/1000);last=now;
  if(musicSilenceUntil&&now>=musicSilenceUntil){
    musicSilenceUntil=0;syncBattleTone();
  }
  if(state==='playing'){
    killSoundPlayed=false;
    if(!reducedMotion.matches)backgroundTime+=dt;
    for(const key of combatTimers){
      if(run[key]>0)run[key]=Math.max(0,run[key]-dt);
    }
    run.scorePopups=run.scorePopups.filter(popup=>(popup.t-=dt)>0);
    const held=reducedMotion.matches?0:Math.min(dt,run.hitStop||0);
    run.hitStop=held?Math.max(0,run.hitStop-held):0;
    advanceBomb(dt);
    if(dt>held)update(dt-held);
    if(state!=='ending'){
      paint();
      run.hitGhosts.length=0;
      for(const e of run.enemies)if(e.whiteFrames)e.whiteFrames--;
      if(run.boss?.whiteFrames)run.boss.whiteFrames--;
      if(run.satellite?.whiteFrames)run.satellite.whiteFrames--;
    }
  }
  if(state==='ending'){
    if(!document.hidden)run.ending+=dt;
    if(run.ending>=endingDuration)home();else paintEnding();
  }
  if((state==='playing'||state==='finalSelect')&&run.friendMusicTail>0&&!document.hidden){
    run.friendMusicTail=Math.max(0,run.friendMusicTail-dt);
    if(!run.friendMusicTail)syncBattleTone();
  }
  syncBombButton();
  if(state!==lastAudioState){lastAudioState=state;syncSound();}
  if((state==='playing'||rescueMusicOverlay())&&
    (bossMusicMix!==bossMusicTarget||friendMusicMix!==friendMusicTarget||
      !friendMusicLoad&&now>=friendRetryAt&&soundOn&&!document.hidden&&
        audioContext?.state==='running'))syncBattleTone();
  requestAnimationFrame(frame);
}
home();
requestAnimationFrame(frame);
})();
