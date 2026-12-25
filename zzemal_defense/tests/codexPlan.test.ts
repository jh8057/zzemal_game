import { expect, it } from 'vitest';
import { CHAPTERS, ENEMIES, defaultDeck, soldierById, towerOrigin } from '../src/config';
import { airUnits, breach, budget, enemyList, filters, schedule, unitStatus } from '../src/ui/codexPlan';
import { codexMove, codexTowerOrder } from '../src/ui/codexNav';
import { hitsFlying } from '../src/logic/counters';

const ch = CHAPTERS[2];
const deck = defaultDeck(ch);

it('챕터와 특성 필터는 빈 목록을 만들지 않고 조건에 맞는 적만 남긴다', () => {
  for (const chapter of CHAPTERS) {
    for (const filter of filters) expect(enemyList(chapter, filter).length).toBeGreaterThan(0);
    for (const entry of enemyList(chapter, '이 챕터')) expect(entry.chapters).toContain(chapter.id);
  }
  for (const e of enemyList(ch, '장갑')) expect(ENEMIES[e.kind].armor).toBeGreaterThan(0);
  for (const e of enemyList(ch, '비행')) expect(ENEMIES[e.kind].flying).toBe(true);
  for (const e of enemyList(ch, '보스')) expect(ENEMIES[e.kind].boss).toBe(true);
});

it('보스 출현 일정이 각 챕터 설정과 일치한다', () => {
  for (const chapter of CHAPTERS)
    for (const boss of chapter.bosses) expect(schedule(chapter, boss.kind)).toContain(`${boss.round}R `);
});

it('진지 체력과 통과 피해가 같을 때부터 패배를 경고한다', () => {
  const loss = ENEMIES.mushroom.leak;
  expect(breach(loss, 'mushroom')).toContain('패배');
  expect(breach(loss + 1, 'mushroom')).toContain('→ 1');
  expect(breach(0, 'mushroom')).toBe('진지 함락');
});

it('대공 바로가기는 해당 챕터에서 열린 대공 병과만 제공한다', () => {
  for (const chapter of CHAPTERS) {
    const available = airUnits(chapter, defaultDeck(chapter));
    expect(available.length).toBeGreaterThan(0);
    for (const k of available) {
      expect(hitsFlying(k)).toBe(true);
      expect(towerOrigin(k).chapter).toBeLessThanOrEqual(chapter.id);
    }
  }
});

it('필터 결과의 시작과 끝을 기준으로 이동한다', () => {
  expect(codexMove('enemy', 2, 'Home', 3)).toBe(0);
  expect(codexMove('enemy', 0, 'End', 3)).toBe(2);
  expect(codexMove('enemy', 0, 'ArrowLeft', 3)).toBe(2);
  expect(codexMove('enemy', 2, 'ArrowRight', 3)).toBe(0);
});

it('편성된 병사와 미편성 및 잠긴 병과를 구분한다', () => {
  for (const id of deck) {
    const s = soldierById(id);
    expect(unitStatus(ch, deck, s.cls)).toContain(s.name);
    expect(unitStatus(ch, [], s.cls)).toBe('미편성');
  }
  for (const k of codexTowerOrder())
    if (towerOrigin(k).chapter > 1) expect(unitStatus(CHAPTERS[0], [], k)).toContain('해금');
});

it('신규 궁수의 누적 투자와 잔액 부족분, 판매 환급을 단계별로 계산한다', () => {
  const prices = budget('arrow', 95);
  expect(prices[1]).toEqual({ total: 95, short: 0, refund: 57 });
  expect(prices[2]).toEqual({ total: 175, short: 80, refund: 105 });
  expect(prices[3].total).toBe(395);
});

it('보스가 두 차례 분열해 나온 조각을 직접 출현 수에 더하지 않는다', () => {
  const ch = CHAPTERS.find((c) => c.bosses.some((b) => b.kind === 'jellyking'))!;
  const bossOnly = { ...ch, wave: { ...ch.wave, specials: [] } };
  expect(schedule(bossOnly, 'jellet')).toContain('4R 분열');
});
