// HUD: 상단 바(섬/바닷속 모드, 잠수, 지우기, 초기화, 격자·경계 토글), 안내 메시지, 확인 창
export type Mode = 'island' | 'sea';

export function createHud(o: {
  onMode: (m: Mode) => void; onDive: (down: boolean) => void; onToggle: (grid: boolean) => void; onSound: (on: boolean) => void;
  onErase: (on: boolean) => void; onUndo: () => void; onReset: () => void; onEscape: () => void;
}) {
  // 자리가 모자라면 단축키 → 이름 순으로 줄인다 (index.html 의 .key, .label)
  const text = (icon: string, label: string, key = '') => `${icon}<span class="label"> ${label}${key && `<span class="key"> (${key})</span>`}</span>`;
  const btn = (id: string, icon: string, label: string, key = '', cls = '', title = '') =>
    `<button id="${id}" class="${cls}" title="${title || label + (key && ` (${key})`)}">${text(icon, label, key)}</button>`;
  const bar = document.createElement('div');
  bar.className = 'panel';
  bar.id = 'bar';
  bar.innerHTML = [
    btn('mIsland', '🏝️', '섬', '', 'mode on'), btn('mSea', '🌊', '바닷속', '', 'mode'), '<span class="sep"></span>',
    btn('dive', '🤿', '잠수', 'D'), '<span class="sep"></span>',
    btn('undo', '↶', '되돌리기', 'Z', '', '방금 놓거나 지운 것 되돌리기 (Z)'), btn('erase', '🧹', '지우기', 'X', '', '배치한 타일·생물 지우기 (X)'), btn('reset', '⟲', '초기화', '', '', '처음 상태로'), '<span class="sep"></span>',
    btn('tGrid', '⌗', '격자', 'G', 'on', '육각 그리드·영역 경계선 (G)'), btn('sound', '🔊', '소리', 'M', 'on', '소리 켜기/끄기 (M)'),
    btn('tidy', '👁', '구경', 'H', '', '창을 치우고 섬만 보기 (H)'),
  ].join('');
  const msg = document.createElement('div');
  msg.id = 'msg';
  msg.setAttribute('role', 'status');
  const modal = document.createElement('div');
  modal.id = 'modal';
  modal.hidden = true;
  modal.innerHTML = `<div class="panel box"><p></p><div class="btns"><button class="no">취소</button><button class="yes">확인</button></div></div>
    <div class="panel box sheet" role="dialog" aria-modal="true"><div class="title"></div><div class="content"></div><div class="btns"><button class="close"></button></div></div>`;
  document.body.append(bar, msg, modal);

  const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
  const isOn = (id: string) => $(id).classList.contains('on');
  let fade: ReturnType<typeof setTimeout> | undefined;
  let mode: Mode = 'island', diving = false, erasing = false, closeModal: ((v: boolean) => void) | null = null;
  $('tGrid').onclick = () => { $('tGrid').classList.toggle('on'); o.onToggle(isOn('tGrid')); };
  // 소리: 켜고 끈 상태를 기억한다
  let soundOn = true;
  try { soundOn = localStorage.getItem('hexle.sound') !== 'off'; } catch { /* 무시 */ }
  const setSound = (on: boolean) => {
    soundOn = on;
    $('sound').classList.toggle('on', on);
    $('sound').innerHTML = text(on ? '🔊' : '🔇', '소리', 'M');
    try { localStorage.setItem('hexle.sound', on ? 'on' : 'off'); } catch { /* 무시 */ }
    o.onSound(on);
  };
  $('sound').onclick = () => setSound(!soundOn);
  queueMicrotask(() => setSound(soundOn));

  function setMode(m: Mode, fire = true) {
    mode = m;
    $('mIsland').classList.toggle('on', m === 'island');
    $('mSea').classList.toggle('on', m === 'sea');
    if (fire) o.onMode(m);
  }
  // 직접 돌려서 물속에 들어가거나 나왔을 때도 단추가 실제와 맞게
  function syncDive(down: boolean) {
    diving = down;
    $('dive').innerHTML = down ? text('🌅', '수면으로', 'D') : text('🤿', '잠수', 'D');
  }
  function setDive(down: boolean) {
    syncDive(down);
    o.onDive(down);
  }
  function setErase(on: boolean, fire = true) {
    erasing = on;
    $('erase').classList.toggle('on', on);
    if (fire) o.onErase(on);
  }
  // 확인 창: 확인을 눌러야 true
  function confirm(text: string, yes = '확인') {
    closeModal?.(false);
    modal.classList.remove('sheeting');
    modal.querySelector('p')!.textContent = text;
    const yesBtn = modal.querySelector<HTMLButtonElement>('.yes')!, noBtn = modal.querySelector<HTMLButtonElement>('.no')!;
    yesBtn.textContent = yes;
    modal.hidden = false;
    noBtn.focus();
    return new Promise<boolean>(res => {
      closeModal = v => { modal.hidden = true; closeModal = null; res(v); };
      yesBtn.onclick = () => closeModal?.(true);
      noBtn.onclick = () => closeModal?.(false);
    });
  }
  // 내용이 있는 창(도감·카드 고르기). 닫기 단추, Esc, 바깥 클릭으로 닫힌다
  function sheet(title: string, content: HTMLElement, close = '닫기') {
    closeModal?.(false);
    modal.classList.add('sheeting');
    modal.querySelector('.sheet .title')!.textContent = title;
    modal.querySelector('.sheet .content')!.replaceChildren(content);
    const c = modal.querySelector<HTMLButtonElement>('.sheet .close')!;
    c.textContent = close;
    modal.hidden = false;
    closeModal = () => { modal.hidden = true; closeModal = null; };
    c.onclick = () => closeModal?.(false);
    c.focus();
  }
  modal.addEventListener('click', e => { if (e.target === modal) closeModal?.(false); });
  // 구경: 문제·카드·목표 창을 치우고 섬만 본다
  $('tidy').onclick = () => $('tidy').classList.toggle('on', document.body.classList.toggle('tidy'));
  $('undo').onclick = () => o.onUndo();
  $('mIsland').onclick = () => setMode('island');
  $('mSea').onclick = () => setMode('sea');
  $('dive').onclick = () => setDive(!diving);
  $('erase').onclick = () => setErase(!erasing);
  $('reset').onclick = () => o.onReset();
  addEventListener('keydown', e => {
    const tag = (e.target as HTMLElement).tagName;
    if (tag === 'INPUT' && !closeModal) { if (e.key === 'Escape') (e.target as HTMLElement).blur(); return; }
    if (tag === 'SELECT' || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape') { if (closeModal) closeModal(false); else o.onEscape(); return; }
    if (closeModal) return;
    const k = e.key.toLowerCase();
    if (k === 'g') $('tGrid').click();
    if (k === 'm') $('sound').click();
    if (k === 'd') setDive(!diving);
    if (k === 'x') setErase(!erasing);
    if (k === 'h') $('tidy').click();
    if (k === 'z') $('undo').click();
  });
  return {
    // 안내 문구. stay 가 아니면 7초 뒤 스스로 사라진다 (카드를 들고 있는 동안의 안내는 계속 보인다)
    say(text: string, ok = true, stay = false) {
      msg.textContent = text; msg.style.color = ok ? '#226322' : '#b3261e';
      clearTimeout(fade);
      if (text && !stay) fade = setTimeout(() => { msg.textContent = ''; }, 7000);
    },
    setMode, setDive, syncDive, setErase, confirm, sheet, closeSheet: () => closeModal?.(false),
    setUndo(can: boolean) { $<HTMLButtonElement>('undo').disabled = !can; },
    get mode() { return mode; }, get diving() { return diving; }, get erasing() { return erasing; },
  };
}
