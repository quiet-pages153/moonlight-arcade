(() => {
'use strict';
const get = id => document.getElementById('sb-' + id);
const shell = get('game'), canvas = get('board'), ctx = canvas.getContext('2d');
const stage = shell.querySelector('.sb-stage'), scene = stage.querySelector('.sb-scene');
const field = get('field'), gauge = get('stars'), starSlots = [...gauge.children];
const width = 10, height = 18, unit = 32;
const boardWidth = width * unit, boardHeight = height * unit;
const activeModes = ['play','lesson'];
const rowScores = [0,100,260,460,740];
const ghostDash = [4,4], solidLine = [];
const clearStrengths = [0,.45,.72,.86,1];
const blockSymbols = {O:'✦',T:'◇',J:'☾',S:'✿'};
const pieces = {
  I: [[0,1],[1,1],[2,1],[3,1]], O: [[1,0],[2,0],[1,1],[2,1]],
  T: [[1,0],[0,1],[1,1],[2,1]], J: [[0,0],[0,1],[1,1],[2,1]],
  L: [[2,0],[0,1],[1,1],[2,1]], S: [[1,0],[2,0],[0,1],[1,1]],
  Z: [[0,0],[1,0],[1,1],[2,1]]
};
const colors = {I:'#68cdeb',O:'#ffd080',T:'#bd91ed',J:'#819eff',L:'#fca777',S:'#88d9b9',Z:'#ed8eb7'};
const tileArt = {};
if (typeof Image === 'function') {
  const sources = {I:"assets/blocks/sky.png",O:"assets/blocks/gold.png",T:"assets/blocks/purple.png",
    J:"assets/blocks/blue.png",L:"assets/blocks/peach.png",S:"assets/blocks/mint.png",Z:"assets/blocks/pink.png"};
  for (const [type,src] of Object.entries(sources)) {
    tileArt[type] = new Image();
    tileArt[type].src = src;
  }
}
const testMode = typeof location !== 'undefined' && (new URLSearchParams(location.search).has('block-test') || location.hash === '#block-test' || document.documentElement?.hasAttribute('data-block-test'));
const storageKey = testMode ? 'moonlight-starlight-blocks-test-v1' : 'moonlight-starlight-blocks-v1';
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const empty = () => Array(width).fill(null);
let record = {score:0, combo:0, learned:false, muted:false, musicMuted:false, wins:0, bestTime:null};
function readRecord() {
  try {
    const {homeCard, ...savedRecord} = JSON.parse(localStorage.getItem(storageKey) || '{}') || {};
    return savedRecord;
  }
  catch { return {}; }
}
Object.assign(record, readRecord());
const save = () => {
  try {
    localStorage.setItem(storageKey, JSON.stringify(record));
  } catch {}
};
let state, frameId, lastTime, pointer, audio;
const fallTimes = [910,660,500,400,340,290,255,225,200,180];
const finishLines = 60;
const fallInterval = level => fallTimes[level-1];
function formatTime(ms) {
  const tenths = Math.floor(ms/100);
  return String(Math.floor(tenths/600)).padStart(2,'0')+':'+
    String(Math.floor(tenths/10)%60).padStart(2,'0')+'.'+tenths%10;
}
const attacksByLevel = {
  3:[[1,1]], 4:[[1,1],[3,1]], 5:[[1,2]], 6:[[1,1],[3,1],[4,1]],
  7:[[1,3]], 8:[[1,2],[3,1]], 9:[[1,3],[3,2]], 10:[[1,2],[3,2]]
};
const valid = (piece, board = state.board) => piece.cells.every(([cx,cy]) => {
  const x = cx + piece.x, y = cy + piece.y;
  return x >= 0 && x < width && y >= 0 && y < height && !board[y][x];
});
function fillQueue() {
  while (state.queue.length < 3) {
    const bag = Object.keys(pieces);
    for (let i = bag.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [bag[i],bag[j]] = [bag[j],bag[i]];
    }
    state.queue.push(...bag);
  }
}
function spawn() {
  fillQueue();
  const type = state.queue.shift();
  state.active = {type, cells:pieces[type], x:3, y:0};
  state.elapsed = state.lockTime = state.resets = 0;
  state.contacted = false;
  state.motion = null;
  if (!valid(state.active)) {
    state.active = null;
    finish();
  }
}
function grounded() { return !valid({...state.active, y:state.active.y + 1}); }
function toast(message, duration = 1450) {
  get('notice').textContent = message;
  get('notice').hidden = false;
  state.toastUntil = performance.now()+duration;
}
const clips = {drop:"assets/blocks/soft-drop.wav",land:"assets/blocks/land.wav",hard:"assets/blocks/hard-land.wav",clear:"assets/blocks/clear.wav"};
const clearClips = ["assets/blocks/clear-1.wav","assets/blocks/clear-2.wav","assets/blocks/clear-3.wav","assets/blocks/clear-4.wav"];
const fallback = {};
let music, musicBeat = -1;
let audioNeedsTap = false;
function showAudioPrompt() {
  get('audio-enable').hidden = !audioNeedsTap || (record.muted && record.musicMuted) ||
    !activeModes.includes(state?.mode);
}
const musicBeatLength = 60/116/2;
function musicPressure() {
  if (!music || music.paused || record.musicMuted) return;
  const top = state.board.findIndex(row => row.some(Boolean));
  const pressured = state.level >= 5 || (top >= 0 && top <= 6);
  music.playbackRate = pressured ? 1.065 : 1;
  const beat = Math.floor(music.currentTime/musicBeatLength);
  if (beat === musicBeat) return;
  musicBeat = beat;
  if (!pressured || record.muted || audio?.state !== 'running') return;
  const clock = audio.currentTime;
  const pulse = audio.createOscillator();
  const envelope = audio.createGain();
  pulse.type = 'triangle';
  pulse.frequency.setValueAtTime(beat%4===0 ? 155 : 465,clock);
  pulse.frequency.exponentialRampToValueAtTime(beat%4===0 ? 58 : 210,clock+.065);
  envelope.gain.setValueAtTime(beat%4===0 ? .12 : .048,clock);
  envelope.gain.exponentialRampToValueAtTime(.001,clock+.085);
  pulse.connect(envelope).connect(audio.destination);
  pulse.start(clock);
  pulse.stop(clock+.09);
}
function syncMusic() {
  if (typeof Audio !== 'function') return;
  try {
    const playing = state?.mode === 'play' || (state?.mode === 'power' && state.beforeAim === 'play');
    if (record.musicMuted || shell.hidden || !playing) {
      music?.pause();
      return;
    }
    if (!music) {
      music = new Audio("assets/blocks/starlight-cloud-circuit.mp3");
      music.loop = true;
      music.volume = .25;
    }
    if (music.paused) music.play().then(() => {
      audioNeedsTap = false;
      showAudioPrompt();
    }).catch(() => {
      if (music.paused && state?.mode === 'play' && !record.musicMuted && !shell.hidden) {
        audioNeedsTap = true;
        showAudioPrompt();
      }
    });
  } catch {}
}
function playClip(name, volume = 1) {
  if (typeof Audio !== 'function') return;
  try {
    const clip = fallback[name] ||= new Audio(clips[name] || name);
    clip.volume = volume;
    clip.currentTime = 0;
    clip.play().catch(() => {});
  } catch {}
}
function sound(notes) {
  if (record.muted) return;
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) { if (notes.length) playClip('clear'); return; }
  try {
    audio ||= new Audio();
    if (audio.state !== 'running') {
      audio.resume().then(() => {
        if (record.musicMuted) {
          audioNeedsTap = false;
          showAudioPrompt();
        }
      }).catch(() => {
        audioNeedsTap = true;
        showAudioPrompt();
      });
      if (notes.length) playClip('clear');
      return;
    }
    const time = audio.currentTime;
    notes.forEach((freq,i) => {
      const start = time + i * .055;
      const wave = audio.createOscillator(), gain = audio.createGain();
      wave.type = 'sine';
      wave.frequency.value = freq;
      gain.gain.setValueAtTime(.001,start);
      gain.gain.exponentialRampToValueAtTime(.09,start+.014);
      gain.gain.exponentialRampToValueAtTime(.001,start+.22);
      wave.connect(gain).connect(audio.destination);
      wave.start(start);
      wave.stop(start+.23);
    });
  } catch { if (notes.length) playClip('clear'); }
}
function unlockGameAudio() {
  if (shell.hidden || !state) return;
  sound([]);
  syncMusic();
}
function landingSound(hard, clearing) {
  if (record.muted) return;
  if (audio?.state !== 'running') { playClip(hard ? 'hard' : 'land',hard ? .75 : .62); return; }
  const time = audio.currentTime;
  const strength = clearing ? .65 : 1;
  clearTone(time,hard ? 220 : 185,hard ? 72 : 93,(hard ? .29 : .19)*strength,.086,'triangle');
  playPowerNoise(time,(hard ? .065 : .038)*strength,950);
}
function update() {
  const score = get('score');
  get('clock').textContent = formatTime(state.runTime);
  get('wins').textContent = record.wins+'회';
  get('best-score').textContent = record.score.toLocaleString('ko-KR');
  get('best-time').textContent = record.bestTime === null ? '—' : formatTime(record.bestTime);
  get('reset-wins').hidden = state.mode !== 'paused';
  get('open-test').hidden = testMode || state.mode !== 'paused';
  get('reset-wins').disabled = record.wins === 0;
  score.textContent = state.score.toLocaleString('ko-KR');
  score.setAttribute('data-wide',score.textContent.length > 5 ? 'true' : 'false');
  get('level').textContent = state.level;
  get('combo').textContent = state.combo;
  updatePowers();
  updateDanger();
  get('mute').textContent = record.muted ? '효과음 끔 · 눌러 켜기' : '효과음 켬 · 눌러 끄기';
  get('mute').setAttribute('aria-pressed',String(!record.muted));
  get('music').textContent = record.musicMuted ? '배경음악 끔' : '배경음악 켬';
  get('music').setAttribute('aria-pressed',String(!record.musicMuted));
  syncMusic();
  showAudioPrompt();
  const preview = get('next');
  preview.replaceChildren(...state.queue.slice(0,2).map(type => {
    const grid = document.createElement('span');
    grid.className = 'sb-mini';
    const cells = pieces[type];
    const left = Math.min(...cells.map(([x]) => x));
    const top = Math.min(...cells.map(([,y]) => y));
    for (const [x,y] of cells) {
      const block = tileArt[type].cloneNode();
      block.alt = '';
      block.style.gridArea = (y-top+1) + '/' + (x-left+1);
      grid.append(block);
    }
    return grid;
  }));
}
function canAim() {
  return !state.dropFlight && (state.mode === 'lesson' || (state.mode === 'play' && !!state.active));
}
function updatePowers() {
  gauge.setAttribute('aria-label','별빛 '+state.charge+'/5');
  starSlots.forEach((slot,i) => slot.classList.toggle('ready',i < state.charge));
  const aiming = state.mode === 'aim';
  for (const [id,cost] of [['meteor',3],['cross',5]]) {
    const button = get(id);
    button.disabled = !(aiming || canAim()) || state.charge < cost;
    button.setAttribute('aria-pressed',String(aiming && state.cost === cost));
  }
  get('pause').disabled = state.mode === 'lesson';
  canvas.classList.toggle('sb-full',state.charge === 5);
}
function remember() {
  record.score = Math.max(record.score,state.score);
  record.combo = Math.max(record.combo,state.bestCombo);
  save();
}
function panel(title, message, primary, secondary = '오락실') {
  get('panel-title').textContent = title;
  get('panel-message').textContent = message;
  get('primary').textContent = primary;
  get('secondary').textContent = secondary;
  const dialog = get('panel');
  const panelHost = state.mode === 'ended' ? field : shell;
  if (dialog.parentElement !== panelHost) panelHost.append(dialog);
  get('panel').hidden = false;
  get('primary').focus();
}
function finish(won = false) {
  state.mode = 'ended';
  shell.classList.toggle('sb-ended',true);
  if (won) {
    record.wins++;
    if (record.bestTime === null || state.runTime < record.bestTime) record.bestTime = state.runTime;
  }
  remember();
  panel(won ? '60줄 완주!' : '별빛 결산',
    '점수 '+state.score.toLocaleString('ko-KR')+' · '+Math.min(state.lines,finishLines)+'줄'+
    '\n플레이 시간 '+formatTime(state.runTime)+' · 누적 완주 '+record.wins+'회'+
    '\n최고점 '+record.score.toLocaleString('ko-KR')+
    ' · 최단 완주 '+(record.bestTime === null ? '—' : formatTime(record.bestTime)),
    '다시 도전');
  sound(won ? [523,659,784,1047] : [392,330,262]);
  update();
}
function start(lesson = !record.learned, level = 1) {
  sound([]);
  lastSoftDrop = -Infinity;
  cancelAnimationFrame(frameId);
  pointer = null;
  clearChargeFlights();
  canvas.classList.remove('sb-shake','sb-shake-small','sb-shake-big');
  starSlots.forEach(slot => slot.classList.remove('sb-spark'));
  document.getElementById('home').hidden = true;
  shell.hidden = false;
  layoutPending = true;
  shell.classList.toggle('sb-ended',false);
  get('intro').hidden = get('panel').hidden = get('notice').hidden = true;
  get('lesson').hidden = !lesson;
  state = {board:Array.from({length:height},empty), queue:[], active:null, mode:lesson?'lesson':'play',
    score:0, lines:(level-1)*6, combo:0, bestCombo:0, level, charge:0, target:null, flash:null, lessonPlaced:false,
    runTime:0, clockTenth:0, placements:0, attacks:[], chargeFlights:[]};
  if (lesson) {
    state.queue.push('O','L','T');
    for (const x of [0,1,2,3,4,7,8,9]) state.board[height-1][x] = x < 4 ? 'T':'S';
    get('lesson-text').textContent = '판을 옆으로 밀어 점선을 빈틈에 맞춘 뒤 떨어뜨려 보세요.';
    get('skip').textContent = '건너뛰기';
  }
  if (level > 1) planAttacks(level);
  spawn();
  update();
  canvas.focus({preventScroll:true});
  lastTime = performance.now();
  frameId = requestAnimationFrame(tick);
}
function leave() {
  if (state.mode !== 'lesson') remember();
  cancelAnimationFrame(frameId);
  clearChargeFlights();
  pointer = null;
  shell.hidden = true;
  syncMusic();
  document.getElementById('home').hidden = false;
  window.moonlightArcade.refreshHomeRecords?.();
  document.querySelector('[data-game="blocks"]').focus({preventScroll:true});
}
function completeLesson() {
  record.learned = true;
  save();
  start(false);
}
function showLanding(active, hard, distance) {
  state.impact = {
    cells:active.cells.map(([x,y])=>[x+active.x,y+active.y]), type:active.type,
    start:performance.now(),hard,distance
  };
  if (hard) shakeBoard(true);
}
function contactFloor() {
  if (!grounded()) {
    state.contacted = false;
  } else if (!state.contacted) {
    state.contacted = true;
    state.elapsed = 0;
  }
}
function planAttacks(level) {
  const pattern = attacksByLevel[level];
  if (!pattern) return;
  const gap = Math.floor(Math.random()*width);
  for (const [delay,count] of pattern) {
    const rows = Array.from({length:count},(_,i) => {
      const hole = (gap+delay*3+i*3)%width;
      const holes = level >= 7 ? [hole] :
        [hole,(hole+(level===3 ? (hole===width-1 ? -1 : 1) : 3))%width];
      return empty().map((_,x) => holes.includes(x) ? null : 'rubble');
    });
    state.attacks.push({at:state.placements+delay,rows});
  }
  state.attacks.sort((a,b) => a.at-b.at);
}
function attackWarning() {
  const attack = state.attacks[0];
  return attack ? Math.max(1,attack.at-state.placements)+'블록 뒤 +'+attack.rows.length+'줄' : '';
}
function updateDanger() {
  field.classList.toggle('sb-danger',state.board.slice(0,5).some(row => row.some(Boolean)));
  const attack = state.attacks[0];
  const warning = get('attack');
  const imminent = !!attack && attack.at-state.placements <= 1;
  if (attack && (state.previewedAttack !== attack || (imminent && state.warnedAttack !== attack))) {
    state.previewedAttack = attack;
    state.attackUntil = performance.now()+1200;
  }
  warning.textContent = attackWarning();
  warning.classList.toggle('sb-imminent',imminent);
  if (imminent && state.warnedAttack !== attack) {
    state.warnedAttack = attack;
    sound([147]);
  }
  drawNotices(state.effectsPausedAt ?? performance.now());
}
function drawNotices(now) {
  const warning = get('attack');
  const remaining = (state.attackUntil ?? 0)-now;
  warning.hidden = state.mode === 'ended' || !state.attacks.length || remaining <= 0;
  if (!warning.hidden) warning.style.opacity = reducedMotion.matches ? 1 : Math.min(1,remaining/300);
  get('notice').hidden = (state.toastUntil ?? 0)<=now;
}
function fullRows(board) {
  return board.flatMap((row,y) => row.every(Boolean) ? [y] : []);
}
function collapseRows(board, rows) {
  return [...rows.map(empty),...board.filter((_,y) => !rows.includes(y))];
}
function compressColumns(board, rows) {
  const compacted = Array.from({length:height},empty);
  const tiles = [];
  for (let x=0;x<width;x++) {
    let toY = height-1;
    for (let y=height-1;y>=0;y--) {
      const type = board[y][x];
      if (!type || rows.includes(y)) continue;
      compacted[toY][x] = type;
      tiles.push({x,y,toY,type});
      toY--;
    }
  }
  return {board:compacted,tiles};
}
function scoreRows(count, chain = false) {
  state.combo += count;
  state.bestCombo = Math.max(state.bestCombo,state.combo);
  state.lines += count;
  state.score += (rowScores[count] || 100*count)*state.level
    + (35*(state.combo-1) + (chain ? 150*count : 0))*state.level;
  state.level = Math.min(fallTimes.length,1+Math.floor(state.lines/6));
}
function riseDue() {
  let risen = 0;
  while (risen < 3 && state.attacks[0]?.at <= state.placements) {
    const attack = state.attacks[0];
    const rows = attack.rows.splice(0,3-risen);
    if (!attack.rows.length) state.attacks.shift();
    if (state.board.slice(0,rows.length).some(row => row.some(Boolean))) {
      state.active = null;
      finish();
      return false;
    }
    state.board.splice(0,rows.length);
    state.board.push(...rows);
    risen += rows.length;
  }
  if (risen) {
    state.riseAt = performance.now();
    state.riseRows = risen;
    toast('별먼지 바닥 +'+risen+'줄',1000);
    if (!record.muted && audio?.state === 'running') {
      const time = audio.currentTime;
      clearTone(time,95,55,.28,.23,'triangle');
      clearTone(time+.04,225,92,.13,.22);
    }
  }
  return true;
}
function locked(hard = false, distance = 0) {
  const {active, board} = state;
  pointer = null;
  state.elapsed = 0;
  for (const [x,y] of active.cells) board[active.y+y][active.x+x] = active.type;
  const full = fullRows(board);
  if (state.mode === 'lesson' && !full.length) {
    for (const [x,y] of active.cells) board[active.y+y][active.x+x] = null;
    active.x = 3; active.y = 0;
    toast('점선을 빈 두 칸에 맞춰보세요');
    return;
  }
  showLanding(active,hard,distance);
  landingSound(hard,full.length > 0);
  if (state.mode === 'lesson') {
    state.board = collapseRows(board,full);
    state.active = null;
    state.lessonPlaced = true;
    beginClear(board,full,active,1,3,0);
    get('lesson-text').textContent = '연속으로 줄을 지우면 콤보! 별빛으로 세로줄도 지워 보세요.';
    get('skip').textContent = '게임 시작';
    update();
    return;
  }
  state.placements++;
  const previousLevel = state.level;
  if (!full.length) state.combo = 0;
  else {
    const previousCombo = state.combo;
    const previousScore = state.score;
    scoreRows(full.length);
    const earned = full.length >= 2 || Math.floor(state.combo/3) > Math.floor(previousCombo/3);
    state.board = collapseRows(board,full);
    beginClear(board,full,active,state.combo,earned ? (full.length === 4 ? 2 : 1) : 0,state.score-previousScore);
    if (state.level > previousLevel) showLevelUp();
    remember();
  }
  if (state.lines >= finishLines) {
    state.active = null;
    state.mode = 'finishing';
    state.nextPieceAt = state.flash.start+state.flash.lastHit+clearSettle;
    update();
    return;
  }
  if (!riseDue()) return;
  if (state.level > previousLevel) {
    planAttacks(state.level);
  }
  if (full.length) {
    state.active = null;
    state.nextPieceAt = state.flash.start + state.flash.lastHit + clearSettle;
  } else spawn();
  update();
}
let lastSoftDrop = -Infinity;
function action(name, manual = true) {
  if (shell.hidden || !activeModes.includes(state.mode) || !state.active || state.dropFlight) return;
  let next = {...state.active};
  if (name === 'drop') {
    while (valid({...next,y:next.y+1})) next.y++;
    const distance = next.y-state.active.y;
    if (distance > 0 && !reducedMotion.matches) {
      state.dropFlight = {target:next,distance,start:performance.now(),duration:Math.min(185,105+distance*6)};
      state.motion = null;
      updatePowers();
      if (!record.muted && audio?.state === 'running') {
        const time = audio.currentTime;
        const duration = state.dropFlight.duration/1000;
        clearTone(time,1250,310,.058,duration,'triangle');
        clearTone(time+.012,840,205,.038,duration-.012);
      }
    } else {
      state.active = next;
      locked(true,distance);
    }
    return;
  }
  if (name === 'down' || name === 'nudge') {
    next.y++;
    if (!valid(next)) return;
    if (name === 'nudge' && valid({...next,y:next.y+1})) next.y++;
  } else if (name === 'left' || name === 'right') {
    next.x += name === 'left' ? -1 : 1;
  } else {
    if (next.type === 'O') return;
    const pivot = next.type === 'I' ? 3 : 2;
    next.cells = next.cells.map(([x,y]) => name === 'reverse' ? [y,pivot-x] : [pivot-y,x]);
    const kicks = [[0,0],[-1,0],[1,0],[-2,0],[2,0],[0,-1],[-1,-1],[1,-1]];
    if (next.type === 'I') kicks.push([0,-2],[-1,-2],[1,-2],[-2,-2],[2,-2]);
    const kick = kicks.find(([x,y]) => valid({...next,x:next.x+x,y:next.y+y}));
    if (!kick) return;
    next.x += kick[0]; next.y += kick[1];
  }
  if (!valid(next)) return;
  if (grounded() && name !== 'down' && name !== 'nudge' && state.resets < 8) {
    state.lockTime = 0;
    state.resets++;
  }
  if (manual) state.motion = {piece:state.active, name, start:performance.now()};
  if (pointer && pointer.piece === state.active) pointer.piece = next;
  state.active = next;
  contactFloor();
  if ((name === 'rotate' || name === 'reverse') && !record.muted) {
    if (audio?.state === 'running') clearTone(audio.currentTime,1850,930,.067,.029,'triangle');
    else playClip('drop',.25);
  }
  if ((name === 'down' || name === 'nudge') && manual && !state.contacted && !record.muted) {
    const now = performance.now();
    if (now - lastSoftDrop >= 38) {
      lastSoftDrop = now;
      playClip('drop',.18);
    }
  }
}
function drawBlock(x,y,type,ghost = false) {
  const px = x * unit, py = y * unit;
  const color = colors[type] || '#766478';
  if (ghost) {
    ctx.fillStyle = '#d2b7f34a';
    ctx.fillRect(px+4,py+4,unit-8,unit-8);
    ctx.strokeStyle = '#c9b8e0'; ctx.lineWidth = 2;
    ctx.setLineDash(ghostDash);
    ctx.strokeRect(px+4,py+4,unit-8,unit-8);
    ctx.setLineDash(solidLine);
    return;
  }
  const tile = tileArt[type];
  if (tile?.complete && tile.naturalWidth) {
    ctx.drawImage(tile,px,py,unit,unit);
    return;
  }
  ctx.fillStyle = '#231637'; ctx.fillRect(px+1,py+1,unit-2,unit-2);
  ctx.fillStyle = color; ctx.fillRect(px+2,py+2,unit-4,unit-5);
  ctx.fillStyle = '#ffffff85'; ctx.fillRect(px+3,py+3,unit-7,2);
  ctx.fillStyle = '#ffffff42'; ctx.fillRect(px+3,py+5,2,unit-11);
  ctx.fillStyle = '#30184b55'; ctx.fillRect(px+5,py+unit-7,unit-8,4);
  if (blockSymbols[type]) {
    ctx.fillStyle = '#2e164e78';
    ctx.font = 'bold 15px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText(blockSymbols[type],px+16,py+21);
  }
}
const maxParticles = 84;
let particlesLeft = maxParticles;
const landingSquashMs = 80, dropTrailMs = 120, landingDustMs = 210;
const clearRowFxMs = 245, clearRowSwellMs = 38, stillFxMs = 145, levelFxMs = 540;
const comboColors = ['#ffe39a','#ffdb9f','#ffd4ae','#ffcdbf','#ffc7d1','#ffc2e2'];
const levelDash = [0,0];
function starBurst(x,y,size,rotation) {
  if (particlesLeft <= 0) return;
  particlesLeft--;
  ctx.beginPath();
  for (let i=0;i<10;i++) {
    const angle = rotation + i*Math.PI/5;
    const radius = i%2 ? size*.42 : size;
    const px = x + radius*Math.cos(angle);
    const py = y + radius*Math.sin(angle);
    if (i===0) ctx.moveTo(px,py);
    else ctx.lineTo(px,py);
  }
  ctx.closePath();
  ctx.fill();
}
const clearWindup = 18;
const clearIntervalMs = 94;
const clearSettle = 86;
const powerHitIntervalMs = 28;
const powerHitStopMs = 70;
const powerFlashMs = 80;
const powerSwellMs = 40;
const powerShardMs = 350;
const powerBeamFadeMs = 180;
const powerTitleMs = 600;
const powerStillTitleMs = 220;
const powerShakeMs = 180;
const powerRingMs = 125;
const powerSettle = 240;
const maxPowerChainRounds = 20;

function clearChargeFlights() {
  state?.chargeFlights.forEach(flight => flight.star?.remove());
}
function queueCharge(flash, amount) {
  const flights = state.chargeFlights;
  const previousCharge = state.charge;
  const count = Math.min(amount,5-previousCharge);
  state.charge += count;
  for (let i=0;i<count;i++) {
    const row = flash.rows[Math.min(i,flash.rows.length-1)];
    const start = Math.max(flash.start+flash.lastHit+i*85,(flights.at(-1)?.start ?? -Infinity)+85);
    flights.push({row,center:flash.center,start,slotIndex:previousCharge+i});
  }
  const cross = previousCharge < 5 && state.charge === 5;
  if (cross || (previousCharge < 3 && state.charge >= 3)) {
    state.readyEffect = {cross,start:flash.start};
    toast(cross ? '십자 삭제 준비!' : '세로 삭제 준비!');
    sound(cross ? [523,659,784,1047] : [659,880,1047]);
  }
}
function advanceCharge(now) {
  const flights = state.chargeFlights;
  flights.forEach(flight => {
    const t = (now-flight.start)/400;
    if (t < 0 || t >= 1 || reducedMotion.matches) return;
    const slot = starSlots[flight.slotIndex];
    if (!flight.star) {
      flight.star = document.createElement('span');
      flight.star.className = 'sb-flight';
      flight.star.setAttribute('aria-hidden','true');
      flight.star.textContent = '★';
      gauge.closest('.sb-scene').append(flight.star);
    }
    if (flight.slot !== slot) {
      const scene = flight.star.parentElement.getBoundingClientRect();
      const board = canvas.getBoundingClientRect();
      const target = slot.getBoundingClientRect();
      flight.fromX = board.left-scene.left+flight.center/width*board.width-10;
      flight.fromY = board.top-scene.top+(flight.row+.5)/height*board.height-10;
      flight.toX = target.left-scene.left+target.width/2-10;
      flight.toY = target.top-scene.top+target.height/2-10;
      flight.slot = slot;
    }
    const eased = t*(2-t);
    const x = flight.fromX+(flight.toX-flight.fromX)*eased+Math.sin(t*Math.PI)*18;
    const y = flight.fromY+(flight.toY-flight.fromY)*eased;
    flight.star.style.transform = 'translate('+x+'px,'+y+'px)';
  });
  while (flights[0] && now >= flights[0].start+400) {
    const flight = flights.shift();
    flight.star?.remove();
    const slot = starSlots[flight.slotIndex];
    slot.classList.remove('sb-spark');
    void slot.offsetWidth;
    slot.classList.add('sb-spark');
    sound([1047+(flight.slotIndex+1)*95]);
  }
}

function clearTone(time, high, low, volume, duration, type = 'sine') {
  const wave = audio.createOscillator(), gain = audio.createGain();
  wave.type = type;
  wave.frequency.setValueAtTime(high,time);
  wave.frequency.exponentialRampToValueAtTime(low,time+duration*.62);
  gain.gain.setValueAtTime(.001,time);
  gain.gain.exponentialRampToValueAtTime(volume,time+.006);
  gain.gain.exponentialRampToValueAtTime(.001,time+duration);
  wave.connect(gain).connect(audio.destination);
  wave.start(time);
  wave.stop(time+duration);
}

function beginClear(board, rows, active, combo, charge = 0, points) {
  const ordered = [...rows].reverse();
  const center = active ? active.x + active.cells.reduce((sum,[x]) => sum+x+.5,0)/active.cells.length : width/2;
  const start = performance.now();
  const lastHit = clearWindup+(ordered.length-1)*clearIntervalMs;
  state.flash = {board,rows:ordered,start,lastHit,center,combo,quad:ordered.length >= 4};
  const ordinary = points !== undefined;
  if (ordinary) {
    state.clearEffect = state.flash;
    state.flash.visualStart = start;
    state.flash.points = points;
    state.flash.scoreLabel = '+'+points.toLocaleString('ko-KR');
    state.flash.comboLabel = combo >= 2 ? '콤보 '+combo+'!' : '';
  }
  queueCharge(state.flash,charge);
  if (state.flash.quad && !ordinary) state.quadEffect = state.flash;
  if (record.muted) return;
  if (audio?.state !== 'running') {
    playClip(clearClips[Math.min(4,ordered.length)-1]);
    return;
  }
  const time = audio.currentTime+clearWindup/1000;
  ordered.forEach((_,index) => {
    const hit = time+index*clearIntervalMs/1000;
    const final = index === ordered.length-1;
    clearTone(hit,230+index*35,final ? 72 : 125,ordinary ? (final ? .27 : .22) : (final ? .37 : .25),.092,'triangle');
    clearTone(hit,1320+index*125,440,ordinary ? .057 : .085,.044,'triangle');
    clearTone(hit,406+index*58,290+index*38,ordinary ? .055 : (final ? .16 : .11),.235);
    clearTone(hit+.032,850+index*90,760+index*78,ordinary ? .032 : .055,.198);
    if (ordinary) playPowerNoise(hit,final ? .067 : .053);
  });
  const last = audio.currentTime+lastHit/1000;
  if (combo > 1) {
    const note = 523.25 * 2 ** (Math.min(combo-1,7)*2/12);
    clearTone(last+.035,note,note,.067,.115);
  }
  clearTone(last+.098,290,122,.07,.042,'triangle');
  if (state.flash.quad) {
    clearTone(last+.015,140,73,.15,.26,'triangle');
    [523,784,1047].forEach((note,i) => clearTone(last+.04+i*.032,note,note,.057,.29));
  }
}

function drawAimGuide(target, cross) {
  const y = boardHeight * (target && target.y < height/2 ? 2/3 : 1/3);
  const x = boardWidth/2;
  ctx.save();
  ctx.fillStyle = '#211034dc';
  ctx.fillRect(0,y-unit,boardWidth,unit*2);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#211034';
  ctx.fillStyle = '#fff1cc';
  const title = cross ? '십자로 삭제됩니다.' : '세로줄이 삭제됩니다.';
  ctx.font = 'bold 22px system-ui';
  ctx.strokeText(title,x,y-12);
  ctx.fillText(title,x,y-12);
  ctx.font = '17px system-ui';
  ctx.strokeText('블럭을 선택하세요.',x,y+13);
  ctx.fillText('블럭을 선택하세요.',x,y+13);
  ctx.restore();
}

function drawMeteorTarget({x,y}, cross, now) {
  const still = reducedMotion.matches;
  const pulse = still ? 0 : Math.sin(now/135);
  const px = (x+.5)*unit, py = (y+.5)*unit;
  const radius = unit/2+1+pulse*1.5;
  const reach = unit/2+15+pulse*2.5;
  const directions = cross ? [[0,-1],[0,1],[-1,0],[1,0]] : [[0,-1],[0,1]];
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#211034';
  ctx.lineWidth = 8;
  ctx.strokeRect(px-radius,py-radius,radius*2,radius*2);
  ctx.globalAlpha = .9+pulse*.1;
  ctx.strokeStyle = ctx.fillStyle = '#ffe39a';
  ctx.shadowColor = '#ffcf6a';
  ctx.shadowBlur = still ? 6 : 8+pulse*4;
  ctx.lineWidth = 4;
  ctx.strokeRect(px-radius,py-radius,radius*2,radius*2);
  for (const [dx,dy] of directions) {
    const tipX = px+dx*reach, tipY = py+dy*reach;
    const baseX = tipX-dx*10, baseY = tipY-dy*10;
    ctx.beginPath();
    ctx.moveTo(tipX,tipY);
    ctx.lineTo(baseX-dy*8,baseY+dx*8);
    ctx.lineTo(baseX+dy*8,baseY-dx*8);
    ctx.closePath();
    ctx.shadowBlur = 0;
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#211034';
    ctx.stroke();
    ctx.fill();
  }
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#fff1cc';
  [[-1,-1],[1,-1],[1,1],[-1,1]].forEach(([dx,dy],i) => {
    ctx.globalAlpha = still ? .8 : .55+.45*Math.sin(now/110+i*Math.PI/2);
    starBurst(px+dx*(radius+1),py+dy*(radius+1),still ? 5 : 4.5+1.5*Math.sin(now/110+i*Math.PI/2),still ? 0 : now/400);
  });
  ctx.restore();
}

const quadTail = 610;

function drawQuadFinale(flash, age) {
  const elapsed = age-flash.lastHit;
  const still = reducedMotion.matches;
  const ordinary = flash.points !== undefined;
  const duration = ordinary && still ? stillFxMs : quadTail;
  if (elapsed < 0 || elapsed >= duration) return;
  const t = elapsed/duration;
  const x = boardWidth / 2;
  const y = Math.min(boardHeight-90,Math.max(100,(flash.rows[0]+.5)*unit-42));
  const titleY = Math.max(48,Math.min(boardHeight-130,y-56));
  ctx.save();
  if (!still) {
    const travel = 1-(1-t)**3;
    ctx.globalAlpha = .9*(1-t);
    ctx.strokeStyle = ordinary ? '#fff3de' : '#fff0ff';
    ctx.shadowColor = ordinary ? '#e8c8ff' : '#ec8dff';
    ctx.shadowBlur = 17;
    ctx.lineWidth = 7*(1-t)+1;
    ctx.strokeRect(5,5,boardWidth-10,boardHeight-10);
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.ellipse(x,y,18+travel*173,9+travel*112,0,0,Math.PI*2);
    ctx.stroke();
    for (let i=0;i<24;i++) {
      const angle = Math.PI*2*i/24;
      const reach = travel*(111+(i%4)*24);
      const px = x+Math.cos(angle)*reach;
      const py = y+Math.sin(angle)*reach*.68-travel*53;
      ctx.fillStyle = ordinary ? comboColors[i%comboColors.length] : ['#fff3d7','#e8a5ff','#8bf1ff','#ffb2de'][i%4];
      starBurst(px,py,(i%3===0 ? 15 : 9)*(1-t*.75),angle+t*4);
    }
  }
  if (ordinary) {
    ctx.restore();
    return;
  }
  ctx.globalAlpha = Math.min(1,(1-t)*3);
  ctx.textAlign = 'center';
  ctx.font = '900 33px system-ui';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#211034';
  ctx.fillStyle = '#fff1cc';
  const title = flash.rows.length+'줄 동시 삭제';
  ctx.strokeText(title,x,titleY);
  ctx.fillText(title,x,titleY);
  ctx.font = '800 20px system-ui';
  ctx.lineWidth = 5;
  ctx.strokeText(flash.combo+' 콤보',x,titleY+29);
  ctx.fillText(flash.combo+' 콤보',x,titleY+29);
  ctx.restore();
}

function drawEffectText(text,x,y,size,color,alpha,scale = 1) {
  ctx.save();
  ctx.translate(x,y);
  ctx.scale(scale,scale);
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#211034';
  ctx.fillStyle = color;
  ctx.lineWidth = size >= 28 ? 7 : 4;
  ctx.font = '900 '+size+'px system-ui';
  ctx.strokeText(text,0,0);
  ctx.fillText(text,0,0);
  ctx.restore();
}

function drawClearTitle(flash, elapsed, duration) {
  if (elapsed < 0 || elapsed >= duration) return;
  const still = reducedMotion.matches;
  const alpha = Math.min(1,(1-elapsed/duration)*2.4);
  const middle = boardHeight/2;
  const count = flash.rows.length;
  const y = count > 1 ? middle : Math.max(28,flash.rows[0]*unit-15);
  const pop = still ? 1 : 1+.19*Math.sin(Math.min(1,elapsed/145)*Math.PI);
  if (count > 1) drawEffectText(count+'줄!',boardWidth/2,y,count === 4 ? 46 : 38,'#fff3de',alpha,pop);
  drawEffectText(flash.scoreLabel,boardWidth/2,y+(count > 1 ? 35 : 0),count > 1 ? 22 : 16,'#ffe39a',alpha);
  if (flash.comboLabel) {
    const step = Math.min(flash.combo-2,comboColors.length-1);
    const bounce = still ? 0 : 12*Math.sin(Math.min(1,elapsed/175)*Math.PI);
    const comboY = count > 1 ? y-45 : y < 65 ? y+42 : y-32;
    drawEffectText(flash.comboLabel,boardWidth/2,comboY-bounce,25+step*3,comboColors[step],alpha,pop);
  }
}

function showLevelUp() {
  state.levelEffect = {start:state.flash.start+state.flash.lastHit+105,label:'단계 '+state.level+'!'};
}

function drawLevelUp(now) {
  const effect = state.levelEffect;
  if (!effect || now < effect.start) return;
  const still = reducedMotion.matches;
  const t = (now-effect.start)/(still ? stillFxMs : levelFxMs);
  if (t >= 1) { state.levelEffect = null; return; }
  if (!effect.played && state.mode !== 'paused') {
    effect.played = true;
    sound([523,659,784,1047]);
  }
  const alpha = Math.min(1,(1-t)*2.2);
  ctx.save();
  ctx.globalAlpha = alpha*.5;
  ctx.strokeStyle = '#e8c8ff';
  ctx.shadowColor = '#e8c8ff';
  ctx.shadowBlur = 14;
  ctx.lineWidth = 7;
  ctx.strokeRect(5,5,boardWidth-10,boardHeight-10);
  if (!still) {
    const perimeter = 2*(boardWidth+boardHeight-20);
    levelDash[0] = perimeter*.22;
    levelDash[1] = perimeter-levelDash[0];
    ctx.setLineDash(levelDash);
    ctx.lineDashOffset = -perimeter*t;
    ctx.globalAlpha = alpha*.8;
    ctx.strokeStyle = '#fff3de';
    ctx.lineWidth = 5;
    ctx.strokeRect(5,5,boardWidth-10,boardHeight-10);
  }
  ctx.restore();
  drawEffectText(effect.label,boardWidth/2,boardHeight*.27,37,'#fff3de',alpha);
}

function drawPowerBeam(flash, age) {
  const fade = Math.max(0,(age-flash.lastHit)/powerBeamFadeMs);
  if (age < 0 || fade >= 1) return;
  const x = (flash.target.x+.5)*unit, y = (flash.target.y+.5)*unit;
  const reach = unit*(.5+Math.min(age,flash.lastHit)/powerHitIntervalMs);
  const radius = unit*.8*(1-.85*fade);
  for (const vertical of flash.cross ? [true,false] : [true]) {
    const center = vertical ? x : y;
    const origin = vertical ? y : x;
    const limit = vertical ? boardHeight : boardWidth;
    const from = Math.max(0,origin-reach), to = Math.min(limit,origin+reach);
    const glow = ctx.createLinearGradient(
      vertical ? center-radius : 0,vertical ? 0 : center-radius,
      vertical ? center+radius : 0,vertical ? 0 : center+radius);
    glow.addColorStop(0,'#e8c8ff00');
    glow.addColorStop(.22,'#e8c8ff48');
    glow.addColorStop(.5,'#fff3de8c');
    glow.addColorStop(.78,'#bfe8ff48');
    glow.addColorStop(1,'#bfe8ff00');
    ctx.globalAlpha = 1-fade;
    ctx.fillStyle = glow;
    if (vertical) ctx.fillRect(center-radius,from,radius*2,to-from);
    else ctx.fillRect(from,center-radius,to-from,radius*2);
    for (const tip of [from,to]) {
      const px = vertical ? x : tip, py = vertical ? tip : y;
      const tipRadius = radius*.62;
      const light = ctx.createRadialGradient(px,py,0,px,py,tipRadius);
      light.addColorStop(0,'#fff3deaa');
      light.addColorStop(1,'#bfe8ff00');
      ctx.fillStyle = light;
      ctx.fillRect(px-tipRadius,py-tipRadius,tipRadius*2,tipRadius*2);
    }
    for (let i=1;i<=3;i++) {
      const along = from+(to-from)*i/4;
      ctx.fillStyle = i%2 ? '#fff3de' : '#bfe8ff';
      ctx.globalAlpha = (1-fade)*(.35+.22*Math.sin(age/48+i));
      starBurst(vertical ? x+(i-2)*radius*.35 : along,
        (vertical ? along : y+(i-2)*radius*.35)-Math.min(age*.045,radius*.4),3+i%2,i);
    }
  }
}

function drawPowerShards(flash, age) {
  const bursting = flash.tiles.filter(({hitAt}) => {
    const elapsed = age-hitAt-powerSwellMs;
    return elapsed >= 0 && elapsed < powerShardMs;
  });
  for (const [index,{x,y,type,hitAt}] of bursting.entries()) {
    const count = Math.min(4,Math.ceil(particlesLeft/(bursting.length-index)));
    const t = (age-hitAt-powerSwellMs)/powerShardMs;
    const px = (x+.5)*unit, py = (y+.5)*unit;
    for (let i=0;i<count;i++) {
      const dx = i%2 ? 1 : -1, dy = i<2 ? -1 : 1;
      ctx.save();
      ctx.globalAlpha = (1-t)**.85;
      ctx.translate(px+dx*unit*(.325+1.12*t),py+dy*unit*(.325+.83*t)+unit*1.8*t*t);
      ctx.rotate(dx*dy*t*(2+i*.5));
      const size = unit*.65;
      ctx.fillStyle = colors[type];
      ctx.fillRect(-size/2,-size/2,size,size);
      ctx.fillStyle = '#fff3de65';
      ctx.fillRect(-size/2,-size/2,size,2);
      ctx.restore();
      particlesLeft--;
    }
  }
  for (const {x,y,hitAt} of bursting) {
    const t = (age-hitAt-powerSwellMs)/powerShardMs;
    ctx.globalAlpha = (1-t)**1.5;
    ctx.fillStyle = '#ffe39a';
    const direction = (x+y)%2 ? 1 : -1;
    starBurst((x+.5+direction*t)*unit,(y+.5-1.3*t)*unit,4*(1-t*.6),t*4);
  }
}

function drawPowerEffect(flash, age) {
  const still = flash.still || reducedMotion.matches;
  const introAge = age+flash.hitStop;
  const x = (flash.target.x+.5)*unit, y = (flash.target.y+.5)*unit;
  ctx.save();
  const vignette = Math.max(0,1-introAge/(still ? 140 : 300));
  if (vignette > 0) {
    const edge = ctx.createRadialGradient(boardWidth/2,boardHeight/2,80,boardWidth/2,boardHeight/2,300);
    edge.addColorStop(0,'#160d2700');
    edge.addColorStop(1,'#160d2759');
    ctx.globalAlpha = vignette;
    ctx.fillStyle = edge;
    ctx.fillRect(0,0,boardWidth,boardHeight);
    ctx.globalAlpha = vignette**2*.8;
    ctx.strokeStyle = '#ffe39a';
    ctx.shadowColor = '#fff3de';
    ctx.shadowBlur = 14;
    ctx.lineWidth = 4;
    ctx.strokeRect(3,3,boardWidth-6,boardHeight-6);
    ctx.shadowBlur = 0;
  }
  if (!still) {
    drawPowerBeam(flash,age);
    drawPowerShards(flash,age);
    const ring = age/powerRingMs;
    if (ring >= 0 && ring < 1) {
      ctx.globalAlpha = .72*(1-ring);
      ctx.strokeStyle = '#ffe39a';
      ctx.lineWidth = 3*(1-ring)+1;
      ctx.beginPath();
      ctx.arc(x,y,8+40*(1-(1-ring)**2),0,Math.PI*2);
      ctx.stroke();
    }
  }
  const titleMs = still ? powerStillTitleMs : powerTitleMs;
  if (introAge < titleMs) {
    const fade = Math.max(0,(introAge-titleMs*.65)/(titleMs*.35));
    const scale = still ? 1 : introAge < 100 ? .8+.3*introAge/100 : 1+.1*Math.max(0,1-(introAge-100)/95);
    const centerY = boardHeight/2;
    const titleY = Math.abs(y-centerY) < 64 ? centerY+(y < centerY ? 82 : -82) : centerY;
    ctx.globalAlpha = 1-fade;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#211034';
    ctx.fillStyle = '#fff3de';
    ctx.font = '900 34px system-ui';
    ctx.lineWidth = 7;
    const title = flash.cross ? '십자 폭발!' : '별빛 폭발!';
    ctx.save();
    ctx.translate(boardWidth/2,titleY-(still ? 0 : fade*16));
    ctx.scale(scale,scale);
    ctx.strokeText(title,0,0);
    ctx.fillText(title,0,0);
    ctx.restore();
    const countX = Math.max(40,Math.min(boardWidth-40,x));
    const countY = y < 60 ? y+33+(still ? 0 : 14*fade) : y-25-(still ? 0 : 14*fade);
    const label = '+'+flash.tiles.length+'칸';
    ctx.fillStyle = '#ffe39a';
    ctx.font = '800 20px system-ui';
    ctx.lineWidth = 5;
    ctx.strokeText(label,countX,countY);
    ctx.fillText(label,countX,countY);
  }
  ctx.restore();
}

function drawRowBurst(flash, age) {
  const still = reducedMotion.matches;
  const duration = still ? stillFxMs : clearRowFxMs;
  const newest = Math.min(flash.rows.length-1,Math.floor((age-clearWindup)/clearIntervalMs));
  ctx.save();
  for (let index=newest;index>=0;index--) {
    const y = flash.rows[index];
    const elapsed = age-clearWindup-index*clearIntervalMs;
    if (elapsed >= duration) break;
    const t = elapsed/duration;
    const py = (y+.5)*unit;
    const center = still ? boardWidth/2 : -unit+(boardWidth+2*unit)*Math.min(1,elapsed/145);
    ctx.save();
    ctx.globalAlpha = (1-t)*.93;
    ctx.translate(center,py);
    ctx.scale(still ? 7 : 4.5,1);
    ctx.translate(-center,-py);
    const beam = ctx.createRadialGradient(center,py,0,center,py,25);
    beam.addColorStop(0,'#fff3debd');
    beam.addColorStop(.42,'#e8c8ff72');
    beam.addColorStop(.76,'#bfe8ff38');
    beam.addColorStop(1,'#bfe8ff00');
    ctx.fillStyle = beam;
    ctx.fillRect(center-25,py-25,50,50);
    ctx.restore();
    if (still) continue;
    const row = flash.board[y];
    for (let x=0;x<width;x++) {
      const count = x === (y+3)%width ? 3 : 2;
      for (let i=0;i<count && particlesLeft>0;i++) {
        particlesLeft--;
        const dx = i%2 ? 1 : -1, dy = (i+(x%2)*2)%4 < 2 ? -1 : 1;
        const size = unit*(.31+i*.035)*(1-.45*t);
        ctx.save();
        ctx.globalAlpha = (1-t)**.85;
        ctx.translate((x+.5)*unit+dx*unit*(.2+1.12*t),(y+.5)*unit+dy*unit*(.2+.83*t)+unit*1.8*t*t);
        ctx.rotate(dx*dy*t*(2+i*.5));
        ctx.fillStyle = colors[row[x]] || '#e8c8ff';
        ctx.fillRect(-size/2,-size/2,size,size);
        ctx.fillStyle = '#fff3de65';
        ctx.fillRect(-size/2,-size/2,size,2);
        ctx.restore();
      }
    }
  }
  ctx.restore();
}

function drawClearParticles(flash, age) {
  if (flash.points !== undefined) {
    drawRowBurst(flash,age);
    return;
  }
  const still = reducedMotion.matches;
  if (flash.target) {
    for (const {x,y,hitAt} of flash.tiles) {
      const elapsed = age-hitAt;
      if (elapsed < 0 || elapsed >= powerFlashMs) continue;
      ctx.globalAlpha = .76*(1-elapsed/powerFlashMs)**2;
      ctx.fillStyle = '#fff3de';
      ctx.beginPath();
      ctx.roundRect(x*unit+1,y*unit+1,unit-2,unit-2,5);
      ctx.fill();
    }
  } else {
    flash.rows.forEach((row,index) => {
      const t = (age-clearWindup-index*clearIntervalMs)/245;
      if (t < 0 || t >= 1) return;
      const strength = clearStrengths[Math.min(4,flash.rows.length)];
      ctx.globalAlpha = Math.max(0,1-t*4)*strength;
      ctx.fillStyle = flash.quad ? '#fff0ba' : '#fff2ff';
      ctx.fillRect(0,row*unit,boardWidth,unit);
      if (still) return;
      const travel = 1-(1-t)**2;
      flash.board[row].forEach((type,x) => {
        const px = (x+.5)*unit, py = (row+.5)*unit;
        const spread = (x+.5-flash.center)*travel*(flash.quad ? 18 : 14);
        ctx.globalAlpha = (1-t)**.65;
        ctx.fillStyle = colors[type] || '#ddd1fa';
        starBurst(px+spread,py-travel*(52+(x%4)*22),(flash.quad ? 24 : 21)*(1-t*.7),t*5+x);
        ctx.fillStyle = '#fff4fd';
        starBurst(px+spread*.6,py-travel*(24+(x%3)*16),9*(1-t*.75),x-t*3);
        ctx.globalAlpha *= .78;
        ctx.fillStyle = colors[type] || '#ddd1fa';
        starBurst(px-spread*.25,py+travel*(18+(x%3)*9),5*(1-t*.75),x+t*4);
      });
    });
    const hits = Math.min(flash.rows.length,1+Math.floor((age-clearWindup)/clearIntervalMs));
    const combo = flash.combo-flash.rows.length+hits;
    if (hits > 0 && combo > 1) {
      ctx.globalAlpha = Math.max(0,Math.min(1,(flash.lastHit+215-age)/115));
      ctx.font = '900 32px system-ui';
      ctx.textAlign = 'right';
      ctx.strokeStyle = '#231437';
      ctx.lineWidth = 5;
      ctx.fillStyle = '#f5dbff';
      const y = Math.max(35, Math.min(...flash.rows)*unit-10);
      const title = combo+' 콤보';
      ctx.strokeText(title,boardWidth-9,y);
      ctx.fillText(title,boardWidth-9,y);
    }
  }
  ctx.globalAlpha = 1;
}
function drawDropTrail(piece,color,distance,alpha,offsetX = 0,offsetY = 0) {
  if (distance <= 0) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  for (const [x,y] of piece) {
    if (piece.some(([cx,cy]) => cx === x && cy > y)) continue;
    const px = (offsetX+x)*unit;
    const bottom = (offsetY+y+.55)*unit;
    const top = bottom-distance*unit;
    const glow = ctx.createLinearGradient(0,top,0,bottom);
    glow.addColorStop(0,color+'00');
    glow.addColorStop(.55,color+'42');
    glow.addColorStop(1,color+'b0');
    ctx.fillStyle = glow;
    ctx.fillRect(px+4,top,unit-8,bottom-top);
  }
  ctx.restore();
}

function drawFallingPiece(flight, now) {
  const {target,distance,start,duration} = flight;
  const progress = Math.max(0,Math.min(1,(now-start)/duration));
  const traveled = distance*progress**1.45;
  const y = target.y-distance+(reducedMotion.matches ? 0 : traveled);
  const color = colors[target.type];
  if (!reducedMotion.matches) drawDropTrail(target.cells,color,traveled,.78,target.x,y);
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = 16;
  target.cells.forEach(([cx,cy]) => drawBlock(target.x+cx,y+cy,target.type));
  ctx.restore();
}

function drawLockedBlock(x,y,type,impact,squash,dy = 0) {
  if (squash < 1 && impact?.type === type && impact.cells.some(([cx,cy]) => cx === x && cy === y)) {
    ctx.save();
    ctx.translate(x*unit,(y+dy+1)*unit);
    ctx.scale(1,squash);
    drawBlock(0,-1,type);
    ctx.restore();
  } else drawBlock(x,y+dy,type);
}

function drawLanding(impact, elapsed) {
  const still = reducedMotion.matches;
  const duration = still ? stillFxMs : landingDustMs;
  const t = Math.max(0,elapsed)/duration;
  if (t >= 1) return;
  const {cells,distance,type,hard} = impact;
  ctx.save();
  if (!still && hard && elapsed < dropTrailMs) {
    drawDropTrail(cells,colors[type],distance,.7*(1-Math.max(0,elapsed)/dropTrailMs));
  }
  let floor = -Infinity, center = 0;
  for (const [x,y] of cells) {
    floor = Math.max(y,floor);
    center += x+.5;
    ctx.globalAlpha = (1-t)**3*(hard ? .47 : .32);
    ctx.fillStyle = '#fff3de';
    ctx.fillRect(x*unit+3,y*unit+3,unit-6,unit-6);
    if (still) continue;
    for (let i=0;i<5 && particlesLeft>0;i++) {
      particlesLeft--;
      const travel = 1-(1-t)**2;
      const px = (x+.5)*unit+(i-2)*(4+travel*7);
      const py = (y+1)*unit-3-travel*(7+i%3*6);
      ctx.globalAlpha = (1-t)*.76;
      ctx.fillStyle = i%2 ? '#e8c8ff' : '#fff3de';
      ctx.beginPath();
      ctx.arc(px,py,(2+i%3*.6)*(1-.6*t),0,Math.PI*2);
      ctx.fill();
    }
  }
  if (!still && hard) {
    ctx.globalAlpha = (1-t)**2*.83;
    ctx.strokeStyle = '#bfe8ff';
    ctx.shadowColor = '#e8c8ff';
    ctx.shadowBlur = 7;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(center*unit/cells.length,(floor+1)*unit-6,10+34*t,3+10*t,0,0,Math.PI*2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawRotateTrail(piece, name, t) {
  const direction = name === 'reverse' ? -1 : 1;
  const pivot = piece.type === 'I' ? 2 : 1.5;
  const x = (piece.x+pivot)*unit, y = (piece.y+pivot)*unit;
  const radius = piece.type === 'I' ? 63 : 51;
  const centerAngle = y+radius > boardHeight ? -Math.PI/2 : Math.PI/2;
  const start = centerAngle-direction*Math.PI/4;
  const travel = Math.min(1,t/.83);
  const angle = start+direction*travel*Math.PI/2;
  const tail = Math.max(0,travel-.55);
  const fade = 1-Math.max(0,(t-.83)/.17);

  ctx.save();
  if (travel > 0) {
    ctx.globalAlpha = .3*fade;
    ctx.strokeStyle = '#ffd477';
    ctx.lineWidth = 1.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(x,y,radius,start+direction*tail*Math.PI/2,angle,direction < 0);
    ctx.stroke();
  }
  for (let i=3;i>=0;i--) {
    const behind = i*.16;
    const progress = travel-behind;
    if (progress < 0) continue;
    const position = start+direction*progress*Math.PI/2;
    const visibility = Math.min(1,progress/.12);
    const twinkle = i === 0 ? Math.sin(Math.PI*(1-fade)) : 0;
    ctx.globalAlpha = visibility*fade*(1-i*.17);
    ctx.fillStyle = i%2 ? '#ffd477' : '#fff7dc';
    starBurst(x+Math.cos(position)*radius,y+Math.sin(position)*radius,5-i*.7+twinkle*4,0);
  }
  ctx.restore();
}

let layoutPending = true, gestureStep = 11;
function updateLayout() {
  layoutPending = false;
  const viewport = window.visualViewport;
  shell.style.setProperty('--sb-viewport-width', (viewport?.width ?? window.innerWidth)+'px');
  shell.style.setProperty('--sb-viewport-height', (viewport?.height ?? window.innerHeight)+'px');
  const {width:stageWidth,height:stageHeight} = stage.getBoundingClientRect();
  scene.style.setProperty('--sb-scene-width', Math.min(stageWidth,stageHeight*320/568)+'px');
  const cssWidth = canvas.getBoundingClientRect().width;
  gestureStep = Math.max(11,cssWidth/width*.72);
  if (pointer && !pointer.aiming) pointer.step = gestureStep;
  if (cssWidth > 0) {
    const cellPixels = Math.max(1, Math.round(cssWidth * (window.devicePixelRatio || 1) / width));
    const pixelWidth = cellPixels * width, pixelHeight = cellPixels * height;
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
    }
    const scale = cellPixels / unit;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
  }
}

// The game frame consumes all viewport events together before updating or drawing.
const queueLayout = () => { layoutPending = true; };
window.addEventListener('resize',queueLayout);
window.visualViewport?.addEventListener('resize',queueLayout);
window.addEventListener('orientationchange',queueLayout);

function shakeBoard(small = false, big = false) {
  if (reducedMotion.matches) return;
  canvas.classList.remove('sb-shake','sb-shake-big');
  canvas.classList.toggle('sb-shake-small',small);
  void canvas.offsetWidth;
  canvas.classList.add(big ? 'sb-shake-big' : 'sb-shake');
}

function draw(now) {
  particlesLeft = maxParticles;
  ctx.fillStyle = '#160d27';
  ctx.fillRect(0,0,boardWidth,boardHeight);
  ctx.fillStyle = '#4b2a69';
  for (let x=1;x<width;x++) ctx.fillRect(x*unit,0,1,boardHeight);
  for (let y=1;y<height;y++) ctx.fillRect(0,y*unit,boardWidth,1);
  const flash = state.flash;
  const age = flash ? now-flash.start : Infinity;
  const powerEffect = state.powerEffect;
  const powerAge = powerEffect ? now-powerEffect.start : Infinity;
  if (powerAge < 0) now = powerEffect.start-powerEffect.hitStop;
  const effectsNow = state.effectsPausedAt ?? now;
  const impact = state.impact;
  const landingAge = impact ? effectsNow-impact.start : Infinity;
  const still = reducedMotion.matches;
  const squash = still ? 1 : .9+.1*Math.max(0,Math.min(1,landingAge/landingSquashMs));
  const settling = flash?.rows && age < flash.lastHit+clearSettle;
  if (flash?.quad && flash.points === undefined && age >= flash.lastHit && !flash.shaken) {
    flash.shaken = true;
    shakeBoard();
  }
  if (powerEffect && !powerEffect.still && !powerEffect.shaken &&
      powerAge >= Math.max(powerEffect.lastHit,powerShakeMs-powerEffect.hitStop)) {
    powerEffect.shaken = true;
    shakeBoard(true);
  }
  const gravity = flash?.gravity;
  const fallAge = age-(flash?.lastHit ?? 0);
  let visibleBoard = state.board;
  if (flash?.target && fallAge < 0) {
    if (gravity) {
      visibleBoard = Array.from({length:height},empty);
      gravity.forEach(({x,y,type}) => {
        visibleBoard[y][x] = type;
        drawBlock(x,y,type);
      });
    } else state.board.forEach((row,y) => row.forEach((type,x) => { if (type) drawBlock(x,y,type); }));
    flash.tiles.forEach(({x,y,type,hitAt}) => {
      if (age >= hitAt) return;
      if (gravity) visibleBoard[y][x] = type;
      drawBlock(x,y,type);
    });
  } else if (gravity && fallAge >= 0 && fallAge < powerSettle && !flash.still && !reducedMotion.matches) {
    const t = (fallAge/powerSettle)**2;
    gravity.forEach(({x,y,toY,type}) => drawBlock(x,y+(toY-y)*t,type));
  } else if (settling && (!gravity || fallAge < 0)) {
    const settle = reducedMotion.matches ? 1 : Math.max(0,Math.min(1,(age-flash.lastHit)/clearSettle));
    flash.board.forEach((row,y) => {
      const hit = flash.rows.indexOf(y);
      if (hit >= 0 && age >= clearWindup+hit*clearIntervalMs) return;
      let dy = 0;
      if (hit < 0) for (const cleared of flash.rows) if (cleared > y) dy += settle;
      const untilHit = clearWindup+hit*clearIntervalMs-age;
      const ordinary = flash.points !== undefined;
      const swell = ordinary && !still && hit >= 0 ? 1+.2*(1-Math.min(1,untilHit/clearRowSwellMs)**2) : 1;
      row.forEach((type,x) => {
        if (!type) return;
        if (swell > 1) {
          ctx.save();
          ctx.translate((x+.5)*unit,(y+.5)*unit);
          ctx.scale(swell,swell);
          drawBlock(-.5,-.5,type);
          ctx.restore();
        } else drawLockedBlock(x,y,type,impact,squash,dy);
      });
      if (hit < 0) return;
      if (ordinary && still) return;
      ctx.globalAlpha = ordinary ? .25*Math.max(0,1-untilHit/clearRowSwellMs) : untilHit < 38 ? .57 : .07;
      ctx.fillStyle = ordinary ? '#fff3de' : '#fff3ff';
      row.forEach((_,x) => ctx.fillRect(x*unit+4,y*unit+4,unit-8,unit-8));
      ctx.globalAlpha = 1;
    });
  } else {
    state.board.forEach((row,y) => row.forEach((type,x) => { if (type) drawLockedBlock(x,y,type,impact,squash); }));
  }
  if (powerEffect && !powerEffect.still && !reducedMotion.matches) {
    for (const {x,y,type,hitAt} of powerEffect.tiles) {
      const elapsed = powerAge-hitAt;
      if (elapsed < 0 || elapsed >= powerSwellMs) continue;
      const scale = 1+.3*elapsed/powerSwellMs;
      ctx.save();
      ctx.translate((x+.5)*unit,(y+.5)*unit);
      ctx.scale(scale,scale);
      drawBlock(-.5,-.5,type);
      ctx.restore();
    }
  }
  if (state.attacks[0]) {
    ctx.fillStyle = '#ffce87';
    state.attacks[0].rows[0].forEach((type,x) => {
      if (!type) ctx.fillRect(x*unit+4,boardHeight-5,unit-8,3);
    });
  }
  const riseStart = Math.max(state.riseAt ?? -Infinity,flash?.rows && state.riseAt >= flash.start ? flash.start+flash.lastHit+clearSettle : -Infinity);
  const riseAge = now-riseStart;
  if (state.riseAt && !settling && riseAge >= 0 && riseAge < 455) {
    const t = riseAge/455;
    ctx.save();
    ctx.globalAlpha = .85*(1-t);
    ctx.strokeStyle = '#dc9dff';
    ctx.shadowColor = '#bd62ff';
    ctx.shadowBlur = 17;
    ctx.lineWidth = 3;
    for (let i=0;i<state.riseRows;i++) {
      const y = boardHeight-(i+1)*unit;
      ctx.strokeRect(3,y+2,boardWidth-6,unit-4);
    }
    if (!reducedMotion.matches) {
      ctx.shadowBlur = 0;
      for (let i=0;i<16;i++) {
        ctx.fillStyle = i%3 ? '#d4a3ff' : '#fff1ce';
        starBurst(10+i*20,boardHeight-(8+(i%4)*25)*t,7*(1-t*.7),i+t*3);
      }
    }
    ctx.restore();
  }
  if (state.dropFlight) drawFallingPiece(state.dropFlight,now);
  else if (state.active && valid(state.active,visibleBoard)) {
    const {type,cells,x,y} = state.active;
    let landing = y;
    if (!state.power) while (valid({...state.active,y:landing+1})) landing++;
    if (landing !== y) cells.forEach(([cx,cy]) => drawBlock(x+cx,landing+cy,type,true));
    const motion = state.motion;
    const rotating = motion?.name === 'rotate' || motion?.name === 'reverse';
    const t = motion ? Math.max(0,now-motion.start)/(rotating ? 180 : 125) : 1;
    if (motion && t >= 1) state.motion = null;
    if (motion && !rotating && t < 1 && !reducedMotion.matches) {
      const from = motion.piece;
      ctx.save();
      ctx.globalAlpha = .53*(1-t);
      ctx.shadowColor = colors[type];
      ctx.shadowBlur = 9;
      from.cells.forEach(([cx,cy]) => drawBlock(from.x+cx,from.y+cy,type));
      ctx.restore();
    }
    ctx.save();
    ctx.shadowColor = colors[type];
    ctx.shadowBlur = 9;
    cells.forEach(([cx,cy]) => drawBlock(x+cx,y+cy,type));
    ctx.restore();
    if (rotating && t < 1 && !reducedMotion.matches) {
      drawRotateTrail(state.active,motion.name,t);
    }
  }
  if (impact) {
    if (landingAge >= (still ? stillFxMs : landingDustMs)) state.impact = null;
    else drawLanding(impact,landingAge);
  }
  if (flash) {
    const duration = Math.max(360,flash.lastHit+245);
    if (age < duration) {
      if (flash.points === undefined) drawClearParticles(flash,age);
    } else state.flash = null;
  }
  if (state.quadEffect) {
    const quadAge = now-state.quadEffect.start;
    if (quadAge < state.quadEffect.lastHit+quadTail) drawQuadFinale(state.quadEffect,quadAge);
    else state.quadEffect = null;
  }
  const clearEffect = state.clearEffect;
  const visualAge = clearEffect ? effectsNow-clearEffect.visualStart : 0;
  const clearDuration = still ? stillFxMs : clearEffect?.quad ? quadTail : clearRowFxMs;
  if (clearEffect) {
    if (visualAge >= clearEffect.lastHit+clearDuration) state.clearEffect = null;
    else if (!powerEffect && state.mode !== 'power') {
      if (visualAge >= clearEffect.lastHit && !clearEffect.shaken && state.mode !== 'paused') {
        clearEffect.shaken = true;
        shakeBoard(clearEffect.rows.length === 1,clearEffect.rows.length > 1);
      }
      drawClearParticles(clearEffect,visualAge);
      if (clearEffect.quad) drawQuadFinale(clearEffect,visualAge);
    }
  }
  drawLevelUp(effectsNow);
  if (state.readyEffect) {
    const {cross,start} = state.readyEffect;
    const t = (now-start)/(cross ? 620 : 300);
    if (t >= 1) state.readyEffect = null;
    else {
      ctx.globalAlpha = (1-t)*.85;
      ctx.strokeStyle = cross ? '#d798ff' : '#ffe18b';
      ctx.lineWidth = 8;
      ctx.strokeRect(4,4,boardWidth-8,boardHeight-8);
      if (cross) {
        ctx.fillStyle = '#ba6cff';
        ctx.globalAlpha = (1-t)*.24;
        ctx.fillRect(0,0,boardWidth,boardHeight);
        if (!reducedMotion.matches) {
          const y = t*boardHeight;
          const wave = ctx.createLinearGradient(0,y-85,0,y+25);
          wave.addColorStop(0,'#ba6cff00');
          wave.addColorStop(.7,'#edd3ff');
          wave.addColorStop(1,'#ba6cff00');
          ctx.globalAlpha = .65*(1-t);
          ctx.fillStyle = wave;
          ctx.fillRect(0,y-85,boardWidth,110);
        }
      }
      ctx.globalAlpha = 1;
    }
  }
  if (powerEffect) {
    const still = powerEffect.still || reducedMotion.matches;
    const duration = still ? powerStillTitleMs :
      Math.max(powerTitleMs-powerEffect.hitStop,powerEffect.lastHit+powerSwellMs+powerShardMs);
    if (powerAge < duration) drawPowerEffect(powerEffect,powerAge);
    else state.powerEffect = null;
  }
  if (state.clearEffect) {
    drawClearTitle(clearEffect,visualAge-clearEffect.lastHit,clearDuration);
  }
  if (state.mode === 'aim') {
    const cross = state.cost === 5;
    drawAimGuide(state.target,cross);
    if (state.target) drawMeteorTarget(state.target,cross,now);
  }
}

function tick(now) {
  const resized = layoutPending;
  if (resized) updateLayout();
  if (state.mode === 'paused') {
    if (resized) draw(state.effectsPausedAt);
    frameId = requestAnimationFrame(tick);
    return;
  }
  const elapsed = now-lastTime;
  const delta = Math.min(50,elapsed);
  lastTime = now;
  const powering = state.mode === 'power';
  if (!powering || state.power.phase !== 'settle' || !state.flash?.target || now >= state.flash.start) {
    advanceCharge(now);
  }
  if (powering) {
    playPowerHits(now);
    if (now >= state.power.until) advancePower(now);
  }
  if (state.mode === 'finishing' && now >= state.nextPieceAt) finish(true);
  const flying = state.dropFlight;
  if (!powering && state.mode === 'play') {
    state.runTime += Math.max(0,elapsed);
    const tenth = Math.floor(state.runTime/100);
    if (tenth !== state.clockTenth) {
      state.clockTenth = tenth;
      get('clock').textContent = formatTime(state.runTime);
    }
    musicPressure();
    if (!flying && !state.active) {
      if (now >= state.nextPieceAt) { spawn(); update(); }
    } else if (!flying && grounded()) {
      contactFloor();
      state.lockTime += delta;
      if (state.lockTime >= 385) locked();
    } else if (!flying) {
      if (state.resets < 8) state.lockTime = 0;
      state.elapsed += delta;
      const interval = fallInterval(state.level);
      if (state.elapsed >= interval) {
        state.elapsed -= interval;
        action('down',false);
      }
    }
  }
  if (flying && activeModes.includes(state.mode) && now >= flying.start+flying.duration) {
    state.dropFlight = null;
    state.active = flying.target;
    locked(true,flying.distance);
  }
  drawNotices(now);
  draw(now);
  frameId = requestAnimationFrame(tick);
}
function aim(cost = 3) {
  const aiming = state.mode === 'aim';
  if (aiming && state.cost === cost) { closeAim(); return; }
  if ((!aiming && !canAim()) || state.charge < cost) return;
  state.cost = cost;
  pointer = null;
  if (!aiming) state.beforeAim = state.mode;
  state.target = null;
  state.mode = 'aim';
  canvas.focus({preventScroll:true});
  update();
}
function closeAim() {
  if (state.mode !== 'aim') return;
  state.mode = state.beforeAim;
  state.target = null;
  pointer = null;
  lastTime = performance.now();
  update();
  canvas.focus({preventScroll:true});
}
function pause(exit = false) {
  if (state.mode === 'ended' || state.mode === 'intro') { if (exit) leave(); return; }
  if (state.mode === 'aim') closeAim();
  if (state.mode === 'lesson') { if(exit) leave(); return; }
  if (state.mode !== 'play' && state.mode !== 'power') return;
  state.effectsPausedAt = performance.now();
  if (state.power) state.power.remaining = Math.max(0,state.power.until-state.effectsPausedAt);
  state.mode = 'paused';
  pointer = null;
  panel(exit?'오락실로 돌아갈까요?':'잠깐 쉬어요', '점수 ' + state.score + ' · 콤보 ' + state.combo, '계속하기', '기록 남기고 나가기');
  update();
}
get('back').onclick = () => pause(true);
get('pause').onclick = () => pause();
get('mute').onclick = () => { record.muted = !record.muted; save(); update(); if (!record.muted) sound([523]); };
get('open-test').onclick = () => {
  const url = new URL(location.href);
  url.hash = 'block-test';
  window.open(url.href,'_blank','noopener');
};
get('reset-wins').onclick = () => {
  if (state.mode !== 'paused' || record.wins === 0) return;
  if (!window.confirm('누적 완주 횟수를 0회로 초기화할까요? 최고점과 최단 완주 기록은 유지됩니다.')) return;
  record.wins = 0;
  save();
  update();
  get('primary').focus();
};
get('skip').onclick = completeLesson;
get('music').onclick = () => { record.musicMuted = !record.musicMuted; save(); update(); };
get('practice').onclick = () => start(true);
get('intro-skip').onclick = completeLesson;
get('meteor').onclick = () => aim(3);
get('cross').onclick = () => aim(5);
function activatePower() {
  if (!state.target) return;
  state.power = {target:state.target,cross:state.cost === 5,phase:'hit',chain:0,rounds:0,until:performance.now(),
    keepLock:state.resets >= 8 && !!state.active && grounded()};
  state.mode = 'power';
  state.charge -= state.cost;
  state.motion = state.impact = null;
  canvas.focus({preventScroll:true});
  update();
}
let powerNoise;
function playPowerNoise(time, volume = .09, cutoff = 1800) {
  const duration = .025;
  if (!powerNoise) {
    powerNoise = audio.createBuffer(1,Math.ceil(audio.sampleRate*duration),audio.sampleRate);
    const samples = powerNoise.getChannelData(0);
    for (let i=0;i<samples.length;i++) samples[i] = Math.random()*2-1;
  }
  const source = audio.createBufferSource(), filter = audio.createBiquadFilter(), gain = audio.createGain();
  source.buffer = powerNoise;
  filter.type = 'highpass';
  filter.frequency.value = cutoff;
  gain.gain.setValueAtTime(volume,time);
  gain.gain.exponentialRampToValueAtTime(.001,time+duration);
  source.connect(filter).connect(gain).connect(audio.destination);
  source.start(time);
}

function playPowerHits(now) {
  const flash = state.flash;
  if (state.power.phase !== 'settle' || !flash?.target) return;
  let distance;
  while (flash.nextHit < flash.distances.length &&
      now-flash.start >= flash.distances[flash.nextHit]*powerHitIntervalMs) {
    distance = flash.distances[flash.nextHit];
    flash.nextHit++;
  }
  if (distance === undefined || record.muted) return;
  if (audio?.state !== 'running') {
    if (!flash.clipPlayed) playClip('clear');
    flash.clipPlayed = true;
    return;
  }
  const time = audio.currentTime;
  clearTone(time,285+distance*16,105+distance*8,.32,.042,'triangle');
  clearTone(time,1560+distance*65,700+distance*35,.08,.034,'triangle');
  playPowerNoise(time);
}
function advancePower(now) {
  const power = state.power;
  if (power.phase === 'hit') {
    const {x,y} = power.target;
    const tiles = state.board.flatMap((row,cy) => row.flatMap((type,cx) =>
      type && (cx === x || (power.cross && cy === y)) ? [{x:cx,y:cy,type}] : []));
    const still = reducedMotion.matches;
    const hitDistances = new Set([0]);
    for (const tile of tiles) {
      const distance = still ? 0 : Math.abs(tile.x-x)+Math.abs(tile.y-y);
      tile.hitAt = distance*powerHitIntervalMs;
      hitDistances.add(distance);
    }
    const distances = [...hitDistances].sort((a,b) => a-b);
    const lastHit = distances.at(-1)*powerHitIntervalMs;
    const board = state.board.map(row => row.map((type,cx) => cx === x ? null : type));
    const gravity = power.cross ? compressColumns(board,[y]) : null;
    state.board = gravity ? gravity.board : board;
    power.keepLock &&= valid(state.active) && grounded();
    const hitStop = still ? 0 : powerHitStopMs;
    const start = now+hitStop;
    state.powerEffect = state.flash = {
      tiles,start,hitStop,target:power.target,cross:power.cross,gravity:gravity?.tiles,still,distances,lastHit,nextHit:0
    };
    state.target = null;
    power.phase = 'settle';
    power.until = start+lastHit+(power.cross && still ? 0 : powerSettle);
    if (!still) shakeBoard(false,true);
    playPowerHits(now);
    updateDanger();
    return;
  }
  const board = state.board;
  const rows = power.cross && power.rounds < maxPowerChainRounds ? fullRows(board) : [];
  if (rows.length) {
    const previousLevel = state.level;
    power.rounds++;
    power.chain += rows.length;
    scoreRows(rows.length,true);
    const gravity = compressColumns(board,rows);
    state.board = gravity.board;
    power.keepLock &&= valid(state.active) && grounded();
    beginClear(board,rows,null,state.combo);
    state.flash.gravity = gravity.tiles;
    power.until = state.flash.start+state.flash.lastHit+(reducedMotion.matches ? 0 : powerSettle);
    if (state.level > previousLevel && state.lines < finishLines) planAttacks(state.level);
    toast('별빛 연쇄 ×'+power.chain);
    remember();
    update();
    return;
  }
  state.power = null;
  if (state.lines >= finishLines) {
    state.active = null;
    finish(true);
    return;
  }
  const piece = state.active;
  if (piece && !valid(piece)) {
    const top = -Math.min(...piece.cells.map(([,y]) => y));
    while (piece.y > top && !valid(piece)) piece.y--;
    if (!valid(piece)) {
      state.active = null;
      finish();
      return;
    }
  }
  state.mode = state.beforeAim;
  state.elapsed = 0;
  if (!power.keepLock) {
    state.lockTime = 0;
    state.contacted = false;
  }
  if (state.mode === 'lesson') get('lesson-text').textContent = '세로줄을 지웠어요! 별빛 다섯 개로는 십자 삭제가 가능해요.';
  update();
}
get('primary').onclick = () => {
  if (state.mode === 'ended') {
    if (testMode) get('test-start').click();
    else start(false);
  }
  else {
    get('panel').hidden = true;
    lastTime = performance.now();
    const effectsPausedFor = lastTime-state.effectsPausedAt;
    if (state.clearEffect) state.clearEffect.visualStart += effectsPausedFor;
    for (const effect of new Set([state.impact,state.levelEffect,state.flash,state.powerEffect,
        state.quadEffect,state.readyEffect,state.dropFlight,state.motion,...state.chargeFlights])) {
      if (effect && Number.isFinite(effect.start)) effect.start += effectsPausedFor;
    }
    for (const key of ['riseAt','nextPieceAt','attackUntil','toastUntil']) {
      if (Number.isFinite(state[key])) state[key] += effectsPausedFor;
    }
    state.effectsPausedAt = null;
    const power = state.power;
    state.mode = power ? 'power' : 'play';
    if (power) {
      power.until = lastTime+power.remaining;
    }
    update();
    canvas.focus({preventScroll:true});
  }
};
get('secondary').onclick = leave;
// A touch activates playback when the finger lifts, before the gesture handler runs.
for (const eventName of ['pointerup','touchend','click']) {
  shell.addEventListener?.(eventName, unlockGameAudio, {capture:true, passive:true});
}
get('audio-enable').onclick = () => {
  unlockGameAudio();
  sound([523,784]);
};
canvas.onpointerdown = event => {
  if (event.button !== 0 || !event.isPrimary) return;
  if (audio?.state !== 'running') sound([]);
  if (state.mode === 'aim') {
    canvas.setPointerCapture?.(event.pointerId);
    pointer = {id:event.pointerId,x:event.clientX,y:event.clientY,aiming:true};
    return;
  }
  if (!activeModes.includes(state.mode) || !state.active || state.dropFlight) return;
  canvas.setPointerCapture?.(event.pointerId);
  pointer = {id:event.pointerId,piece:state.active,x:event.clientX,y:event.clientY,axis:null,
    step:gestureStep};
};
function moveGesture(event) {
  if (!pointer || event.pointerId !== pointer.id || pointer.piece !== state.active) return;
  const dx = event.clientX-pointer.x, dy = event.clientY-pointer.y;
  if (!pointer.axis && Math.max(Math.abs(dx),Math.abs(dy)) >= 8) {
    pointer.axis = Math.abs(dx)>=Math.abs(dy) ? 'horizontal' : 'vertical';
  }
  if (pointer.axis === 'horizontal') {
    const steps = Math.trunc(dx/pointer.step);
    for (let i=0;i<Math.abs(steps);i++) action(steps>0?'right':'left');
    pointer.x += steps*pointer.step;
  } else if (pointer.axis === 'vertical') {
    pointer.downDistance = dy;
  }
}
canvas.onpointermove = moveGesture;
canvas.onpointerup = event => {
  if (!pointer || event.pointerId !== pointer.id) return;
  if (pointer.aiming) {
    const tap = Math.hypot(event.clientX-pointer.x,event.clientY-pointer.y) < 12;
    pointer = null;
    if (!tap || state.mode !== 'aim') return;
    const rect = canvas.getBoundingClientRect();
    const x = Math.floor((event.clientX-rect.left)*width/rect.width);
    const y = Math.floor((event.clientY-rect.top)*height/rect.height);
    if (x<0 || x>=width || y<0 || y>=height) return;
    if (state.target?.tapped && state.target.x === x && state.target.y === y) activatePower();
    else state.target = {x,y,tapped:true};
    return;
  }
  if (pointer.piece !== state.active) return;
  moveGesture(event);
  const {axis,downDistance,step} = pointer;
  pointer = null;
  if (axis === 'vertical' && downDistance >= 12) {
    action(downDistance >= Math.max(62,step*3.1) ? 'drop' : 'nudge');
  } else if (!axis) action('rotate');
};
canvas.onpointercancel = canvas.onlostpointercapture = () => { pointer = null; };
document.addEventListener('keydown', event => {
  if (shell.hidden) return;
  if (event.key === 'Escape') {
    event.preventDefault();
    if (state.mode === 'aim') closeAim();
    else if (state.mode === 'paused') get('primary').click();
    else pause();
    return;
  }
  const key = event.key.toLowerCase();
  if (['m','n'].includes(key)) {
    if (!event.repeat) aim(key === 'n' ? 5 : 3);
    return;
  }
  if (state.mode === 'aim' && event.target === canvas) {
    const direction = {ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[event.key];
    if (direction) {
      event.preventDefault();
      const row = state.target ? -1 : state.board.findLastIndex(cells => cells.some(Boolean));
      const {x,y} = state.target ?? {
        x:row < 0 ? Math.floor(width/2) : state.board[row].findIndex(Boolean),
        y:row < 0 ? height-1 : row
      };
      const [dx,dy] = direction;
      state.target = {x:Math.max(0,Math.min(width-1,x+dx)),y:Math.max(0,Math.min(height-1,y+dy))};
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (!event.repeat) activatePower();
    }
    return;
  }
  if (event.target.closest?.('button') && [' ','Enter'].includes(event.key)) return;
  if (!activeModes.includes(state.mode)) return;
  const name = {arrowleft:'left',a:'left',arrowright:'right',d:'right',arrowdown:'down',s:'down',
    arrowup:'rotate',x:'rotate',z:'reverse',w:'rotate',' ':'drop'}[key];
  if (name) {
    if (audio?.state !== 'running') sound([]);
    event.preventDefault();
    if (!event.repeat || !['drop','rotate','reverse'].includes(name)) action(name);
  }
});
document.addEventListener('visibilitychange', () => { if (document.hidden && !shell.hidden) pause(); });
window.moonlightArcade.register('blocks',{start:() => {
  if (testMode) { get('test-start').click(); return; }
  start();
  if (!record.learned) {
    state.mode = 'intro';
    pointer = null;
    get('lesson').hidden = true;
    get('intro').hidden = false;
    get('practice').focus();
    update();
  }
}});
if (testMode) {
  const picker = get('test-level');
  fallTimes.forEach((ms,index) => {
    const option = document.createElement('option');
    option.value = index+1;
    option.textContent = (index+1)+'단계 · '+(ms/1000)+'초';
    picker.append(option);
  });
  picker.value = fallTimes.length;
  shell.classList.add('sb-testing');
  audioNeedsTap = true;
  get('test-tools').hidden = false;
  get('test-start').onclick = () => start(false,Number(picker.value));
  start(false,Number(picker.value));
}
})();
