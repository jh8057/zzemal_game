import { describe, expect, it } from 'vitest';
import cards from '../data/cards.json';
import field from '../data/forest-field.json';
import monsters from '../data/monsters.json';
import { hasSmallArt } from '../src/art/animals.ts';
import { legendArt, minionArt } from '../src/art/big.ts';
import { monsterSketch } from '../src/art/fierce.ts';
import { parseContent, type FoeEffect } from '../src/logic/content.ts';
import { c } from './helpers.ts';

const broken = (edit: (k: any, m: any, f: any) => void) => () => { const k = structuredClone(cards), m = structuredClone(monsters), f = structuredClone(field); edit(k, m, f); parseContent(k, m, f); };

describe('데이터', () => {
  it('틀린 데이터를 잡아낸다', () => {
    expect(broken((k) => { k.cards[0].play[0].do = 'boom'; })).toThrow('모르는 효과');
    expect(broken((k) => { k.cards[1].id = k.cards[0].id; })).toThrow('겹침');
    expect(broken((k) => { k.recipes[0].deck.newt = 1; })).toThrow('추천 덱');
    expect(broken((_, m) => { m.monsters[0].pattern.push('x'); })).toThrow('없는 기술');
    expect(broken((_, m) => { m.monsters[0].moves.claw.sign = m.monsters[0].moves.sniff.sign; })).toThrow('낌새');
    expect(broken((_, _m, f) => { f.nodes[0].x = 0; })).toThrow('걸을 수 없는 칸');
  });
  it('카드 글에 효과 수치가 빠짐없이 적혀 있다', () => {
    for (const k of Object.values(c.cards)) {
      const nums = [...(k.play ?? []), ...(k.end ?? []), ...(k.hit ?? []), ...(k.rest ?? [])].flatMap((e: any) => [e.n, e.atk, e.hp]).concat(k.grow ?? []).filter((n) => n);
      for (const n of nums) expect(k.text, `${k.name}: ${n}`).toContain(String(n));
    }
  });
  it('도감 글에 기술 수치가 빠짐없이 적혀 있다', () => {
    const nums = (list: FoeEffect[]): number[] => list.flatMap((e: any) => [...(e.n ? [e.n] : []), ...nums(e.then ?? []), ...nums(e.else ?? [])]);
    for (const m of Object.values(c.monsters)) for (const v of Object.values(m.moves)) {
      const listed = [...nums(v.act), ...(v.stance?.thorns ? [v.stance.thorns] : [])];
      for (const n of listed) expect(v.note, `${m.name} ${v.name}: ${n}`).toContain(String(n));
    }
  });
  it('모든 카드와 괴물에 그림이 있다', () => {
    for (const k of Object.values(c.cards)) expect(k.type === 'legend' ? !legendArt(k.id).includes('undefined') : hasSmallArt(k.id), k.id).toBe(true);
    for (const m of Object.values(c.monsters)) for (const v of Object.values(m.moves)) expect(monsterSketch(m.kind, v.pose)).not.toContain('undefined');
    for (const m of Object.keys(c.minions)) expect(minionArt(m)).toContain('<svg');
  });
});
