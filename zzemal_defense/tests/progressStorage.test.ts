import { expect, it } from 'vitest';
import { loadProgress, recordClear } from '../src/logic/progress';

it('저장 공간이 부족해도 이번 판에는 갱신된 별점과 다른 챕터 기록을 함께 돌려준다', () => {
  const saved = new Map<string, string>();
  const storage = {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem(key: string, value: string) {
      saved.set(key, value);
    },
  };
  recordClear(1, 1, storage);
  recordClear(2, 2, storage);

  const full = {
    ...storage,
    setItem() {
      throw new DOMException('Storage full', 'QuotaExceededError');
    },
  };
  expect(recordClear(1, 3, full)).toEqual({ 1: 3, 2: 2 });
  expect(loadProgress(storage)).toEqual({ 1: 1, 2: 2 });
});
