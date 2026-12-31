(() => {
'use strict';
const get = id => document.getElementById('sb-' + id);
const shell = get('game'), canvas = get('board'), ctx = canvas.getContext('2d');
const stage = shell.querySelector('.sb-stage'), scene = stage.querySelector('.sb-scene');
const field = get('field'), gauge = get('stars'), starSlots = [...gauge.children];
const width = 10, height = 18, unit = 32;
const boardWidth = width * unit, boardHeight = height * unit;
const activeModes = ['play','lesson'];
// 'melody' = 별빛 멜로디 (review/블록멜로디듣기.html), 'a'/'b' = earlier low added layers.
const blockSoundStyle = 'melody';
const rowScores = [0,100,260,460,740];
const ghostDash = [4,4], solidLine = [];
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
const storageKey = 'moonlight-starlight-blocks-v1';
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const empty = () => Array(width).fill(null);
const difficulties = {
  easy:{speed:1,attackShift:0,label:'쉬움'},
  normal:{speed:.85,attackShift:0,label:'보통'},
  hard:{speed:.75,attackShift:1,label:'어려움'}
};
const difficultyKeys = Object.keys(difficulties);
const difficultyButtons = difficultyKeys.map(key => get('difficulty-'+key));
let record = {score:0, combo:0, learned:false, muted:false, musicMuted:false, wins:0, bestTime:null};
function readRecord() {
  try {
    const {homeCard, ...savedRecord} = JSON.parse(localStorage.getItem(storageKey) || '{}') || {};
    return savedRecord;
  }
  catch { return {}; }
}
Object.assign(record, readRecord());
if (!difficultyKeys.includes(record.difficulty)) record.difficulty = 'easy';
// Keep the easy stats at the top level for the arcade home card and existing saves.
record.byDifficulty = Object.fromEntries(difficultyKeys.slice(1).map(key => [
  key,{score:0,combo:0,wins:0,bestTime:null,...record.byDifficulty?.[key]}
]));
if (!record.byDifficulty.hard.levels20) { // 1.80: 어려움이 20단계(120줄)로 늘어 예전 60줄 최단 기록은 따로 보관
  record.byDifficulty.hard.bestTime10 = record.byDifficulty.hard.bestTime;
  record.byDifficulty.hard.bestTime = null;
  record.byDifficulty.hard.levels20 = true;
}
const currentStats = () => state.difficulty === 'easy' ? record : record.byDifficulty[state.difficulty];
const save = () => {
  try {
    localStorage.setItem(storageKey, JSON.stringify(record));
  } catch {}
};
let state, frameId, lastTime, pointer, audio;
// 11~20단계는 어려움 전용 (사용자 1.80): 조금씩만 더 빨라지고, 바닥 올라오기는 10단계와 같게
const fallTimes = [910,660,500,400,340,290,255,225,200,180, 175,170,165,160,155,150,145,140,135,130];
const levelCount = (difficulty = state?.difficulty) => difficulty === 'hard' ? 20 : 10;
const finishLinesFor = difficulty => levelCount(difficulty)*6;
const fallInterval = (level, difficulty) => Math.round(fallTimes[level-1]*difficulties[difficulty].speed);
function formatTime(ms) {
  const tenths = Math.floor(ms/100);
  return String(Math.floor(tenths/600)).padStart(2,'0')+':'+
    String(Math.floor(tenths/10)%60).padStart(2,'0')+'.'+tenths%10;
}
// 1.61 (사용자 선택): 모든 난이도에서 단계마다 바닥을 약 1줄씩 줄임(23→16줄). 예전 표: 3:1 4:1+1 5:2 6:1+1+1 7:3 8:2+1 9:3+2 10:2+2
// 쉬움은 빈칸이 끝까지 2개, 보통·어려움은 7단계부터 1개(난이도 차이: 속도·빈칸·어려움은 한 단계 앞당김)
const attacksByLevel = {
  3:[[1,1]], 4:[[1,1]], 5:[[1,2]], 6:[[1,1],[3,1]],
  7:[[1,2]], 8:[[1,1],[3,1]], 9:[[1,2],[3,1]], 10:[[1,2],[3,1]]
};
for (let level = 11; level <= 21; level++) attacksByLevel[level] = attacksByLevel[10]; // 어려움 11~20단계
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
  state.motion = state.rotationEffect = null;
  if (!valid(state.active)) {
    state.active = null;
    finish();
  }
}
function grounded() { return !valid({...state.active, y:state.active.y + 1}); }
function toast(message, duration = 1450, hard = false) {
  get('notice').textContent = message;
  get('notice').classList.toggle('sb-hard-start',hard);
  get('notice').hidden = false;
  state.toastUntil = performance.now()+duration;
}
const clips = {drop:"assets/blocks/soft-drop.wav",land:"assets/blocks/land.wav",hard:"assets/blocks/hard-land.wav",clear:"assets/blocks/clear.wav"};
const clearClips = ["assets/blocks/clear-1.wav","assets/blocks/clear-2.wav","assets/blocks/clear-3.wav","assets/blocks/clear-4.wav"];
const fallback = {};
let music;
let audioNeedsTap = false;
function showAudioPrompt() {
  get('audio-enable').hidden = !audioNeedsTap || (record.muted && record.musicMuted) ||
    !activeModes.includes(state?.mode);
}
// 1.62 (사용자 선택): 단계가 올라도 빨라지지 않고, 5단계·9단계에서 곡이 바뀜(2초에 걸쳐 바꿈)
// 5~8단계 Amusement park Stage, 9~10단계 Joyfully(둘 다 MintoDog, CC0). 소리 크기는 파일에서 원곡에 맞춤
const musicTracks = [
  {from:1,src:"assets/blocks/starlight-cloud-circuit.mp3"},
  {from:5,src:"assets/blocks/starlight-stage-mid.mp3"},
  {from:9,src:"assets/blocks/starlight-stage-final.mp3"},
  // 1.81 (사용자 선택): 어려움 곡 = Sci-fi Puzzle Title (MintoDog, opengameart.org, CC0). 원래 곡(cloud-circuit)은 지뢰찾기로
  {from:1,src:"assets/blocks/starlight-stage-hard.mp3"}
];
const musicVolume = .25;
let musicPlayers = [], musicIndex = -1, musicFade = 0;
// 1.74 (사용자): 판 중간에 곡이 바뀌면 깜짝 놀람 → 한 판 내내 같은 곡. 어려움 = 원래 곡, 보통 = Amusement park Stage, 쉬움 = Joyfully
const musicByDifficulty = {hard:3, normal:1, easy:2};
const musicTrackFor = () => { // 음악 상자에서 고른 곡이 있으면 맨 끝 자리(4)에 넣어 쓴다
  const pick = window.moonlightMusic?.song('blocks');
  if (!pick) return musicByDifficulty[state?.difficulty] ?? 0;
  if (musicTracks[4]?.src !== pick.src) { musicPlayers[4]?.pause(); delete musicPlayers[4]; musicTracks[4] = {from:1, src:pick.src, volume:pick.volume}; if (musicIndex === 4) musicIndex = -1; }
  return 4;
};
function musicPlayer(i) {
  if (!musicPlayers[i]) {
    const player = new Audio(musicTracks[i].src);
    player.loop = true;
    player.preload = 'auto';
    player.volume = musicTracks[i].volume ?? musicVolume;
    musicPlayers[i] = player;
  }
  return musicPlayers[i];
}
function fadeMusic(from, to) {
  clearInterval(musicFade);
  const started = performance.now();
  musicFade = setInterval(() => {
    const t = Math.min(1,(performance.now()-started)/2000);
    if (from) from.volume = musicVolume*(1-t);
    if (to) to.volume = musicVolume*t;
    if (t < 1) return;
    clearInterval(musicFade);
    if (from) { from.pause(); from.volume = musicVolume; }
  },50);
}
function musicPressure() {
  if (!music || music.paused || record.musicMuted || !state) return;
  const index = musicTrackFor(state.level);
  const next = musicTrackFor(state.level+1);
  if (next !== index) musicPlayer(next);
  if (index === musicIndex) return;
  const previous = music;
  musicIndex = index;
  music = musicPlayer(index);
  music.currentTime = 0;
  music.volume = 0;
  music.play().catch(() => {});
  if (music.volume !== 0) { previous.pause(); music.volume = musicVolume; return; } // 아이폰은 음량을 못 바꿔서 바로 바꿈
  fadeMusic(previous,music);
}
function syncMusic() {
  if (typeof Audio !== 'function') return;
  try {
    const playing = state?.mode === 'play' || (state?.mode === 'power' && state.beforeAim === 'play');
    if (record.musicMuted || shell.hidden || !playing) {
      clearInterval(musicFade);
      musicPlayers.forEach((player,i) => { player.pause(); player.volume = musicTracks[i].volume ?? musicVolume; });
      return;
    }
    const index = musicTrackFor(state.level);
    if (!music || index !== musicIndex) {
      if (music && index !== musicIndex) music.pause();
      musicIndex = index;
      music = musicPlayer(index);
      if (state.mode === 'play' && state.placements === 0) music.currentTime = 0;
    }
    const next = musicTrackFor(state.level+1);
    if (next !== index) musicPlayer(next); // 바뀌기 한 단계 전에 미리 불러오기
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
const variations = [
  [0, 1, 1], [-3, .72, .68], [2, 1.18, 1.25], [-2, .85, .78],
  [3, 1.24, 1.15], [0, .78, .6], [-3, 1.12, 1.21], [2, .9, .88]
];

function partial(playback, time, pitch, end, volume, duration, attack) {
  const wave = audio.createOscillator(), gain = audio.createGain();
  wave.frequency.setValueAtTime(Math.min(2000,pitch), time);
  wave.frequency.exponentialRampToValueAtTime(Math.min(2000,end), time + duration * .6);
  gain.gain.setValueAtTime(.0001, time);
  gain.gain.exponentialRampToValueAtTime(volume, time + attack);
  gain.gain.exponentialRampToValueAtTime(.0001, time + duration);
  wave.connect(gain).connect(playback.bus);
  const voice = {wave, gain, id:playback.id};
  addedSoundVoices.add(voice);
  wave.onended = () => {
    addedSoundVoices.delete(voice);
    wave.disconnect();
    gain.disconnect();
  };
  wave.start(time);
  wave.stop(time + duration);
}

function strike(bus, mode, time, root, volume, duration, variation) {
  const [semitones, length, color] = variations[variation % variations.length];
  const gold = mode === 'a';
  const pitch = root * 2 ** (semitones / 12);
  const tail = duration * length * (gold ? 1 : .81);
  partial(bus, time, pitch, pitch * (gold ? .92 : .99), volume, tail, gold ? .009 : .006);
  partial(bus, time + (gold ? .012 : .005), pitch * (gold ? 2 : 1.5),
    pitch * (gold ? 2 : 1.5), volume * color * (gold ? .32 : .19), tail * (gold ? .94 : .64), .008);
  partial(bus, time + .004, pitch * (gold ? 2.7 : 2.3), pitch * (gold ? 2.7 : 2.3),
    volume * color * (gold ? .13 : .20), tail * .38, .005);
}

function chord(bus, mode, time, root, volume, duration, voices, variation) {
  const intervals = mode === 'a' ? [1, 1.25, 1.5, 2] : [1, 1.5, 2, 2.5];
  for (let i = 0; i < voices; i++) {
    strike(bus, mode, time + i * (mode === 'a' ? .022 : .047), root * intervals[i],
      volume * (i === 0 ? 1 : .48), duration, variation);
  }
}

function clearLayer(bus, mode, time, count, tier, variation) {
  for (let i = 0; i < count; i++) {
    strike(bus, mode, time + .018 + i * .094, 123 + i * 16, .069, .115, variation + i);
  }
  chord(bus, mode, time + .044 + (count - 1) * .094, 136 + tier * 9,
    .071 + tier * .018, .145 + tier * .034, tier, variation);
}

const taps = {
  move: [190, .072, .079], rotate: [240, .081, .094], drop: [163, .059, .09],
  land: [108, .098, .146], hard: [91, .126, .219]
};

function addedSound(id, bus, mode, time, variation, comboTier) {
  if (taps[id]) {
    const [pitch, volume, duration] = taps[id];
    strike(bus, mode, time, pitch * (mode === 'a' ? 1 : .88), volume, duration, variation);
    if (id === 'hard') strike(bus, mode, time + .045, 148, .057, .18, variation);
    return;
  }
  if (id.startsWith('clear')) {
    const count = Number(id.slice(5));
    clearLayer(bus, mode, time, count, Math.min(4,count), variation);
    return;
  }
  if (id === 'vertical' || id === 'cross') {
    const cross = id === 'cross';
    strike(bus, mode, time + .07, 91, cross ? .145 : .112, cross ? .32 : .24, variation);
    chord(bus, mode, time + (cross ? .212 : .151), 137, .096, .22, cross ? 4 : 2, variation);
    if (cross) strike(bus, mode, time + .29, 108, .079, .19, variation + 2);
    return;
  }
  switch (id) {
    case 'combo':
      clearLayer(bus, mode, time, 1, comboTier, variation);
      break;
    case 'level':
      chord(bus, mode, time, 130, .079, .22, 2, variation);
      chord(bus, mode, time + .21, 157, .118, .26, 4, variation);
      break;
    case 'charge3':
    case 'charge5': {
      const full = id === 'charge5';
      chord(bus, mode, time, full ? 144 : 127, full ? .095 : .078, .2, full ? 4 : 2, variation);
      strike(bus, mode, time + .418, full ? 220 : 183, .075, .19, variation);
      break;
    }
    case 'danger':
      strike(bus, mode, time, 110, .074, .145, variation);
      strike(bus, mode, time + .14, 95, .062, .17, variation);
      break;
    case 'win':
      chord(bus, mode, time, 131, .097, .29, 3, variation);
      chord(bus, mode, time + .26, 157, .119, .34, 4, variation);
      break;
    case 'lose':
      [175, 144, 99].forEach((pitch, i) =>
        strike(bus, mode, time + i * .125, pitch, .082 - i * .008, .23, variation));
      break;
  }
}

// Starlight melody layer (C major pentatonic, mid register so phone speakers carry it).
const melodyScale = [64,67,69,72,74,76,79,81,84,86,88];
const melodyColors = [[.10,.025],[.30,.09],[.17,.04],[.38,.12]];
const melodyTaps = [3,5,2,6,4,1,5,2];
function melody(id, playback, time, variation = 0, count = 1) {
  function note(step, offset, volume, duration, color = 1) {
    const frequency = 440*2**((melodyScale[step]-69)/12);
    const [second, third] = melodyColors[color];
    const start = time+offset;
    [[1,1,1],[2,second,.59],[3,third,.40]].forEach(([ratio, gain, tail]) => {
      const wave = audio.createOscillator(), envelope = audio.createGain();
      const end = start+duration*tail;
      wave.frequency.value = frequency*ratio;
      envelope.gain.setValueAtTime(0, start);
      envelope.gain.linearRampToValueAtTime(volume*gain, start+.006);
      envelope.gain.exponentialRampToValueAtTime(.0001, end-.008);
      envelope.gain.linearRampToValueAtTime(0, end);
      wave.connect(envelope).connect(playback.bus);
      const voice = {wave, gain:envelope, id:playback.id};
      addedSoundVoices.add(voice);
      wave.onended = () => { addedSoundVoices.delete(voice); wave.disconnect(); envelope.disconnect(); };
      wave.start(start);
      wave.stop(end);
    });
  }
  const phrase = (steps, start, spacing, volume, duration, color) =>
    steps.forEach((step, index) => note(step, start+spacing*index, volume, duration, color));
  if (['move','rotate','drop','land','hard'].includes(id)) {
    const [phase, gain, length] = {
      move:[0,.023,.20], rotate:[1,.060,.22], drop:[2,.054,.20], land:[3,.078,.23], hard:[4,.142,.32]
    }[id];
    note(melodyTaps[(variation+phase)%melodyTaps.length], 0, gain, length, variation%melodyColors.length);
    if (id === 'hard') note(1, .045, .051, .29, 0);
    return;
  }
  if (id.startsWith('clear')) {
    const lines = Math.min(4,Number(id.slice(5)));
    phrase([3,4,5,7].slice(0,lines), .018, .094, .108+lines*.027, .33+lines*.034, lines-1);
    if (lines === 4) phrase([3,5,8], .39, .011, .094, .46, 2);
    return;
  }
  switch (id) {
    case 'combo':
      // Long combos keep the last 10 rising notes so the run stays about one second.
      for (let i = Math.max(0,count-10); i < count; i++) {
        const step = i%8, offset = .025+(i-Math.max(0,count-10))*.104;
        note(step, offset, count >= 10 ? .176 : .15, .32, 2);
        if (count >= 5) note(step+2, offset, .050, .34, 0);
        if (count >= 10) note(step+3, offset, .042, .39, 1);
      }
      break;
    case 'level': {
      const high = count >= 10;
      phrase(high ? [3,5,6,7,8] : [3,5,6,8], 0, .095, .16, .44, 2);
      phrase(high ? [1,3,5,10] : count >= 6 ? [1,3,5] : [3], high ? .38 : .285, 0, .070, .52, 1);
      break;
    }
    case 'charge3': phrase([2,3,6], 0, .085, .145, .39, 1); break;
    case 'charge5':
      phrase([2,3,5,6,8], 0, .076, .168, .45, 2);
      phrase([3,5,6], .304, 0, .063, .53, 1);
      break;
    case 'vertical': phrase([10,9,8,7,6,5,4,3], .055, .040, .17, .30, 2); break;
    case 'cross':
      note(5, .055, .18, .43, 2);
      for (let i = 1; i <= 4; i++) {
        const offset = .055+i*.058;
        note(5-i, offset, .115, .44, 0);
        note(5+i, offset, .104, .52, 2);
      }
      phrase([10,8,6], .33, .042, .038, .62, 1);
      break;
    case 'danger':
      note(4, 0, .13, .34, 0);
      note(3, .18, .115, .39, 0);
      break;
    case 'win':
      [3,5,6,8,7,9,8,10].forEach((step, i) =>
        note(step, [0,.085,.17,.255,.37,.46,.55,.69][i], .18, i === 7 ? .54 : .37, 2));
      phrase([3,5,6,8], .69, 0, .067, .54, 1);
      break;
    case 'lose': phrase([6,5,2,0], 0, .142, .13, .48, 0); break;
  }
}

let addedSoundOutput, addedSoundBus;
let lastMoveSound = -Infinity;
const soundVariations = new Map();
const addedSoundVoices = new Set();

function cancelAddedSounds(id) {
  for (const voice of addedSoundVoices) {
    if (id && voice.id !== id) continue;
    voice.gain.disconnect();
    voice.wave.stop();
    addedSoundVoices.delete(voice);
  }
  if (!id && addedSoundBus) {
    // Disconnect the compressor's output to discard its buffered tail too.
    addedSoundBus.disconnect();
    addedSoundOutput.disconnect();
    addedSoundBus = addedSoundOutput = null;
  }
}

function playAddedSound(id, delay = 0, comboTier, count = 1) {
  if (record.muted || audio?.state !== 'running' || state.mode === 'paused') return;
  if (id === 'move') {
    const now = performance.now();
    if (now-lastMoveSound < 110) return;
    lastMoveSound = now;
  }
  if (!addedSoundBus && blockSoundStyle === 'melody') {
    // Same chain as the preview page: lowpass 2.2kHz -> gain .8 -> gentle compressor.
    addedSoundBus = audio.createBiquadFilter();
    addedSoundBus.type = 'lowpass';
    addedSoundBus.frequency.value = 2200;
    addedSoundBus.Q.value = Math.SQRT1_2;
    addedSoundOutput = audio.createGain();
    addedSoundOutput.gain.value = .8;
    const compressor = audio.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.knee.value = 16;
    compressor.ratio.value = 4;
    compressor.attack.value = .004;
    compressor.release.value = .12;
    addedSoundBus.connect(addedSoundOutput).connect(compressor).connect(audio.destination);
  } else if (!addedSoundBus) {
    addedSoundBus = audio.createDynamicsCompressor();
    addedSoundBus.threshold.value = -7;
    addedSoundBus.knee.value = 2;
    addedSoundBus.ratio.value = 16;
    addedSoundBus.attack.value = .003;
    addedSoundBus.release.value = .09;
    addedSoundOutput = audio.createGain();
    addedSoundOutput.gain.value = 3;
    // Map the boosted signal into the WaveShaper's input range before applying the soft ceiling.
    const limiterInput = audio.createGain();
    limiterInput.gain.value = 1/3;
    const limiter = audio.createWaveShaper();
    limiter.curve = Float32Array.from({length:2049}, (_, i) => {
      const x = (i/1024-1)*3;
      const magnitude = Math.abs(x);
      return magnitude <= .8 ? x : Math.sign(x)*(.8+.19*Math.tanh((magnitude-.8)/.19));
    });
    addedSoundBus.connect(addedSoundOutput).connect(limiterInput).connect(limiter).connect(audio.destination);
  }
  const variation = soundVariations.get(id) ?? 0;
  soundVariations.set(id,(variation+1)%8);
  if (blockSoundStyle === 'melody') {
    melody(id,{bus:addedSoundBus,id},audio.currentTime+delay,variation,count);
    return;
  }
  addedSound(id,{bus:addedSoundBus,id},blockSoundStyle,audio.currentTime+delay,variation,comboTier);
}

function landingSound(hard, clearing) {
  playAddedSound(hard ? 'hard' : 'land');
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
  const stats = currentStats();
  get('difficulty-label').textContent = difficulties[state.difficulty].label;
  get('wins').textContent = stats.wins+'회';
  get('best-score').textContent = stats.score.toLocaleString('ko-KR');
  get('best-time').textContent = stats.bestTime === null ? '—' : formatTime(stats.bestTime);
  get('reset-wins').hidden = state.mode !== 'paused';
  get('change-difficulty').hidden = state.mode !== 'paused';
  get('guide-open').hidden = state.mode !== 'paused';
  get('reset-wins').disabled = stats.wins === 0;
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
const linePower = 0;
const hasPower = cost => cost === linePower ? state.lineItem === 1 : state.charge >= cost;
function updatePowers() {
  gauge.setAttribute('aria-label','별빛 '+state.charge+'/5');
  starSlots.forEach((slot,i) => slot.classList.toggle('ready',i < state.charge));
  const aiming = state.mode === 'aim';
  for (const [id,cost] of [['meteor',3],['line',linePower],['cross',5]]) {
    const button = get(id);
    button.disabled = !(aiming || canAim()) || !hasPower(cost);
    button.setAttribute('aria-pressed',String(aiming && state.cost === cost));
  }
  get('line-count').textContent = '×'+state.lineItem;
  get('line').setAttribute('aria-label','가로 ×'+state.lineItem);
  get('pause').disabled = state.mode === 'lesson';
  canvas.classList.toggle('sb-full',state.charge === 5);
}
function remember() {
  const stats = currentStats();
  stats.score = Math.max(stats.score,state.score);
  stats.combo = Math.max(stats.combo,state.bestCombo);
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
  for (const row of state.board) {
    const x = row.indexOf('rubbleStar');
    if (x >= 0) row[x] = 'rubble';
  }
  clearChargeFlights();
  if (/^(세로|십자) 삭제 준비!$/.test(get('notice').textContent)) state.toastUntil = 0;
  shell.classList.toggle('sb-ended',true);
  const stats = currentStats();
  if (won) {
    stats.wins++;
    if (stats.bestTime === null || state.runTime < stats.bestTime) stats.bestTime = state.runTime;
  }
  remember();
  // 완주하면 축하 + 다음 난이도로 (사용자 1.80): 쉬움 → 보통 → 어려움, 어려움은 다시 도전
  const label = difficulties[state.difficulty].label;
  const nextKey = won ? difficultyKeys[difficultyKeys.indexOf(state.difficulty)+1] : null;
  state.nextDifficulty = nextKey || null;
  panel(won ? label+' '+levelCount()+'단계 완주! 축하해요' : '별빛 결산',
    (won ? (nextKey ? '이제 '+difficulties[nextKey].label+'에 도전해 보세요!\n' : '가장 어려운 단계까지 다 깼어요!\n') : '')+
    label+' · 점수 '+state.score.toLocaleString('ko-KR')+' · '+Math.min(state.lines,finishLinesFor(state.difficulty))+'줄'+
    '\n플레이 시간 '+formatTime(state.runTime)+' · 누적 완주 '+stats.wins+'회'+
    '\n최고점 '+stats.score.toLocaleString('ko-KR')+
    ' · 최단 완주 '+(stats.bestTime === null ? '—' : formatTime(stats.bestTime)),
    nextKey ? difficulties[nextKey].label+' 도전' : '다시 도전');
  if (won) winFireworks();
  playAddedSound(won ? 'win' : 'lose');
  sound(won ? [523,659,784,1047] : [392,330,262]);
  update();
}
function start(lesson, difficulty = lesson ? 'easy' : record.difficulty) {
  stopWinFireworks();
  cancelAddedSounds();
  sound([]);
  lastSoftDrop = -Infinity;
  cancelAnimationFrame(frameId);
  pointer = null;
  clearChargeFlights();
  canvas.classList.remove('sb-shake','sb-shake-small','sb-shake-big');
  document.getElementById('home').hidden = true;
  shell.hidden = false;
  get('difficulty-picker').hidden = true;
  stage.inert = false;
  layoutPending = true;
  shell.classList.toggle('sb-ended',false);
  get('intro').hidden = get('panel').hidden = get('notice').hidden = true;
  get('lesson').hidden = !lesson;
  state = {board:Array.from({length:height},empty), queue:[], active:null, mode:lesson?'lesson':'play', difficulty,
    score:0, lines:0, combo:0, bestCombo:0, level:1, charge:0, lineItem:0, target:null, flash:null, lessonPlaced:false,
    runTime:0, clockTenth:0, placements:0, attacks:[], chargeFlights:[]};
  if (lesson) {
    state.queue.push('O','L','T');
    for (const x of [0,1,2,3,4,7,8,9]) state.board[height-1][x] = x < 4 ? 'T':'S';
    get('lesson-text').textContent = '판을 옆으로 밀어 점선을 빈틈에 맞춘 뒤 떨어뜨려 보세요.';
    get('skip').textContent = '건너뛰기';
  }
  spawn();
  if (!lesson && difficulty === 'hard') toast('어려움 시작! 20단계까지 가요',2800,true); // 사용자 1.80
  update();
  canvas.focus({preventScroll:true});
  lastTime = performance.now();
  frameId = requestAnimationFrame(tick);
}
function leave() {
  stopWinFireworks();
  cancelAddedSounds();
  if (state && state.mode !== 'lesson') remember();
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
  showDifficultyPicker();
}
let selectedDifficulty = 0;
function highlightDifficulty(index, focus = true) {
  selectedDifficulty = index;
  difficultyButtons.forEach((button,i) => button.setAttribute('aria-pressed',String(i === index)));
  if (focus) difficultyButtons[index].focus({preventScroll:true});
}
function showDifficultyPicker() {
  if (state?.mode === 'paused') remember();
  cancelAnimationFrame(frameId);
  cancelAddedSounds();
  clearChargeFlights();
  pointer = null;
  state = null;
  document.getElementById('home').hidden = true;
  shell.hidden = false;
  get('intro').hidden = get('panel').hidden = true;
  stage.inert = true;
  get('difficulty-picker').hidden = false;
  syncMusic();
  showAudioPrompt();
  highlightDifficulty(difficultyKeys.indexOf(record.difficulty));
}
function selectDifficulty(key) {
  record.difficulty = key;
  save();
}
difficultyButtons.forEach((button,i) => {
  button.onfocus = () => highlightDifficulty(i,false);
  button.onclick = () => {
    const key = difficultyKeys[i];
    selectDifficulty(key);
    start(false);
  };
});
get('difficulty-back').onclick = leave;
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
// Shifted levels past the table (hard 20 -> 21) schedule nothing extra at the very end.
const attackLevel = level => level+difficulties[state.difficulty].attackShift;
function planAttacks(level) {
  const easy = state.difficulty === 'easy';
  const pattern = attacksByLevel[level];
  if (!pattern) return;
  const gap = Math.floor(Math.random()*width);
  for (const [delay,count] of pattern) {
    const rows = Array.from({length:count},(_,i) => {
      const hole = (gap+delay*3+i*3)%width;
      const holes = level >= 7 && !easy ? [hole] :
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
  const danger = state.board.slice(0,5).some(row => row.some(Boolean));
  if (danger && !state.danger) state.dangerEffect = {start:performance.now()};
  state.danger = danger;
  field.classList.toggle('sb-danger',danger);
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
    state.dangerEffect = {start:performance.now()};
    if (state.mode !== 'finishing' && state.mode !== 'ended' && state.lines < finishLinesFor(state.difficulty)) {
      playAddedSound('danger');
    }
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
  state.level = Math.min(levelCount(),1+Math.floor(state.lines/6));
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
    if (state.mode !== 'lesson' && state.lineItem === 0 &&
        !state.board.some(row => row.includes('rubbleStar'))) {
      const cells = state.board.slice(-risen).flatMap(row => row.flatMap((type,x) =>
        type === 'rubble' ? [{row,x}] : []));
      if (cells.length) {
        const {row,x} = cells[Math.floor(Math.random()*cells.length)];
        row[x] = 'rubbleStar';
      }
    }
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
  if (state.lines >= finishLinesFor(state.difficulty)) {
    state.active = null;
    state.mode = 'finishing';
    state.nextPieceAt = state.flash.start+state.flash.lastHit+clearSettle;
    update();
    return;
  }
  if (!riseDue()) return;
  if (state.level > previousLevel) {
    planAttacks(attackLevel(state.level));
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
      state.motion = state.rotationEffect = null;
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
  if (manual) {
    state.motion = {piece:state.active, name, start:performance.now()};
    if (name === 'rotate' || name === 'reverse') state.rotationEffect = state.motion;
  }
  if (pointer && pointer.piece === state.active) pointer.piece = next;
  state.active = next;
  contactFloor();
  if (name === 'left' || name === 'right') playAddedSound('move');
  if ((name === 'rotate' || name === 'reverse') && !record.muted) {
    playAddedSound('rotate');
    if (audio?.state === 'running') clearTone(audio.currentTime,1850,930,.067,.029,'triangle');
    else playClip('drop',.25);
  }
  if ((name === 'down' || name === 'nudge') && manual && !state.contacted && !record.muted) {
    const now = performance.now();
    if (now - lastSoftDrop >= 38) {
      lastSoftDrop = now;
      playAddedSound('drop');
      playClip('drop',.18);
    }
  }
}
let starPulse = 0;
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
  if (type === 'rubbleStar' && state.mode !== 'ended') {
    ctx.save();
    ctx.fillStyle = '#3a2350';
    ctx.fillRect(px+2,py+2,unit-4,unit-4);
    ctx.fillStyle = '#ffe178';
    ctx.shadowColor = '#ffc249';
    ctx.shadowBlur = 5+starPulse*3;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold '+(24+starPulse*2)+'px MoonJua,system-ui';
    ctx.fillText('★',px+unit/2,py+unit/2+1);
    ctx.restore();
  }
  if (blockSymbols[type]) {
    ctx.fillStyle = '#2e164e78';
    ctx.font = 'bold 15px MoonJua,system-ui';
    ctx.textAlign = 'center';
    ctx.fillText(blockSymbols[type],px+16,py+21);
  }
}
const maxParticles = 108;
let particlesLeft = maxParticles;
const landingSquashMs = 80, dropTrailMs = 120, landingDustMs = 310;
const clearRowFxMs = 275, clearRowSwellMs = 38, stillFxMs = 145, levelFxMs = 540;
const gold = '#ffe39a', white = '#fff8e6', pink = '#ff9acb';
const easeOut = t => 1-(1-t)**2;
const comboStep = combo => combo >= 10 ? 3 : combo >= 5 ? 2 : 1;

function clipEffects() {
  ctx.beginPath();
  ctx.rect(0,3*unit,boardWidth,boardHeight-3*unit);
  ctx.clip();
}

function lightBand(x,y,rx,ry,start = 0,end = Math.PI*2,reverse = false) {
  const alpha = ctx.globalAlpha;
  for (const [width,color,opacity] of [[.84,pink,.24],[.62,'#e793c6',.48],[.36,gold,1]]) {
    const half = width*unit/2;
    const innerX = Math.max(.1,rx-half), innerY = Math.max(.1,ry-half);
    ctx.globalAlpha = alpha*opacity;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x,y,rx+half,ry+half,0,start,end,reverse);
    ctx.lineTo(x+innerX*Math.cos(end),y+innerY*Math.sin(end));
    ctx.ellipse(x,y,innerX,innerY,0,end,start,!reverse);
    ctx.closePath();
    ctx.fill('evenodd');
  }
  ctx.globalAlpha = alpha;
}

function burstStars(x,y,t,count,radius,size,spread = .65) {
  const reach = radius*(.28+easeOut(t)*.72);
  for (let i=0;i<count && particlesLeft>0;i++) {
    const angle = i*2.399963;
    const r = reach*(.45+i%7*.09);
    ctx.fillStyle = i%4 === 0 ? pink : i%3 === 0 ? white : gold;
    starBurst(x+Math.cos(angle)*r,y+Math.sin(angle)*r*spread-t*25,
      size*(.66+i%4*.19)*(1-t*.55),angle+t*2.8);
  }
}

function starlightBurst(x,y,t,power,rx,ry) {
  const travel = easeOut(t);
  ctx.save();
  ctx.globalAlpha = Math.min(1,(1-t)*1.8);
  lightBand(x,y,13+rx*travel,8+ry*travel);
  if (power >= 3) lightBand(x,y,9+rx*travel*.67,5+ry*travel*.67);
  burstStars(x,y,t,14+power*12,rx*1.18,8+power*2);
  ctx.restore();
}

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
const powerSettle = 240;
const maxPowerChainRounds = 20;

function clearChargeFlights() {
  if (!state) return;
  state.chargeFlights.forEach(flight => flight.star?.remove());
  state.chargeFlights.length = 0;
  state.readyEffect = null;
  starSlots.forEach(slot => slot.classList.remove('sb-spark'));
}
function queueLineItem({x,y}, start) {
  if (state.lineItem || state.mode === 'lesson' || state.beforeAim === 'lesson') return;
  state.lineItem = 1;
  state.chargeFlights.push({row:y,center:x+.5,start,line:true});
}
function queueCharge(flash, amount) {
  if (state.mode === 'ended') return;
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
    toast(cross ? '십자 삭제 준비!' : '세로 삭제 준비!');
    playAddedSound(cross ? 'charge5' : 'charge3');
    sound(cross ? [523,659,784,1047] : [659,880,1047]);
  }
}
function advanceCharge(now) {
  if (state.mode === 'ended') return;
  const flights = state.chargeFlights;
  flights.forEach(flight => {
    const t = (now-flight.start)/400;
    if (t >= 0 && flight.line && !flight.announced) {
      flight.announced = true;
      toast('가로 삭제 획득!');
      sound([523,659,784,1047]);
    }
    if (t < 0 || t >= 1 || reducedMotion.matches) return;
    const slot = flight.line ? get('line') : starSlots[flight.slotIndex];
    if (!flight.star) {
      flight.star = document.createElement('span');
      flight.star.className = 'sb-flight';
      flight.star.setAttribute('aria-hidden','true');
      flight.star.textContent = flight.line ? '★' : '✦';
      flight.star.style.fontSize = '38px';
      flight.star.style.width = flight.star.style.lineHeight = '38px';
      flight.star.style.textAlign = 'center';
      gauge.closest('.sb-scene').append(flight.star);
    }
    if (flight.line || flight.slot !== slot) {
      const scene = flight.star.parentElement.getBoundingClientRect();
      const board = canvas.getBoundingClientRect();
      const target = slot.getBoundingClientRect();
      flight.fromX = board.left-scene.left+flight.center/width*board.width-19;
      flight.fromY = board.top-scene.top+(flight.row+.5)/height*board.height-19;
      flight.toX = target.left-scene.left+target.width/2-19;
      flight.toY = target.top-scene.top+target.height/2-19;
      flight.slot = slot;
    }
    const eased = t*(2-t);
    const arc = Math.sin(t*Math.PI);
    const x = flight.fromX+(flight.toX-flight.fromX)*eased+arc*(flight.line ? 0 : 42);
    const y = flight.fromY+(flight.toY-flight.fromY)*eased-arc*(flight.line ? 28 : 88);
    flight.star.style.textShadow = '0 0 8px #ffc144, 0 0 14px #ff9acb, '+
      [-1,-2,-3,-4].map(i => (i*6*arc)+'px '+(i*5*arc)+'px #ffda7a').join(', ');
    flight.star.style.transform = 'translate('+x+'px,'+y+'px)';
  });
  for (let i=0;i<flights.length;) {
    const flight = flights[i];
    if (now < flight.start+400) { i++; continue; }
    flights.splice(i,1);
    flight.star?.remove();
    if (flight.line) continue;
    if (state.charge > flight.slotIndex) {
      const slot = starSlots[flight.slotIndex];
      slot.classList.remove('sb-spark');
      void slot.offsetWidth;
      slot.classList.add('sb-spark');
      if (flight.slotIndex === 2 || flight.slotIndex === 4) {
        state.readyEffect = {cross:flight.slotIndex === 4,start:now};
      }
    }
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
  }
  queueCharge(state.flash,charge);
  ordered.forEach((y,index) => {
    const x = board[y].indexOf('rubbleStar');
    if (x >= 0) queueLineItem({x,y},start+clearWindup+index*clearIntervalMs);
  });
  if (state.flash.quad && !ordinary) state.quadEffect = state.flash;
  if (record.muted) return;
  if (audio?.state !== 'running') {
    playClip(clearClips[Math.min(4,ordered.length)-1]);
    return;
  }
  if (ordered.length) {
    playAddedSound('clear'+ordered.length);
    if (combo > 1) playAddedSound('combo',(lastHit-clearWindup)/1000+.035,[1,2,4][comboStep(combo)-1],combo);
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

function drawAimGuide(target, cross, line) {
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
  const title = line ? '가로줄이 삭제됩니다.' : cross ? '십자로 삭제됩니다.' : '세로줄이 삭제됩니다.';
  ctx.font = 'bold 22px MoonJua,system-ui';
  ctx.strokeText(title,x,y-12);
  ctx.fillText(title,x,y-12);
  ctx.font = '17px MoonJua,system-ui';
  const hint = line && target ? '같은 줄을 다시 누르거나 Enter' : '블럭을 선택하세요.';
  ctx.strokeText(hint,x,y+13);
  ctx.fillText(hint,x,y+13);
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

const quadTail = 560;

function drawQuadFinale(flash, age) {
  const still = reducedMotion.matches;
  const duration = still ? stillFxMs : quadTail;
  const elapsed = age-flash.lastHit;
  if (elapsed < 0 || elapsed >= duration) return;
  if (!still) starlightBurst(boardWidth/2,458,elapsed/duration,4,158,96);
  if (flash.points === undefined) drawClearTitle(flash,elapsed,duration);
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
  ctx.font = '900 '+size+'px MoonJua,system-ui';
  ctx.strokeText(text,0,0);
  ctx.fillText(text,0,0);
  ctx.restore();
}

function drawClearTitle(flash, elapsed, duration) {
  if (elapsed < 0 || elapsed >= duration) return;
  const t = elapsed/duration;
  const alpha = Math.min(1,(1-t)*2.4);
  const count = flash.rows.length;
  const step = comboStep(flash.combo);
  const y = flash.quad ? 310 : 390-count*20;
  const pop = reducedMotion.matches ? 1 : 1+.12*Math.sin(Math.PI*Math.min(1,t*3));
  drawEffectText(flash.quad ? '4줄 동시 삭제!' : count+'줄!',boardWidth/2,y,
    flash.quad ? 39 : 32+count*7,gold,alpha,pop);
  if (flash.scoreLabel) drawEffectText(flash.scoreLabel,boardWidth/2,y+43,25,white,alpha);
  if (flash.combo >= 2) {
    drawEffectText('콤보 '+flash.combo+'!',boardWidth/2,y-54,29+step*9,step === 3 ? white : gold,alpha,pop);
  }
}

function showLevelUp(chain = false) {
  const start = state.flash.start+state.flash.lastHit+105;
  state.levelEffect = {start,label:'단계 '+state.level+'!',legacySound:!chain};
  playAddedSound('level',Math.max(0,start-performance.now())/1000,undefined,state.level);
}

function drawLevelUp(now) {
  const effect = state.levelEffect;
  if (!effect || now < effect.start) return;
  const still = reducedMotion.matches;
  const t = (now-effect.start)/(still ? stillFxMs : levelFxMs);
  if (t >= 1) { state.levelEffect = null; return; }
  if (effect.legacySound && state.mode !== 'paused') {
    effect.legacySound = false;
    sound([523,659,784,1047]);
  }
  const alpha = Math.min(1,(1-t)*2.2);
  const x = boardWidth/2, y = 5*unit, size = 56;
  const pop = still ? 1 : 1+.12*Math.sin(Math.PI*Math.min(1,t*3));
  if (!still) {
    ctx.save();
    ctx.font = '900 '+size+'px MoonJua,system-ui';
    const rx = ctx.measureText(effect.label).width*pop/2+10;
    const ry = size*(.60+.12*easeOut(t));
    const thickness = size*pop*.18;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#f9bd54';
    ctx.shadowColor = 'rgba(255,195,88,.75)';
    ctx.shadowBlur = 9;
    ctx.beginPath();
    ctx.ellipse(x,y,rx+4,ry+4,0,0,Math.PI*2);
    ctx.ellipse(x,y,rx+4-thickness,ry+4-thickness,0,0,Math.PI*2);
    ctx.fill('evenodd');
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffe8a0';
    ctx.beginPath();
    ctx.ellipse(x,y,rx+4-thickness*.5,ry+4-thickness*.5,0,0,Math.PI*2);
    ctx.ellipse(x,y,rx+4-thickness,ry+4-thickness,0,0,Math.PI*2);
    ctx.fill('evenodd');
    for (let i=0;i<12;i++) {
      const angle = i*Math.PI/6+t*.7;
      ctx.fillStyle = i%3 === 0 ? white : gold;
      starBurst(x+rx*Math.cos(angle),y+ry*Math.sin(angle),size*.085,angle);
    }
    ctx.restore();
  }
  drawEffectText(effect.label,x,y,size,gold,alpha,pop);
}

function drawReadyEffect(now) {
  const effect = state.readyEffect;
  if (!effect) return;
  const {cross,start} = effect;
  if (state.charge < (cross ? 5 : 3)) { state.readyEffect = null; return; }
  const still = reducedMotion.matches;
  const t = (now-start)/(still ? stillFxMs : cross ? 380 : 340);
  if (t >= 1) { state.readyEffect = null; return; }
  if (!still) starlightBurst(cross ? 272 : 160,525,t,cross ? 4 : 2,cross ? 137 : 82,cross ? 117 : 70);
  const alpha = Math.min(1,(1-t)*2.4);
  drawEffectText(cross ? '5개 충전!' : '3개 충전!',boardWidth/2,15*unit,cross ? 47 : 41,gold,alpha);
  drawEffectText(cross ? '십자 폭발 준비' : '세로 폭발 준비',boardWidth/2,16.35*unit,24,white,alpha);
}

function drawDanger(now) {
  const effect = state.dangerEffect;
  if (!effect) return;
  const still = reducedMotion.matches;
  const t = (now-effect.start)/(still ? stillFxMs : 480);
  if (t >= 1) { state.dangerEffect = null; return; }
  const alpha = 1-t;
  ctx.save();
  ctx.globalAlpha = alpha;
  for (const side of [0,1]) {
    const edge = side*boardWidth, direction = side ? -1 : 1;
    ctx.fillStyle = '#c86da3';
    ctx.fillRect(edge-(side ? 10 : 0),3*unit,10,86);
    if (still) continue;
    for (let i=0;i<3;i++) {
      ctx.fillStyle = i === 1 ? gold : pink;
      starBurst(edge+direction*(10+10*easeOut(t)),110+i*26,13+i*1.5,t*2);
    }
  }
  ctx.restore();
  drawEffectText('위험!',boardWidth/2,217,42,gold,alpha);
}

function drawPowerBeam(flash, age) {
  const fade = Math.max(0,(age-flash.lastHit)/powerBeamFadeMs);
  if (age < 0 || fade >= 1) return;
  const x = (flash.target.x+.5)*unit, y = (flash.target.y+.5)*unit;
  const reach = (Math.floor(Math.min(age,flash.lastHit)/powerHitIntervalMs)+.5)*unit;
  const radius = unit*(flash.cross ? .49 : .44)*(1-fade*.5);
  ctx.save();
  ctx.globalAlpha = 1-fade;
  for (const [scale,color] of [[1,flash.line ? '#dc8b2d' : '#b86f9d'],[.74,gold],[.25,white]]) {
    const w = radius*scale;
    ctx.fillStyle = color;
    if (flash.line) ctx.fillRect(0,y-w,boardWidth,w*2);
    else ctx.fillRect(x-w,y-reach,w*2,reach*2);
    if (flash.cross) ctx.fillRect(x-reach,y-w,reach*2,w*2);
  }
  ctx.restore();
}

function drawPowerShards(flash, age) {
  ctx.save();
  for (const {x,y,hitAt} of flash.tiles) {
    const t = (age-hitAt-powerSwellMs)/powerShardMs;
    if (t < 0 || t >= 1) continue;
    ctx.globalAlpha = (1-t)**.85;
    burstStars((x+.5)*unit,(y+.5)*unit-24*easeOut(t),t,flash.cross ? 3 : 2,44,11,1.5);
  }
  ctx.restore();
}

function drawPowerEffect(flash, age) {
  const still = flash.still || reducedMotion.matches;
  const introAge = age+flash.hitStop;
  const x = (flash.target.x+.5)*unit, y = (flash.target.y+.5)*unit;
  if (!still) {
    if (age < 0) {
      lightBand(x,y,25,25);
      ctx.fillStyle = white;
      starBurst(x,y,14,introAge/150);
    } else {
      drawPowerBeam(flash,age);
      const t = age/(powerTitleMs-flash.hitStop);
      if (t < 1) starlightBurst(x,y,t,flash.cross ? 5 : 3,flash.cross ? 174 : 110,112);
      drawPowerShards(flash,age);
      if (flash.line && t < 1) {
        ctx.save();
        ctx.globalAlpha = 1-t;
        ctx.fillStyle = gold;
        for (let cx=0;cx<width;cx++) burstStars((cx+.5)*unit,y,t,3,65,6);
        ctx.restore();
      }
    }
  }
  const t = introAge/(still ? powerStillTitleMs : powerTitleMs);
  if (t >= 1) return;
  const alpha = Math.min(1,(1-t)*2.5);
  drawEffectText(flash.line ? '가로 폭발!' : flash.cross ? '십자 폭발!' : '별빛 폭발!',boardWidth/2,265,flash.cross ? 47 : 43,gold,alpha);
  drawEffectText('+'+flash.tiles.length+'칸',boardWidth/2,307,24,white,alpha);
}

function drawRowBurst(flash, age) {
  const still = reducedMotion.matches;
  const duration = still ? stillFxMs : clearRowFxMs;
  const power = Math.min(4,flash.rows.length);
  const step = comboStep(flash.combo);
  ctx.save();
  const tBurst = (age-flash.lastHit)/clearRowFxMs;
  if (!still && !flash.quad && tBurst >= 0 && tBurst < 1) {
    const strength = Math.max(power,step);
    if (strength >= 2) {
      starlightBurst(boardWidth/2,493,tBurst,strength,66+23*strength,32+16*strength);
      if (step > 1 && power >= step) {
        ctx.globalAlpha = 1-tBurst;
        burstStars(boardWidth/2,493,tBurst,6*(step-1),82+step*16,8+step*2);
      }
    } else {
      ctx.globalAlpha = 1-tBurst;
      burstStars(boardWidth/2,493,tBurst,26,89,10);
    }
  }
  const visibleRows = flash.rows.filter((_,i) => {
    const elapsed = age-clearWindup-i*clearIntervalMs;
    return elapsed >= 0 && elapsed < duration;
  }).length;
  const rowBudget = Math.floor(particlesLeft/Math.max(1,visibleRows));
  for (let index=flash.rows.length-1;index>=0;index--) {
    const t = (age-clearWindup-index*clearIntervalMs)/duration;
    if (t < 0 || t >= 1) continue;
    const y = (flash.rows[index]+.5)*unit;
    const travel = easeOut(t);
    ctx.globalAlpha = still ? .65*(1-t) : Math.min(1,(1-t)*2);
    for (const [depth,color] of [[32,'#b85f86'],[24,gold],[12,white]]) {
      ctx.fillStyle = color;
      ctx.fillRect(0,y-depth/2,boardWidth,depth);
    }
    if (still) continue;
    const count = Math.min(rowBudget,16+power*6+(step-1)*6);
    for (let i=0;i<count && particlesLeft>0;i++) {
      const direction = i%2 ? 1 : -1;
      const x = 8+(i*79)%305+direction*32*travel;
      ctx.fillStyle = i%3 ? gold : white;
      starBurst(x,y+direction*(12+i%7*8)*travel,(7+i%4*2+power)*(1-t*.45),i+t*4);
    }
  }
  ctx.restore();
}

function drawClearParticles(flash, age) {
  if (!flash.target) {
    drawRowBurst(flash,age);
    if (flash.points === undefined && !flash.quad) drawClearTitle(flash,age-flash.lastHit,
      reducedMotion.matches ? stillFxMs : clearRowFxMs);
    return;
  }
  ctx.save();
  for (const {x,y,hitAt} of flash.tiles) {
    const elapsed = age-hitAt;
    if (elapsed < 0 || elapsed >= powerFlashMs) continue;
    ctx.globalAlpha = (1-elapsed/powerFlashMs)**2;
    ctx.fillStyle = gold;
    ctx.fillRect(x*unit+1,y*unit+1,unit-2,unit-2);
    ctx.fillStyle = white;
    ctx.fillRect((x+.3)*unit,(y+.3)*unit,unit*.4,unit*.4);
  }
  ctx.restore();
}
let dropLight;
function drawDropTrail(piece,distance,alpha,offsetX = 0,offsetY = 0) {
  if (distance <= 0) return;
  if (!dropLight) {
    dropLight = document.createElement('canvas');
    dropLight.width = 32;
    dropLight.height = 176;
    const light = dropLight.getContext('2d');
    const vertical = light.createLinearGradient(0,0,0,176);
    vertical.addColorStop(0,'#ffad4a00');
    vertical.addColorStop(.18,'#ffad4a70');
    vertical.addColorStop(.5,'#ffd05af0');
    vertical.addColorStop(.82,'#ffe39a');
    vertical.addColorStop(.96,'#fffdf2');
    vertical.addColorStop(1,'#fffdf200');
    light.fillStyle = vertical;
    light.fillRect(0,0,32,176);
    const edges = light.createLinearGradient(0,0,32,0);
    edges.addColorStop(0,'#ffffff00');
    edges.addColorStop(.28,'#ffffffd9');
    edges.addColorStop(.5,'#ffffff');
    edges.addColorStop(.72,'#ffffffd9');
    edges.addColorStop(1,'#ffffff00');
    light.globalCompositeOperation = 'destination-in';
    light.fillStyle = edges;
    light.fillRect(0,0,32,176);
  }
  const columns = new Map();
  for (const [x,y] of piece) columns.set(x,Math.max(y,columns.get(x) ?? y));
  const depth = Math.min(distance*unit,dropLight.height);
  ctx.save();
  ctx.globalAlpha = alpha;
  for (const [x,y] of columns) {
    const bottom = (offsetY+y+.6)*unit;
    ctx.drawImage(dropLight,(offsetX+x+.1)*unit,bottom-depth,.8*unit,depth);
  }
  ctx.restore();
}

function drawFallingPiece(flight, now) {
  const {target,distance,start,duration} = flight;
  const progress = Math.max(0,Math.min(1,(now-start)/duration));
  const traveled = distance*progress**1.45;
  const y = target.y-distance+(reducedMotion.matches ? 0 : traveled);
  const color = colors[target.type];
  if (!reducedMotion.matches) {
    ctx.save();
    clipEffects();
    drawDropTrail(target.cells,traveled,.95,target.x,y);
    ctx.restore();
  }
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
  const {cells,distance,hard} = impact;
  const t = Math.max(0,elapsed)/(still ? stillFxMs : hard ? landingDustMs : 260);
  if (t >= 1) return;
  ctx.save();
  if (!still && hard && elapsed < dropTrailMs) {
    drawDropTrail(cells,distance,1-Math.max(0,elapsed)/dropTrailMs);
  }
  const floor = Math.max(...cells.map(([,y]) => y));
  const center = cells.reduce((sum,[x]) => sum+x+.5,0)/cells.length;
  const y = Math.min(boardHeight-18,(floor+1)*unit-6);
  if (!still) starlightBurst(center*unit,y,t,hard ? 4 : 1,hard ? 154 : 65,hard ? 42 : 20);
  ctx.globalAlpha = (1-t)**3*(hard ? .68 : .48);
  ctx.fillStyle = white;
  cells.forEach(([x,y]) => ctx.fillRect(x*unit+3,y*unit+3,unit-6,unit-6));
  ctx.restore();
}

function drawRotateTrail(piece, name, t) {
  const direction = name === 'reverse' ? -1 : 1;
  const pivot = piece.type === 'I' ? 2 : 1.5;
  const x = (piece.x+pivot)*unit, y = (piece.y+pivot)*unit;
  const radius = (piece.type === 'I' ? 2.48 : 2.34)*unit;
  const start = y < radius ? 0 : y+radius > boardHeight ? Math.PI : -Math.PI/2;
  const tip = start+direction*(.65+t*Math.PI*2);
  const tail = tip-direction*2.75;
  ctx.save();
  ctx.globalAlpha = Math.min(1,(1-t)*3);
  ctx.shadowColor = '#ffb52e';
  ctx.shadowBlur = 12;
  lightBand(x,y,radius,radius,tail,tip,direction < 0);
  for (let i=0;i<5;i++) {
    const angle = tip-direction*i*.62;
    ctx.fillStyle = i%2 ? gold : white;
    starBurst(x+Math.cos(angle)*radius,y+Math.sin(angle)*radius,12-i,angle);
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
  if (!get('guide').hidden) placeGuide();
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
  starPulse = reducedMotion.matches ? 0 : Math.sin((state.effectsPausedAt ?? now)/240);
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
  ctx.save();
  clipEffects();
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
      if (clearEffect.quad) drawQuadFinale(clearEffect,visualAge);
      drawClearParticles(clearEffect,visualAge);
    }
  }
  drawLevelUp(effectsNow);
  drawReadyEffect(effectsNow);
  drawDanger(effectsNow);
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
  ctx.restore();
  if (state.dropFlight) drawFallingPiece(state.dropFlight,now);
  else if (state.active && valid(state.active,visibleBoard)) {
    const {type,cells,x,y} = state.active;
    let landing = y;
    if (!state.power) while (valid({...state.active,y:landing+1})) landing++;
    if (landing !== y) cells.forEach(([cx,cy]) => drawBlock(x+cx,landing+cy,type,true));
    const motion = state.motion;
    const rotating = motion?.name === 'rotate' || motion?.name === 'reverse';
    const t = motion ? Math.max(0,now-motion.start)/125 : 1;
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
    const rotation = state.rotationEffect;
    if (rotation) {
      const progress = Math.max(0,now-rotation.start)/220;
      if (progress >= 1) state.rotationEffect = null;
      else if (!still) drawRotateTrail(state.active,rotation.name,progress);
    }
    ctx.save();
    ctx.shadowColor = colors[type];
    ctx.shadowBlur = 9;
    cells.forEach(([cx,cy]) => drawBlock(x+cx,y+cy,type));
    ctx.restore();
  }
  if (state.mode === 'aim') {
    const cross = state.cost === 5;
    const line = state.cost === linePower;
    drawAimGuide(state.target,cross,line);
    if (state.target && line) {
      const y = state.target.y*unit;
      ctx.fillStyle = '#ffce5f52';
      ctx.fillRect(0,y,boardWidth,unit);
      ctx.strokeStyle = '#ffe39a';
      ctx.lineWidth = 2;
      ctx.strokeRect(1,y+1,boardWidth-2,unit-2);
    } else if (state.target) drawMeteorTarget(state.target,cross,now);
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
  if (state.mode === 'finishing' && now >= state.nextPieceAt &&
      !state.chargeFlights.some(flight => flight.line)) finish(true);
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
      const interval = fallInterval(state.level,state.difficulty);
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
  if ((!aiming && !canAim()) || !hasPower(cost)) return;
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
  if (!state) { if (exit) leave(); return; }
  if (state.mode === 'ended' || state.mode === 'intro') { if (exit) leave(); return; }
  if (state.mode === 'aim') closeAim();
  if (state.mode === 'lesson') { if(exit) leave(); return; }
  if (state.mode !== 'play' && state.mode !== 'power') return;
  state.effectsPausedAt = performance.now();
  if (state.power) state.power.remaining = Math.max(0,state.power.until-state.effectsPausedAt);
  state.mode = 'paused';
  cancelAddedSounds();
  pointer = null;
  panel(exit?'오락실로 돌아갈까요?':'잠깐 쉬어요', '점수 ' + state.score + ' · 콤보 ' + state.combo, '계속하기', '기록 남기고 나가기');
  update();
}
const guide = get('guide');
const guideSteps = [
  ['점수와 단계', '.sb-hud', '줄을 지워 점수를 얻어요. 6줄마다 단계가 오르고 60줄(어려움은 120줄, 20단계)을 지우면 완주예요.'],
  ['다음 블록', '.sb-preview', '이어서 떨어질 블록 두 개를 미리 볼 수 있어요.'],
  ['별빛 게이지', '#sb-stars', '한 번에 여러 줄을 지우거나 연속으로 줄을 지우면 별빛이 모여요.'],
  ['세로 ★3 · 십자 ★5', '#sb-meteor,#sb-cross', '별빛을 모아 세로줄이나 십자를 지워요. 버튼을 누른 뒤 판에서 대상을 골라 다시 누르면 발동해요. PC에서는 M으로 세로, N으로 십자를 조준해요.'],
  ['가로 삭제', '#sb-line', '별먼지 바닥 속 금빛 별을 지우면 가로 삭제를 한 개 얻어요. 버튼이나 B 키로 조준하고 같은 줄을 다시 누르거나 Enter로 확인해요.'],
  ['별먼지 바닥 경고', '#sb-guide-warning', '쉬움과 보통은 3단계부터, 어려움은 2단계부터 바닥이 올라와요. 경고에서 몇 블록 뒤에 몇 줄이 올라올지 볼 수 있어요.'],
  ['기록판', '.sb-records', '난이도와 플레이 시간, 최단 완주, 누적 완주, 최고점을 볼 수 있어요.'],
  ['뒤로 · 일시정지', '#sb-back,#sb-pause', '왼쪽 버튼으로 오락실에 돌아가고 오른쪽 버튼으로 게임을 멈춰요. 일시정지 창에서 이 안내를 다시 열 수 있어요.'],
  ['조작법', '#sb-field', '좌우로 밀어 이동하고 탭해서 회전해요. 아래로 짧게 밀면 두 칸, 길게 쓸면 즉시 낙하해요. PC에서는 ← → 이동, ↑ 회전, ↓ 내리기, Z 반대 회전, Space 즉시 낙하, Esc 일시정지예요.']
];
let guideIndex = 0;
function placeGuide() {
  const bounds = guide.getBoundingClientRect();
  const rectangle = (left,top,right,bottom) => 'M'+left+' '+top+'H'+right+'V'+bottom+'H'+left+'Z';
  const path = [rectangle(0,0,bounds.width,bounds.height)];
  let center = 0;
  const targets = stage.querySelectorAll(guideSteps[guideIndex][1]);
  for (const target of targets) {
    const {left,top,right,bottom} = target.getBoundingClientRect();
    path.push(rectangle(Math.max(0,left-bounds.left-2),Math.max(0,top-bounds.top-2),
      Math.min(bounds.width,right-bounds.left+2),Math.min(bounds.height,bottom-bounds.top+2)));
    center += (top+bottom)/2-bounds.top;
  }
  get('guide-shade').style.clipPath = 'path(evenodd,"'+path.join(' ')+'")';
  guide.dataset.bottom = String(center/targets.length < bounds.height/2);
}
function showGuideStep(index) {
  if (index >= guideSteps.length) { closeGuide(); return; }
  guideIndex = Math.max(0,index);
  const [title,,description] = guideSteps[guideIndex];
  get('guide-title').textContent = title;
  get('guide-text').textContent = description;
  get('guide-next').textContent = guideIndex === guideSteps.length-1 ? '마치기' : '다음';
  get('guide-warning').hidden = guideIndex !== 5;
  placeGuide();
}
function openGuide() {
  get('panel').hidden = get('intro').hidden = true;
  stage.inert = true;
  guide.hidden = false;
  showGuideStep(0);
  get('guide-next').focus({preventScroll:true});
}
function closeGuide() {
  guide.hidden = get('guide-warning').hidden = true;
  stage.inert = false;
  const paused = state.mode === 'paused';
  get(paused ? 'panel' : 'intro').hidden = false;
  get(paused ? 'guide-open' : 'practice').focus({preventScroll:true});
}
get('guide-open').onclick = openGuide;
get('guide-next').onclick = () => showGuideStep(guideIndex+1);
get('guide-skip').onclick = closeGuide;

get('back').onclick = () => pause(true);
get('pause').onclick = () => pause();
get('mute').onclick = () => {
  record.muted = !record.muted;
  if (record.muted) cancelAddedSounds();
  save();
  update();
  if (!record.muted) sound([523]);
};
get('reset-wins').onclick = () => {
  if (state?.mode !== 'paused') return;
  const stats = currentStats();
  if (stats.wins === 0) return;
  if (!window.confirm('누적 완주 횟수를 0회로 초기화할까요? 최고점과 최단 완주 기록은 유지됩니다.')) return;
  stats.wins = 0;
  save();
  update();
  get('primary').focus();
};
get('change-difficulty').onclick = showDifficultyPicker;
get('skip').onclick = completeLesson;
get('music').onclick = () => { record.musicMuted = !record.musicMuted; save(); update(); };
get('practice').onclick = () => start(true);
get('intro-skip').onclick = completeLesson;
get('meteor').onclick = () => aim(3);
get('line').onclick = () => aim(linePower);
get('cross').onclick = () => aim(5);
function activatePower() {
  if (!state.target) return;
  if (state.cost === linePower && !state.board[state.target.y]?.some(Boolean)) { toast('블록이 있는 줄을 골라요'); return; }
  state.power ={target:state.target,cross:state.cost === 5,line:state.cost === linePower,phase:'hit',chain:0,rounds:0,until:performance.now(),
    keepLock:state.resets >= 8 && !!state.active && grounded()};
  state.mode = 'power';
  if (state.power.line) state.lineItem = 0;
  else {
    state.charge -= state.cost;
    if (state.charge < 3) cancelAddedSounds('charge3');
    if (state.charge < 5) cancelAddedSounds('charge5');
  }
  state.motion = state.rotationEffect = state.impact = null;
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
  const firstHit = flash.nextHit === 0;
  let distance;
  while (flash.nextHit < flash.distances.length &&
      now-flash.start >= flash.distances[flash.nextHit]*powerHitIntervalMs) {
    distance = flash.distances[flash.nextHit];
    flash.nextHit++;
  }
  if (distance === undefined || record.muted) return;
  if (audio?.state !== 'running') {
    if (!flash.line && !flash.clipPlayed) playClip('clear');
    flash.clipPlayed = true;
    return;
  }
  if (flash.line) {
    if (firstHit) sound([262,392,523,784]);
    const time = audio.currentTime;
    clearTone(time,330,85,.32,.11,'triangle');
    clearTone(time,1490,590,.08,.09);
    return;
  }
  if (firstHit) playAddedSound(state.power.cross ? 'cross' : 'vertical');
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
      type && (power.line ? cy === y : cx === x || (power.cross && cy === y)) ? [{x:cx,y:cy,type}] : []));
    const still = reducedMotion.matches;
    const hitDistances = new Set([0]);
    for (const tile of tiles) {
      const distance = still ? 0 : Math.abs(tile.x-x)+Math.abs(tile.y-y);
      tile.hitAt = distance*powerHitIntervalMs;
      hitDistances.add(distance);
    }
    const distances = [...hitDistances].sort((a,b) => a-b);
    const lastHit = distances.at(-1)*powerHitIntervalMs;
    const board = state.board;
    let gravity;
    if (power.line) {
      gravity = {
        board:collapseRows(board,[y]),
        tiles:board.flatMap((row,cy) => cy === y ? [] : row.flatMap((type,cx) =>
          type ? [{x:cx,y:cy,toY:cy < y ? cy+1 : cy,type}] : []))
      };
    } else {
      state.board = board.map(row => row.map((type,cx) => cx === x ? null : type));
      if (power.cross) gravity = compressColumns(state.board,[y]);
    }
    if (gravity) state.board = gravity.board;
    power.keepLock &&= valid(state.active) && grounded();
    const hitStop = still ? 0 : powerHitStopMs;
    const start = now+hitStop;
    state.powerEffect = state.flash = {
      tiles,start,hitStop,target:power.target,cross:power.cross,line:power.line,gravity:gravity?.tiles,still,distances,lastHit,nextHit:0
    };
    const hiddenStar = tiles.find(tile => tile.type === 'rubbleStar');
    if (hiddenStar) queueLineItem(hiddenStar,start+hiddenStar.hitAt);
    if (power.line) {
      const previousLevel = state.level;
      scoreRows(1);
      if (state.level > previousLevel) {
        showLevelUp();
        if (state.lines < finishLinesFor(state.difficulty)) planAttacks(attackLevel(state.level));
      }
      remember();
    }
    state.target = null;
    power.phase = 'settle';
    power.until = start+lastHit+(power.cross && still ? 0 : powerSettle);
    if (!still) shakeBoard(false,true);
    playPowerHits(now);
    if (power.line || hiddenStar) update();
    else updateDanger();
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
    if (state.level > previousLevel) showLevelUp(true);
    state.flash.gravity = gravity.tiles;
    power.until = state.flash.start+state.flash.lastHit+(reducedMotion.matches ? 0 : powerSettle);
    if (state.level > previousLevel && state.lines < finishLinesFor(state.difficulty)) planAttacks(attackLevel(state.level));
    toast('별빛 연쇄 ×'+power.chain);
    remember();
    update();
    return;
  }
  state.power = null;
  if (state.lines >= finishLinesFor(state.difficulty)) {
    state.active = null;
    if (state.chargeFlights.some(flight => flight.line)) {
      state.mode = 'finishing';
      state.nextPieceAt = now;
      update();
    } else finish(true);
    return;
  }
  const piece = state.active;
  if (piece && !valid(piece)) {
    const top = -Math.min(...piece.cells.map(([,y]) => y));
    piece.y++;
    if (!valid(piece)) piece.y--;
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
    stopWinFireworks();
    const next = state.nextDifficulty;
    if (next) { record.difficulty = next; save(); }
    start(false,next || state.difficulty);
  }
  else {
    get('panel').hidden = true;
    lastTime = performance.now();
    const effectsPausedFor = lastTime-state.effectsPausedAt;
    if (state.clearEffect) state.clearEffect.visualStart += effectsPausedFor;
    for (const effect of new Set([state.impact,state.levelEffect,state.flash,state.powerEffect,
        state.quadEffect,state.readyEffect,state.dangerEffect,state.dropFlight,state.motion,state.rotationEffect,...state.chargeFlights])) {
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
// 완주 폭죽 (사용자 1.80): 화면 전체에 약 5초, 큰 불꽃 + 반짝이 꼬리, 낮은 '펑' 소리
let fireworksId = 0, fireworksCanvas = null;
function stopWinFireworks() {
  cancelAnimationFrame(fireworksId);
  fireworksCanvas?.remove();
  fireworksCanvas = null;
}
function winFireworks() {
  stopWinFireworks();
  const fx = document.createElement('canvas');
  fx.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:9999';
  document.body.append(fx);
  fireworksCanvas = fx;
  const dpr = Math.min(2,devicePixelRatio || 1), W = innerWidth, H = innerHeight;
  fx.width = W*dpr; fx.height = H*dpr;
  const g = fx.getContext('2d'); g.scale(dpr,dpr);
  const palette = ['#ffd34d','#ff7eb6','#7fd7ff','#b48cff','#8af0c0','#ffffff','#ffa65c'];
  const rockets = [], sparks = [];
  const total = reducedMotion.matches ? 5 : 14, length = 5200, begin = performance.now();
  let launched = 0;
  const launch = () => {
    const x = W*(.15+Math.random()*.7), top = H*(.12+Math.random()*.35);
    rockets.push({x, y:H+10, vy:-(H-top)*1.9, top, color:palette[launched % palette.length], trail:[]});
    launched++;
  };
  const burst = rocket => {
    const n = 70, big = Math.min(W,H)*(.32+Math.random()*.12);
    const second = palette[(palette.indexOf(rocket.color)+3) % palette.length];
    for (let i = 0; i < n; i++) {
      const a = i/n*Math.PI*2+Math.random()*.08, v = big*(.75+Math.random()*.5);
      sparks.push({x:rocket.x, y:rocket.y, vx:Math.cos(a)*v, vy:Math.sin(a)*v, t:0, life:1.3+Math.random()*.5,
        color:i % 3 ? rocket.color : second, size:3+Math.random()*2.5});
    }
    sparks.push({x:rocket.x, y:rocket.y, vx:0, vy:0, t:0, life:.35, flash:true, size:big*.45, color:rocket.color});
    if (audio?.state === 'running' && !record.muted) {
      const time = audio.currentTime;
      clearTone(time,150,52,.24,.42,'triangle');
      clearTone(time+.02,320,120,.09,.3);
    }
  };
  let last = begin;
  const frame = now => {
    const dt = Math.min(.05,(now-last)/1000), age = now-begin; last = now;
    while (launched < total && age > launched*(length-1800)/total) launch();
    g.clearRect(0,0,W,H);
    g.save();
    const card = get('panel').hidden ? null : get('panel').querySelector('.panel')?.getBoundingClientRect();
    if (card) { g.beginPath(); g.rect(0,0,W,H); g.roundRect(card.x-4,card.y-4,card.width+8,card.height+8,14); g.clip('evenodd'); } // 축하 글씨는 가리지 않게
    g.globalCompositeOperation = 'lighter';
    for (let i = rockets.length-1; i >= 0; i--) {
      const r = rockets[i];
      r.y += r.vy*dt; r.vy *= .985;
      r.trail.push([r.x,r.y]); if (r.trail.length > 8) r.trail.shift();
      r.trail.forEach(([x,y],k) => { g.fillStyle = r.color; g.globalAlpha = (k+1)/r.trail.length*.8; g.beginPath(); g.arc(x,y,2.5+k*.25,0,7); g.fill(); });
      if (r.y <= r.top) { burst(r); rockets.splice(i,1); }
    }
    for (let i = sparks.length-1; i >= 0; i--) {
      const q = sparks[i];
      q.t += dt;
      if (q.t >= q.life) { sparks.splice(i,1); continue; }
      const fade = 1-q.t/q.life;
      if (q.flash) {
        const grad = g.createRadialGradient(q.x,q.y,0,q.x,q.y,q.size);
        grad.addColorStop(0,'#ffffff'); grad.addColorStop(.25,q.color); grad.addColorStop(1,'#00000000');
        g.globalAlpha = fade; g.fillStyle = grad; g.beginPath(); g.arc(q.x,q.y,q.size,0,7); g.fill();
        continue;
      }
      q.vx *= .96; q.vy = q.vy*.96+120*dt;
      q.x += q.vx*dt; q.y += q.vy*dt;
      g.globalAlpha = fade;
      g.fillStyle = q.color; g.beginPath(); g.arc(q.x,q.y,q.size*(.5+fade*.5),0,7); g.fill();
      g.globalAlpha = fade*.55; g.fillStyle = '#ffffff'; g.beginPath(); g.arc(q.x,q.y,q.size*.4,0,7); g.fill();
    }
    g.restore();
    if (age < length || rockets.length || sparks.length) fireworksId = requestAnimationFrame(frame);
    else stopWinFireworks();
  };
  fireworksId = requestAnimationFrame(frame);
}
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
    if (state.target?.tapped && state.target.y === y && (state.cost === linePower || state.target.x === x)) activatePower();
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
  if (!guide.hidden) {
    const {key} = event;
    if (key === 'Escape') closeGuide();
    else if (key === 'Tab') get(event.target === get('guide-next') ? 'guide-skip' : 'guide-next').focus();
    else if (['ArrowLeft','ArrowUp','ArrowRight','ArrowDown','Enter'].includes(key)) {
      if (!event.repeat) {
        if (key === 'Enter' && event.target === get('guide-skip')) closeGuide();
        else showGuideStep(guideIndex+(['ArrowLeft','ArrowUp'].includes(key) ? -1 : 1));
      }
    } else return;
    event.preventDefault();
    return;
  }
  if (event.target.closest?.('select,input,textarea')) return;
  if (!state) {
    const {key} = event;
    if (key === 'Escape') leave();
    else if (['1','2','3'].includes(key)) highlightDifficulty(Number(key)-1);
    else if (key === 'ArrowLeft' || key === 'ArrowRight') {
      const step = key === 'ArrowLeft' ? -1 : 1;
      highlightDifficulty((selectedDifficulty+step+difficultyKeys.length)%difficultyKeys.length);
    } else if (key === 'Enter' || key === ' ') {
      if (event.target === get('difficulty-back')) return;
      if (!event.repeat) difficultyButtons[selectedDifficulty].click();
    } else return;
    event.preventDefault();
    return;
  }
  if (event.key === 'Escape') {
    event.preventDefault();
    if (event.repeat) return;
    if (state.mode === 'aim') closeAim();
    else if (state.mode === 'paused') get('primary').click();
    else pause();
    return;
  }
  const key = event.key.toLowerCase();
  if (['m','b','n'].includes(key)) {
    if (!event.repeat) aim(key === 'b' ? linePower : key === 'n' ? 5 : 3);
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
  if (record.learned) { showDifficultyPicker(); return; }
  start(true);
  state.mode = 'intro';
  pointer = null;
  get('lesson').hidden = true;
  update();
  openGuide();
}});
})();
