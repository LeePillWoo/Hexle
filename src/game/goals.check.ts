// 실행: node src/game/goals.check.ts. 도감 목표 판정, 선물, 예전 저장본 이어받기 검사
import assert from 'node:assert';
import { GOALS, isMet, type World } from './goals.ts';
import { createProgress } from './progress.ts';

const world = (cells: [number, number, string][], lakes: string[] = [], items = 0): World =>
  ({ cells: cells.map(([q, r, kind]) => ({ hex: { q, r }, kind: kind as never })), items: Array(items).fill({ kind: 'cow' }), lakes });
const goal = (id: string) => GOALS.find(g => g.id === id)!;
assert.strictEqual(new Set(GOALS.map(g => g.id)).size, GOALS.length, '목표 id 는 겹치지 않는다');

// 이어진 칸만 센다
assert.ok(!isMet(goal('house3'), world([[0, 0, 'house'], [1, 0, 'house'], [5, 5, 'house']])));
assert.ok(isMet(goal('house3'), world([[0, 0, 'house'], [1, 0, 'house'], [2, 0, 'house']])));
// 바다 타일은 섬 넓이에 안 들어간다
assert.strictEqual(goal('land5').have(world([[0, 0, 'camp'], [3, 0, 'reef']])), 1);
assert.strictEqual(goal('sea1').have(world([[0, 0, 'camp'], [3, 0, 'reef']])), 1);
assert.ok(isMet(goal('lake-ice'), world([], ['water', 'ice'])));

// 목표는 한 번만 선물
const p = createProgress(), w = world([[0, 0, 'camp']], ['water'], 1);
assert.deepStrictEqual(p.check(w).map(g => g.id), ['pet1', 'lake-water']); assert.strictEqual(p.check(w).length, 0); assert.strictEqual(p.gifts, 2);
// 저장했다 다시 읽기
const p2 = createProgress(); assert.strictEqual(p2.load(JSON.parse(JSON.stringify(p.data())), w), 0); assert.deepStrictEqual(p2.data(), p.data());
// 도감이 없던 저장본: 이미 이룬 것은 선물 없이 적힌다. 깨진 값은 0
const old = createProgress(); assert.strictEqual(old.load(undefined, w), 2); assert.strictEqual(old.gifts, 0); assert.strictEqual(old.check(w).length, 0);
const bad = createProgress(); bad.load({ goals: ['nope'], gifts: NaN } as never, w); assert.deepStrictEqual(bad.data(), { goals: [], gifts: 0 });
// 바닷속에서는 바다 목표를 먼저 보여 준다
assert.strictEqual(createProgress().next(true)!.id, 'sea1'); assert.strictEqual(createProgress().next(false)!.id, 'land5');
console.log('goals ok');
