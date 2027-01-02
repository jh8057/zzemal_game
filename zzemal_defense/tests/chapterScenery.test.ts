import { describe, expect, it } from 'vitest';
import { CHAPTERS } from '../src/config';
import { World } from '../src/logic/world';
import { CHAPTER_SCENERY, sceneryFits, sceneryParticle } from '../src/art/chapterScenery';

describe('챕터 배경 장식', () => {
  it('10챕터 각각 고유 랜드마크와 연출을 가진다', () => {
    expect(Object.keys(CHAPTER_SCENERY).map(Number)).toEqual(CHAPTERS.map(c => c.id));
    expect(new Set(Object.values(CHAPTER_SCENERY).map(s => s?.effect)).size).toBe(CHAPTERS.length);
  });
  for (const [id, scenery] of Object.entries(CHAPTER_SCENERY)) {
    if (!scenery) continue;
    it(`${id}챕터 랜드마크는 길과 배치 칸을 덮지 않는다`, () => {
      const w = new World(CHAPTERS[Number(id) - 1]);
      expect(sceneryFits(w, scenery)).toBe(true);
      expect(sceneryFits(w, { ...scenery, x: -1 })).toBe(false);
      for (const tile of w.map.pathTiles) expect(sceneryFits(w, { ...scenery, ...tile, width: 1, height: 1 })).toBe(false);
    });
    it(`${id}챕터 입자는 제한된 수, 결정적 위치, 맵 안에서만 움직인다`, () => {
      expect(scenery.count).toBeGreaterThan(0);
      expect(scenery.count).toBeLessThanOrEqual(24);
      for (let i = 0; i < scenery.count; i++) {
        const a = sceneryParticle(scenery, i, 123.5, 960, 576);
        expect(a).toEqual(sceneryParticle(scenery, i, 123.5, 960, 576));
        expect(a).not.toEqual(sceneryParticle(scenery, i, 124.5, 960, 576));
        expect(a.x).toBeGreaterThanOrEqual(12); expect(a.x).toBeLessThanOrEqual(948);
        expect(a.y).toBeGreaterThanOrEqual(12); expect(a.y).toBeLessThanOrEqual(564);
      }
    });
  }
});
