// 난이도 가늠용 자동 플레이 봇. 사람보다 단순하므로 결과는 참고용이다.
// simulate.ts(사람이 보는 결과)와 tune.ts(시작 골드 자동 탐색)가 함께 쓴다.
//
// 밸런스 목표(2026-11-29 사용자 요청): "아무 타워나 길 옆에 놓으면 통과"가 아니라,
// 특정 자리(언덕·수정·받침돌·샘·굽은 길)와 특정 타워(상성)를 써야 깰 수 있다.
//   - smart(공략 봇): 지형 효과와 적 특성(단단함·날개·땅속)을 따져 짓는다 → 이겨야 한다.
//   - arrow(아처 타워만 봇): 자리는 잘 고르지만 아처 타워만 짓는다 → 져야 한다(특정 타워가 필요).
//   - naive(단순 봇): 모든 타워를 쓰지만 지형·상성을 모르고 기본 사거리로 길을 많이 덮는 곳에 짓는다 → 져야 한다.
// 봇은 매 정비 시간에 "길을 덮는 정도 × 화력 ÷ 비용"이 가장 큰 행동(새로 짓기 또는 강화)을 고른다. 무작위 요소는 없다.
import { BRIDGE_SLOW, CRYSTAL_DAMAGE_BONUS, ICE_FAST, SWAMP_SLOW, ENEMIES, PEDESTAL_DAMAGE_BONUS, SPRING_COOLDOWN, GROUND_ONLY, MAX_LEVEL, TOWERS, type Chapter, type EnemyKind, type TowerKind } from '../src/config';
import { key, type Point } from '../src/logic/grid';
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

function coverage(bot: BotKind, w: World, weight: Map<string, number>, kind: TowerKind, level: number, p: Point): number {
  // 단순 봇은 언덕·받침돌 사거리 보너스를 모르고 기본 사거리로 판단한다
  const r = bot === 'naive' ? TOWERS[kind].levels[level - 1].range : w.rangeAt(kind, level, p);
  const min = TOWERS[kind].levels[level - 1].minRange ?? 0;
  let s = 0;
  for (const t of w.map.pathTiles) {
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
  const bossTiles = new Set(boss ? w.map.routes.filter((r) => r.nest === boss.lane).flatMap((r) => r.path.map(key)) : []);
  const out = new Map<string, number>();
  for (const p of w.map.pathTiles) {
    const t = w.terrainAt(p);
    let v = (base.get(key(p)) ?? 1) * (t === 'swamp' ? 1 / SWAMP_SLOW : t === 'ice' ? 1 / ICE_FAST : t === 'water' ? 1 / BRIDGE_SLOW : 1);
    if (bossTiles.has(key(p))) v *= 3;
    out.set(key(p), v);
  }
  return out;
}

/** 공략 봇: 바리케이드를 둘 수 있으면, 열린 길이 지은 타워에 가장 많이 덮이도록 갈래를 막는다 */
function placeBarricade(w: World): void {
  if (w.barricadeLimit() === 0) return;
  for (const b of [...w.barricades]) w.toggleBarricade(b);
  const covered = () => {
    let sum = 0;
    for (const l of w.lanes)
      for (const p of l.pts)
        for (const t of w.towers) if (Math.hypot(t.x + 0.5 - p.x, t.y + 0.5 - p.y) <= w.towerRange(t)) sum += 1;
    return sum / Math.max(1, w.lanes.length);
  };
  let best: Point | null = null;
  let bestV = covered();
  const shared = new Set(w.map.pathTiles.filter((p) => w.map.routes.filter((r) => r.nest === 0).every((r) => r.path.some((q) => q.x === p.x && q.y === p.y))).map(key));
  for (const p of w.map.pathTiles) {
    if (shared.has(key(p))) continue;
    if (!w.toggleBarricade(p).ok) continue;
    const v = covered();
    if (v > bestV) {
      bestV = v;
      best = p;
    }
    w.toggleBarricade(p);
  }
  if (best) w.toggleBarricade(best);
}

function buildPhase(bot: BotKind, w: World, baseWeight: Map<string, number>): void {
  const th = threats(w.chapter, w.round + 1);
  const weight = bot === 'smart' ? smartWeight(w, baseWeight) : baseWeight;
  for (let guard = 0; guard < 40; guard++) {
    const kinds = w.chapterTowers().filter((k) => w.towerUnlocked(k) && (bot !== 'arrow' || k === 'arrow'));
    const counts: Record<string, number> = {};
    w.towers.forEach((t) => (counts[t.kind] = (counts[t.kind] ?? 0) + 1));
    let best: { value: number; act: () => void } | null = null;
    const consider = (value: number, act: () => void) => {
      if (!best || value > best.value) best = { value, act };
    };
    for (const kind of kinds) {
      // 서리 타워는 아처 타워 3개당 1개까지만
      if (kind === 'frost' && (counts.frost ?? 0) * 3 >= (counts.arrow ?? 0)) continue;
      const cost = TOWERS[kind].levels[0].cost;
      if (w.gold < cost) continue;
      let spot: Point | null = null;
      let cov = 0;
      for (let y = 0; y < w.map.height; y++)
        for (let x = 0; x < w.map.width; x++) {
          const p = { x, y };
          if (!w.checkTower(kind, p).ok) continue;
          const c = kind === 'drum' ? drumValue(bot, w, weight, th, 1, p) : coverage(bot, w, weight, kind, 1, p) * spotFactor(bot, w, p);
          if (c > cov) {
            cov = c;
            spot = p;
          }
        }
      if (spot) {
        const s = spot;
        consider((kind === 'drum' ? cov : cov * power(bot, kind, 1, th)) / cost, () => w.placeTower(kind, s));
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

/** 들고 갈 타워를 고르는 챕터: 봇마다 정해진 방식으로 고른다 */
const SMART_LOADOUTS: TowerKind[][] = [
  ['arrow', 'frost', 'oven', 'storm'],
  ['arrow', 'frost', 'oven', 'catapult'],
  ['arrow', 'frost', 'storm', 'poison'],
  ['arrow', 'oven', 'drum', 'frost'],
  ['frost', 'oven', 'catapult', 'storm'],
];

export function play(ch: Chapter, bot: BotKind, loadout?: TowerKind[]): { won: boolean; round: number; hp: number; log: string[]; boss: string[] } {
  if (ch.loadout && !loadout) {
    if (bot === 'arrow') return play(ch, bot, ['arrow']);
    if (bot === 'naive') return play(ch, bot, (Object.keys(TOWERS) as TowerKind[]).slice(0, ch.loadout));
    // 공략 봇: 후보 조합을 모두 해 보고 가장 잘 된 것(남은 체력)을 쓴다
    const tries = SMART_LOADOUTS.map((l) => play(ch, bot, l));
    return tries.reduce((a, b) => (Number(b.won) * 100 + b.hp > Number(a.won) * 100 + a.hp ? b : a));
  }
  const w = new World(ch);
  if (loadout) w.chooseLoadout(loadout);
  const log: string[] = [];
  const boss: string[] = [];
  // 여러 둥지의 길이 겹치는 칸은 그만큼 가치가 크다
  const weight = new Map<string, number>();
  for (const { path } of w.map.routes) for (const p of path) weight.set(key(p), (weight.get(key(p)) ?? 0) + 1);
  while (w.phase === 'build') {
    buildPhase(bot, w, weight);
    if (bot === 'smart') placeBarricade(w);
    w.startRound();
    const hpBefore = w.campHp;
    let t = 0;
    const bossHp = new Map<number, string>();
    const bossNote: string[] = [];
    while ((w.phase as string) === 'wave' && t < 900) {
      const before = new Set(w.enemies.map((e) => e.id));
      w.step(1 / 30);
      t += 1 / 30;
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
    log.push(`    ${w.round}라운드: 체력 ${hpBefore}→${w.campHp}, 골드 ${w.gold}, 샌 적 ${leaks.join(',') || '없음'}, 타워 ${w.towers.map((x) => x.kind[0] + x.level).join(' ')}${bossNote.length ? ' | 보스: ' + bossNote.join(', ') : ''}`);
  }
  return { won: w.phase === 'won', round: w.round, hp: w.campHp, log, boss };
}

