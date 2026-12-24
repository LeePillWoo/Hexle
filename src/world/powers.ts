// 신의 힘: 번개·홍수·비·햇살. 플레이어가 쓸 때만 일어나고, 피해는 저장하지 않으며 시간이 지나면 모두 되돌아온다.
// 여기서는 하늘과 물과 불만 다룬다. 주민의 반응은 tiles/life.ts 가 shocks·fires·damages·waterAt 을 보고 정한다.
import * as THREE from 'three';
import { ss } from '../core/noise';
import { FIELD_GLSL, heightFast, shared, surfaceAt } from './terrain';
import { clock } from './clock';
import { smokeTex } from '../tiles/models';
import { ruinGroup, updateRuins } from './ruins';
import { emitters, type Emitter } from '../audio/emitters';

export type PowerKind = 'bolt' | 'flood' | 'rain' | 'sun';
export const POWER_INFO: Record<PowerKind, { name: string; icon: string; sub: string; hint: string }> = {
  bolt: { name: '번개', icon: '⚡', sub: '콰광', hint: '번개를 칠 곳을 고르세요' },
  flood: { name: '홍수', icon: '🌊', sub: '물난리', hint: '물이 밀려올 곳을 고르세요' },
  rain: { name: '비', icon: '🌧️', sub: '불 끄기', hint: '비를 내릴 곳을 고르세요' },
  sun: { name: '햇살', icon: '☀️', sub: '빨리 회복', hint: '햇살을 비출 곳을 고르세요' },
};
export const POWER_KINDS = Object.keys(POWER_INFO) as PowerKind[];
export const POWER_START: Record<PowerKind, number> = { bolt: 3, flood: 1, rain: 2, sun: 2 };
export const REACH: Record<PowerKind, number> = { bolt: 0.35, flood: 4.6, rain: 2.6, sun: 1.8 };

// 집: 마을 장식이 등록한다. obj 는 그을음 색을 입힐 메시
export type Ruin = { x: number; z: number; s: number; tall?: boolean; face?: number; look?: number; obj?: THREE.Object3D };   // look: 집 모양 번호
// 용마루 높이: 불과 번개는 지붕 위에서 보여야 한다
const ridge = (h: Ruin) => (0.78 + (h.tall ? 0.14 : 0)) * h.s;
let homes: Ruin[] = [], homeAt = new Map<string, Ruin>();
const hk = (h: { x: number; z: number }) => `${h.x.toFixed(2)},${h.z.toFixed(2)}`;
export type Fire = { x: number; z: number; y: number; heat: number; age: number; size: number; home?: string; em: Emitter };
export type Damage = { x: number; z: number; s: number; amount: number; kind: 'burn' | 'mud'; workers: number };
export type Shock = { id: number; kind: PowerKind; x: number; z: number; r: number; age: number };
export const fires: Fire[] = [], damages = new Map<string, Damage>(), shocks: Shock[] = [];
export const group = new THREE.Group().add(ruinGroup);
export const events: { kind: 'thunder' | 'flood' | 'rain' | 'sun' | 'hiss' | 'fixed'; x: number; z: number }[] = [];   // 소리·안내가 꺼내 간다
export const fx = { flash: 0, shake: 0, haze: 0 };

// 시선이 지나는 집 가운데 가장 앞의 것: 지붕을 눌러도 뒤쪽 땅이 아니라 그 집을 고른다
export function homeOnRay(ray: THREE.Ray) {
  const p = new THREE.Vector3();
  let best: Ruin | undefined, bd = Infinity;
  for (const h of homes) {
    p.set(h.x, heightFast(h.x, h.z) + 0.35 * h.s, h.z);
    if (ray.distanceToPoint(p) > 0.3 * h.s) continue;
    const d = ray.origin.distanceTo(p);
    if (d < bd) { bd = d; best = h; }
  }
  return best;
}

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const TINT = { burn: new THREE.Color(0x5a4c44), mud: new THREE.Color(0xb8966a) }, WHITE = new THREE.Color(0xffffff), tmpC = new THREE.Color();
export const damageOf = (h: { x: number; z: number }) => damages.get(hk(h));
function tint(h: Ruin | undefined, d?: Damage) {
  const at = h?.obj?.userData.inst as { inst: THREE.InstancedMesh; i: number } | undefined;
  if (!at) return;
  at.inst.setColorAt(at.i, d ? tmpC.copy(WHITE).lerp(TINT[d.kind], Math.min(1, d.amount * (d.kind === 'mud' ? 0.3 : 1.1))) : WHITE);
  at.inst.instanceColor!.needsUpdate = true;
}
// 장식을 다시 만들 때마다: 남은 피해는 새 메시에 다시 입히고, 사라진 집의 피해는 지운다
export function setHomes(list: Ruin[]) {
  homes = list;
  const byKey = homeAt = new Map(list.map(h => [hk(h), h]));
  for (const [k, d] of damages) { const h = byKey.get(k); if (h) tint(h, d); else damages.delete(k); }
  for (const f of fires) { if (f.home && !byKey.has(f.home)) f.heat = 0; if (f.heat > 0 && !emitters.includes(f.em)) emitters.push(f.em); }
}
function hurt(h: Ruin, kind: Damage['kind'], amount: number) {
  const k = hk(h), d = damages.get(k);
  if (d) { if (amount > d.amount) { d.amount = amount; if (kind === 'burn') d.kind = kind; } } else damages.set(k, { x: h.x, z: h.z, s: h.s, amount, kind, workers: 0 });
  tint(h, damages.get(k));
}

// ── 번개 ──
const boltMat = new THREE.MeshBasicMaterial({ color: 0xf4f0ff, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
const boltMesh = new THREE.Mesh(new THREE.BufferGeometry(), boltMat);
let boltLeft = 0;
boltMesh.visible = false; boltMesh.frustumCulled = false; boltMesh.renderOrder = 20;
group.add(boltMesh);
// 꺾인 줄기 하나와 잔가지 셋을 십자로 겹친 띠로
function drawBolt(x: number, y: number, z: number) {
  const v: number[] = [];
  const strip = (pts: THREE.Vector3[], w0: number) => {
    for (let i = 0; i + 1 < pts.length; i++) for (const [ax, az] of [[1, 0], [0, 1]]) {
      const a = pts[i], b = pts[i + 1], wa = w0 * (1 - i / pts.length * 0.6), wb = w0 * (1 - (i + 1) / pts.length * 0.6);
      v.push(a.x - ax * wa, a.y, a.z - az * wa, a.x + ax * wa, a.y, a.z + az * wa, b.x - ax * wb, b.y, b.z - az * wb, b.x - ax * wb, b.y, b.z - az * wb, a.x + ax * wa, a.y, a.z + az * wa, b.x + ax * wb, b.y, b.z + az * wb);
    }
  };
  const top = y + 7, main: THREE.Vector3[] = [], n = 13;
  for (let i = 0; i <= n; i++) { const k = i / n, j = Math.sin(k * Math.PI) * 0.45; main.push(new THREE.Vector3(x + (Math.random() - 0.5) * j * 2 + (1 - k) * 0.9, lerp(top, y, k), z + (Math.random() - 0.5) * j * 2)); }
  main[n].set(x, y, z);
  strip(main, 0.035);
  for (const s of [3, 6, 8]) { const br = [main[s].clone()], dx = Math.random() - 0.5, dz = Math.random() - 0.5; for (let i = 0; i < 4; i++) br.push(br[i].clone().add(new THREE.Vector3(dx * 0.6 + (Math.random() - 0.5) * 0.3, -0.35, dz * 0.6 + (Math.random() - 0.5) * 0.3))); strip(br, 0.022); }
  boltMesh.geometry.dispose();
  boltMesh.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  boltMesh.visible = true; boltLeft = 0.85;
}
// 그을린 자국: 맞은 땅에 남았다가 옅어진다
const scorchGeo = new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2);
const scorches: { m: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; age: number }[] = [];

// ── 불: 불꽃·연기·불빛 스프라이트. 자리 수를 정해 두고 돌려 쓴다 ──
const flameTex = (() => {   // 끝이 휘어 올라가는 불꽃: 바깥은 주황, 속은 노랑
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const c = cv.getContext('2d')!;
  for (const [k, col] of [[1, '#f4571a'], [0.72, '#ff9a24'], [0.42, '#ffe27a']] as [number, string][]) {
    c.save(); c.translate(32, 60); c.scale(k, k); c.fillStyle = col; c.beginPath();
    c.moveTo(0, 0); c.bezierCurveTo(-24, 0, -25, -20, -13, -33); c.bezierCurveTo(-7, -40, -7, -48, 3, -57); c.bezierCurveTo(4, -44, 20, -34, 20, -17); c.bezierCurveTo(20, -5, 12, 0, 0, 0);
    c.fill(); c.restore();
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  return t;
})();
const MAX_FIRE = 6, PER = 14;
const flames = Array.from({ length: MAX_FIRE * PER }, (_, i) => {
  const kind = i % PER < 8 ? 'flame' : i % PER < 13 ? 'smoke' : 'glow';
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: kind === 'flame' ? flameTex : smokeTex, transparent: true, depthWrite: false, blending: kind === 'glow' ? THREE.AdditiveBlending : THREE.NormalBlending, toneMapped: kind === 'smoke', color: kind === 'smoke' ? 0x4a4440 : kind === 'flame' ? 0xffffff : 0xff8a2a }));
  if (kind === 'flame') s.center.set(0.5, 0.1);
  s.visible = false; s.renderOrder = kind === 'smoke' ? 6 : 7; s.userData = { kind, ph: Math.random(), ox: (Math.random() - 0.5), oz: (Math.random() - 0.5) };
  group.add(s);
  return s;
});
export function ignite(x: number, z: number, home?: Ruin) {
  if (fires.length >= MAX_FIRE) fires[0].heat = 0;
  const y = heightFast(x, z) + (home ? ridge(home) - 0.12 : 0), em: Emitter = { x, y, z, kind: 'fire' };
  fires.push({ x, z, y, heat: 0.35, age: 0, size: home ? 1 : 0.55, home: home && hk(home), em });
  emitters.push(em);
}
export function douse(f: Fire, amount: number) { f.heat -= amount; events.push({ kind: 'hiss', x: f.x, z: f.z }); }

// ── 홍수: 바다 쪽에서 밀려와 잠겼다가 빠진다 ──
export type Flood = { x: number; z: number; r: number; top: number; dx: number; dz: number; age: number };
export let flood: Flood | null = null;
const RISE = 7, HOLD = 9, DRAIN = 10;
export const floodPhase = () => !flood ? 'none' : flood.age < RISE ? 'rise' : flood.age < RISE + HOLD ? 'hold' : 'drain';
const waves = { front: 0, drop: 1 };   // front: 물머리가 지나온 만큼(-1.5~1.5), drop: 빠질 때 낮아지는 비율
const floodU = { ...shared, fc: { value: new THREE.Vector4() }, fd: { value: new THREE.Vector4() } };
// 그 자리의 물 높이. 물이 없으면 -Infinity (셰이더의 floodY 와 같은 식)
export function waterAt(x: number, z: number) {
  if (!flood) return -Infinity;
  const ox = x - flood.x, oz = z - flood.z, d = Math.hypot(ox, oz);
  if (d > flood.r) return -Infinity;
  const p = (ox * flood.dx + oz * flood.dz) / flood.r;
  const y = flood.top * (1 - ss(flood.r * 0.72, flood.r, d)) * (1 - ss(waves.front - 0.35, waves.front + 0.1, p)) * waves.drop;
  return y > 0.02 ? y : -Infinity;
}
const floodMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2, 72, 72).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
  uniforms: floodU, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  vertexShader: /* glsl */`
    uniform vec4 fc, fd; uniform float time;
    varying vec3 vW;
    void main() {
      vec2 o = position.xz * fc.w;
      vW = vec3(fc.x + o.x, 0.0, fc.z + o.y);
      float p = dot(o, fd.xy) / fc.w, d = length(o);
      float y = fc.y * (1.0 - smoothstep(fc.w * 0.72, fc.w, d)) * (1.0 - smoothstep(fd.z - 0.35, fd.z + 0.1, p)) * fd.w;
      float crest = exp(-(p - fd.z + 0.12) * (p - fd.z + 0.12) * 81.0) * 0.16 * step(0.05, y) * fd.w;   // 물머리는 솟는다
      vW.y = y + crest + (sin(vW.x * 5.0 + time * 2.0) + cos(vW.z * 6.0 - time * 1.7)) * 0.006;
      gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
    }`,
  fragmentShader: 'uniform float time;\nuniform vec4 fc, fd;\n' + FIELD_GLSL + /* glsl */`
    varying vec3 vW;
    void main() {
      float g = landH(vW.xz), depth = vW.y - max(g, waterLevel(vW.xz));
      if (depth <= 0.004 || length(vW.xz - fc.xz) > fc.w * 0.985) discard;
      // 굽이치는 물결 줄무늬
      vec2 q = vW.xz * 2.6 + vec2(sin(vW.z * 2.1 + time * 0.7), cos(vW.x * 1.9 - time * 0.6)) * 0.8 + fd.xy * -time * 0.5;
      float n = 0.5 + 0.25 * (sin(q.x * 1.7 + sin(q.y * 1.3 + time * 0.4) * 1.6) + sin(q.y * 2.1 + sin(q.x * 1.1) * 1.4));
      vec3 col = mix(vec3(0.12, 0.44, 0.52), vec3(0.03, 0.24, 0.38), smoothstep(0.02, 0.4, depth));
      col = mix(col, vec3(0.32, 0.27, 0.18), 0.16);                     // 흙이 섞인 물
      float p = dot(vW.xz - fc.xz, fd.xy) / fc.w;
      float foam = smoothstep(0.045, 0.012, depth) + exp(-(p - fd.z + 0.12) * (p - fd.z + 0.12) * 64.0) * (0.45 + n * 0.8);
      foam += (1.0 - smoothstep(0.0, 0.035, abs(n - 0.68))) * 0.13;   // 가는 물결 줄
      col = mix(col, vec3(0.93, 0.96, 0.95), clamp(foam, 0.0, 0.9)) * day;
      float fr = pow(1.0 - abs(normalize(cameraPosition - vW).y), 3.0);
      col = mix(col, vec3(0.62, 0.76, 0.84) * day, fr * 0.5);
      gl_FragColor = vec4(col, min(0.93, 0.6 + depth * 1.4 + clamp(foam, 0.0, 1.0) * 0.4) * smoothstep(0.004, 0.02, depth));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
}));
floodMesh.visible = false; floodMesh.frustumCulled = false; floodMesh.renderOrder = 5;
group.add(floodMesh);

// ── 비·먹구름 ──
type Spell = { x: number; z: number; age: number; life: number };
export let rain: Spell | null = null, sunny: Spell | null = null;
export const rainAt = (x: number, z: number) => !!rain && Math.hypot(x - rain.x, z - rain.z) < REACH.rain;
const DROPS = 700, rainPos = new Float32Array(DROPS * 6), rainEnd = new Float32Array(DROPS * 2);
for (let i = 0; i < DROPS; i++) {
  const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * REACH.rain, y = Math.random();
  rainPos.set([Math.cos(a) * r, y, Math.sin(a) * r, Math.cos(a) * r, y, Math.sin(a) * r], i * 6); rainEnd.set([0, 1], i * 2);
}
const rainU = { time: shared.time, base: { value: 0 }, k: { value: 0 } };
const rainMesh = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(rainPos, 3)).setAttribute('end', new THREE.BufferAttribute(rainEnd, 1)),
  new THREE.ShaderMaterial({
    uniforms: rainU, transparent: true, depthWrite: false,
    vertexShader: 'attribute float end; uniform float time, base; varying float vE; void main() { float y = fract(position.y - time * 1.5) * 4.2; vE = end; gl_Position = projectionMatrix * modelViewMatrix * vec4(position.x + y * 0.06, base + y + end * 0.17, position.z, 1.0); }',
    fragmentShader: 'uniform float k; varying float vE; void main() { gl_FragColor = vec4(0.8, 0.88, 0.95, k * mix(0.6, 0.1, vE)); }',
  }));
rainMesh.frustumCulled = false; rainMesh.visible = false; rainMesh.renderOrder = 15;
group.add(rainMesh);
const clouds = Array.from({ length: 9 }, (_, i) => {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, transparent: true, depthWrite: false, color: 0x59626e, opacity: 0 }));
  const a = i * 2.4, r = Math.sqrt(i / 9) * 2; s.userData = { x: Math.cos(a) * r, z: Math.sin(a) * r }; s.scale.set(3.2, 1.9, 1); s.visible = false; s.renderOrder = 14;
  group.add(s);
  return s;
});
const cloud = { x: 0, z: 0, k: 0, want: 0, until: 0 };

// ── 햇살·무지개 ──
const beamU = { k: { value: 0 }, time: shared.time };
const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.7, 7, 28, 1, true).translate(0, 3.5, 0), new THREE.ShaderMaterial({
  uniforms: beamU, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  vertexShader: 'varying vec2 vUv; varying float vF; void main() { vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vF = abs(dot(normalize(normalMatrix * normal), normalize(-mv.xyz))); gl_Position = projectionMatrix * mv; }',
  fragmentShader: 'uniform float k, time; varying vec2 vUv; varying float vF; void main() { float s = 0.7 + 0.3 * sin(vUv.x * 50.0 + time * 0.6) * sin(vUv.x * 19.0 - time * 0.4); gl_FragColor = vec4(vec3(1.0, 0.86, 0.5) * k * s * pow(vF, 1.5) * 0.42 * smoothstep(1.0, 0.5, vUv.y), 1.0); }',
}));
beam.visible = false; beam.frustumCulled = false; beam.renderOrder = 16;
const bowU = { k: { value: 0 } };
const bow = new THREE.Mesh(new THREE.RingGeometry(3.1, 3.75, 64, 1, 0, Math.PI), new THREE.ShaderMaterial({
  uniforms: bowU, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform float k; varying vec2 vP;
    void main() { float t = (length(vP) - 3.1) / 0.65; vec3 c = clamp(abs(fract((1.0 - t) * 0.78 + vec3(0.0, 2.0, 1.0) / 3.0) * 6.0 - 3.0) - 1.0, 0.0, 1.0);
      gl_FragColor = vec4(mix(c, vec3(1.0), 0.25), k * 0.5 * smoothstep(0.0, 0.2, t) * smoothstep(1.0, 0.8, t) * smoothstep(0.0, 1.2, vP.y)); }`,
}));
bow.visible = false; bow.renderOrder = 13;
group.add(beam, bow);
let wetUntil = 0, bowLeft = 0, now = 0, nextId = 1;

const shock = (kind: PowerKind, x: number, z: number, r: number) => { shocks.push({ id: nextId++, kind, x, z, r, age: 0 }); };
// 힘을 쓴다. 안내 문구를 돌려준다
export function cast(kind: PowerKind, x: number, z: number, camera: THREE.Camera): string {
  const s = surfaceAt(x, z);
  if (kind === 'bolt') {
    const h = homes.map(o => ({ o, d: Math.hypot(o.x - x, o.z - z) })).sort((a, b) => a.d - b.d)[0], home = h && h.d < REACH.bolt ? h.o : undefined;
    if (home) { x = home.x; z = home.z; }
    const wet = !home && s.water > s.h, y = home ? heightFast(x, z) + ridge(home) : Math.max(s.h, s.water);
    drawBolt(x, y, z);
    fx.flash = 1; fx.shake = 1; cloud.x = x; cloud.z = z; cloud.until = now + 2.5;
    events.push({ kind: 'thunder', x, z });
    shock('bolt', x, z, 2.4);
    if (wet) return '바다에 번개가 떨어졌어요';
    ignite(x, z, home);
    if (home) { hurt(home, 'burn', 0.35); return '집에 불이 붙었어요! 주민들이 물을 길어 와요'; }
    const m = new THREE.Mesh(scorchGeo, new THREE.MeshBasicMaterial({ color: 0x14100c, transparent: true, opacity: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, map: smokeTex }));
    m.position.set(x, heightFast(x, z) + 0.015, z); m.scale.setScalar(0.3);
    group.add(m); scorches.push({ m, age: 0 });
    return '콰광! 땅에 번개가 떨어졌어요';
  }
  if (kind === 'flood') {
    // 가장 가까운 바다 쪽에서 밀려온다
    let dir = { x: 0, z: -1 };
    search: for (let r = 0.5; r < 20; r += 0.5) for (let i = 0; i < 16; i++) {
      const a = i * Math.PI / 8, w = surfaceAt(x + Math.cos(a) * r, z + Math.sin(a) * r);
      if (!w.lake && w.h < -0.3) { dir = { x: -Math.cos(a), z: -Math.sin(a) }; break search; }
    }
    flood = { x, z, r: REACH.flood, top: Math.min(1.05, Math.max(0.55, heightFast(x, z) + 0.17)), dx: dir.x, dz: dir.z, age: 0 };
    events.push({ kind: 'flood', x, z });
    shock('flood', x, z, REACH.flood);
    return '물이 밀려와요! 주민들이 지붕과 높은 곳으로 피해요';
  }
  const c = camera.position;
  if (kind === 'rain') {
    rain = { x, z, age: 0, life: 15 };
    events.push({ kind: 'rain', x, z });
    shock('rain', x, z, REACH.rain);
    return fires.length ? '비가 내려 불이 꺼져요' : '단비가 내려요';
  }
  sunny = { x, z, age: 0, life: 13 };
  if (rain || now < wetUntil) { bowLeft = 16; bow.position.set(x - (c.x - x) * 0.25, 0.2, z - (c.z - z) * 0.25); bow.rotation.y = Math.atan2(c.x - x, c.z - z); }
  events.push({ kind: 'sun', x, z });
  shock('sun', x, z, 2.2);
  return bowLeft > 0 ? '비 온 뒤 햇살, 무지개가 떴어요' : '따뜻한 햇살에 주민들이 모여들어요';
}
export const busy = () => !!(fires.length || flood || damages.size);
export function clearPowers() {
  for (const f of fires) f.heat = 0;
  damages.clear(); shocks.length = 0; flood = rain = sunny = null; bowLeft = 0;
}

export function updatePowers(dt0: number, camera: THREE.Camera) {
  const dt = Math.min(dt0, 0.1);
  now += dt;
  for (let i = shocks.length - 1; i >= 0; i--) if ((shocks[i].age += dt) > 7) shocks.splice(i, 1);
  // 번개: 번쩍은 한 번만 하고 바로 잦아든다 (깜빡이지 않게)
  fx.flash = Math.max(0, fx.flash - dt * 2.4); fx.shake = Math.max(0, fx.shake - dt * 2.2);
  if (boltMesh.visible) { boltMat.opacity = Math.min(1, (boltLeft -= dt) * 2.5); if (boltLeft <= 0) boltMesh.visible = false; }
  for (let i = scorches.length - 1; i >= 0; i--) { const s = scorches[i]; s.m.material.opacity = 0.6 * (1 - (s.age += dt) / 45); if (s.age > 45) { group.remove(s.m); s.m.material.dispose(); scorches.splice(i, 1); } }

  // 불: 커지다가, 아무도 안 끄면 40초 뒤 스스로 잦아든다. 비와 홍수는 바로 끈다
  for (let i = fires.length - 1; i >= 0; i--) {
    const f = fires[i], home = f.home && homes.find(h => hk(h) === f.home);
    f.age += dt;
    f.heat += dt * (f.age < 10 ? 0.07 : f.age > (f.home ? 40 : 14) ? -0.12 : 0);
    if (rainAt(f.x, f.z)) f.heat -= dt * 0.3;
    if (waterAt(f.x, f.z) > heightFast(f.x, f.z) + 0.08) f.heat -= dt * 0.8;
    f.heat = Math.min(1, f.heat);
    if (home) hurt(home, 'burn', Math.min(1, 0.35 + f.age / 25));
    if (f.heat <= 0) { fires.splice(i, 1); const e = emitters.indexOf(f.em); if (e >= 0) emitters.splice(e, 1); events.push({ kind: 'hiss', x: f.x, z: f.z }); }
  }
  flames.forEach((s, i) => {
    const f = fires[Math.floor(i / PER)], u = s.userData as { kind: string; ph: number; ox: number; oz: number };
    s.visible = !!f;
    if (!f) return;
    const h = Math.max(0.15, f.heat), w = 0.42 * f.size;
    if (u.kind === 'glow') { s.position.set(f.x, f.y + 0.05, f.z); s.scale.setScalar(1.3 * f.size * h * (0.92 + Math.sin(now * 17) * 0.08)); s.material.opacity = 0.28 + clock.night * 0.25; return; }
    const k = (now * (u.kind === 'flame' ? 1.15 : 0.32) + u.ph) % 1;
    if (u.kind === 'flame') {
      const tall = Math.sin(k * Math.PI) * (0.5 + h * 0.7) * f.size * (0.8 + u.ph * 0.4), side = i % 2 ? 1 : -1;   // 제자리에서 솟았다 꺼지며 살짝 떠오른다
      s.position.set(f.x + u.ox * w * 1.3, f.y + k * 0.16 * h * f.size, f.z + u.oz * w * 1.3);
      s.scale.set(side * 0.3 * (0.55 + tall * 0.6), 0.5 * tall, 1); s.material.opacity = Math.min(1, (1 - k) * 4);
    } else {
      s.position.set(f.x + u.ox * w + k * 0.35, f.y + 0.3 + k * 1.7, f.z + u.oz * w - k * 0.15);
      s.scale.setScalar((0.3 + k * 0.9) * f.size); s.material.opacity = Math.sin(k * Math.PI) * (0.3 + 0.3 * h);
    }
  });

  // 홍수
  floodMesh.visible = !!flood;
  if (flood) {
    flood.age += dt;
    waves.front = lerp(-1.4, 1.5, ss(0, RISE, flood.age));
    waves.drop = 1 - ss(RISE + HOLD, RISE + HOLD + DRAIN, flood.age);
    floodU.fc.value.set(flood.x, flood.top, flood.z, flood.r); floodU.fd.value.set(flood.dx, flood.dz, waves.front, waves.drop);
    floodMesh.position.set(0, 0, 0);
    for (const h of homes) { const d = waterAt(h.x, h.z) - heightFast(h.x, h.z); if (d > 0.05) hurt(h, 'mud', Math.min(0.8, d * 5)); }
    if (flood.age > RISE + HOLD + DRAIN) { flood = null; wetUntil = now + 25; }
  }

  // 비와 구름
  if (rain) { rain.age += dt; cloud.x = rain.x; cloud.z = rain.z; cloud.until = now + 0.1; if (rain.age > rain.life) { rain = null; wetUntil = now + 25; } }
  cloud.want = cloud.until > now ? 1 : 0;
  cloud.k += (cloud.want - cloud.k) * Math.min(1, dt * 2.5);
  clock.storm = Math.max(cloud.k, flood ? 0.45 : 0);
  // 가까이 내려다볼 때 구름이 화면을 가리지 않게 카메라보다 낮으면 숨긴다
  const cy = 4.6;
  for (const s of clouds) { s.visible = cloud.k > 0.02; s.position.set(cloud.x + s.userData.x + Math.sin(now * 0.3 + s.userData.z) * 0.15, cy, cloud.z + s.userData.z); s.material.opacity = cloud.k * (camera.position.y > 7 ? 0.34 : 0.6); }
  rainMesh.visible = !!rain;
  if (rain) { rainMesh.position.set(rain.x, 0, rain.z); rainU.base.value = Math.max(0, heightFast(rain.x, rain.z)); rainU.k.value = Math.min(1, rain.age, (rain.life - rain.age) / 2); }

  // 햇살
  beam.visible = !!sunny;
  if (sunny) { sunny.age += dt; beam.position.set(sunny.x, Math.max(0, heightFast(sunny.x, sunny.z)), sunny.z); beamU.k.value = Math.min(1, sunny.age, (sunny.life - sunny.age) / 2); if (sunny.age > sunny.life) sunny = null; }
  bowLeft = Math.max(0, bowLeft - dt);
  bow.visible = bowLeft > 0; bowU.k.value = Math.min(1, bowLeft / 3, (16 - bowLeft) / 2);

  // 피해는 저절로도 천천히 낫는다. 일하는 주민이 있으면 훨씬 빠르고, 햇살 아래선 세 배
  for (const [k, d] of damages) {
    const warm = sunny && Math.hypot(sunny.x - d.x, sunny.z - d.z) < REACH.sun + 0.6 ? 3 : 1;
    if (!fires.some(f => f.home === k) && !(waterAt(d.x, d.z) > heightFast(d.x, d.z))) d.amount -= dt * (0.014 + 0.03 * Math.min(3, d.workers)) * warm;
    const h = homes.find(o => hk(o) === k);
    if (d.amount <= 0) { damages.delete(k); tint(h); if (!damages.size) events.push({ kind: 'fixed', x: d.x, z: d.z }); } else tint(h, d);
  }
  updateRuins(homeAt, damages, k => fires.some(f => f.home === k));
}
