// 난이도 가늠용 자동 플레이 봇. 사람보다 단순하므로 결과는 참고용이다.
// simulate.ts(사람이 보는 결과)와 tune.ts(시작 골드 자동 탐색)가 함께 쓴다.
//
// 밸런스 목표(2026-11-29 사용자 요청): "아무 타워나 길 옆에 놓으면 통과"가 아니라,
// 특정 자리(언덕·수정·받침돌·샘·굽은 길)와 특정 타워(상성)를 써야 깰 수 있다.
//   - smart(공략 봇): 지형 효과와 적 특성(단단함·날개·땅속)을 따져 짓는다 → 이겨야 한다.
//   - arrow(아처 타워만 봇): 자리는 잘 고르지만 아처 타워만 짓는다 → 져야 한다(특정 타워가 필요).
//   - naive(단순 봇): 모든 타워를 쓰지만 지형·상성을 모르고 기본 사거리로 길을 많이 덮는 곳에 짓는다 → 져야 한다.
// 봇은 매 정비 시간에 "길을 덮는 정도 × 화력 ÷ 비용"이 가장 큰 행동(새로 짓기 또는 강화)을 고른다. 무작위 요소는 없다.
import { BLOCK, soldierMaxHp, type Choke, DECK_SIZE, defaultDeck, rosterFor, BRIDGE_SLOW, CRYSTAL_DAMAGE_BONUS, ICE_FAST, SWAMP_SLOW, ENEMIES, PEDESTAL_DAMAGE_BONUS, SPRING_COOLDOWN, GROUND_ONLY, MAX_LEVEL, TOWERS, type Chapter, type CommandKind, type EnemyKind, type TowerKind } from '../src/config';
import { COMMAND_ORDER } from '../src/logic/commands';
import { key, type Point } from '../src/logic/grid';
import { besideLantern, lanternState } from '../src/logic/lanterns';
import { deckWorth } from '../src/logic/matchup';
import { World } from '../src/logic/world';

export type BotKind = 'smart' | 'arrow' | 'naive';
export const BOT_NAME: Record<BotKind, string> = { smart: '공략 봇', arrow: '아처 타워만 봇', naive: '단순 봇' };

interface Threat {
  kind: EnemyKind;
  weight: number;
}

/** 이번 챕터에서 막아야 할 적과 중요도. 다음 라운드에 나오는 보스는 더 무겁게 */
function threats(ch: Chapter, nextRound: number): Threat[] {
  const out: Threat[] = [{ kind: 'mushroom', weight: 1 }];
  for (const s of ch.wave.specials ?? []) if (s.from <= nextRound) out.push({ kind: s.kind, weight: 0.6 });
  // 보스가 바로 다음 라운드면 그 보스가 가장 중요하다. 최종 보스는 중간 보스 뒤부터 미리 대비한다
  for (const b of ch.bosses) if (b.round >= nextRound) out.push({ kind: b.kind, weight: b.round === nextRound ? 10 : nextRound > ch.bosses[0].round ? 3 : 1 });
  return out;
}

/** 단계별 대략적인 화력. smart는 적 특성(단단함·날개·땅속)을 반영한다 */
function power(bot: BotKind, kind: TowerKind, level: number, th: Threat[], dmgMul = 1): number {
  const lv = TOWERS[kind].levels[level - 1];
  if (kind === 'drum') return 0; // 북 타워는 따로 계산(drumValue)
  const slowPart = kind === 'frost' ? (1 - (lv.slow ?? 1)) * 60 : kind === 'vine' ? (1 - (lv.slow ?? 1)) * 20 : 0;
  const hitPart = (d: number) => {
    const dps = d / lv.cooldown;
    if (kind === 'oven' || kind === 'catapult') return dps * 2.5;
    if (kind === 'vine' || kind === 'frost') return dps * 2;
    if (kind === 'storm') return dps * (1 + (lv.chain ?? 0) * 0.45); // 튈 적이 늘 있는 건 아니다
    return dps;
  };
  // 독: 사거리 안 여러 적에게 방어 무시 지속 피해
  const poisonPart = kind === 'poison' ? (lv.dot ?? 0) * dmgMul * 2.2 : 0;
  if (bot !== 'smart') return (kind === 'poison' ? poisonPart : hitPart(lv.damage * dmgMul)) + slowPart;
  let sum = 0;
  let wsum = 0;
  for (const t of th) {
    const e = ENEMIES[t.kind];
    wsum += t.weight;
    if (e.flying && GROUND_ONLY.includes(kind)) continue;
    if (kind === 'poison') {
      sum += t.weight * poisonPart; // 방어·땅속과 상관없이 들어간다
      continue;
    }
    const d = lv.damage * dmgMul;
    let f = e.armor && d > 0 ? Math.max(1, d - e.armor) / d : 1;
    if (e.burrow && kind !== 'vine') f *= 1 - e.burrow.hidden / e.burrow.cycle;
    sum += t.weight * (hitPart(d) * f + slowPart); // 감속은 단단한 적에게도 그대로 통한다
  }
  return wsum ? sum / wsum : 0;
}

/** 칸 효과로 늘어나는 화력 배율(수정·받침돌 피해, 샘 연사). 단순 봇은 모른다 */
function spotFactor(bot: BotKind, w: World, p: Point): number {
  if (bot === 'naive') return 1;
  const t = w.terrainAt(p);
  const dmg = t === 'crystal' ? 1 + CRYSTAL_DAMAGE_BONUS : t === 'pedestal' ? 1 + PEDESTAL_DAMAGE_BONUS : 1;
  return dmg * (w.nearSpring(p) ? 1 / SPRING_COOLDOWN : 1);
}

/** 공략 봇은 아직 켤 수 있는데 지키는 병사가 없는 등불 옆자리를 더 좋게 본다(D-06) */
function lanternPull(bot: BotKind, w: World, p: Point): number {
  if (bot !== 'smart') return 1;
  const wanted = w.lanterns.some((l) => besideLantern(l, p) && !['lit', 'missed'].includes(lanternState(l, w.round)) && !w.towers.some((t) => besideLantern(l, t)));
  return wanted ? LANTERN_PULL : 1;
}
const LANTERN_PULL = 1.35;

function coverage(bot: BotKind, w: World, weight: Map<string, number>, kind: TowerKind, level: number, p: Point): number {
  // 칸 모양 범위(23차): 모양 안의 길 칸 가치를 더한다
  const shape = w.shapeOfTower({ kind, level, x: p.x, y: p.y });
  if (shape) {
    let s = 0;
    for (const q of shape) if (weight.has(key(q)) && w.terrainAt(q) !== 'tunnel') s += weight.get(key(q)) ?? 1;
    return s;
  }
  // 단순 봇은 언덕·받침돌 사거리 보너스를 모르고 기본 사거리로 판단한다
  const r = bot === 'naive' ? TOWERS[kind].levels[level - 1].range : w.rangeAt(kind, level, p);
  const min = TOWERS[kind].levels[level - 1].minRange ?? 0;
  let s = 0;
  for (const t of w.routeTiles()) {
    if (w.terrainAt(t) === 'tunnel') continue; // 동굴 안은 못 맞힌다
    const d = Math.hypot(t.x - p.x, t.y - p.y);
    if (d <= r && d >= min) s += weight.get(key(t)) ?? 1;
  }
  return s;
}

/** 북 타워를 p에 level 단계로 두었을 때 이웃 타워가 얻는 화력 합(북 없을 때 대비) */
function drumValue(bot: BotKind, w: World, weight: Map<string, number>, th: Threat[], level: number, p: Point, self?: number): number {
  const lv = TOWERS.drum.levels[level - 1];
  const r = w.rangeAt('drum', level, p);
  let v = 0;
  for (const t of w.towers) {
    if (t.kind === 'drum' || t.id === self) continue;
    if (Math.hypot(t.x - p.x, t.y - p.y) > r) continue;
    const gain = Math.max(0, lv.buff! - w.buffOf(t));
    // 북은 한 발 피해를 키우므로 단단한 적에게 더 값지다(smart는 북을 받기 전후 화력을 비교)
    const before = power(bot, t.kind, t.level, th, 1 + w.buffOf(t));
    const after = power(bot, t.kind, t.level, th, 1 + w.buffOf(t) + gain);
    v += coverage(bot, w, weight, t.kind, t.level, t) * (after - before);
  }
  return v;
}

/** 공략 봇의 길 칸 가치: 여러 둥지가 겹치는 칸, 적이 오래 머무는 칸(늪길↑·얼음길↓), 다음 보스가 지나는 길 */
function smartWeight(w: World, base: Map<string, number>): Map<string, number> {
  const next = w.round + 1;
  // 다음 보스(중간 보스를 넘기면 최종 보스)가 지나는 길
  const boss = w.chapter.bosses.find((b) => b.round >= next);
  const bossTiles = new Set(boss ? w.routeFrom(Math.min(boss.lane, w.map.nests.length - 1)).map(key) : []);
  const out = new Map<string, number>();
  for (const p of w.routeTiles()) {
    const t = w.terrainAt(p);
    let v = (base.get(key(p)) ?? 1) * (t === 'swamp' ? 1 / SWAMP_SLOW : t === 'ice' ? 1 / ICE_FAST : t === 'water' ? 1 / BRIDGE_SLOW : 1);
    if (bossTiles.has(key(p))) v *= 3;
    out.set(key(p), v);
  }
  return out;
}

/** 27차 열린 전장: 지금 적이 올 길(둥지마다)의 칸 가치. 여러 둥지 길이 겹치는 칸은 더 값지다 */
export function routeWeight(w: World): Map<string, number> {
  const weight = new Map<string, number>();
  w.map.nests.forEach((_, i) => {
    for (const p of w.routeFrom(i)) weight.set(key(p), (weight.get(key(p)) ?? 0) + 1);
  });
  return weight;
}

/** 공략 봇의 길목 막기: 잘 버티는 병과부터 길목 칸에 세운다. 골드가 모자라면 다음 정비에 이어서 막는다 */
function closeChoke(w: World, choke: Choke): void {
  const kinds = w.chapterTowers().filter((k) => w.towerUnlocked(k)).sort((a, b) => soldierMaxHp(b, 1) * BLOCK.hold[b] - soldierMaxHp(a, 1) * BLOCK.hold[a]);
  for (const p of choke.tiles) for (const k of kinds) if (w.towerAt(p) || w.placeTower(k, p).ok) break;
}

function buildPhase(bot: BotKind, w: World, _base: Map<string, number>, choke?: Choke): void {
  if (choke) closeChoke(w, choke);
  const th = threats(w.chapter, w.round + 1);
  for (let guard = 0; guard < 40; guard++) {
    // 병사를 세울 때마다 적의 길이 바뀌므로 매번 다시 잰다
    const baseWeight = routeWeight(w);
    const weight = bot === 'smart' ? smartWeight(w, baseWeight) : baseWeight;
    const kinds = w.chapterTowers().filter((k) => w.towerUnlocked(k) && (bot !== 'arrow' || k === 'arrow'));
    const counts: Record<string, number> = {};
    w.towers.forEach((t) => (counts[t.kind] = (counts[t.kind] ?? 0) + 1));
    let best: { value: number; act: () => void } | null = null;
    const consider = (value: number, act: () => void) => {
      if (!best || value > best.value) best = { value, act };
    };
    for (const kind of kinds) {
      const cost = TOWERS[kind].levels[0].cost;
      // 쉬고 돌아온 병사는 골드 없이 선다
      const ready = w.readySoldier(kind);
      const free = !!ready && w.resting.some((r) => r.soldier === ready.id);
      if (!free && w.gold < cost) continue;
      let spot: Point | null = null;
      let cov = 0;
      // 공략 봇: 넓은 길(2026-12-21)에서는 붙잡는 힘이 약한 병과를 적이 지나는 칸 밖에 세워 둘러싸여 쓰러지지 않게 한다
      const lane = bot === 'smart' && w.holdCap({ kind, level: 1 }) < 2 ? new Set(w.routeTiles().map(key)) : null;
      for (let y = 0; y < w.map.height; y++)
        for (let x = 0; x < w.map.width; x++) {
          const p = { x, y };
          if (lane?.has(key(p))) continue;
          if (!w.checkTower(kind, p).ok) continue;
          const c = lanternPull(bot, w, p) * (kind === 'drum' ? drumValue(bot, w, weight, th, 1, p) : coverage(bot, w, weight, kind, 1, p) * spotFactor(bot, w, p));
          if (c > cov) {
            cov = c;
            spot = p;
          }
        }
      if (spot) {
        const s = spot;
        consider((kind === 'drum' ? cov : cov * power(bot, kind, 1, th)) / (free ? 1 : cost), () => w.placeTower(kind, s));
      }
    }
    for (const t of w.towers) {
      if (t.level >= MAX_LEVEL) continue;
      const cost = w.upgradeCost(t)!;
      if (w.gold < cost) continue;
      const sf = spotFactor(bot, w, t);
      const gain =
        t.kind === 'drum'
          ? drumValue(bot, w, weight, th, t.level + 1, t, t.id)
          : (coverage(bot, w, weight, t.kind, t.level + 1, t) * power(bot, t.kind, t.level + 1, th) - coverage(bot, w, weight, t.kind, t.level, t) * power(bot, t.kind, t.level, th)) * sf;
      consider(gain / cost, () => w.upgradeTower(t.id));
    }
    if (!best) break;
    (best as { act: () => void }).act();
  }
}

/** 지휘 기술을 쓰는 간단한 규칙(D-04). 화살비는 적이 뭉쳤을 때, 얼음 숨결은 진지 코앞까지 왔을 때,
 *  북소리는 적이 몰리거나 보스가 왔을 때, 응급 처치는 병사가 많이 다쳤을 때 쓴다 */
function useCommand(w: World): void {
  if (!w.checkCommand().ok) return;
  const seen = w.enemies.filter((e) => w.targetable(e));
  if (w.command === 'rain') {
    let best: { at: { x: number; y: number }; n: number } | null = null;
    for (const e of seen) {
      const n = w.rainTargets(e).length;
      if (!best || n > best.n) best = { at: { x: e.x, y: e.y }, n };
    }
    if (best && best.n >= 5) w.castCommand(best.at);
  } else if (w.command === 'breath') {
    if (seen.some((e) => w.distanceLeft(e) <= 4)) w.castCommand();
  } else if (w.command === 'drum') {
    if (seen.length >= 8 || seen.some((e) => ENEMIES[e.kind].boss)) w.castCommand();
  } else {
    const hurt = w.towers.map((t) => t.hp / t.maxHp);
    if (hurt.filter((r) => r < 0.6).length >= 2 || hurt.some((r) => r < 0.3)) w.castCommand();
  }
}

/** 이 덱으로 네 기술을 다 써 보고 가장 잘 막은 기술(같으면 앞의 것) */
export function botCommand(ch: Chapter, bot: BotKind, deck: string[], choke?: Choke): CommandKind {
  if (bot !== 'smart') return 'rain';
  const score = (c: CommandKind) => {
    const r = play(ch, bot, deck, c, choke);
    return r.won ? 100 + r.hp : r.round;
  };
  const scores = COMMAND_ORDER.map(score);
  return COMMAND_ORDER[scores.indexOf(Math.max(...scores))];
}

/** 봇이 들고 갈 덱(2026-12-13 덱 규칙). 아처 타워만 봇은 궁수만, 단순 봇은 처음 덱, 공략 봇은 덱 후보를 다 해 보고 가장 잘 막은 덱(choke를 주면 그 길목을 막고 해 본다) */
export function botDeck(ch: Chapter, bot: BotKind, choke?: Choke): string[] {
  if (bot === 'arrow') return rosterFor(ch).filter((s) => s.cls === 'arrow' && s.starter).map((s) => s.id);
  if (bot === 'naive') return defaultDeck(ch);
  let best: { deck: string[]; score: number } | null = null;
  for (const deck of deckCandidates(ch)) {
    const r = play(ch, 'smart', deck, 'rain', choke);
    const score = r.won ? 100 + r.hp : r.round;
    if (!best || score > best.score) best = { deck, score };
  }
  return best!.deck;
}

/** 덱 후보 상한. 병과 9개에서 6개를 고르는 수라, 병과가 9개일 때까지는 모든 조합을 그대로 해 본다 */
export const DECK_TRIALS = 84;
const TRIAL_CLASSES = 9;

/** n개에서 k개를 고르는 수 */
function choose(n: number, k: number): number {
  let v = 1;
  for (let i = 1; i <= k; i++) v = (v * (n - k + i)) / i;
  return Math.round(v);
}

/** 병과를 DECK_SIZE개 고르는 조합(병과마다 첫 병사). 병과가 많으면 상성과 쓸모가 좋은 TRIAL_CLASSES개만 조합한다.
 *  병과가 DECK_SIZE보다 적으면 병과마다 첫 병사를 넣고, 남은 자리를 나머지 병사로 채우는 조합 */
export function deckCandidates(ch: Chapter): string[][] {
  // 병과마다 starter가 앞에 오게 한다(정렬은 순서를 지키므로 지금 병사들의 순서는 그대로다)
  const roster = rosterFor(ch).sort((a, b) => Number(!!b.starter) - Number(!!a.starter));
  const all = [...new Set(roster.map((s) => s.cls))];
  const kept = new Set([...all].sort((a, b) => deckWorth(ch, b) - deckWorth(ch, a)).slice(0, TRIAL_CLASSES));
  const classes = all.filter((c) => kept.has(c));
  if (classes.length <= DECK_SIZE) {
    const first = classes.map((c) => roster.find((s) => s.cls === c)!.id);
    const seconds = roster.filter((s) => !first.includes(s.id)).map((s) => s.id);
    const room = Math.min(DECK_SIZE - first.length, seconds.length);
    while (seconds.length > room && choose(seconds.length, room) > DECK_TRIALS) seconds.pop();
    const fills: string[][] = [];
    const fill = (start: number, cur: string[]) => {
      if (cur.length === room) return void fills.push(cur);
      for (let i = start; i < seconds.length; i++) fill(i + 1, [...cur, seconds[i]]);
    };
    fill(0, []);
    return fills.map((f) => [...first, ...f]);
  }
  const out: string[][] = [];
  const pick = (start: number, cur: TowerKind[]) => {
    if (cur.length === DECK_SIZE) return void out.push(cur.map((c) => roster.find((s) => s.cls === c)!.id));
    for (let i = start; i < classes.length; i++) pick(i + 1, [...cur, classes[i]]);
  };
  pick(0, []);
  return out;
}

/** 이 덱으로 길목을 막지 않을 때와 하나씩 막을 때를 해 보고 가장 잘 막은 길목(막지 않는 게 나으면 undefined) */
export function botChoke(ch: Chapter, bot: BotKind, deck: string[]): Choke | undefined {
  if (bot !== 'smart') return undefined;
  const score = (c?: Choke) => {
    const r = play(ch, bot, deck, 'rain', c);
    return r.won ? 100 + r.hp : r.round;
  };
  let best: Choke | undefined;
  let top = score();
  for (const c of ch.chokes ?? []) {
    const v = score(c);
    if (v > top) [best, top] = [c, v];
  }
  return best;
}

export function play(ch: Chapter, bot: BotKind, deck: string[] = botDeck(ch, bot), command: CommandKind = 'rain', choke?: Choke): { won: boolean; round: number; hp: number; log: string[]; boss: string[]; deck: string[] } {
  const w = new World(ch, ch.map, deck);
  w.setCommand(command);
  const log: string[] = [];
  const boss: string[] = [];
  // 여러 둥지의 길이 겹치는 칸은 그만큼 가치가 크다
  const weight = routeWeight(w);
  while (w.phase === 'build') {
    buildPhase(bot, w, weight, choke);
    w.startRound();
    const hpBefore = w.campHp;
    let t = 0;
    const bossHp = new Map<number, string>();
    const bossNote: string[] = [];
    while ((w.phase as string) === 'wave' && t < 900) {
      const before = new Set(w.enemies.map((e) => e.id));
      w.step(1 / 30);
      t += 1 / 30;
      if (Math.round(t * 30) % 15 === 0) useCommand(w);
      // 27차: 쓰러졌다 다 쉰 병사는 전투 중에도 곧바로 다시 세운다(1초마다 확인)
      if (Math.round(t * 30) % 30 === 0 && w.resting.some((r) => r.left <= 0)) buildPhase(bot, w, weight, choke);
      for (const e of w.enemies) if (ENEMIES[e.kind].boss) bossHp.set(e.id, `${e.kind} ${Math.round((100 * e.hp) / e.maxHp)}%`);
      const now = new Set(w.enemies.map((e) => e.id));
      for (const id of before) if (!now.has(id) && bossHp.has(id)) {
        const leaked = w.events.some((ev) => ev.type === 'leak' && ENEMIES[(ev as { kind: EnemyKind }).kind].boss);
        bossNote.push(leaked ? `${bossHp.get(id)} 남기고 샘` : `${bossHp.get(id)!.split(' ')[0]} 처치`);
        boss.push(leaked ? bossHp.get(id)!.split(' ')[1] + ' 남음' : '처치');
        bossHp.delete(id);
      }
      if (process.env.TRACE_BOSS && Math.round(t * 30) % 150 === 0)
        for (const e of w.enemies)
          if (ENEMIES[e.kind].boss) log.push(`    t=${t.toFixed(0)} ${e.kind} hp ${Math.round(e.hp)}/${e.maxHp} 남은 거리 ${w.distanceLeft(e).toFixed(1)}`);
    }
    const leaks = w.events.filter((e) => e.type === 'leak').map((e) => (e as { kind: string }).kind);
    w.events = [];
    const lamps = w.lanterns.length ? `, 등불 ${w.lanterns.filter((l) => l.lit).length}/${w.lanterns.length}` : '';
    log.push(`    ${w.round}라운드: 체력 ${hpBefore}→${w.campHp}, 골드 ${w.gold}, 샌 적 ${leaks.join(',') || '없음'}${lamps}, 타워 ${w.towers.map((x) => x.kind[0] + x.level).join(' ')}${bossNote.length ? ' | 보스: ' + bossNote.join(', ') : ''}`);
  }
  return { won: w.phase === 'won', round: w.round, hp: w.campHp, log, boss, deck: w.deck };
}

