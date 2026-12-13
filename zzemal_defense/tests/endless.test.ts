import { describe, expect, it } from 'vitest';
import { CHAPTERS, COLS, ROWS } from '../src/config';
import { buildWave } from '../src/logic/waves';
import { World } from '../src/logic/world';
import { loadEndlessBest, recordEndless } from '../src/logic/endless';

const CH1 = { ...CHAPTERS[0], shapes: undefined };

function runWave(w: World, maxSeconds = 900): void {
  let t = 0;
  while (w.phase === 'wave' && t < maxSeconds) {
    w.step(1 / 30);
    t += 1 / 30;
  }
}

/** 마지막 라운드 직전까지 건너뛴 뒤, 적이 둥지에서 나오자마자 쓰러지도록 맵을 꽉 채운다 */
function wonWorld(): World {
  // 병사 제한 없이 맵을 꽉 채우려고 시험 모드(덱·1회 배치 규칙 끔)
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
  w.round = CH1.finalRound - 1;
  w.startRound();
  runWave(w);
  return w;
}

describe('끝없이 버티기', () => {
  it('깨기 전에는 이어 갈 수 없다', () => {
    const w = new World(CH1);
    expect(w.continueEndless().ok).toBe(false);
    expect(w.endless).toBe(false);
  });

  it('깬 뒤 이어 가면 마지막 라운드를 넘겨도 이기지 않고 계속된다', () => {
    const w = wonWorld();
    expect(w.phase).toBe('won');
    expect(w.continueEndless().ok).toBe(true);
    expect(w.phase).toBe('build');
    expect(w.endlessCleared).toBe(0);
    w.startRound();
    expect(w.round).toBe(CH1.finalRound + 1);
    runWave(w);
    expect(w.phase).toBe('build');
    expect(w.endlessCleared).toBe(1);
  });

  it('질 때 막아 낸 라운드만 센다(지금 싸우던 라운드는 빼고)', () => {
    const w = wonWorld();
    w.continueEndless();
    w.startRound();
    runWave(w);
    w.towers = [];
    w.campHp = 1;
    w.startRound();
    runWave(w);
    expect(w.phase).toBe('lost');
    expect(w.endlessCleared).toBe(1);
  });

  it('마지막 라운드 뒤 무리도 수가 계속 는다', () => {
    const lanes = 1;
    const last = buildWave(CH1, CH1.finalRound, lanes).filter((s) => !s.elite).length;
    const after = buildWave(CH1, CH1.finalRound + 3, lanes).length;
    expect(after).toBeGreaterThan(last - CH1.bosses.filter((b) => b.round === CH1.finalRound).length);
  });

  it('최고 기록을 저장하고 더 낮은 기록으로 덮어쓰지 않는다', () => {
    const m = new Map<string, string>();
    const s = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
    expect(loadEndlessBest(s)).toEqual({});
    recordEndless(1, 4, s);
    recordEndless(1, 2, s);
    recordEndless(3, 7, s);
    expect(loadEndlessBest(s)).toEqual({ 1: 4, 3: 7 });
    m.set('zzemal-defense:endless:v1', '{oops');
    expect(loadEndlessBest(s)).toEqual({});
    expect(loadEndlessBest(undefined)).toEqual({});
  });
});
