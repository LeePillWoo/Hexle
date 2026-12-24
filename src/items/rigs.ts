// 관절이 있는 동물: 부위마다 뼈 하나, 메시는 한 덩어리(SkinnedMesh)라 드로우콜은 전과 같다. 앞이 +x.
// 걷기·풀 뜯기·헤엄은 pose 가 뼈를 돌려서 만든다. 모양은 각진 면으로 두고 종류마다 특징 하나를 크게 한다
import * as THREE from 'three';
import { merge, vcFlat } from '../tiles/models';
import { body, faceted, plate, post, type V3 } from '../tiles/shape';
import type { ItemKind } from './kinds';

// go: 움직이는 정도(0 멈춤 ~ 1), step: 걸음 위상, eat: 고개 숙인 정도(0~1), air: 물 위로 뛰어오른 정도(0~1)
export type Motion = { t: number; phase: number; go: number; step: number; eat: number; air: number };
type Def = { bones: { at: V3; parent?: number }[]; geo: () => THREE.BufferGeometry; pose: (b: THREE.Bone[], m: Motion) => void; stride: number; grazes?: boolean };

// 부위 전체를 뼈 하나에 붙이기 / 앞뒤로 긴 몸을 등뼈 따라 나눠 붙이기 (stops: 뼈마다 x 자리, 앞에서 뒤로)
function on(bone: number, ...gs: THREE.BufferGeometry[]) {
  return gs.map(g => { const n = g.attributes.position.count, i = new Uint16Array(n * 4), w = new Float32Array(n * 4); for (let k = 0; k < n; k++) { i[k * 4] = bone; w[k * 4] = 1; } g.setAttribute('skinIndex', new THREE.BufferAttribute(i, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(w, 4)); return g; });
}
function along(stops: [number, number][], g: THREE.BufferGeometry) {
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
const cube = (w: number, h: number, d: number, x: number, y: number, z: number, c: number) => faceted(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c);
const both = (f: (s: 1 | -1) => THREE.BufferGeometry[]) => [...f(1), ...f(-1)];

// 네 다리 걸음: 대각선으로 마주 본 다리가 함께 나간다. b 는 앞왼·앞오·뒤왼·뒤오
function trot(b: THREE.Bone[], m: Motion, swing: number) { const s = Math.sin(m.step) * swing * m.go; b[0].rotation.z = b[3].rotation.z = s; b[1].rotation.z = b[2].rotation.z = -s; }

const WOOL = (n: THREE.Vector3) => n.y > 0.35 ? 0xfaf7f0 : n.y > -0.35 ? 0xece6da : 0xcfc6b6;
const DEFS: Partial<Record<ItemKind, Def>> = {
  // 양: 검은 얼굴과 다리에 커다란 각진 털 뭉치. 멀리서도 흰 덩어리와 까만 얼굴로 알아본다
  sheep: {
    stride: 0.17, grazes: true,
    bones: [{ at: [0, 0, 0] }, { at: [0.095, 0.185, 0], parent: 0 }, ...([[0.066, 0.095, 0.042], [0.066, 0.095, -0.042], [-0.07, 0.095, 0.042], [-0.07, 0.095, -0.042]] as V3[]).map(at => ({ at, parent: 0 }))],
    geo: () => {
      const F = 0x3a3330, tuft = (x: number, y: number, z: number, r: number, i: number, sy = 0.85) => faceted(new THREE.IcosahedronGeometry(r, 0).rotateX(i * 1.3).rotateY(i * 2.1).scale(1.1, sy, 1).translate(x, y, z), WOOL);
      const legs = ([[0.066, 0.042], [0.066, -0.042], [-0.07, 0.042], [-0.07, -0.042]] as const).flatMap(([x, z], i) => on(2 + i,
        post([[0.024, 0.0105, 0.011], [0.095, 0.0135, 0.0145], [0.12, 0.012, 0.012]], 0.004, F).translate(x, 0, z), post([[0, 0.0145, 0.0135], [0.024, 0.0125, 0.012]], 0.004, 0x221d1b).translate(x + 0.002, 0, z)));
      return merge(
        ...on(0, body([[-0.135, 0.158, 0.04, 0.035, 0.035], [-0.1, 0.155, 0.08, 0.068, 0.062], [-0.01, 0.157, 0.094, 0.082, 0.072], [0.07, 0.162, 0.082, 0.076, 0.066], [0.108, 0.17, 0.05, 0.046, 0.045]], 8, WOOL),
          tuft(0.045, 0.225, 0.03, 0.05, 1), tuft(0.02, 0.228, -0.035, 0.052, 2), tuft(-0.045, 0.228, 0.025, 0.054, 3), tuft(-0.08, 0.213, -0.028, 0.05, 4),
          ...both(s => [tuft(0.055, 0.17, 0.074 * s, 0.047, 5 + s), tuft(-0.015, 0.165, 0.088 * s, 0.05, 8 + s), tuft(-0.083, 0.165, 0.07 * s, 0.048, 11 + s), tuft(0.02, 0.12, 0.07 * s, 0.042, 14 + s), tuft(-0.055, 0.118, 0.066 * s, 0.042, 17 + s)]),
          tuft(-0.14, 0.17, 0, 0.034, 21, 1.1), tuft(0.095, 0.205, 0, 0.044, 23)),
        ...on(1, body([[0.09, 0.19, 0.026, 0.028, 0.028], [0.13, 0.196, 0.034, 0.034, 0.036], [0.158, 0.188, 0.028, 0.03, 0.034], [0.196, 0.173, 0.0195, 0.0165, 0.021]], 8, F), cube(0.007, 0.022, 0.024, 0.197, 0.173, 0, 0x5c4d48),
          ...both(s => [plate(([[0.118, 0], [0.138, 0.012], [0.13, 0.062], [0.11, 0.056], [0.104, 0.012]] as [number, number][]).map(([x, z]) => [x, z * s]), 'y', 0, 0.012, n => n.y > 0 ? 0x4a403c : 0x8a6a62).rotateX(s * 0.3).translate(0, 0.21, 0.022 * s),
            cube(0.009, 0.013, 0.006, 0.163, 0.2, 0.0265 * s, 0xf8f4ea), cube(0.0055, 0.008, 0.0045, 0.1655, 0.1995, 0.029 * s, 0x14100e)]),
          tuft(0.122, 0.236, 0, 0.034, 25, 0.8), tuft(0.143, 0.224, 0.012, 0.021, 26), tuft(0.105, 0.225, -0.012, 0.028, 27)),
        ...legs);
    },
    pose(b, m) {
      trot(b.slice(2), m, 0.5);
      const chew = m.eat * Math.sin(m.t * 5 + m.phase) * 0.07;
      b[1].rotation.z = -1.12 * m.eat + chew + Math.sin(m.step * 2) * 0.05 * m.go; b[1].rotation.y = (1 - m.eat) * (1 - m.go) * Math.sin(m.t * 0.7 + m.phase) * 0.5;
      b[1].position.set(0.095 + 0.03 * m.eat, 0.185 - 0.062 * m.eat, 0);
      b[0].rotation.z = -0.07 * m.eat; b[0].position.y = Math.abs(Math.sin(m.step)) * 0.006 * m.go;
    },
  },
  // 돌고래: 둥근 이마에서 꺾여 나온 주둥이, 뒤로 휜 등지느러미, 옆으로 펼친 꼬리. 등은 짙고 배는 희다
  dolphin: {
    stride: 1,
    bones: [{ at: [0, 0, 0] }, { at: [0.14, 0, 0], parent: 0 }, { at: [-0.05, 0, 0], parent: 0 }, { at: [-0.16, 0, 0], parent: 2 }, { at: [-0.275, 0, 0], parent: 3 }, { at: [0.12, -0.03, 0.055], parent: 0 }, { at: [0.12, -0.03, -0.055], parent: 0 }],
    geo: () => {
      const BACK = 0x5f809a, SIDE = 0x86a4ba, BELLY = 0xe8f0f4, skin = (n: THREE.Vector3) => n.y > 0.5 ? BACK : n.y > -0.35 ? SIDE : BELLY, spine: [number, number][] = [[1, 0.2], [0, 0.04], [2, -0.1], [3, -0.21], [4, -0.31]];
      const lobe = (s: number): [number, number][] => [[-0.285, 0], [-0.3, 0.02 * s], [-0.33, 0.082 * s], [-0.39, 0.15 * s], [-0.385, 0.085 * s], [-0.352, 0.012 * s], [-0.34, 0]];
      return merge(
        along(spine, body([[-0.325, 0.002, 0.009, 0.014, 0.012], [-0.25, 0.002, 0.021, 0.026, 0.022], [-0.15, 0, 0.045, 0.047, 0.04], [-0.02, 0, 0.069, 0.066, 0.056], [0.1, 0.001, 0.076, 0.071, 0.061], [0.19, 0.002, 0.066, 0.064, 0.052], [0.245, 0.001, 0.049, 0.05, 0.038], [0.268, -0.006, 0.033, 0.032, 0.026]], 8, skin)),
        ...on(1, body([[0.255, -0.013, 0.03, 0.02, 0.021], [0.298, -0.017, 0.0235, 0.015, 0.016], [0.332, -0.016, 0.0175, 0.011, 0.0125], [0.342, -0.0155, 0.01, 0.006, 0.007]], 8, n => n.y > 0.1 ? BACK : BELLY),
          ...both(s => [cube(0.06, 0.0035, 0.005, 0.3, -0.016, 0.0215 * s, 0x3c5266), cube(0.014, 0.0145, 0.006, 0.213, 0.008, 0.0605 * s, 0x1c2226), cube(0.005, 0.005, 0.0065, 0.2155, 0.0115, 0.0615 * s, 0xf4f8fa)]), cube(0.012, 0.004, 0.012, 0.165, 0.066, 0, 0x3c5266)),
        ...on(0, plate([[0.055, 0.05], [0.02, 0.105], [-0.045, 0.156], [-0.05, 0.146], [-0.034, 0.1], [-0.045, 0.045]], 'z', 0, 0.013, BACK)),
        ...both(s => on(s > 0 ? 5 : 6, plate([[0.155, 0.045 * s], [0.13, 0.1 * s], [0.06, 0.162 * s], [0.05, 0.152 * s], [0.085, 0.045 * s]], 'y', 0, 0.011, n => n.y > 0 ? BACK : SIDE).rotateX(s * 0.42).translate(0, -0.018, 0))),
        ...both(s => on(4, plate(lobe(s), 'y', 0.002, 0.014, n => n.y > 0 ? BACK : SIDE)))).scale(1, 1.18, 1.18);   // 헤엄칠 때도 멀리서 통통한 몸과 넓은 꼬리가 읽히게
    },
    pose(b, m) {   // 꼬리로 갈수록 크게, 조금씩 늦게 위아래로 친다. 뛰어오르면 활처럼 휜다
      const w = m.t * 5.2 + m.phase, k = 0.55 + 0.45 * m.go, arc = m.air * 0.3;
      b[1].rotation.z = Math.sin(w + 0.9) * 0.07 * k - arc * 0.8; b[2].rotation.z = Math.sin(w) * 0.16 * k + arc; b[3].rotation.z = Math.sin(w - 0.9) * 0.26 * k + arc; b[4].rotation.z = Math.sin(w - 1.8) * 0.5 * k + arc * 0.6;
      for (const [i, s] of [[5, 1], [6, -1]]) { b[i].rotation.x = s * (Math.sin(w * 0.5) * 0.14 + m.air * 0.35); b[i].rotation.y = s * 0.12; }
    },
  },
};

const geos = new Map<ItemKind, THREE.BufferGeometry>();
export const isRigged = (kind: ItemKind) => kind in DEFS;
// 관절 있는 동물 하나. userData.rig 에 움직임을 적어 부른다
export function buildRig(kind: ItemKind) {
  const d = DEFS[kind]!;
  if (!geos.has(kind)) geos.set(kind, d.geo());
  const mesh = new THREE.SkinnedMesh(geos.get(kind)!, vcFlat), bones = d.bones.map(({ at }) => { const b = new THREE.Bone(); b.position.set(...at); return b; });
  d.bones.forEach(({ at, parent }, i) => { if (parent === undefined) mesh.add(bones[i]); else { bones[parent].add(bones[i]); const p = d.bones[parent].at; bones[i].position.set(at[0] - p[0], at[1] - p[1], at[2] - p[2]); } });
  mesh.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(bones));
  mesh.castShadow = mesh.receiveShadow = true;
  const g = new THREE.Group().add(mesh);
  g.userData.rig = { pose: (m: Motion) => d.pose(bones, m), stride: d.stride, grazes: !!d.grazes } satisfies Rig;
  return g;
}
export type Rig = { pose: (m: Motion) => void; stride: number; grazes: boolean };
