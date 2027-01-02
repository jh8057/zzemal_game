import { describe, expect, it } from 'vitest';
import swamp from '../data/swamp.json';
import { allyArt, hasSmallArt, isAlly } from '../src/art/spells.ts';
import { hasSwampMonster, swampMonsterArt, swampPropArt } from '../src/art/swamp.ts';
import { c } from './helpers.ts';

// 늪은 아직 게임에 이어지지 않았다(C13~C16). 여기서는 기획 데이터가 원칙과 어긋나지 않는지만 본다.
const KNOWN = new Set(['strike', 'direct', 'sweep', 'snipe', 'mend', 'bind', 'dizzy', ...Object.keys(swamp.newEffects)]);
const all = (list: any[]): any[] => list.flatMap((e) => [e, ...all(e.then ?? []), ...all(e.else ?? [])]);

describe('늪 기획 데이터', () => {
  it('괴물마다 낌새가 겹치지 않고, 낌새에 수치나 기술 이름이 없다', () => {
    for (const m of swamp.monsters) {
      const moves = Object.values(m.moves);
      expect(new Set(moves.map((v) => v.sign)).size, m.id).toBe(moves.length);
      for (const v of moves) { expect(v.sign).not.toMatch(/\d/); expect(v.sign, m.id).not.toContain(v.name); }
      for (const k of [...m.pattern, ...(m.pattern2 ?? [])]) expect(m.moves, `${m.id}.${k}`).toHaveProperty(k);
      for (const k of Object.keys(m.moves)) expect([...m.pattern, ...(m.pattern2 ?? [])], `${m.id}.${k}`).toContain(k);
    }
  });
  it('기술은 설명이 있는 효과만 쓰고, 도감 글에 수치가 모두 있다', () => {
    for (const m of swamp.monsters) for (const v of Object.values(m.moves) as any[]) {
      for (const e of all(v.act)) {
        expect(KNOWN, `${m.id}: ${e.do}`).toContain(e.do);
        for (const n of [e.n, e.min, e.max]) if (n) expect(v.note, `${m.name} ${v.name}: ${n}`).toContain(String(n));
      }
      for (const k of Object.keys(v.stance ?? {})) expect(swamp.newStances).toHaveProperty(k);
      if (v.stance?.shell) expect(v.note).toContain(String(v.stance.shell));
    }
  });
  it('환경 규칙 글의 수치가 데이터와 같다', () => expect(swamp.chapter.rule.match(/\d+/g)!.every((n) => +n === swamp.chapter.mud)).toBe(true));
  it('괴물마다 그림이 있다', () => {
    for (const m of swamp.monsters) { expect(hasSwampMonster(m.kind), m.kind).toBe(true); expect(swampMonsterArt(m.kind)).toContain('class="head"'); }
  });
  it('새 카드는 무리마다 셋이고, 있는 카드와 겹치지 않으며, 바꾸는 판단이 하나씩 있다', () => {
    expect(swamp.cards).toHaveLength(12);
    for (const clan of Object.keys(c.clans)) expect(swamp.cards.filter((k) => k.clan === clan), clan).toHaveLength(3);
    for (const k of [...swamp.cards, swamp.legend]) {
      expect(c.cards, k.id).not.toHaveProperty(k.id);
      expect(Object.values(c.cards).map((x) => x.name)).not.toContain(k.name);
      expect(['자리', '순서', '참기', '되돌리기']).toContain(k.judge);
      expect(k.cost).toBeGreaterThan(0); expect(k.cost).toBeLessThanOrEqual(c.rules.maxMana);
    }
  });
  it('새 카드와 맵의 물건마다 그림이 있고, 동료는 눈이 있어 카드에 얼굴이 맞는다', () => {
    for (const k of swamp.cards) {
      expect(hasSmallArt(k.id), k.id).toBe(true); expect(isAlly(k.id), k.id).toBe(k.type === 'ally');
      if (k.type === 'ally') expect(allyArt(k.id), k.id).toMatch(/translate\([\d.]+ [\d.]+\) scale\([\d.]+\)"><path d="M-9 -4/); // gallery.ts의 faceArt가 찾는 눈
    }
    for (const id of ['vines', 'sluice', 'deep', 'pillar', 'raft']) expect(swampPropArt(id)).not.toContain('undefined');
  });
});
