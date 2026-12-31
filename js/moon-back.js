/* 폰의 뒤로가기: 앱이 바로 꺼지지 않고 한 단계씩 돌아간다. 창 닫기 → 일시정지 → 오락실 홈 → (두 번 누르면) 나가기.
   누를 때마다 방문 기록을 한 칸씩 최대 DEPTH칸 쌓아 두고, 뒤로가기가 오면 그 칸을 쓴다. 크롬은 손으로 누른 뒤에 쌓은 칸만 인정한다. */
(() => {
const DEPTH = 6, main = document.querySelector('main'), $ = q => document.querySelector(q);
const level = () => Number(history.state?.moonlightBack) || 0;
const seen = n => !!n && n.getClientRects().length > 0;
let at = level(), leaving = false, timer = 0;
function arm() { // 손으로 누를 때마다 한 칸
  if (leaving || at >= DEPTH) return;
  try { history.pushState({moonlightBack: at + 1}, ''); at++; } catch {}
}
addEventListener('pointerup', arm, true); addEventListener('keyup', arm, true);

const note = document.createElement('div'); note.id = 'home-exit'; note.hidden = true; note.setAttribute('role', 'status'); note.textContent = '한 번 더 누르면 나가요';
note.style.cssText = 'position:fixed;z-index:60;left:50%;bottom:calc(76px + env(safe-area-inset-bottom));transform:translateX(-50%);padding:10px 20px;border-radius:20px;background:#fff8ea;color:#3a1a08;font:800 16px/1.3 MoonJua,system-ui,sans-serif;white-space:nowrap;box-shadow:0 4px 14px #000b;pointer-events:none';
document.body.append(note);

const look = () => [...main.querySelectorAll('[id]')].map(n => n.hidden ? 0 : 1).join('') + document.querySelectorAll('dialog[open]').length;
const LAYERS = '#mh-book,#mc-book,#lg-book,#mc-view,#mh-diff,#mc-diff,#lg-diff,#mm-diff,#sb-guide'; // 오락실로 단추보다 먼저 닫을 창(Esc로 닫힌다)
function back() { // 한 단계 뒤로. 홈이라 더 갈 곳이 없으면 false
  const open = [...document.querySelectorAll('dialog[open]')].pop();
  if (open) { open.close(); return true; }
  if (seen($('#difficulty'))) { $('#difficultyBack').click(); return true; }
  if (seen($('#mb-box'))) { $('#mb-back').click(); return true; }
  if (!$('#home').hidden) {
    if ($('#album')?.getAttribute('aria-expanded') === 'true') { $('#album').click(); return true; }
    return false;
  }
  const game = [...main.querySelectorAll(':scope>section')].find(n => n.id !== 'home' && seen(n));
  if (!game) return false;
  if (![...game.querySelectorAll(LAYERS)].some(seen)) { // 일시정지·결과 창에서는 오락실로
    if (game.id === 'game' && seen($('#overlay'))) { $('#back').click(); return true; }
    if (seen($('#sb-panel'))) { ($('#sb-secondary').hidden ? $('#sb-back') : $('#sb-secondary')).click(); return true; }
    const out = [...game.querySelectorAll('button')].find(b => b.textContent.trim() === '오락실로' && seen(b));
    if (out) { out.click(); return true; }
  }
  const before = look();
  (game.querySelector('[tabindex]') || game).dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape', code: 'Escape', bubbles: true, cancelable: true}));
  if (look() === before) game.querySelector('[id$="back"]:not([id$="bookback"])')?.click(); // 연습·짧은 연출처럼 Esc로 안 멈추는 때
  return true;
}
addEventListener('popstate', () => {
  const was = at; at = level();
  if (leaving) { leaving = false; return; }
  if (at >= was) return; // 앞으로 가기
  if (back()) return;
  note.hidden = false; clearTimeout(timer); timer = setTimeout(() => { note.hidden = true; }, 2500);
  if (at) { leaving = true; history.go(-at); } // 쌓아 둔 칸을 비워서 다음 뒤로가기에 나가게 한다
});
})();
