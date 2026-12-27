import { describe, expect, it } from 'vitest';
import { CAMP_HP, CHAPTERS, TOWERS } from '../src/config';
import { challengeId, challengeLine, challengeName, challengeState, challengesLeft, chapterChallenges, loadChallenges, recordChallenges } from '../src/logic/challenges';
import { World } from '../src/logic/world';

function memory(): Storage {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) } as Storage;
}

/** 1챕터에서 짓기 좋은 풀밭 칸을 n개 찾는다 */
function grassSpots(w: World, n: number) {
  const out = [];
  for (let y = 0; y < w.map.height && out.length < n; y++)
    for (let x = 0; x < w.map.width && out.length < n; x++) if (w.checkTower('arrow', { x, y }).ok) out.push({ x, y });
  return out;
}

describe('도전과제', () => {
  it('모든 챕터에 도전과제가 3개씩 있고, 이름과 id가 겹치지 않는다', () => {
    for (const ch of CHAPTERS) {
      const list = chapterChallenges(ch.id);
      expect(list).toHaveLength(3);
      expect(new Set(list.map(challengeId)).size).toBe(3);
      for (const c of list) expect(challengeName(c).length).toBeLessThanOrEqual(11);
    }
  });

  it('판 도중에는 진행 중, 조건을 어기면 실패, 이기면 달성', () => {
    const w = Object.assign(new World(CHAPTERS[0]), { sandbox: true });
    const max = { kind: 'maxTowers' as const, n: 1 };
    const noSell = { kind: 'noSell' as const };
    expect(challengeState(max, w)).toBe('open');
    w.gold = 1000;
    const [a, b] = grassSpots(w, 2);
    w.placeTower('arrow', a);
    expect(challengeState(max, w)).toBe('open');
    w.placeTower('arrow', b);
    w.sellTower(w.towers[1].id);
    // 판 뒤에 한 개만 남아도, 한때 두 개였으니 실패
    expect(challengeState(max, w)).toBe('failed');
    expect(challengeState(noSell, w)).toBe('failed');
    expect(challengeState({ kind: 'flawless' }, w)).toBe('open');
    w.phase = 'won';
    expect(challengeState({ kind: 'flawless' }, w)).toBe('done');
    expect(challengeState({ kind: 'noHero' }, w)).toBe('done');
    w.campHp = CAMP_HP - 1;
    expect(challengeState({ kind: 'flawless' }, w)).toBe('failed');
    w.phase = 'lost';
    expect(challengeState({ kind: 'noHero' }, w)).toBe('failed');
  });

  it('영웅을 부르면 영웅 없이 도전과제가 실패한다', () => {
    const w = Object.assign(new World(CHAPTERS[0]), { sandbox: true });
    w.gold = 10000;
    w.placeTower('arrow', grassSpots(w, 1)[0]);
    const t = w.towers[0];
    while (t.level < TOWERS.arrow.levels.length) expect(w.upgradeTower(t.id).ok).toBe(true);
    expect(w.upgradeTower(t.id).ok).toBe(true); // 영웅
    expect(challengeState({ kind: 'noHero' }, w)).toBe('failed');
  });

  it('최종 라운드에 적이 새면 최종 라운드 무피해가 실패한다(앞 라운드는 상관없음)', () => {
    const w = Object.assign(new World(CHAPTERS[0]), { sandbox: true });
    w.record.leakedRounds.push(3);
    expect(challengeState({ kind: 'bossClean' }, w)).toBe('open');
    w.record.leakedRounds.push(w.finalRound);
    expect(challengeState({ kind: 'bossClean' }, w)).toBe('failed');
  });

  it('달성한 도전과제를 챕터별로 저장하고, 이미 있는 것은 새로 달성으로 치지 않는다', () => {
    const s = memory();
    expect(loadChallenges(s)).toEqual({});
    const w = Object.assign(new World(CHAPTERS[0]), { sandbox: true });
    w.phase = 'won';
    w.record.sold = 1; // 1챕터: 최종 라운드 무피해 · 병사 3명 이하 · 철수 없이 중 철수 없이만 실패
    const first = recordChallenges(1, w, s);
    expect(first.fresh.map(challengeId)).toEqual(['bossClean', 'maxTowers:3']);
    w.record.sold = 0;
    const second = recordChallenges(1, w, s);
    expect(second.fresh.map(challengeId)).toEqual(['noSell']);
    expect(loadChallenges(s)[1]).toHaveLength(3);
  });
});

describe('결과 창 도전과제 줄', () => {
  const list = chapterChallenges(1);
  it('새로 깬 것이 없으면 모은 수만 보인다', () => {
    expect(challengeLine(1, { 1: [challengeId(list[0])] }, [])).toEqual({ text: `도전과제 1/${list.length}`, fresh: false });
  });
  it('새로 깬 것은 이름을 늘어놓는다', () => {
    const ids = [challengeId(list[0]), challengeId(list[1])];
    const r = challengeLine(1, { 1: ids }, ids);
    expect(r.fresh).toBe(true);
    expect(r.text).toBe(`도전과제 달성! ${challengeName(list[0])} · ${challengeName(list[1])} (2/${list.length})`);
  });
  it('아직 못 깬 도전과제만 이름으로 알려 준다', () => {
    expect(challengesLeft(1, {})).toEqual(list.map(challengeName));
    expect(challengesLeft(1, { 1: [challengeId(list[1])], 2: ['flawless'] })).toEqual([challengeName(list[0]), challengeName(list[2])]);
    expect(challengesLeft(1, { 1: list.map(challengeId) })).toEqual([]);
  });
  it('기록이 없는 챕터는 0개', () => {
    expect(challengeLine(1, {}, []).text).toBe(`도전과제 0/${list.length}`);
  });
});
