// data/*.json의 타입과 검사기. 규칙 코드는 여기서 만든 Content만 읽는다.
export const EFFECT_KINDS = [
  'buffAdjacent', 'buffAll', 'selfPerAlly', 'selfIfBehind', 'hitStrongest', 'hitAll',
  'hitNext', 'token', 'draw', 'hold', 'stay', 'loseBuffHand',
] as const;
export type EffectKind = (typeof EFFECT_KINDS)[number];
export const TRIBES = ['자장가', '쫓기', '늦잠', '솜뭉치', '떠돌이'] as const;
export const RARITIES = ['기본', '보통', '귀함'] as const;

export interface Effect { do: EffectKind; n?: number; power?: number }
export interface CardDef {
  id: string; name: string; text: string; power: number; effects: Effect[];
  tribe: (typeof TRIBES)[number]; rarity: (typeof RARITIES)[number];
}
export interface FoeDef { power: number; hit?: number }
export interface EnemyDef { id: string; name: string; tier: number; habit: string; rounds: FoeDef[][] }
export interface RunNode { type: 'battle' | 'shop' | 'boss'; tier?: number }
export interface Rules {
  roundsToWin: number; openingHand: number; drawAfterRound: number[]; boardLimit: number;
  startSleep: number; winSleep: number; cleanWinSleep: number; loseSleep: number;
  shopCard: number; shopRemove: number; rewardChoices: number;
}
export interface Content {
  cards: Record<string, CardDef>;
  enemies: Record<string, EnemyDef>;
  starterDeck: string[];
  rewardPool: string[];
  run: RunNode[];
  rules: Rules;
}

const NUMBER_RULES = [
  'roundsToWin', 'openingHand', 'boardLimit', 'startSleep', 'winSleep', 'cleanWinSleep',
  'loseSleep', 'shopCard', 'shopRemove', 'rewardChoices',
] as const;

/** 데이터가 틀리면 찾은 문제를 모두 적어 오류를 던진다. */
export function parseContent(cardFile: unknown, enemyFile: unknown): Content {
  const errors: string[] = [];
  const cf = cardFile as { cards: CardDef[]; starterDeck: Record<string, number> };
  const ef = enemyFile as { enemies: (Omit<EnemyDef, 'rounds'> & { rounds: (number | FoeDef)[][] })[]; run: RunNode[]; rules: Rules };
  const isCount = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 0;

  const cards: Record<string, CardDef> = {};
  for (const c of cf.cards) {
    if (cards[c.id]) errors.push(`카드 id가 겹침: ${c.id}`);
    cards[c.id] = c;
    if (!c.id || !c.name) errors.push(`카드에 id나 이름이 없음: ${JSON.stringify(c)}`);
    if (!isCount(c.power)) errors.push(`${c.id}: 힘이 잘못됨`);
    if (!TRIBES.includes(c.tribe)) errors.push(`${c.id}: 모르는 무리 ${c.tribe}`);
    if (!RARITIES.includes(c.rarity)) errors.push(`${c.id}: 모르는 등급 ${c.rarity}`);
    for (const e of c.effects) {
      if (!EFFECT_KINDS.includes(e.do)) errors.push(`${c.id}: 모르는 효과 ${e.do}`);
      else if (e.do !== 'stay' && !isCount(e.n)) errors.push(`${c.id}: ${e.do}에 n이 없음`);
      if (e.do === 'token' && !isCount(e.power)) errors.push(`${c.id}: token에 power가 없음`);
    }
    if (c.effects.length > 0 && !c.text) errors.push(`${c.id}: 효과가 있는데 문구가 없음`);
  }

  const starterDeck: string[] = [];
  for (const [id, n] of Object.entries(cf.starterDeck)) {
    if (!cards[id]) errors.push(`시작 덱에 없는 카드: ${id}`);
    if (!isCount(n)) errors.push(`시작 덱 장수가 잘못됨: ${id}`);
    else for (let i = 0; i < n; i++) starterDeck.push(id);
  }

  const rules = ef.rules;
  for (const k of NUMBER_RULES) if (!isCount(rules[k])) errors.push(`규칙 ${k}가 잘못됨`);
  const dreams = rules.roundsToWin * 2 - 1;
  if (!Array.isArray(rules.drawAfterRound) || rules.drawAfterRound.length !== dreams - 1 || !rules.drawAfterRound.every(isCount)) {
    errors.push('규칙 drawAfterRound가 잘못됨');
  }

  const enemies: Record<string, EnemyDef> = {};
  for (const e of ef.enemies) {
    if (enemies[e.id]) errors.push(`악몽 id가 겹침: ${e.id}`);
    if (e.rounds.length !== dreams) errors.push(`${e.id}: 꿈이 ${dreams}개가 아님`);
    const rounds = e.rounds.map((r) => r.map((c) => (typeof c === 'number' ? { power: c } : c)));
    if (rounds.some((r) => r.length === 0 || r.some((c) => !isCount(c.power) || (c.hit !== undefined && !isCount(c.hit))))) {
      errors.push(`${e.id}: 악몽 카드가 잘못됨`);
    }
    enemies[e.id] = { ...e, rounds };
  }

  // 이미 만난 악몽은 다시 나오지 않으므로, 단계마다 밤 수만큼은 있어야 한다
  const nights = new Map<number, number>();
  for (const node of ef.run) {
    if (!['battle', 'shop', 'boss'].includes(node.type)) errors.push(`모르는 여정 칸: ${node.type}`);
    if (node.type !== 'shop') nights.set(node.tier!, (nights.get(node.tier!) ?? 0) + 1);
  }
  for (const [tier, n] of nights) {
    if (Object.values(enemies).filter((e) => e.tier === tier).length < n) errors.push(`${tier}단계 악몽이 모자람`);
  }
  if (ef.run.at(-1)?.type !== 'boss') errors.push('여정의 마지막은 보스여야 함');

  const rewardPool = Object.values(cards).filter((c) => c.rarity !== '기본').map((c) => c.id);
  if (rewardPool.length < rules.rewardChoices) errors.push('보상 카드가 모자람');

  if (errors.length) throw new Error(`데이터 오류 ${errors.length}개\n- ${errors.join('\n- ')}`);
  return { cards, enemies, starterDeck, rewardPool, run: ef.run, rules };
}
