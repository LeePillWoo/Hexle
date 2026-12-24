// 집: 문이 +z. 돌 기초, 두께 있는 처마와 어긋난 기와, 박공벽, 깊은 창. 피해 입은 모습(그을림·고치는 중)과 진흙·비계도 여기서 만든다.
// 벽 크기(0.44 × 0.36)와 창 자리, 용마루 높이(0.80)는 밤 창문 불빛·지붕에 오른 주민·불꽃 자리와 맞물려 있으니 바꾸지 않는다
import * as THREE from 'three';
import { rng } from '../core/noise';
import { lumpy, merge, paint } from './models';
import { cut, withShade, hull, slab, type V3 } from './shape';

export const TALL = 0.14;   // 2층 집이 단층보다 높은 만큼
export type HouseLook = { roof: number; wall: number; shutter: number; timber: boolean; tall: boolean; form: 0 | 1 | 2; seed: number };   // form: 0 곧은 집, 1 뒤채가 붙은 ㅜ자 집, 2 지붕창(단층)·덧간(2층)
export type HouseState = 'whole' | 'burnt' | 'patched';
const B = (w: number, h: number, d: number, x: number, y: number, z: number, c: number) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c);
const mix = (a: number, b: number, k: number) => new THREE.Color(a).lerp(new THREE.Color(b), k).getHex();
const SOOT = 0x2b2523, BEAM = 0x5a3a22, STONE = [0x8f8a80, 0x9c968a, 0x7f7a70, 0xa8a294], PLANK = [0xd2a56a, 0xc4955a, 0xdeb67c];
const FALL = 0.465, HALF = 0.268, LEN = Math.hypot(FALL, HALF), TILT = Math.atan2(HALF, FALL);   // 지붕 비탈: 높이, 반폭, 길이, 기울기

// 비탈 위 네모: 용마루에서 u 만큼 내려온 곳부터 길이 len, 두께 th, 바깥으로 off. side 는 앞(+1)·뒤(-1)
const onRoof = (w: number, len: number, th: number, x: number, u: number, off: number, ridge: number, side: number, c: number, lift = 0) =>
  paint(new THREE.BoxGeometry(w, len, th).rotateX(-side * lift).translate(0, -(u + len / 2), side * off).rotateX(-side * TILT).translate(x, ridge, 0), c);

// 기와: 보이는 겉면과 아래 끝만 남긴다
const tile = (g: THREE.BufferGeometry, side: number) => cut(g, n => n.z * side < 0.3 && !(n.y < -0.5));

export function houseGeo(o: HouseLook, state: HouseState = 'whole') {
  const rnd = rng(o.seed * 131 + 7), burnt = state === 'burnt', hurt = state !== 'whole', H = o.tall ? TALL : 0, wh = 0.28 + H, ridge = 0.8 + H;
  const char = (c: number, k: number) => hurt ? mix(c, SOOT, burnt ? k : k * 0.2) : c;
  const wall = char(o.wall, 0.5), beam = char(BEAM, 0.7), roof = char(o.roof, 0.93), dark = mix(roof, 0x000000, burnt ? 0.3 : 0.09), light = new THREE.Color(roof).multiplyScalar(1.09).getHex();
  const parts: THREE.BufferGeometry[] = [];
  // 돌 기초: 크기가 조금씩 다른 돌
  parts.push(B(0.46, 0.05, 0.38, 0, 0.025, 0, 0x7a756c));
  for (const s of [-1, 1]) {
    let x = -0.24; while (x < 0.2) { const w = 0.055 + rnd() * 0.045; if (s < 0 || Math.abs(x + w / 2) > 0.075) parts.push(B(w - 0.006, 0.05 + rnd() * 0.022, 0.03, x + w / 2, 0.03, s * 0.187, STONE[Math.floor(rnd() * 4)])); x += w; }
    let z = -0.19; while (z < 0.15) { const d = 0.06 + rnd() * 0.05; parts.push(B(0.03, 0.05 + rnd() * 0.022, d - 0.006, s * 0.227, 0.03, z + d / 2, STONE[Math.floor(rnd() * 4)])); z += d; }
  }
  // 벽: 박공까지 한 덩어리 (지붕 속까지 차 있다)
  const eave = ridge - FALL * (0.18 / HALF) - 0.012;
  parts.push(slab([[-0.18, 0.05], [0.18, 0.05], [0.18, eave], [0, ridge - 0.03], [-0.18, eave]], -0.22, 0.22, wall));
  // 뼈대: 목조면 기둥·들보·가새, 회벽이면 귀돌
  const floor2 = 0.06 + wh;
  if (o.timber) {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push(B(0.03, eave - 0.05, 0.03, sx * 0.212, (eave + 0.05) / 2, sz * 0.172, beam));
    for (const y of o.tall ? [0.285, floor2] : [floor2]) { for (const s of [-1, 1]) parts.push(B(0.45, 0.022, 0.014, 0, y, s * 0.183, beam), B(0.014, 0.022, 0.36, s * 0.223, y, 0, beam)); }
    for (const s of [-1, 1]) {
      parts.push(B(0.014, 0.022, 0.24, s * 0.223, floor2 + 0.13, 0, beam), B(0.014, ridge - floor2 - 0.08, 0.02, s * 0.223, (ridge + floor2 - 0.04) / 2, 0, beam));
      for (const z of [-1, 1]) parts.push(B(0.012, 0.21, 0.018, 0, 0, 0, beam).rotateX(z * 0.55).translate(-0.223, 0.17, z * 0.1));
    }
  } else for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (let i = 0; i * 0.06 + 0.09 < eave; i++) {
    const long = i % 2 === 0; parts.push(B(long ? 0.055 : 0.034, 0.05, long ? 0.034 : 0.055, sx * (long ? 0.201 : 0.2115), 0.09 + i * 0.06, sz * (long ? 0.1715 : 0.161), char(i % 3 ? 0xbdb5a4 : 0xa9a192, 0.4)));
  }
  // 창: 어두운 유리, 도드라진 창틀과 살, 턱, 비스듬히 열린 덧창
  const glass = burnt ? 0x15110f : 0x3d5a78, frame = char(0xf4f0e6, 0.75), shut = char(o.shutter, 0.6);
  const win = (x: number, y: number, z: number, side: number, axis: 'x' | 'z' = 'z') => {
    const g = merge(B(0.082, 0.086, 0.012, 0, 0, 0, glass), ...[-1, 1].flatMap(s => [B(0.012, 0.1, 0.018, s * 0.044, 0, 0.003 * side, frame), B(0.1, 0.012, 0.018, 0, s * 0.046, 0.003 * side, frame),
      ...(burnt && (x > 0) === (s > 0) ? [] : [B(0.036, 0.094, 0.009, 0, 0, 0, shut).rotateY(-s * side * 0.28).translate(s * 0.066, 0, 0.0085 * side)])]),
      ...(burnt ? [] : [B(0.007, 0.082, 0.008, 0, 0, 0.004 * side, frame), B(0.082, 0.007, 0.008, 0, 0.004, 0.004 * side, frame)]), B(0.112, 0.013, 0.034, 0, -0.056, 0.008 * side, char(0xd8cfbc, 0.6)),
      ...(hurt ? [hull([[[-0.04, 0.05, 0.004 * side], [0.04, 0.05, 0.004 * side], [0, 0.05, 0.009 * side]], [[-0.03, 0.12, -0.002 * side], [0.035, 0.105, -0.002 * side], [0, 0.11, 0.003 * side]]] as V3[][], mix(wall, SOOT, burnt ? 0.85 : 0.35))] : []));   // 창 위로 그을음
    if (axis === 'x') g.rotateY(Math.PI / 2);
    return g.translate(x, y, z);
  };
  const back = o.form === 1 ? [] : [-0.1, 0.1];
  parts.push(...[-0.14, 0.14].map(x => win(x, 0.21, 0.183, 1)), ...back.map(x => win(x, 0.21, -0.183, -1)), win(0.223, 0.21, 0, 1, 'x'));
  if (o.tall) parts.push(...[-0.14, 0, 0.14].map(x => win(x, 0.35, 0.183, 1)), win(0, 0.35, -0.183, -1));
  parts.push(paint(new THREE.CylinderGeometry(0.036, 0.036, 0.012, 8).rotateZ(Math.PI / 2).translate(0.222, ridge - 0.2, 0), frame), paint(new THREE.CylinderGeometry(0.026, 0.026, 0.016, 8).rotateZ(Math.PI / 2).translate(0.2225, ridge - 0.2, 0), glass));
  // 문: 주민이 드나들 높이. 널문, 굵은 문틀, 비를 가리는 처마, 디딤돌
  const door = char(0x8a5c38, 0.6);
  parts.push(B(0.018, 0.21, 0.024, -0.058, 0.15, 0.187, beam), B(0.018, 0.21, 0.024, 0.058, 0.15, 0.187, beam), B(0.14, 0.022, 0.028, 0, 0.262, 0.188, beam),
    ...[-1, 0, 1].map(i => B(0.031, 0.2, 0.014, i * 0.0325, 0.152, 0.184, i ? door : mix(door, 0x000000, 0.14))), ...[0.1, 0.205].map(y => B(0.096, 0.011, 0.006, 0, y, 0.1925, 0x4a4a4e)), B(0.011, 0.02, 0.012, 0.034, 0.15, 0.196, 0xd8b850),
    ...[0, 1, 2, 3, 4].map(i => B(0.041, 0.014, 0.1, -0.082 + i * 0.041, 0, 0, i % 2 ? roof : light).rotateX(0.42).translate(0, 0.298, 0.222)), ...[-1, 1].map(s => B(0.01, 0.06, 0.01, 0, 0, 0, beam).rotateX(-0.75).translate(s * 0.078, 0.275, 0.208)),
    B(0.17, 0.022, 0.07, 0.004, 0.011, 0.234, 0x9a958a), B(0.12, 0.03, 0.036, 0, 0.034, 0.212, 0xa8a294));
  // 지붕: 두꺼운 널 위에 기와 다섯 줄. 줄마다 아래 끝이 들려 층이 지고, 장마다 길이가 어긋난다
  const holed = (x: number, u: number, s: number, k = 1) => hurt && s > 0 && Math.hypot((x - 0.05) / 0.15, (u - 0.2) / 0.14) < k + 0.25 * Math.sin(x * 40 + u * 25);
  const ROWS = 5, COLS = 7, tw = 0.55 / COLS;
  for (const s of [-1, 1]) {
    const deck = mix(roof, 0x000000, 0.4);
    parts.push(onRoof(0.548, LEN + 0.004, 0.02, 0, 0, 0, ridge, s, deck));
    for (let r = 0; r < ROWS; r++) for (let k = 0; k < COLS; k++) {
      const x = -0.275 + (k + 0.5) * tw, u = 0.012 + r * (LEN - 0.012) / ROWS, j = rnd(), c = j < 0.2 ? dark : j > 0.86 ? light : roof;
      if (holed(x, u + 0.05, s)) continue;
      parts.push(tile(onRoof(tw - 0.0015, LEN / ROWS + 0.012 + (rnd() - 0.4) * 0.018, 0.017, x, u, 0.017, ridge, s, burnt && s > 0 && holed(x, u + 0.05, 1, 1.75) ? 0x1c1716 : c, 0.09), s));
    }
    for (const sx of [-1, 1]) parts.push(onRoof(0.018, LEN + 0.012, 0.042, sx * 0.277, 0.002, 0.012, ridge, s, char(o.timber ? BEAM : 0xe8e0d0, 0.65)));   // 박공널
  }
  parts.push(paint(new THREE.BoxGeometry(0.58, 0.036, 0.036).rotateX(Math.PI / 4).translate(0, ridge + 0.018, 0), dark));
  if (burnt) {   // 구멍: 검게 탄 속과 드러난 서까래, 하나는 부러졌다
    parts.push(onRoof(0.31, 0.33, 0.006, 0.045, 0.045, 0.0085, ridge, 1, 0x0f0c0b), ...[-0.06, 0.03, 0.12].map((x, i) => onRoof(0.016, i === 1 ? 0.15 : 0.32, 0.018, x, 0.04, 0.018 + i * 0.002, ridge, 1, 0x3a2a20)),
      onRoof(0.27, 0.014, 0.014, 0.035, 0.19, 0.025, ridge, 1, 0x3a2a20), paint(new THREE.BoxGeometry(0.014, 0.16, 0.014).rotateX(0.5).rotateZ(0.5).translate(0.06, ridge - 0.12, 0.14), 0x2a1e18));
  } else if (state === 'patched') {   // 새 널빤지를 어긋나게 덧대고, 한 장은 아직 비었다
    parts.push(onRoof(0.3, 0.32, 0.006, 0.04, 0.05, 0.0085, ridge, 1, 0x3a2a20));
    for (let i = 0; i < 5; i++) parts.push(onRoof(0.046, 0.3 + rnd() * 0.05, 0.014, -0.075 + i * 0.053 + (i > 2 ? 0.012 : 0), 0.045 + rnd() * 0.025, 0.02 + (i % 2) * 0.006, ridge, 1, PLANK[i % 3]).translate(0, 0, 0));
    parts.push(onRoof(0.3, 0.028, 0.014, 0.035, 0.14, 0.034, ridge, 1, PLANK[1]));
  }
  if (hurt) {   // 벽 위쪽 그을음: 처마 밑에서 들쭉날쭉 내려온다. 고치는 동안에는 옅게 남는다
    const jag = rng(o.seed + 40), soot = mix(wall, SOOT, burnt ? 0.86 : 0.3);
    for (const s of [-1, 1]) { let a = 0.05 + jag() * 0.05; for (let i = 0; i < 8; i++) { const b = 0.03 + jag() * 0.1, x0 = -0.218 + i * 0.0545, x1 = x0 + 0.0545; parts.push(hull([0.1795, 0.1825].map(z => [[x0, eave, s * z], [x1, eave, s * z], [x1, eave - b, s * z], [x0, eave - a, s * z]] as V3[]), soot)); a = b; } }
    for (const s of [-1, 1]) parts.push(hull([0.2195, 0.2215].map(x => [[s * x, ridge - 0.035, 0], [s * x, eave, 0.178], [s * x, eave - 0.05, 0.12], [s * x, eave - 0.01, 0.05], [s * x, eave - 0.07, -0.02], [s * x, eave - 0.02, -0.1], [s * x, eave, -0.178]] as V3[]), soot));
    // 창가 화분: 까맣게 탄 상자와 꺾인 줄기. 고치기 시작하면 빈 흙에 새싹만 있다
    for (const x of [-0.14, 0.14]) parts.push(B(0.1, 0.025, 0.03, x, 0.148, 0.215, burnt ? 0x2e2420 : 0x6e4e32), ...[-0.03, 0, 0.03].map((d, i) => B(0.004, burnt ? 0.022 : 0.012, 0.004, 0, 0.008, 0, burnt ? 0x3a2c22 : 0x6a9a4a).rotateZ((i - 1) * 0.7).rotateX(burnt ? 0.6 : 0).translate(x + d, 0.16, 0.215)));
  }
  // 굴뚝: 돌을 쌓고 갓을 씌웠다
  const cy = ridge - 0.17;
  for (let i = 0; i < 4; i++) parts.push(B(0.078 - (i % 2) * 0.008, 0.052, 0.078 - (i % 2) * 0.008, 0.13, cy - 0.02 + i * 0.05, -0.07, char([0xb8a890, 0xa89880][i % 2], 0.6)));
  parts.push(B(0.1, 0.022, 0.1, 0.13, cy + 0.163, -0.07, char(0x8a8074, 0.6)), paint(new THREE.CylinderGeometry(0.02, 0.026, 0.035, 6).translate(0.13, cy + 0.19, -0.07), 0x9a5a40));
  if (o.form === 1) {   // 뒤채: 낮은 박공이 뒤로 뻗는다
    const e = 0.235, top = 0.4;
    parts.push(slab([[-0.115, 0.03], [0.115, 0.03], [0.115, e], [0, top - 0.02], [-0.115, e]], 0.16, 0.335, wall).rotateY(Math.PI / 2).translate(-0.05, 0, 0),
      ...[-1, 1].flatMap(s => [0, 1, 2, 3].map(i => { const d = (i + 0.5) * 0.05; return paint(new THREE.BoxGeometry(0.058, 0.02, 0.2 + (i % 2) * 0.008).rotateZ(-s * 0.87).translate(-0.05 + s * (d * 0.62 + 0.004), top - d * 0.785 + 0.006, -0.257), i % 3 === 1 ? dark : roof); })), B(0.03, 0.024, 0.212, -0.05, top + 0.008, -0.257, dark),
      B(0.066, 0.13, 0.012, -0.05, 0.105, -0.336, door), B(0.084, 0.014, 0.018, -0.05, 0.177, -0.337, beam));
  } else if (o.form === 2 && !o.tall) {   // 지붕창
    if (!hurt) parts.push(slab([[0.03, 0.5], [0.205, 0.5], [0.205, 0.585], [0.03, 0.585]], -0.045, 0.045, wall), B(0.05, 0.052, 0.012, 0, 0.55, 0.205, glass), ...[-1, 1].map(s => B(0.01, 0.07, 0.016, s * 0.03, 0.55, 0.207, frame)), B(0.072, 0.01, 0.018, 0, 0.518, 0.208, frame),
      ...[-1, 1].map(s => B(0.078, 0.018, 0.2, 0, 0, 0, s > 0 ? roof : light).rotateZ(-s * 0.7).translate(s * 0.028, 0.605, 0.135)));
  } else if (o.form === 2) {   // 옆 덧간: 한쪽으로 기운 지붕 (굴뚝 반대쪽)
    parts.push(hull([-0.13, 0.13].map(z => [[-0.215, 0.03, z], [-0.32, 0.03, z], [-0.32, 0.2, z], [-0.215, 0.3, z]] as V3[]), wall),
      ...[0, 1, 2, 3].map(i => paint(new THREE.BoxGeometry(0.165, 0.018, 0.072).rotateZ(0.72).translate(-0.272, 0.262, -0.111 + i * 0.074), i % 2 ? dark : roof)), B(0.012, 0.13, 0.07, -0.322, 0.1, 0.02, door));
  }
  // 벽에 붙은 얇은 장식(창틀·돌·들보)은 바깥과 위를 보는 면만 남긴다
  const thin = (n: THREE.Vector3, v: V3[]) => { const cx = (v[0][0] + v[1][0] + v[2][0]) / 3, cz = (v[0][2] + v[1][2] + v[2][2]) / 3; return v.every(([x, y, z]) => Math.abs(x) < 0.246 && Math.abs(z) < 0.206 && y < eave) && (Math.abs(n.x) > 0.9 && n.x * cx < 0 || Math.abs(n.z) > 0.9 && n.z * cz < 0); };
  const all = cut(merge(...parts), (n, ...v) => n.y < -0.95 || thin(n, v) || v.every(([x, y, z]) => Math.abs(x) < 0.2198 && Math.abs(z) < 0.1798 && y < ridge - 0.04 - Math.abs(z) * FALL / HALF));
  const shade = [slab([[-0.18, 0], [0.18, 0], [0.18, eave], [0, ridge - 0.03], [-0.18, eave]], -0.22, 0.22, wall), ...[-1, 1].map(s => onRoof(0.565, LEN + 0.01, 0.026, 0, 0, 0.004, ridge, s, wall)), B(0.09, 0.3, 0.09, 0.13, cy + 0.05, -0.07, wall)];
  if (o.form === 1) shade.push(B(0.24, 0.32, 0.18, -0.05, 0.16, -0.25, wall)); else if (o.form === 2 && o.tall) shade.push(B(0.11, 0.23, 0.26, -0.27, 0.115, 0, wall));
  return withShade(all, merge(...shade), merge);
}

// 지붕 4색 × (단층·2층) × (회벽·목조) = 16종. 벽·덧창 색과 집 모양도 섞는다
const WALLS = [0xf2e6c8, 0xf4ecd8, 0xe8dcc0, 0xf0e2d0], SHUTTERS = [0x4f7a4a, 0x3f6fa0, 0x9a4a3a, 0x6b4a2b], ROOFS = [0xc0563f, 0x3f6fa0, 0x8a4f9e, 0x4f8a4a];
export const HOUSES = Array.from({ length: 16 }, (_, i) => {
  const look: HouseLook = { roof: ROOFS[i % 4], wall: WALLS[(i >> 1) % 4], shutter: SHUTTERS[(i * 3) % 4], timber: (i >> 2) % 2 === 1, tall: i >= 8, form: ((i * 5 + (i >> 2)) % 3) as 0 | 1 | 2, seed: i };
  return { ...look, geo: houseGeo(look) };
});
// 피해 입은 모습은 처음 필요할 때 만들어 다시 쓴다
const ruins = new Map<string, THREE.BufferGeometry>();
export function ruinGeo(look: number, state: 'burnt' | 'patched') {
  const id = look + state;
  if (!ruins.has(id)) ruins.set(id, houseGeo(HOUSES[look], state));
  return ruins.get(id)!;
}

const MUD = [0x5d452b, 0x695032, 0x513b25];
// 진흙: 벽 아래를 두른 들쭉날쭉한 띠, 문 앞과 모서리의 진흙더미. 높이는 피해 정도로 늘이고 줄인다
export const mudGeo = (() => {
  const rnd = rng(77), parts: THREE.BufferGeometry[] = [];
  const band = (len: number, n: number) => { const g: THREE.BufferGeometry[] = []; let a = 0.07 + rnd() * 0.04; for (let i = 0; i < n; i++) { const b = 0.05 + rnd() * 0.075, x0 = -len / 2 + i * len / n, x1 = x0 + len / n + 0.002;
    g.push(hull([[[x0, 0, 0], [x0, a, 0], [x1, b, 0], [x1, 0, 0]], [[x0, 0, 0.05], [x0, a * 0.7, 0.02], [x1, b * 0.7, 0.02], [x1, 0, 0.05]]], MUD[i % 3])); a = b; } return merge(...g); };
  parts.push(band(0.5, 9).translate(0, 0, 0.194), band(0.5, 9).rotateY(Math.PI).translate(0, 0, -0.194), band(0.42, 7).rotateY(Math.PI / 2).translate(0.234, 0, 0), band(0.42, 7).rotateY(-Math.PI / 2).translate(-0.234, 0, 0));
  for (const [x, z, r, h] of [[-0.05, 0.27, 0.085, 0.05], [0.07, 0.25, 0.06, 0.062], [0.24, 0.2, 0.06, 0.05], [-0.24, 0.17, 0.055, 0.045], [0.2, -0.22, 0.06, 0.05], [-0.21, -0.2, 0.05, 0.05]])
    parts.push(paint(lumpy(new THREE.IcosahedronGeometry(1, 1), 0.16).scale(r, h, r * 0.8).translate(x, 0.004, z), MUD[Math.round(x * 100 + 30) % 3]));
  parts.push(...[0.4, 2.2].map((a, i) => B(0.11, 0.01, 0.018, 0, 0, 0, 0x8a6a48).rotateY(a).rotateZ(0.2).translate(-0.02 + i * 0.12, 0.05, 0.27 - i * 0.03)));   // 떠밀려 온 나뭇조각
  return merge(...parts);
})();

// 비계: 앞쪽 발판과 사다리, 옆에 널빤지 더미·물통·망치
export const scaffoldGeo = (() => {
  const W = 0xc9a06a, D = 0xa87e4c, parts: THREE.BufferGeometry[] = [];
  const pole = (x: number, z: number, h: number) => parts.push(B(0.016, h, 0.016, x, h / 2, z, D));
  for (const x of [-0.27, 0.02, 0.27]) { pole(x, 0.33, 0.62); pole(x, 0.245, 0.56); parts.push(B(0.014, 0.014, 0.12, x, 0.355, 0.288, D)); }
  for (const z of [0.262, 0.288, 0.314]) parts.push(B(0.6, 0.012, 0.023, (z - 0.288) * 0.4, 0.368, z, z === 0.288 ? W : 0xd8b27c));
  parts.push(B(0.56, 0.012, 0.012, 0, 0.5, 0.338, W), B(0.34, 0.012, 0.012, 0, 0, 0, D).rotateZ(0.85).translate(0.15, 0.19, 0.338));
  const lad: THREE.BufferGeometry[] = [-0.03, 0.03].map(x => B(0.011, 0.5, 0.011, x, 0.25, 0, W)); for (let i = 0; i < 6; i++) lad.push(B(0.056, 0.01, 0.01, 0, 0.05 + i * 0.077, 0, W));
  parts.push(merge(...lad).rotateX(-0.3).translate(-0.14, 0, 0.485));
  for (let i = 0; i < 5; i++) parts.push(B(0.046, 0.014, 0.25, 0, 0, 0, PLANK[i % 3]).rotateY((i - 2) * 0.05).translate(0.34 + (i % 2) * 0.03, 0.01 + Math.floor(i / 2) * 0.015, 0.1));
  parts.push(paint(new THREE.CylinderGeometry(0.024, 0.019, 0.036, 7).translate(0.33, 0.018, 0.29), 0xa8764a), paint(new THREE.CylinderGeometry(0.02, 0.02, 0.002, 7).translate(0.33, 0.036, 0.29), 0xd8d2c4));
  parts.push(B(0.008, 0.008, 0.06, 0.1, 0.38, 0.29, 0x8a6038), B(0.03, 0.014, 0.014, 0.1, 0.383, 0.262, 0x6a6f78));
  return merge(...parts);
})();
