// Hexle: 타일·아이템을 얻어 섬과 바닷속에 배치한다. 타일을 놓으면 지형이 다시 생성돼 합쳐진다. 진행 상황은 브라우저에 저장된다.
import * as THREE from 'three';
import { createSky } from './world/sky';
import { createWater } from './world/water';
import { terrain } from './world/terrain';
import { createOverlay } from './world/overlay';
import { createCamera } from './render/camera';
import { createPostFX } from './render/postfx';
import { createSound } from './audio/sound';
import { createDock, type Section } from './ui/inventory';
import { createHud, type Mode } from './ui/hud';
import { mountQuiz } from './ui/quiz';
import { busy as trouble, cast, clearPowers, damages, events, fires, fx, group as powerGroup, POWER_INFO, POWER_KINDS, POWER_START, sunny, updatePowers, type PowerKind } from './world/powers';
import { clock, tickClock } from './world/clock';
import { atlasList, giftList, type Offer } from './ui/rewards';
import { setupPlacement, type Selection } from './ui/placement';
import { GOALS } from './game/goals';
import * as state from './game/state';
import { canPlace } from './items/index';
import { createProgress } from './game/progress';
import { clearSave, loadSave, writeSave } from './game/save';
import { lighthouse } from './tiles/index';
import { crowdNow, folkAt, lifeGroup, nearestSite, updateLife, view } from './tiles/life';
import { fromWorld, mostConnected, toWorld } from './core/hex';
import { isSeaKind, RULE_HINT, TILE_INFO, TILE_TABS, type Kind } from './tiles/kinds';
import { ITEM_INFO, ITEM_TABS, PLACE_NAME, type ItemKind } from './items/kinds';

// 좁은 화면(모바일)은 레이아웃을 바꾸고, 터치 기기는 그래픽 품질을 낮춘다
const narrow = matchMedia('(max-width: 760px)');
const lowEnd = narrow.matches || matchMedia('(pointer: coarse)').matches;

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, lowEnd ? 1.25 : 2));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.6;
renderer.shadowMap.enabled = true;
renderer.shadowMap.autoUpdate = false;   // 루프에서 몇 프레임에 한 번만 다시 그린다
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const cam = createCamera(renderer.domElement);
const { sunDir, sun, setLight } = createSky(renderer, scene, lowEnd ? 1024 : 2048);
const sound = createSound(cam.camera, cam.controls.target);
const water = createWater(sunDir, lowEnd ? 512 : 1024, 2);
const overlay = createOverlay();
const postfx = createPostFX(renderer, scene, cam.camera);
scene.add(water.group, terrain, overlay.group, state.group, lifeGroup, powerGroup);

// ── UI ──
const josa = (w: string, withFinal: string, without: string) => w + ((w.charCodeAt(w.length - 1) - 0xac00) % 28 ? withFinal : without);
const pickRandom = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)];
const ESC = matchMedia('(pointer: coarse)').matches ? '' : ' · Esc 취소';
let selection: Selection | null = null, loading = false;

const hud = createHud({
  onMode: m => setMode(m),
  onDive: down => { cam.dive(down); if (visiting) hud.say(''); setMode(down ? 'sea' : 'island'); },
  onToggle: g => { overlay.grid.visible = overlay.edge.visible = overlay.seaEdge.visible = g; },   // 격자와 영역 경계선은 함께
  onSound: on => sound.setEnabled(on),
  onErase: on => { if (on) choose(null); placement.clear(); hud.say(on ? '지울 타일이나 생물을 클릭하세요' + ESC : '', true, on); },
  onUndo: () => undo(),
  onReset: async () => {
    if (!await hud.confirm('섬을 처음 상태로 되돌릴까요?\n배치한 타일·아이템과 보유 카드, 도감이 모두 사라집니다.', '초기화')) return;
    clearSave();
    progress.reset();
    offer = null;
    past.length = 0;
    hud.setUndo(false);
    for (const inv of allInvs) inv.set(inv === powers ? POWER_START : {});
    clearPowers();
    choose(null);
    hud.setErase(false, false);
    if (hud.diving) hud.setDive(false);
    state.reset();
    setMode('island');
    persist();
    hud.say('처음 상태로 되돌렸어요');
  },
  onEscape: () => { if (hud.erasing) hud.setErase(false); else choose(null); },
});
const TILE_SUB: Record<string, string> = { attach: '섬에 붙여서', island: '바다에 새 섬', sea: '바다 칸' };
const synthMsg = (name: (k: string) => string) => (a: string, b: string, r: string) => hud.say(`합성: ${name(a)} + ${name(b)} → ${name(r)}!`);
const tileSection = (id: string, tabs: typeof TILE_TABS.land | typeof TILE_TABS.sea) => ({
  id, label: '🧩 타일', cls: 'tile', tabs, onSynth: synthMsg(k => TILE_INFO[k as Kind].name),
  info: (k: string) => ({ ...TILE_INFO[k as Kind], sub: TILE_SUB[TILE_INFO[k as Kind].rule] }),
  roll: () => pickRandom(tabs[0][1]),
  onSelect: (k: string | null) => choose(k ? { type: 'tile', kind: k as Kind } : null),
  onAdd: (k: string) => hud.say(`${TILE_INFO[k as Kind].name} 타일을 얻었어요`),
});
const itemSection = (id: string, tabs: typeof ITEM_TABS.island | typeof ITEM_TABS.deep) => ({
  id, label: '🐾 아이템', cls: 'item', tabs, onSynth: synthMsg(k => ITEM_INFO[k as ItemKind].name),
  info: (k: string) => ({ ...ITEM_INFO[k as ItemKind], sub: PLACE_NAME[ITEM_INFO[k as ItemKind].medium] }),
  roll: () => pickRandom(tabs[0][1]),
  onSelect: (k: string | null) => choose(k ? { type: 'item', kind: k as ItemKind } : null),
  onAdd: (k: string) => hud.say(`${josa(ITEM_INFO[k as ItemKind].name, '을', '를')} 얻었어요`),
});
// 신의 힘도 카드다: 문제를 맞히면 늘고, 쓰면 한 장 준다
const powerSection = {
  id: 'powers', label: '⚡ 힘', cls: 'power', tabs: [['전체', POWER_KINDS]] as const, onSynth: synthMsg(k => POWER_INFO[k as PowerKind].name),
  info: (k: string) => POWER_INFO[k as PowerKind], roll: () => pickRandom(POWER_KINDS),
  onSelect: (k: string | null) => choose(k ? { type: 'power', kind: k as PowerKind } : null),
  onAdd: (k: string) => hud.say(`${josa(POWER_INFO[k as PowerKind].name, '을', '를')} 얻었어요`),
};
// 모드마다 인벤토리 패널 하나 (타일·아이템은 탭). 섹션 id 는 저장 데이터 호환을 위해 예전 이름 그대로
const docks = {
  island: createDock({ id: 'islandInv', onChange: persist, sections: [tileSection('landTiles', TILE_TABS.land), itemSection('islandItems', ITEM_TABS.island), powerSection] }),
  sea: createDock({ id: 'seaInv', onChange: persist, sections: [tileSection('seaTiles', TILE_TABS.sea), itemSection('deepItems', ITEM_TABS.deep)] }),
};
const invs = { island: docks.island.sections, sea: docks.sea.sections } satisfies Record<Mode, Section[]>;
const allInvs = Object.values(invs).flat(), powers = invs.island[2];
powers.set(POWER_START);
const layout = () => { for (const [m, d] of Object.entries(docks)) d.show(m === hud.mode); };
function setMode(m: Mode) {
  hud.setMode(m, false);
  layout();
  if (selection) choose(null);
  showProgress();
}

// 한 번에 한 카드만 선택: 다른 패널의 선택은 풀고, 지우기 모드는 끄고, 안내 문구를 띄운다
function choose(sel: Selection | null) {
  selection = sel;
  document.body.classList.toggle('holding', !!sel);   // 휴대폰: 카드를 든 동안 창을 줄여 섬을 넓게 보여 준다
  for (const inv of allInvs) if (sel ? inv.selected !== sel.kind : true) inv.clear();
  if (sel && hud.erasing) hud.setErase(false, false);
  overlay.cands.visible = sel?.type === 'tile' && TILE_INFO[sel.kind].rule === 'attach';
  placement.clear();
  if (!sel) { hud.say(''); return; }
  if (sel.type === 'power') { hud.say(POWER_INFO[sel.kind].hint + ESC, true, true); return; }
  hud.say((sel.type === 'tile' ? RULE_HINT[TILE_INFO[sel.kind].rule] : `${PLACE_NAME[ITEM_INFO[sel.kind].medium]}에만 놓을 수 있어요`) + ESC, true, true);
}
const holder = (sel: Selection) => allInvs.find(inv => inv.selected === sel.kind)!;
// 자리를 잃거나 지운 카드를 제자리 인벤토리로
function giveBack(type: 'tile' | 'item', kind: string) {
  const g = type === 'item' ? ITEM_INFO[kind as ItemKind].group : undefined;
  (type === 'tile' ? (isSeaKind(kind as Kind) ? invs.sea[0] : invs.island[0]) : (g === 'deep' || g === 'decor' ? invs.sea[1] : invs.island[1])).add(kind);
}
const placement = setupPlacement({
  canvas: renderer.domElement, camera: cam.camera, overlay,
  getSelection: () => selection, getErase: () => hud.erasing,
  onPlaced: (sel, p) => {
    const left = holder(sel).take(sel.kind);
    if (!left) choose(null); else { placement.clear(); if (sel.type === 'tile') overlay.cands.visible = TILE_INFO[sel.kind].rule === 'attach'; }
    const at = sel.type === 'tile' ? toWorld(fromWorld(p.x, p.z)) : p;
    overlay.pulse(at.x, at.z, sel.type === 'tile');
    sound.play('place');
    remember({ op: 'place', ...sel, x: at.x, z: at.z } as Past);
    hud.say((left ? `배치했어요 · ${left}개 남음` : '배치했어요') + lostNote());
    celebrate(at);
    persist();
  },
  onPower: (kind, p) => {
    const left = powers.take(kind);
    if (!left) choose(null); else placement.clear();
    hud.say(cast(kind, p.x, p.z, cam.camera) + (view.dist > 9 ? ' · 확대하면 주민들이 보여요' : ''));
    persist();
  },
  // 카드를 들지 않고 주민을 누르면 누구이고 무엇을 하는지 알려 준다
  onLook: e => { const f = folkAt(cam.camera, e.clientX, e.clientY, innerWidth, innerHeight); if (f) { hud.say(`${f.name} · ${f.doing}`); overlay.pulse(f.x, f.z, false); } },
  onRejected: sel => sel.type !== 'power' && hud.say(sel.type === 'tile' ? RULE_HINT[TILE_INFO[sel.kind].rule]
    : `${josa(ITEM_INFO[sel.kind].name, '은', '는')} ${PLACE_NAME[ITEM_INFO[sel.kind].medium]}에만 놓을 수 있어요`, false),
  onErased: (type, kind, x, z) => {
    giveBack(type, kind);
    sound.play('erase');
    remember({ op: 'erase', type, kind, x, z } as Past);
    const name = type === 'tile' ? TILE_INFO[kind as Kind].name : ITEM_INFO[kind as ItemKind].name;
    hud.say(`${josa(name, '을', '를')} 지웠어요 · 카드로 돌아갔어요${lostNote()}`);
    celebrate({ x, z });   // 땅을 지워 호수가 생기기도 한다
    persist();
  },
});

// ── 되돌리기: 방금 놓거나 지운 것을 차례로 ──
type Past = Exclude<Selection, { type: 'power' }> & { op: 'place' | 'erase'; x: number; z: number };
const past: Past[] = [];
function remember(p: Past) { past.push(p); if (past.length > 30) past.shift(); hud.setUndo(true); }
function undo() {
  const p = past.pop();
  hud.setUndo(past.length > 0);
  if (!p) return;
  choose(null);
  const hex = fromWorld(p.x, p.z), name = p.type === 'tile' ? TILE_INFO[p.kind].name : ITEM_INFO[p.kind].name;
  let done = false;
  if (p.op === 'place') {   // 놓은 것을 거둬 카드로
    if (p.type === 'tile') { done = state.cellAt(hex)?.kind === p.kind && !!state.removeTile(hex); }
    else { const it = state.items.findLast(i => i.kind === p.kind && Math.hypot(i.x - p.x, i.z - p.z) < 0.01); if (it) { state.removeItem(it); done = true; } }
    if (done) giveBack(p.type, p.kind);
  } else {                  // 지운 것을 카드로 다시 놓기
    const inv = allInvs.find(i => i.counts()[p.kind]);
    if (inv && (p.type === 'tile' ? state.canPlaceTile(p.kind, hex) : canPlace(p.kind, p.x, p.z))) {
      if (p.type === 'tile') state.placeTile(hex, p.kind); else state.addItem(p.kind, p.x, p.z);
      inv.take(p.kind);
      done = true;
    }
  }
  if (done) { overlay.pulse(p.x, p.z, p.type === 'tile'); sound.play('erase'); }
  hud.say(done ? `${name} ${p.op === 'place' ? '놓기' : '지우기'}를 되돌렸어요${lostNote()}` : '그 자리가 바뀌어서 되돌릴 수 없어요', done);
  celebrate(p);
  persist();
}
// 섬이 바뀌며 자리를 잃고 카드로 돌아온 것을 안내 문구 뒤에 덧붙인다
let lostNames: string[] = [];
function lostNote() {
  const n = lostNames.length, first = lostNames[0];
  lostNames = [];
  return n ? ` · 자리를 잃은 ${first}${n > 1 ? ` 외 ${n - 1}개` : ''} 카드가 돌아왔어요` : '';
}

// ── 진행: 섬 도감·선물 ──
const progress = createProgress();
let offer: Offer | null = null;   // 고르는 중인 카드 석 장. 창을 닫았다 열어도 그대로
const quiz = mountQuiz({
  // 맞히면 지금 모드(섬/바닷속)의 타일 한 장 + 아이템 한 장, 그리고 자릿수만큼 신의 힘 (어려운 문제일수록 많이)
  onCorrect: digits => {
    const [tiles, items] = invs[hud.mode], t = tiles.roll(), i = items.roll();
    tiles.add(t);
    items.add(i);
    sound.play('good');
    const got = Array.from({ length: digits }, () => pickRandom(POWER_KINDS));
    for (const k of got) powers.add(k);
    persist();
    return `${TILE_INFO[t as Kind].name}, ${ITEM_INFO[i as ItemKind].name}, ${got.map(k => POWER_INFO[k].name).join(', ')} 카드`;
  },
  onWrong: () => sound.play('wrong'),
  onGoal: () => hud.sheet(`섬 도감 ${progress.done.size}/${GOALS.length}`, atlasList(progress.done, state.world())),
  onGift: () => openGift(),
});
function showProgress() {
  const g = progress.next(hud.mode === 'sea');
  quiz.show({ gifts: progress.gifts, goal: g && { ...g, have: g.have(state.world()) }, found: progress.done.size, total: GOALS.length });
}
// 새 볼거리를 찾았으면 알리고 선물을 준다
function celebrate(at: { x: number; z: number }) {
  const met = progress.check(state.world());
  showProgress();
  if (!met.length) return;
  const g = met[met.length - 1];
  sound.play('found');
  overlay.pulse(at.x, at.z, true, 0xffd24a);
  hud.say(`${g.icon} ${g.name}${met.length > 1 ? ` 외 ${met.length - 1}가지` : ''} 발견! 카드 고르기 선물을 받았어요`);
}
// 카드 고르기: 다음 목표에 쓰는 타일 하나 + 다른 타일 하나 + 아이템 하나
function openGift() {
  if (!progress.gifts) return;
  if (offer?.mode !== hud.mode) {
    const [tiles, items] = invs[hud.mode], all = tiles.opts.tabs[0][1], want = progress.next(hud.mode === 'sea')?.wants?.find(k => all.includes(k));
    const a = want ?? tiles.roll();
    let b = tiles.roll();
    while (b === a) b = tiles.roll();
    offer = { mode: hud.mode, cards: [{ type: 'tile', kind: a }, { type: 'tile', kind: b }, { type: 'item', kind: items.roll() }] };
  }
  hud.sheet('카드 한 장을 고르세요', giftList(offer, c => {
    if (!progress.useGift()) return;
    offer = null;
    hud.closeSheet();
    giveBack(c.type, c.kind);
    sound.play('good');
    showProgress();
    persist();
    hud.say(`${josa(c.type === 'tile' ? TILE_INFO[c.kind as Kind].name : ITEM_INFO[c.kind as ItemKind].name, '을', '를')} 골랐어요`);
  }), '나중에');
}

// ── 저장·복원 ──
function persist() {
  if (loading) return;
  writeSave({ v: 1, cells: state.cells, items: state.items.map(i => ({ kind: i.kind, x: i.x, z: i.z })), inv: Object.fromEntries(allInvs.map(inv => [inv.id, inv.counts()])), progress: progress.data() });
}
state.onRebuild((cells, lost) => {
  overlay.rebuild(cells);
  for (const k of lost.tiles) giveBack('tile', k);
  for (const k of lost.items) giveBack('item', k);
  lostNames.push(...lost.tiles.map(k => TILE_INFO[k].name), ...lost.items.map(k => ITEM_INFO[k].name));
  persist();
});
hud.setUndo(false);
const saved = loadSave();
if (saved) {
  loading = true;
  for (const inv of allInvs) inv.set(saved.inv[inv.id] ?? (inv === powers ? POWER_START : {}));
  state.restore(saved.cells, saved.items);
  const known = progress.load(saved.progress, state.world());
  loading = false;
  persist();
  lostNames = [];
  if (known) queueMicrotask(() => hud.say(`이미 만든 볼거리 ${known}가지를 섬 도감에 적어 뒀어요`));
} else state.refresh();
scene.add(lighthouse(state.LIGHTHOUSE.x, state.LIGHTHOUSE.z));
setMode('island');

addEventListener('resize', () => {
  cam.resize();
  renderer.setSize(innerWidth, innerHeight);
  postfx.resize();
});

// 느린 기기: 1.5초 평균이 22fps 아래면 화소 수를 한 단계 낮추고, 넉넉해지면(50fps 이상 6초) 한 단계 되돌린다
const RATIO = renderer.getPixelRatio(), STEPS = [1, 0.85, 0.7];
let quality = 0, spent = 0, frames = 0, easy = 0, tick = 0;
function pace(dt: number) {
  if (document.hidden || dt > 0.5) return;   // 다른 탭에 다녀온 프레임은 세지 않는다
  spent += dt; frames++;
  if (spent < 1.5) return;
  const fps = frames / spent;
  spent = frames = 0;
  easy = fps > 50 ? easy + 1 : 0;
  const to = fps < 22 ? Math.min(quality + 1, STEPS.length - 1) : easy >= 4 ? Math.max(quality - 1, 0) : quality;
  if (to === quality) return;
  quality = to; easy = 0;
  renderer.setPixelRatio(RATIO * STEPS[quality]);
  postfx.resize();
}

// ── 루프 ──
const timer = new THREE.Timer(), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let wasUnder = false, visiting = false;
renderer.setAnimationLoop(t => {
  timer.update(t);
  const dt = Math.max(0, timer.getDelta()), now = timer.getElapsed();
  pace(dt);
  water.update(dt);
  overlay.update(dt);
  tickClock(dt);
  updatePowers(dt, cam.camera);
  setLight(clock.night, clock.storm, fx.flash, sunny ? 1 : 0);
  for (const e of events.splice(0)) { sound.omen(e.kind, e.x, e.z); if (e.kind === 'fixed') hud.say('마을이 말끔해졌어요. 주민들이 다 고쳤어요'); }
  state.update(now, cam.camera.position.distanceTo(cam.controls.target));
  cam.update(dt);
  const under = cam.isUnderwater();
  if (under !== wasUnder) { wasUnder = under; water.setUnderwater(under); sound.setUnderwater(under); }
  // 잠수하거나 떠오르는 동안은 단추가 가려는 쪽을 가리킨다. 도착했거나 도중에 끊겼으면 실제 있는 곳에 맞춘다
  const swimming = cam.swimming();
  if (!swimming && hud.diving !== under) { hud.syncDive(under); setMode(under ? 'sea' : 'island'); }
  const tg = cam.controls.target, dist = cam.camera.position.distanceTo(tg);
  // 어느 장소든 가까이 확대하면 그 묶음 한가운데로 스르륵 내려앉는다 (생활 디테일은 가까이 있을 때만 생긴다). 다시 멀어지면 해제
  // 카드를 놓거나 지우는 중에는 화면을 끌고 가지 않는다. 잠수하러 가는 길에 지나치는 곳에도 내려앉지 않는다
  const busy = !!selection || hud.erasing || trouble();
  if (!visiting && dist < 4.5 && !under && !busy && !swimming) {
    const site = nearestSite(tg.x, tg.z, false, 1.6);
    if (site) {
      const p = toWorld(mostConnected(site.comp)), info = TILE_INFO[site.kind];
      visiting = true;
      cam.glide(p.x, p.z);
      hud.say(`${info.icon} ${site.kind === 'house' ? '마을' : info.name} 구경 중 · 멀리 빼면 돌아가요`);
    }
  } else if (visiting && dist > 7) { visiting = false; if (!busy) hud.say(''); }
  view.target.copy(tg);
  view.dist = dist;
  view.under = under;
  updateLife(now);
  // 그림자는 보는 곳 주변만 (섬이 넓어도 선명하게)
  sun.target.position.set(tg.x, 0, tg.z);
  sun.position.set(tg.x, 0, tg.z).addScaledVector(sunDir, 30);
  if (tick++ % (dist > 13 ? 4 : 2) === 0) renderer.shadowMap.needsUpdate = true;   // 멀리서는 그림자가 움직이는 게 거의 안 보인다
  sound.update(now);
  // 번개가 칠 때 화면이 살짝 흔들린다 (움직임 줄이기를 켠 사람에겐 흔들지 않는다)
  const jolt = calm ? 0 : fx.shake * fx.shake * 0.05;
  if (jolt) cam.camera.position.y += Math.sin(now * 70) * jolt;
  postfx.render(under, now);
  if (jolt) cam.camera.position.y -= Math.sin(now * 70) * jolt;
});

// 개발 서버에서만: 콘솔·자동 테스트용 핸들
if (import.meta.env.DEV) Object.assign(window, { hexle: { state, invs, docks, sound, choose, hud, cam, setMode, persist, canPlace, progress, showProgress, undo, clock, cast, fires, damages, crowdNow, powers, renderer, scene, water, sun, terrain, TILE_INFO, ITEM_INFO, probe: placement.probe, refresh: state.refresh } });
