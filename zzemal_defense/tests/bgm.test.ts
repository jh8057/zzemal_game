import { describe, expect, it } from 'vitest';
import { Bgm, TRACKS, notesAt, stepSeconds, type Mood } from '../src/audio/bgm';

// 실제 소리 장치 없이 시계를 직접 돌리고, 발진기 수만 세는 가짜 AudioContext
function fakeContext() {
  const made = { osc: 0 };
  const param = { setValueAtTime() {}, exponentialRampToValueAtTime() {}, cancelScheduledValues() {} };
  const node = () => ({ connect: (n: unknown) => n });
  const ctx = {
    state: 'running',
    currentTime: 0,
    destination: {},
    resume: async () => {},
    createOscillator: () => {
      made.osc++;
      return { ...node(), type: 'sine', frequency: param, start() {}, stop() {} };
    },
    createGain: () => ({ ...node(), gain: param }),
  };
  return { ctx, made };
}

const MOODS: Mood[] = ['calm', 'battle', 'boss'];

describe('배경 음악', () => {
  it('악구마다 음이 있고, 칸 수만큼 돌고 돈다', () => {
    for (const m of MOODS) {
      const t = TRACKS[m];
      expect(t.melody.length).toBe(16);
      expect(t.bass.length).toBe(16);
      expect(t.melody.some((n) => n !== null)).toBe(true);
      expect(notesAt(m, 3)).toEqual(notesAt(m, 3 + 16));
      for (let i = 0; i < 16; i++) for (const n of notesAt(m, i)) expect(n.freq).toBeGreaterThan(20);
    }
  });

  it('전투는 정비보다, 보스는 전투보다 빠르다', () => {
    expect(stepSeconds('battle')).toBeLessThan(stepSeconds('calm'));
    expect(stepSeconds('boss')).toBeLessThan(stepSeconds('battle'));
  });

  it('첫 입력 전에는 아무것도 만들지 않는다', () => {
    let made = 0;
    const bgm = new Bgm(() => {
      made++;
      return null;
    });
    expect(bgm.update('calm', false)).toBe(0);
    expect(made).toBe(0);
  });

  it('시간이 흐르는 만큼 음을 예약하고, 끄면 멈춘다', () => {
    const { ctx, made } = fakeContext();
    const bgm = new Bgm(() => ctx as unknown as AudioContext);
    bgm.unlock();
    bgm.update('calm', false);
    const first = made.osc;
    expect(first).toBeGreaterThan(0);
    // 같은 시각에 다시 불러도 중복 예약하지 않는다
    bgm.update('calm', false);
    expect(made.osc).toBe(first);
    ctx.currentTime = stepSeconds('calm') * 16;
    bgm.update('calm', false);
    expect(made.osc).toBeGreaterThan(first);
    // 소리를 끄면 새 음을 예약하지 않는다
    const before = made.osc;
    bgm.update('calm', true);
    ctx.currentTime += 5;
    expect(bgm.update('calm', true)).toBe(0);
    expect(made.osc).toBe(before);
    expect(bgm.current).toBe(null);
  });

  it('분위기가 바뀌면 새 악구를 처음부터 튼다', () => {
    const { ctx } = fakeContext();
    const bgm = new Bgm(() => ctx as unknown as AudioContext);
    bgm.unlock();
    bgm.update('calm', false);
    expect(bgm.current).toBe('calm');
    ctx.currentTime = 1;
    bgm.update('boss', false);
    expect(bgm.current).toBe('boss');
  });
});
