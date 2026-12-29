import { describe, expect, it } from 'vitest';
import { EFFECT_KINDS } from '../src/logic/content.ts';
import { act, cloneNight, newNight, placeInto, preview, total, type Night } from '../src/logic/night.ts';
import { random } from '../src/logic/rng.ts';
import { cardWith, content, plain, powers, table } from './helpers.ts';

/** 손의 첫 카드를 놓기만 한다(악몽 차례 없음) */
const place = (s: Night, pos: number) => { placeInto(content, s, s.hand[0].uid, pos); return s; };
const P = plain.power;

describe('놓을 때 일어나는 효과', () => {
  it('buffAdjacent: 양옆만 커진다', () => {
    const c = cardWith('buffAdjacent');
    const s = place(table({ hand: [c.id], mine: [plain.id, plain.id, plain.id] }), 1);
    expect(powers(s.mine)).toEqual([P + c.n, c.power, P + c.n, P]);
  });
  it('buffAdjacent: 맨 끝에 놓으면 한쪽만 커진다', () => {
    const c = cardWith('buffAdjacent');
    expect(powers(place(table({ hand: [c.id], mine: [plain.id, plain.id] }), 0).mine)).toEqual([c.power, P + c.n, P]);
  });
  it('buffAll: 자기를 뺀 모두가 커진다', () => {
    const c = cardWith('buffAll');
    expect(powers(place(table({ hand: [c.id], mine: [plain.id, plain.id] }), 1).mine)).toEqual([P + c.n, c.power, P + c.n]);
  });
  it('selfPerAlly: 다른 인형 수만큼 커진다', () => {
    const c = cardWith('selfPerAlly');
    expect(place(table({ hand: [c.id], mine: [plain.id, plain.id, plain.id] }), 0).mine[0].power).toBe(c.power + 3 * c.n);
  });
  it('selfIfBehind: 놓기 전에 지고 있을 때만 커진다', () => {
    const c = cardWith('selfIfBehind');
    expect(place(table({ hand: [c.id], foe: [1] }), 0).mine[0].power).toBe(c.power + c.n);
    expect(place(table({ hand: [c.id], mine: [plain.id], foe: [P] }), 0).mine[0].power).toBe(c.power);
  });
  it('hitStrongest: 가장 센 악몽, 같으면 가장 왼쪽을 깎는다', () => {
    const c = cardWith('hitStrongest');
    expect(powers(place(table({ hand: [c.id], foe: [20, 30, 30] }), 0).foe)).toEqual([20, 30 - c.n, 30]);
  });
  it('hitAll: 모두 깎되 0 아래로는 내려가지 않는다', () => {
    const c = cardWith('hitAll');
    expect(powers(place(table({ hand: [c.id], foe: [20, 0] }), 0).foe)).toEqual([20 - c.n, 0]);
  });
  it('hitNext: 다음에 나올 악몽만 깎는다', () => {
    const c = cardWith('hitNext');
    const s = place(table({ hand: [c.id], foe: [20], queue: [20, 20] }), 0);
    expect([powers(s.foe), powers(s.queue)]).toEqual([[20], [20 - c.n, 20]]);
    expect(place(table({ hand: [c.id] }), 0).queue).toEqual([]);
  });
  it('token: 오른쪽에 생기고 이불을 넘치지 않는다', () => {
    const c = cardWith('token');
    const s = place(table({ hand: [c.id], mine: [plain.id, plain.id] }), 1);
    expect(powers(s.mine)).toEqual([P, c.power, ...Array(c.n).fill(c.tokenPower), P]);
    const full = place(table({ hand: [c.id], mine: Array(content.rules.boardLimit - 1).fill(plain.id) }), 0);
    expect(full.mine).toHaveLength(content.rules.boardLimit);
    expect(full.mine.every((d) => d.id !== null)).toBe(true);
  });
  it('draw: 덱에서 뽑고, 덱이 비면 아무 일도 없다', () => {
    const c = cardWith('draw');
    expect(place(table({ hand: [c.id], deck: [plain.id, plain.id, plain.id] }), 0).hand).toHaveLength(c.n);
    expect(place(table({ hand: [c.id] }), 0).hand).toHaveLength(0);
  });
});

describe('꿈이 끝날 때 일어나는 효과', () => {
  it('hold: 손에 있으면 자란다', () => {
    const c = cardWith('hold');
    const { state } = act(content, table({ hand: [c.id, plain.id], foe: [1] }), { type: 'pass' });
    expect(powers(state.hand)).toEqual([c.power + c.n, P]);
  });
  it('stay: 절반(내림)이 되어 남고 나머지는 떠난다', () => {
    const c = cardWith('stay');
    const { state } = act(content, table({ hand: [plain.id], mine: [plain.id, [c.id, 7]] }), { type: 'pass' });
    expect(powers(state.mine)).toEqual([3]);
  });
  it('loseBuffHand: 진 꿈에서만 손패를 키운다', () => {
    const c = cardWith('loseBuffHand');
    const after = (foe: number) => act(content, table({ hand: [plain.id], mine: [c.id], foe: [foe] }), { type: 'pass' }).state.hand[0].power;
    expect(after(c.power + 1)).toBe(P + c.n);
    expect(after(c.power)).toBe(P);
  });
});

describe('밤의 흐름', () => {
  it('내가 놓으면 악몽이 한 장 나오고, hit이 있으면 가장 센 인형을 깎는다', () => {
    const { state } = act(content, table({ hand: [plain.id, plain.id], mine: [[plain.id, 20]], queue: [{ power: 5, hit: 3 }, 5] }), { type: 'place', uid: 0, pos: 0 });
    expect([powers(state.mine), powers(state.foe), state.queue.length]).toEqual([[P, 17], [5], 1]);
  });
  it('악몽이 다 나온 뒤에도 계속 놓을 수 있다', () => {
    const s = table({ hand: [plain.id, plain.id, plain.id], foe: [99] });
    const one = act(content, s, { type: 'place', uid: 0, pos: 0 }).state;
    expect(one.dream).toBe(0);
    expect(act(content, one, { type: 'place', uid: 1, pos: 0 }).state.mine).toHaveLength(2);
  });
  it('그만 뒤에는 악몽이 나를 넘을 때까지만 나온다', () => {
    const { state } = act(content, table({ hand: [plain.id], mine: [[plain.id, 10]], queue: [6, 4, 3, 9] }), { type: 'pass' });
    expect(state.records[0]).toMatchObject({ mine: 10, foe: 13, won: false }); // 10:10은 아직 지지 않았으므로 한 장 더
  });
  it('힘이 같으면 내가 이긴다', () => {
    expect(act(content, table({ hand: [plain.id], mine: [[plain.id, 9]], foe: [9] }), { type: 'pass' }).state.records[0].won).toBe(true);
  });
  it('이불이 가득 차면 저절로 그만이 된다', () => {
    const s = table({ hand: [plain.id, plain.id], mine: Array(content.rules.boardLimit - 1).fill(plain.id), queue: [1, 1, 1] });
    const { state, frames } = act(content, s, { type: 'place', uid: 0, pos: 0 });
    expect(frames.some((f) => f.event.type === 'pass' && f.event.auto)).toBe(true);
    expect([state.dream, state.records[0].foe]).toEqual([1, 3]);
  });
  it('빈 손패면 저절로 그만이 되고, 새 꿈에도 손이 비면 밤이 끝까지 간다', () => {
    const { state } = act(content, table({ hand: [plain.id], queue: [1] }), { type: 'place', uid: 0, pos: 0 });
    expect(state.records[0].won).toBe(true);
    expect(state.result).toBe('lost');
  });
  it('두 꿈을 먼저 이기면 끝나고, 끝난 밤에는 행동할 수 없다', () => {
    const { state } = act(content, table({ hand: [plain.id], mine: [plain.id], dream: 1, records: [true] }), { type: 'pass' });
    expect(state.result).toBe('won');
    expect(() => act(content, state, { type: 'pass' })).toThrow();
  });
  it('꿈이 끝나면 정해진 장수를 더 뽑는다', () => {
    const { state } = act(content, table({ hand: [plain.id], deck: Array(5).fill(plain.id), foe: [1] }), { type: 'pass' });
    expect(state.hand).toHaveLength(1 + content.rules.drawAfterRound[0]);
  });
  it('없는 자리와 손에 없는 카드는 거절한다', () => {
    const s = table({ hand: [plain.id] });
    expect(() => act(content, s, { type: 'place', uid: 0, pos: 1 })).toThrow();
    expect(() => act(content, s, { type: 'place', uid: 99, pos: 0 })).toThrow();
  });
});

/** 모든 카드를 섞은 덱으로 아무렇게나 끝까지 둔다 */
function randomNight(seed: number, visit: (s: Night) => void = () => {}): Night {
  const dice = { rng: seed };
  const ids = Object.keys(content.cards), foes = Object.keys(content.enemies);
  const pick = (n: number) => Math.floor(random(dice) * n);
  let s = newNight(content, Array.from({ length: 14 }, () => ids[pick(ids.length)]), foes[pick(foes.length)], seed);
  while (!s.result) {
    visit(s);
    s = act(content, s, random(dice) < 0.12 ? { type: 'pass' } : { type: 'place', uid: s.hand[pick(s.hand.length)].uid, pos: pick(s.mine.length + 1) }).state;
  }
  return s;
}

describe('되풀이와 미리 보기', () => {
  it('같은 시드와 입력이면 결과가 같고, 원래 상태는 바뀌지 않는다', () => {
    for (let seed = 1; seed <= 50; seed++) {
      expect(randomNight(seed)).toEqual(randomNight(seed, (s) => {
        const before = cloneNight(s);
        act(content, s, { type: 'pass' });
        expect(s).toEqual(before);
      }));
    }
  });
  it('힘은 0 아래로 내려가지 않고 이불은 넘치지 않는다', () => {
    for (let seed = 1; seed <= 200; seed++) {
      randomNight(seed, (s) => {
        expect(s.mine.length).toBeLessThanOrEqual(content.rules.boardLimit);
        expect(Math.min(...powers([...s.hand, ...s.mine, ...s.foe, ...s.queue]))).toBeGreaterThanOrEqual(0);
      });
    }
  });
  it('모든 카드에서 미리 본 힘 합이 놓은 직후와 같다', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 60; seed++) {
      randomNight(seed, (s) => {
        for (const d of s.hand) for (let pos = 0; pos <= s.mine.length; pos++) {
          const p = preview(content, s, d.uid, pos);
          // 실제로 놓은 기록에서 악몽이 나오거나 꿈이 끝나기 바로 앞의 모습
          const { frames } = act(content, s, { type: 'place', uid: d.uid, pos });
          const next = frames.findIndex((f) => f.event.type === 'foe' || f.event.type === 'pass');
          const after = (next < 0 ? frames : frames.slice(0, next)).at(-1)!.view;
          expect([p.mine, p.foe]).toEqual([total(after.mine), total(after.foe)]);
          seen.add(d.id!);
        }
      });
    }
    expect(seen.size).toBe(Object.keys(content.cards).length);
  });
  it('미리 보기는 뽑을 카드가 무엇인지 알리지 않는다', () => {
    const c = cardWith('draw');
    const look = (deck: string[]) => preview(content, table({ hand: [c.id], deck }), 0, 0);
    expect(look([plain.id, 'whale'])).toEqual(look(['whale', plain.id]));
    expect(look([plain.id, 'whale']).draws).toBe(c.n);
  });
  it('데이터의 카드가 효과 12종을 모두 쓴다', () => {
    for (const kind of EFFECT_KINDS) expect(cardWith(kind).id).toBeTruthy();
  });
});
