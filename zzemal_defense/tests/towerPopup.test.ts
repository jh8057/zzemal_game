import { describe, expect, it } from 'vitest';
import { CHAPTERS, soldierMaxHp, type TowerKind } from '../src/config';
import { World } from '../src/logic/world';
import { towerPopupLines } from '../src/ui/towerPopup';

// 타워 창 글 줄(2026-12-15): GameScene에서 src/ui/towerPopup.ts로 떼어 내며 동작이 그대로인지 확인한다.
const W = (chapter: (typeof CHAPTERS)[number]): World => Object.assign(new World(chapter), { sandbox: true, gold: 5000 });

/** 첫 길 가운데 옆에 타워 하나를 짓는다 */
function place(w: World, kind: TowerKind) {
  const path = w.map.paths[0];
  const mid = path[Math.floor(path.length / 2)];
  const spots = [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, -1], [1, -1], [-1, 1]].map(([dx, dy]) => ({ x: mid.x + dx, y: mid.y + dy }));
  expect(spots.some((p) => w.placeTower(kind, p).ok)).toBe(true);
  return w.towers[w.towers.length - 1];
}

describe('타워 창 글 줄', () => {
  it('화살 타워: 피해·재사용·준 피해, 마지막 줄은 다음 단계', () => {
    const w = W({ ...CHAPTERS[6], shapes: undefined });
    const t = place(w, 'arrow');
    const lines = towerPopupLines(w, t);
    expect(lines.some((l) => l.startsWith('피해 ') && l.includes('사거리'))).toBe(true);
    expect(lines.some((l) => l.startsWith('재사용 '))).toBe(true);
    expect(lines).toContain('이번 판 준 피해 0');
    expect(lines[lines.length - 1]).toMatch(/^(다음 단계|영웅 각성): /);
  });

  it('북 타워: 피해 증가 줄만 있고 준 피해 줄은 없다', () => {
    const w = W({ ...CHAPTERS[6], shapes: undefined });
    const t = place(w, 'drum');
    const lines = towerPopupLines(w, t);
    expect(lines.some((l) => /^옆 병사 피해 \+\d+%/.test(l))).toBe(true);
    expect(lines.some((l) => l.startsWith('피해 '))).toBe(false);
    expect(lines.some((l) => l.startsWith('이번 판 준 피해'))).toBe(false);
  });

  it('최고 단계면 다음 단계 줄이 없다', () => {
    const w = W({ ...CHAPTERS[6], shapes: undefined });
    const t = place(w, 'arrow');
    while (w.upgradeCost(t) !== null) expect(w.upgradeTower(t.id).ok).toBe(true);
    expect(towerPopupLines(w, t).some((l) => /^(다음 단계|영웅 각성): /.test(l))).toBe(false);
  });

  it('칸 모양 범위 챕터의 서리 타워: 사거리 숫자 대신 범위 칸 수', () => {
    const ch = CHAPTERS.find((c) => c.shapes);
    expect(ch).toBeDefined();
    const w = W(ch!);
    const t = place(w, 'frost');
    const lines = towerPopupLines(w, t);
    expect(lines).toContain('범위: 둘레 칸');
    expect(lines.some((l) => /사거리 [\d.]+/.test(l))).toBe(false);
    expect(lines.some((l) => /범위 \d+칸/.test(l))).toBe(true);
  });
});

// 길막 정보(2026-12-28): 남은 체력·붙잡은 적·버틸 시간
describe('타워 창 길막 정보', () => {
  const corridor = (id: string) => {
    const w = new World({ ...CHAPTERS[1], shapes: undefined }, ['C......S'], [id]);
    w.gold = 5000;
    expect(w.placeSoldier(id, { x: 3, y: 0 }).ok).toBe(true);
    return { w, t: w.towers[0] };
  };

  it('안 맞고 있으면 체력과 붙잡을 수 있는 수만, 강화로 늘 체력도 함께 보인다', () => {
    const { w, t } = corridor('danbi');
    const max = soldierMaxHp('shield', 1);
    const lines = towerPopupLines(w, t);
    expect(lines).toContain(`체력 ${max}/${max} (강화 +${soldierMaxHp('shield', 2) - max})`);
    expect(lines).toContain('붙잡은 적 0/3');
    expect(lines).toContain('공격받지 않음');
    expect(lines.some((l) => l.startsWith('맞는 중'))).toBe(false);
    while (w.upgradeCost(t) !== null) expect(w.upgradeTower(t.id).ok).toBe(true);
    expect(towerPopupLines(w, t)).toContain(`체력 ${t.maxHp}/${t.maxHp}`);
    expect(towerPopupLines(w, t)).toContain('붙잡은 적 0/4');
  });

  it('맞는 중에 보이는 초당 피해가 실제로 깎이는 체력과 같다', () => {
    const { w, t } = corridor('danbi');
    while (t.level < 3) expect(w.upgradeTower(t.id).ok).toBe(true); // 받는 피해가 줄어든 상태로 잰다
    w.startRound();
    let checked = 0;
    for (let i = 0; i < 60 * 30 && w.towers.includes(t); i++) {
      const before = t.hp;
      w.step(1 / 60);
      expect(w.heldCount(t)).toBeLessThanOrEqual(w.holdCap(t));
      const lost = before - t.hp;
      if (lost <= 0 || t.hp <= 0) continue;
      // 이번 걸음에 쓰러진 적이 있으면 지금 맞는 피해는 그만큼 작다
      expect(w.damageTaken(t)).toBeLessThanOrEqual(lost * 60 + 1e-6);
      if (Math.abs(w.damageTaken(t) - lost * 60) < 1e-6) checked++;
      expect(towerPopupLines(w, t).some((l) => /^맞는 중: 초당 −\d+ · 약 \d+초 버팀$/.test(l))).toBe(w.damageTaken(t) > 0);
    }
    expect(checked).toBeGreaterThan(60);
  });
});
