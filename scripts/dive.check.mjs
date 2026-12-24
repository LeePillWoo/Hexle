// 잠수 점검: 어디에서 얼마나 가까이 보다가 눌러도 바다에 닿는지, 가는 도중 만져도 단추와 화면이 어긋나지 않는지.
// 사용: 개발 서버를 띄운 채  GPU=d3d11 node scripts/dive.check.mjs [주소]   (한 군데라도 틀리면 1로 끝난다)
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const URL_ = process.argv[2] ?? 'http://localhost:5173/', wait = ms => new Promise(r => setTimeout(r, ms));
const CHROME = process.env.CHROME ?? ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'].find(existsSync);
const chrome = spawn(CHROME, ['--headless=new', ...(process.env.GPU ? ['--ignore-gpu-blocklist', `--use-angle=${process.env.GPU}`] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']), '--window-size=800,500', '--mute-audio',
  '--remote-debugging-port=9339', `--user-data-dir=${mkdtempSync(join(tmpdir(), 'hexle-dive-'))}`, URL_], { stdio: 'ignore' });
let target;
for (let i = 0; i < 60 && !target; i++) { await wait(300); try { target = (await (await fetch('http://127.0.0.1:9339/json')).json()).find(t => t.type === 'page'); } catch {} }
const ws = new WebSocket(target.webSocketDebuggerUrl); await new Promise(r => ws.addEventListener('open', r));
let id = 0; const pending = new Map(), errors = [];
ws.addEventListener('message', e => { const m = JSON.parse(e.data); pending.get(m.id)?.(m); if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text); });
const send = (method, params = {}) => new Promise(r => { pending.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
const js = async expression => { const r = (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result; if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description); return r.result.value; };
await send('Runtime.enable');
for (let i = 0; i < 240 && !(await js(`typeof hexle !== 'undefined'`)); i++) await wait(250);

// 반지름 8칸의 큰 섬: 가운데 마을, 북쪽 숲, 남쪽 초원, 호수 하나. 가운데에서 바다까지 16보다 멀다
await js(`(() => { const s = hexle.state; for (const i of [...s.items]) s.removeItem(i); s.cells.length = 0;
  for (let q = -8; q <= 8; q++) for (let r = -8; r <= 8; r++) { const d = Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)); if (d > 8 || (q === 3 && r === 0)) continue; s.cells.push({ hex: { q, r }, kind: d < 2 ? 'house' : Math.abs(q - 2) < 2 && Math.abs(r + 5) < 2 ? 'forest' : 'grass' }); }
  hexle.refresh(false); hexle.renderer.setPixelRatio(0.4); hexle.renderer.setPixelRatio = () => {}; return 0; })()`);
const now = () => js(`(() => { const c = hexle.cam, t = c.controls.target; return { under: c.isUnderwater(), diving: hexle.hud.diving, mode: hexle.hud.mode, y: +c.camera.position.y.toFixed(2), dist: +c.camera.position.distanceTo(t).toFixed(1), at: [+t.x.toFixed(1), +t.z.toFixed(1)] }; })()`);
const press = sel => js(`document.getElementById('${sel}').click(); 0`);
const look = async (x, z, d) => { await js(`if (hexle.hud.diving) document.getElementById('dive').click(); hexle.cam.controls.target.set(${x}, 0.6, ${z}); hexle.cam.camera.position.set(${x}, ${0.6 + d * 0.75}, ${z + d * 0.66}); hexle.cam.controls.dispatchEvent({ type: 'start' }); 0`); await wait(60); };
const wheel = dy => send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 500, y: 150, deltaX: 0, deltaY: dy });
const mouse = (type, x, y) => send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: 1, clickCount: 1 });
// 카메라가 다 갈 때까지 (길어야 2.5초)
const arrive = async () => { await wait(150); for (let i = 0; i < 40 && await js('hexle.cam.swimming()'); i++) await wait(100); await wait(300); };
let bad = 0, n = 0;
const expect = async (name, want) => { const s = await now(), ok = Object.entries(want).every(([k, v]) => typeof v === 'function' ? v(s[k]) : s[k] === v); n++; if (!ok) { bad++; console.log('틀림', name, JSON.stringify(s)); } };
const SEA = { under: true, diving: true, mode: 'sea' }, LAND = { under: false, diving: false, mode: 'island' };

// 1. 네 곳에서 거리를 바꿔 가며 잠수하고 다시 나온다
for (const [name, x, z] of [['마을', 1.5, 0.8], ['숲', 0, -8], ['섬 가운데', 0, 0], ['바닷가', 0, 13.3]]) for (const d of [2, 4.4, 6, 9]) {
  await look(x, z, d); await wait(d < 5 ? 500 : 120); await press('dive'); await arrive(); await expect(`${name} 거리 ${d} 잠수`, SEA);
  if (d === 2 || d === 6) { await press('dive'); await arrive(); await expect(`${name} 거리 ${d} 물 밖으로`, { ...LAND, dist: v => v > 14 }); }
}
// 2. 이동 중에 만지기: 멈춘 자리와 단추가 맞아야 한다
const settled = async name => { await wait(700); const s = await now(); n++; if (s.under !== s.diving || (s.mode === 'sea') !== s.under) { bad++; console.log('어긋남', name, JSON.stringify(s)); } };
for (const ms of [80, 300, 700]) {
  await look(0, 0, 9); await press('dive'); await wait(ms); await wheel(120); await settled(`잠수 ${ms}ms 뒤 확대·축소`);
  await look(0, 13.3, 9); await press('dive'); await wait(ms); await mouse('mousePressed', 500, 150); await mouse('mouseMoved', 530, 160); await mouse('mouseReleased', 530, 160); await settled(`잠수 ${ms}ms 뒤 끌기`);
  await look(0, 13.3, 6); await press('dive'); await arrive(); await press('dive'); await wait(ms); await wheel(-120); await settled(`나오기 ${ms}ms 뒤 확대`);
  // 3. 이동 중에 다시 누르기: 마지막에 누른 쪽으로 간다
  await look(0, 0, 6); await press('dive'); await wait(ms); await press('dive'); await arrive(); await expect(`잠수 ${ms}ms 뒤 다시`, LAND);
  await look(0, 0, 6); await press('dive'); await wait(ms); await press('dive'); await wait(ms); await press('dive'); await arrive(); await expect(`잠수 ${ms}ms 간격 세 번`, SEA);
}
// 4. 섬·바닷속 단추는 카드 창만 바꾸고 카메라는 그대로다. 이동 중에 눌러도 바다에 닿는다
await look(0, 0, 9); await press('mSea'); await wait(400); await expect('섬 위에서 바닷속 단추', { under: false, diving: false, mode: 'sea' });
await press('dive'); await arrive(); await expect('바닷속 단추 뒤 잠수', SEA);
await press('mIsland'); await wait(400); await expect('물속에서 섬 단추', { under: true, diving: true, mode: 'island' });
await press('dive'); await arrive(); await expect('섬 단추 뒤 나오기', LAND);
await look(0, 0, 6); await press('dive'); await wait(300); await press('mIsland'); await press('mSea'); await arrive(); await expect('이동 중 단추 전환', SEA);
// 5. 확대하면 내려앉는 자동 구경은 그대로다
await look(1.5, 0.8, 3); await wait(2600); await expect('가까이 보면 구경', { ...LAND, dist: v => v < 4 });

console.log(errors.length ? '오류 ' + errors.join('\n') : '콘솔 깨끗', bad ? `dive 실패 ${bad}/${n}` : `dive ok ${n}`);
await send('Browser.close'); ws.close(); await wait(300); chrome.kill(); process.exit(bad || errors.length ? 1 : 0);
