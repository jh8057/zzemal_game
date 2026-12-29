// 규칙 확인용 시뮬레이션. 게임 코드가 아니라 기획 수치를 검증하는 기준 구현이다.
// 실행: node scripts/rules_sim.mjs [판 수]
import { readFileSync } from 'node:fs';
const load = (f) => JSON.parse(readFileSync(new URL(`../data/${f}`, import.meta.url)));
const { cards, starterDeck } = load('cards.json');
const { enemies, run, rules } = load('enemies.json');
const byId = Object.fromEntries(cards.map((c) => [c.id, c]));
const N = Number(process.argv[2] ?? 1000);

let seed = 1;
const rnd = () => { // mulberry32
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const sum = (a) => a.reduce((s, c) => s + c.power, 0);
const strongest = (a) => a.reduce((b, c) => (!b || c.power > b.power ? c : b), null);
const hit = (c, n) => { if (c) c.power = Math.max(0, c.power - n); };
const eff = (c, name) => c.effects.find((e) => e.do === name);

function newBattle(deckIds, enemy) {
  const s = { deck: shuffle(deckIds).map((id) => ({ id, power: byId[id].power, effects: byId[id].effects })), hand: [], mine: [], foe: [], round: 0, wins: 0, losses: 0, enemy };
  draw(s, rules.openingHand);
  startRound(s);
  return s;
}
function draw(s, n) { while (n-- > 0 && s.deck.length) s.hand.push(s.deck.pop()); }
function startRound(s) {
  s.foe = [];
  s.queue = shuffle(s.enemy.rounds[s.round]).map((c) => (typeof c === 'number' ? { power: c } : { ...c }));
}
function play(s, card, pos) {
  s.hand.splice(s.hand.indexOf(card), 1);
  const others = [...s.mine];
  if (eff(card, 'selfIfBehind') && sum(s.mine) < sum(s.foe)) card.power += eff(card, 'selfIfBehind').n;
  s.mine.splice(pos, 0, card);
  for (const e of card.effects) {
    if (e.do === 'buffAdjacent') for (const c of [s.mine[pos - 1], s.mine[pos + 1]]) if (c) c.power += e.n;
    if (e.do === 'buffAll') others.forEach((c) => (c.power += e.n));
    if (e.do === 'selfPerAlly') card.power += others.length * e.n;
    if (e.do === 'hitStrongest') hit(strongest(s.foe), e.n);
    if (e.do === 'hitAll') s.foe.forEach((c) => hit(c, e.n));
    if (e.do === 'hitNext') hit(s.queue[0], e.n);
    if (e.do === 'draw') draw(s, e.n);
    if (e.do === 'token') for (let i = 0; i < e.n && s.mine.length < rules.boardLimit; i++) s.mine.splice(pos + 1, 0, { power: e.power, effects: [], token: true });
  }
}
function foePlay(s) {
  const c = s.queue.shift();
  if (!c) return;
  s.foe.push(c);
  if (c.hit) hit(strongest(s.mine), c.hit);
}
function endRound(s) {
  const won = sum(s.mine) >= sum(s.foe); // 동점은 플레이어 승
  if (won) s.wins++; else s.losses++;
  for (const c of s.hand) if (eff(c, 'hold')) c.power += eff(c, 'hold').n;
  if (!won) for (const c of s.mine) { const e = eff(c, 'loseBuffHand'); if (e) s.hand.forEach((h) => (h.power += e.n)); }
  s.mine = s.mine.filter((c) => eff(c, 'stay')).map((c) => ({ ...c, power: Math.floor(c.power / 2) }));
  if (s.wins >= rules.roundsToWin || s.losses >= rules.roundsToWin) return true;
  draw(s, rules.drawAfterRound[s.round]);
  s.round++;
  startRound(s);
  return false;
}
const copy = (a) => a.map((c) => ({ ...c }));
const clone = (s) => ({ ...s, deck: copy(s.deck), hand: copy(s.hand), mine: copy(s.mine), foe: copy(s.foe), queue: copy(s.queue) });
// 카드 한 장을 어디에 놓을 때 점수 차가 가장 많이 벌어지는지
function bestPos(s, idx) {
  let best = { gain: -99, pos: 0 };
  const before = sum(s.mine) - sum(s.foe) - (s.queue[0]?.power ?? 0);
  for (let p = 0; p <= s.mine.length; p++) {
    const t = clone(s);
    play(t, t.hand[idx], p);
    const gain = sum(t.mine) - sum(t.foe) - (t.queue[0]?.power ?? 0) - before;
    if (gain > best.gain) best = { gain, pos: p };
  }
  return best;
}
// 봇: 결과 = {card, pos} 또는 null(그만)
const bots = {
  random: (s) => (s.hand.length && rnd() > 0.15 ? { i: Math.floor(rnd() * s.hand.length), pos: s.mine.length } : null),
  // 눈앞의 꿈을 무조건 이기려 드는 봇
  greedy: (s) => {
    if (!s.queue.length && sum(s.mine) >= sum(s.foe)) return null;
    const o = s.hand.map((_, i) => ({ i, ...bestPos(s, i) })).sort((a, b) => b.gain - a.gain)[0];
    return o ?? null;
  },
  // 버릴 꿈을 정하고, 이길 꿈은 필요한 만큼만 쓰는 봇
  planner: (s) => {
    if (s.drop === s.round && s.losses === 0) return null;
    const need = sum(s.foe) + sum(s.queue) - sum(s.mine); // 버릇을 외운 숙련자 가정
    if (need <= 0) return null;
    const last = s.round === 2 || s.wins === 1 && s.losses === 1;
    const opts = s.hand.map((c, i) => ({ i, hold: !!eff(c, 'hold') && !last, ...bestPos(s, i) }));
    const enough = opts.filter((o) => o.gain >= need).sort((a, b) => a.hold - b.hold || a.gain - b.gain)[0];
    return enough ?? opts.sort((a, b) => a.hold - b.hold || b.gain - a.gain)[0] ?? null;
  },
};
function playOut(s, bot) {
  for (;;) {
    let passed = false;
    while (!passed || (s.queue.length && sum(s.foe) <= sum(s.mine))) {
      if (!passed) {
        const a = s.hand.length && s.mine.length < rules.boardLimit ? bot(s) : null;
        if (a) play(s, s.hand[a.i], a.pos); else passed = true;
      }
      if (!passed || sum(s.foe) <= sum(s.mine)) foePlay(s);
    }
    if (endRound(s)) return s;
  }
}
function battle(deck, enemy, botName, drop) {
  const s = newBattle(deck, enemy);
  if (botName === 'planner') {
    if (drop !== undefined) s.drop = drop;
    else { // 뽑을 순서는 모르는 채로 여러 번 상상해 보고 버릴 꿈을 고른다
      let best = -1;
      for (const d of [-1, 0, 1, 2]) {
        let w = 0;
        for (let k = 0; k < 12; k++) { const t = clone(s); t.deck = shuffle(t.deck); t.drop = d; w += playOut(t, bots.planner).wins >= 2; }
        if (w > best) { best = w; s.drop = d; }
      }
    }
  }
  return playOut(s, bots[botName]);
}
const pct = (x) => `${Math.round(x * 100)}%`.padStart(5);
const start = Object.entries(starterDeck).flatMap(([id, n]) => Array(n).fill(id));

console.log(`시작 덱 승률 (${N}판) | 무작위 | 욕심쟁이 | 계획 | 버릴 꿈 고정: 없음 / 1 / 2 / 3`);
for (const e of enemies) {
  const rate = (b, d) => { let w = 0; for (let i = 0; i < N; i++) w += battle(start, e, b, d).wins >= 2; return pct(w / N); };
  console.log(`${e.name.padEnd(8)} ${rate('random')} ${rate('greedy')} ${rate('planner')} | ${[-1, 0, 1, 2].map((d) => rate('planner', d)).join(' ')}`);
}

const pool = cards.filter((c) => c.rarity !== '기본');
function playRun(botName) {
  const deck = [...start]; let sleep = rules.startSleep; const seen = [];
  const tribe = ['자장가', '쫓기', '늦잠', '솜뭉치'][Math.floor(rnd() * 4)];
  const value = (c) => (c.tribe === tribe ? 2 : 0) + (c.rarity === '귀함' ? 1.5 : 0) + rnd();
  let bag = []; // 봉지 방식: 다 쓸 때까지 같은 카드가 다시 나오지 않는다
  const pick = () => {
    const offer = [];
    while (offer.length < rules.rewardChoices) {
      if (!bag.length) bag = shuffle(pool.filter((c) => !offer.includes(c)));
      offer.push(bag.pop());
    }
    deck.push(offer.map((c) => ({ id: c.id, v: value(c) })).sort((a, b) => b.v - a.v)[0].id);
  };
  for (const node of run) {
    if (node.type === 'shop') {
      if (sleep > rules.loseSleep + rules.shopRemove) { const i = deck.indexOf('bear'); if (i >= 0) { deck.splice(i, 1); sleep -= rules.shopRemove; } }
      continue;
    }
    const options = enemies.filter((e) => e.tier === node.tier && !seen.includes(e.id));
    const e = shuffle(options)[0]; seen.push(e.id);
    const r = battle(deck, e, botName);
    if (r.wins >= 2) { if (node.type === 'boss') return true; sleep += rules.winSleep + (r.losses ? 0 : rules.cleanWinSleep); pick(); }
    else { sleep -= rules.loseSleep; if (node.type === 'boss' || sleep <= 0) return false; }
  }
}
const M = Math.max(100, Math.floor(N / 3));
console.log(`\n일곱 밤 여정 완주율 (${M}회)`);
for (const b of ['random', 'greedy', 'planner']) { let w = 0; for (let i = 0; i < M; i++) w += !!playRun(b); console.log(b.padEnd(8), pct(w / M)); }
