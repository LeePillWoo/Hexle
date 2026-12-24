// 활엽수 세 종: 넓은 참나무, 층층이 벌어진 나무, 키 큰 나무. 잎은 매끈한 공이 아니라 각진 덩어리이고, 사이로 줄기와 가지가 보인다
import * as THREE from 'three';
import { rng } from '../core/noise';
import { merge, paint } from './models';
import { hull, type V3 } from './shape';

const BARK = 0x6a4a30, BARK2 = 0x57391f;
// 가지: 두 점을 잇는 오각 막대, 끝이 가늘다
function limb(a: V3, b: V3, r0: number, r1: number, c = BARK) {
  const va = new THREE.Vector3(...a), dir = new THREE.Vector3(...b).sub(va), len = dir.length();
  return paint(new THREE.CylinderGeometry(r1, r0, len, 5).translate(0, len / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize())).translate(...a), c);
}
// 잎 덩어리: 위는 평평하게 솟고 밑은 납작하게 잘린 칠각 껍질. 햇빛 받는 윗면은 밝고 밑은 어둡다
export function clump(x: number, y: number, z: number, r: number, h: number, seed: number, cols: [number, number, number]) {
  const rnd = rng(seed), n = 7, a0 = rnd() * 6, wob = Array.from({ length: n }, () => 0.86 + rnd() * 0.3);
  const ring = (yy: number, rr: number, tw: number) => Array.from({ length: n }, (_, k) => { const a = a0 + (k + tw) / n * Math.PI * 2, w = rr * wob[k]; return [x + Math.cos(a) * w, y + yy + (wob[(k + 3) % n] - 1) * h * 0.35, z + Math.sin(a) * w] as V3; });
  return hull([ring(-h * 0.42, r * 0.62, 0), ring(-h * 0.12, r, 0.25), ring(h * 0.24, r * 0.86, 0.5), ring(h * 0.52, r * 0.42, 0.75)], nn => nn.y > 0.62 ? cols[0] : nn.y > -0.15 ? cols[1] : cols[2]);
}
const LIME: [number, number, number] = [0xb5d65a, 0x93c23e, 0x6f9c30], LEAF: [number, number, number] = [0xa3c94a, 0x7fb032, 0x5f8d2a];
export const BROADLEAF = [
  merge(   // 참나무: 갈라진 굵은 줄기, 옆으로 넓은 갓
    limb([0, 0, 0], [0.012, 0.24, 0], 0.052, 0.036), limb([0.01, 0.2, 0], [0.15, 0.4, 0.05], 0.026, 0.014), limb([0.01, 0.22, 0], [-0.13, 0.42, -0.06], 0.026, 0.014, BARK2), limb([0.01, 0.23, 0], [0.01, 0.52, 0], 0.03, 0.014),
    clump(0.17, 0.44, 0.06, 0.145, 0.2, 3, LEAF), clump(-0.16, 0.47, -0.07, 0.15, 0.21, 5, LIME), clump(0, 0.46, 0.16, 0.12, 0.17, 8, LIME), clump(0.03, 0.47, -0.15, 0.125, 0.18, 9, LEAF), clump(0.01, 0.62, 0, 0.175, 0.24, 12, LIME)),
  merge(   // 층층나무: 가지마다 납작한 잎 접시
    limb([0, 0, 0], [0.03, 0.3, 0], 0.042, 0.03, BARK2), limb([0.03, 0.29, 0], [-0.02, 0.62, 0.01], 0.03, 0.012, BARK2), limb([0.02, 0.24, 0], [0.18, 0.36, 0.03], 0.018, 0.009), limb([0.01, 0.36, 0], [-0.16, 0.48, 0], 0.017, 0.009),
    clump(0.17, 0.4, 0.03, 0.155, 0.13, 21, LIME), clump(-0.15, 0.52, 0, 0.15, 0.13, 22, LEAF), clump(0.05, 0.63, 0.03, 0.15, 0.14, 25, LIME), clump(-0.03, 0.76, 0, 0.095, 0.13, 27, LIME)),
  merge(   // 키 큰 나무: 밝은 줄기에 덩어리가 어긋나게 쌓인다
    limb([0, 0, 0], [0, 0.6, 0], 0.036, 0.016, 0xb8a88e), limb([0, 0.24, 0], [0.08, 0.36, 0.02], 0.013, 0.008, 0xa8987e), paint(new THREE.BoxGeometry(0.03, 0.012, 0.012).translate(0.008, 0.13, 0.027), 0x5a4a3a),
clump(0.03, 0.34, 0.015, 0.105, 0.2, 31, LEAF), clump(-0.045, 0.45, -0.03, 0.12, 0.26, 33, LEAF), clump(0.05, 0.49, 0.03, 0.125, 0.28, 35, LIME), clump(-0.015, 0.6, 0.02, 0.125, 0.3, 36, LEAF), clump(0.02, 0.73, -0.01, 0.1, 0.28, 38, LIME), clump(0, 0.86, 0, 0.06, 0.2, 37, LIME)),
];
export const treeOf = (x: number, z: number) => BROADLEAF[Math.abs(Math.floor(x * 7.3) * 5 + Math.floor(z * 6.1) * 3) % 3];   // 자리마다 정해진 종
