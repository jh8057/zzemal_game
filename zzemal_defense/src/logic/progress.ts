import { CAMP_HP } from '../config';

// 챕터 진행 저장: 챕터 id → 최고 별점(1~3). 브라우저·Electron 모두 localStorage에 남는다.
const KEY = 'zzemal-defense:progress:v1';

export type Progress = Record<number, number>;

/** 남은 야영지 체력으로 별점을 매긴다: 80% 이상 3개, 40% 이상 2개, 그 밖은 1개 */
export function starsFor(campHp: number, maxHp = CAMP_HP): number {
  const r = campHp / maxHp;
  return r >= 0.8 ? 3 : r >= 0.4 ? 2 : 1;
}

export function loadProgress(storage: Pick<Storage, 'getItem'> | undefined = globalThis.localStorage): Progress {
  try {
    const raw = storage?.getItem(KEY);
    if (!raw) return {};
    const data: unknown = JSON.parse(raw);
    if (!data || typeof data !== 'object') return {};
    const out: Progress = {};
    for (const [id, s] of Object.entries(data)) if (typeof s === 'number' && s >= 1 && s <= 3) out[Number(id)] = Math.floor(s);
    return out;
  } catch {
    return {};
  }
}

/** 클리어를 기록한다. 이전 기록보다 별이 적으면 덮어쓰지 않는다. 새 진행 상태를 돌려준다. */
export function recordClear(
  chapterId: number,
  stars: number,
  storage: Pick<Storage, 'getItem' | 'setItem'> | undefined = globalThis.localStorage,
): Progress {
  const p = loadProgress(storage);
  p[chapterId] = Math.max(p[chapterId] ?? 0, stars);
  try {
    storage?.setItem(KEY, JSON.stringify(p));
  } catch {
    // 저장소를 못 쓰면(사생활 모드 등) 이번 판에서만 기억한다
  }
  return p;
}
