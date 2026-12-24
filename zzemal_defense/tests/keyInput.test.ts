import { expect, it } from 'vitest';
import { acceptKeyDown } from '../src/ui/keyInput';

it.each(['KeyP', 'KeyF', 'KeyM', 'Escape', 'Space', 'KeyU', 'Digit1'])(
  '%s 키를 계속 눌러도 한 번만 처리하고 다시 누르면 허용한다',
  (code) => {
    expect([false, true, true, false].map((repeat) => acceptKeyDown({ code, repeat }))).toEqual([
      true, false, false, true,
    ]);
  },
);

it.each(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'])('도감에서 %s 연속 이동을 허용한다', (code) => {
  expect(acceptKeyDown({ code, repeat: true })).toBe(true);
});
