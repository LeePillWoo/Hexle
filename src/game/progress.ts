// 진행: 이룬 도감 목표와 아직 안 고른 선물. 저장본의 선택 필드로 들어간다 (없으면 처음부터)
import { GOALS, newlyMet, nextGoal, type World } from './goals.ts';

export type ProgressSave = { goals: string[]; gifts: number };
export function createProgress() {
  const done = new Set<string>();
  let gifts = 0;
  return {
    done,
    get gifts() { return gifts; },
    // 섬이 바뀔 때마다: 새로 이룬 목표마다 선물 하나
    check(w: World) {
      const met = newlyMet(done, w);
      for (const g of met) { done.add(g.id); gifts++; }
      return met;
    },
    useGift() { if (!gifts) return false; gifts--; return true; },
    next: (sea: boolean) => nextGoal(done, sea),
    data: (): ProgressSave => ({ goals: [...done], gifts }),
    // 연 섬이 이미 이룬 목표는 선물 없이 적어 두고 그 수를 돌려준다 (도감이 없던 저장본, 나중에 목표가 늘어난 저장본).
    // 그래야 이룬 목표가 '다음 목표'로 남거나 선물이 한꺼번에 쏟아지지 않는다
    load(p: Partial<ProgressSave> | undefined, w: World) {
      done.clear();
      gifts = typeof p?.gifts === 'number' && Number.isFinite(p.gifts) ? Math.max(0, Math.floor(p.gifts)) : 0;
      if (Array.isArray(p?.goals)) for (const g of GOALS) if (p.goals.includes(g.id)) done.add(g.id);
      const known = newlyMet(done, w);
      for (const g of known) done.add(g.id);
      return known.length;
    },
    reset() { done.clear(); gifts = 0; },
  };
}
