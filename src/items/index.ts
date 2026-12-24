// 아이템 배치 규칙·생성·움직임. 놓은 자리 주변을 원을 그리며 돌거나(생물), 제자리에서 흔들린다(장식)
import * as THREE from 'three';
import { HALF, surfaceAt } from '../world/terrain';
import { ITEM_INFO, type ItemKind } from './kinds';
import { buildModel, makeSchool } from './models';
import type { Rig } from './rigs';
import { ss } from '../core/noise';
import { shocks, waterAt } from '../world/powers';

export type Item = { kind: ItemKind; x: number; z: number; obj: THREE.Object3D; r: number; phase: number; gift?: boolean };   // gift: 새 호수가 데려온 물고기

// 이 지점에 놓을 수 있나
export function canPlace(kind: ItemKind, x: number, z: number) {
  if (Math.abs(x) > HALF - 1 || Math.abs(z) > HALF - 1) return false;
  const info = ITEM_INFO[kind], s = surfaceAt(x, z), depth = s.water - s.h;
  const flat = () => Math.abs(surfaceAt(x + 0.12, z).h - surfaceAt(x - 0.12, z).h) < 0.15 && Math.abs(surfaceAt(x, z + 0.12).h - surfaceAt(x, z - 0.12).h) < 0.15;
  switch (info.medium) {
    case 'land': case 'air-land': return (depth < -0.12 && flat()) || s.ice;   // 빙판 위에도 설 수 있다
    case 'lake': return s.lake && !s.ice && depth > 0.15;
    case 'sea': case 'air-sea': return !s.lake && depth > (info.minDepth ?? 0.3);
    case 'seafloor': return !s.lake && depth > (info.minDepth ?? 0.45) && flat();
    case 'midwater': return !s.lake && depth > (info.minDepth ?? 0.7);
  }
}

// 원 위 전 구간이 놓을 수 있는 곳인 가장 큰 반지름
const fits = (kind: ItemKind, x: number, z: number, r: number) =>
  Array.from({ length: 12 }, (_, i) => i / 12 * Math.PI * 2).every(a => canPlace(kind, x + Math.cos(a) * r, z + Math.sin(a) * r));
export function fitRadius(it: Item) { it.r = ITEM_INFO[it.kind].radii.find(r => r === 0 || fits(it.kind, it.x, it.z, r)) ?? 0; }

const LIGHT_AT: Partial<Record<ItemKind, [number, number, number]>> = { anglerfish: [0.11, 0.13, 0], lantern: [0, 0.2, 0], buoy: [0, 0.3, 0] };
export function createItem(kind: ItemKind, x: number, z: number): Item {
  const info = ITEM_INFO[kind];
  let obj: THREE.Object3D;
  if (kind === 'school') { const s = makeSchool(24, 0.45); obj = new THREE.Group().add(s.mesh); obj.userData.update = s.update; }
  else obj = buildModel(kind);
  obj.rotation.order = 'YZX';                                     // 진행 방향(y) → 앞뒤 기울기(z) → 좌우 기울기(x)
  if (info.radii[0] === 0) obj.rotation.y = Math.random() * Math.PI * 2;
  if (info.light) { const l = new THREE.PointLight(info.light, 0.8, 1.8); l.position.set(...(LIGHT_AT[kind] ?? [0, 0.2, 0])); obj.add(l); }
  const it = { kind, x, z, obj, r: 0, phase: Math.random() * Math.PI * 2 };
  fitRadius(it);
  return it;
}

// 땅 동물은 멀리서 알아보게 크게 만든 장난감 크기다. 마을을 들여다볼 만큼 다가가면 주민과 집에 견준 제 크기로 줄어든다
const TRUE_SIZE: Partial<Record<ItemKind, number>> = {
  sheep: 0.5, cat: 0.4, cow: 0.62, chicken: 0.42, dog: 0.5, rabbit: 0.38, fox: 0.48, horse: 0.62, pig: 0.5, deer: 0.58, bear: 0.62, penguin: 0.45, camel: 0.62, polarBear: 0.64, goat: 0.5, llama: 0.58, lizard: 0.45,
};
// ponytail: 매 프레임 아이템마다 높이 조회, 수백 마리면 경로 높이를 미리 구워 둘 것
export function updateItem(it: Item, t: number, dist = Infinity) {
  const info = ITEM_INFO[it.kind], o = it.obj;
  // 풀 뜯는 동물은 걷다 멈추기를 되풀이한다: go 가 0 에 가까우면 고개를 숙인다
  const rig = o.userData.rig as Rig | undefined, w = 0.35, walk = rig?.grazes ? Math.sin(t * w + it.phase * 3) / w * 0.97 : 0, go = rig?.grazes ? Math.min(1, 1 + 0.97 * Math.cos(t * w + it.phase * 3)) : 1;
  const a = it.r > 0 ? (t + walk) * info.speed / Math.max(it.r, 0.2) * 0.3 + it.phase : it.phase;
  const x = it.x + Math.cos(a) * it.r, z = it.z + Math.sin(a) * it.r, s = surfaceAt(x, z), depth = s.water - s.h;
  let y = info.y === 'surface' ? s.water + info.off
    : info.y === 'floor' ? (s.ice ? Math.max(s.h, s.water) : s.h) + info.off
    : info.y === 'mid' ? s.water - depth * info.off
    : Math.max(s.h, s.water) + info.off;
  if (info.bob) y += Math.sin(t * info.bob[0] + it.phase) * info.bob[1];
  if (info.hop) y += Math.abs(Math.sin(t * 5 + it.phase)) * 0.04;
  o.rotation.z = 0;
  let air = 0;
  if (info.jump) {   // 돌고래: 주기적으로 수면 위로 뛰어오른다
    const j = Math.sin(t * 0.9 + it.phase);
    if (j > 0.3) { air = Math.min(1, (j - 0.3) * 2.2); y += (j - 0.3) * 0.9; o.rotation.z = Math.cos(t * 0.9 + it.phase) * 0.9; }
  }
  // 홍수: 땅 위 동물은 물에 둥둥 뜬다. 번개: 놀라서 껑충껑충
  const wave = waterAt(x, z);
  if (wave > y + 0.05 && info.y !== 'air' && info.medium !== 'seafloor' && info.medium !== 'midwater') { y = wave - 0.06 + Math.sin(t * 2 + it.phase) * 0.015; o.rotation.z = Math.sin(t * 1.6 + it.phase) * 0.12; }
  else if (info.medium === 'land') for (const s of shocks) if (s.kind === 'bolt' && s.age < 2.5 && Math.hypot(s.x - x, s.z - z) < s.r) y += Math.abs(Math.sin(t * 9 + it.phase)) * 0.1 * (1 - s.age / 2.5);
  o.position.set(x, y, z);
  const size = TRUE_SIZE[it.kind];
  if (size) o.scale.setScalar(size + (1 - size) * ss(4, 12, dist));
  if (rig && dist < 30) { const still = it.r > 0 ? go : 0; rig.pose({ t, phase: it.phase, go: still, step: a * it.r / (rig.stride * (size ? o.scale.x : 1)) * Math.PI * 2, eat: rig.grazes ? 1 - ss(0.12, 0.45, still) : 0, air }); }
  if (it.r > 0) o.rotation.y = Math.atan2(-Math.cos(a), -Math.sin(a)) + (info.side ? Math.PI / 2 : 0);   // 진행 방향(원의 접선)
  if (info.pulse) { const p = 1 + Math.sin(t * 2 + it.phase) * 0.12; o.scale.set(p, 2 - p, p); }
  if (info.sway) { o.rotation.z = Math.sin(t * 0.8 + it.phase) * 0.07; o.rotation.x = Math.cos(t * 0.6 + it.phase) * 0.05; }
  if (info.bank) o.rotation.x = -0.35;   // 원을 돌며 안쪽으로 기울기
  o.userData.update?.(t);
}
