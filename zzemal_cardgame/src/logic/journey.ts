// 여정 하나: 밤 고르기 → 밤 → 보상 → 쉬는 시간 → 보스. 화면을 모른다.
import type { Content } from './content.ts';
import { act, newNight, type Frame, type Night, type NightAction } from './night.ts';
import { random, shuffle } from './rng.ts';

export type Ending = 'won' | 'bossLost' | 'noSleep';
export interface NightSummary { enemy: string; won: boolean; sleep: number; dreams: boolean[] }

export interface Journey {
  seed: number;
  rng: number;
  node: number; // content.run에서 지금 있는 칸
  sleep: number;
  deck: string[];
  bag: string[]; // 보상·가게 카드 봉지
  phase: 'choose' | 'night' | 'reward' | 'shop' | 'end';
  options: string[]; // choose: 고를 수 있는 악몽
  offer: string[]; // reward, shop: 고를 수 있는 카드
  night: Night | null;
  history: NightSummary[];
  ending: Ending | null;
}

export type JourneyAction =
  | { type: 'chooseNight'; enemy: string }
  | { type: 'night'; action: NightAction }
  | { type: 'leaveNight' }
  | { type: 'takeReward'; card: string | null }
  | { type: 'buy'; card: string }
  | { type: 'remove'; card: string }
  | { type: 'leaveShop' };

export function newJourney(c: Content, seed: number): Journey {
  const j: Journey = {
    seed, rng: seed | 0, node: 0, sleep: c.rules.startSleep, deck: [...c.starterDeck], bag: [],
    phase: 'choose', options: [], offer: [], night: null, history: [], ending: null,
  };
  enterNode(c, j);
  return j;
}

/** 봉지에서 카드를 뽑는다. 봉지를 다 쓰기 전에는 같은 카드가 다시 나오지 않는다. */
export function drawOffer(c: Content, j: Journey): string[] {
  const offer: string[] = [];
  while (offer.length < c.rules.rewardChoices) {
    if (!j.bag.length) j.bag = shuffle(j, c.rewardPool.filter((id) => !offer.includes(id)));
    offer.push(j.bag.pop()!);
  }
  return offer;
}

function enterNode(c: Content, j: Journey): void {
  const node = c.run[j.node];
  j.night = null;
  j.offer = [];
  j.options = [];
  if (node.type === 'shop') {
    j.phase = 'shop';
    j.offer = drawOffer(c, j);
    return;
  }
  const met = j.history.map((h) => h.enemy);
  const left = Object.values(c.enemies).filter((e) => e.tier === node.tier && !met.includes(e.id)).map((e) => e.id);
  j.phase = 'choose';
  j.options = shuffle(j, left).slice(0, 2);
}

function advance(c: Content, j: Journey): void {
  j.node++;
  enterNode(c, j);
}

/** 밤 하나를 끝냈을 때 잠이 얼마나 바뀌는지 */
export function sleepChange(c: Content, night: Night): number {
  if (night.result === 'lost') return -c.rules.loseSleep;
  return c.rules.winSleep + (night.records.every((r) => r.won) ? c.rules.cleanWinSleep : 0);
}

/** 잠은 0이 되면 여정이 끝나므로 마지막 1은 쓸 수 없다 */
export const canBuy = (c: Content, j: Journey): boolean => j.sleep > c.rules.shopCard;
/** 첫 손패를 채울 만큼은 덱에 남긴다 */
export const canRemove = (c: Content, j: Journey): boolean =>
  j.sleep > c.rules.shopRemove && j.deck.length > c.rules.openingHand;

/** 원래 상태를 건드리지 않고 새 상태를 돌려준다. frames는 밤 화면의 연출용이다. */
export function step(c: Content, prev: Journey, a: JourneyAction): { state: Journey; frames: Frame[] } {
  const j: Journey = { ...prev, deck: [...prev.deck], bag: [...prev.bag], history: [...prev.history] };
  let frames: Frame[] = [];
  const need = (ok: boolean) => { if (!ok) throw new Error(`지금 할 수 없는 행동: ${a.type} (${prev.phase})`); };

  switch (a.type) {
    case 'chooseNight':
      need(j.phase === 'choose' && j.options.includes(a.enemy));
      j.night = newNight(c, j.deck, a.enemy, Math.floor(random(j) * 2 ** 32));
      j.phase = 'night';
      break;
    case 'night': {
      need(j.phase === 'night');
      const r = act(c, j.night!, a.action);
      j.night = r.state;
      frames = r.frames;
      break;
    }
    case 'leaveNight': {
      need(j.phase === 'night' && j.night!.result !== null);
      const night = j.night!, won = night.result === 'won', boss = c.run[j.node].type === 'boss';
      const change = boss ? 0 : sleepChange(c, night);
      j.sleep = Math.max(0, j.sleep + change);
      j.history.push({ enemy: night.enemy, won, sleep: change, dreams: night.records.map((r) => r.won) });
      if (boss) end(j, won ? 'won' : 'bossLost');
      else if (j.sleep <= 0) end(j, 'noSleep');
      else if (won) {
        j.night = null;
        j.phase = 'reward';
        j.offer = drawOffer(c, j);
      } else advance(c, j);
      break;
    }
    case 'takeReward':
      need(j.phase === 'reward' && (a.card === null || j.offer.includes(a.card)));
      if (a.card) j.deck.push(a.card);
      advance(c, j);
      break;
    case 'buy':
      need(j.phase === 'shop' && j.offer.includes(a.card) && canBuy(c, j));
      j.sleep -= c.rules.shopCard;
      j.offer = j.offer.filter((id) => id !== a.card);
      j.deck.push(a.card);
      break;
    case 'remove':
      need(j.phase === 'shop' && j.deck.includes(a.card) && canRemove(c, j));
      j.sleep -= c.rules.shopRemove;
      j.deck.splice(j.deck.indexOf(a.card), 1);
      break;
    case 'leaveShop':
      need(j.phase === 'shop');
      advance(c, j);
      break;
  }
  return { state: j, frames };
}

function end(j: Journey, ending: Ending): void {
  j.phase = 'end';
  j.ending = ending;
  j.night = null;
  j.offer = [];
}
