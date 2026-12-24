// 바닷속의 특징 있는 건물: 용궁(처마가 들린 곡선 지붕), 난파선(갈비뼈가 드러난 선체), 유적(깨진 기둥과 석상)
import * as THREE from 'three';
import { rng } from '../core/noise';
import { arch, B, cyl, mixC, rod } from './build';
import { merge, paint } from './models';
import { faceted, hull, plate, post, type V3 } from './shape';

type G = THREE.BufferGeometry;
// ── 용궁 ──
const JADE = 0x2f8f7a, RED = 0xb8352c, GOLD = 0xe0b040, WALL = 0xf2e8d8;
// 모임지붕: 처마에서 용마루로 갈수록 가팔라지고, 네 귀퉁이가 들린다. 바닥이 y 0
function roof(w: number, d: number, h: number, lift = h * 0.3) {
  const keep = Math.max(0, w - d) / 2, level = (s: number, y: number, k = 1): V3[] => {
    const x = (w / 2 - keep * 0.92) * (1 - s) * k + keep * 0.92, z = d / 2 * (1 - s) * k + 0.008, up = lift * (1 - s) ** 3;
    return [[x, y + up, z], [x * 0.45, y + up * 0.12, z], [-x * 0.45, y + up * 0.12, z], [-x, y + up, z], [-x, y + up * 0.12, 0], [-x, y + up, -z], [-x * 0.45, y + up * 0.12, -z], [x * 0.45, y + up * 0.12, -z], [x, y + up, -z], [x, y + up * 0.12, 0]];
  };
  const light = mixC(JADE, 0xffffff, 0.16), dark = mixC(JADE, 0, 0.14), rx = keep * 0.92 + 0.02;
  return merge(hull([level(0, -0.022, 0.95), level(0, 0), level(0.3, h * 0.17), level(0.62, h * 0.48), level(1, h)], (_n, i, k) => i === 0 || k === -1 ? RED : i === 1 ? dark : k % 2 ? JADE : light),
    // 용마루와 네 귀퉁이 마루: 끝이 말려 올라간다
    B(rx * 2, 0.026, 0.026, 0, h + 0.008, 0, GOLD), ...[1, -1].flatMap(s => [rod([rx * s, h, 0], [(rx + 0.03) * s, h + 0.05, 0], 0.012, GOLD, 4, 0.004), ...[1, -1].map(t => rod([(w / 2 - 0.03) * s, lift * 0.75, (d / 2 - 0.03) * t], [(w / 2 + 0.02) * s, lift + 0.025, (d / 2 + 0.02) * t], 0.008, GOLD, 4, 0.003))]));
}
// 전각: 돌 기단과 계단, 붉은 기둥, 격자창과 문, 층층 지붕. 입구는 +z. { solid, glow }
export function hall(w: number, d: number, tiers: number) {
  const f = d / 2, lattice = (x: number, y: number, z: number) => [B(0.15, 0.17, 0.016, x, y, z, 0x7a2a22), B(0.128, 0.148, 0.02, x, y, z, 0xe8c878), ...[-0.032, 0, 0.032].map(o => B(0.007, 0.148, 0.024, x + o, y, z, 0x7a2a22)), ...[-0.037, 0.037].map(o => B(0.128, 0.007, 0.024, x, y + o, z, 0x7a2a22))];
  const parts: G[] = [
    B(w + 0.32, 0.05, d + 0.34, 0, 0.025, 0, 0x7f90a0), B(w + 0.24, 0.05, d + 0.26, 0, 0.075, 0, 0x9aa8b4), ...[0, 1, 2].map(i => B(0.3, 0.032, 0.05, 0, 0.082 - i * 0.032, f + 0.15 + i * 0.045, 0xb4bfc8)),
    B(w, 0.4, d, 0, 0.3, 0, WALL), B(w + 0.012, 0.05, d + 0.012, 0, 0.125, 0, 0x8c3a30), B(w + 0.012, 0.028, d + 0.012, 0, 0.425, 0, RED),
    B(0.2, 0.29, 0.02, 0, 0.245, f + 0.006, 0x5a1f1a), ...[-0.047, 0.047].flatMap(x => [B(0.082, 0.26, 0.024, x, 0.235, f + 0.008, 0x8c2a22), B(0.012, 0.03, 0.03, x * 0.4, 0.24, f + 0.012, GOLD)]),
    ...[-0.3, 0.3].flatMap(k => lattice(k * w, 0.29, f + 0.006)), ...[1, -1].flatMap(s => lattice(0, 0.29, w / 2 + 0.006).map(g => g.rotateY(s * Math.PI / 2))),
  ];
  for (const x of [-1, -0.36, 0.36, 1]) for (const z of [-1, 1]) { const px = x * (w / 2 + 0.04), pz = z * (f + 0.075); parts.push(cyl(0.026, 0.029, 0.38, px, 0.3, pz, RED, 6), cyl(0.038, 0.042, 0.03, px, 0.112, pz, 0xb4bfc8, 6), B(0.075, 0.025, 0.05, px, 0.48, pz, GOLD)); }
  parts.push(B(w + 0.16, 0.03, 0.03, 0, 0.475, f + 0.075, 0x2f6a8a), B(w + 0.16, 0.03, 0.03, 0, 0.475, -f - 0.075, 0x2f6a8a), B(0.26, 0.075, 0.016, 0, 0.452, f + 0.1, 0x23384a), B(0.2, 0.035, 0.02, 0, 0.452, f + 0.1, GOLD));
  let y = 0.5, rw = w + 0.5, rd = d + 0.5;
  for (let t = 0; t < tiers; t++) {
    const h = t ? 0.24 : 0.2;
    if (t < tiers - 1) { const uw = rw * 0.52, ud = rd * 0.5; parts.push(roof(rw, rd, h).translate(0, y, 0), B(uw, 0.28, ud, 0, y + 0.24, 0, WALL), B(uw + 0.012, 0.024, ud + 0.012, 0, y + 0.35, 0, RED), ...[-1, -0.33, 0.33, 1].flatMap(x => [1, -1].map(z => cyl(0.015, 0.015, 0.26, x * uw / 2, y + 0.24, z * ud / 2, RED, 5))), ...[-0.32, 0, 0.32].map(x => B(uw * 0.2, 0.09, 0.02, x * uw, y + 0.27, ud / 2 + 0.002, 0xe8c878))); y += 0.37; rw *= 0.68; rd *= 0.68; }
    else parts.push(roof(rw, rd, h).translate(0, y, 0), faceted(new THREE.OctahedronGeometry(0.036).scale(1, 1.3, 1).translate(0, y + h + 0.05, 0), GOLD));
  }
  return { solid: merge(...parts), glow: merge(...[-1, 1].map(k => paint(new THREE.CylinderGeometry(0.028, 0.028, 0.07, 6).translate(k * (w / 2 + 0.04) * 0.68, 0.38, f + 0.11), 0xffb080))) };
}
// 일주문: 두 기둥에 겹지붕
export const gateGeo = {
  solid: merge(...[-0.3, 0.3].flatMap(x => [cyl(0.033, 0.036, 0.55, x, 0.275, 0, RED, 6), cyl(0.05, 0.056, 0.07, x, 0.035, 0, 0xb4bfc8, 6), ...[1, -1].map(s => rod([x, 0.4, 0.02 * s], [x, 0.03, 0.12 * s], 0.012, RED))]), B(0.84, 0.045, 0.07, 0, 0.5, 0, RED), B(0.7, 0.03, 0.05, 0, 0.42, 0, 0x2f6a8a), B(0.2, 0.09, 0.03, 0, 0.462, 0.035, 0x23384a), B(0.15, 0.045, 0.034, 0, 0.462, 0.036, GOLD), roof(0.98, 0.34, 0.15).translate(0, 0.56, 0)),
  glow: merge(...[-0.2, 0.2].map(x => paint(new THREE.CylinderGeometry(0.028, 0.028, 0.07, 6).translate(x, 0.35, 0.02), 0xffb080))),
};
// 담장 모서리 탑
export const pagodaGeo = merge(B(0.36, 0.05, 0.36, 0, 0.025, 0, 0x7f90a0), B(0.27, 0.28, 0.27, 0, 0.16, 0, WALL), ...[0, 1, 2, 3].flatMap(i => [arch(0.045, 0.16, 0.014, 0x7a2a22), arch(0.03, 0.135, 0.018, 0x3a2a30)].map(g => g.translate(0, 0.05, 0.136).rotateY(i * Math.PI / 2))),
  ...[-0.135, 0.135].flatMap(x => [-0.135, 0.135].map(z => cyl(0.019, 0.019, 0.28, x, 0.16, z, RED, 5))), roof(0.54, 0.54, 0.13).translate(0, 0.31, 0), B(0.18, 0.18, 0.18, 0, 0.47, 0, WALL), B(0.19, 0.022, 0.19, 0, 0.545, 0, RED), B(0.1, 0.07, 0.19, 0, 0.485, 0, 0xe8c878), roof(0.38, 0.38, 0.14).translate(0, 0.57, 0), faceted(new THREE.OctahedronGeometry(0.028).scale(1, 1.5, 1).translate(0, 0.75, 0), GOLD));

// ── 난파선(+x 가 뱃머리): 휜 선체, 뜯겨 나간 옆구리로 드러난 갈비뼈, 뒤쪽 선실 ──
const OAK = 0x6a4a2a, DECK = 0x8a6a3a, DARK = 0x4a3018;
export const hullGeo = (() => {
  // [x, 바닥 높이, 갑판 높이, 갑판 반폭, 바닥 반폭]
  const R: [number, number, number, number, number][] = [[-0.47, 0.1, 0.4, 0.13, 0.05], [-0.4, 0.03, 0.36, 0.17, 0.08], [-0.2, 0, 0.31, 0.195, 0.1], [0.05, 0, 0.3, 0.195, 0.1], [0.28, 0.02, 0.32, 0.165, 0.075], [0.48, 0.07, 0.36, 0.1, 0.035], [0.64, 0.16, 0.42, 0.012, 0.006]];
  const at = ([, b, t, w, k]: typeof R[number], f: number) => ({ y: b + (t - b) * f, w: k + (w - k) * Math.sin(Math.min(1, f * 1.15) * Math.PI / 2) });
  const F = [0, 0.3, 0.55, 0.78, 1], out: G[] = [], hole = (i: number, j: number, s: number) => s > 0 && i >= 2 && i <= 3 && j >= 1 && j <= 3 && !(i === 3 && j === 1);
  const plank = (i: number, j: number, s: number) => {   // 판자 한 칸: 얇은 널
    const a = R[i], b = R[i + 1], p = (r: typeof a, f: number, o: number): V3 => { const q = at(r, f); return [r[0], q.y, s * (q.w + o)]; };
    return hull([[p(a, F[j], 0), p(a, F[j + 1], 0), p(a, F[j + 1], -0.014), p(a, F[j], -0.014)], [p(b, F[j], 0), p(b, F[j + 1], 0), p(b, F[j + 1], -0.014), p(b, F[j], -0.014)]], [OAK, mixC(OAK, 0, 0.16), mixC(OAK, 0xffffff, 0.08)][(i + j * 2) % 3]);
  };
  for (let i = 0; i + 1 < R.length; i++) for (let j = 0; j < 4; j++) for (const s of [1, -1]) if (!hole(i, j, s)) out.push(plank(i, j, s));
  // 갈비뼈: 구멍 안쪽에 휜 뼈대
  for (const x of [-0.16, -0.075, 0.01, 0.095, 0.18]) { const i = R.findIndex(r => r[0] > x) - 1, u = (x - R[i][0]) / (R[i + 1][0] - R[i][0]), r = R[i].map((v, k) => v + (R[i + 1][k] - v) * u) as typeof R[number], P = [0, 0.35, 0.7, 1.06].map(f => { const q = at(r, f); return [x, q.y, q.w - 0.012] as V3; }); for (let k = 0; k < 3; k++) out.push(rod(P[k], P[k + 1], 0.012, DARK)); }
  for (let i = 0; i + 1 < R.length; i++) { const a = R[i], b = R[i + 1]; if (i !== 2) out.push(plate([[a[0], a[3] - 0.012], [b[0], Math.max(0.001, b[3] - 0.012)], [b[0], -Math.max(0.001, b[3] - 0.012)], [a[0], -a[3] + 0.012]], 'y', (a[2] + b[2]) / 2 - 0.03, 0.014, DECK)); else out.push(plate([[a[0], 0.05], [b[0], -0.02], [b[0], -b[3] + 0.012], [a[0], -a[3] + 0.012]], 'y', a[2] - 0.03, 0.014, DECK));
    for (const s of [1, -1]) if (!(s > 0 && i === 2)) out.push(rod([a[0], a[2] + 0.012, a[3] * s], [b[0], b[2] + 0.012, b[3] * s], 0.013, DARK)); }
  out.push(plate([[-0.47, 0.1], [-0.47, 0.42], [-0.455, 0.42], [-0.455, 0.1]], 'z', 0, 0.2, OAK), rod([-0.45, 0.02, 0], [0.5, 0.02, 0], 0.014, DARK), rod([0.5, 0.06, 0], [0.655, 0.47, 0], 0.017, DARK), rod([0.6, 0.42, 0], [0.82, 0.55, 0], 0.014, DARK, 5, 0.007), faceted(new THREE.OctahedronGeometry(0.03).scale(1.2, 1.4, 0.8).translate(0.665, 0.4, 0), 0xb08a3a),
    // 선실
    B(0.2, 0.13, 0.25, -0.33, 0.41, 0, OAK), B(0.23, 0.018, 0.29, -0.33, 0.482, 0, DARK).rotateZ(0.02), ...[-0.075, 0, 0.075].flatMap(z => [B(0.01, 0.06, 0.048, -0.4805, 0.36, z, 0xc09a4a), B(0.014, 0.044, 0.034, -0.482, 0.36, z, 0x1c2a34)]), B(0.014, 0.1, 0.07, -0.228, 0.4, 0, 0x241a10), ...[1, -1].map(s => B(0.05, 0.05, 0.012, -0.33, 0.42, 0.124 * s, 0x1c2a34)));
  return merge(...out);
})();
// 부러진 돛대와 찢어진 돛
export const mastGeo = merge(cyl(0.017, 0.026, 0.62, 0, 0.31, 0, 0x5a3a22, 6), rod([0, 0.6, 0], [0.13, 0.86, 0.02], 0.016, 0x5a3a22, 5, 0.01), rod([-0.27, 0.56, 0.012], [0.27, 0.6, 0.012], 0.013, DARK, 5), cyl(0.05, 0.04, 0.05, 0, 0.5, 0, DARK, 6),
  plate([[0, 0.575], [-0.25, 0.555], [-0.235, 0.33], [-0.18, 0.4], [-0.14, 0.25], [-0.085, 0.37], [-0.02, 0.22], [0.05, 0.4], [0.1, 0.33], [0.13, 0.48], [0.22, 0.42], [0.25, 0.59]], 'z', 0.026, 0.006, 0xd8d0c0), rod([-0.25, 0.56, 0.01], [0, 0.05, -0.1], 0.004, 0xa89878, 3), rod([0.25, 0.59, 0.01], [0.1, 0.05, 0.1], 0.004, 0xa89878, 3));

// ── 유적 ──
const M = [0xc4c0b4, 0xb8b4a8, 0xcfcbc0], MOSS = 0x6f9a6a;
const shaft = (rows: [number, number, number, number][], seed: number) => { const rnd = rng(seed), jag = Array.from({ length: 8 }, () => (rnd() - 0.4) * 0.06); return hull(rows.map(([y, r, x, j]) => Array.from({ length: 8 }, (_, k) => { const a = (k + 0.5) / 8 * Math.PI * 2; return [x + Math.cos(a) * r, y + jag[k] * j, Math.sin(a) * r] as V3; })), (n, i, k) => n.y > 0.7 ? 0x9f9b90 : M[(i + (k % 2) * 2) % 3]); };
const base = [B(0.15, 0.035, 0.15, 0, 0.0175, 0, 0xb8b4a8), cyl(0.062, 0.07, 0.03, 0, 0.05, 0, 0xcfcbc0, 8)];
export const columnGeo = merge(...base, shaft([[0.065, 0.055, 0, 0], [0.22, 0.053, 0, 0], [0.37, 0.05, 0, 0], [0.5, 0.047, 0, 0]], 1), post([[0.5, 0.048, 0.048], [0.545, 0.072, 0.066]], 0.012, 0xcfcbc0), B(0.15, 0.03, 0.14, 0, 0.56, 0, 0xb8b4a8), ...[1, -1].map(s => cyl(0.018, 0.018, 0.146, 0, 0, 0, 0xb8b4a8, 6).rotateX(Math.PI / 2).translate(0.066 * s, 0.53, 0)), B(0.05, 0.012, 0.045, 0.02, 0.578, 0.03, MOSS), B(0.05, 0.05, 0.01, 0.03, 0.12, 0.05, MOSS));
export const brokenColumn = merge(...base, shaft([[0.065, 0.055, 0, 0], [0.17, 0.054, 0, 0], [0.25, 0.053, 0.004, 1]], 5), shaft([[-0.1, 0.05, 0, 0.6], [0, 0.049, 0, 0], [0.1, 0.048, 0, 1]], 8).rotateZ(1.5).rotateY(0.6).translate(0.13, 0.05, 0.1), B(0.045, 0.012, 0.04, -0.01, 0.24, 0.01, MOSS));
export const slabGeo = merge(plate([[-0.15, -0.1], [0.06, -0.1], [0.09, -0.06], [0.15, -0.055], [0.15, 0.08], [0.1, 0.1], [-0.13, 0.1], [-0.15, 0.06]], 'y', 0.02, 0.04, n => n.y > 0.5 ? 0xb4b0a6 : 0x98948a), B(0.12, 0.004, 0.012, -0.03, 0.041, 0.02, 0x8a867c), B(0.05, 0.008, 0.04, 0.09, 0.042, 0.05, MOSS), B(0.06, 0.03, 0.05, 0.19, 0.015, -0.05, 0xa8a49a));
// 석상: 긴 옷자락에 삼지창을 든 바다의 왕, 한쪽 어깨에 이끼. 앞이 +z
export const statueGeo = merge(B(0.3, 0.05, 0.3, 0, 0.025, 0, 0x98948a), B(0.25, 0.06, 0.25, 0, 0.08, 0, 0xb4b0a6), B(0.14, 0.03, 0.012, 0, 0.08, 0.127, 0x8a867c),
  post([[0.11, 0.09, 0.08], [0.16, 0.082, 0.07], [0.3, 0.062, 0.052], [0.4, 0.058, 0.046], [0.5, 0.082, 0.05], [0.555, 0.07, 0.04], [0.575, 0.03, 0.028]], 0.024, (_n, i, k) => M[(i * 2 + k) % 3]), ...[-0.03, 0.005, 0.04].map(x => rod([x, 0.12, 0.078], [x * 0.6, 0.36, 0.05], 0.007, 0xa8a49a)),
  post([[0.57, 0.024, 0.024], [0.6, 0.038, 0.038], [0.65, 0.04, 0.04], [0.68, 0.03, 0.03]], 0.014, 0xcfcbc0), post([[0.53, 0.014, 0.012, 0.03], [0.6, 0.03, 0.016, 0.034], [0.625, 0.03, 0.012, 0.034]], 0.006, 0xb8b4a8), ...Array.from({ length: 6 }, (_, i) => { const a = i / 6 * Math.PI * 2; return paint(new THREE.ConeGeometry(0.009, 0.045, 4).translate(Math.cos(a) * 0.033, 0.695, Math.sin(a) * 0.033), 0xc4b88a); }),
  rod([-0.075, 0.53, 0], [-0.115, 0.4, 0.03], 0.021, M[0], 5, 0.017), rod([-0.115, 0.4, 0.03], [-0.07, 0.34, 0.075], 0.017, M[0], 5), rod([0.075, 0.53, 0], [0.125, 0.45, 0.03], 0.021, M[2], 5, 0.017), rod([0.125, 0.45, 0.03], [0.155, 0.54, 0.05], 0.017, M[2], 5),
  rod([0.155, 0.11, 0.05], [0.155, 0.76, 0.05], 0.009, 0x9f9b90, 5), B(0.1, 0.014, 0.014, 0.155, 0.72, 0.05, 0x9f9b90), ...[-0.045, 0, 0.045].map(x => rod([0.155 + x, 0.72, 0.05], [0.155 + x, 0.82, 0.05], 0.009, 0x9f9b90, 4, 0.002)), B(0.05, 0.02, 0.05, -0.06, 0.558, 0, MOSS), B(0.06, 0.014, 0.05, 0.08, 0.112, 0.08, MOSS));
export const archGeo = merge(columnGeo.clone().translate(-0.3, 0, 0), columnGeo.clone().translate(0.3, 0, 0), B(0.8, 0.05, 0.15, 0, 0.6, 0, 0xc4c0b4), ...[-0.3, -0.18, -0.06, 0.06, 0.18, 0.3].map(x => B(0.04, 0.03, 0.156, x, 0.6, 0, 0xa8a49a)), plate([[-0.42, 0.63], [0.42, 0.63], [0.1, 0.755], [0.03, 0.74], [-0.02, 0.765], [-0.08, 0.735]], 'z', 0, 0.12, 0xb8b4a8), B(0.1, 0.014, 0.1, -0.24, 0.66, 0.02, MOSS));
