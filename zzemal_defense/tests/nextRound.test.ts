import { expect, it } from 'vitest';
import { CHAPTERS, ROUND_EVENTS, roundEvent } from '../src/config';
import { nextRoundLabel } from '../src/ui/nextRound';

it('1챕터 첫 전투 중에는 2라운드 질주를 예고한다', () => {
  expect(nextRoundLabel(CHAPTERS[0], 1)).toBe('다음: 질주');
});

it('모든 챕터에서 보스와 일반 사건 예고가 실제 다음 라운드와 일치한다', () => {
  for (const ch of CHAPTERS) {
    for (let round = 2; round <= ch.finalRound; round++) {
      const event = roundEvent(ch, round);
      const label = nextRoundLabel(ch, round - 1);
      if (ch.bosses.some((boss) => boss.round === round)) expect(label).toBe('다음: 보스');
      else if (event) expect(label).toBe(`다음: ${ROUND_EVENTS[event].name}`);
    }
  }
});

it('무한 모드에서 사건이 없는 라운드는 기본 문구를 유지한다', () => {
  for (const ch of CHAPTERS) expect(nextRoundLabel(ch, ch.finalRound)).toBe('다음 라운드');
});
