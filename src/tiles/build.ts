// 건물에 함께 쓰는 부품: 기와를 얹은 박공지붕, 뾰족 아치, 돌띠, 층진 고깔 지붕. 모두 각진 면이고 안 보이는 면은 뺀다
import * as THREE from 'three';
import { rng } from '../core/noise';
import { merge, paint } from './models';
import { cut, faceted, plate, type V3 } from './shape';

export const B = (w: number, h: number, d: number, x: number, y: number, z: number, c: number) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c);
export const cyl = (r0: number, r1: number, h: number, x: number, y: number, z: number, c: number, seg = 8) => paint(new THREE.CylinderGeometry(r0, r1, h, seg).translate(x, y, z), c);
export const under = (g: THREE.BufferGeometry) => cut(g, n => n.y < -0.95);   // 위에서만 보는 것의 밑면을 뺀다
const cA = new THREE.Color(), cB = new THREE.Color();
export const mixC = (a: number, b: number, t: number) => cA.setHex(a).lerp(cB.setHex(b), t).getHex();
// 두 점을 잇는 막대
export function rod(a: V3, b: V3, r: number, c: number, seg = 4, r1 = r) {
  const va = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(va), len = d.length();
  return paint(new THREE.CylinderGeometry(r1, r, len, seg).translate(0, len / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate(...a), c);
}
// 박공지붕: 용마루가 x 방향. 줄마다 아래 끝이 들린 기와와 박공널, 용마루 기와
export function gable(o: { len: number; ridge: number; fall: number; half: number; rows: number; cols: number; color: number; trim: number; seed?: number; th?: number }) {
  const rnd = rng((o.seed ?? 1) * 71 + 3), L = Math.hypot(o.fall, o.half), tilt = Math.atan2(o.half, o.fall), th = o.th ?? 0.016, parts: THREE.BufferGeometry[] = [];
  const dark = mixC(o.color, 0, 0.1), light = new THREE.Color(o.color).multiplyScalar(1.1).getHex(), tw = o.len / o.cols;
  const on = (w: number, len: number, t: number, x: number, u: number, off: number, s: number, c: number, lift = 0) =>
    paint(new THREE.BoxGeometry(w, len, t).rotateX(-s * lift).translate(0, -(u + len / 2), s * off).rotateX(-s * tilt).translate(x, o.ridge, 0), c);
  for (const s of [-1, 1]) {
    parts.push(on(o.len - 0.004, L, th, 0, 0, 0, s, mixC(o.color, 0, 0.35)));
    for (let r = 0; r < o.rows; r++) for (let k = 0; k < o.cols; k++) { const j = rnd(); parts.push(cut(on(tw - 0.0015, L / o.rows + 0.01 + (rnd() - 0.4) * 0.012, th * 0.9, -o.len / 2 + (k + 0.5) * tw, r * L / o.rows + 0.006, th * 0.9, s, j < 0.2 ? dark : j > 0.85 ? light : o.color, 0.08), n => n.z * s < 0.3 && !(n.y < -0.5))); }
    for (const e of [-1, 1]) parts.push(on(th, L + 0.01, th * 2.4, e * (o.len / 2 + th * 0.4), 0, th * 0.6, s, o.trim));
  }
  parts.push(paint(new THREE.BoxGeometry(o.len + th * 2, th * 2, th * 2).rotateX(Math.PI / 4).translate(0, o.ridge + th, 0), dark));
  return merge(...parts);
}
// 뾰족 아치 판: 폭 2w, 높이 h, 바닥 가운데가 원점, z 를 본다
export const arch = (w: number, h: number, th: number, c: number) => plate([[0, 0], [w, 0], [w, h * 0.66], [w * 0.62, h * 0.87], [0, h], [-w * 0.62, h * 0.87], [-w, h * 0.66], [-w, 0]], 'z', 0, th, c);
// 층진 고깔 지붕: 치마를 겹친 것처럼 층마다 끝이 들린다
export const spire = (r: number, h: number, tiers: number, seg: number, y: number, c: number) => merge(...Array.from({ length: tiers }, (_, i) => {
  const a = i / tiers, b = (i + 1.25) / tiers, r0 = r * (1 - a) * (i ? 1.07 : 1), r1 = Math.max(0.0008, r * (1 - Math.min(1, b)));
  return faceted(new THREE.CylinderGeometry(r1, r0, h * (Math.min(1, b) - a), seg, 1, i > 0).translate(0, y + h * (a + Math.min(1, b)) / 2, 0), i % 2 ? c : mixC(c, 0, 0.1));
}));
// 어긋난 돌: 벽면(+z)에 드문드문 도드라진 돌. w × h 넓이에 n 개
export const stones = (w: number, h: number, n: number, seed: number, cols: number[], th = 0.008) => { const rnd = rng(seed); return merge(...Array.from({ length: n }, (_, i) => {
  const bw = 0.03 + rnd() * 0.025, bh = 0.018 + rnd() * 0.01; return cut(B(bw, bh, th, (rnd() - 0.5) * (w - bw), h * ((i + 0.5) / n), 0, cols[i % cols.length]), m => m.z < -0.5 || m.y < -0.5); })); };
