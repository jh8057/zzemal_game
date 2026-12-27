import { CAMP_HP, CHALLENGES, type Challenge } from '../config';
import type { World } from './world';

// 챕터 도전과제: 판정과 저장. 저장 형식은 챕터 id → 달성한 도전과제 id 목록.
const KEY = 'zzemal-defense:challenges:v1';

export type ChallengeState = 'open' | 'failed' | 'done';
export type ChallengeProgress = Record<number, string[]>;
type Judged = Pick<World, 'phase' | 'campHp' | 'finalRound' | 'record'>;

export function chapterChallenges(chapterId: number): Challenge[] {
  return CHALLENGES[chapterId] ?? [];
}

/** 저장용 id(같은 챕터 안에서 겹치지 않는다) */
export function challengeId(c: Challenge): string {
  return c.kind === 'maxTowers' ? `maxTowers:${c.n}` : c.kind;
}

/** 화면 왼쪽 칸에 들어가는 짧은 이름 */
export function challengeName(c: Challenge): string {
  switch (c.kind) {
    case 'flawless':
      return '피해 없이 클리어';
    case 'bossClean':
      return '최종 라운드 무피해';
    case 'maxTowers':
      return `병사 ${c.n}명 이하로`;
    case 'noSell':
      return '철수 없이 클리어';
    case 'noHero':
      return '영웅 없이 클리어';
  }
}

/** 지금 판에서 이미 어긴 조건인지 */
function broken(c: Challenge, w: Judged): boolean {
  switch (c.kind) {
    case 'flawless':
      return w.campHp < CAMP_HP;
    case 'bossClean':
      return w.record.leakedRounds.includes(w.finalRound);
    case 'maxTowers':
      return w.record.peakTowers > c.n;
    case 'noSell':
      return w.record.sold > 0;
    case 'noHero':
      return w.record.heroes > 0;
  }
}

/** 진행 중(open) · 이번 판에서 실패(failed) · 클리어와 함께 달성(done) */
export function challengeState(c: Challenge, w: Judged): ChallengeState {
  if (w.phase === 'lost' || broken(c, w)) return 'failed';
  return w.phase === 'won' ? 'done' : 'open';
}

export function loadChallenges(storage: Pick<Storage, 'getItem'> | undefined = globalThis.localStorage): ChallengeProgress {
  try {
    const raw = storage?.getItem(KEY);
    if (!raw) return {};
    const data: unknown = JSON.parse(raw);
    if (!data || typeof data !== 'object') return {};
    const out: ChallengeProgress = {};
    for (const [id, list] of Object.entries(data))
      if (Array.isArray(list)) out[Number(id)] = list.filter((x): x is string => typeof x === 'string');
    return out;
  } catch {
    return {};
  }
}

/** 클리어한 판에서 달성한 도전과제를 저장에 더한다. 새로 달성한 것과 새 진행 상태를 돌려준다 */
export function recordChallenges(
  chapterId: number,
  w: Judged,
  storage: Pick<Storage, 'getItem' | 'setItem'> | undefined = globalThis.localStorage,
): { fresh: Challenge[]; progress: ChallengeProgress } {
  const p = loadChallenges(storage);
  const have = new Set(p[chapterId] ?? []);
  const fresh = chapterChallenges(chapterId).filter((c) => challengeState(c, w) === 'done' && !have.has(challengeId(c)));
  if (fresh.length) {
    p[chapterId] = [...have, ...fresh.map(challengeId)];
    try {
      storage?.setItem(KEY, JSON.stringify(p));
    } catch {
      // 저장소를 못 쓰면 이번 판에서만 기억한다
    }
  }
  return { fresh, progress: p };
}

/** 이긴 판 결과 창의 도전과제 줄과, 새로 깬 것이 있는지 */
export function challengeLine(chapterId: number, challenges: ChallengeProgress, freshIds: string[]): { text: string; fresh: boolean } {
  const list = chapterChallenges(chapterId);
  const fresh = list.filter((c) => freshIds.includes(challengeId(c))).map(challengeName);
  const saved = (challenges[chapterId] ?? []).length;
  return fresh.length
    ? { text: `도전과제 달성! ${fresh.join(' · ')} (${saved}/${list.length})`, fresh: true }
    : { text: `도전과제 ${saved}/${list.length}`, fresh: false };
}

/** 이 챕터에서 아직 깨지 못한 도전과제 이름 */
export function challengesLeft(chapterId: number, challenges: ChallengeProgress): string[] {
  const have = challenges[chapterId] ?? [];
  return chapterChallenges(chapterId)
    .filter((c) => !have.includes(challengeId(c)))
    .map(challengeName);
}
