// data/의 JSON을 읽어 타입을 붙이고 검사한다. 수치와 문구는 전부 data/에만 있다.
export type Clan = 'fire' | 'wind' | 'root' | 'road';
export type LegendId = 'ember' | 'shade' | 'stump';

export type CardEffect =
  | { do: 'ember' | 'emberDouble' | 'emberHit' | 'burst' | 'draw' | 'heal' | 'ward'; n: number }
  | { do: 'buff' | 'buffAll' | 'buffAdjacent' | 'buffAhead' | 'buffOthers'; atk: number; hp: number }
  | { do: 'recall' | 'recallAhead' | 'returnSelf' | 'rushFront' | 'toBack' | 'reverse' | 'harvest' | 'againAhead' };

export interface Passive {
  sparkAdjacent?: number; leadAura?: number; moveBuff?: number; spikes?: number;
  hpAttack?: number; coverBehind?: number; solo?: number; allVanguard?: number; growAnyway?: number;
  frontEmber?: number; burstHalf?: number; recallCheaper?: number; hideTwo?: number; frontWall?: number; calmAgain?: number;
}
/** 전설의 유대 한 단계가 카드에 더하는 것 */
export interface Bond { text: string; play?: CardEffect[]; rest?: CardEffect[]; passive?: Passive }

export interface Card {
  id: string; name: string; clan: Clan; type: 'ally' | 'spell' | 'legend'; tier: 'start' | 'find' | 'legend';
  cost: number; atk?: number; hp?: number; target?: boolean; vanguard?: boolean; grow?: number;
  // play 낼 때, end 내 턴이 끝날 때마다, hit 공격한 뒤, rest 공격하지 않고 턴을 끝냈을 때
  play?: CardEffect[]; end?: CardEffect[]; hit?: CardEffect[]; rest?: CardEffect[]; passive?: Passive; bonds?: Bond[];
  text: string; entrance?: string; trail?: string;
}

/** 유물: 모험 한 번 동안 이어지는 규칙. 수치의 뜻은 battle.ts의 relic()을 부르는 곳에 있다 */
export interface RelicRule {
  emberKeep?: number; fallEmber?: number; backQuick?: number; thirdDraw?: number;
  calmWard?: number; heir?: number; backVanguard?: number; lineMax?: number; lineAtk?: number;
}
export interface Relic { id: string; name: string; clan: Clan; rule: RelicRule; text: string }

export type FoeEffect =
  | { do: 'strike' | 'direct' | 'sweep' | 'snipe' | 'mend'; n: number }
  | { do: 'bind' | 'douse' | 'dizzy' }
  | { do: 'cull' | 'perHand'; n: number } | { do: 'drag' } // 사나운 괴물만 쓴다
  | { do: 'summon'; id: string; count: number }
  | { do: 'ifCrowd'; min: number; then: FoeEffect[]; else?: FoeEffect[] }
  | { do: 'ifAttacked'; then: FoeEffect[]; else?: FoeEffect[] };

export interface Move { sign: string; pose: string; name: string; note: string; stance?: { thorns?: number }; act: FoeEffect[] }
export interface Monster {
  id: string; name: string; hp: number; kind: string; boss?: boolean;
  base?: string; // 사나운 괴물이면 원래 괴물의 id. 물려받은 기술은 도감과 소리도 원래 괴물의 것이다
  pattern: string[]; below?: number; pattern2?: string[]; moves: Record<string, Move>;
}
export interface Minion { id: string; name: string; atk: number; hp: number }
export type NodeType = 'fight' | 'chest' | 'camp' | 'footprint' | 'legendPath' | 'gate' | 'bridge' | 'trace' | 'event';
/** 맵 위의 자리. x, y는 글자 지도의 칸 번호다 */
export interface MapNode {
  id: string; x: number; y: number; type: NodeType;
  foe?: string; legend?: string; name?: string; text?: string; opened?: string;
}
export interface TrailChoice { label: string; lead?: string; costHp?: number; heal?: number; discount?: number; reward?: boolean }
export interface TrailEvent { id: string; name: string; text: string; choices: TrailChoice[] }
export interface FieldMap { start: { x: number; y: number }; rows: string[] }
export interface Rules {
  deckSize: number; maxCopies: number; maxLegends: number; startHand: number; maxHand: number; lineSize: number;
  maxMana: number; heroHp: number; winHeal: number; campHeal: number; bearCampBonus: number; rageTurn: number;
}
export interface Content {
  rules: Rules; keywords: Record<string, string>;
  clans: Record<Clan, { name: string; plan: string }>;
  cards: Record<string, Card>; relics: Record<string, Relic>; recipes: { clan: Clan; name: string; deck: Record<string, number> }[];
  bondSteps: { wins: number; name: string }[];
  chapter: { id: string; name: string; rule: string };
  practice: Monster & { turns: number };
  monsters: Record<string, Monster>; minions: Record<string, Minion>;
  events: Record<string, TrailEvent>;
  field: FieldMap; nodes: Record<string, MapNode>;
}

const CARD_DO = new Set(['ember', 'emberDouble', 'emberHit', 'burst', 'draw', 'heal', 'ward', 'buff', 'buffAll', 'buffAdjacent', 'buffAhead', 'buffOthers', 'recall', 'recallAhead', 'returnSelf', 'rushFront', 'toBack', 'reverse', 'harvest', 'againAhead']);
const FOE_DO = new Set(['strike', 'direct', 'sweep', 'snipe', 'mend', 'bind', 'douse', 'dizzy', 'summon', 'ifCrowd', 'ifAttacked']);
const PASSIVES = new Set(['sparkAdjacent', 'leadAura', 'moveBuff', 'spikes', 'hpAttack', 'coverBehind', 'solo', 'allVanguard', 'growAnyway', 'frontEmber', 'burstHalf', 'recallCheaper', 'hideTwo', 'frontWall', 'calmAgain']);
const RELIC_RULES = new Set(['emberKeep', 'fallEmber', 'backQuick', 'thirdDraw', 'calmWard', 'heir', 'backVanguard', 'lineMax', 'lineAtk']);

const FIERCE_DO = new Set(['cull', 'perHand', 'drag']);

function byId<T extends { id: string }>(what: string, list: T[], errors: string[]): Record<string, T> {
  const out: Record<string, T> = {};
  for (const x of list) {
    if (out[x.id]) errors.push(`${what} id가 겹침: ${x.id}`);
    out[x.id] = x;
  }
  return out;
}

export function parseContent(cardsJson: any, monstersJson: any, fieldJson: any): Content {
  const errors: string[] = [];
  const cards = byId<Card>('카드', cardsJson.cards, errors);
  const relics = byId<Relic>('유물', cardsJson.relics, errors);
  const plain: Monster[] = monstersJson.monsters;
  const fierce = (monstersJson.fierce as Monster[]).flatMap((f): Monster[] => {
    const base = plain.find((m) => m.id === f.base);
    if (!base) { errors.push(`${f.id}: 없는 원래 괴물 ${f.base}`); return []; }
    for (const k of Object.keys(f.moves)) if (base.moves[k]) errors.push(`${f.id}: 원래 괴물의 기술을 덮어씀 ${k}`);
    return [{ ...f, kind: f.id, moves: { ...base.moves, ...f.moves } }];
  });
  const monsters = byId<Monster>('괴물', [...plain, ...fierce], errors);
  const minions = byId<Minion>('졸개', monstersJson.minions, errors);
  const events = byId<TrailEvent>('길가의 일', fieldJson.events, errors);
  const nodes = byId<MapNode>('지도', fieldJson.nodes, errors);
  const rules: Rules = cardsJson.rules;
  const rows: string[] = fieldJson.rows;

  for (const c of Object.values(cards)) {
    if (!cardsJson.clans[c.clan]) errors.push(`${c.id}: 없는 무리 ${c.clan}`);
    if (c.cost < 1 || c.cost > rules.maxMana) errors.push(`${c.id}: 비용 ${c.cost}은 낼 수 없음`);
    if (c.type !== 'spell' && (c.hp === undefined || c.atk === undefined)) errors.push(`${c.id}: 능력치 없음`);
    if (c.type === 'legend' && c.bonds?.length !== cardsJson.bondSteps.length) errors.push(`${c.id}: 유대 단계 수가 맞지 않음`);
    const bonds = c.bonds ?? [];
    for (const e of [c, ...bonds].flatMap((x: Partial<Card>) => [...(x.play ?? []), ...(x.end ?? []), ...(x.hit ?? []), ...(x.rest ?? [])])) if (!CARD_DO.has(e.do)) errors.push(`${c.id}: 모르는 효과 ${e.do}`);
    for (const p of [c, ...bonds].flatMap((x) => Object.keys(x.passive ?? {}))) if (!PASSIVES.has(p)) errors.push(`${c.id}: 모르는 특성 ${p}`);
  }
  for (const r of Object.values(relics)) {
    if (!cardsJson.clans[r.clan]) errors.push(`${r.id}: 없는 무리 ${r.clan}`);
    for (const k of Object.keys(r.rule)) if (!RELIC_RULES.has(k)) errors.push(`${r.id}: 모르는 유물 규칙 ${k}`);
  }
  for (const r of cardsJson.recipes) {
    const n = Object.entries(r.deck as Record<string, number>).reduce((a, [id, k]) => {
      if (cards[id]?.tier !== 'start') errors.push(`추천 덱 ${r.name}: 처음에 없는 카드 ${id}`);
      return a + k;
    }, 0);
    if (n !== rules.deckSize - 1) errors.push(`추천 덱 ${r.name}: 전설을 뺀 ${rules.deckSize - 1}장이어야 함 (${n}장)`);
  }
  const checkAct = (where: string, list: FoeEffect[]): void => list.forEach((e) => {
    if (!FOE_DO.has(e.do) && !FIERCE_DO.has(e.do)) errors.push(`${where}: 모르는 기술 ${e.do}`);
    if (e.do === 'summon' && !minions[e.id]) errors.push(`${where}: 없는 졸개 ${e.id}`);
    if (e.do === 'ifCrowd' || e.do === 'ifAttacked') { checkAct(where, e.then); checkAct(where, e.else ?? []); }
  });
  for (const m of Object.values(monsters)) {
    for (const k of [...m.pattern, ...(m.pattern2 ?? [])]) if (!m.moves[k]) errors.push(`${m.id}: 없는 기술 ${k}`);
    for (const [k, v] of Object.entries(m.moves)) checkAct(`${m.id}.${k}`, v.act);
    const signs = Object.values(m.moves).map((v) => v.sign);
    if (new Set(signs).size !== signs.length) errors.push(`${m.id}: 낌새가 겹쳐 구별할 수 없음`);
  }
  for (const n of Object.values(nodes)) {
    if (n.type === 'fight' && !monsters[n.foe ?? '']) errors.push(`${n.id}: 없는 괴물 ${n.foe}`);
    if ((n.type === 'legendPath' || n.type === 'gate') && cards[n.legend ?? '']?.type !== 'legend') errors.push(`${n.id}: 없는 전설 ${n.legend}`);
    if (n.type === 'trace' && !n.text) errors.push(`${n.id}: 살펴볼 글이 없음`);
    if (!'.,:='.includes(rows[n.y]?.[n.x] ?? '#')) errors.push(`${n.id}: 걸을 수 없는 칸 (${n.x}, ${n.y})`);
  }
  rows.forEach((r, y) => { if (r.length !== rows[0].length || /[^#.,:~=]/.test(r)) errors.push(`지도 ${y}줄: 길이가 다르거나 모르는 글자`); });
  if (errors.length) throw new Error(`데이터 오류\n${errors.join('\n')}`);
  return {
    relics, bondSteps: cardsJson.bondSteps,
    rules, keywords: cardsJson.keywords, clans: cardsJson.clans, cards, recipes: cardsJson.recipes,
    practice: monstersJson.practice, chapter: monstersJson.chapter, monsters, minions, events, field: { start: fieldJson.start, rows }, nodes,
  };
}
