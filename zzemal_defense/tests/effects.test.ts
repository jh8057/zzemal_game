import { describe, expect, it } from 'vitest';
import type Phaser from 'phaser';
import { drawEffects, type Effect } from '../src/ui/effects';

/** 그리기 호출 이름만 세는 가짜 Graphics(모든 메서드가 자기 자신을 돌려줘 이어 부르기 가능) */
function fakeGraphics() {
  const calls: string[] = [];
  const g: Record<string, unknown> = new Proxy(
    {},
    {
      get: (_t, name: string) => (..._args: unknown[]) => {
        calls.push(name);
        return g;
      },
    },
  );
  return { g: g as unknown as Phaser.GameObjects.Graphics, calls };
}

const base = { x: 3, y: 2, radius: 1, max: 0.5 };

describe('drawEffects', () => {
  it('수명이 다한 효과는 빼고 남은 것만 돌려준다', () => {
    const { g } = fakeGraphics();
    const list: Effect[] = [
      { ...base, kind: 'explosion', life: 0.05 },
      { ...base, kind: 'pulse', life: 0.4 },
    ];
    const alive = drawEffects(g, list, 0.1);
    expect(alive.map((e) => e.kind)).toEqual(['pulse']);
    expect(alive[0].life).toBeCloseTo(0.3);
  });

  it('효과 종류마다 무언가를 그린다', () => {
    const kinds: Effect[] = [
      { ...base, kind: 'explosion', life: 0.4 },
      { ...base, kind: 'pulse', life: 0.4 },
      { ...base, kind: 'pulse', life: 0.4, tiles: [{ x: 1, y: 1 }] },
      { ...base, kind: 'poof', life: 0.4, bits: [{ vx: 10, vy: -20, size: 3 }] },
      { ...base, kind: 'bolt', life: 0.4, points: [{ x: 1, y: 1 }, { x: 2, y: 2 }] },
      { ...base, kind: 'cloud', life: 0.4 },
      { ...base, kind: 'rain', life: 0.4 },
    ];
    for (const ef of kinds) {
      const { g, calls } = fakeGraphics();
      drawEffects(g, [ef], 0.01);
      expect(calls.length, ef.kind).toBeGreaterThan(0);
    }
  });
});
