// 섬·해저 장식 전체를 새로 만든다 (칸이 바뀔 때마다 통째로)
import * as THREE from 'three';
import { key, type Hex } from '../core/hex';
import { cellsOf, type Cell, type Kind } from './kinds';
import { vc, vcFlat, weld, type Ctx } from './models';
import { CLUTTER, LAND_CLUSTER, LAND_SINGLE, lakeDecor } from './land';
import { SEA_CLUSTER } from './sea';
import { EXTRA_CLUSTER } from './extras';
import { emitters } from '../audio/emitters';
import { notes, sites } from './life';
import { setHomes } from '../world/powers';
import { useShade } from './shape';

export { lighthouse } from './land';

export function decorateAll(cells: Cell[], lakes: Hex[]) {
  const byKey = new Map(cells.map(c => [key(c.hex), c.kind]));
  const ctx: Ctx = { kindAt: h => byKey.get(key(h)), g: new THREE.Group(), updates: [] };
  emitters.length = sites.length = 0;   // 소리 나는 장식·구경할 장소·자리 메모는 장식과 함께 다시 등록
  notes.clear();
  for (const kind of new Set(cells.map(c => c.kind))) for (const comp of cellsOf(cells, kind)) sites.push({ kind, comp });
  for (const map of [LAND_CLUSTER, SEA_CLUSTER, EXTRA_CLUSTER]) for (const [kind, fn] of Object.entries(map)) for (const comp of cellsOf(cells, kind as Kind)) fn!(ctx, comp);
  for (const c of cells) LAND_SINGLE[c.kind]?.(ctx, c.hex);
  lakeDecor(ctx, lakes);
  gather(ctx.g);
  setHomes([...notes.values()].flatMap(n => n.town?.homes ?? []));
  ctx.g.userData.update = (t: number) => { for (const u of ctx.updates) u(t); };
  // 확대 단계: 어느 타일에나 있는 잔 소품(통·상자·울타리·벤치)은 멀리서 그리지 않는다. 선베드·과일 바구니처럼 타일을 알아보게 하는 것은 남긴다
  const small = ctx.g.children.filter(o => o.userData.hideAt);
  ctx.g.userData.zoom = (dist: number) => { for (const o of small) o.visible = dist < o.userData.hideAt; };
  return ctx.g;
}

// 하나씩 놓은 같은 모양(집·울타리·통…)을 인스턴스 하나로 모은다. 드로우콜이 수백에서 수십으로 준다.
// 움직이는 것은 Group 안에 있거나 다른 재질이라 여기 걸리지 않는다. 모인 자리는 userData.inst 에 적어 집 색(그을음)을 바꿀 때 쓴다
const HIDE = 130;   // 반지름의 이 배보다 멀면 화면에서 15픽셀 남짓
function gather(g: THREE.Group) {
  const groups = new Map<string, THREE.Mesh[]>();
  for (const o of g.children) if (o instanceof THREE.Mesh && !(o instanceof THREE.InstancedMesh) && (o.material === vc || o.material === vcFlat)) {
    const id = o.geometry.uuid + (o.material === vc ? 'v' : 'f') + (o.castShadow ? 's' : '');
    groups.set(id, [...(groups.get(id) ?? []), o]);
  }
  for (const ms of groups.values()) {
    const inst = new THREE.InstancedMesh(weld(ms[0].geometry, ms[0].material as THREE.Material), ms[0].material, ms.length), white = new THREE.Color(0xffffff);
    let big = 0;
    ms.forEach((m, i) => { m.updateMatrix(); inst.setMatrixAt(i, m.matrix); inst.setColorAt(i, white); big = Math.max(big, m.scale.x); m.userData.inst = { inst, i }; });
    inst.castShadow = ms[0].castShadow; inst.receiveShadow = ms[0].receiveShadow;
    useShade(inst);
    ms[0].geometry.computeBoundingSphere();
    const r = ms[0].geometry.boundingSphere!.radius * big;
    if (CLUTTER.has(ms[0].geometry)) inst.userData.hideAt = Math.max(9, r * HIDE);
    g.remove(...ms);
    g.add(inst);
  }
}

// 장식을 갈아끼울 때 개별 자원 해제 (공유 지오메트리·재질은 그대로)
export function disposeDecor(o: THREE.Object3D) {
  o.traverse(c => {
    if (c instanceof THREE.Sprite) c.material.dispose();
    if (c instanceof THREE.InstancedMesh) c.dispose();
  });
}
