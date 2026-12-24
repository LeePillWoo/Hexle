// 섬 도감: 타일을 모으면 열리는 볼거리를 목표로 보여 준다. 판정은 섬 상태만 보고 하므로(순수 함수) 저장엔 이룬 목표 id 만 남긴다.
// 필요한 칸 수는 tiles/land.ts·extras.ts·sea.ts 의 볼거리 조건과 같아야 한다.
import { clusters, type Hex } from '../core/hex.ts';
import type { Kind } from '../tiles/kinds.ts';

export type World = { cells: { hex: Hex; kind: Kind }[]; items: { kind: string }[]; lakes: string[] };   // lakes: 호수 묶음마다 종류(water·ice·oasis)
export type Goal = { id: string; icon: string; name: string; hint: string; need: number; have: (w: World) => number; wants?: Kind[]; sea?: boolean };

const biggest = (w: World, kind: Kind) => Math.max(0, ...clusters(w.cells.filter(c => c.kind === kind).map(c => c.hex)).map(c => c.length));
const group = (kind: Kind, need: number, icon: string, name: string, what: string, hint: string, sea = false): Goal =>
  ({ id: `${kind}${need}`, icon, name, hint: `${what} ${need}칸을 이어 붙이기. ${hint}`, need, have: w => biggest(w, kind), wants: [kind], sea });
const lake = (type: string, icon: string, name: string, hint: string, wants?: Kind[]): Goal =>
  ({ id: `lake-${type}`, icon, name, hint, need: 1, have: w => w.lakes.filter(l => l === type).length, wants });
const LAND = (w: World) => w.cells.filter(c => !SEA.includes(c.kind)).length;
const SEA: Kind[] = ['reef', 'kelp', 'palace', 'wreck', 'ruins', 'trench', 'shells'];

// 쉬운 것부터. 첫 미완료 목표가 "다음 목표"로 뜬다
export const GOALS: Goal[] = [
  { id: 'land5', icon: '🧩', name: '첫 걸음', hint: '섬을 5칸으로 넓히기', need: 5, have: LAND },
  { id: 'pet1', icon: '🐾', name: '첫 친구', hint: '동물이나 물건 하나 놓기', need: 1, have: w => w.items.length },
  lake('water', '💧', '호수', '빈 바다 칸 하나를 땅으로 빙 둘러싸기. 물고기가 찾아와요'),
  group('house', 3, '⛲', '우물 광장', '집', '주민들이 모여요'),
  group('grass', 3, '🎡', '풍차 언덕', '초원', '풍차가 돌아요'),
  { id: 'sea1', icon: '🤿', name: '바닷속 첫 타일', hint: '바닷속으로 가서 바다 타일 하나 놓기', need: 1, have: w => w.cells.length - LAND(w), wants: ['reef'], sea: true },
  { id: 'land15', icon: '🏝️', name: '제법 큰 섬', hint: '섬을 15칸으로 넓히기', need: 15, have: LAND },
  group('beach', 3, '🏐', '비치발리볼', '모래사장', '발리볼장이 생겨요'),
  group('farm', 4, '🐮', '헛간', '밭', '헛간이 들어서요'),
  group('orchard', 3, '🧺', '과일 가게', '과수원', '가판대가 열려요'),
  group('desert', 3, '🔺', '피라미드', '사막', '피라미드가 솟아요'),
  group('snow', 3, '🎅', '산타 마을', '설원', '산타와 순록이 와요'),
  group('forest', 5, '🦌', '숲속 공터', '숲', '연못과 사슴이 나타나요'),
  group('reef', 3, '🐠', '큰 산호초', '산호초', '물고기가 많아져요', true),
  group('mountain', 4, '🛖', '산장', '산', '굴뚝에서 연기가 나요'),
  group('castle', 3, '🏰', '성벽을 두른 성', '성', '성벽과 탑이 둘러져요'),
  group('house', 5, '⛪', '교회 있는 마을', '집', '교회 종이 울려요'),
  group('palace', 4, '🐉', '용궁 담장', '용궁', '담장과 탑이 둘러져요', true),
  { id: 'pet10', icon: '🎶', name: '북적북적', hint: '동물과 물건 10개 놓기', need: 10, have: w => w.items.length },
  group('flower', 4, '💐', '꽃밭 정자', '꽃밭', '정자가 생겨요'),
  lake('ice', '⛸️', '펭귄 빙판', '호수 둘레를 설원으로 채우기. 펭귄이 미끄럼을 타요', ['snow']),
  lake('oasis', '🌴', '오아시스', '호수 둘레를 사막으로 채우기. 야자수가 자라요', ['desert']),
  { id: 'land40', icon: '🗺️', name: '커다란 섬', hint: '섬을 40칸으로 넓히기', need: 40, have: LAND },
];

export const isMet = (g: Goal, w: World) => g.have(w) >= g.need;
// 새로 이룬 목표
export const newlyMet = (done: ReadonlySet<string>, w: World) => GOALS.filter(g => !done.has(g.id) && isMet(g, w));
export const nextGoal = (done: ReadonlySet<string>, sea: boolean) => {
  const left = GOALS.filter(g => !done.has(g.id));
  return (sea ? left.find(g => g.sea) : undefined) ?? left[0];
};
