// 각진 덩어리 만들기: 단면(고리)을 이어 껍질을 만든다. 면마다 법선과 색이 하나라 결이 또렷하고 윤곽이 부드럽게 뭉개지지 않는다
import * as THREE from 'three';

export type V3 = [number, number, number];
type Col = number | ((n: THREE.Vector3, i: number, k: number) => number);   // 면의 방향, 몇 번째 마디, 몇 번째 옆면
const cache = new Map<number, THREE.Color>();
const col = (c: number) => { let v = cache.get(c); if (!v) cache.set(c, v = new THREE.Color(c)); return v; };

// 고리마다 점 수가 같아야 한다. 끝은 막는다. 안팎은 부피의 부호로 알아서 맞춘다
export function hull(rings: V3[][], color: Col) {
  const n = rings[0].length, tris: [V3, V3, V3, number, number][] = [];
  const quad = (a: V3, b: V3, c: V3, d: V3, i: number, k: number) => { tris.push([a, b, c, i, k], [a, c, d, i, k]); };
  for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k < n; k++) quad(rings[i][k], rings[i + 1][k], rings[i + 1][(k + 1) % n], rings[i][(k + 1) % n], i, k);
  const L = rings.length - 1;
  for (let k = 1; k + 1 < n; k++) { tris.push([rings[0][0], rings[0][k], rings[0][k + 1], 0, -1]); tris.push([rings[L][0], rings[L][k + 1], rings[L][k], L, -2]); }
  const vol = tris.reduce((s, [a, b, c]) => s + a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]), 0);
  const P: number[] = [], N: number[] = [], C: number[] = [], A = new THREE.Vector3(), B = new THREE.Vector3(), O = new THREE.Vector3();
  for (const [a, b0, c0, i, k] of tris) {
    const [b, c] = vol < 0 ? [c0, b0] : [b0, c0];
    A.set(...b).sub(O.set(...a)); B.set(...c).sub(O); A.cross(B);
    if (A.lengthSq() < 1e-16) continue;
    A.normalize();
    const cl = col(typeof color === 'number' ? color : color(A, i, k));
    for (const p of [a, b, c]) { P.push(...p); N.push(A.x, A.y, A.z); C.push(cl.r, cl.g, cl.b); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2));   // 다른 모양과 합칠 수 있게 자리만
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  return g;
}

// 세로 기둥: [높이, 반폭 x, 반폭 z, 앞뒤로 민 만큼]. cut 만큼 모서리를 깎은 팔각 단면
export const post = (rows: [number, number, number, number?][], cut: number, color: Col) => hull(rows.map(([y, w, d, z = 0]) => {
  const c = Math.min(cut, w * 0.8, d * 0.8);
  return [[w, y, d - c + z], [w - c, y, d + z], [-w + c, y, d + z], [-w, y, d - c + z], [-w, y, -d + c + z], [-w + c, y, -d + z], [w - c, y, -d + z], [w, y, -d + c + z]] as V3[];
}), color);

// 앞뒤로 긴 몸(+x 가 앞): [x, 가운데 높이, 반폭, 위로, 아래로]. sides 각 단면
export const body = (rows: [number, number, number, number, number][], sides: number, color: Col, turn = 0.5) => hull(rows.map(([x, y, w, up, dn]) =>
  Array.from({ length: sides }, (_, k) => { const a = (k + turn) / sides * Math.PI * 2, s = Math.sin(a); return [x, y + s * (s > 0 ? up : dn), Math.cos(a) * w] as V3; })), color);

// (z, y) 평면의 볼록 다각형을 x0~x1 로 민 판
export const slab = (pts: [number, number][], x0: number, x1: number, color: Col) => hull([x0, x1].map(x => pts.map(([z, y]) => [x, y, z] as V3)), color);

// 이미 있는 모양을 면마다 한 색으로: 윗면은 밝고 밑면은 어둡게 나눌 때
export function faceted(g: THREE.BufferGeometry, color: Col) {
  const s = g.index ? g.toNonIndexed() : g, p = s.attributes.position, tri = (i: number) => [p.getX(i), p.getY(i), p.getZ(i)] as V3;
  const P: number[] = [], N: number[] = [], C: number[] = [], A = new THREE.Vector3(), B = new THREE.Vector3(), O = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    const [a, b, c] = [tri(i), tri(i + 1), tri(i + 2)];
    A.set(...b).sub(O.set(...a)); B.set(...c).sub(O); A.cross(B);
    if (A.lengthSq() < 1e-18) continue;
    A.normalize();
    const cl = col(typeof color === 'number' ? color : color(A, i / 3, 0));
    for (const v of [a, b, c]) { P.push(...v); N.push(A.x, A.y, A.z); C.push(cl.r, cl.g, cl.b); }
  }
  const o = new THREE.BufferGeometry();
  o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  o.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); o.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  return o;
}
// 얇은 판(지느러미·귀): 평면 위 점들을 두께 방향으로 민다. 첫 점에서 모든 점이 보이게 적는다
export const plate = (pts: [number, number][], axis: 'x' | 'y' | 'z', at: number, th: number, color: Col) =>
  hull([at - th / 2, at + th / 2].map(d => pts.map(([a, b]) => (axis === 'z' ? [a, b, d] : axis === 'y' ? [a, d, b] : [d, b, a]) as V3)), color);

// 안 보이는 면 덜기: 다른 부품에 묻힌 면, 늘 위에서 보므로 밑면. n 은 면의 방향
export function cut(g: THREE.BufferGeometry, hidden: (n: THREE.Vector3, a: V3, b: V3, c: V3) => boolean) {
  const s = g.index ? g.toNonIndexed() : g, p = s.attributes.position, keep: number[] = [], A = new THREE.Vector3(), B = new THREE.Vector3(), O = new THREE.Vector3(), o = new THREE.BufferGeometry();
  const at = (i: number) => [p.getX(i), p.getY(i), p.getZ(i)] as V3;
  for (let i = 0; i < p.count; i += 3) { const [a, b, c] = [at(i), at(i + 1), at(i + 2)]; A.set(...b).sub(O.set(...a)); B.set(...c).sub(O); if (!hidden(A.cross(B).normalize(), a, b, c)) keep.push(i, i + 1, i + 2); }
  for (const [k, v] of Object.entries(s.attributes)) { const n = v.itemSize, d = new Float32Array(keep.length * n); keep.forEach((i, j) => { for (let e = 0; e < n; e++) d[j * n + e] = v.array[i * n + e]; }); o.setAttribute(k, new THREE.BufferAttribute(d, n)); }
  return o;
}
export const sleeve = (g: THREE.BufferGeometry) => cut(g, n => Math.abs(n.y) > 0.98);   // 위아래가 다른 부위에 묻힌 마디

// 그림자는 윤곽만 있으면 된다: 단순한 모양을 뒤에 붙여 두고, 화면에는 앞부분만, 그림자에는 뒷부분만 그린다
export function withShade(g: THREE.BufferGeometry, shade: THREE.BufferGeometry, join: (...gs: THREE.BufferGeometry[]) => THREE.BufferGeometry) {
  const n = (g.index ?? g.attributes.position).count, o = join(g, shade), total = (o.index ?? o.attributes.position).count;
  o.setDrawRange(0, n); o.userData.shade = [n, total - n, n];
  return o;
}
export function useShade<T extends THREE.Mesh>(o: T) {
  const sh = o.geometry.userData.shade as [number, number, number] | undefined;
  if (sh) { o.onBeforeShadow = (_r, _o, _c, _s, g) => g.setDrawRange(sh[0], sh[1]); o.onAfterShadow = (_r, _o, _c, _s, g) => g.setDrawRange(0, sh[2]); }
  return o;
}
