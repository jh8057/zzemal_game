import { ROUND_EVENTS, roundEvent, type Chapter } from '../config';

/** 전투 중 미리 부르기 버튼에 다음 라운드의 위험을 예고한다. */
export function nextRoundLabel(chapter: Chapter, currentRound: number): string {
  const next = currentRound + 1;
  if (chapter.bosses.some((boss) => boss.round === next)) return '다음: 보스';
  const event = roundEvent(chapter, next);
  return event ? `다음: ${ROUND_EVENTS[event].name}` : '다음 라운드';
}
