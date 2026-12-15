import { describe, expect, it } from 'vitest';
import { CHAPTERS, CLEAN_STREAK, COLS, ROWS } from '../src/config';
import { World } from '../src/logic/world';

const CH1 = { ...CHAPTERS[0], shapes: undefined };

function runWave(w: World, maxSeconds = 900): void {
  let t = 0;
  while (w.phase === 'wave' && t < maxSeconds) {
    w.step(1 / 30);
    t += 1 / 30;
  }
}

/** 적이 나오자마자 쓰러지도록 맵을 꽉 채운 판(시험 모드) */
function fortified(): World {
  const w = Object.assign(new World(CH1), { sandbox: true });
  w.gold = 1e6;
  const kinds = w.chapterTowers();
  for (let y = 0; y < ROWS; y++)
    for (let x = 0; x < COLS; x++)
      if (w.placeTower(kinds[(x + y) % kinds.length], { x, y }).ok) {
        const t = w.towers[w.towers.length - 1];
        w.upgradeTower(t.id);
        w.upgradeTower(t.id);
      }
  return w;
}

describe('무피해 연속 보너스', () => {
  it('10초 안에 막은 라운드 뒤에도 다음 라운드가 저절로 시작된다(예전에는 판이 멈췄다)', () => {
    const w = fortified();
    w.startRound();
    runWave(w);
    expect(w.phase).toBe('build');
    expect(w.time).toBeLessThan(10);
    expect(w.canCallNext()).toBe(true);
    for (let k = 0; w.phase === 'build' && k < 3000; k++) w.step(1 / 30);
    expect(w.phase).toBe('wave');
    expect(w.round).toBe(2);
  });

  it('새지 않고 막은 라운드가 이어질수록 보너스가 커지고 최대에서 멈춘다', () => {
    const w = fortified();
    const got: number[] = [];
    expect(CH1.finalRound).toBeGreaterThan(6);
    for (let r = 0; r < 6; r++) {
      // 1라운드는 직접 부르고, 그다음은 정비 초읽기가 끝나 저절로 시작할 때까지 둔다
      if (r === 0) w.startRound();
      for (let k = 0; w.phase === 'build' && k < 3000; k++) w.step(1 / 30);
      expect(w.phase).toBe('wave');
      const before = w.gold;
      runWave(w);
      expect(w.phase).toBe('build');
      // 처치 골드를 빼려고 kill 이벤트 골드를 더해 본다
      const kills = w.events.filter((e) => e.type === 'kill').reduce((a, e) => a + (e.type === 'kill' ? e.gold : 0), 0);
      w.events = [];
      got.push(w.gold - before - kills);
    }
    expect(w.cleanStreak).toBe(6);
    expect(got).toEqual([1, 2, 3, 4, 5, 6].map((n) => Math.min(CLEAN_STREAK.step * n, CLEAN_STREAK.max)));
  });

  it('한 마리라도 새면 연속이 끊기고 그 라운드는 보너스가 없다', () => {
    const w = new World(CH1); // 병사 없음: 전부 샌다
    w.campHp = 999;
    w.startRound();
    const before = w.gold;
    runWave(w);
    expect(w.record.leaks.length).toBeGreaterThan(0);
    expect(w.cleanStreak).toBe(0);
    expect(w.gold).toBe(before);
    expect(w.events.some((e) => e.type === 'message' && e.text.includes('무피해'))).toBe(false);
  });
});
