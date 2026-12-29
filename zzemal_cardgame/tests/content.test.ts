import { describe, expect, it } from 'vitest';
import { parseContent } from '../src/logic/content.ts';
import { cardFile, content, enemyFile } from './helpers.ts';

const broken = (change: (cards: any, enemies: any) => void) => () => {
  const c = structuredClone(cardFile), e = structuredClone(enemyFile);
  change(c, e);
  return parseContent(c, e);
};

describe('데이터 검사', () => {
  it('지금 데이터는 통과한다', () => {
    expect(content.starterDeck.length).toBeGreaterThanOrEqual(content.rules.openingHand);
  });
  it.each<[string, (c: any, e: any) => void, RegExp]>([
    ['모르는 효과', (c) => (c.cards[2].effects[0].do = 'explode'), /모르는 효과 explode/],
    ['효과 수치 없음', (c) => delete c.cards[2].effects[0].n, /n이 없음/],
    ['겹치는 카드 id', (c) => (c.cards[1].id = c.cards[0].id), /카드 id가 겹침/],
    ['겹치는 악몽 id', (_, e) => (e.enemies[1].id = e.enemies[0].id), /악몽 id가 겹침/],
    ['시작 덱에 없는 카드', (c) => (c.starterDeck.ghost = 1), /시작 덱에 없는 카드: ghost/],
    ['꿈 수가 틀림', (_, e) => e.enemies[0].rounds.pop(), /꿈이 3개가 아님/],
    ['규칙 수치 없음', (_, e) => delete e.rules.boardLimit, /boardLimit/],
    ['밤보다 악몽이 적음', (_, e) => (e.enemies = e.enemies.filter((x: any) => x.tier !== 3)), /3단계 악몽이 모자람/],
  ])('%s을(를) 잡는다', (_, change, message) => {
    expect(broken(change)).toThrow(message);
  });
  it('여러 오류를 한 번에 알려 준다', () => {
    expect(broken((c) => { c.starterDeck.ghost = 1; c.cards[2].effects[0].do = 'x'; })).toThrow(/데이터 오류 2개/);
  });
});
