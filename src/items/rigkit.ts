// 관절 동물을 만드는 도구: 뼈 붙이기, 휘어진 관(목·꼬리·다리), 귀, 눈. 앞이 +x, 발바닥이 y 0
import * as THREE from 'three';
import { merge as merge2 } from '../tiles/models';
import { faceted, hull, post, type V3 } from '../tiles/shape';

// go: 움직이는 정도(0 멈춤 ~ 1), step: 걸음 위상, eat: 고개 숙인 정도(0~1), air: 물 위로 뛰어오른 정도(0~1)
export type Motion = { t: number; phase: number; go: number; step: number; eat: number; air: number; lie?: boolean };   // lie: 배를 깔고 엎드린다
export type Def = { bones: { at: V3; parent?: number }[]; geo: () => THREE.BufferGeometry; pose: (b: THREE.Bone[], m: Motion) => void; stride: number; grazes?: boolean };

// 부위 전체를 뼈 하나에 붙이기 / 앞뒤로 긴 몸을 등뼈 따라 나눠 붙이기 (stops: 뼈마다 x 자리, 앞에서 뒤로)
export function on(bone: number, ...gs: THREE.BufferGeometry[]) {
  return gs.map(g => { const n = g.attributes.position.count, i = new Uint16Array(n * 4), w = new Float32Array(n * 4); for (let k = 0; k < n; k++) { i[k * 4] = bone; w[k * 4] = 1; } g.setAttribute('skinIndex', new THREE.BufferAttribute(i, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(w, 4)); return g; });
}
export function along(stops: [number, number][], g: THREE.BufferGeometry) {
  const p = g.attributes.position, idx = new Uint16Array(p.count * 4), w = new Float32Array(p.count * 4);
  for (let k = 0; k < p.count; k++) {
    const x = p.getX(k); let j = 0;
    while (j < stops.length - 2 && x < stops[j + 1][1]) j++;
    const f = Math.min(1, Math.max(0, (stops[j][1] - x) / (stops[j][1] - stops[j + 1][1])));
    idx[k * 4] = stops[j][0]; idx[k * 4 + 1] = stops[j + 1][0]; w[k * 4] = 1 - f; w[k * 4 + 1] = f;
  }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(idx, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(w, 4));
  return g;
}
export const cube = (w: number, h: number, d: number, x: number, y: number, z: number, c: number) => faceted(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c);
export const both = (f: (s: 1 | -1) => THREE.BufferGeometry[]) => [...f(1), ...f(-1)];

// 네 다리 걸음: 대각선으로 마주 본 다리가 함께 나간다. b 는 앞왼·앞오·뒤왼·뒤오
export function trot(b: THREE.Bone[], m: Motion, swing: number) { const s = Math.sin(m.step) * swing * m.go; b[0].rotation.z = b[3].rotation.z = s; b[1].rotation.z = b[2].rotation.z = -s; }


type Col = number | ((n: THREE.Vector3, i: number, k: number) => number);
// 휘어진 관: 지나는 점마다 [x, y, z, 옆 반폭, 위아래 반폭]. 목, 꼬리, 뿔, 문어 다리에 쓴다
export function tube(rows: [number, number, number, number, number][], sides: number, color: Col) {
  const P = rows.map(r => new THREE.Vector3(r[0], r[1], r[2])), side = new THREE.Vector3(0, 0, 1), up = new THREE.Vector3(), t = new THREE.Vector3();
  return hull(rows.map((r, i) => {
    t.copy(P[Math.min(i + 1, P.length - 1)]).sub(P[Math.max(i - 1, 0)]).normalize();
    if (!i && Math.abs(t.z) > 0.9) side.set(1, 0, 0);
    side.addScaledVector(t, -side.dot(t)).normalize(); up.crossVectors(side, t);
    return Array.from({ length: sides }, (_, k) => { const a = (k + 0.5) / sides * Math.PI * 2, c = Math.cos(a) * r[3], s = Math.sin(a) * r[4]; return [r[0] + side.x * c + up.x * s, r[1] + side.y * c + up.y * s, r[2] + side.z * c + up.z * s] as V3; });
  }), color);
}
// 세모 귀: 밑변 가운데 (x, y, z), 끝은 (dx, dy, dz) 만큼 떨어진 곳. 앞면만 안쪽 색
export const ear = (x: number, y: number, z: number, d: number, w: number, tip: V3, c: number, inner = c) =>
  hull([[[x - d, y, z - w], [x + d, y, z - w], [x + d, y, z + w], [x - d, y, z + w]], [[-d, -w], [d, -w], [d, w], [-d, w]].map(([a, b]) => [x + tip[0] + a * 0.12, y + tip[1], z + tip[2] + b * 0.12] as V3)], n => n.x > 0.55 ? inner : c);
// 까만 눈과 반짝임. (x, y, z) 는 눈의 바깥 면
export const eyes = (x: number, y: number, z: number, r = 0.006, c = 0x1c1816) => both(s => [cube(r * 1.7, r * 2, r, x, y, z * s, c), cube(r * 0.6, r * 0.6, r * 0.5, x + r * 0.4, y + r * 0.5, z * s + r * 0.45 * s, 0xffffff)]);
// 다리 넷의 자리: 앞왼·앞오·뒤왼·뒤오
export type Legs = { f: number; b: number; z: number; y: number };
export const legAt = (l: Legs): V3[] => [[l.f, l.y, l.z], [l.f, l.y, -l.z], [l.b, l.y, l.z], [l.b, l.y, -l.z]];
// 네발 동물 뼈: 0 몸, 1 머리(목), 2~5 다리, 6 꼬리
export const quadBones = (head: V3, l: Legs, tail: V3) => [{ at: [0, 0, 0] as V3 }, { at: head, parent: 0 }, ...legAt(l).map(at => ({ at, parent: 0 })), { at: tail, parent: 0 }];
// 다리 한 짝: 위가 굵고 아래가 가늘다, 발은 앞으로 조금 나온다
export const leg = (h: number, top: number, low: number, c: number, foot: number, fr = low * 1.25, fh = h * 0.18) => merge2(post([[fh * 0.6, low, low * 1.05], [h * 0.62, low * 1.12 + (top - low) * 0.12, low * 1.2 + (top - low) * 0.15], [h * 1.12, top, top * 1.15]], low * 0.4, c), post([[0, fr * 1.15, fr], [fh, low * 1.05, low * 1.1]], low * 0.4, foot).translate(low * 0.25, 0, 0));
export const onLegs = (l: Legs, g: () => THREE.BufferGeometry, back = g) => legAt(l).flatMap(([x, , z], i) => on(2 + i, (i < 2 ? g() : back()).translate(x, 0, z)));
// 뼈 없이 서 있는 모습: 묶어 그리는 타일용
export function statue(d: Def) { const g = d.geo(); g.deleteAttribute('skinIndex'); g.deleteAttribute('skinWeight'); return g; }
