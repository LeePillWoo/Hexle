// 마을 한가운데: 교회, 우물, 네 가지 가게. 새 집과 같은 결(돌 기초, 층진 기와, 도드라진 창틀)로 맞춘다
import * as THREE from 'three';
import { arch, B, cyl, gable, mixC, rod, spire, under } from './build';
import { merge, paint } from './models';
import { cut, faceted, hull, slab, withShade, type V3 } from './shape';

const WALL = 0xf4ede0, STONE = [0xb0a898, 0xc0b8a8, 0xa39b8c], SLATE = 0x7a4a3a, WOOD = 0x6b4a2b, OAK = 0x8a5c38, GOLD = 0xe0b83c;
// 색유리 창: 돌 틀, 어두운 납선, 세 색 유리
const glass = (h: number, cols: number[]) => merge(arch(0.044, h + 0.018, 0.016, 0xd8d0c0), arch(0.031, h, 0.022, 0x2f4a6a).translate(0, 0.006, 0),
  ...cols.map((c, i) => B(0.024, h * 0.17, 0.024, (i % 2 ? 0.0135 : -0.0135), 0.03 + Math.floor(i / 2) * h * 0.21, 0, c)), B(0.104, 0.012, 0.034, 0, -0.004, 0.006, 0xc8c0b0));

// 교회: 본당(용마루가 x), 왼쪽 종탑, 앞쪽 현관. 문은 +z
export const churchGeo = (() => {
  const RIDGE = 0.86, FALL = 0.5, HALF = 0.255, eave = RIDGE - FALL * (0.19 / HALF) - 0.012, parts: THREE.BufferGeometry[] = [];
  parts.push(B(0.64, 0.05, 0.44, 0, 0.025, 0, 0x8f8a80), B(0.61, 0.035, 0.41, 0, 0.06, 0, 0xa8a294),
    slab([[-0.19, 0.05], [0.19, 0.05], [0.19, eave], [0, RIDGE - 0.03], [-0.19, eave]], -0.29, 0.29, WALL));
  // 버팀벽: 위가 비스듬한 두 단
  for (const s of [-1, 1]) for (const x of [-0.13, 0.155, 0.275]) { if (s > 0 && x === -0.13) continue;
    parts.push(hull([-0.02, 0.02].map(d => [[x + d, 0.05, s * 0.185], [x + d, 0.05, s * 0.245], [x + d, 0.26, s * 0.24], [x + d, 0.36, s * 0.187]] as V3[]), 0xc8c0b0), B(0.05, 0.05, 0.075, x, 0.075, s * 0.215, STONE[1])); }
  // 옆 창과 뒤 창, 오른쪽 박공의 둥근 장미창
  parts.push(glass(0.2, [0xd05a4a, 0xe8c050, 0x5a9ad0, 0x6ab06a, 0xe8c050, 0xd05a4a]).translate(0.215, 0.15, 0.19));
  for (const x of [0.01, 0.215]) parts.push(glass(0.2, [0x5a9ad0, 0xd05a4a, 0xe8c050, 0x5a9ad0]).rotateY(Math.PI).translate(x, 0.15, -0.19));
  parts.push(paint(new THREE.CylinderGeometry(0.075, 0.075, 0.018, 8).rotateZ(Math.PI / 2).translate(0.29, 0.55, 0), 0xd8d0c0), paint(new THREE.CylinderGeometry(0.056, 0.056, 0.024, 8).rotateZ(Math.PI / 2).translate(0.29, 0.55, 0), 0x2f4a6a),
    ...Array.from({ length: 6 }, (_, i) => paint(new THREE.CylinderGeometry(0.017, 0.017, 0.028, 5).rotateZ(Math.PI / 2).translate(0.29, 0.55 + Math.sin(i * 1.047) * 0.034, Math.cos(i * 1.047) * 0.034), [0xd05a4a, 0xe8c050, 0x5a9ad0][i % 3])),
    glass(0.17, [0xe8c050, 0x5a9ad0, 0xd05a4a, 0xe8c050]).rotateY(Math.PI / 2).translate(0.29, 0.2, 0));
  parts.push(gable({ len: 0.63, ridge: RIDGE, fall: FALL, half: HALF, rows: 6, cols: 9, color: SLATE, trim: 0xd8cfbc, seed: 3 }));
  // 현관: 기둥 둘과 작은 박공지붕, 아치문, 계단
  parts.push(gable({ len: 0.14, ridge: 0.45, fall: 0.13, half: 0.105, rows: 3, cols: 3, color: SLATE, trim: 0xd8cfbc, seed: 5, th: 0.012 }).rotateY(Math.PI / 2).translate(0.05, 0, 0.25),
    ...[-0.078, 0.078].flatMap(x => [B(0.022, 0.29, 0.022, 0.05 + x, 0.19, 0.3, OAK), B(0.036, 0.03, 0.036, 0.05 + x, 0.06, 0.3, STONE[0]), rod([0.05 + x, 0.25, 0.3], [0.05 + x * 0.4, 0.325, 0.3], 0.008, OAK)]), B(0.17, 0.02, 0.02, 0.05, 0.33, 0.3, OAK),
    arch(0.066, 0.24, 0.012, 0xc8c0b0).translate(0.05, 0.075, 0.192), arch(0.05, 0.22, 0.018, 0x7a4c2c).translate(0.05, 0.075, 0.194), B(0.004, 0.2, 0.02, 0.05, 0.175, 0.195, 0x4a2e1a), ...[0.12, 0.2].flatMap(y => [-0.028, 0.028].map(x => B(0.034, 0.009, 0.022, 0.05 + x, y, 0.195, 0x3a3a3e))),
    B(0.24, 0.026, 0.16, 0.05, 0.013, 0.29, 0x9a948a), B(0.19, 0.026, 0.13, 0.05, 0.036, 0.27, 0xb4aea2));
  // 종탑: 귀돌, 돌띠, 네 기둥 사이로 종이 보이는 종루, 층진 뾰족지붕, 십자
  const T = -0.34; parts.push(B(0.2, 0.58, 0.2, T, 0.33, 0, WALL), B(0.235, 0.07, 0.235, T, 0.035, 0, 0x9a948a));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (let i = 0; i < 9; i++) { const l = i % 2 === 0; parts.push(B(l ? 0.05 : 0.032, 0.05, l ? 0.032 : 0.05, T + sx * (l ? 0.081 : 0.09), 0.1 + i * 0.062, sz * (l ? 0.09 : 0.081), STONE[(i + sx + 3) % 3])); }
  parts.push(B(0.224, 0.022, 0.224, T, 0.38, 0, 0xc8c0b0), B(0.236, 0.028, 0.236, T, 0.63, 0, 0xc8c0b0), glass(0.14, [0x5a9ad0, 0xe8c050]).translate(T, 0.15, 0.1), glass(0.14, [0xd05a4a, 0x5a9ad0]).rotateY(-Math.PI / 2).translate(T - 0.1, 0.15, 0),
    paint(new THREE.CylinderGeometry(0.043, 0.043, 0.012, 8).rotateX(Math.PI / 2).translate(T, 0.51, 0.1), 0xf6f0e0), paint(new THREE.CylinderGeometry(0.05, 0.05, 0.008, 8).rotateX(Math.PI / 2).translate(T, 0.51, 0.1), OAK), B(0.005, 0.03, 0.016, T, 0.522, 0.1, 0x2a2a2a), B(0.022, 0.005, 0.016, T + 0.008, 0.51, 0.1, 0x2a2a2a));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push(B(0.036, 0.13, 0.036, T + sx * 0.084, 0.705, sz * 0.084, WALL));
  parts.push(B(0.17, 0.016, 0.02, T, 0.755, 0, OAK), paint(new THREE.CylinderGeometry(0.018, 0.044, 0.06, 8).translate(T, 0.71, 0), GOLD), B(0.012, 0.014, 0.012, T, 0.675, 0, 0x8a6a20),
    B(0.25, 0.026, 0.25, T, 0.782, 0, 0xc8c0b0), spire(0.185, 0.36, 4, 4, 0.79, SLATE).rotateY(Math.PI / 4).translate(T * (1), 0, 0), B(0.012, 0.11, 0.012, T, 1.18, 0, GOLD), B(0.056, 0.012, 0.012, T, 1.195, 0, GOLD));
  const shade = merge(slab([[-0.19, 0], [0.19, 0], [0.24, eave], [0, RIDGE], [-0.24, eave]], -0.31, 0.31, WALL), B(0.21, 0.78, 0.21, T, 0.39, 0, WALL), spire(0.18, 0.36, 1, 4, 0.78, SLATE).rotateY(Math.PI / 4).translate(T, 0, 0), B(0.2, 0.36, 0.14, 0.05, 0.18, 0.25, WALL));
  return withShade(under(merge(...parts)), shade, merge);
})();

// 우물: 어긋나게 쌓은 돌 두 단, 두꺼운 테두리, 기와지붕, 손잡이 달린 물레와 두레박
export const wellGeo = (() => {
  const parts: THREE.BufferGeometry[] = [], ring = (r: number, y: number, h: number, n: number, a0: number, d: number, k: number) => { for (let i = 0; i < n; i++) { const a = a0 + i / n * Math.PI * 2; parts.push(B(2 * Math.PI * r / n - 0.004, h - 0.003, d, 0, 0, 0, STONE[(i * k) % 3]).rotateY(-a + Math.PI / 2).translate(Math.cos(a) * r, y, Math.sin(a) * r)); } };
  parts.push(paint(new THREE.CylinderGeometry(0.185, 0.2, 0.02, 10).translate(0, 0.01, 0), 0x8f897c));
  ring(0.135, 0.045, 0.05, 10, 0, 0.035, 1); ring(0.135, 0.094, 0.048, 10, 0.314, 0.035, 2); ring(0.137, 0.128, 0.024, 8, 0.2, 0.052, 1);
  parts.push(paint(new THREE.CylinderGeometry(0.118, 0.118, 0.01, 10).translate(0, 0.095, 0), 0x3a78a0), paint(new THREE.CylinderGeometry(0.128, 0.128, 0.1, 10, 1, true).translate(0, 0.07, 0), 0x6a655a));
  for (const s of [-1, 1]) parts.push(B(0.026, 0.3, 0.03, s * 0.142, 0.27, 0, WOOD), ...[-1, 1].map(z => rod([s * 0.142, 0.33, 0], [s * 0.142, 0.4, z * 0.075], 0.008, WOOD)), B(0.022, 0.022, 0.2, s * 0.142, 0.405, 0, WOOD));
  parts.push(gable({ len: 0.36, ridge: 0.54, fall: 0.155, half: 0.155, rows: 3, cols: 6, color: 0xa04a35, trim: 0x7a5432, seed: 9, th: 0.013 }),
    paint(new THREE.CylinderGeometry(0.02, 0.02, 0.24, 7).rotateZ(Math.PI / 2).translate(0, 0.29, 0), OAK), ...[-0.03, -0.01, 0.01, 0.03].map(x => paint(new THREE.CylinderGeometry(0.025, 0.025, 0.014, 7).rotateZ(Math.PI / 2).translate(x, 0.29, 0), 0xd8c89a)),
    B(0.05, 0.01, 0.01, 0.178, 0.29, 0, 0x4a4a4e), B(0.01, 0.06, 0.01, 0.2, 0.265, 0, 0x4a4a4e), B(0.045, 0.014, 0.014, 0.222, 0.238, 0, OAK),
    cyl(0.003, 0.003, 0.08, 0.02, 0.24, 0.018, 0xd8c89a, 4), paint(new THREE.CylinderGeometry(0.03, 0.023, 0.045, 8).translate(0.02, 0.175, 0.018), 0x9a6a40), ...[0.163, 0.19].map(y => cyl(0.0305, 0.0295, 0.007, 0.02, y, 0.018, 0x4a4a4e)), rod([-0.008, 0.196, 0.018], [0.02, 0.215, 0.018], 0.003, 0x4a4a4e), rod([0.048, 0.196, 0.018], [0.02, 0.215, 0.018], 0.003, 0x4a4a4e));
  return under(merge(...parts));
})();

// 가게: 천막 끝에 물결 자락, 비스듬히 기울인 진열대. 파는 것마다 간판과 물건이 다르다. 손님은 +z
const ball = (r: number, x: number, y: number, z: number, c: number) => paint(new THREE.IcosahedronGeometry(r, 0).translate(x, y, z), c);
function stall(awning: number, goods: THREE.BufferGeometry[], sign: THREE.BufferGeometry[]) {
  const S = 6, w = 0.4 / S, parts: THREE.BufferGeometry[] = [], y0 = 0.375, y1 = 0.29, z0 = -0.12, z1 = 0.16;
  parts.push(...[0, 1, 2, 3, 4].map(i => B(0.0665, 0.1, 0.012, -0.136 + i * 0.068, 0.055, 0.075, i % 2 ? OAK : mixC(OAK, 0, 0.12))), B(0.33, 0.1, 0.13, 0, 0.055, 0, mixC(OAK, 0, 0.2)), B(0.37, 0.014, 0.17, 0, 0.112, 0, 0xb8885a),
    hull([-0.165, 0.165].map(x => [[x, 0.118, 0.08], [x, 0.13, 0.08], [x, 0.165, -0.06], [x, 0.118, -0.06]] as V3[]), 0x9a6c40), ...[-0.166, -0.055, 0.055, 0.166].map(x => B(0.008, 0.024, 0.146, 0, 0, 0, 0x7a5432).rotateX(0.244).translate(x, 0.16, 0.01)),
    ...[[-0.18, z0], [0.18, z0]].map(([x, z]) => B(0.016, 0.375, 0.016, x, 0.187, z, WOOD)), ...[-0.18, 0.18].map(x => B(0.016, 0.3, 0.016, x, 0.15, 0.13, WOOD)));
  for (let i = 0; i < S; i++) {   // 천막: 가운데가 살짝 처지고 앞 끝은 뾰족한 자락
    const x = -0.2 + i * w, c = i % 2 ? 0xf8f4ea : awning, ym = (y0 + y1) / 2 - 0.012, zm = (z0 + z1) / 2;
    parts.push(hull([[z0 - 0.02, y0 + 0.006], [zm, ym], [z1, y1]].map(([z, y]) => [[x, y, z], [x + w, y, z], [x + w, y + 0.008, z], [x, y + 0.008, z]] as V3[]), c), hull([z1 - 0.004, z1 + 0.004].map(z => [[x, y1 + 0.006, z], [x + w, y1 + 0.006, z], [x + w, y1 - 0.018, z], [x + w / 2, y1 - 0.036, z], [x, y1 - 0.018, z]] as V3[]), c));
  }
  parts.push(...goods, ...sign.map(g => g.translate(0.1, 0, 0)), B(0.07, 0.05, 0.006, 0.1, 0.075, 0.087, 0xf4e8c8));
  return withShade(under(merge(...parts)), merge(B(0.35, 0.13, 0.16, 0, 0.065, 0, WOOD), hull([-0.2, 0.2].map(x => [[x, y0, z0], [x, y1, z1], [x, y1 - 0.01, z1], [x, y0 - 0.01, z0]] as V3[]), WOOD), ...[[-0.18, z0], [0.18, z0], [-0.18, 0.13], [0.18, 0.13]].map(([x, z]) => cyl(0.009, 0.009, 0.3, x, 0.15, z, WOOD, 3))), merge);
}
const spot = (i: number, n = 9) => { const col = i % 3, row = Math.floor(i / 3); return { x: -0.11 + col * 0.11, z: 0.055 - row * 0.042, y: 0.146 + row * 0.0105, n }; };
const bread = [0, 1, 2, 3, 4, 5, 6, 7, 8].flatMap(i => { const p = spot(i); return i % 3 === 1 ? [-0.022, 0.022].map(d => ball(0.018, p.x + d, p.y, p.z, 0xd09040)) : [faceted(new THREE.CylinderGeometry(0.013, 0.013, 0.07, 6).rotateZ(Math.PI / 2).scale(1, 0.9, 1.1).translate(p.x, p.y, p.z), n => n.y > 0.6 ? 0xe0a858 : 0xb87838)]; });
const fish = [0, 1, 2, 3, 4, 5, 6, 7, 8].flatMap(i => { const p = spot(i), c = [0x8fb0c8, 0xe08a6a, 0x9ab8a8][i % 3]; return [hull([[p.x - 0.03, 0.002], [p.x - 0.008, 0.011], [p.x + 0.014, 0.009], [p.x + 0.032, 0.001]].map(([x, r]) => [[x, p.y + r, p.z], [x, p.y, p.z + r * 1.3], [x, p.y - r, p.z], [x, p.y, p.z - r * 1.3]] as V3[]), n => n.y > 0 ? c : 0xe8eef0), hull([-0.002, 0.002].map(d => [[p.x - 0.026, p.y + d, p.z], [p.x - 0.044, p.y + d, p.z + 0.013], [p.x - 0.044, p.y + d, p.z - 0.013]] as V3[]), c)]; });
const veg = [0, 1, 2, 3, 4, 5, 6, 7, 8].flatMap(i => { const p = spot(i), k = i % 3; return [-0.026, 0, 0.026].map((d, j) => k === 0 ? ball(0.0155, p.x + d, p.y, p.z, 0xd8392c) : k === 1 ? ball(0.0155, p.x + d, p.y, p.z + (j % 2) * 0.004, 0x74b04a) : paint(new THREE.ConeGeometry(0.009, 0.036, 5).rotateX(Math.PI / 2).translate(p.x + d, p.y, p.z), 0xe88a2c)); });
const cloth = [0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => { const p = spot(i); return paint(new THREE.CylinderGeometry(0.017, 0.017, 0.088, 6).rotateZ(Math.PI / 2).translate(p.x, p.y + 0.002, p.z), [0xc0563f, 0xe0b040, 0x3f7fb0, 0x8a5fa8, 0x4f9a6a, 0xe0819a, 0xf0e2c8, 0x3f7fb0, 0xc0563f][i]); });
const Z = 0.0915;   // 간판 그림: 작은 납작한 무늬
export const marketStallGeo = [
  stall(0x2f6fc0, fish, [B(0.03, 0.014, 0.003, 0.004, 0.075, Z, 0x5a8ab0), B(0.01, 0.022, 0.003, -0.018, 0.075, Z, 0x5a8ab0)]),
  stall(0x3a9a50, veg, [B(0.02, 0.02, 0.003, 0, 0.071, Z, 0xd8392c), B(0.006, 0.012, 0.003, 0.002, 0.086, Z, 0x4a8a3a)]),
  stall(0xe8922c, bread, [B(0.04, 0.014, 0.003, 0, 0.071, Z, 0xc08040), B(0.026, 0.01, 0.003, 0, 0.082, Z, 0xd8a050)]),
  stall(0x8a50c0, cloth, [B(0.03, 0.024, 0.003, 0, 0.075, Z, 0x8a50c0), B(0.03, 0.005, 0.003, 0, 0.079, Z + 0.001, 0xf0c050)]),
];
