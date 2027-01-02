// Phaser 없이 돌아가는 게임 규칙 전체. 화면(GameScene)은 이 상태를 그리기만 한다.
import {
  ARROW_RAIN,
  COMMANDS,
  FIRST_AID,
  WAR_DRUM,
  FROST_BREATH,
  DECK_SIZE,
  NEXT_ROUND,
  CLEAN_STREAK,
  defaultDeck,
  rosterFor,
  soldierById,
  soldierTitle,
  type Soldier,
  BRIDGE_SLOW,
  BLOCK,
  enemyAtk,
  soldierMaxHp,
  shapeTiles,
  AIMED,
  AIM_MODES,
  type AimMode,
  ARMORED_BONUS,
  ELITE_HP,
  FOG_RANGE,
  RUSH_SPEED,
  roundEvent,
  ROUND_EVENTS,
  type RoundEventKind,
  WET_SECONDS,
  WET_FROST_MUL,
  CAMP_HP,
  CHAPTERS,
  ENEMIES,
  fliesStraight,
  GROUND_ONLY,
  HILL_RANGE_BONUS,
  ICE_FAST,
  MAX_LEVEL,
  HERO_LEVEL,
  HERO_LIMIT_DEFAULT,
  towerLevel,
  josaEunNeun,
  josaIGa,
  SELL_RATE,
  SWAMP_SLOW,
  CRYSTAL_DAMAGE_BONUS,
  PEDESTAL_DAMAGE_BONUS,
  PEDESTAL_RANGE_BONUS,
  SCORCH_DPS,
  SPRING_COOLDOWN,
  TOWERS,
  type Chapter,
  type EnemyKind,
  type CommandKind,
  type TowerKind,
  type TowerLevel,
} from '../config';
import { abilityOf } from './abilities';
import { DIRS, key, parseMap, type ParsedMap, type Point } from './grid';
import { LANTERN, inLanternLight, lanternState, lanternWatch, makeLanterns, type Lantern, type LanternWatch } from './lanterns';
import { buildWave, type Spawn } from './waves';

export type Phase = 'build' | 'wave' | 'won' | 'lost';

export interface Tower {
  id: number;
  /** 배치한 병사 id(SOLDIERS). 병과는 kind */
  soldier: string;
  kind: TowerKind;
  x: number;
  y: number;
  level: number; // 1~MAX_LEVEL, 영웅이면 HERO_LEVEL
  cooldown: number;
  invested: number;
  /** 노림(없으면 앞쪽) */
  aim?: AimMode;
  /** 이번 판에 실제로 깎은 적 체력(넘친 피해·북 버프 몫은 빼지 않는다, 독 포함) */
  dealt?: number;
  /** 길막 체력(27차). 적에게 맞아 0이 되면 쓰러져 쉬러 간다 */
  hp: number;
  maxHp: number;
  /** 병사 능력이 세어 두는 값(abilities.ts). 다시 세우면 비어 있다 */
  memo: Record<string, number>;
}

/** 쓰러져 쉬는 병사(27차): left초 뒤 같은 단계로 다시 세울 수 있다(골드 없이) */
export interface Resting {
  soldier: string;
  kind: TowerKind;
  level: number;
  invested: number;
  left: number;
}

export interface Enemy {
  id: number;
  kind: EnemyKind;
  /** 나온 둥지 번호(map.nests의 순서) */
  nest: number;
  hp: number;
  maxHp: number;
  /** 지금까지 걸은 거리(타일) */
  dist: number;
  x: number; // 타일 단위 실수 좌표
  y: number;
  /** 지금 향하는 칸(땅 위 적). 그 칸에 병사가 서 있으면 멈춰서 때린다 */
  tx: number;
  ty: number;
  /** 지금 때리고 있는 병사 id(0이면 걷는 중) */
  attacking: number;
  /** 붙잡은 병사 id(0이면 없음). 넓은 길 저지: 병사 둘레 한 칸 안을 지나다 붙잡히면 그 병사가 쓰러지거나 물러날 때까지 멈춰 싸운다 */
  heldBy: number;
  /** 이 적이 가는 진지 칸(map.camps 번호). 넓은 길에서 나온 입구 칸에 맞는 진지 칸으로 가서 줄이 섞이지 않는다 */
  track: number;
  /** 마지막으로 걸은 방향. 값이 같은 칸이면 이 방향을 이어 간다 */
  hx: number;
  hy: number;
  slowFactor: number;
  slowUntil: number;
  /** 강(다리)을 건너 젖어 있는 시각까지. 젖은 적은 서리에 더 느려진다 */
  wetUntil: number;
  /** 독(초당 피해, 방어 무시)과 끝나는 시각 */
  poisonDps: number;
  poisonUntil: number;
  /** 지금 걸린 독을 건 타워 id(0이면 없음). 독 피해를 그 타워 몫으로 센다 */
  poisonBy: number;
  /** 체력을 0으로 만든 병사(화살비·불탄 길이면 없음) */
  slainBy?: Tower;
  /** 사건 '정예 무리'의 정예 */
  elite: boolean;
  /** 사건 '갑옷 무리'로 더한 단단함 */
  armorBonus: number;
  /** 체력 배율(갈라진 조각이 물려받는다) */
  scale: number;
}

export interface Projectile {
  id: number;
  kind: 'arrow' | 'oven' | 'stone';
  x: number;
  y: number;
  targetId: number;
  tx: number;
  ty: number;
  speed: number;
  damage: number;
  splash: number;
  /** 쏜 타워 */
  by: Tower;
}

export type GameEvent =
  | { type: 'message'; text: string }
  | { type: 'explosion'; x: number; y: number; radius: number }
  | { type: 'pulse'; x: number; y: number; radius: number; tiles?: Point[] }
  | { type: 'bolt'; points: { x: number; y: number }[] }
  | { type: 'cloud'; x: number; y: number; radius: number }
  | { type: 'rain'; x: number; y: number; radius: number }
  | { type: 'lantern'; x: number; y: number; what: 'wake' | 'lit' }
  | { type: 'breath'; frozen: { x: number; y: number }[] }
  | { type: 'drum' }
  | { type: 'aid'; healed: { x: number; y: number; amount: number }[] }
  | { type: 'kill'; x: number; y: number; gold: number; kind: EnemyKind }
  | { type: 'leak'; amount: number; kind: EnemyKind }
  | { type: 'fall'; x: number; y: number; name: string }
  /** 병사 능력이 터진 자리에 띄울 짧은 글자 */
  | { type: 'skill'; x: number; y: number; text: string };

export interface Result {
  ok: boolean;
  reason?: string;
}

const fail = (reason: string): Result => ({ ok: false, reason });
const OK: Result = { ok: true };

/** 야영지까지 새어 들어온 적 하나 */
export interface Leak {
  kind: EnemyKind;
  /** 나온 둥지 번호(map.nests의 순서) */
  nest: number;
  /** 깎은 야영지 체력 */
  amount: number;
}

/** 넓은 길의 줄 하나: 입구 칸과 거기서 진지까지 적이 갈 길 */
export interface Lane {
  start: Point;
  route: Point[];
}

/** 어느 칸에 병사를 세우면 적의 길이 어떻게 바뀌나(배치 미리보기) */
export interface BlockPreview {
  /** 세운 뒤의 길(allLanes와 같은 순서) */
  lanes: Lane[];
  /** 그 칸을 지나다가 옆으로 돌아가는 줄 수 */
  turned: number;
  /** 돌아가지 않고 병사를 때려 뚫으려는 줄 수 */
  smashed: number;
  /** 돌아가는 줄 중 가장 많이 길어지는 칸 수(옆 줄로 비켜 갈 뿐이면 0) */
  longer: number;
}

export class World {
  readonly chapter: Chapter;
  readonly map: ParsedMap;
  /** 지금 라운드의 사건(전투 중에만) */
  event: RoundEventKind | null = null;
  gold: number;
  campHp = CAMP_HP;
  round = 0; // 시작한 라운드 수
  /** 챕터를 깬 뒤 '끝없이 버티기'로 이어 가는 중이면 true: 마지막 라운드를 넘겨도 이기지 않고 질 때까지 계속 */
  endless = false;
  phase: Phase = 'build';
  time = 0;
  towers: Tower[] = [];
  /** 쓰러져 쉬는 병사 */
  resting: Resting[] = [];
  enemies: Enemy[] = [];
  projectiles: Projectile[] = [];
  /** 이번 챕터에 들고 온 병사 id(최대 DECK_SIZE). 병사마다 한 명씩만 세울 수 있다 */
  deck: string[];
  /**
   * 시험장 모드(테스트·밸런스 스크립트용): 덱과 '병사마다 한 명' 제한 없이 병과만으로 세운다.
   * 이렇게 세운 타워는 soldier가 ''이고 병사 특성이 붙지 않는다.
   */
  sandbox = false;
  /** 다음 라운드가 저절로 시작하기까지 남은 초(정비 중에만, 1라운드 전에는 null) */
  nextIn: number | null = null;
  events: GameEvent[] = [];
  /** 도전과제 판정용 기록: 동시에 서 있던 타워 수의 최고치, 판 타워 수, 부른 영웅 수, 적이 샌 라운드.
   *  leaks는 샌 적 하나하나(종류·나온 둥지·깎은 체력). 진 판의 결과 창에서 어디가 뚫렸는지 보여 준다 */
  record = { peakTowers: 0, sold: 0, heroes: 0, leakedRounds: [] as number[], leaks: [] as Leak[] };
  /** 이번 판에 고른 지휘 기술과, 다시 쓸 수 있는 시각(time 기준, 전투 중에만 흐른다) */
  command: CommandKind = 'rain';
  commandReadyAt = 0;
  private drumUntil = 0;
  /** 적을 하나도 흘리지 않고 막은 라운드가 몇 번 이어졌나(CLEAN_STREAK 보너스) */
  cleanStreak = 0;
  /** 곁에서 지켜 켜는 등불(D-06). 챕터에 없으면 빈 목록 */
  lanterns: Lantern[] = [];
  /** 지난 라운드 끝 뒤로 적이 샌 적이 있나 */
  private leakedSinceClear = false;

  private pathKeys: Set<string>;
  /** 나올 적(at은 world.time 기준 절대 시각). 라운드를 겹쳐 부르면 뒤에 이어 붙는다 */
  private spawnQueue: Spawn[] = [];
  /** 지금 라운드의 마지막 적이 나오는 시각(world.time 기준) */
  private lastSpawnAt = 0;
  /** 마지막으로 라운드를 시작한 때(연달아 부르기 막기) */
  private lastStartAt = -Infinity;
  private nextId = 1;
  /** 둥지마다 다음 적이 나올 입구 칸 차례(넓은 길 입구를 번갈아 쓴다) */
  private gateTurn: number[] = [];

  constructor(chapter: Chapter = CHAPTERS[0], rows: string[] = chapter.map, deck?: string[]) {
    this.chapter = chapter;
    this.gold = chapter.startGold;
    this.deck = deck ? World.validDeck(chapter, deck) : defaultDeck(chapter);
    this.map = parseMap(rows);
    if (rows === chapter.map) this.lanterns = makeLanterns(chapter.lanterns);
    this.pathKeys = new Set(this.map.pathTiles.map(key));
    this.campKeys = new Set(this.map.camps.map(key));
    this.refreshFlow();
  }

  // ---------- 열린 전장 길찾기(27차) ----------

  /** 진지 칸마다, 칸마다 그 진지 칸까지 가는 값(병사가 선 칸은 BLOCK.detour만큼 비싸다). 병사가 바뀔 때마다 다시 잰다.
   *  2026-12-21 넓은 길 개편: 모든 무리가 흙길을 똑같이 좋아한다. 적은 제 줄(track)의 진지 칸을 향해 넓은 길의 제 줄로 걷는다 */
  private flows: number[][] = [];
  private campKeys = new Set<string>();

  /** 땅 위 적이 밟을 수 있는 칸: 나무·바위·낭떠러지·물(다리 빼고)·용암·샘은 못 지나간다 */
  walkable(p: Point): boolean {
    if (!this.inBounds(p)) return false;
    const t = this.terrainAt(p);
    if (t === 'tree' || t === 'rock' || t === 'void' || t === 'lava' || t === 'spring') return false;
    if (t === 'water' && !this.isPath(p)) return false;
    return !this.lanternAt(p);
  }

  private idx(p: Point): number {
    return p.y * this.map.width + p.x;
  }

  /** 진지까지의 값 다시 재기(다익스트라, 칸이 적어 단순하게) */
  refreshFlow(): void {
    this.flows = this.map.camps.map((c) => this.flowTo(c));
  }

  /** extra: 아직 세우지 않은 병사 한 명이 그 칸에 섰다고 칠 때(배치 미리보기) */
  private flowTo(camp: Point, extra?: Point): number[] {
    const { width: W, height: H } = this.map;
    const dist = new Array(W * H).fill(Infinity);
    const done = new Array(W * H).fill(false);
    const blocked = new Set(this.towers.map((t) => this.idx(t)));
    if (extra) blocked.add(this.idx(extra));
    dist[this.idx(camp)] = 0;
    for (;;) {
      let best = -1;
      for (let i = 0; i < dist.length; i++) if (!done[i] && dist[i] < Infinity && (best < 0 || dist[i] < dist[best])) best = i;
      if (best < 0) break;
      done[best] = true;
      const bx = best % W;
      const by = Math.floor(best / W);
      // 이 칸(best)에 들어오는 이웃 n: n의 값 = n을 밟는 값 + best의 값
      for (const d of DIRS) {
        const n = { x: bx + d.x, y: by + d.y };
        if (!this.walkable(n)) continue;
        const ni = this.idx(n);
        // 적은 흙길(1)을 좋아하고 길 밖 땅은 BLOCK.offRoad로 꺼린다. 병사가 선 칸은 BLOCK.detour만큼 더 비싸다
        const ground = this.offRoad(n) ? BLOCK.offRoad : 1;
        const enter = ground + (blocked.has(ni) ? BLOCK.detour : 0);
        if (dist[best] + enter < dist[ni]) dist[ni] = dist[best] + enter;
      }
    }
    return dist;
  }

  /** 진지 대표 칸의 줄 번호 */
  private get midTrack(): number {
    return this.map.camps.findIndex((c) => c.x === this.map.camp.x && c.y === this.map.camp.y);
  }

  /** 둥지 입구의 i번째 칸에서 나온 적이 갈 진지 칸 번호(입구 칸과 진지 칸을 순서대로 짝짓는다) */
  trackOf(nest: number, gateIndex: number): number {
    const n = this.map.gates[nest]?.length ?? 1;
    const m = this.map.camps.length;
    return n <= 1 ? this.midTrack : Math.round((gateIndex * (m - 1)) / (n - 1));
  }

  isCamp(p: Point): boolean {
    return this.campKeys.has(key(p));
  }

  /** 흙길·진지·둥지가 아닌 땅(풀밭·언덕·늪 등): 적이 꺼리고 느리게 걷는다 */
  offRoad(p: Point): boolean {
    if (this.isPath(p)) return false;
    const t = this.terrainAt(p);
    return t !== 'camp' && t !== 'nest';
  }

  /** 칸에서 그 줄의 진지 칸까지 값(못 가는 칸은 Infinity). 줄을 주지 않으면 진지 대표 칸 */
  flowAt(p: Point, track = this.midTrack): number {
    const f = this.flows[track] ?? this.flows[0];
    return this.inBounds(p) && f ? f[this.idx(p)] : Infinity;
  }

  /** 이 칸에서 다음에 밟을 칸(값이 가장 작은 이웃). 같은 값이면 지금 방향을 이어 간다 */
  private nextTile(p: Point, track: number, prefer?: Point): Point | null {
    let best: Point | null = null;
    let bv = this.flowAt(p, track);
    const dirs = prefer ? [prefer, ...DIRS.filter((d) => d.x !== prefer.x || d.y !== prefer.y)] : DIRS;
    for (const d of dirs) {
      const n = { x: p.x + d.x, y: p.y + d.y };
      if (!this.walkable(n)) continue;
      const v = this.flowAt(n, track);
      if (v < bv) {
        bv = v;
        best = n;
      }
    }
    return best;
  }

  /** 둥지(대표 칸)에서 진지까지 적이 지금 갈 길(칸 순서). 봇·테스트가 쓴다 */
  routeFrom(nest: number): Point[] {
    const gate = this.map.gates[nest];
    const i = gate.findIndex((g) => g.x === this.map.nests[nest].x && g.y === this.map.nests[nest].y);
    return this.routeFromTile(this.map.nests[nest], this.trackOf(nest, i));
  }

  /** 둥지 입구 칸마다 적이 지금 갈 길(넓은 길의 줄들). 화면의 예상 경로가 쓴다 */
  laneRoutes(nest: number): Lane[] {
    return (this.map.gates[nest] ?? []).map((g, i) => ({ start: g, route: this.routeFromTile(g, this.trackOf(nest, i)) }));
  }

  /** 모든 둥지 입구 칸의 지금 길(둥지·입구 칸 순서) */
  allLanes(): Lane[] {
    return this.map.nests.flatMap((_, ni) => this.laneRoutes(ni));
  }

  /** p에 병사를 세우면 적이 갈 길을 미리 잰다. 판의 상태는 바꾸지 않는다 */
  previewBlock(p: Point): BlockPreview {
    const before = this.allLanes();
    const flows = this.flows;
    this.flows = this.map.camps.map((c) => this.flowTo(c, p));
    const lanes = this.allLanes();
    this.flows = flows;
    const through = (l: Lane) => l.route.some((q) => q.x === p.x && q.y === p.y);
    let turned = 0;
    let smashed = 0;
    let longer = 0;
    before.forEach((l, i) => {
      if (!through(l)) return;
      if (through(lanes[i])) smashed++;
      else {
        turned++;
        longer = Math.max(longer, lanes[i].route.length - l.route.length);
      }
    });
    return { lanes, turned, smashed, longer };
  }

  /** 아무 칸에서 그 줄의 진지 칸까지 적이 지금 갈 길(어느 진지 칸이든 닿으면 끝) */
  private routeFromTile(from: Point, track: number): Point[] {
    const out: Point[] = [];
    let cur: Point = { ...from };
    let dir: Point | undefined = this.gateHeading(from);
    for (let k = 0; k < this.map.width * this.map.height; k++) {
      const n = this.nextTile(cur, track, dir);
      if (!n) break;
      dir = { x: n.x - cur.x, y: n.y - cur.y };
      out.push(n);
      cur = n;
      if (this.isCamp(n)) break;
    }
    return out;
  }

  /** 둥지 입구 칸이면 입구 밖 흙길 쪽 방향(넓은 길에서 곧장 제 줄로 걷게), 아니면 없음 */
  private gateHeading(p: Point): Point | undefined {
    if (this.map.terrain[p.y]?.[p.x] !== 'nest') return undefined;
    return DIRS.find((d) => this.isPath({ x: p.x + d.x, y: p.y + d.y }));
  }

  /** 모든 둥지 입구에서 오는 지금 경로 칸(겹치지 않게) */
  routeTiles(): Point[] {
    const seen = new Map<string, Point>();
    for (const { route } of this.allLanes()) for (const p of route) seen.set(key(p), p);
    return [...seen.values()];
  }

  // ---------- 조회 ----------

  get finalRound(): number {
    return this.chapter.finalRound;
  }

  /** 마지막 라운드를 넘겨 막아 낸 라운드 수(끝없이 버티기). 지금 싸우는 라운드는 세지 않는다 */
  get endlessCleared(): number {
    const cleared = this.round - (this.phase === 'build' ? 0 : 1);
    return Math.max(0, cleared - this.finalRound);
  }

  /** 챕터를 깬 뒤 같은 판을 이어서 끝없이 버틴다. 라운드가 오를수록 적 수·체력은 원래 규칙대로 계속 는다 */
  continueEndless(): Result {
    if (this.phase !== 'won') return fail('챕터를 깬 뒤에만 이어 갈 수 있어요');
    this.endless = true;
    this.phase = 'build';
    this.nextIn = NEXT_ROUND.autoDelay; // 끝없이 버티기도 20초 뒤 저절로 시작
    this.emit('끝없는 밤 — 종은 울렸지만 무리는 그치지 않는다. 얼마나 버틸 수 있을까?');
    return OK;
  }

  inBounds(p: Point): boolean {
    return p.x >= 0 && p.y >= 0 && p.x < this.map.width && p.y < this.map.height;
  }

  isPath(p: Point): boolean {
    return this.pathKeys.has(key(p));
  }

  terrainAt(p: Point) {
    return this.map.terrain[p.y][p.x];
  }

  /** 적이 야영지까지 남은 거리(타일) */
  distanceLeft(e: Enemy): number {
    const { camp } = this.map;
    if (fliesStraight(e.kind)) return Math.hypot(camp.x + 0.5 - e.x, camp.y + 0.5 - e.y);
    // 향하는 칸의 값 + 그 칸까지 남은 거리
    return this.flowAt({ x: e.tx, y: e.ty }, e.track) + Math.hypot(e.tx + 0.5 - e.x, e.ty + 0.5 - e.y);
  }

  /** 고를 수 있는 병사 중에서만, 겹치지 않게, DECK_SIZE까지 남긴다 */
  static validDeck(chapter: Chapter, ids: string[]): string[] {
    const ok = new Set(rosterFor(chapter).map((x) => x.id));
    return [...new Set(ids)].filter((id) => ok.has(id)).slice(0, DECK_SIZE);
  }

  /** 정비 중(1라운드 전)에만 덱을 바꿀 수 있다 */
  setDeck(ids: string[]): Result {
    if (this.round > 0 || this.towers.length) return fail('병사를 세운 뒤에는 덱을 바꿀 수 없어요');
    const deck = World.validDeck(this.chapter, ids);
    if (deck.length === 0) return fail('병사를 한 명 이상 데려가야 해요');
    this.deck = deck;
    return OK;
  }

  deckSoldiers(): Soldier[] {
    return this.deck.map(soldierById);
  }

  /** 이 병사가 지금 맵에 서 있는지 */
  deployed(id: string): boolean {
    return this.towers.some((t) => t.soldier === id);
  }

  /** 쓰러져 쉬는 중이면 남은 초, 아니면 0 */
  restLeft(id: string): number {
    return this.resting.find((r) => r.soldier === id)?.left ?? 0;
  }

  /** 덱에서 지금 세울 수 있는 이 병과의 첫 병사(서 있거나 쉬는 병사 빼고) */
  readySoldier(kind: TowerKind): Soldier | undefined {
    return this.deckSoldiers().find((x) => x.cls === kind && !this.deployed(x.id) && this.restLeft(x.id) <= 0);
  }

  /** 덱에 든 병과(카드 순서대로, 겹치지 않게). 봇·도감용 */
  chapterTowers(): TowerKind[] {
    if (this.sandbox) return [...new Set(rosterFor(this.chapter).map((x) => x.cls))];
    return [...new Set(this.deckSoldiers().map((x) => x.cls))];
  }

  /** 덱에 이 병과의 세울 수 있는 병사가 남았는지 */
  towerUnlocked(kind: TowerKind): boolean {
    return this.sandbox ? this.chapterTowers().includes(kind) : !!this.readySoldier(kind);
  }

  /** 타워(병사) 이름: "궁수 리나", 영웅이면 "영웅 궁수 리나" */
  unitName(t: Pick<Tower, 'soldier' | 'level' | 'kind'>): string {
    const name = t.soldier ? soldierTitle(soldierById(t.soldier)) : TOWERS[t.kind].name;
    return `${t.level >= HERO_LEVEL ? '영웅 ' : ''}${name}`;
  }

  towerAt(p: Point): Tower | undefined {
    return this.towers.find((t) => t.x === p.x && t.y === p.y);
  }

  /** 단계 수치에 병사 특성(피해·재사용 배율)을 반영한다. 고수는 피해 배율이 버프에, 독술사는 독에 붙는다 */
  stats(t: Pick<Tower, 'kind' | 'level'> & { soldier?: string }): TowerLevel {
    const base = towerLevel(t.kind, t.level);
    const mod = t.soldier ? soldierById(t.soldier).mod : null;
    if (!mod) return base;
    const d = mod.damage ?? 1;
    return {
      ...base,
      damage: base.damage * d,
      cooldown: base.cooldown * (mod.cooldown ?? 1),
      buff: base.buff !== undefined ? base.buff * d : undefined,
      dot: base.dot !== undefined ? base.dot * d : undefined,
    };
  }

  /** 이 칸에 세웠을 때의 사거리(언덕·받침돌·병사 특성 포함) */
  rangeAt(kind: TowerKind, level: number, p: Point, soldier?: string): number {
    const t = this.inBounds(p) ? this.terrainAt(p) : null;
    const bonus = t === 'hill' ? HILL_RANGE_BONUS : t === 'pedestal' ? PEDESTAL_RANGE_BONUS : 0;
    const trait = soldier ? (soldierById(soldier).mod.range ?? 0) : 0;
    return towerLevel(kind, level).range + bonus + trait - (this.event === 'fog' ? FOG_RANGE : 0);
  }

  towerRange(t: Tower): number {
    return this.rangeAt(t.kind, t.level, t, t.soldier);
  }

  /** 북 타워에게 받는 피해 증가율(여러 북이 닿으면 가장 큰 값 하나) */
  buffOf(t: Tower): number {
    let best = 0;
    for (const d of this.towers) {
      if (d.kind !== 'drum' || d === t) continue;
      if (Math.hypot(d.x - t.x, d.y - t.y) <= this.towerRange(d)) best = Math.max(best, this.stats(d).buff ?? 0);
    }
    return best;
  }

  /** 적에게 맞을 때 덜 받는 비율: 방패병 자신의 막기(guard)와 바로 옆 방패병 영웅의 감싸기(cover) 중 큰 값 */
  guardOf(t: Tower): number {
    let best = this.stats(t).guard ?? 0;
    for (const s of this.towers) {
      if (s === t || s.kind !== 'shield') continue;
      const cover = this.stats(s).cover ?? 0;
      if (cover > best && Math.abs(s.x - t.x) <= 1 && Math.abs(s.y - t.y) <= 1) best = cover;
    }
    return best;
  }

  /** 피해 배율: 북 타워 + 수정 밭·받침돌 */
  damageMul(t: Tower): number {
    const ground = this.terrainAt(t);
    const crystal = ground === 'crystal' ? 1 + CRYSTAL_DAMAGE_BONUS : ground === 'pedestal' ? 1 + PEDESTAL_DAMAGE_BONUS : 1;
    return (1 + this.buffOf(t)) * crystal;
  }

  /** 북 타워까지 반영한 한 발 피해 */
  damageOf(t: Tower): number {
    return Math.round(this.stats(t).damage * this.damageMul(t) * 10) / 10;
  }

  /** 독 타워가 거는 독의 초당 피해(북·수정 반영) */
  poisonOf(t: Tower): number {
    return Math.round((this.stats(t).dot ?? 0) * this.damageMul(t) * 10) / 10;
  }

  /** 동굴 안에 있는 적은 보이지 않아 공격할 수 없다 */
  targetable(e: Enemy): boolean {
    if (e.hp <= 0) return false;
    const tile = { x: Math.floor(e.x), y: Math.floor(e.y) };
    if (this.inBounds(tile) && this.isPath(tile) && this.terrainAt(tile) === 'tunnel') return false;
    return !this.burrowed(e);
  }

  /** 동굴 안이 아닌지(땅속에 숨었는지는 따지지 않는다) */
  private visibleOnPath(e: Enemy): boolean {
    const tile = { x: Math.floor(e.x), y: Math.floor(e.y) };
    return !(this.inBounds(tile) && this.isPath(tile) && this.terrainAt(tile) === 'tunnel');
  }

  /** 굴파기 두더지처럼 땅속에 숨어 있는지 */
  burrowed(e: Enemy): boolean {
    const b = ENEMIES[e.kind].burrow;
    if (!b) return false;
    return (this.time + e.id * 0.7) % b.cycle < b.hidden;
  }

  /** 강을 건너 젖어 있는지 */
  wet(e: Enemy): boolean {
    return e.wetUntil > this.time;
  }

  /** 샘 바로 옆(대각선 포함)인지 */
  nearSpring(p: Point): boolean {
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const q = { x: p.x + dx, y: p.y + dy };
        if ((dx || dy) && this.inBounds(q) && this.terrainAt(q) === 'spring') return true;
      }
    return false;
  }

  /** 샘과 병사 능력(자기 것·곁의 병사가 주는 것)까지 반영한 재사용 시간 */
  cooldownOf(t: Tower): number {
    const own = abilityOf(t);
    let aura = 1;
    for (const o of this.towers) {
      const ab = o === t ? null : abilityOf(o);
      if (ab?.rule.auraCooldown && Math.hypot(o.x - t.x, o.y - t.y) <= this.towerRange(o)) aura = Math.min(aura, ab.rule.auraCooldown(ab.a, o, this));
    }
    return this.stats(t).cooldown * (this.nearSpring(t) ? SPRING_COOLDOWN : 1) * (own?.rule.cooldown?.(own.a, t, this) ?? 1) * aura;
  }

  /** 방어(armor)를 반영해 피해를 준다. by를 주면 그 타워의 능력을 걸고, 그 타워가 깎은 체력으로 센다 */
  private hit(e: Enemy, damage: number, by?: Tower): void {
    const ab = by ? abilityOf(by) : null;
    const dealt = damage * (ab?.rule.damage?.(ab.a, by!, e, this) ?? 1);
    const armor = (ENEMIES[e.kind].armor ?? 0) + e.armorBonus;
    this.wound(e, armor ? Math.max(1, dealt - armor) : dealt, by);
    ab?.rule.hit?.(ab.a, by!, e, this);
  }

  /** 체력을 깎고, 실제로 깎인 양(남은 체력까지만)을 타워 기록에 더한다 */
  private wound(e: Enemy, amount: number, by?: Tower): void {
    const real = Math.max(0, Math.min(e.hp, amount));
    e.hp -= amount;
    if (!by || real <= 0) return;
    by.dealt = (by.dealt ?? 0) + real;
    if (e.hp <= 0) e.slainBy = by;
  }

  /** 지금 서 있는 타워 중 가장 많이 깎은 타워(아무도 못 깎았으면 null) */
  topTower(): Tower | null {
    let best: Tower | null = null;
    for (const t of this.towers) if ((t.dealt ?? 0) > 0 && (!best || t.dealt! > best.dealt!)) best = t;
    return best;
  }

  /** 다음 단계 강화 비용. 최고 단계면 null */
  upgradeCost(t: Tower): number | null {
    if (t.level < MAX_LEVEL) return TOWERS[t.kind].levels[t.level].cost;
    const hero = TOWERS[t.kind].hero;
    return t.level === MAX_LEVEL && hero ? hero.level.cost : null;
  }

  /** 이 챕터에서 부를 수 있는 영웅 수와 이미 부른 수 */
  heroLimit(): number {
    return this.chapter.heroLimit ?? HERO_LIMIT_DEFAULT;
  }

  heroCount(): number {
    return this.towers.filter((t) => t.level >= HERO_LEVEL).length;
  }

  /** 다음 강화가 영웅 소환인지 */
  nextIsHero(t: Tower): boolean {
    return t.level === MAX_LEVEL && !!TOWERS[t.kind].hero;
  }

  // ---------- 타워 ----------

  /** 이 병과의 병사를 p에 세울 수 있는지(덱에 남은 그 병과 첫 병사 기준) */
  checkTower(kind: TowerKind, p: Point): Result {
    if (this.sandbox) return this.chapterTowers().includes(kind) ? this.checkSpot(kind, p) : fail('이 챕터에서는 쓸 수 없는 병과예요');
    const sd = this.readySoldier(kind);
    if (!sd) return fail(this.chapterTowers().includes(kind) ? '이 병과 병사는 모두 배치했어요' : '덱에 없는 병과예요');
    return this.checkSoldier(sd.id, p);
  }

  /** 이 병사를 p에 세울 수 있는지 */
  checkSoldier(id: string, p: Point): Result {
    if (!this.deck.includes(id)) return fail('덱에 없는 병사예요');
    if (this.deployed(id)) return fail('이미 배치한 병사예요');
    const rest = this.restLeft(id);
    if (rest > 0) return fail(`쓰러져 쉬는 중이에요(${Math.ceil(rest)}초 뒤 다시 나설 수 있어요)`);
    // 쉬고 돌아온 병사는 골드 없이 같은 단계로 다시 선다
    const back = this.resting.find((r) => r.soldier === id);
    return this.checkSpot(soldierById(id).cls, p, back ? 0 : undefined);
  }

  /** 자리·골드만 따진다. 열린 전장(27차): 적이 지나갈 수 있는 칸이면 어디든 선다(진지·둥지·동굴·적이 있는 칸 빼고) */
  private checkSpot(kind: TowerKind, p: Point, cost = TOWERS[kind].levels[0].cost): Result {
    if (this.phase === 'won' || this.phase === 'lost') return fail('게임이 끝났어요');
    if (!this.inBounds(p)) return fail('맵 밖이에요');
    const t = this.terrainAt(p);
    if (t === 'camp') return fail('진지 위에는 세울 수 없어요');
    if (t === 'nest') return fail('둥지 위에는 세울 수 없어요');
    if (t === 'tunnel') return fail('동굴 안에는 세울 수 없어요');
    if (t === 'water' && this.isPath(p)) return fail('다리 위에는 세울 수 없어요');
    if (this.lanternAt(p)) return fail('등불 자리예요. 바로 옆 칸에 세워 지켜 주세요');
    if (!this.walkable(p)) return fail(t === 'water' ? '물 위에는 세울 수 없어요' : '여기에는 세울 수 없어요');
    if (this.towerAt(p)) return fail('이미 병사가 있어요');
    if (this.enemies.some((e) => !ENEMIES[e.kind].flying && Math.floor(e.x) === p.x && Math.floor(e.y) === p.y)) return fail('적이 있는 칸에는 세울 수 없어요');
    if (this.gold < cost) return fail('골드가 부족해요');
    return OK;
  }

  /** 이 병과의 남은 첫 병사를 세운다(테스트·봇 편의) */
  placeTower(kind: TowerKind, p: Point): Result {
    if (this.sandbox) {
      const c = this.checkTower(kind, p);
      if (!c.ok) return c;
      return this.addTower('', kind, p);
    }
    const sd = this.readySoldier(kind);
    if (!sd) return this.checkTower(kind, p);
    return this.placeSoldier(sd.id, p);
  }

  placeSoldier(id: string, p: Point): Result {
    const c = this.checkSoldier(id, p);
    if (!c.ok) return c;
    const back = this.resting.findIndex((r) => r.soldier === id);
    if (back >= 0) {
      // 쉬고 돌아온 병사: 같은 단계, 골드 없이, 체력 가득
      const r = this.resting.splice(back, 1)[0];
      return this.addTower(id, r.kind, p, r.level, 0, r.invested);
    }
    return this.addTower(id, soldierById(id).cls, p);
  }

  private addTower(soldier: string, kind: TowerKind, p: Point, level = 1, cost = TOWERS[kind].levels[0].cost, invested = cost): Result {
    this.gold -= cost;
    const hp = soldierMaxHp(kind, level);
    this.towers.push({ id: this.nextId++, soldier, kind, x: p.x, y: p.y, level, cooldown: 0, invested, hp, maxHp: hp, memo: {} });
    this.record.peakTowers = Math.max(this.record.peakTowers, this.towers.length);
    this.refreshFlow();
    return OK;
  }

  /** 병사가 쓰러진다: 맵에서 내려가 BLOCK.rest초 쉰다(시험장 병사는 그냥 사라진다) */
  private fall(t: Tower): void {
    this.towers = this.towers.filter((x) => x !== t);
    if (t.soldier) this.resting.push({ soldier: t.soldier, kind: t.kind, level: t.level, invested: t.invested, left: BLOCK.rest });
    const name = this.unitName(t);
    this.events.push({ type: 'fall', x: t.x + 0.5, y: t.y + 0.5, name });
    this.emit(`${name}${josaIGa(name)} 쓰러졌다! ${BLOCK.rest}초 쉬면 다시 나설 수 있다`);
    const ab = abilityOf(t);
    ab?.rule.fall?.(ab.a, t, this.enemies.filter((e) => e.hp > 0 && e.heldBy === t.id), this);
    for (const e of this.enemies) {
      if (e.attacking === t.id) e.attacking = 0;
      if (e.heldBy === t.id) e.heldBy = 0;
    }
    this.refreshFlow();
  }

  // ---------- 등불 지키기(D-06, logic/lanterns.ts) ----------

  lanternAt(p: Point): Lantern | undefined {
    return this.lanterns.find((l) => l.x === p.x && l.y === p.y);
  }

  /** 깨어난 등불 곁의 상황(병사가 지키는지, 적이 막는지) */
  watchOf(l: Lantern): LanternWatch {
    const foes = this.enemies.filter((e) => e.hp > 0 && !this.burrowed(e));
    return lanternWatch(l, this.towers, foes.map((e) => ({ x: Math.floor(e.x), y: Math.floor(e.y) })));
  }

  /** 켜진 등불빛 안의 적인지 */
  enemyLit(e: Enemy): boolean {
    return inLanternLight(this.lanterns, { x: e.x - 0.5, y: e.y - 0.5 });
  }

  private tickLanterns(dt: number): void {
    for (const l of this.lanterns) {
      if (lanternState(l, this.round) !== 'open' || this.watchOf(l) !== 'burning') continue;
      l.charge += dt;
      if (l.charge < LANTERN.hold) continue;
      l.charge = LANTERN.hold;
      l.lit = true;
      this.events.push({ type: 'lantern', x: l.x + 0.5, y: l.y + 0.5, what: 'lit' });
      this.emit('등불이 켜졌다! 빛 안의 병사는 회복하고 적은 느려진다');
    }
    for (const t of this.towers) if (inLanternLight(this.lanterns, t)) t.hp = Math.min(t.maxHp, t.hp + t.maxHp * LANTERN.heal * dt);
  }

  // ---------- 넓은 길 저지(2026-12-21 맵 개편, AI 가안) ----------

  /** 병사가 한 번에 붙잡아 둘 수 있는 적 수 */
  holdCap(t: Pick<Tower, 'kind' | 'level'>): number {
    return BLOCK.hold[t.kind] + (t.level >= HERO_LEVEL ? BLOCK.holdHero : 0);
  }

  /** 이 병사가 지금 붙잡고 있는 적 수 */
  heldCount(t: Pick<Tower, 'id'>): number {
    return this.enemies.filter((e) => e.hp > 0 && e.heldBy === t.id).length;
  }

  /** 적 하나가 이 병사를 때리는 초당 피해(얼면 못 때린다) */
  private hitPerSec(e: Enemy, t: Tower): number {
    return e.slowFactor > 0 || e.slowUntil <= this.time ? enemyAtk(e.kind) * (1 - this.guardOf(t)) : 0;
  }

  /** 이 병사가 지금 맞고 있는 초당 피해(때리는 적 모두 더함) */
  damageTaken(t: Tower): number {
    let sum = 0;
    for (const e of this.enemies) if (e.hp > 0 && e.attacking === t.id) sum += this.hitPerSec(e, t);
    return sum;
  }

  /** 이 칸에 선 적을 붙잡을 병사: 둘레 한 칸(대각선 포함) 안에서 손이 남는 병사 중 가장 가까운 병사 */
  private holderFor(p: Point, holding: Map<number, number>): Tower | undefined {
    let best: Tower | undefined;
    let bd = Infinity;
    for (const t of this.towers) {
      if (Math.max(Math.abs(t.x - p.x), Math.abs(t.y - p.y)) > 1) continue;
      if ((holding.get(t.id) ?? 0) >= this.holdCap(t)) continue;
      const d = Math.abs(t.x - p.x) + Math.abs(t.y - p.y);
      if (d < bd) {
        bd = d;
        best = t;
      }
    }
    return best;
  }

  /** 쉬는 시간 흐르기(정비 중에도 흐른다) */
  private tickRest(dt: number): void {
    for (const r of this.resting) r.left = Math.max(0, r.left - dt);
  }

  // ---------- 공격 범위 모양(23차) ----------

  /** 이 타워가 칸 모양 범위를 쓰는지 */
  usesShape(kind: TowerKind): boolean {
    return !!this.chapter.shapes && shapeTiles(kind, 1, 0, 0) !== null;
  }

  /** 타워 모양 칸(맵 좌표). 원형 사거리 타워면 null */
  shapeOfTower(t: Pick<Tower, 'kind' | 'level' | 'x' | 'y'>): Point[] | null {
    if (!this.usesShape(t.kind)) return null;
    const hill = this.inBounds(t) && this.terrainAt(t) === 'hill';
    const tiles = shapeTiles(t.kind, t.level, t.x, t.y, hill);
    return tiles ? tiles.map((o) => ({ x: o.dx, y: o.dy })).filter((q) => this.inBounds(q)) : null;
  }

  upgradeTower(id: number): Result {
    const t = this.towers.find((x) => x.id === id);
    if (!t) return fail('타워가 없어요');
    if (this.phase === 'won' || this.phase === 'lost') return fail('게임이 끝났어요');
    const cost = this.upgradeCost(t);
    if (cost === null) return fail('이미 최고 단계예요');
    const hero = this.nextIsHero(t);
    if (hero && this.heroCount() >= this.heroLimit()) return fail(`이 챕터에서는 영웅을 ${this.heroLimit()}명만 부를 수 있어요`);
    if (this.gold < cost) return fail('골드가 부족해요');
    this.gold -= cost;
    t.invested += cost;
    t.level++;
    // 강화하면 늘어난 만큼 체력도 찬다
    const maxHp = soldierMaxHp(t.kind, t.level);
    t.hp += maxHp - t.maxHp;
    t.maxHp = maxHp;
    if (hero) {
      this.record.heroes++;
      const name = this.unitName(t);
      this.emit(`${name}${josaIGa(name)} 깨어났다!`);
    }
    return OK;
  }

  sellTower(id: number): Result {
    const i = this.towers.findIndex((x) => x.id === id);
    if (i < 0) return fail('타워가 없어요');
    if (this.phase === 'won' || this.phase === 'lost') return fail('게임이 끝났어요');
    this.gold += Math.floor(this.towers[i].invested * SELL_RATE);
    this.towers.splice(i, 1);
    this.record.sold++;
    this.refreshFlow();
    return OK;
  }

  /** 노림을 앞쪽 → 튼튼한 적 → 약한 적 순서로 바꾼다 */
  cycleAim(id: number): Result {
    const t = this.towers.find((x) => x.id === id);
    if (!t) return fail('타워가 없어요');
    if (!AIMED.includes(t.kind)) return fail('이 타워는 노릴 적을 고르지 않아요');
    t.aim = AIM_MODES[(AIM_MODES.indexOf(t.aim ?? 'first') + 1) % AIM_MODES.length];
    return OK;
  }

  /** 노림에 따라 적을 순서대로 늘어놓는다(같으면 야영지에 가까운 적 먼저) */
  private byAim(t: Tower, list: Enemy[]): Enemy[] {
    const aim = t.aim ?? 'first';
    const near = (a: Enemy, b: Enemy) => this.distanceLeft(a) - this.distanceLeft(b);
    if (aim === 'strong') return [...list].sort((a, b) => b.hp - a.hp || near(a, b));
    if (aim === 'weak') return [...list].sort((a, b) => a.hp - b.hp || near(a, b));
    return [...list].sort(near);
  }

  // ---------- 지휘 기술(D-04): 출전할 때 고른 하나만 쓴다 ----------

  /** 1라운드 전에만 바꿀 수 있다 */
  setCommand(kind: CommandKind): Result {
    if (this.round > 0) return fail('전투가 시작된 뒤에는 지휘 기술을 바꿀 수 없어요');
    this.command = kind;
    return OK;
  }

  /** 지휘 기술을 다시 쓸 때까지 남은 전투 시간(초) */
  commandCooldownLeft(): number {
    return Math.max(0, this.commandReadyAt - this.time);
  }

  /** 지금 지휘 기술을 쓸 수 있는지(화살비는 겨누기 전에도 이것으로 확인한다) */
  checkCommand(): Result {
    const name = COMMANDS[this.command].name;
    if (this.phase !== 'wave') return fail(`${name}${josaEunNeun(name)} 전투 중에만 쓸 수 있어요`);
    const left = this.commandCooldownLeft();
    if (left > 0) return fail(`${name}${josaEunNeun(name)} ${Math.ceil(left)}초 뒤에 다시 쓸 수 있어요`);
    return OK;
  }

  /** 고른 지휘 기술을 쓴다. at은 화살비를 떨어뜨릴 자리(타일 단위 실수) */
  castCommand(at?: { x: number; y: number }): Result {
    const c = this.checkCommand();
    if (!c.ok) return c;
    if (this.command === 'rain') {
      if (!at || !this.inBounds({ x: Math.floor(at.x), y: Math.floor(at.y) })) return fail('맵 밖이에요');
      this.castRain(at);
    } else if (this.command === 'breath') this.castBreath();
    else if (this.command === 'drum') this.castDrum();
    else {
      const r = this.castAid();
      if (!r.ok) return r;
    }
    this.commandReadyAt = this.time + COMMANDS[this.command].cooldown;
    return OK;
  }

  /** 지금 라운드의 화살비 한 번 피해(일반 적 체력 배율만큼 세진다) */
  rainDamage(): number {
    return Math.round(ARROW_RAIN.damage * this.roundScale());
  }

  /** 조준 표시와 실제 시전이 같은 범위·은신 판정을 사용한다. */
  rainTargets(at: Point): Enemy[] {
    return this.enemies.filter((e) => this.targetable(e) && Math.hypot(e.x - at.x, e.y - at.y) <= ARROW_RAIN.radius);
  }

  /** 맵 좌표 둘레에 화살비를 내린다. 동굴 안·땅속 적은 못 맞힌다 */
  private castRain(at: { x: number; y: number }): void {
    const damage = this.rainDamage();
    for (const e of this.rainTargets(at)) this.hit(e, damage);
    this.events.push({ type: 'rain', x: at.x, y: at.y, radius: ARROW_RAIN.radius });
    this.collectDead();
  }

  /** 맵 위 보이는 적 전부를 잠깐 얼린다(보스는 느려지기만). 동굴 안·땅속 적은 못 얼린다 */
  private castBreath(): void {
    const frozen: { x: number; y: number }[] = [];
    for (const e of this.enemies) {
      if (!this.targetable(e)) continue;
      const factor = ENEMIES[e.kind].boss ? FROST_BREATH.bossFactor : 0;
      // 서리 타워와 같은 규칙: 더 센 감속이 남아 있으면 그대로 두고 시간만 늘린다
      if (e.slowUntil <= this.time || factor <= e.slowFactor) e.slowFactor = factor;
      e.slowUntil = Math.max(e.slowUntil, this.time + FROST_BREATH.seconds);
      frozen.push({ x: e.x, y: e.y });
    }
    this.events.push({ type: 'breath', frozen });
  }

  private castDrum(): void {
    this.drumUntil = this.time + WAR_DRUM.seconds;
    this.events.push({ type: 'drum' });
  }

  /** 돌격 북소리가 울리는 남은 시간(초) */
  drumLeft(): number {
    return Math.max(0, this.drumUntil - this.time);
  }

  /** 다친 병사가 없으면 쓰지 않는다(재사용 시간을 헛되이 쓰지 않게) */
  private castAid(): Result {
    const healed: { x: number; y: number; amount: number }[] = [];
    for (const t of this.towers) {
      const amount = Math.min(t.maxHp - t.hp, t.maxHp * FIRST_AID.heal);
      if (amount <= 0) continue;
      t.hp += amount;
      healed.push({ x: t.x + 0.5, y: t.y + 0.5, amount });
    }
    if (!healed.length) return fail('다친 병사가 없어요');
    this.events.push({ type: 'aid', healed });
    return OK;
  }

  // ---------- 라운드 ----------

  /** 다음 라운드를 지금 부를 수 있는지: 정비 중이거나, 전투 중 이번 라운드 마지막 적이 callWindow초 안에 나올 때 */
  canCallNext(): boolean {
    if (!this.endless && this.round >= this.finalRound) return false;
    // 연달아 부르기 막기는 전투 중에만. 정비 중에는 시간이 흐르지 않아, 10초 안에 막은 라운드 뒤에 판이 멈췄다
    if (this.phase === 'wave' && this.time - this.lastStartAt < NEXT_ROUND.callCooldown) return false;
    if (this.phase === 'build') return true;
    return this.phase === 'wave' && this.lastSpawnAt - this.time <= NEXT_ROUND.callWindow;
  }

  /** 미리 부르기가 열리기까지 남은 초(라운드 시작 직후 대기, 전투 중이면 마지막 적 20초 전까지. 열렸으면 0) */
  callOpensIn(): number {
    if (this.phase !== 'wave') return 0;
    const cool = Math.max(0, NEXT_ROUND.callCooldown - (this.time - this.lastStartAt));
    return Math.max(cool, this.lastSpawnAt - this.time - NEXT_ROUND.callWindow);
  }

  /** 지금 다음 라운드를 부르면 받는 골드(1라운드 전·저절로 시작은 0) */
  earlyBonus(): number {
    if (this.round === 0 || !this.canCallNext()) return 0;
    const saved = this.phase === 'build' ? (this.nextIn ?? 0) : NEXT_ROUND.autoDelay;
    return Math.ceil(saved) * NEXT_ROUND.goldPerSec;
  }

  /** 플레이어가 다음 라운드를 부른다(빨리 부르면 보너스 골드) */
  callNextRound(): Result {
    if (!this.canCallNext()) return fail(!this.endless && this.round >= this.finalRound ? '마지막 라운드예요' : `${Math.ceil(this.callOpensIn())}초 뒤부터 다음 라운드를 부를 수 있어요`);
    const bonus = this.earlyBonus();
    const res = this.startRound();
    if (res.ok && bonus > 0) {
      this.gold += bonus;
      this.emit(`빨리 불러 +${bonus}골드!`);
    }
    return res;
  }

  /** 다음 라운드를 시작한다(보너스 없음). 전투 중이면 이번 라운드 적 뒤에 이어 붙는다 */
  startRound(): Result {
    if (!this.canCallNext()) return fail('지금은 라운드를 시작할 수 없어요');
    this.round++;
    this.phase = 'wave';
    this.nextIn = null;
    this.lastStartAt = this.time;
    const wave = buildWave(this.chapter, this.round, this.map.nests.length).map((s) => ({ ...s, at: s.at + this.time }));
    this.spawnQueue = [...this.spawnQueue, ...wave].sort((a, b) => a.at - b.at);
    this.lastSpawnAt = Math.max(this.time, ...wave.map((s) => s.at));
    this.event = roundEvent(this.chapter, this.round);
    for (const l of this.lanterns)
      if (l.round === this.round) {
        this.events.push({ type: 'lantern', x: l.x + 0.5, y: l.y + 0.5, what: 'wake' });
        this.emit(`꺼진 등불이 깨어났다! 바로 옆에서 ${LANTERN.hold}초 지키면 켜진다`);
      }
    if (this.event) this.emit(`사건 — ${ROUND_EVENTS[this.event].name}! ${ROUND_EVENTS[this.event].desc}`);
    return OK;
  }

  step(dt: number): void {
    if (this.phase === 'build' || this.phase === 'wave') this.tickRest(dt);
    if (this.phase === 'build') {
      // 라운드를 막고 나면 autoDelay초 뒤 저절로 다음 라운드
      if (this.nextIn !== null) {
        this.nextIn -= dt;
        if (this.nextIn <= 0) {
          this.nextIn = null;
          this.startRound();
          this.emit(`${this.round}라운드가 시작됐다!`);
        }
      }
      return;
    }
    if (this.phase !== 'wave') return;
    this.time += dt;

    while (this.spawnQueue.length && this.spawnQueue[0].at <= this.time) {
      const s = this.spawnQueue.shift()!;
      // 넓은 길: 같은 둥지의 입구 칸을 번갈아 나온다(무작위 없음)
      const ni = Math.min(s.lane, this.map.nests.length - 1);
      const gate = this.map.gates[ni];
      const turn = this.gateTurn[ni] ?? 0;
      this.gateTurn[ni] = turn + 1;
      const gi = turn % gate.length;
      this.spawnEnemy(s.kind, ni, { x: gate[gi].x + 0.5, y: gate[gi].y + 0.5 }, undefined, s.elite, this.trackOf(ni, gi));
    }

    this.moveEnemies(dt);
    if (this.phase !== 'wave') return; // 패배
    this.tickLanterns(dt);
    this.fireTowers(dt);
    this.moveProjectiles(dt);
    this.collectDead();

    if (this.spawnQueue.length === 0 && this.enemies.length === 0) this.endRound();
  }

  debugState() {
    return {
      chapter: this.chapter.id,
      phase: this.phase,
      round: this.round,
      gold: this.gold,
      campHp: this.campHp,
      towers: this.towers.map((t) => `${t.kind}${t.level}@${t.x},${t.y}`),
      enemies: this.enemies.length,
      deck: [...this.deck],
      nextIn: this.nextIn,
    };
  }

  // ---------- 내부 ----------

  private emit(text: string): void {
    this.events.push({ type: 'message', text });
  }

  /** 이번 라운드 일반 적의 체력 배율 */
  private roundScale(): number {
    const w = this.chapter.wave;
    return w.hpScale * (1 + w.hpGrowth * (this.round - 1));
  }

  /** 적을 내보낸다. at이 숫자면 둥지에서 지금 경로를 따라 그만큼 걸어간 자리(테스트·분열용) */
  private spawnEnemy(kind: EnemyKind, nest: number, at: { x: number; y: number } | number, scaleOverride?: number, elite = false, track = this.midTrack): void {
    const def = ENEMIES[kind];
    const scale = scaleOverride ?? (def.boss ? 1 : this.roundScale());
    const hp = Math.round(def.hp * scale * (elite ? ELITE_HP : 1));
    let p: { x: number; y: number };
    let tile: Point;
    let dist = 0;
    if (typeof at === 'number') {
      // 숫자 자리: 둥지에서 옛길(맵에 그려진 흙길)을 따라 그만큼 간 자리(테스트에서 위치를 정확히 잡기 위해)
      const n0 = this.map.nests[nest];
      const pts = [n0, ...this.map.paths[nest], this.map.camp];
      dist = at;
      let i = 1;
      let left = at;
      while (i < pts.length - 1 && left >= 1) {
        left -= 1;
        i++;
      }
      const a = pts[i - 1];
      const b = pts[Math.min(i, pts.length - 1)];
      const f = Math.min(1, left);
      p = { x: a.x + 0.5 + (b.x - a.x) * f, y: a.y + 0.5 + (b.y - a.y) * f };
      tile = { x: b.x, y: b.y };
    } else {
      p = at;
      tile = { x: Math.floor(at.x), y: Math.floor(at.y) };
    }
    const out = this.gateHeading(tile);
    this.enemies.push({ id: this.nextId++, kind, nest, hp, maxHp: hp, dist, x: p.x, y: p.y, tx: tile.x, ty: tile.y, attacking: 0, heldBy: 0, track, hx: out?.x ?? 0, hy: out?.y ?? 0, slowFactor: 1, slowUntil: 0, wetUntil: 0, poisonDps: 0, poisonUntil: 0, poisonBy: 0, elite, armorBonus: this.event === 'armored' && !def.boss ? ARMORED_BONUS : 0, scale });
    if (def.boss) {
      this.emit(`${def.name}이(가) 나타났다!`);
      if (def.lore) this.emit(def.lore);
    }
  }

  private speedFactor(e: Enemy): number {
    let f = e.slowUntil > this.time ? e.slowFactor : 1;
    if (this.enemyLit(e)) f *= LANTERN.slow;
    if (this.event === 'rush' && !ENEMIES[e.kind].boss) f *= RUSH_SPEED;
    const tile = { x: Math.floor(e.x), y: Math.floor(e.y) };
    if (this.inBounds(tile) && !ENEMIES[e.kind].flying) {
      const t = this.terrainAt(tile);
      if (this.offRoad(tile)) f *= BLOCK.offRoadSlow;
      if (t === 'swamp') f *= SWAMP_SLOW;
      else if (t === 'ice') f *= ICE_FAST;
      else if (t === 'water' && !ENEMIES[e.kind].flying) {
        f *= BRIDGE_SLOW;
        e.wetUntil = this.time + WET_SECONDS;
      }
    }
    return f;
  }

  /** 적 걷기(27차 열린 전장): 땅 위 적은 칸에서 칸으로, 진지까지 값이 가장 작은 이웃 칸을 고른다.
   *  가려는 칸에 병사가 서 있으면 멈춰서 때린다. 날개 달린 적은 모든 것을 넘어 진지로 곧장 난다.
   *  날개 달린 보스는 큰길 위를 따라 날되, 병사에게 막히거나 붙잡히지 않는다 */
  private moveEnemies(dt: number): void {
    const survivors: Enemy[] = [];
    const { camp } = this.map;
    // 넓은 길 저지: 병사마다 지금 붙잡고 있는 적 수. 물러났거나 쓰러진 병사의 적은 풀려난다
    const holding = new Map<number, number>();
    for (const e of this.enemies) {
      if (!e.heldBy) continue;
      // 땅속으로 숨은 적은 붙잡힌 채로 있지 않고 빠져나간다
      if (!this.burrowed(e) && this.towers.some((t) => t.id === e.heldBy)) holding.set(e.heldBy, (holding.get(e.heldBy) ?? 0) + 1);
      else e.heldBy = 0;
    }
    for (const e of this.enemies) {
      const def = ENEMIES[e.kind];
      let step = def.speed * this.speedFactor(e) * dt;
      let leaked = false;
      if (fliesStraight(e.kind)) {
        const dx = camp.x + 0.5 - e.x;
        const dy = camp.y + 0.5 - e.y;
        const d = Math.hypot(dx, dy);
        if (d <= step) leaked = true;
        else {
          e.x += (dx / d) * step;
          e.y += (dy / d) * step;
          e.dist += step;
        }
      } else {
        e.attacking = 0;
        for (let guard = 0; step > 1e-6 && guard < 8; guard++) {
          const blocker = def.flying ? undefined : e.heldBy ? this.towers.find((t) => t.id === e.heldBy) : this.towerAt({ x: e.tx, y: e.ty });
          if (blocker) {
            // 길을 막은 병사를 때린다(얼면 못 때린다)
            e.attacking = blocker.id;
            blocker.hp -= this.hitPerSec(e, blocker) * dt;
            break;
          }
          const cx = e.tx + 0.5;
          const cy = e.ty + 0.5;
          const d = Math.hypot(cx - e.x, cy - e.y);
          if (d > step) {
            e.x += ((cx - e.x) / d) * step;
            e.y += ((cy - e.y) / d) * step;
            e.dist += step;
            break;
          }
          // 칸 가운데 도착
          e.x = cx;
          e.y = cy;
          e.dist += d;
          step -= d;
          if (this.isCamp({ x: e.tx, y: e.ty })) {
            leaked = true;
            break;
          }
          const here = { x: e.tx, y: e.ty };
          // 둘레 한 칸 안에 아직 손이 남는 병사가 있으면 붙잡혀 멈춘다(땅속·동굴 안 적은 빠져나간다)
          const holder = def.flying || this.burrowed(e) || !this.visibleOnPath(e) ? undefined : this.holderFor(here, holding);
          if (holder) {
            e.heldBy = holder.id;
            holding.set(holder.id, (holding.get(holder.id) ?? 0) + 1);
            continue;
          }
          const n = this.nextTile(here, e.track, e.hx || e.hy ? { x: e.hx, y: e.hy } : undefined);
          if (!n) break;
          e.hx = n.x - e.tx;
          e.hy = n.y - e.ty;
          e.tx = n.x;
          e.ty = n.y;
        }
      }
      // 불탄 길: 방어와 상관없이 화상 피해
      const tile = { x: Math.floor(e.x), y: Math.floor(e.y) };
      if (this.inBounds(tile) && this.terrainAt(tile) === 'scorch' && !def.flying) e.hp -= SCORCH_DPS * dt;
      // 독: 방어와 상관없이 초마다 깎인다
      if (e.poisonUntil > this.time) this.wound(e, e.poisonDps * dt, this.towers.find((t) => t.id === e.poisonBy));
      // 치유 오라: 주변 적(자신 포함)의 체력을 채운다
      const aura = def.healAura;
      if (aura && e.hp > 0)
        for (const o of this.enemies)
          if (o.hp > 0 && Math.hypot(o.x - e.x, o.y - e.y) <= aura.radius) o.hp = Math.min(o.maxHp, o.hp + o.maxHp * aura.perSec * dt);
      if (leaked) {
        const leak = def.leak;
        this.campHp = Math.max(0, this.campHp - leak);
        this.events.push({ type: 'leak', amount: leak, kind: e.kind });
        this.leakedSinceClear = true;
        if (!this.record.leakedRounds.includes(this.round)) this.record.leakedRounds.push(this.round);
        this.record.leaks.push({ kind: e.kind, nest: e.nest, amount: leak });
        continue;
      }
      survivors.push(e);
    }
    this.enemies = survivors;
    // 체력이 다한 병사는 쓰러진다
    for (const t of [...this.towers]) if (t.hp <= 0) this.fall(t);
    if (this.campHp <= 0) {
      this.phase = 'lost';
      this.emit('진지가 무너졌다…');
    }
  }

  private fireTowers(dt: number): void {
    for (const t of this.towers) {
      if (t.kind === 'drum') continue; // 북 타워는 쏘지 않는다
      t.cooldown -= this.drumLeft() > 0 ? dt / WAR_DRUM.cooldownMul : dt;
      if (t.cooldown > 0) continue;
      const def = TOWERS[t.kind];
      const lv = this.stats(t);
      const cx = t.x + 0.5;
      const cy = t.y + 0.5;
      const range = this.towerRange(t);
      const minRange = lv.minRange ?? 0;
      const groundOnly = GROUND_ONLY.includes(t.kind);
      const shape = this.shapeOfTower(t);
      const shapeKeys = shape ? new Set(shape.map(key)) : null;
      const inRange = this.enemies.filter((e) => {
        // 덩굴 타워는 땅속에 숨은 적도 찌른다. 지상 공격 타워는 날개 달린 적을 못 맞힌다
        if (t.kind === 'vine' ? e.hp <= 0 || !this.visibleOnPath(e) : !this.targetable(e)) return false;
        if (groundOnly && ENEMIES[e.kind].flying) return false;
        const d = Math.hypot(e.x - cx, e.y - cy);
        // 붙잡은 적(대각선이면 √2칸)은 사거리가 짧은 근접 병사도 친다
        if (e.heldBy === t.id) return d >= minRange;
        if (shapeKeys) return shapeKeys.has(`${Math.floor(e.x)},${Math.floor(e.y)}`);
        return d <= range && d >= minRange;
      });
      if (inRange.length === 0) continue;
      // 노림 순서대로(기본: 야영지에 가장 가까운 적부터). 방패병은 자기를 때리는 적이 먼저다
      const aimed = this.byAim(t, inRange);
      const first = (t.kind === 'shield' && inRange.find((e) => e.attacking === t.id)) || aimed[0];
      const ab = abilityOf(t);
      const shot = ab?.rule.fire?.(ab.a, t, first, this) ?? 1;
      t.cooldown = this.cooldownOf(t);
      const damage = this.damageOf(t) * shot;
      if (t.kind === 'storm') {
        // 노린 적(기본: 야영지에 가장 가까운 적)에게 번개를 떨어뜨리고, 가까운 적에게 튄다(튈 때마다 0.8배)
        let cur = first;
        const hitSet = new Set<number>([cur.id]);
        const points = [{ x: cx, y: cy - 0.4 }, { x: cur.x, y: cur.y }];
        let dmg = damage;
        this.hit(cur, dmg, t);
        for (let k = 0; k < (lv.chain ?? 0); k++) {
          let next: Enemy | null = null;
          let best = 1.6;
          for (const e of this.enemies) {
            if (hitSet.has(e.id) || !this.targetable(e)) continue;
            const d = Math.hypot(e.x - cur.x, e.y - cur.y);
            if (d <= best) {
              best = d;
              next = e;
            }
          }
          if (!next) break;
          dmg *= 0.8;
          this.hit(next, dmg, t);
          hitSet.add(next.id);
          points.push({ x: next.x, y: next.y });
          cur = next;
        }
        this.events.push({ type: 'bolt', points });
        continue;
      }
      if (t.kind === 'poison') {
        // 사거리 안 땅 위 적에게 독을 건다(더 센 독이 걸려 있으면 시간만 늘린다)
        const dps = this.poisonOf(t);
        for (const e of inRange) {
          if (e.poisonUntil <= this.time || dps >= e.poisonDps) {
            e.poisonDps = dps;
            e.poisonBy = t.id;
          }
          e.poisonUntil = this.time + (lv.dotTime ?? 3);
        }
        this.events.push({ type: 'cloud', x: cx, y: cy, radius: range });
        continue;
      }
      if (t.kind === 'shield') {
        // 방패병: 자기를 때리는 적을 먼저, 없으면 앞쪽 적을 친다. 날아가는 투사체 없이 바로 맞는다
        this.hit(first, damage, t);
        continue;
      }
      if (t.kind === 'frost' || t.kind === 'vine') {
        for (const e of inRange) {
          this.hit(e, damage, t);
          // 더 강한 감속이 걸려 있으면 덮어쓰지 않는다
          // 강을 건너 젖은 적은 서리에 더 꽁꽁 언다
          const slow = t.kind === 'frost' && this.wet(e) ? lv.slow! * WET_FROST_MUL : lv.slow!;
          if (e.slowUntil <= this.time || slow <= e.slowFactor) e.slowFactor = slow;
          e.slowUntil = this.time + def.slowDuration!;
        }
        if (t.kind === 'frost') this.events.push({ type: 'pulse', x: cx, y: cy, radius: range, tiles: shape ?? undefined });
        continue;
      }
      // 영웅은 여러 적에게 한 대씩 쏜다
      for (const target of aimed.slice(0, lv.shots ?? 1))
        this.projectiles.push({
          id: this.nextId++,
          kind: t.kind === 'oven' ? 'oven' : t.kind === 'catapult' ? 'stone' : 'arrow',
          x: cx,
          y: cy,
          targetId: target.id,
          tx: target.x,
          ty: target.y,
          speed: def.projectileSpeed,
          damage,
          splash: lv.splash,
          by: t,
        });
    }
  }

  private moveProjectiles(dt: number): void {
    const flying: Projectile[] = [];
    for (const p of this.projectiles) {
      const target = this.enemies.find((e) => e.id === p.targetId && this.targetable(e));
      if (target) {
        p.tx = target.x;
        p.ty = target.y;
      } else if (p.kind === 'arrow') {
        continue; // 표적이 사라진 화살은 버린다
      }
      const d = Math.hypot(p.tx - p.x, p.ty - p.y);
      const stepLen = p.speed * dt;
      if (d > stepLen) {
        p.x += ((p.tx - p.x) / d) * stepLen;
        p.y += ((p.ty - p.y) / d) * stepLen;
        flying.push(p);
        continue;
      }
      if (p.splash > 0) {
        // 화염 타워·투석 타워 폭발은 땅 위에서만 터진다(날개 달린 적은 피한다)
        for (const e of this.enemies) if (this.targetable(e) && !ENEMIES[e.kind].flying && Math.hypot(e.x - p.tx, e.y - p.ty) <= p.splash) this.hit(e, p.damage, p.by);
        this.events.push({ type: 'explosion', x: p.tx, y: p.ty, radius: p.splash });
      } else if (target) {
        this.hit(target, p.damage, p.by);
      }
    }
    this.projectiles = flying;
  }

  private collectDead(): void {
    const alive: Enemy[] = [];
    for (const e of this.enemies) {
      if (e.hp > 0) {
        alive.push(e);
        continue;
      }
      const def = ENEMIES[e.kind];
      const gold = def.gold * (e.elite ? 2 : 1);
      this.gold += gold;
      if (def.split) {
        // 쓰러진 자리에서 나뉜다(보스가 낳은 적은 이번 라운드 일반 적 체력)
        const childScale = def.boss ? this.roundScale() : e.scale;
        for (let k = 0; k < def.split.count; k++) {
          this.spawnEnemy(def.split.kind, e.nest, { x: e.x + (k - (def.split.count - 1) / 2) * 0.15, y: e.y }, childScale, false, e.track);
          const c = this.enemies[this.enemies.length - 1];
          c.tx = e.tx;
          c.ty = e.ty;
        }
      }
      const ab = e.slainBy ? abilityOf(e.slainBy) : null;
      ab?.rule.kill?.(ab.a, e.slainBy!, e, this);
      this.events.push({ type: 'kill', x: e.x, y: e.y, gold, kind: e.kind });
      if (ENEMIES[e.kind].boss) this.emit(`${ENEMIES[e.kind].name}을(를) 물리쳤다!`);
    }
    this.enemies = alive;
  }

  private endRound(): void {
    this.projectiles = [];
    this.event = null;
    // 라운드를 막으면 서 있는 병사의 체력이 다시 찬다
    for (const t of this.towers) t.hp = t.maxHp;
    // 마지막 라운드도 센다(깬 뒤 끝없이 버티기로 이어 가면 연속이 그대로 이어진다)
    const bonus = this.rewardCleanRound();
    if (!this.endless && this.round >= this.finalRound) {
      this.phase = 'won';
      return;
    }
    this.phase = 'build';
    this.nextIn = NEXT_ROUND.autoDelay;
    this.emit(bonus > 0 ? `${this.round}라운드를 막아 냈다! 무피해 ${this.cleanStreak}연속 +${bonus}골드` : `${this.round}라운드를 막아 냈다!`);
  }

  /** 막은 라운드의 무피해 연속 보너스를 주고 그 골드를 돌려준다(샜으면 연속을 끊고 0) */
  private rewardCleanRound(): number {
    const leaked = this.leakedSinceClear;
    this.leakedSinceClear = false;
    if (leaked) {
      this.cleanStreak = 0;
      return 0;
    }
    this.cleanStreak++;
    const bonus = Math.min(CLEAN_STREAK.step * this.cleanStreak, CLEAN_STREAK.max);
    this.gold += bonus;
    return bonus;
  }
}
