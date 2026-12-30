import { describe, expect, it } from 'vitest';
import { SOLDIERS, TOWERS, type Soldier, type TowerKind } from '../src/config';
import { CLASS_PARTS, SOLDIER_STYLE, SOLDIER_STYLES, partsOf } from '../src/art/soldierParts';

describe('병사 그림 부품(src/art/soldierParts)', () => {
  it('병과마다 머리 모양과 무기가 달라 윤곽으로 구별된다', () => {
    const kinds = Object.keys(TOWERS) as TowerKind[];
    expect(new Set(kinds.map((k) => CLASS_PARTS[k].hood)).size).toBe(kinds.length);
    expect(new Set(kinds.map((k) => CLASS_PARTS[k].gear)).size).toBe(kinds.length);
  });

  it('적지 않은 부품은 병과 기본값, 적은 부품은 그대로 쓴다', () => {
    const base = SOLDIERS.find((s) => s.id === 'dodam')!;
    expect(partsOf(base)).toEqual(CLASS_PARTS.arrow);
    const changed: Soldier = { ...base, look: { ...base.look, hood: 'mushroom', face: 'sleepy' } };
    expect(partsOf(changed)).toEqual({ ...CLASS_PARTS.arrow, hood: 'mushroom', face: 'sleepy' });
  });

  it('게임에 쓰는 그림체가 시안 목록에 있다', () => {
    expect(SOLDIER_STYLES[SOLDIER_STYLE]).toBeTruthy();
  });
});
