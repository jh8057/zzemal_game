import { describe, expect, it } from 'vitest';
import { SOUNDS, Sfx } from '../src/audio/sfx';

// 실제 소리 장치 없이 몇 번 울렸는지만 세는 가짜 AudioContext
function fakeContext() {
  const made = { osc: 0 };
  const param = { setValueAtTime() {}, exponentialRampToValueAtTime() {} };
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
  return { ctx: ctx as unknown as AudioContext, made };
}

function memStore() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
}

describe('효과음', () => {
  it('소리마다 음이 하나 이상 있다', () => {
    for (const notes of Object.values(SOUNDS)) expect(notes.length).toBeGreaterThan(0);
  });

  it('소리를 내면 음 수만큼 발진기를 만든다', () => {
    const { ctx, made } = fakeContext();
    const sfx = new Sfx(memStore(), () => ctx);
    expect(sfx.play('win')).toBe(true);
    expect(made.osc).toBe(SOUNDS.win.length);
  });

  it('처치 소리는 너무 빨리 겹치면 건너뛴다', () => {
    const { ctx } = fakeContext();
    const sfx = new Sfx(memStore(), () => ctx);
    expect(sfx.play('kill', 1)).toBe(true);
    expect(sfx.play('kill', 1.01)).toBe(false);
    expect(sfx.play('kill', 1.2)).toBe(true);
    // 간격 제한이 없는 소리는 매번 난다
    expect(sfx.play('build', 1.2)).toBe(true);
    expect(sfx.play('build', 1.2)).toBe(true);
  });

  it('끄면 소리를 내지 않고, 끈 상태가 저장된다', () => {
    const store = memStore();
    const { ctx, made } = fakeContext();
    const sfx = new Sfx(store, () => ctx);
    expect(sfx.toggleMute()).toBe(true);
    expect(sfx.play('build')).toBe(false);
    expect(made.osc).toBe(0);
    expect(new Sfx(store, () => ctx).muted).toBe(true);
  });

  it('AudioContext가 없는 환경에서도 터지지 않는다', () => {
    const sfx = new Sfx(memStore(), () => null);
    expect(sfx.play('build')).toBe(false);
  });
});
