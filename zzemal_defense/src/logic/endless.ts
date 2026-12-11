// 끝없이 버티기 기록: 챕터 id → 가장 많이 막아 낸 라운드 수. 진행 저장(progress.ts)과 같은 localStorage에 따로 둔다.
const KEY = 'zzemal-defense:endless:v1';

export type EndlessBest = Record<number, number>;

export function loadEndlessBest(storage: Pick<Storage, 'getItem'> | undefined = globalThis.localStorage): EndlessBest {
  try {
    const raw = storage?.getItem(KEY);
    if (!raw) return {};
    const data: unknown = JSON.parse(raw);
    if (!data || typeof data !== 'object') return {};
    const out: EndlessBest = {};
    for (const [id, n] of Object.entries(data)) if (typeof n === 'number' && n > 0) out[Number(id)] = Math.floor(n);
    return out;
  } catch {
    return {};
  }
}

/** 막아 낸 라운드 수를 기록한다. 이전 기록보다 적으면 덮어쓰지 않는다. 새 기록 전체를 돌려준다. */
export function recordEndless(
  chapterId: number,
  rounds: number,
  storage: Pick<Storage, 'getItem' | 'setItem'> | undefined = globalThis.localStorage,
): EndlessBest {
  const best = loadEndlessBest(storage);
  best[chapterId] = Math.max(best[chapterId] ?? 0, rounds);
  try {
    storage?.setItem(KEY, JSON.stringify(best));
  } catch {
    // 저장소를 못 쓰면 이번 판에서만 기억한다
  }
  return best;
}
