// 난이도 확인: node scripts/simulate.ts [판 수] [fire|wind|root] [대표 전설의 유대 단계 0~3]. 덱 셋 × 괴물, 그리고 숲 챕터 완주율.
import { content as c } from '../src/data.ts';
import { startBattle } from '../src/logic/battle.ts';
import { botBattle, type BotKind } from '../src/logic/bot.ts';
import { addCard, choosePartner, chooseTrail, closeDeck, enter, newAdventure, removeCard, rest, settle, take, useRecipe, type Adventure } from '../src/logic/adventure.ts';
import { reachable, travel } from '../src/logic/field.ts';
import { random } from '../src/logic/rng.ts';

const N = Number(process.argv[2] ?? 60);
const only = process.argv[3]; // fire·wind·root 가운데 하나만 돌려 나눠 실행할 수 있다
const recipes = c.recipes.filter((r) => !only || r.clan === only);
const bond = Number(process.argv[4] ?? 0);
const LEAD: Record<string, string> = { fire: 'ember', wind: 'shade', root: 'stump' };
const kinds: BotKind[] = ['random', 'novice', 'expert'];
const label = { random: '무작위', novice: '초행', expert: '경험자' };
const pct = (n: number, of: number) => `${Math.round((n / of) * 100)}%`;

function start(clan: string, seed: number): Adventure {
  const a = newAdventure(c, seed);
  choosePartner(c, a, LEAD[clan]);
  useRecipe(c, a, clan);
  return a;
}

console.log(`괴물별 승률 (시작 덱, 체력 가득, ${N}판) · 괄호는 이긴 판의 평균 턴 / 남은 체력`);
for (const m of Object.values(c.monsters)) for (const { clan } of recipes) {
  const cells = kinds.map((kind) => {
    let won = 0, turns = 0, hp = 0;
    for (let i = 0; i < N; i++) {
      const s = { rng: i * 7919 + 13 };
      const b = botBattle(c, startBattle(c, m.id, start(clan, 1).deck, c.rules.heroHp, c.rules.heroHp, s.rng, [], {}, { [LEAD[clan]]: bond }), kind, () => random(s));
      if (b.result === 'won') { won++; turns += b.turn; hp += b.hp; }
    }
    return `${label[kind]} ${pct(won, N)}${won ? ` (${(turns / won).toFixed(1)}턴/${Math.round(hp / won)})` : ''}`;
  });
  console.log(`${m.name} · ${c.clans[clan].name}: ${cells.join('  ')}`);
}

/** 얻은 카드가 덱의 무리와 같으면 다른 무리 카드 두 장과 바꾼다 */
function adopt(a: Adventure, id: string, clan: string): void {
  if (c.cards[id].clan !== clan && c.cards[id].type !== 'legend') return;
  const copies = c.cards[id].type === 'legend' ? 1 : 2;
  for (let i = 0; i < copies; i++) {
    const out = a.deck.find((x) => c.cards[x].clan !== clan && c.cards[x].type !== 'legend' && x !== 'shield');
    if (out) { removeCard(a, out); if (!addCard(c, a, id)) addCard(c, a, out); }
  }
}

/** 다음에 갈 자리. 싸우지 않고 얻는 것부터 챙긴다. 샅샅이: 강을 건너기 전에 양쪽 괴물과 다 싸운다 */
function choose(a: Adventure, s: { rng: number }, thorough: boolean): string {
  const o = reachable(c, a).map((id) => c.nodes[id]).filter((n) => n.type !== 'trace' && (n.type !== 'gate' || n.legend === a.lead));
  const west = (list: typeof o) => [...list].sort((p, q) => Number(p.x > 48) - Number(q.x > 48)); // 강 서쪽부터
  const gift = west(o.filter((n) => n.type !== 'fight' && (n.type !== 'camp' || a.hp <= a.maxHp - 8)))[0];
  const fights = west(o.filter((n) => n.type === 'fight'));
  const side = fights.filter((n) => n.x < 48);
  const foe = side.length && (thorough || side.length > 1 || fights.length === 1) ? side[Math.floor(random(s) * side.length)] : fights.at(-1)!;
  return gift && (gift.x < 48 || foe.x > 48) ? gift.id : foe.id;
}

for (const thorough of [false, true]) {
console.log(`\n숲 챕터 완주율 · ${thorough ? '샅샅이 뒤지기' : '곧장 가기'} (한 번에, 카드 보상 포함, ${N}회)`);
for (const { clan } of recipes) for (const kind of kinds) {
  let clear = 0;
  const dead: Record<string, number> = {};
  for (let i = 0; i < N; i++) {
    const a = start(clan, i * 104729 + 7);
    const s = { rng: i + 1 };
    while (a.phase !== 'clear' && a.phase !== 'defeat') {
      if (a.phase === 'deck') closeDeck(c, a);
      else if (a.phase === 'map') {
        const id = choose(a, s, thorough);
        travel(c, a, id); enter(c, a, id);
      } else if (a.phase === 'battle') { a.battle!.bonds = { [LEAD[clan]]: bond }; botBattle(c, a.battle!, kind, () => random(s)); if (!a.battle!.result) { a.battle!.result = 'lost'; } settle(c, a); }
      else if (a.phase === 'camp') rest(c, a);
      else if (a.phase === 'event') {
        const event = c.events[a.trailEvent!];
        const options = event.choices.map((q,i)=>({q,i})).filter(({q})=>!q.lead||q.lead===a.lead);
        const healing = options.filter(({q})=>q.heal&&a.hp<a.maxHp).sort((x,y)=>(y.q.heal??0)-(x.q.heal??0))[0];
        const discount = options.find(({q})=>q.discount&&!q.costHp);
        const id = a.deck.find(id=>c.cards[id].cost-(a.discounts[id]??0)>1);
        if (!(healing && chooseTrail(c,a,healing.i,id)) && !(discount && chooseTrail(c,a,discount.i,id))) chooseTrail(c,a,null);
      }
      else { const id = a.relicOffer.find((x) => c.relics[x].clan === clan) ?? a.relicOffer[0] ?? a.offer.find((x) => c.cards[x].clan === clan) ?? a.offer[0]; take(c, a, id ?? null); if (id && c.cards[id]) adopt(a, id, clan); }
    }
    if (a.phase === 'clear') clear++; else dead[a.lastFoe!] = (dead[a.lastFoe!] ?? 0) + 1;
  }
  console.log(`${c.clans[clan].name} · ${label[kind]}: ${pct(clear, N)}  쓰러진 곳 ${JSON.stringify(Object.fromEntries(Object.entries(dead).map(([k, v]) => [c.monsters[k].name, v])))}`);
}
}
