// 타일마다 하나씩 서는 특징 있는 건물과 자연물: 성, 피라미드와 스핑크스, 등대, 풍차, 천막, 눈집, 야자수, 덤불, 바위.
// 크기와 자리는 배치 코드와 주민 장면이 기대는 값이라 그대로 두고, 돌 줄눈과 층, 깊이 있는 문과 창으로 가까이서도 볼거리를 준다
import * as THREE from 'three';
import { rng } from '../core/noise';
import { arch, B, cyl, gable, mixC, rod, spire } from './build';
import { merge, paint } from './models';
import { clump } from './trees';
import { body, cut, hull, plate, post, type V3 } from './shape';

type Col = Parameters<typeof hull>[1];
type G = THREE.BufferGeometry;
// n 각 기둥: [높이, 반지름]. 면이 +z 를 똑바로 본다
const drum = (rows: [number, number][], n: number, c: Col, x = 0, z = 0) => hull(rows.map(([y, r]) => Array.from({ length: n }, (_, k) => { const a = (k + 0.5) / n * Math.PI * 2 + Math.PI / 2; return [x + Math.cos(a) * r, y, z + Math.sin(a) * r] as V3; })), c);
// 돌 색: 마디와 면마다 조금씩 다른 돌
const mason = (cols: number[], seed = 0) => (_n: THREE.Vector3, i: number, k: number) => cols[Math.abs(Math.floor(Math.sin(i * 12.9 + k * 78.2 + seed * 3.7) * 4375)) % cols.length];
// 돌벽 한 면(+z): 줄마다 반 칸씩 어긋난 돌. 줄눈은 색 차이로만 낸다
function courses(w: number, y0: number, y1: number, rows: number, n: number, cols: number[], seed: number, taper = 0) {
  const rnd = rng(seed * 97 + 5), h = (y1 - y0) / rows, out: G[] = [];
  for (let r = 0; r < rows; r++) {
    const hw = w / 2 - taper * r / rows, hw1 = w / 2 - taper * (r + 1) / rows, cuts = [-1, ...Array.from({ length: n - 1 + (r % 2) }, (_, i) => -1 + 2 * (i + (r % 2 ? 0.5 : 1)) / n), 1];
    for (let i = 0; i + 1 < cuts.length; i++) out.push(quad([cuts[i] * hw, y0 + r * h], [cuts[i + 1] * hw, y0 + r * h], [cuts[i + 1] * hw1, y0 + (r + 1) * h], [cuts[i] * hw1, y0 + (r + 1) * h], cols[Math.floor(rnd() * cols.length)]));
  }
  return merge(...out);
}
function quad(a: [number, number], b: [number, number], c: [number, number], d: [number, number], color: number) {
  const g = new THREE.BufferGeometry(), v = [a, b, c, a, c, d];
  g.setAttribute('position', new THREE.Float32BufferAttribute(v.flatMap(([x, y]) => [x, y, 0]), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(v.flatMap(() => [0, 0, 1]), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(12), 2));
  return paint(g, color);
}
const flag = (x: number, y: number, h: number, w: number, c: number, z = 0) => [B(0.008, h, 0.008, x, y + h / 2, z, 0x5a4a3a), plate([[x + 0.004, y + h], [x + w, y + h - 0.004], [x + w * 0.72, y + h - w * 0.32], [x + w, y + h - w * 0.62], [x + 0.004, y + h - w * 0.6]], 'z', z, 0.005, c)];

// ── 성 ──
const GREY = [0xa8a39a, 0x9a968e, 0xb0aba1, 0x908c84], TRIM = 0xc4bfb4, SLATE = 0x3f5f9f, SLIT = 0x24242a, RED = 0xc0322a, GOLD = 0xe8c050;
const crown = (r: number, y: number, n: number, s: number, x = 0, z = 0) => Array.from({ length: n }, (_, i) => cut(B(s, s * 1.15, s * 0.8, 0, y + s * 0.55, r, i % 2 ? GREY[0] : GREY[2]).rotateY((i + 0.5) / n * Math.PI * 2).translate(x, 0, z), m => m.y < -0.5));
export const towerGeo = merge(
  drum([[0, 0.17], [0.05, 0.158], [0.055, 0.15], [0.17, 0.146], [0.29, 0.142], [0.41, 0.138], [0.53, 0.135], [0.59, 0.17], [0.655, 0.17]], 8, mason(GREY)), drum([[0.535, 0.145], [0.555, 0.145]], 8, TRIM), ...crown(0.152, 0.65, 8, 0.05),
  spire(0.128, 0.27, 3, 8, 0.66, SLATE).rotateY(Math.PI / 8), ...flag(0, 0.9, 0.15, 0.1, RED),
  arch(0.042, 0.13, 0.03, TRIM).translate(0, 0, 0.152), arch(0.031, 0.112, 0.036, 0x5a3c22).translate(0, 0, 0.153), ...[-0.012, 0.012].map(x => B(0.003, 0.09, 0.004, x, 0.045, 0.172, 0x3a2616)), B(0.12, 0.018, 0.05, 0, 0.009, 0.185, 0x908c84),
  ...[0, 1, 2, 3].flatMap(i => [B(0.03, 0.085, 0.012, 0, 0.4, 0.128, TRIM), B(0.014, 0.062, 0.016, 0, 0.4, 0.13, SLIT)].map(g => g.rotateY(i * Math.PI / 2))),
);
const turret = (x: number, z: number) => [drum([[0, 0.098], [0.04, 0.09], [0.18, 0.084], [0.33, 0.082], [0.48, 0.08], [0.6, 0.08], [0.635, 0.098], [0.68, 0.098]], 8, mason(GREY, x + z * 2), x, z), spire(0.108, 0.24, 3, 8, 0.665, SLATE).rotateY(Math.PI / 8).translate(x, 0, z), cyl(0.0015, 0.007, 0.04, x, 0.915, z, GOLD, 4),
  B(0.013, 0.055, 0.012, x, 0.42, z + Math.sign(z) * 0.075, SLIT), B(0.013, 0.055, 0.012, x, 0.58, z + Math.sign(z) * 0.074, SLIT)];
export const keepGeo = merge(
  ...[0, 1, 2, 3].map(i => { const side = i % 2; return courses(side ? 0.5 : 0.56, 0, 0.5, 6, side ? 5 : 6, GREY, i + 2).translate(0, 0, side ? 0.28 : 0.25).rotateY(i * Math.PI / 2); }), B(0.55, 0.01, 0.49, 0, 0.498, 0, 0x8a857b),
  ...[0.34, 0.5].flatMap(y => [B(0.58, 0.018, 0.52, 0, y, 0, TRIM)]),
  ...[-0.15, -0.075, 0, 0.075, 0.15].flatMap(x => [1, -1].map(s => cut(B(0.045, 0.055, 0.04, x, 0.535, 0.24 * s, GREY[0]), m => m.y < -0.5))), ...[-0.12, -0.04, 0.04, 0.12].flatMap(z => [1, -1].map(s => cut(B(0.04, 0.055, 0.045, 0.27 * s, 0.535, z, GREY[2]), m => m.y < -0.5))),
  // 가운데 솟은 안채와 네모뿔 지붕
  ...[0, 1, 2, 3].map(i => courses(0.27, 0.5, 0.72, 3, 3, GREY, i + 9).translate(0, 0, 0.135).rotateY(i * Math.PI / 2)), B(0.3, 0.025, 0.3, 0, 0.725, 0, TRIM), spire(0.215, 0.24, 3, 4, 0.735, SLATE).rotateY(Math.PI / 4), ...flag(0, 0.95, 0.2, 0.13, RED),
  ...[0, 1, 2, 3].flatMap(i => [arch(0.022, 0.085, 0.01, TRIM), arch(0.014, 0.068, 0.014, 0x33496a).translate(0, 0.006, 0)].map(g => g.translate(0, 0.575, 0.136).rotateY(i * Math.PI / 2))),
  // 성문: 돌 아치 안으로 들어간 나무문과 쇠살문, 돌계단
  arch(0.088, 0.225, 0.045, TRIM).translate(0, 0, 0.252), arch(0.066, 0.195, 0.05, 0x3c2614).translate(0, 0, 0.253), ...[-0.044, -0.022, 0, 0.022, 0.044].map(x => B(0.006, 0.165, 0.006, x, 0.09, 0.281, 0x55555c)), ...[0.045, 0.09, 0.135].map(y => B(0.118, 0.006, 0.006, 0, y, 0.283, 0x55555c)), B(0.2, 0.02, 0.07, 0, 0.01, 0.3, 0x908c84),
  // 창과 깃발천
  ...[-0.155, 0.155].flatMap(x => [arch(0.027, 0.095, 0.012, TRIM).translate(x, 0.375, 0.253), arch(0.018, 0.078, 0.016, 0x33496a).translate(x, 0.381, 0.253), plate([[x - 0.028, 0.325], [x + 0.028, 0.325], [x + 0.028, 0.2], [x, 0.17], [x - 0.028, 0.2]], 'z', 0.259, 0.007, RED), plate([[x, 0.285], [x + 0.014, 0.262], [x, 0.236], [x - 0.014, 0.262]], 'z', 0.263, 0.005, GOLD), B(0.07, 0.008, 0.01, x, 0.328, 0.262, 0x5a4a3a)]),
  ...[1, -1].flatMap(s => [-0.1, 0.1].flatMap(z => [arch(0.024, 0.085, 0.012, TRIM), arch(0.016, 0.07, 0.016, 0x33496a).translate(0, 0.005, 0)].map(g => g.translate(0, 0.38, 0).rotateY(s * Math.PI / 2).translate(s * 0.283, 0, z)))),
  ...[[-0.26, -0.23], [0.26, -0.23], [-0.26, 0.23], [0.26, 0.23]].flatMap(([x, z]) => turret(x, z)),
);
// 성벽 한 변(바닥 0.15 묻힘): 양쪽 돌면, 위에 걷는 길과 지붕 얹은 총안
export const wallFor = (R: number) => merge(
  courses(R, -0.15, 0.4, 5, 6, GREY, 21).translate(0, 0, 0.05), courses(R, -0.15, 0.4, 5, 6, GREY, 22).translate(0, 0, 0.05).rotateY(Math.PI),
  cut(B(R, 0.03, 0.135, 0, 0.405, 0, TRIM), m => Math.abs(m.x) > 0.5), cut(B(R, 0.025, 0.118, 0, 0.1, 0, 0x908c84), m => Math.abs(m.x) > 0.5),
  ...[-0.45, -0.27, -0.09, 0.09, 0.27, 0.45].flatMap((x, i) => [1, -1].map(s => cut(post([[0.42, 0.045, 0.0135], [0.485, 0.045, 0.0135], [0.505, 0.05, 0.004]], 0.0005, GREY[i % 3]).translate(x, 0, s * 0.052), m => m.y < -0.5))),
  ...[-0.27, 0, 0.27].flatMap(x => [1, -1].flatMap(s => [B(0.032, 0.085, 0.01, x, 0.24, s * 0.051, TRIM), B(0.013, 0.065, 0.016, x, 0.24, s * 0.051, SLIT)])),
);

// ── 사막 ──
const SAND = [0xdcbd80, 0xd4b272, 0xe2c68c, 0xcba968];
// 피라미드: 돌단 여덟 층, 금빛 꼭대기, 기둥 달린 입구와 계단
export const pyramidGeo = (() => {
  const N = 8, W0 = 1.1, H = 0.75, out: G[] = [], w = (i: number) => W0 * (1 - i / N * 0.9);
  for (let i = 0; i < N; i++) {
    const y0 = H * 0.9 * i / N, y1 = H * 0.9 * (i + 1) / N, top = w(i) - 0.028, n = Math.max(2, 8 - i);
    for (let s = 0; s < 4; s++) out.push(courses(w(i), y0, y1, 1, n, SAND, i * 4 + s + 40, 0.014).rotateX(-0.012).translate(0, 0, w(i) / 2 - 0.002).rotateY(s * Math.PI / 2));
    out.push(cut(B(top, 0.012, top, 0, y1 - 0.0062, 0, 0xc4a263), n2 => n2.y < 0.5));
  }
  out.push(spire(0.115, 0.13, 1, 4, H * 0.9 - 0.002, GOLD).rotateY(Math.PI / 4));
  out.push(B(0.2, 0.17, 0.09, 0, 0.085, 0.51, 0xc9a765), B(0.24, 0.026, 0.12, 0, 0.18, 0.51, 0xe2c68c), B(0.1, 0.135, 0.012, 0, 0.0675, 0.554, 0x33261a), ...[-0.072, 0.072].map(x => cyl(0.014, 0.017, 0.165, x, 0.0825, 0.565, 0xe2c68c, 6)), plate([[0, 0.262], [0.055, 0.198], [-0.055, 0.198]], 'z', 0.55, 0.012, GOLD), ...[0, 1].map(i => B(0.2 + i * 0.05, 0.016, 0.03, 0, 0.022 - i * 0.012, 0.585 + i * 0.025, 0xcba968)));
  return merge(...out);
})();
// 스핑크스(+x 가 앞): 엎드린 사자 몸, 줄무늬 두건, 뻗은 앞발
export const sphinxGeo = (() => {
  const T = (n: THREE.Vector3) => n.y > 0.5 ? 0xe2c68c : n.y > -0.4 ? 0xd4b272 : 0xb8955a, BLUE = 0x3a6aa8;
  const hood = (rows: [number, number, number, number][]) => hull(rows.map(([y, w, d, x]) => [[x + d, y, -w], [x + d, y, w], [x - d, y, w * 0.86], [x - d, y, -w * 0.86]] as V3[]), (_n, i) => i % 2 ? GOLD : BLUE);
  return merge(
    B(1.0, 0.03, 0.5, 0, 0.015, 0, 0xc4a263), B(0.94, 0.03, 0.44, 0, 0.045, 0, 0xd0ae6c),
    body([[-0.44, 0.13, 0.06, 0.05, 0.07], [-0.36, 0.17, 0.11, 0.1, 0.11], [-0.2, 0.17, 0.115, 0.08, 0.11], [0.02, 0.17, 0.1, 0.075, 0.11], [0.16, 0.2, 0.105, 0.12, 0.14], [0.235, 0.2, 0.075, 0.09, 0.14]], 8, T),
    ...[1, -1].flatMap(s => [body([[-0.42, 0.1, 0.03, 0.03, 0.04], [-0.34, 0.13, 0.045, 0.08, 0.07], [-0.2, 0.11, 0.045, 0.06, 0.05], [-0.13, 0.08, 0.03, 0.03, 0.02]], 6, T).translate(0, 0, 0.105 * s), post([[0.06, 0.16, 0.035], [0.115, 0.155, 0.032], [0.13, 0.13, 0.02]], 0.01, T).translate(0.32, 0, 0.075 * s), post([[0.06, 0.035, 0.042], [0.11, 0.03, 0.038], [0.12, 0.02, 0.026]], 0.01, T).translate(0.47, 0, 0.075 * s)]),
    hood([[0.27, 0.13, 0.03, 0.18], [0.31, 0.128, 0.034, 0.18], [0.35, 0.124, 0.038, 0.182], [0.39, 0.115, 0.042, 0.184], [0.43, 0.1, 0.045, 0.186], [0.47, 0.082, 0.045, 0.188], [0.505, 0.055, 0.036, 0.186]]),
    post([[0.29, 0.03, 0.03, 0], [0.32, 0.048, 0.044, 0], [0.4, 0.052, 0.054, 0], [0.46, 0.045, 0.05, 0]], 0.014, 0xdcbd80).translate(0.21, 0, 0), B(0.014, 0.02, 0.1, 0.262, 0.462, 0, GOLD), plate([[0.262, 0.47], [0.285, 0.5], [0.275, 0.45]], 'z', 0, 0.016, GOLD),
    ...[1, -1].flatMap(s => [B(0.008, 0.012, 0.024, 0.262, 0.408, 0.022 * s, 0x2a2018), B(0.009, 0.005, 0.03, 0.263, 0.42, 0.022 * s, BLUE)]), B(0.02, 0.032, 0.014, 0.268, 0.388, 0, 0xc49f62), B(0.008, 0.006, 0.034, 0.262, 0.36, 0, 0x8a6238), post([[0.25, 0.01, 0.01], [0.325, 0.013, 0.014]], 0.004, BLUE).translate(0.255, 0, 0),
    rod([-0.42, 0.12, 0.05], [-0.33, 0.08, 0.17], 0.014, 0xcba968, 5), rod([-0.33, 0.08, 0.17], [-0.18, 0.075, 0.18], 0.012, 0xcba968, 5));
})();
// 오벨리스크: 위로 갈수록 가는 돌기둥, 네 면에 새긴 무늬
export const obeliskGeo = merge(
  B(0.2, 0.03, 0.2, 0, 0.015, 0, 0xc4a263), B(0.15, 0.03, 0.15, 0, 0.045, 0, 0xd0ae6c), post([[0.06, 0.056, 0.056], [0.28, 0.049, 0.049], [0.5, 0.042, 0.042], [0.74, 0.034, 0.034]], 0.0005, (_n, i) => SAND[i % 3]), spire(0.05, 0.085, 1, 4, 0.739, GOLD).rotateY(Math.PI / 4),
  ...[0, 1, 2, 3].flatMap(i => [[0.18, 0.02, 0.02], [0.26, 0.03, 0.008], [0.33, 0.012, 0.03], [0.41, 0.026, 0.012], [0.49, 0.014, 0.022], [0.57, 0.024, 0.008]].map(([y, w, h]) => B(w, h, 0.006, 0, y, 0.0555 - (y - 0.06) * 0.032, 0x94713c).rotateY(i * Math.PI / 2))));

// ── 등대: 붉고 흰 띠, 돌 기단과 문, 난간 두른 등실. 불빛은 따로 붙인다 ──
export const lighthouseGeo = (() => {
  const S = 10, bands: [number, number][] = [[0.12, 0.275], [0.4, 0.252], [0.4, 0.252], [0.66, 0.234], [0.66, 0.234], [0.92, 0.217], [0.92, 0.217], [1.18, 0.2], [1.18, 0.2], [1.36, 0.19], [1.4, 0.23]];
  const ring = (r: number, y: number) => Array.from({ length: S }, (_, i) => { const a = i / S * Math.PI * 2, b = (i + 1) / S * Math.PI * 2; return rod([Math.cos(a) * r, y, Math.sin(a) * r], [Math.cos(b) * r, y, Math.sin(b) * r], 0.007, 0x2e2e34); });
  const rock = (x: number, z: number, r: number, h: number, s: number, y = -0.35) => boulder(s, 0x7d776e).scale(r, h, r).translate(x, y, z);
  return merge(
    rock(0, 0, 0.56, 0.52, 3), rock(0.38, 0.22, 0.3, 0.36, 5), rock(-0.36, 0.26, 0.32, 0.3, 7), rock(-0.22, -0.38, 0.32, 0.38, 9), rock(0.3, -0.34, 0.26, 0.28, 11),
    drum([[-0.06, 0.32], [0.09, 0.31], [0.12, 0.29]], S, mason(GREY)), drum(bands, S, (_n, i) => i >= 9 ? 0xe8e4da : (i >> 1) % 2 ? 0xc0322a : 0xf2eee6),
    arch(0.066, 0.2, 0.03, TRIM).translate(0, 0.1, 0.268), arch(0.048, 0.17, 0.036, 0x6b3f22).translate(0, 0.1, 0.27), cyl(0.006, 0.006, 0.012, 0.028, 0.18, 0.292, GOLD, 5), ...[0, 1, 2].map(i => B(0.17, 0.04, 0.05, 0, 0.08 - i * 0.04, 0.32 + i * 0.045, 0x9a968e)),
    ...[[0, 0.52, 0.243], [1.9, 0.78, 0.2275], [0, 1.04, 0.2095], [3.8, 0.6, 0.2375], [-1.6, 1.0, 0.212]].flatMap(([a, y, r]) => [arch(0.036, 0.1, 0.014, 0xffffff), arch(0.024, 0.08, 0.02, 0x3d5a78).translate(0, 0.008, 0)].map(g => g.translate(0, y - 0.05, r * 0.955).rotateY(Math.round(a / (Math.PI / 5)) * Math.PI / 5))),
    drum([[1.4, 0.26], [1.435, 0.29], [1.455, 0.29]], S, 0x3a3a42), ...ring(0.275, 1.56), ...ring(0.275, 1.505), ...Array.from({ length: S }, (_, i) => { const a = i / S * Math.PI * 2; return B(0.011, 0.11, 0.011, Math.cos(a) * 0.275, 1.505, Math.sin(a) * 0.275, 0x2e2e34); }),
    drum([[1.455, 0.16], [1.49, 0.16]], S, 0xe8e4da), ...Array.from({ length: S }, (_, i) => { const a = i / S * Math.PI * 2; return B(0.012, 0.2, 0.012, Math.cos(a) * 0.148, 1.58, Math.sin(a) * 0.148, 0x3a3a42); }),
    drum([[1.67, 0.19], [1.69, 0.195], [1.77, 0.155], [1.85, 0.09], [1.89, 0.035]], S, (n) => n.y > 0.75 ? 0xd2443a : 0xc0322a), drum([[1.885, 0.028], [1.92, 0.034], [1.95, 0.014]], 6, GOLD), cyl(0.003, 0.005, 0.12, 0, 2.0, 0, 0x3a3a42, 4));
})();

// ── 초원: 풍차. 날개 축은 (0, 0.625, 0.167) ──
export const windmillBody = merge(
  drum([[0, 0.19], [0.1, 0.18]], 8, mason(GREY)), drum([[0.1, 0.168], [0.3, 0.147], [0.55, 0.118]], 8, (_n, i, k) => (i + k) % 5 ? 0xf2ead8 : 0xe4d8c0),
  drum([[0.27, 0.19], [0.285, 0.205], [0.3, 0.205]], 8, 0x8a6038), ...Array.from({ length: 8 }, (_, i) => { const a = i / 8 * Math.PI * 2 + Math.PI / 8, b = a + Math.PI / 4; return [B(0.009, 0.06, 0.009, Math.cos(a) * 0.195, 0.33, Math.sin(a) * 0.195, 0x6b4a2b), rod([Math.cos(a) * 0.195, 0.358, Math.sin(a) * 0.195], [Math.cos(b) * 0.195, 0.358, Math.sin(b) * 0.195], 0.005, 0x6b4a2b)]; }).flat(),
  drum([[0.545, 0.13], [0.575, 0.137], [0.63, 0.125], [0.7, 0.085], [0.75, 0.02]], 8, (n) => n.y > 0.7 ? 0x9a5638 : 0x8a4a32), cyl(0.014, 0.014, 0.12, 0, 0, 0, 0x5a3c22, 6).rotateX(Math.PI / 2).translate(0, 0.625, 0.12),
  arch(0.05, 0.15, 0.03, 0xc4bfb4).translate(0, 0, 0.166), arch(0.036, 0.13, 0.036, 0x6b4a2b).translate(0, 0, 0.168), ...[0, 2, 4, 6].flatMap(i => [arch(0.026, 0.072, 0.012, 0x6b4a2b), arch(0.018, 0.058, 0.016, 0x3d5a78).translate(0, 0.006, 0)].map(g => g.translate(0, 0.42, 0.123).rotateY(i * Math.PI / 4))));
export const bladesGeo = merge(drum([[-0.02, 0.026], [0.015, 0.03], [0.03, 0.012]], 6, 0x5a3c22).rotateX(Math.PI / 2), ...[0, 1, 2, 3].flatMap(i => [
  B(0.012, 0.37, 0.012, 0, 0.19, 0.004, 0x6b4a2b), B(0.006, 0.3, 0.006, 0.078, 0.215, 0.004, 0x7a5432), ...[0.075, 0.135, 0.195, 0.255, 0.315, 0.363].map(y => B(0.09, 0.006, 0.006, 0.036, y, 0.006, 0x7a5432)),
  hull([[[0.006, 0.08, 0], [0.076, 0.08, 0.014], [0.076, 0.08, 0.017], [0.006, 0.08, 0.004]], [[0.006, 0.22, 0], [0.076, 0.22, 0.02], [0.076, 0.22, 0.023], [0.006, 0.22, 0.004]], [[0.006, 0.36, 0], [0.076, 0.36, 0.014], [0.076, 0.36, 0.017], [0.006, 0.36, 0.004]]], 0xf4ecd8)].map(g => g.rotateZ(i * Math.PI / 2))));

// ── 야영장 천막(+z 가 입구): 처진 천, 걷어 올린 문, 꼭대기로 나온 막대 ──
export const tentGeo = (() => {
  const C = (n: THREE.Vector3, i: number) => i === 0 ? 0x9a5a2a : n.y > 0.55 ? 0xd68a48 : 0xc07a3e, sq = (y: number, r: number): V3[] => [[r, y, r], [-r, y, r], [-r, y, -r], [r, y, -r]];
  const poles: V3[] = [[0.27, 0, 0.27], [-0.27, 0, 0.27], [-0.27, 0, -0.27], [0.27, 0, -0.27]];
  return merge(cut(hull([sq(0, 0.297), sq(0.05, 0.262), sq(0.2, 0.158), sq(0.36, 0.068), sq(0.48, 0.022)], C), n => n.y < -0.9),
    ...poles.map(([x, , z]) => rod([x * 1.08, 0, z * 1.08], [-x * 0.22, 0.6, -z * 0.22], 0.0105, 0x6b4a2b, 5)),
    // 입구: 어두운 안쪽, 양옆으로 젖힌 천
    plate([[-0.1, 0], [0.1, 0], [0.016, 0.27], [-0.016, 0.27]], 'z', 0, 0.012, 0x2e1c10).rotateX(-0.61).translate(0, 0.006, 0.29),
    ...[1, -1].map(s => hull([[[0.1 * s, 0, 0.292], [0.17 * s, 0, 0.35], [0.178 * s, 0, 0.342], [0.11 * s, 0, 0.284]], [[0.055 * s, 0.14, 0.196], [0.1 * s, 0.13, 0.235], [0.106 * s, 0.13, 0.228], [0.062 * s, 0.14, 0.19]], [[0.012 * s, 0.275, 0.108], [0.022 * s, 0.27, 0.112], [0.024 * s, 0.27, 0.106], [0.014 * s, 0.275, 0.102]]], 0xe0a060)),
    ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].flatMap(([sx, sz]) => [rod([sx * 0.17, 0.2, sz * 0.17], [sx * 0.42, 0.01, sz * 0.42], 0.003, 0xd8c8a0, 3), B(0.014, 0.04, 0.014, sx * 0.42, 0.012, sz * 0.42, 0x6b4a2b)]));
})();

// ── 눈 쌓인 통나무집(+z 가 앞). 창은 따로 빛난다 ──
export function lodge(roof: number, wall: number, o: { w: number; d: number; h: number; ridge: number; seed: number }) {
  const { w, d, h, ridge } = o, logs = 5, lh = (h - 0.05) / logs, dark = mixC(wall, 0, 0.18), SNOW = 0xf4f7fb, half = d / 2 + 0.055, fall = ridge - h + 0.045, tilt = Math.atan2(half, fall), L = Math.hypot(half, fall);
  const log = (len: number, r: number, c: number) => paint(new THREE.CylinderGeometry(r, r, len, 6).rotateZ(Math.PI / 2), c);
  return merge(
    B(w + 0.06, 0.06, d + 0.06, 0, 0.03, 0, 0x8a8a80), B(w - 0.03, h, d - 0.03, 0, h / 2 + 0.02, 0, dark),
    ...Array.from({ length: logs }, (_, i) => [...[1, -1].map(s => log(w + 0.05, lh * 0.56, i % 2 ? wall : mixC(wall, 0xffffff, 0.08)).translate(0, 0.06 + lh * (i + 0.5), s * d / 2)), ...[1, -1].map(s => log(d + 0.05, lh * 0.56, i % 2 ? mixC(wall, 0xffffff, 0.08) : wall).rotateY(Math.PI / 2).translate(s * w / 2, 0.06 + lh * (i + 0.5) + lh * 0.4, 0))]).flat(),
    ...[1, -1].map(s => plate([[-d / 2, h], [d / 2, h], [0, ridge - 0.02]], 'x', s * (w / 2 - 0.02), 0.03, wall)), ...[1, -1].map(s => B(0.036, 0.036, 0.036, s * (w / 2 + 0.004), h + (ridge - h) * 0.42, 0, 0x5a3022)),
    gable({ len: w + 0.1, ridge, fall, half, rows: 4, cols: 7, color: roof, trim: 0x5a3022, seed: o.seed }),
    // 용마루를 덮은 눈: 아래 끝이 들쭉날쭉하다
    ...[1, -1].map(s => plate([[-(w + 0.12) / 2, 0], [(w + 0.12) / 2, 0], ...[0.5, 0.3, 0.1, -0.1, -0.3, -0.5].map((k, i) => [k * (w + 0.12), -L * [0.5, 0.36, 0.56, 0.4, 0.6, 0.44][(i + o.seed) % 6]] as [number, number])], 'z', s * 0.036, 0.022, SNOW).rotateX(-s * tilt).translate(0, ridge + 0.004, 0)),
    B(w + 0.13, 0.03, 0.07, 0, ridge + 0.022, 0, SNOW),
    B(0.08, 0.24, 0.08, w * 0.27, ridge - 0.06, -d * 0.2, 0x9a5040), B(0.1, 0.03, 0.1, w * 0.27, ridge + 0.07, -d * 0.2, SNOW));
}

// ── 야자수: 마디진 휜 줄기, 가운데가 접힌 긴 잎, 열매 ──
export const palmGeo = (() => {
  const parts: G[] = []; let x = 0, y = 0;
  for (let i = 0; i < 6; i++) { const r = 0.046 - i * 0.0042; parts.push(paint(new THREE.CylinderGeometry(r * 1.02, r * 0.8, 0.155, 6, 1, true).rotateZ(-0.05 - i * 0.04).translate(x, y + 0.065, 0), i % 2 ? 0x94724a : 0x7a5c3a)); x += 0.013 + i * 0.006; y += 0.125; }
  for (let k = 0; k < 9; k++) {
    // 잎: 등줄기는 밝고 양쪽으로 접혀 내려온다. 위 줄은 덜 처지고 아래 줄은 더 처진다
    const low = k % 3 === 0, a = k / 9 * Math.PI * 2 + (low ? 0.2 : 0), len = low ? 0.4 : 0.46, up = low ? 0.02 : 0.085, drop = low ? 0.26 : 0.2, c = k % 2 ? 0x3a9a3e : 0x2f8a34;
    const at = (t: number): V3 => [0.02 + len * t * (1 - 0.12 * t), up * Math.sin(t * 2.2) - drop * t * t * t, 0], W = [0.012, 0.05, 0.057, 0.038, 0.002];
    parts.push(hull([0, 0.25, 0.5, 0.78, 1].map((t, i) => { const [px, py] = at(t); return [[px, py + 0.012, 0], [px + 0.03 * t, py - W[i] * 0.5, W[i]], [px, py - 0.004, 0], [px + 0.03 * t, py - W[i] * 0.5, -W[i]]] as V3[]; }), (n, i) => n.y > 0 ? (i > 1 ? mixC(c, 0xd8f080, 0.2) : c) : mixC(c, 0, 0.25)).rotateY(a).translate(x, y + 0.01, 0));
  }
  for (let k = 0; k < 3; k++) parts.push(paint(new THREE.IcosahedronGeometry(0.032, 0).translate(x + Math.cos(k * 2.1 + 0.5) * 0.045, y - 0.035, Math.sin(k * 2.1 + 0.5) * 0.045), k ? 0x6a4a24 : 0x7f5a2e));
  return merge(...parts);
})();

// ── 바위, 덤불, 눈집 ──
// 바위(반지름 1쯤, 가운데가 원점): 칠각 덩어리. 윗면은 평평하게 깎였다
export function boulder(seed: number, c: number) {
  const rnd = rng(seed * 31 + 1), n = 7, w = Array.from({ length: n }, () => 0.8 + rnd() * 0.38), a0 = rnd() * 6, tx = (rnd() - 0.5) * 0.35, tz = (rnd() - 0.5) * 0.35;
  const ring = (y: number, r: number, tw: number, k0: number): V3[] => Array.from({ length: n }, (_, k) => { const a = a0 + (k + tw) / n * Math.PI * 2, q = r * w[k]; return [Math.cos(a) * q + tx * k0, y + (w[(k + 2) % n] - 1) * 0.5 * k0, Math.sin(a) * q + tz * k0]; });
  return cut(hull([ring(-0.5, 0.95, 0, 0), ring(0.12, 1.05, 0.2, 0.2), ring(0.62, 0.74, 0.5, 0.8), ring(0.86, 0.34, 0.6, 1)], m => m.y > 0.6 ? mixC(c, 0xffffff, 0.22) : m.y > 0.1 ? c : mixC(c, 0, 0.14)), m => m.y < -0.9);
}
export const rockGeo = merge(boulder(4, 0xffffff), boulder(9, 0xe8e8e8).scale(0.48, 0.5, 0.48).translate(0.95, -0.28, 0.5));   // 색은 놓을 때 정한다
// 덤불: 나무와 같은 잎 덩이 셋, 드문드문 꽃눈
export const bushGeo = merge(
  ...([[0, 0.028, 0, 0.09, 0.11, 2], [0.085, 0.018, 0.03, 0.062, 0.075, 6], [-0.068, 0.016, -0.045, 0.058, 0.07, 8]] as const).map(([x, y, z, r, h, s], i) => clump(x, y, z, r, h, s, i === 1 ? [0x7cbc50, 0x589f40, 0x3a7a32] : [0x67aa46, 0x468a38, 0x336c2c])),
  ...[[0.035, 0.08, 0.03], [0.1, 0.05, 0.05], [-0.06, 0.047, -0.02], [-0.03, 0.078, -0.03]].map(([x, y, z]) => B(0.012, 0.012, 0.012, x, y, z, 0xf2e6a0)));
// 눈집: 눈 벽돌을 둥글게 쌓고, 앞(+z)으로 낮은 굴을 냈다
export const iglooGeo = (() => {
  const SNOW = [0xf4f7fb, 0xe4ebf2, 0xeef3f8, 0xd8e2ec], dome = (R: number, rows: number, n: number, seed: number) => drum(Array.from({ length: rows + 1 }, (_, i) => { const a = i / rows * Math.PI / 2 * 0.97; return [Math.sin(a) * R, Math.cos(a) * R] as [number, number]; }), n, mason(SNOW, seed));
  const vault = (z0: number, z1: number, r: number, c: Col) => hull([z0, z1].map(z => [[-1, 0], [-0.92, 0.55], [-0.5, 0.95], [0, 1.08], [0.5, 0.95], [0.92, 0.55], [1, 0]].map(([x, y]) => [x * r, y * r, z] as V3)), c);
  return merge(cut(dome(0.34, 5, 12, 1), n => n.y < -0.9), vault(0.24, 0.36, 0.125, 0xe4ebf2), vault(0.36, 0.46, 0.13, 0xf4f7fb), vault(0.452, 0.466, 0.09, 0x2a3442), B(0.3, 0.02, 0.06, 0, 0.008, 0.5, 0xe4ebf2));
})();
