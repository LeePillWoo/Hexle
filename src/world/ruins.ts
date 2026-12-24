// 피해 입은 집의 모습: 불탄 집 → 널빤지를 덧댄 집과 비계 → 원래 집, 그리고 진흙 띠. 얼마나 다쳤는지는 powers.ts 가 정하고 여기서는 모델만 갈아 끼운다
import * as THREE from 'three';
import { heightFast } from './terrain';
import { vc } from '../tiles/models';
import { mudGeo, ruinGeo, scaffoldGeo } from '../tiles/house';
import { useShade } from '../tiles/shape';
import type { Damage, Ruin } from './powers';

export const ruinGroup = new THREE.Group();
const CAP = 96, ZERO = new THREE.Matrix4().makeScale(0, 0, 0), UP = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), m = new THREE.Matrix4();
const many = (geo: THREE.BufferGeometry) => { const i = new THREE.InstancedMesh(geo, vc, CAP); i.count = 0; i.visible = false; i.frustumCulled = false; i.castShadow = i.receiveShadow = true; ruinGroup.add(i); return i; };
const mud = many(mudGeo), scaffold = many(scaffoldGeo);
const matrix = (h: Ruin, sy = 1) => m.compose(p.set(h.x, heightFast(h.x, h.z) - 0.01, h.z), q.setFromAxisAngle(UP, h.face ?? 0), s.set(h.s, h.s * sy, h.s));
type Dress = { home: Ruin; mesh: THREE.Mesh; state: 'burnt' | 'patched' };
const dressed = new Map<string, Dress>();

const slot = (h: Ruin) => h.obj?.userData.inst as { inst: THREE.InstancedMesh; i: number } | undefined;
function undress(k: string) {
  const d = dressed.get(k), at = d && slot(d.home);
  if (!d) return;
  if (at) { at.inst.setMatrixAt(at.i, matrix(d.home)); at.inst.instanceMatrix.needsUpdate = true; }
  ruinGroup.remove(d.mesh);
  dressed.delete(k);
}
export function updateRuins(homes: Map<string, Ruin>, damages: ReadonlyMap<string, Damage>, burning: (k: string) => boolean) {
  for (const [k, d] of dressed) if (!damages.has(k) || homes.get(k) !== d.home) undress(k);   // 다 나았거나 섬이 다시 만들어졌다
  let muds = 0, poles = 0;
  for (const [k, d] of damages) {
    const h = homes.get(k);
    if (!h || h.look === undefined) continue;
    if (d.kind === 'mud') { if (muds < CAP) mud.setMatrixAt(muds++, matrix(h, 0.2 + d.amount)); continue; }
    const fire = burning(k), state = d.amount >= 0.5 ? 'burnt' : fire ? undefined : 'patched', now = dressed.get(k);
    if (!fire && poles < CAP) scaffold.setMatrixAt(poles++, matrix(h));
    if (now?.state === state) continue;
    if (now) undress(k);
    const at = slot(h);
    if (!state || !at) continue;
    const mesh = useShade(new THREE.Mesh(ruinGeo(h.look, state), vc));
    mesh.matrixAutoUpdate = false; mesh.matrix.copy(matrix(h)); mesh.castShadow = mesh.receiveShadow = true;
    ruinGroup.add(mesh);
    at.inst.setMatrixAt(at.i, ZERO); at.inst.instanceMatrix.needsUpdate = true;   // 원래 집은 잠시 감춘다
    dressed.set(k, { home: h, mesh, state });
  }
  for (const [i, n] of [[mud, muds], [scaffold, poles]] as const) { i.visible = n > 0; i.count = n; if (n) i.instanceMatrix.needsUpdate = true; }
}
