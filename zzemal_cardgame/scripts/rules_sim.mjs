// 규칙 확인용 시뮬레이션. 게임과 같은 규칙(src/logic)을 봇 셋으로 돌린다.
// 실행: node scripts/rules_sim.mjs [판 수]  (Node 22.18 이상)
import { readFileSync } from 'node:fs';
import { parseContent } from '../src/logic/content.ts';
import { drawOffer } from '../src/logic/journey.ts';
import { actInto, canPlace, cloneNight, effectOf, newNight, placeInto, total } from '../src/logic/night.ts';
import { random, shuffle as shuffleWith } from '../src/logic/rng.ts';
const load = (f) => JSON.parse(readFileSync(new URL(`../data/${f}`, import.meta.url)));
const content = parseContent(load('cards.json'), load('enemies.json'));
const { cards, starterDeck, run, rules } = content;
const enemies = Object.values(content.enemies);
const N = Number(process.argv[2] ?? 1000);

const dice = { rng: 1 };
const rnd = () => random(dice);
const newSeed = () => Math.floor(rnd() * 2 ** 32);
const shuffle = (a) => shuffleWith(dice, a);
const eff = (d, name) => effectOf(content, d, name);
const wins = (s) => s.records.filter((r) => r.won).length;
const losses = (s) => s.records.length - wins(s);
const lead = (s) => total(s.mine) - total(s.foe) - (s.queue[0]?.power ?? 0);

// 카드 한 장을 어디에 놓을 때 점수 차가 가장 많이 벌어지는지
function bestPos(s, idx) {
  let best = { gain: -99, pos: 0 };
  const before = lead(s);
  // 자리에 따라 결과가 달라지는 효과는 buffAdjacent뿐이라, 나머지는 한 자리만 본다
  const lastPos = eff(s.hand[idx], 'buffAdjacent') ? s.mine.length : 0;
  for (let p = 0; p <= lastPos; p++) {
    const t = cloneNight(s);
    placeInto(content, t, t.hand[idx].uid, p);
    const gain = lead(t) - before;
    if (gain > best.gain) best = { gain, pos: p };
  }
  return best;
}
// 봇: 결과 = {card, pos} 또는 null(그만)
const bots = {
  random: (s) => (s.hand.length && rnd() > 0.15 ? { i: Math.floor(rnd() * s.hand.length), pos: s.mine.length } : null),
  // 눈앞의 꿈을 무조건 이기려 드는 봇
  greedy: (s) => {
    if (!s.queue.length && total(s.mine) >= total(s.foe)) return null;
    const o = s.hand.map((_, i) => ({ i, ...bestPos(s, i) })).sort((a, b) => b.gain - a.gain)[0];
    return o ?? null;
  },
  // 버릴 꿈을 정하고, 이길 꿈은 필요한 만큼만 쓰는 봇
  planner: (s) => {
    if (s.drop === s.dream && losses(s) === 0) return null;
    const need = total(s.foe) + total(s.queue) - total(s.mine); // 버릇을 외운 숙련자 가정
    if (need <= 0) return null;
    const last = s.dream === 2 || wins(s) === 1 && losses(s) === 1;
    const opts = s.hand.map((c, i) => ({ i, hold: !!eff(c, 'hold') && !last, ...bestPos(s, i) }));
    const enough = opts.filter((o) => o.gain >= need).sort((a, b) => a.hold - b.hold || a.gain - b.gain)[0];
    return enough ?? opts.sort((a, b) => a.hold - b.hold || b.gain - a.gain)[0] ?? null;
  },
};
function playOut(s, bot) {
  while (!s.result) {
    const a = canPlace(content, s) ? bot(s) : null;
    actInto(content, s, a ? { type: 'place', uid: s.hand[a.i].uid, pos: a.pos } : { type: 'pass' });
  }
  return s;
}
function battle(deck, enemy, botName, drop) {
  const s = newNight(content, deck, enemy.id, newSeed());
  if (botName === 'planner') {
    if (drop !== undefined) s.drop = drop;
    else { // 뽑을 순서는 모르는 채로 여러 번 상상해 보고 버릴 꿈을 고른다
      let best = -1;
      for (const d of [-1, 0, 1, 2]) {
        let w = 0;
        for (let k = 0; k < 12; k++) { const t = cloneNight(s); t.deck = shuffle(t.deck); t.rng = newSeed(); t.drop = d; w += playOut(t, bots.planner).result === 'won'; }
        if (w > best) { best = w; s.drop = d; }
      }
    }
  }
  return playOut(s, bots[botName]);
}
const pct = (x) => `${Math.round(x * 100)}%`.padStart(5);

console.log(`시작 덱 승률 (${N}판) | 무작위 | 욕심쟁이 | 계획 | 버릴 꿈 고정: 없음 / 1 / 2 / 3`);
for (const e of enemies) {
  const rate = (b, d) => { let w = 0; for (let i = 0; i < N; i++) w += battle(starterDeck, e, b, d).result === 'won'; return pct(w / N); };
  console.log(`${e.name.padEnd(8)} ${rate('random')} ${rate('greedy')} ${rate('planner')} | ${[-1, 0, 1, 2].map((d) => rate('planner', d)).join(' ')}`);
}

function playRun(botName) {
  const deck = [...starterDeck]; let sleep = rules.startSleep; const seen = [];
  const tribe = ['자장가', '쫓기', '늦잠', '솜뭉치'][Math.floor(rnd() * 4)];
  const value = (c) => (c.tribe === tribe ? 2 : 0) + (c.rarity === '귀함' ? 1.5 : 0) + rnd();
  const bag = { rng: newSeed(), bag: [] }; // 봉지 뽑기는 게임과 같은 함수를 쓴다
  const pick = () => {
    const offer = drawOffer(content, bag);
    deck.push(offer.map((id) => ({ id, v: value(cards[id]) })).sort((a, b) => b.v - a.v)[0].id);
  };
  for (const node of run) {
    if (node.type === 'shop') {
      if (sleep > rules.loseSleep + rules.shopRemove) { const i = deck.indexOf('bear'); if (i >= 0) { deck.splice(i, 1); sleep -= rules.shopRemove; } }
      continue;
    }
    const options = enemies.filter((e) => e.tier === node.tier && !seen.includes(e.id));
    const e = shuffle(options)[0]; seen.push(e.id);
    const r = battle(deck, e, botName);
    if (r.result === 'won') { if (node.type === 'boss') return true; sleep += rules.winSleep + (losses(r) ? 0 : rules.cleanWinSleep); pick(); }
    else { sleep -= rules.loseSleep; if (node.type === 'boss' || sleep <= 0) return false; }
  }
}
const M = Math.max(100, Math.floor(N / 3));
console.log(`\n일곱 밤 여정 완주율 (${M}회)`);
for (const b of ['random', 'greedy', 'planner']) { let w = 0; for (let i = 0; i < M; i++) w += !!playRun(b); console.log(b.padEnd(8), pct(w / M)); }
