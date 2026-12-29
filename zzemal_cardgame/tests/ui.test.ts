import { expect, it } from 'vitest';
import { HOLD } from '../src/ui/night-view.ts';

it('악몽 한 장이 나오는 연출은 1초를 넘지 않는다', () => {
  expect(HOLD.foe + HOLD.hit).toBeLessThanOrEqual(1000);
});
