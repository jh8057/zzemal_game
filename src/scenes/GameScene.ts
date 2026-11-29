// 화면·입력·게임 루프. 규칙은 전부 logic/world.ts에 있고, 여기서는 그리기와 조작만 한다.
// 화면 배치: 위 상태 막대 · 왼쪽 일행 · 가운데 맵 · 오른쪽 적 정보 · 아래 타워 카드 줄.
// UI는 매 프레임 새로 그리는 방식(즉시 모드)이다. 글자·아이콘은 재사용 풀에서 꺼내 쓴다.
import Phaser from 'phaser';
import {
  ROUND_EVENTS,
  roundEvent,
  CHAPTERS,
  PROLOGUE,
  BRIDGE_SLOW,
  WET_SECONDS,
  enemyAppearances,
  towerOrigin,
  COLS,
  ENEMIES,
  enemyTraits,
  HEIGHT,
  HILL_RANGE_BONUS,
  ICE_FAST,
  CRYSTAL_DAMAGE_BONUS,
  PEDESTAL_DAMAGE_BONUS,
  PEDESTAL_RANGE_BONUS,
  SCORCH_DPS,
  SPRING_COOLDOWN,
  MAP_X,
  MAX_LEVEL,
  HERO_LEVEL,
  towerLevel,
  towerName,
  josaIGa,
  ROWS,
  SELL_RATE,
  SWAMP_SLOW,
  TILE,
  TOP,
  TOWERS,
  WIDTH,
  type EnemyKind,
  type Theme,
  type TowerKind,
} from '../config';
import type { Point, Terrain } from '../logic/grid';
import { buildWave } from '../logic/waves';
import { World, type Enemy, type Tower } from '../logic/world';
import { renderPixelMap } from '../pixel/mapArt';
import { HERALD_LINES } from '../pixel/heralds';
import { ENEMY_COLOR, ENEMY_MOTION, ICON_SPRITES, STYLES, buildStyleSprites, type PixelStyle } from '../pixel/sprites';

type Mode = { kind: 'none' } | { kind: 'tower'; tower: TowerKind } | { kind: 'barricade' };

interface Effect {
  kind: 'explosion' | 'pulse' | 'poof' | 'bolt' | 'cloud';
  /** bolt: 번개가 지나간 점들(타일 좌표) */
  points?: { x: number; y: number }[];
  /** poof: 쓰러질 때 튀는 픽셀 파편 */
  bits?: { vx: number; vy: number; size: number }[];
  color?: number;
  x: number;
  y: number;
  radius: number;
  life: number;
  max: number;
}

interface Hit {
  x: number;
  y: number;
  w: number;
  h: number;
  fn: () => void;
}

type Tone = 'info' | 'warn' | 'good';

const FALLBACK = '"Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif';
const FONT = `"Galmuri11", ${FALLBACK}`;
/** 갈무리 픽셀 폰트는 제 크기(11·14px)나 그 두 배에서 또렷하다. 원하는 크기를 가까운 크기로 맞춘다 */
function pf(size: number): { fontFamily: string; fontSize: string } {
  if (size >= 16) return { fontFamily: FONT, fontSize: '22px' };
  if (size >= 14) return { fontFamily: `"Galmuri14", ${FALLBACK}`, fontSize: '14px' };
  return { fontFamily: FONT, fontSize: '11px' };
}
const MAP_W = COLS * TILE;
const MAP_H = ROWS * TILE;
const MAP_BOTTOM = TOP + MAP_H;
const RIGHT_X = MAP_X + MAP_W;

// 밝은 고딕 UI 색: 보랏빛 석재 판, 금 테두리, 상아색 글자, 스테인드글라스 보석색 강조(그림 방향 3차)
const UI = {
  bg: 0x2a2540,
  panel: 0x3a3456,
  panel2: 0x4a4370,
  inset: 0x2a2542,
  frameDark: 0x15111f,
  bronze: 0xc49a3e,
  bronzeLight: 0xf2d27a,
  blood: 0xb02a48,
  bloodLight: 0xe8506a,
  gold: 0xffd54a,
  bone: '#f6eedb',
  dim: '#cfc4e2',
  faint: '#8f86ab',
  goldText: '#ffd96e',
  red: '#ff7a8a',
  green: '#a8e88a',
};
/** 타워별 스테인드글라스 색(카드 창) */
const GLASS: Record<TowerKind, number> = {
  arrow: 0xc2304a,
  frost: 0x2f6fd8,
  oven: 0xd8862a,
  drum: 0x8a3ac8,
  vine: 0x2f9a4a,
  catapult: 0x5a6a8a,
  storm: 0xd8b42a,
  poison: 0x5aa83a,
};

// 동화풍 파스텔 색
const C = {
  bg: 0xfdf6e3,
  voidA: 0xcfe0d6,
  voidB: 0xc4d8cd,
  cliff: 0x9b7b58,
  cliffDark: 0x7d6046,
  grass: [0xa8d98a, 0xa3d585, 0xaedc90],
  grassDark: 0x8cc472,
  hill: 0xc8e6a2,
  hillEdge: 0x7fb562,
  hillShade: 0x93c477,
  water: 0x8fd0ec,
  shore: 0xd6efc0,
  waterLine: 0xc9ecfa,
  swamp: 0x8f9e63,
  swampEdge: 0xa7b77a,
  swampDot: 0x6f7d48,
  rock: 0xb9b2a5,
  rockLight: 0xd6d0c4,
  tree: 0x6fae5a,
  treeLight: 0x86c46c,
  trunk: 0x8a6a4a,
  road: 0xeed6a3,
  roadEdge: 0xd9bb80,
  mud: 0xbfae7c,
  mudEdge: 0xa3925f,
  plank: 0xd2ab78,
  plankEdge: 0xb08a5a,
  tent: 0xf4a261,
  tentDark: 0xe07a5f,
  panel: 0xfff8ea,
  panelLine: 0xe8d9b5,
  button: 0xffffff,
  buttonOn: 0xffe8b0,
  buttonOff: 0xf1ece0,
  ok: 0x6cc26c,
  bad: 0xe76f51,
  ink: '#4a3f35',
  inkSoft: '#8a7b6a',
  inkOff: '#bcae99',
};

interface Palette {
  grass: number[];
  grassDark: number;
  hill: number;
  hillEdge: number;
  hillShade: number;
  voidA: number;
  voidB: number;
  tree: number;
  treeLight: number;
  snowCap: boolean;
  stars?: boolean;
}
const PALETTES: Record<Theme, Palette> = {
  forest: {
    grass: C.grass,
    grassDark: C.grassDark,
    hill: C.hill,
    hillEdge: C.hillEdge,
    hillShade: C.hillShade,
    voidA: C.voidA,
    voidB: C.voidB,
    tree: C.tree,
    treeLight: C.treeLight,
    snowCap: false,
  },
  snow: {
    grass: [0xeef3f7, 0xe3ebf1, 0xf7fafc],
    grassDark: 0xb8c8d4,
    hill: 0xffffff,
    hillEdge: 0x8ea5b8,
    hillShade: 0xaabdcc,
    voidA: 0xc9d6e2,
    voidB: 0xbfcddb,
    tree: 0x4f8a6b,
    treeLight: 0xffffff,
    snowCap: true,
  },
  autumn: {
    grass: [0xe6d39a, 0xdfca8c, 0xeddca8],
    grassDark: 0xc2a25e,
    hill: 0xf1e1b0,
    hillEdge: 0xb89252,
    hillShade: 0xcfb172,
    voidA: 0xe8cfb4,
    voidB: 0xe0c4a6,
    tree: 0xe07a3f,
    treeLight: 0xf4b05e,
    snowCap: false,
  },
  twilight: {
    grass: [0xb9c3e6, 0xb0bbe0, 0xc4cdee],
    grassDark: 0x8d98c8,
    hill: 0xd9def6,
    hillEdge: 0x7f8bc0,
    hillShade: 0x98a3d4,
    voidA: 0x2e3459,
    voidB: 0x283052,
    tree: 0x5e6db0,
    treeLight: 0x9aa7ec,
    snowCap: false,
    stars: true,
  },
  meadow: {
    grass: [0x9fdc84, 0x96d67b, 0xa9e28f],
    grassDark: 0x7cbf63,
    hill: 0xc4ec9e,
    hillEdge: 0x72b356,
    hillShade: 0x8cc66e,
    voidA: 0xd4ecf7,
    voidB: 0xc8e4f2,
    tree: 0x5fa94c,
    treeLight: 0x80c56a,
    snowCap: false,
  },
  sea: {
    grass: [0xe9dfb4, 0xe2d6a6, 0xefe6c2],
    grassDark: 0xc7b77e,
    hill: 0xf3ecc8,
    hillEdge: 0xb9a66a,
    hillShade: 0xd2c38c,
    voidA: 0x7fc4dc,
    voidB: 0x74bad4,
    tree: 0x4caf7d,
    treeLight: 0x7dd3a3,
    snowCap: false,
  },
  ruins: {
    grass: [0xb6c79a, 0xadbf90, 0xc0d0a6],
    grassDark: 0x8fa374,
    hill: 0xd3dcbf,
    hillEdge: 0x87986c,
    hillShade: 0xa0b083,
    voidA: 0xbfc4c9,
    voidB: 0xb5babf,
    tree: 0x6b8f52,
    treeLight: 0x8fb06f,
    snowCap: false,
  },
  volcano: {
    grass: [0xb9a189, 0xb09780, 0xc2ab94],
    grassDark: 0x8f7660,
    hill: 0xd2bca5,
    hillEdge: 0x86705b,
    hillShade: 0xa48d76,
    voidA: 0x4a3a3a,
    voidB: 0x433434,
    tree: 0x7a6a4f,
    treeLight: 0x9c8a66,
    snowCap: false,
    stars: true,
  },
  sky: {
    grass: [0xd8f0d0, 0xcfeac6, 0xe1f5da],
    grassDark: 0xa9d29c,
    hill: 0xeef9e8,
    hillEdge: 0x9cc98e,
    hillShade: 0xbadfae,
    voidA: 0xbfe3fa,
    voidB: 0xb3dcf7,
    tree: 0x79c27a,
    treeLight: 0xa9e0a6,
    snowCap: false,
  },
};

/** 칸마다 고정된 0~1 값(장식 배치용). 무작위가 아니라 좌표로 정해진다 */
const hash = (x: number, y: number, s = 0) => {
  const n = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453;
  return n - Math.floor(n);
};

const TERRAIN_INFO: Partial<Record<Terrain, string>> = {
  grass: '풀밭: 타워를 지을 수 있다.',
  flower: '꽃밭: 타워를 지을 수 있다.',
  hill: `언덕: 여기 지은 타워는 사거리 +${HILL_RANGE_BONUS}.`,
  water: '강: 지을 수 없다. 다리를 건넌 적은 젖어서 서리 타워에 더 느려진다.',
  swamp: '늪: 지을 수 없다. 늪을 지나는 길에서는 적이 느려진다.',
  ice: '빙판: 지을 수 없다. 얼음길에서는 적이 미끄러져 빨라진다.',
  spring: `샘: 지을 수 없다. 바로 옆(대각선 포함) 타워는 ${Math.round((1 / SPRING_COOLDOWN - 1) * 100)}% 더 빨리 쏜다.`,
  pedestal: `받침돌: 여기 지은 타워는 사거리 +${PEDESTAL_RANGE_BONUS}, 피해 +${Math.round(PEDESTAL_DAMAGE_BONUS * 100)}%.`,
  lava: '용암: 지을 수 없다.',
  crystal: `수정 밭: 여기 지은 타워는 피해 +${Math.round(CRYSTAL_DAMAGE_BONUS * 100)}%.`,
  tree: '나무: 지을 수 없다.',
  rock: '바위: 지을 수 없다.',
  void: '절벽 아래: 지을 수 없다.',
};

export class GameScene extends Phaser.Scene {
  private world!: World;
  private chapterIndex = 0;
  private mode: Mode = { kind: 'none' };
  private selectedTower: number | null = null;
  private hover: Point | null = null;
  private pointer = { x: 0, y: 0 };
  private speed = 1;
  private paused = false;
  private menuOpen = false;
  private mapDirty = true;
  private pal: Palette = PALETTES.forest;
  // 픽셀 아트 챕터용
  private mapImage: Phaser.GameObjects.Image | null = null;
  private towerSprites = new Map<number, { body: Phaser.GameObjects.Image; raft: Phaser.GameObjects.Image | null }>();
  private enemySprites = new Map<number, { img: Phaser.GameObjects.Image; lastX: number; flip: boolean; lastHp: number; flashUntil: number; born: number }>();
  private previewSprite: Phaser.GameObjects.Image | null = null;
  private barricadeSprites = new Map<string, Phaser.GameObjects.Image>();
  // 챕터 시작 연출(컨셉 방향 18차): 전령이 달려와 외치고 야영지로 들어간다
  private fxG!: Phaser.GameObjects.Graphics;
  private intro: { route: { x: number; y: number }[]; start: number; sprite: Phaser.GameObjects.Image; banner: { title: string; lines: string[]; life: number } } | null = null;
  // 들고 갈 타워 고르기(21차 시험)
  private loadoutOpen = false;
  private loadoutPick: TowerKind[] = [];
  private pendingBanner: { title: string; lines: string[]; life: number } | null = null;
  // 도감
  private codex: 'enemy' | 'tower' | null = null;
  private codexSel = 0;

  private mapG!: Phaser.GameObjects.Graphics;
  private entG!: Phaser.GameObjects.Graphics;
  private shadowG!: Phaser.GameObjects.Graphics;
  private uiG!: Phaser.GameObjects.Graphics;
  private modalG!: Phaser.GameObjects.Graphics;
  // 즉시 모드 UI: 글자·아이콘 풀과 이번 프레임의 클릭 영역
  private texts: Phaser.GameObjects.Text[] = [];
  private ti = 0;
  private imgs: Phaser.GameObjects.Image[] = [];
  private ii = 0;
  private hits: Hit[] = [];
  private cardRects: { x: number; y: number; w: number; h: number; tower: TowerKind }[] = [];
  private toasts: { text: string; tone: Tone; life: number }[] = [];
  private banner: { title: string; lines: string[]; life: number } | null = null;
  private effects: Effect[] = [];
  private floaters: { text: Phaser.GameObjects.Text; life: number }[] = [];

  constructor() {
    super('game');
  }

  create(): void {
    const params = new URLSearchParams(window.location.search);
    this.speed = Number(params.get('speed')) || 1;
    const ch = Number(params.get('chapter'));
    if (ch >= 1 && ch <= CHAPTERS.length) this.chapterIndex = ch - 1;

    this.cameras.main.setBackgroundColor(UI.bg);
    // 픽셀 아트 스프라이트와 아이콘을 한 번만 만든다
    for (const [key, make] of ICON_SPRITES) if (!this.textures.exists(key)) this.textures.addCanvas(key, make().toCanvas());
    for (const style of Object.keys(STYLES) as PixelStyle[])
      for (const [key, cv] of buildStyleSprites(style)) if (!this.textures.exists(key)) this.textures.addCanvas(key, cv);
    // 맵에 속한 그림은 맵 왼쪽 끝(MAP_X)만큼 옮겨 그린다
    this.mapG = this.add.graphics().setDepth(0).setPosition(MAP_X, 0);
    this.entG = this.add.graphics().setDepth(1.95).setPosition(MAP_X, 0);
    this.shadowG = this.add.graphics().setDepth(0.9).setPosition(MAP_X, 0);
    this.uiG = this.add.graphics().setDepth(2);
    this.modalG = this.add.graphics().setDepth(10);
    this.fxG = this.add.graphics().setDepth(1.92).setPosition(MAP_X, TOP);
    this.createVignette();

    this.input.mouse?.disableContextMenu();
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.onPointerDown(p));
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => this.onPointerMove(p));
    this.input.keyboard?.on('keydown', (e: KeyboardEvent) => this.onKey(e));

    this.newGame(this.chapterIndex);
  }

  /** 맵 가장자리를 어둡게 눌러 주는 비네트(어두운 동화 분위기) */
  private createVignette(): void {
    if (!this.textures.exists('vignette')) {
      const cv = document.createElement('canvas');
      cv.width = MAP_W;
      cv.height = MAP_H;
      const ctx = cv.getContext('2d')!;
      const grd = ctx.createRadialGradient(MAP_W / 2, MAP_H / 2, MAP_H * 0.35, MAP_W / 2, MAP_H / 2, MAP_W * 0.62);
      grd.addColorStop(0, 'rgba(0,0,0,0)');
      grd.addColorStop(1, 'rgba(20,10,40,0.22)');
      ctx.fillStyle = grd;
      ctx.fillRect(0, 0, MAP_W, MAP_H);
      this.textures.addCanvas('vignette', cv);
    }
    this.add.image(MAP_X, TOP, 'vignette').setOrigin(0, 0).setDepth(1.8);
  }

  debugState() {
    return { ...this.world.debugState(), speed: this.speed, paused: this.paused, mode: this.mode.kind, menu: this.menuOpen };
  }

  /** 자동 검증용: 규칙 객체를 직접 조작할 수 있게 한다 */
  debugWorld(): World {
    return this.world;
  }

  /** 자동 검증용: 타워를 선택한 상태로 만든다 */
  debugSelect(id: number | null): void {
    this.selectedTower = id;
  }

  /** 자동 검증용: 챕터를 바로 시작한다(1부터) */
  debugChapter(n: number): void {
    this.newGame(n - 1);
  }

  /** 자동 검증용: 챕터 전령 10명을 한 화면에 크게 늘어놓는다 */
  debugHeralds(frame = 0): void {
    this.add.rectangle(0, 0, WIDTH, HEIGHT, 0xf6eedb).setOrigin(0).setDepth(50);
    for (let id = 1; id <= 10; id++) {
      const x = 120 + ((id - 1) % 5) * 250;
      const y = 300 + Math.floor((id - 1) / 5) * 320;
      this.add.image(x, y, `hr-herald-${id}-${frame}`).setOrigin(0.5, 1).setScale(14).setDepth(51);
      this.add.text(x, y + 10, `${id}`, { ...pf(14), color: '#2a1e2e' }).setOrigin(0.5, 0).setDepth(51);
    }
  }

  /** 자동 검증용: 도감을 연다 */
  debugCodex(kind: 'enemy' | 'tower', sel = 0): void {
    this.menuOpen = true;
    this.codex = kind;
    this.codexSel = sel;
  }

  /** 자동 검증용: 메뉴를 열고 닫는다 */
  debugMenu(open: boolean): void {
    this.menuOpen = open;
  }

  private newGame(index: number): void {
    this.chapterIndex = index;
    this.world = new World(CHAPTERS[index]);
    this.pal = PALETTES[CHAPTERS[index].theme];
    this.mode = { kind: 'none' };
    this.selectedTower = null;
    this.menuOpen = false;
    this.paused = false;
    this.toasts = [];
    this.effects = [];
    this.floaters.forEach((f) => f.text.destroy());
    this.floaters = [];
    this.mapDirty = true;
    this.codex = null;
    this.loadoutOpen = false;
    this.loadoutPick = [];
    this.pendingBanner = null;
    this.setupPixelArt();
    const ch = this.world.chapter;
    // 챕터 시작 띠: 1챕터는 전제부터
    const lines = index === 0 ? [PROLOGUE, ch.intro] : [ch.intro];
    const banner = { title: ch.title, lines: [...lines, `목표 — ${ch.goal}`], life: index === 0 ? 9 : 6 };
    this.banner = null;
    this.startIntro(banner);
  }

  // ---------- 입력 ----------

  private tileAt(px: number, py: number): Point | null {
    const mx = px - MAP_X;
    if (mx < 0 || mx >= MAP_W || py < TOP || py >= MAP_BOTTOM) return null;
    return { x: Math.floor(mx / TILE), y: Math.floor((py - TOP) / TILE) };
  }

  private onPointerMove(p: Phaser.Input.Pointer): void {
    this.pointer = { x: p.x, y: p.y };
    this.hover = this.menuOpen ? null : this.tileAt(p.x, p.y);
  }

  private onPointerDown(p: Phaser.Input.Pointer): void {
    const w = this.world;
    if (p.rightButtonDown()) {
      this.mode = { kind: 'none' };
      this.selectedTower = null;
      return;
    }
    // 위에 그려진 UI부터(나중에 그린 것이 위)
    for (let i = this.hits.length - 1; i >= 0; i--) {
      const h = this.hits[i];
      if (p.x >= h.x && p.x <= h.x + h.w && p.y >= h.y && p.y <= h.y + h.h) return h.fn();
    }
    if (this.menuOpen || this.loadoutOpen || w.phase === 'won' || w.phase === 'lost') return;
    const tile = this.tileAt(p.x, p.y);
    if (!tile) return;
    const m = this.mode;
    if (m.kind === 'tower') {
      const res = w.placeTower(m.tower, tile);
      if (!res.ok && res.reason) this.pushMessage(res.reason, 'warn');
    } else if (m.kind === 'barricade') {
      const res = w.toggleBarricade(tile);
      if (!res.ok && res.reason) this.pushMessage(res.reason, 'warn');
    } else if (w.isBarricade(tile) && w.phase === 'build') {
      // 바리케이드를 누르면 걷는다
      w.toggleBarricade(tile);
      this.pushMessage('바리케이드를 걷었다', 'info');
    } else {
      const t = w.towerAt(tile);
      this.selectedTower = t ? t.id : null;
    }
  }

  /** 이긴 뒤에는 다음 챕터로, 진 뒤에는 같은 챕터를 처음부터 */
  private afterEnd(): void {
    const w = this.world;
    if (w.phase === 'won' && this.chapterIndex + 1 < CHAPTERS.length) this.newGame(this.chapterIndex + 1);
    else this.newGame(this.chapterIndex);
  }

  private toggleMode(mode: Mode): void {
    const w = this.world;
    if (mode.kind === 'tower' && !w.towerUnlocked(mode.tower)) return this.pushMessage('아직 이 타워를 지을 동료가 없어요', 'warn');
    const same = JSON.stringify(mode) === JSON.stringify(this.mode);
    this.mode = same ? { kind: 'none' } : mode;
    this.selectedTower = null;
  }

  private upgradeSelected(): void {
    if (this.selectedTower === null) return;
    const res = this.world.upgradeTower(this.selectedTower);
    const t = this.world.towers.find((x) => x.id === this.selectedTower);
    if (res.ok && t && t.level < HERO_LEVEL) this.pushMessage(`${TOWERS[t.kind].name} ${t.level}단계`, 'good');
    else if (res.reason) this.pushMessage(res.reason, 'warn');
  }

  private sellSelected(): void {
    if (this.selectedTower === null) return;
    const res = this.world.sellTower(this.selectedTower);
    if (res.ok) this.selectedTower = null;
    else if (res.reason) this.pushMessage(res.reason, 'warn');
  }

  private startRound(): void {
    const w = this.world;
    if (w.phase !== 'build') return;
    this.endIntro();
    const res = w.startRound();
    if (!res.ok) return;
    const boss = w.chapter.bosses.some((b) => b.round === w.round);
    const tag = w.round === w.finalRound ? ' — 마지막 라운드' : boss ? ' — 무언가 큰 것이 다가온다' : '';
    this.pushMessage(`${w.round}라운드 시작${tag}`, boss ? 'warn' : 'info');
  }

  private onKey(e: KeyboardEvent): void {
    const w = this.world;
    if (e.code === 'KeyM' || (e.code === 'KeyR' && e.shiftKey)) {
      this.menuOpen = !this.menuOpen;
      this.codex = null;
      return;
    }
    if (e.code === 'Escape') {
      if (this.codex) this.codex = null;
      else if (this.menuOpen) this.menuOpen = false;
      else if (this.mode.kind !== 'none' || this.selectedTower !== null) {
        this.mode = { kind: 'none' };
        this.selectedTower = null;
      } else this.menuOpen = true;
      return;
    }
    if (this.menuOpen) {
      if (this.codex && (e.code === 'ArrowLeft' || e.code === 'ArrowRight' || e.code === 'ArrowUp' || e.code === 'ArrowDown')) {
        const n = this.codex === 'enemy' ? this.codexEnemies().length : 6;
        const step = e.code === 'ArrowLeft' ? -1 : e.code === 'ArrowRight' ? 1 : e.code === 'ArrowUp' ? -5 : 5;
        this.codexSel = (this.codexSel + step + n) % n;
      }
      return;
    }
    if (this.loadoutOpen) {
      const d = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8'].indexOf(e.code);
      if (d >= 0) this.toggleLoadout((Object.keys(TOWERS) as TowerKind[])[d]);
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        this.confirmLoadout();
      }
      return;
    }
    if (e.code === 'Space') {
      e.preventDefault();
      if (this.intro) this.endIntro();
      else if (w.phase === 'build') this.startRound();
      else if (w.phase === 'won' || w.phase === 'lost') this.afterEnd();
      return;
    }
    const digit = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8'].indexOf(e.code);
    if (digit >= 0) {
      const kind = w.chapterTowers()[digit];
      if (kind) this.toggleMode({ kind: 'tower', tower: kind });
      return;
    }
    switch (e.code) {
      case 'KeyF':
        this.cycleSpeed();
        break;
      case 'KeyP':
        this.paused = !this.paused;
        break;
      case 'KeyU':
        this.upgradeSelected();
        break;
      case 'KeyB':
        if (w.barricadeLimit() > 0) this.toggleMode({ kind: 'barricade' });
        break;
      case 'KeyS':
        this.sellSelected();
        break;
    }
  }

  private cycleSpeed(): void {
    this.speed = this.speed >= 3 ? 1 : this.speed + 1;
  }

  /** 맵 위에 잠깐 떴다 사라지는 알림 */
  private pushMessage(text: string, tone: Tone = 'info'): void {
    if (!text) return;
    this.toasts.push({ text, tone, life: 3.2 });
    if (this.toasts.length > 3) this.toasts.shift();
  }

  // ---------- 루프 ----------

  update(_time: number, delta: number): void {
    const w = this.world;
    const realDt = Math.min(delta / 1000, 0.1);
    if (!this.paused && !this.menuOpen) {
      const total = realDt * this.speed;
      const steps = Math.max(1, Math.ceil(total / (1 / 60)));
      for (let i = 0; i < steps; i++) w.step(total / steps);
    }
    this.consumeEvents();

    if (this.mapDirty) {
      this.mapDirty = false;
      this.drawMap();
    }
    this.drawEntities(realDt);
    this.drawUi(realDt);
  }

  private consumeEvents(): void {
    const w = this.world;
    for (const ev of w.events) {
      switch (ev.type) {
        case 'message': {
          const tone: Tone = ev.text.includes('합류') || ev.text.includes('달려왔다') || ev.text.includes(': "') || ev.text.includes('물리쳤다') || ev.text.includes('막아 냈다') ? 'good' : ev.text.includes('나타났다') || ev.text.includes('무너졌다') ? 'warn' : 'info';
          this.pushMessage(ev.text.replace('🤝 ', ''), tone);
          break;
        }
        case 'explosion':
          this.effects.push({ kind: 'explosion', x: ev.x, y: ev.y, radius: ev.radius, life: 0.4, max: 0.4 });
          break;
        case 'pulse':
          this.effects.push({ kind: 'pulse', x: ev.x, y: ev.y, radius: ev.radius, life: 0.35, max: 0.35 });
          break;
        case 'bolt':
          this.effects.push({ kind: 'bolt', x: 0, y: 0, radius: 0, life: 0.22, max: 0.22, points: ev.points });
          break;
        case 'cloud':
          this.effects.push({ kind: 'cloud', x: ev.x, y: ev.y, radius: ev.radius, life: 0.6, max: 0.6 });
          break;
        case 'kill': {
          const bits = Array.from({ length: 8 }, (_, k) => {
            const a = (k / 8) * Math.PI * 2 + Math.random() * 0.4;
            const sp = 60 + Math.random() * 70;
            return { vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, size: 3 + Math.round(Math.random()) * 3 };
          });
          this.effects.push({ kind: 'poof', x: ev.x, y: ev.y, radius: 0, life: 0.45, max: 0.45, bits, color: ENEMY_COLOR[ev.kind] ?? 0xf6eedb });
          if (ev.gold <= 0) break;
          const t = this.add
            .text(MAP_X + ev.x * TILE, TOP + ev.y * TILE, `+${ev.gold}`, { ...pf(11), color: UI.goldText, stroke: '#000000', strokeThickness: 3 })
            .setOrigin(0.5)
            .setDepth(4);
          this.floaters.push({ text: t, life: 0.8 });
          break;
        }
        case 'leak':
          this.cameras.main.shake(140, 0.005);
          break;
      }
    }
    w.events = [];
  }

  // ---------- 지형 그리기 ----------

  private terrain(x: number, y: number): Terrain | null {
    if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return null;
    return this.world.map.terrain[y][x];
  }

  /** 같은 무리로 이어 그릴 지형인지(맵 밖은 이어진 것으로 본다) */
  private same(x: number, y: number, kinds: Terrain[]): boolean {
    const t = this.terrain(x, y);
    return t === null || kinds.includes(t);
  }

  /** 칸 덩어리를 둥글게 그린다: 칸마다 둥근 사각형 + 이웃 쪽으로 이어 붙이기 */
  private blob(g: Phaser.GameObjects.Graphics, x: number, y: number, kinds: Terrain[], inset: number, color: number, radius: number): void {
    const px = x * TILE;
    const py = TOP + y * TILE;
    g.fillStyle(color, 1);
    g.fillRoundedRect(px + inset, py + inset, TILE - inset * 2, TILE - inset * 2, radius);
    const L = this.same(x - 1, y, kinds);
    const R = this.same(x + 1, y, kinds);
    const U = this.same(x, y - 1, kinds);
    const D = this.same(x, y + 1, kinds);
    if (L) g.fillRect(px, py + inset, TILE / 2, TILE - inset * 2);
    if (R) g.fillRect(px + TILE / 2, py + inset, TILE / 2, TILE - inset * 2);
    if (U) g.fillRect(px + inset, py, TILE - inset * 2, TILE / 2);
    if (D) g.fillRect(px + inset, py + TILE / 2, TILE - inset * 2, TILE / 2);
    // 안쪽 모서리 메우기
    if (L && U && this.same(x - 1, y - 1, kinds)) g.fillRect(px, py, TILE / 2, TILE / 2);
    if (R && U && this.same(x + 1, y - 1, kinds)) g.fillRect(px + TILE / 2, py, TILE / 2, TILE / 2);
    if (L && D && this.same(x - 1, y + 1, kinds)) g.fillRect(px, py + TILE / 2, TILE / 2, TILE / 2);
    if (R && D && this.same(x + 1, y + 1, kinds)) g.fillRect(px + TILE / 2, py + TILE / 2, TILE / 2, TILE / 2);
  }

  /** 이 챕터를 픽셀 그림으로 그리는지(그림 버전이 있으면) */
  private get pixel(): boolean {
    return this.world.chapter.art !== undefined;
  }

  private get art(): PixelStyle | undefined {
    return this.world.chapter.art;
  }

  /** 이 버전의 텍스처 이름 앞머리 */
  private get prefix(): string {
    return STYLES[this.art ?? 'gothic'].prefix;
  }

  /** 픽셀 한 개를 화면에서 몇 배로 키우는지(12px 4배, 16px 3배, 24px 2배) */
  private get pxScale(): number {
    return 3 / STYLES[this.art ?? 'gothic'].unit;
  }

  private towerKey(kind: TowerKind, lv: number): string {
    return `${this.prefix}-${kind}-${lv}`;
  }

  /** 카드·초상의 타워 그림 크기(16px 기준 2배 = 화면 32px 폭) */
  private towerIconScale(): number {
    return 2 / STYLES[this.art ?? 'gothic'].unit;
  }

  private enemyKey(kind: EnemyKind, frame: number): string {
    return `${this.prefix}-${kind}-${frame}`;
  }

  /** 챕터 시작 연출: 전령이 길을 따라 야영지 앞까지 달려와 외치고, 야영지로 들어간다. 끝나면 챕터 띠를 띄운다 */
  private startIntro(banner: { title: string; lines: string[]; life: number }): void {
    this.intro?.sprite.destroy();
    this.intro = null;
    const w = this.world;
    const path = w.map.paths[0];
    if (!this.art || !path?.length) {
      this.showBanner(banner);
      return;
    }
    // 야영지 앞 마지막 여섯 칸 + 야영지
    const tiles = [...path.slice(-6), w.map.camp];
    const route = tiles.map((p) => ({ x: MAP_X + (p.x + 0.5) * TILE, y: TOP + (p.y + 0.8) * TILE }));
    const sprite = this.add.image(route[0].x, route[0].y, `${this.prefix}-herald-${this.world.chapter.id}-0`).setOrigin(0.5, 1).setScale(this.pxScale).setDepth(1.9);
    this.intro = { route, start: this.time.now, sprite, banner };
  }

  /** 전령을 끝내고 챕터 띠를 띄운다(Space·전투 시작으로 건너뛸 수 있다) */
  private endIntro(): void {
    if (!this.intro) return;
    this.intro.sprite.destroy();
    this.showBanner(this.intro.banner);
    this.intro = null;
  }

  /** 챕터 띠를 띄운다. 들고 갈 타워를 골라야 하면 고르기 창부터 연다 */
  private showBanner(b: { title: string; lines: string[]; life: number }): void {
    if (this.world.needsLoadout()) {
      this.pendingBanner = b;
      this.loadoutOpen = true;
      this.loadoutPick = [];
      return;
    }
    this.banner = b;
  }

  private toggleLoadout(kind: TowerKind): void {
    const n = this.world.chapter.loadout ?? 0;
    const i = this.loadoutPick.indexOf(kind);
    if (i >= 0) this.loadoutPick.splice(i, 1);
    else if (this.loadoutPick.length < n) this.loadoutPick.push(kind);
    else this.pushMessage(`${n}개까지 고를 수 있어요. 고른 것을 눌러 빼세요`, 'warn');
  }

  private confirmLoadout(): void {
    const n = this.world.chapter.loadout ?? 0;
    if (this.loadoutPick.length !== n) return this.pushMessage(`타워를 ${n}개 고르세요`, 'warn');
    const res = this.world.chooseLoadout(this.loadoutPick);
    if (!res.ok) return this.pushMessage(res.reason ?? '', 'warn');
    this.loadoutOpen = false;
    if (this.pendingBanner) this.banner = this.pendingBanner;
    this.pendingBanner = null;
  }

  /** 들고 갈 타워 고르기 창 */
  private drawLoadout(): void {
    if (!this.loadoutOpen || this.menuOpen) return;
    const g = this.modalG;
    const w = this.world;
    const n = w.chapter.loadout ?? 0;
    g.fillStyle(0x000000, 0.55).fillRect(0, 0, WIDTH, HEIGHT);
    this.hit(0, 0, WIDTH, HEIGHT, () => {});
    const pw = 820;
    const ph = 520;
    const px = WIDTH / 2 - pw / 2;
    const py = HEIGHT / 2 - ph / 2;
    this.frame(g, px, py, pw, ph, UI.panel, UI.bronzeLight);
    this.label(px + pw / 2, py + 30, `${w.chapter.title}`, { size: 14, ox: 0.5, oy: 0.5, color: UI.dim, depth: 11 });
    this.label(px + pw / 2, py + 58, `들고 갈 타워 ${n}개를 고르세요`, { size: 22, ox: 0.5, oy: 0.5, color: UI.goldText, depth: 11 });
    const kinds = Object.keys(TOWERS) as TowerKind[];
    const cw = 180;
    const ch = 170;
    const gap = 14;
    const gx = px + (pw - (cw * 4 + gap * 3)) / 2;
    kinds.forEach((kind, i) => {
      const x = gx + (i % 4) * (cw + gap);
      const y = py + 88 + Math.floor(i / 4) * (ch + gap);
      const pick = this.loadoutPick.indexOf(kind);
      const on = pick >= 0;
      this.frame(g, x, y, cw, ch, on ? UI.panel2 : UI.inset, on ? UI.bronzeLight : UI.bronze);
      g.fillStyle(GLASS[kind], on ? 0.45 : 0.2).fillRect(x + 6, y + 6, cw - 12, 66);
      if (on) {
        g.lineStyle(3, UI.gold, 1).strokeRect(x - 2, y - 2, cw + 4, ch + 4);
        g.fillStyle(UI.gold, 1).fillCircle(x + cw - 18, y + 18, 11);
        this.label(x + cw - 18, y + 18, `${pick + 1}`, { size: 14, ox: 0.5, oy: 0.5, color: '#2a1e2e', depth: 11 });
      }
      this.label(x + 10, y + 8, `${i + 1}`, { color: UI.faint, depth: 11 });
      const key = this.towerKey(kind, 1);
      this.icon(x + cw / 2, y + 72, key, { scale: this.towerIconScale() * 1.6, oy: 1, depth: 11 });
      this.label(x + cw / 2, y + 80, TOWERS[kind].name, { size: 14, ox: 0.5, color: on ? UI.goldText : UI.bone, depth: 11 });
      this.label(x + 10, y + 102, this.towerBlurb(kind).split('. ')[0] + '.', { color: UI.dim, depth: 11, wrap: cw - 20 });
      this.icon(x + 16, y + ch - 16, 'icon-coin', { scale: 1.5, depth: 11 });
      this.label(x + 26, y + ch - 16, `${TOWERS[kind].levels[0].cost}`, { oy: 0.5, color: UI.goldText, depth: 11 });
      this.hit(x, y, cw, ch, () => this.toggleLoadout(kind));
    });
    const ready = this.loadoutPick.length === n;
    this.label(px + 40, py + ph - 42, `고른 타워 ${this.loadoutPick.length}/${n} · 숫자키 1~8로도 고를 수 있다`, { color: ready ? UI.goldText : UI.dim, depth: 11 });
    this.button(g, px + pw - 220, py + ph - 60, 180, 38, ready ? '출발 (Space)' : `${n - this.loadoutPick.length}개 더 고르기`, () => this.confirmLoadout(), { state: ready ? 'danger' : 'off', size: 14, depth: 11 });
  }

  /** 샘: 물결 고리가 퍼지고 반짝이가 떠오른다(샘 옆 타워가 빨라지는 칸이 눈에 띄게) */
  private drawSpringFx(g: Phaser.GameObjects.Graphics): void {
    const w = this.world;
    const now = this.time.now / 1000;
    for (let y = 0; y < w.map.height; y++)
      for (let x = 0; x < w.map.width; x++) {
        if (w.map.terrain[y][x] !== 'spring') continue;
        const cx = (x + 0.5) * TILE;
        const cy = (y + 0.6) * TILE;
        const k = (now * 0.6 + x * 0.37 + y * 0.21) % 1;
        g.lineStyle(2, 0xe8fbff, 0.6 * (1 - k)).strokeEllipse(cx, cy, TILE * (0.3 + k * 0.5), TILE * (0.18 + k * 0.28));
        for (let i = 0; i < 3; i++) {
          const f = (now * 0.8 + i / 3 + x * 0.13) % 1;
          const sx = cx + Math.sin(i * 2.4 + x) * TILE * 0.28;
          g.fillStyle(0xffffff, 0.9 * (1 - f)).fillRect(Math.round(sx) - 1, Math.round(cy - TILE * 0.2 - f * TILE * 0.6) - 1, 3, 3);
        }
      }
  }

  private drawIntro(): void {
    const g = this.fxG;
    g.clear();
    this.drawSpringFx(g);
    if (this.world.event === 'fog' && this.world.phase === 'wave') {
      // 짙은 안개: 맵 전체가 희뿌옇다
      const a = 0.22 + Math.sin(this.time.now / 900) * 0.04;
      g.fillStyle(0xeef2f6, a).fillRect(0, 0, MAP_W, MAP_H);
    }
    const it = this.intro;
    if (!it) return;
    const RUN = 0.32; // 칸당 초
    const SHOUT = 2.8;
    const legs = it.route.length - 2; // 야영지 바로 앞 칸까지
    const t = (this.time.now - it.start) / 1000;
    const tRun = legs * RUN;
    let pos: { x: number; y: number };
    let alpha = 1;
    let shouting = false;
    if (t < tRun) {
      const f = t / RUN;
      const i = Math.floor(f);
      const a = it.route[i];
      const b = it.route[i + 1];
      pos = { x: a.x + (b.x - a.x) * (f - i), y: a.y + (b.y - a.y) * (f - i) };
    } else if (t < tRun + SHOUT) {
      pos = it.route[legs];
      shouting = true;
    } else if (t < tRun + SHOUT + 0.5) {
      const k = (t - tRun - SHOUT) / 0.5;
      const a = it.route[legs];
      const b = it.route[legs + 1];
      pos = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
      alpha = 1 - k;
    } else {
      this.endIntro();
      return;
    }
    // 다음 목표 쪽을 본다(그림은 오른쪽을 본다)
    const seg = Math.min(legs, Math.floor(Math.min(t, tRun) / RUN));
    const next = shouting ? it.route[0] : it.route[Math.min(it.route.length - 1, seg + 1)];
    const here = shouting ? pos : it.route[seg];
    const frame = shouting ? (Math.floor(t * 5) % 2) * 2 : Math.floor(t * 10) % 4; // 외칠 때는 제자리에서 폴짝
    it.sprite
      .setTexture(`${this.prefix}-herald-${this.world.chapter.id}-${frame}`)
      .setPosition(Math.round(pos.x), Math.round(pos.y))
      .setFlipX(next.x < here.x)
      .setAlpha(alpha);
    if (!shouting) return;
    // 말풍선(맵 좌표계인 fxG 기준으로 그린다)
    const text = HERALD_LINES[this.world.chapter.id] ?? '저기 몬스터가 몰려온다!';
    const lb = this.label(0, 0, text, { size: 14, color: '#2a1e2e', depth: 1.95 });
    const bw = lb.width + 24;
    const bh = 32;
    const bx = Math.min(Math.max(pos.x - bw / 2, MAP_X + 6), MAP_X + MAP_W - bw - 6);
    const by = pos.y - it.sprite.displayHeight - 14 - bh; // 머리 위로 띄운다
    lb.setPosition(Math.round(bx + 12), Math.round(by + 8));
    const ox = bx - MAP_X;
    const oy = by - TOP;
    g.fillStyle(UI.frameDark, 1).fillRect(ox - 2, oy - 2, bw + 4, bh + 4);
    g.fillStyle(0xfff8e8, 1).fillRect(ox, oy, bw, bh);
    const tx = pos.x - MAP_X;
    g.fillStyle(UI.frameDark, 1).fillTriangle(tx - 7, oy + bh, tx + 7, oy + bh, tx, oy + bh + 10);
    g.fillStyle(0xfff8e8, 1).fillTriangle(tx - 5, oy + bh - 1, tx + 5, oy + bh - 1, tx, oy + bh + 7);
  }

  /** 챕터가 바뀔 때 맵 그림과 스프라이트를 새로 준비한다 */
  private setupPixelArt(): void {
    this.towerSprites.forEach((s) => {
      s.body.destroy();
      s.raft?.destroy();
    });
    this.towerSprites.clear();
    this.barricadeSprites.forEach((im) => im.destroy());
    this.barricadeSprites.clear();
    this.enemySprites.forEach((s) => s.img.destroy());
    this.enemySprites.clear();
    this.previewSprite?.destroy();
    this.previewSprite = null;
    this.mapImage?.destroy();
    this.mapImage = null;
    if (!this.art) return;
    const key = 'px-map';
    if (this.textures.exists(key)) this.textures.remove(key);
    this.textures.addCanvas(key, renderPixelMap(this.world, this.art, this.world.chapter.artTheme ?? 'forest'));
    this.mapImage = this.add.image(MAP_X, TOP, key).setOrigin(0, 0).setScale(this.pxScale).setDepth(0.5);
    this.previewSprite = this.add.image(0, 0, this.towerKey('arrow', 1)).setOrigin(0.5, 1).setScale(this.pxScale).setAlpha(0.6).setDepth(1.5).setVisible(false);
  }

  /** 스프라이트 챕터: 타워·적 그림을 규칙 상태에 맞춘다 */
  private syncPixelSprites(): void {
    const w = this.world;
    // 바리케이드
    const seenB = new Set<string>();
    for (const b of w.barricades) {
      const k = `${b.x},${b.y}`;
      seenB.add(k);
      if (!this.barricadeSprites.has(k))
        this.barricadeSprites.set(k, this.add.image(MAP_X + (b.x + 0.5) * TILE, TOP + (b.y + 1) * TILE, `${this.prefix}-barricade`).setOrigin(0.5, 1).setScale(this.pxScale).setDepth(1 + b.y * 0.01));
    }
    for (const [k, im] of this.barricadeSprites)
      if (!seenB.has(k)) {
        im.destroy();
        this.barricadeSprites.delete(k);
      }
    const PX_SCALE = this.pxScale;
    const scale = PX_SCALE;
    const seenT = new Set<number>();
    for (const tw of w.towers) {
      seenT.add(tw.id);
      let s = this.towerSprites.get(tw.id);
      const bx = MAP_X + tw.x * TILE + TILE / 2;
      const by = TOP + (tw.y + 1) * TILE;
      if (!s) {
        const raft = w.terrainAt(tw) === 'water' ? this.add.image(bx, by - 3, `${this.prefix}-raft`).setOrigin(0.5, 1).setScale(PX_SCALE) : null;
        s = { body: this.add.image(bx, by, this.towerKey(tw.kind, 1)).setOrigin(0.5, 1).setScale(scale), raft };
        this.towerSprites.set(tw.id, s);
      }
      const key = this.towerKey(tw.kind, tw.level);
      if (s.body.texture.key !== key && this.textures.exists(key)) s.body.setTexture(key);
      s.body.setPosition(bx, by - (s.raft ? 6 : 0)).setDepth(1 + tw.y * 0.01);
      s.raft?.setDepth(1 + tw.y * 0.01 - 0.001);
    }
    for (const [id, s] of this.towerSprites)
      if (!seenT.has(id)) {
        s.body.destroy();
        s.raft?.destroy();
        this.towerSprites.delete(id);
      }

    const seenE = new Set<number>();
    const now = this.time.now;
    for (const e of w.enemies) {
      seenE.add(e.id);
      let s = this.enemySprites.get(e.id);
      if (!s) {
        if (!this.textures.exists(this.enemyKey(e.kind, 0))) continue;
        s = {
          img: this.add.image(0, 0, this.enemyKey(e.kind, 0)).setOrigin(0.5, 0.75).setScale(scale),
          lastX: e.x,
          flip: e.x > w.map.width / 2,
          lastHp: e.hp,
          flashUntil: 0,
          born: now,
        };
        this.enemySprites.set(e.id, s);
      }
      if (Math.abs(e.x - s.lastX) > 0.001) s.flip = e.x < s.lastX; // 왼쪽으로 가면 좌우 반전(그림은 오른쪽을 본다)
      s.lastX = e.x;
      if (e.hp < s.lastHp - 0.01) s.flashUntil = now + 90; // 맞으면 잠깐 붉게
      s.lastHp = e.hp;
      const slow = e.slowUntil > w.time ? e.slowFactor : 1;
      const age = (now - s.born) / 250;
      {
        const motion = ENEMY_MOTION[e.kind] ?? { fps: 6, style: 'plod' };
        const phase = ((now / 1000) * motion.fps * slow * this.speed + e.id * 0.37) % 4;
        const frame = Math.floor(phase);
        // 성격별 움직임: 깡충(포물선) · 종종(잔떨림) · 느릿(좌우 흔들) · 쿵쿵(내려찍기) · 둥실(사인)
        const t = phase / 4;
        let dy = 0;
        let dx = 0;
        if (motion.style === 'hop') dy = (frame === 2 ? -4 : frame === 0 ? 0 : -2) * PX_SCALE; // 0 착지(찌그러짐) → 2 공중
        else if (motion.style === 'scurry') dy = frame % 2 ? -PX_SCALE : 0;
        else if (motion.style === 'plod') dx = (frame === 1 || frame === 2 ? 1 : 0) * PX_SCALE;
        else if (motion.style === 'stomp') dy = frame === 1 || frame === 3 ? -PX_SCALE : 0;
        else dy = Math.round(Math.sin(t * Math.PI * 2) * 2) * PX_SCALE;
        const sx = MAP_X + Math.round((e.x * TILE) / PX_SCALE) * PX_SCALE + (s.flip ? -dx : dx);
        const sy = Math.round((TOP + e.y * TILE) / PX_SCALE) * PX_SCALE + dy;
        s.img
          .setTexture(this.enemyKey(e.kind, frame))
          .setFlipX(s.flip)
          .setPosition(sx, sy)
          .setDepth(1 + e.y * 0.01 + 0.005)
          .setVisible(w.targetable(e))
          .setAlpha(Math.min(1, age));
      }
      // 맞으면 잠깐 붉게(그림자까지 칠하지 않도록 덧칠 대신 색조)
      if (e.elite) s.img.setScale(scale * 1.3);
      if (now < s.flashUntil) s.img.setTint(0xff7070);
      else if (slow < 1) s.img.setTint(0xb8e4ff);
      else if (e.elite) s.img.setTint(0xffe08a); // 정예: 금빛, 크게
      else if (e.armorBonus) s.img.setTint(0xc8ccdc); // 갑옷 무리: 쇳빛
      else if (e.poisonUntil > w.time) s.img.setTint(0xb8f08a);
      else s.img.setTint(0xffffff);
    }
    for (const [id, s] of this.enemySprites)
      if (!seenE.has(id)) {
        s.img.destroy();
        this.enemySprites.delete(id);
      }
  }

  /** 픽셀 챕터에서 적 그림의 높이(화면 픽셀). 체력 막대를 그 위에 둔다 */
  private enemyTop(e: Enemy): number {
    const s = this.enemySprites.get(e.id);
    return s ? s.img.y - s.img.displayHeight * s.img.originY : TOP + e.y * TILE - ENEMIES[e.kind].radius * TILE;
  }

  private drawMap(): void {
    const g = this.mapG;
    if (this.pixel) {
      g.clear();
      return;
    }
    const P = this.pal;
    const w = this.world;
    g.clear();
    g.fillStyle(UI.bg, 1);
    g.fillRect(0, TOP, MAP_W, MAP_H);

    const LAND: Terrain[] = ['grass', 'flower', 'hill', 'water', 'swamp', 'ice', 'crystal', 'tunnel', 'spring', 'pedestal', 'lava', 'scorch', 'tree', 'rock', 'camp', 'nest'];

    // 1. 절벽 아래(맵 밖) 바탕
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        g.fillStyle((x * 3 + y * 5) % 4 === 0 ? P.voidB : P.voidA, 1);
        g.fillRect(x * TILE, TOP + y * TILE, TILE, TILE);
        if (P.stars && hash(x, y, 50) < 0.6) {
          g.fillStyle(0xfff6c8, 0.5 + hash(x, y, 51) * 0.5);
          g.fillCircle(x * TILE + hash(x, y, 52) * TILE, TOP + y * TILE + hash(x, y, 53) * TILE, 1 + hash(x, y, 54) * 1.5);
        }
      }
    }
    // 2. 땅: 둥근 덩어리 + 아래쪽 절벽 면
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        if (!LAND.includes(w.map.terrain[y][x])) continue;
        if (this.terrain(x, y + 1) === 'void') {
          // 땅 아래가 절벽이면 흙 벽을 보여 준다
          g.fillStyle(C.cliffDark, 1);
          g.fillRoundedRect(x * TILE + 1, TOP + y * TILE + 20, TILE - 2, TILE - 8, 10);
          g.fillStyle(C.cliff, 1);
          g.fillRoundedRect(x * TILE + 1, TOP + y * TILE + 18, TILE - 2, TILE - 14, 10);
        }
      }
    }
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        if (!LAND.includes(w.map.terrain[y][x])) continue;
        this.blob(g, x, y, LAND, 0, P.grass[0], 14);
      }
    }
    // 칸 경계가 보이지 않도록 칸에 묶이지 않은 둥근 얼룩으로 풀색 변화를 준다
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        if (!LAND.includes(w.map.terrain[y][x]) || hash(x, y, 30) < 0.55) continue;
        const neighborsLand = [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([dx, dy]) => {
          const t = this.terrain(x + dx, y + dy);
          return t === null || t !== 'void';
        });
        if (!neighborsLand) continue;
        g.fillStyle(hash(x, y, 31) < 0.5 ? P.grass[1] : P.grass[2], 1);
        g.fillEllipse(x * TILE + TILE / 2 + (hash(x, y, 32) - 0.5) * 24, TOP + y * TILE + TILE / 2 + (hash(x, y, 33) - 0.5) * 24, 40 + hash(x, y, 34) * 30, 26 + hash(x, y, 35) * 18);
      }
    }
    // 풀 결과 꽃
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const t = w.map.terrain[y][x];
        const px = x * TILE;
        const py = TOP + y * TILE;
        if ((t === 'grass' || t === 'hill') && !w.isPath({ x, y }) && hash(x, y, 1) < 0.5) {
          g.lineStyle(2, P.grassDark, 0.9);
          const gx = px + 8 + hash(x, y, 2) * 28;
          const gy = py + 12 + hash(x, y, 3) * 26;
          g.lineBetween(gx, gy, gx - 3, gy - 6);
          g.lineBetween(gx, gy, gx + 3, gy - 6);
        }
        if (t === 'flower') {
          const colors = [0xffffff, 0xffd6e0, 0xfff1a8, 0xd9c6ff];
          for (let k = 0; k < 5; k++) {
            const fx = px + 6 + hash(x, y, 10 + k) * 36;
            const fy = py + 6 + hash(x, y, 20 + k) * 36;
            g.fillStyle(colors[k % colors.length], 1);
            g.fillCircle(fx, fy, 3);
            g.fillStyle(0xf4c542, 1);
            g.fillCircle(fx, fy, 1.2);
          }
        }
      }
    }
    // 3. 언덕: 그림자 → 둔덕 → 윗면
    for (let y = 0; y < ROWS; y++)
      for (let x = 0; x < COLS; x++) {
        if (w.map.terrain[y][x] !== 'hill') continue;
        const px = x * TILE;
        const py = TOP + y * TILE;
        // 남쪽 비탈(언덕이 솟아 보이게 아래쪽에 짙은 면)
        g.fillStyle(0x000000, 0.1);
        g.fillRoundedRect(px + 1, py + 10, TILE - 2, TILE - 4, 16);
        g.fillStyle(P.hillShade, 1);
        g.fillRoundedRect(px + 2, py + 6, TILE - 4, TILE - 2, 16);
      }
    for (let y = 0; y < ROWS; y++)
      for (let x = 0; x < COLS; x++) if (w.map.terrain[y][x] === 'hill') this.blob(g, x, y, ['hill'], 2, P.hillEdge, 16);
    // 윗면은 조금 위로 올려 그려 높이감을 준다
    g.translateCanvas(0, -4);
    for (let y = 0; y < ROWS; y++)
      for (let x = 0; x < COLS; x++) if (w.map.terrain[y][x] === 'hill') this.blob(g, x, y, ['hill'], 5, P.hill, 14);
    g.translateCanvas(0, 4);
    for (let y = 0; y < ROWS; y++)
      for (let x = 0; x < COLS; x++) {
        if (w.map.terrain[y][x] !== 'hill') continue;
        const px = x * TILE;
        const py = TOP + y * TILE;
        g.fillStyle(0xffffff, 0.35);
        g.fillEllipse(px + 18, py + 16, 14, 6);
      }
    // 4. 물·늪
    const WATER: Terrain[] = ['water'];
    for (let y = 0; y < ROWS; y++)
      for (let x = 0; x < COLS; x++) if (w.map.terrain[y][x] === 'water') this.blob(g, x, y, WATER, 1, C.shore, 16);
    for (let y = 0; y < ROWS; y++)
      for (let x = 0; x < COLS; x++) if (w.map.terrain[y][x] === 'water') this.blob(g, x, y, WATER, 5, C.water, 14);
    for (let y = 0; y < ROWS; y++)
      for (let x = 0; x < COLS; x++) {
        if (w.map.terrain[y][x] !== 'water' || w.isPath({ x, y })) continue;
        const px = x * TILE;
        const py = TOP + y * TILE;
        g.lineStyle(2, C.waterLine, 1);
        const o = hash(x, y, 4) * 10;
        g.lineBetween(px + 8 + o, py + 16, px + 20 + o, py + 16);
        g.lineBetween(px + 18 - o / 2, py + 32, px + 32 - o / 2, py + 32);
      }
    for (let y = 0; y < ROWS; y++)
      for (let x = 0; x < COLS; x++) if (w.map.terrain[y][x] === 'swamp') this.blob(g, x, y, ['swamp'], 2, C.swampEdge, 16);
    for (let y = 0; y < ROWS; y++)
      for (let x = 0; x < COLS; x++) if (w.map.terrain[y][x] === 'swamp') this.blob(g, x, y, ['swamp'], 6, C.swamp, 14);
    for (let y = 0; y < ROWS; y++)
      for (let x = 0; x < COLS; x++) {
        if (w.map.terrain[y][x] !== 'swamp' || w.isPath({ x, y })) continue;
        const px = x * TILE;
        const py = TOP + y * TILE;
        g.fillStyle(C.swampDot, 1);
        g.fillCircle(px + 12 + hash(x, y, 5) * 10, py + 14 + hash(x, y, 6) * 8, 3);
        g.fillCircle(px + 28 + hash(x, y, 7) * 8, py + 30 + hash(x, y, 8) * 6, 2.5);
        g.fillStyle(0x5e8a3a, 1);
        g.fillEllipse(px + 34, py + 14, 12, 7); // 연잎
      }

    for (let y = 0; y < ROWS; y++)
      for (let x = 0; x < COLS; x++) if (w.map.terrain[y][x] === 'ice') this.blob(g, x, y, ['ice'], 2, 0xb5dcef, 16);
    for (let y = 0; y < ROWS; y++)
      for (let x = 0; x < COLS; x++) if (w.map.terrain[y][x] === 'ice') this.blob(g, x, y, ['ice'], 5, 0xdff1fa, 14);
    for (let y = 0; y < ROWS; y++)
      for (let x = 0; x < COLS; x++) {
        if (w.map.terrain[y][x] !== 'ice' || w.isPath({ x, y })) continue;
        const px = x * TILE;
        const py = TOP + y * TILE;
        g.lineStyle(2, 0xffffff, 0.9);
        const o = hash(x, y, 40) * 12;
        g.lineBetween(px + 8 + o, py + 30, px + 20 + o, py + 18);
        g.lineBetween(px + 22 - o / 3, py + 38, px + 30 - o / 3, py + 30);
      }

    for (let y = 0; y < ROWS; y++)
      for (let x = 0; x < COLS; x++) {
        if (w.map.terrain[y][x] !== 'crystal') continue;
        const px = x * TILE;
        const py = TOP + y * TILE;
        g.fillStyle(0xe6fbff, 0.75);
        g.fillCircle(px + TILE / 2, py + TILE / 2, 22);
        g.lineStyle(2, 0x9fe8f7, 0.9);
        g.strokeCircle(px + TILE / 2, py + TILE / 2, 22);
        const shard = (cx: number, cy: number, h: number, c: number) => {
          g.fillStyle(c, 1);
          g.fillTriangle(cx - 4, cy, cx, cy - h, cx + 4, cy);
          g.fillStyle(0xffffff, 0.7);
          g.fillTriangle(cx - 1, cy - 2, cx, cy - h + 3, cx + 1.5, cy - 2);
        };
        shard(px + 9, py + 20, 15, 0x4fd0ec);
        shard(px + 39, py + 22, 17, 0xb57cf0);
        shard(px + 11, py + 45, 16, 0xb57cf0);
        shard(px + 38, py + 46, 14, 0x4fd0ec);
      }

    // 용암
    for (let y = 0; y < ROWS; y++)
      for (let x = 0; x < COLS; x++) if (w.map.terrain[y][x] === 'lava') this.blob(g, x, y, ['lava'], 1, 0x5a2a20, 16);
    for (let y = 0; y < ROWS; y++)
      for (let x = 0; x < COLS; x++) if (w.map.terrain[y][x] === 'lava') this.blob(g, x, y, ['lava'], 5, 0xe8572f, 14);
    for (let y = 0; y < ROWS; y++)
      for (let x = 0; x < COLS; x++) {
        if (w.map.terrain[y][x] !== 'lava') continue;
        const px = x * TILE;
        const py = TOP + y * TILE;
        g.fillStyle(0xffb347, 1);
        g.fillCircle(px + 12 + hash(x, y, 70) * 24, py + 12 + hash(x, y, 71) * 24, 4);
        g.fillStyle(0x7a3322, 1);
        g.fillEllipse(px + 30 - hash(x, y, 72) * 14, py + 32, 14, 6);
      }
    // 샘: 맑은 웅덩이와 반짝이 고리
    for (let y = 0; y < ROWS; y++)
      for (let x = 0; x < COLS; x++) {
        if (w.map.terrain[y][x] !== 'spring') continue;
        const px = x * TILE;
        const py = TOP + y * TILE;
        g.lineStyle(2, 0x7fd3f0, 0.5);
        g.strokeCircle(px + TILE / 2, py + TILE / 2, TILE * 0.95);
        g.fillStyle(0xb7a07a, 1);
        g.fillCircle(px + TILE / 2, py + TILE / 2, 18);
        g.fillStyle(0x6fc9ee, 1);
        g.fillCircle(px + TILE / 2, py + TILE / 2, 14);
        g.fillStyle(0xffffff, 0.85);
        g.fillCircle(px + TILE / 2 - 4, py + TILE / 2 - 4, 4);
        g.fillCircle(px + TILE / 2 + 5, py + TILE / 2 + 3, 2);
      }
    // 받침돌: 둥근 돌 단
    for (let y = 0; y < ROWS; y++)
      for (let x = 0; x < COLS; x++) {
        if (w.map.terrain[y][x] !== 'pedestal') continue;
        const px = x * TILE;
        const py = TOP + y * TILE;
        g.fillStyle(0x7d7468, 1);
        g.fillEllipse(px + TILE / 2, py + TILE / 2 + 6, 44, 30);
        g.fillStyle(0xcfc6b6, 1);
        g.fillEllipse(px + TILE / 2, py + TILE / 2 + 2, 44, 30);
        g.lineStyle(2, 0xa89f92, 1);
        g.strokeEllipse(px + TILE / 2, py + TILE / 2 + 2, 32, 20);
        g.fillStyle(0xffd166, 1);
        g.fillCircle(px + TILE / 2, py + TILE / 2 - 10, 2.5);
      }

    // 5. 길
    this.drawRoads(g);

    // 6. 바위 능선: 이웃한 바위는 하나로 이어진 바위벽으로 그린다
    const ridge = (x: number, y: number) =>
      w.map.terrain[y][x] === 'rock' && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => this.terrain(x + dx, y + dy) === 'rock');
    for (let y = 0; y < ROWS; y++)
      for (let x = 0; x < COLS; x++) {
        if (!ridge(x, y)) continue;
        g.fillStyle(0x000000, 0.12);
        g.fillRoundedRect(x * TILE + 2, TOP + y * TILE + 8, TILE - 4, TILE - 4, 14);
      }
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (ridge(x, y)) this.blob(g, x, y, ['rock'], 3, 0x8f877b, 14);
    g.translateCanvas(0, -5);
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (ridge(x, y)) this.blob(g, x, y, ['rock'], 5, C.rock, 12);
    g.translateCanvas(0, 5);
    for (let y = 0; y < ROWS; y++)
      for (let x = 0; x < COLS; x++) {
        if (!ridge(x, y)) continue;
        const px = x * TILE;
        const py = TOP + y * TILE - 5;
        g.fillStyle(C.rockLight, 1);
        g.fillRoundedRect(px + 8 + hash(x, y, 60) * 16, py + 10 + hash(x, y, 61) * 8, 12 + hash(x, y, 62) * 8, 6, 3);
        g.lineStyle(2, 0x8f877b, 0.8);
        const cx = px + 14 + hash(x, y, 63) * 20;
        g.lineBetween(cx, py + 22, cx + 6, py + 32);
      }

    // 7. 나무·바위
    for (let y = 0; y < ROWS; y++)
      for (let x = 0; x < COLS; x++) {
        const t = w.map.terrain[y][x];
        const px = x * TILE;
        const py = TOP + y * TILE;
        if (t === 'rock' && !ridge(x, y)) {
          g.fillStyle(0x000000, 0.12);
          g.fillEllipse(px + TILE / 2, py + 38, 36, 10);
          g.fillStyle(C.rock, 1);
          g.fillRoundedRect(px + 7, py + 12, TILE - 14, TILE - 18, 12);
          g.fillStyle(C.rockLight, 1);
          g.fillRoundedRect(px + 12, py + 15, 14, 8, 4);
          if (hash(x, y, 9) < 0.5) {
            g.fillStyle(C.rock, 1);
            g.fillCircle(px + 38, py + 36, 6);
          }
        } else if (t === 'tree') {
          const big = hash(x, y, 11) < 0.5;
          g.fillStyle(0x000000, 0.12);
          g.fillEllipse(px + TILE / 2, py + 40, 34, 10);
          g.fillStyle(C.trunk, 1);
          g.fillRect(px + TILE / 2 - 3, py + 28, 6, 12);
          if (P.snowCap) {
            const h = big ? 0 : 4;
            g.fillStyle(P.tree, 1);
            g.fillTriangle(px + 8, py + 32, px + TILE / 2, py + 10 + h, px + 40, py + 32);
            g.fillTriangle(px + 12, py + 22, px + TILE / 2, py + 2 + h, px + 36, py + 22);
            g.fillStyle(P.treeLight, 1);
            g.fillTriangle(px + 18, py + 12 + h, px + TILE / 2, py + 2 + h, px + 30, py + 12 + h);
            g.fillTriangle(px + 13, py + 30, px + 18, py + 26, px + 23, py + 30);
          } else {
            g.fillStyle(P.tree, 1);
            g.fillCircle(px + TILE / 2, py + 20, big ? 17 : 14);
            g.fillCircle(px + TILE / 2 - 10, py + 26, big ? 10 : 8);
            g.fillCircle(px + TILE / 2 + 10, py + 25, big ? 11 : 8);
            g.fillStyle(P.treeLight, 1);
            g.fillCircle(px + TILE / 2 - 5, py + 14, 6);
          }
        }
      }

    // 7. 야영지·둥지
    const camp = w.map.camp;
    {
      const px = camp.x * TILE;
      const py = TOP + camp.y * TILE;
      g.fillStyle(C.tentDark, 1);
      g.fillTriangle(px + 4, py + 42, px + TILE / 2, py + 6, px + TILE - 4, py + 42);
      g.fillStyle(C.tent, 1);
      g.fillTriangle(px + 10, py + 42, px + TILE / 2, py + 12, px + TILE - 10, py + 42);
      g.fillStyle(0x7a5230, 1);
      g.fillTriangle(px + 19, py + 42, px + TILE / 2, py + 28, px + 29, py + 42);
    }
    for (const nest of w.map.nests) {
      const px = nest.x * TILE;
      const py = TOP + nest.y * TILE;
      g.fillStyle(0x5e4b6e, 1);
      g.fillEllipse(px + TILE / 2, py + TILE / 2 + 4, 40, 30);
      g.fillStyle(0x2d2238, 1);
      g.fillEllipse(px + TILE / 2, py + TILE / 2 + 8, 26, 16);
    }
  }

  private drawRoads(g: Phaser.GameObjects.Graphics): void {
    const w = this.world;
    const center = (p: Point) => ({ x: p.x * TILE + TILE / 2, y: TOP + p.y * TILE + TILE / 2 });
    const seqs = w.map.paths.map((path, i) => [w.map.nests[i], ...path, w.map.camp]);
    // 둥근 이음매가 있는 굵은 선: 테두리 → 안쪽 순서로 두 번 그린다
    const stroke = (width: number, color: number, pick: (p: Point) => boolean) => {
      for (const seq of seqs) {
        for (let i = 1; i < seq.length; i++) {
          const a = seq[i - 1];
          const b = seq[i];
          if (!pick(a) || !pick(b)) continue;
          const ca = center(a);
          const cb = center(b);
          g.lineStyle(width, color, 1);
          g.lineBetween(ca.x, ca.y, cb.x, cb.y);
        }
        for (let i = 1; i < seq.length - 1; i++) {
          if (!pick(seq[i])) continue;
          const c = center(seq[i]);
          g.fillStyle(color, 1);
          g.fillCircle(c.x, c.y, width / 2);
        }
      }
    };
    const terr = (p: Point) => w.map.terrain[p.y][p.x];
    const any = () => true;
    stroke(36, C.roadEdge, any);
    stroke(28, C.road, any);
    // 늪길: 진흙 색으로 덧칠
    const swampy = (p: Point) => w.isPath(p) && terr(p) === 'swamp';
    stroke(36, C.mudEdge, swampy);
    stroke(28, C.mud, swampy);
    // 불탄 길: 잿빛 길에 불씨
    const scorched = (p: Point) => w.isPath(p) && terr(p) === 'scorch';
    stroke(36, 0x4a3530, scorched);
    stroke(28, 0x7a5a4a, scorched);
    // 얼음길: 하늘색 얼음
    const icy = (p: Point) => w.isPath(p) && terr(p) === 'ice';
    stroke(36, 0x9ccfe8, icy);
    stroke(28, 0xd4eefa, icy);
    // 다리: 물 위 칸은 나무판
    for (const p of w.map.pathTiles) {
      const px = p.x * TILE;
      const py = TOP + p.y * TILE;
      if (terr(p) === 'water') {
        const horiz = w.isPath({ x: p.x - 1, y: p.y }) || w.isPath({ x: p.x + 1, y: p.y });
        g.fillStyle(C.plankEdge, 1);
        if (horiz) g.fillRect(px, py + 5, TILE, TILE - 10);
        else g.fillRect(px + 5, py, TILE - 10, TILE);
        g.fillStyle(C.plank, 1);
        if (horiz) g.fillRect(px, py + 9, TILE, TILE - 18);
        else g.fillRect(px + 9, py, TILE - 18, TILE);
        g.lineStyle(2, C.plankEdge, 1);
        for (let k = 1; k < 4; k++) {
          if (horiz) g.lineBetween(px + k * 12, py + 9, px + k * 12, py + TILE - 9);
          else g.lineBetween(px + 9, py + k * 12, px + TILE - 9, py + k * 12);
        }
      } else if (terr(p) === 'scorch') {
        g.fillStyle(0xff8c42, 1);
        g.fillCircle(px + 14 + hash(p.x, p.y, 80) * 8, py + 18, 2.5);
        g.fillCircle(px + 30, py + 30 - hash(p.x, p.y, 81) * 8, 2);
      } else if (terr(p) === 'ice') {
        g.lineStyle(2, 0xffffff, 1);
        g.lineBetween(px + 12, py + 30, px + 22, py + 20);
        g.lineBetween(px + 26, py + 32, px + 34, py + 24);
      } else if (terr(p) === 'swamp') {
        g.fillStyle(C.swampDot, 0.8);
        g.fillCircle(px + 16, py + 20, 3);
        g.fillCircle(px + 30, py + 30, 2.5);
      }
    }
    // 동굴: 길 위를 바위 지붕으로 덮고 양 끝에 입구를 그린다
    for (const p of w.map.pathTiles) {
      if (terr(p) !== 'tunnel') continue;
      const px = p.x * TILE;
      const py = TOP + p.y * TILE;
      const horiz = w.isPath({ x: p.x - 1, y: p.y }) || w.isPath({ x: p.x + 1, y: p.y });
      g.fillStyle(0x7d7468, 1);
      if (horiz) g.fillRect(px, py + 2, TILE, TILE - 4);
      else g.fillRect(px + 2, py, TILE - 4, TILE);
      g.fillStyle(0x968c7f, 1);
      if (horiz) g.fillRect(px, py + 6, TILE, 10);
      else g.fillRect(px + 6, py, 10, TILE);
      g.fillStyle(0xa89f92, 1);
      g.fillCircle(px + 14, py + 30, 5);
      g.fillCircle(px + 34, py + 34, 4);
      for (const [dx, dy] of horiz ? [[-1, 0], [1, 0]] : [[0, -1], [0, 1]]) {
        const n = { x: p.x + dx, y: p.y + dy };
        if (w.isPath(n) && terr(n) !== 'tunnel') {
          // 입구: 어두운 굴 아치
          const ex = horiz ? (dx < 0 ? px + 6 : px + TILE - 6) : px + TILE / 2;
          const ey = horiz ? py + TILE / 2 + 4 : dy < 0 ? py + 8 : py + TILE - 6;
          g.fillStyle(0x2b2520, 1);
          g.fillEllipse(ex, ey, horiz ? 14 : 30, horiz ? 30 : 14);
        }
      }
    }

    // 적이 오는 방향
    for (const seq of seqs) {
      g.lineStyle(3, 0xffffff, 0.45);
      for (let i = 1; i < seq.length; i++) {
        const a = center(seq[i - 1]);
        const b = center(seq[i]);
        g.lineBetween(a.x, a.y, b.x, b.y);
      }
    }
  }

  // ---------- 타워·적 그리기 ----------

  private drawTower(g: Phaser.GameObjects.Graphics, tw: Pick<Tower, 'kind' | 'level' | 'x' | 'y'>, alpha = 1): void {
    const px = tw.x * TILE;
    const py = TOP + tw.y * TILE;
    const lv = tw.level;
    if (this.world.terrainAt(tw) === 'water') {
      // 뗏목
      g.fillStyle(C.plankEdge, alpha);
      g.fillRoundedRect(px + 4, py + 30, TILE - 8, 14, 4);
      g.fillStyle(C.plank, alpha);
      g.fillRoundedRect(px + 6, py + 31, TILE - 12, 10, 3);
    }
    if (tw.kind === 'arrow') {
      g.fillStyle(lv >= 3 ? 0x7a4f2a : 0x9c6b3f, alpha);
      g.fillRect(px + 12, py + 16, 24, 26);
      g.fillStyle(lv === 1 ? 0xd96c4a : lv === 2 ? 0x2a9d8f : 0x3d5a80, alpha);
      g.fillTriangle(px + 8, py + 18, px + TILE / 2, py + 4, px + 40, py + 18);
      if (lv >= 2) {
        g.fillStyle(0xffd166, alpha);
        g.fillRect(px + TILE / 2 - 1, py - 2, 2, 8);
        g.fillTriangle(px + TILE / 2 + 1, py - 2, px + TILE / 2 + 9, py + 1, px + TILE / 2 + 1, py + 4);
      }
    } else if (tw.kind === 'frost') {
      g.fillStyle(0xe8f4ff, alpha);
      g.fillRect(px + 17, py + 18, 14, 24);
      g.fillStyle(lv === 1 ? 0x7cc6f2 : lv === 2 ? 0x4aa8e8 : 0x8a7cf2, alpha);
      g.fillCircle(px + TILE / 2, py + 15, 9 + lv);
      g.fillStyle(0xffffff, 0.9 * alpha);
      g.fillCircle(px + TILE / 2 - 3, py + 12, 3);
    } else if (tw.kind === 'vine') {
      // 길 위의 가시 덩굴 고리
      const cx = px + TILE / 2;
      const cy = py + TILE / 2;
      g.lineStyle(5, lv >= 3 ? 0x2e6b35 : 0x4f8f3a, alpha);
      g.strokeCircle(cx, cy, 13 + lv);
      g.fillStyle(0x6b3e26, alpha);
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        const r = 13 + lv;
        g.fillTriangle(
          cx + Math.cos(a - 0.15) * r,
          cy + Math.sin(a - 0.15) * r,
          cx + Math.cos(a) * (r + 7),
          cy + Math.sin(a) * (r + 7),
          cx + Math.cos(a + 0.15) * r,
          cy + Math.sin(a + 0.15) * r,
        );
      }
      g.fillStyle(0xe76f8f, alpha);
      g.fillCircle(cx + 9, cy - 9, 3 + lv * 0.5);
    } else if (tw.kind === 'catapult') {
      g.fillStyle(0x7a5230, alpha);
      g.fillRect(px + 8, py + 34, 32, 7);
      g.fillStyle(0x4e342e, alpha);
      g.fillCircle(px + 12, py + 42, 4);
      g.fillCircle(px + 36, py + 42, 4);
      g.fillStyle(0x9c6b3f, alpha);
      g.fillTriangle(px + 18, py + 34, px + 24, py + 18, px + 30, py + 34);
      g.lineStyle(4, lv >= 2 ? 0x6d4c41 : 0x8d6e63, alpha);
      g.lineBetween(px + 24, py + 22, px + 40, py + 6);
      g.fillStyle(lv === 3 ? 0xb39ddb : 0x9e9e9e, alpha);
      g.fillCircle(px + 40, py + 7, 5);
    } else if (tw.kind === 'drum') {
      g.fillStyle(0x8d5a3b, alpha);
      g.fillRoundedRect(px + 11, py + 18, 26, 22, 6);
      g.fillStyle(lv === 1 ? 0xe9c46a : lv === 2 ? 0xf4a261 : 0xe76f51, alpha);
      g.fillEllipse(px + TILE / 2, py + 18, 26, 10);
      g.lineStyle(2, 0xfff3d6, alpha);
      g.lineBetween(px + 13, py + 22, px + 35, py + 36);
      g.lineBetween(px + 35, py + 22, px + 13, py + 36);
      g.lineStyle(2, 0x5d4037, alpha);
      g.lineBetween(px + 30, py + 6, px + 36, py + 15);
    } else {
      g.fillStyle(lv === 1 ? 0xc7643c : lv === 2 ? 0xa94f2e : 0x8c3b22, alpha);
      g.fillRoundedRect(px + 8, py + 16, 32, 26, 8);
      g.fillStyle(0xffb347, alpha);
      g.fillCircle(px + TILE / 2, py + 30, 6 + lv);
      g.fillStyle(0x6d4c41, alpha);
      g.fillRect(px + 30, py + 6, 6, 12);
    }
    // 단계 표시(작은 별 점)
    for (let k = 0; k < lv; k++) {
      g.fillStyle(0xffd166, alpha);
      g.fillCircle(px + TILE / 2 - (lv - 1) * 5 + k * 10, py + TILE - 3, 3.5);
      g.lineStyle(1, 0xb7791f, alpha);
      g.strokeCircle(px + TILE / 2 - (lv - 1) * 5 + k * 10, py + TILE - 3, 3.5);
    }
  }

  private drawEntities(realDt: number): void {
    const g = this.entG;
    const w = this.world;
    g.clear();
    const t = this.time.now / 1000;
    const pixel = this.pixel;
    if (pixel) this.syncPixelSprites();
    // 황혼빛: 해가 오른쪽 위에 있어 그림자가 왼쪽 아래로 길게
    this.shadowG.clear();
    if (this.art === 'dusk') {
      const sg = this.shadowG;
      sg.fillStyle(0x321446, 0.32);
      const long = (bx: number, by: number, half: number, len: number) =>
        sg.fillPoints([new Phaser.Math.Vector2(bx - half, by), new Phaser.Math.Vector2(bx + half, by), new Phaser.Math.Vector2(bx + half - len, by + len * 0.45), new Phaser.Math.Vector2(bx - half - len, by + len * 0.45)], true);
      for (const tw of w.towers) long(tw.x * TILE + TILE / 2, TOP + (tw.y + 1) * TILE - 4, 14, 34);
      for (const e of w.enemies) if (w.targetable(e)) long(e.x * TILE, TOP + e.y * TILE + 10, ENEMIES[e.kind].radius * TILE * 0.8, ENEMIES[e.kind].boss ? 30 : 18);
    }

    for (const tw of w.towers) {
      if (tw.kind !== 'drum' && w.buffOf(tw) > 0) {
        g.lineStyle(2, 0xffc94d, 0.55 + 0.25 * Math.sin(t * 4));
        g.strokeEllipse(tw.x * TILE + TILE / 2, TOP + tw.y * TILE + TILE - 6, 38, 12);
      }
      if (!pixel) this.drawTower(g, tw);
      if (tw.id === this.selectedTower) {
        const px = tw.x * TILE;
        const py = TOP + tw.y * TILE;
        g.lineStyle(2, 0x4a3f35, 0.7);
        g.strokeCircle(px + TILE / 2, py + TILE / 2, w.towerRange(tw) * TILE);
        const minR = w.stats(tw).minRange;
        if (minR) {
          g.fillStyle(0xe76f51, 0.12);
          g.fillCircle(px + TILE / 2, py + TILE / 2, minR * TILE);
        }
        if (tw.level < MAX_LEVEL) {
          g.lineStyle(2, 0xe0a030, 0.5);
          g.strokeCircle(px + TILE / 2, py + TILE / 2, w.rangeAt(tw.kind, tw.level + 1, tw) * TILE);
        }
        g.lineStyle(2, 0xffd166, 1);
        g.strokeRect(px + 2, py + 2, TILE - 4, TILE - 4);
      }
    }

    for (const e of w.enemies) {
      if (w.burrowed(e)) {
        // 땅속: 흙더미만 보인다
        g.fillStyle(0x8d6e63, 1);
        g.fillEllipse(e.x * TILE, TOP + e.y * TILE + 6, 26, 12);
        g.fillStyle(0x6d4c41, 1);
        g.fillCircle(e.x * TILE - 6, TOP + e.y * TILE + 3, 3);
        g.fillCircle(e.x * TILE + 5, TOP + e.y * TILE + 4, 2.5);
        continue;
      }
      if (!w.targetable(e)) continue; // 동굴 안
      if (!pixel) this.drawEnemy(g, e.kind, e.x * TILE, TOP + e.y * TILE, t + e.id);
      const def = ENEMIES[e.kind];
      const r = def.radius * TILE;
      const bw = Math.max(24, r * 2);
      if (pixel) {
        // 픽셀 체력 막대: 3픽셀 단위, 검은 테두리
        const bx = Math.round((e.x * TILE - bw / 2) / 3) * 3;
        const by = Math.round((this.enemyTop(e) - 9) / 3) * 3;
        const fill = Math.round(((bw - 6) * Math.max(0, e.hp)) / e.maxHp / 3) * 3;
        g.fillStyle(0x2a1d17, 1);
        g.fillRect(bx, by, bw, 9);
        g.fillStyle(0x5a2a2a, 1);
        g.fillRect(bx + 3, by + 3, bw - 6, 3);
        g.fillStyle(def.boss ? 0xff6b4a : 0x7ee05a, 1);
        g.fillRect(bx + 3, by + 3, fill, 3);
        continue;
      }
      g.fillStyle(0x000000, 0.2);
      g.fillRect(e.x * TILE - bw / 2, TOP + e.y * TILE - r - 9, bw, 4);
      g.fillStyle(def.boss ? 0xe76f51 : 0x6cc26c, 1);
      g.fillRect(e.x * TILE - bw / 2, TOP + e.y * TILE - r - 9, (bw * Math.max(0, e.hp)) / e.maxHp, 4);
      if (e.slowUntil > w.time) {
        g.lineStyle(2, 0x7cc6f2, 0.9);
        g.strokeCircle(e.x * TILE, TOP + e.y * TILE, r + 3);
      }
    }

    for (const p of w.projectiles) {
      if (pixel) {
        // 픽셀 투사체: 3픽셀 격자에 맞춘 사각형
        const px = Math.round((p.x * TILE) / 3) * 3;
        const py = Math.round((TOP + p.y * TILE) / 3) * 3;
        if (p.kind === 'arrow') {
          g.fillStyle(0x2a1d17, 1);
          g.fillRect(px - 3, py - 3, 9, 6);
          g.fillStyle(0xe8d3a8, 1);
          g.fillRect(px - 3, py, 6, 3);
        } else {
          g.fillStyle(0x2a1d17, 1);
          g.fillRect(px - 6, py - 6, 12, 12);
          g.fillStyle(0xff8c42, 1);
          g.fillRect(px - 3, py - 3, 6, 6);
        }
        continue;
      }
      if (p.kind === 'arrow') {
        g.fillStyle(0x5d4037, 1);
        g.fillCircle(p.x * TILE, TOP + p.y * TILE, 3);
      } else if (p.kind === 'stone') {
        g.fillStyle(0x8d8d8d, 1);
        g.fillCircle(p.x * TILE, TOP + p.y * TILE, 7);
        g.fillStyle(0xbdbdbd, 1);
        g.fillCircle(p.x * TILE - 2, TOP + p.y * TILE - 2, 3);
      } else {
        g.fillStyle(0xff8c42, 1);
        g.fillCircle(p.x * TILE, TOP + p.y * TILE, 6);
      }
    }

    this.effects = this.effects.filter((ef) => (ef.life -= realDt) > 0);
    for (const ef of this.effects) {
      const k = ef.life / ef.max;
      if (ef.kind === 'poof') {
        const tt = ef.max - ef.life;
        for (const b of ef.bits ?? []) {
          const bx = Math.round((ef.x * TILE + b.vx * tt) / 3) * 3;
          const by = Math.round((TOP + ef.y * TILE + b.vy * tt + 160 * tt * tt) / 3) * 3;
          g.fillStyle(0x1c1428, k).fillRect(bx - 1, by - 1, b.size + 2, b.size + 2);
          g.fillStyle(ef.color ?? 0xffffff, k).fillRect(bx, by, b.size, b.size);
        }
        continue;
      }
      if (ef.kind === 'explosion') {
        g.fillStyle(0xffb347, 0.5 * k);
        g.fillCircle(ef.x * TILE, TOP + ef.y * TILE, ef.radius * TILE * (1.2 - k * 0.4));
      } else if (ef.kind === 'bolt' && ef.points) {
        // 지그재그 번개: 점 사이를 몇 번 꺾어 그린다
        const pts = ef.points.map((q) => ({ x: q.x * TILE, y: TOP + q.y * TILE }));
        for (const [w, c] of [[6, 0x6a4ad8], [2, 0xfff8c8]] as const) {
          g.lineStyle(w, c, k);
          g.beginPath();
          g.moveTo(pts[0].x, pts[0].y);
          for (let i = 1; i < pts.length; i++) {
            const a = pts[i - 1];
            const b = pts[i];
            for (let j = 1; j <= 3; j++) {
              const f = j / 3;
              const jx = j < 3 ? (Math.sin(i * 7 + j * 3 + ef.life * 40) * 6) : 0;
              g.lineTo(a.x + (b.x - a.x) * f + jx, a.y + (b.y - a.y) * f - jx * 0.5);
            }
          }
          g.strokePath();
        }
      } else if (ef.kind === 'cloud') {
        g.fillStyle(0x7ad84a, 0.18 * k);
        g.fillCircle(ef.x * TILE, TOP + ef.y * TILE, ef.radius * TILE * (0.7 + (1 - k) * 0.3));
      } else {
        g.lineStyle(3, 0x9ad1ff, 0.8 * k);
        g.strokeCircle(ef.x * TILE, TOP + ef.y * TILE, ef.radius * TILE * (1 - k * 0.6));
      }
    }
    this.floaters = this.floaters.filter((fl) => {
      fl.life -= realDt;
      fl.text.y -= 30 * realDt;
      fl.text.setAlpha(Math.max(0, fl.life / 0.8));
      if (fl.life <= 0) fl.text.destroy();
      return fl.life > 0;
    });

    // 갈림길이 있는 맵: 전투 전에는 적이 갈 길을 점선으로 보여 준다(막힌 갈래는 붉게)
    if (w.phase === 'build' && w.map.routes.length > w.map.nests.length) {
      const open = new Set(w.lanes.map((l) => l.pts.map((q) => `${q.x},${q.y}`).join('|')));
      const strong = this.mode.kind === 'barricade';
      for (const r of w.map.routes) {
        const pts = [w.map.nests[r.nest], ...r.path, w.map.camp].map((q) => ({ x: q.x + 0.5, y: q.y + 0.5 }));
        const isOpen = open.has(pts.map((q) => `${q.x},${q.y}`).join('|'));
        const dash = (this.time.now / 120) % 1;
        for (let i = 1; i < pts.length; i++) {
          for (let k = 0; k < 2; k++) {
            const f = (k + dash) / 2;
            const x = (pts[i - 1].x + (pts[i].x - pts[i - 1].x) * f) * TILE;
            const y = TOP + (pts[i - 1].y + (pts[i].y - pts[i - 1].y) * f) * TILE;
            const al = isOpen ? (strong ? 1 : 0.75) : 0.6;
            const r = isOpen ? 4 : 3;
            g.fillStyle(0x2a1e2e, al).fillCircle(x, y, r + 1.5);
            g.fillStyle(isOpen ? 0xffe07a : 0xff6a6a, al).fillCircle(x, y, r);
          }
        }
      }
    }
    // 바리케이드 모드: 막을 수 있는 길 칸
    if (this.mode.kind === 'barricade' && this.hover && w.isPath(this.hover)) {
      g.lineStyle(2, 0xffe07a, 0.9).strokeRect(this.hover.x * TILE + 2, TOP + this.hover.y * TILE + 2, TILE - 4, TILE - 4);
    }

    // 타워 모드: 지을 수 있는 칸을 옅게 표시
    if (this.mode.kind === 'tower') {
      const kind = this.mode.tower;
      for (let y = 0; y < ROWS; y++) {
        for (let x = 0; x < COLS; x++) {
          const r = w.checkTower(kind, { x, y });
          // 골드만 부족한 칸도 지을 수 있는 자리로 보여 준다
          if (r.ok || r.reason === '골드가 부족해요') {
            g.fillStyle(0xffffff, w.terrainAt({ x, y }) === 'hill' ? 0.32 : 0.2);
            g.fillRoundedRect(x * TILE + 3, TOP + y * TILE + 3, TILE - 6, TILE - 6, 8);
          }
        }
      }
    }

    // 배치 미리보기
    if (this.hover && this.mode.kind === 'tower') {
      const h = this.hover;
      const px = h.x * TILE;
      const py = TOP + h.y * TILE;
      const kind = this.mode.tower;
      const ok = w.checkTower(kind, h).ok;
      g.fillStyle(ok ? C.ok : C.bad, 0.3);
      g.fillRoundedRect(px, py, TILE, TILE, 8);
      if (ok && !pixel) this.drawTower(g, { kind, level: 1, x: h.x, y: h.y }, 0.55);
      if (pixel && this.previewSprite) {
        this.previewSprite
          .setTexture(this.towerKey(kind, 1))
          .setPosition(MAP_X + px + TILE / 2, py + TILE)
          .setVisible(ok);
      }
      g.lineStyle(2, ok ? 0x2e7d32 : 0xb23a1f, 0.6);
      g.strokeCircle(px + TILE / 2, py + TILE / 2, w.rangeAt(kind, 1, h) * TILE);
      const minR = TOWERS[kind].levels[0].minRange;
      if (minR) {
        g.fillStyle(0xe76f51, 0.15);
        g.fillCircle(px + TILE / 2, py + TILE / 2, minR * TILE);
      }
    }
  }

  private drawEnemy(g: Phaser.GameObjects.Graphics, kind: EnemyKind, x: number, y: number, t: number): void {
    const def = ENEMIES[kind];
    const r = def.radius * TILE;
    const bob = Math.sin(t * 8) * 1.5;
    const look = def.look ?? kind;
    if (def.healAura) {
      g.lineStyle(2, 0x9be7a0, 0.35 + 0.2 * Math.sin(t * 3));
      g.strokeCircle(x, y, def.healAura.radius * TILE);
    }
    switch (look) {
      case 'blob': {
        const c = def.color ?? 0x9e9e9e;
        g.fillStyle(c, 0.3);
        g.fillCircle(x, y + bob, r * 1.3);
        g.fillStyle(c, 1);
        g.fillEllipse(x, y + bob, r * 2, r * 1.8);
        g.fillStyle(0xffffff, 0.35);
        g.fillEllipse(x - r * 0.35, y - r * 0.45 + bob, r * 0.7, r * 0.35);
        g.fillStyle(0xffffff, 1);
        g.fillCircle(x - r * 0.35, y - r * 0.1 + bob, r * 0.2);
        g.fillCircle(x + r * 0.35, y - r * 0.1 + bob, r * 0.2);
        g.fillStyle(0x263238, 1);
        g.fillCircle(x - r * 0.3, y - r * 0.08 + bob, r * 0.09);
        g.fillCircle(x + r * 0.4, y - r * 0.08 + bob, r * 0.09);
        break;
      }
      case 'hedgehog':
        g.fillStyle(0x6d4c41, 1);
        for (let k = 0; k < 9; k++) {
          const a = Math.PI + (k / 8) * Math.PI;
          g.fillTriangle(x + Math.cos(a - 0.2) * r * 0.8, y + Math.sin(a - 0.2) * r * 0.8 + bob, x + Math.cos(a) * r * 1.35, y + Math.sin(a) * r * 1.35 + bob, x + Math.cos(a + 0.2) * r * 0.8, y + Math.sin(a + 0.2) * r * 0.8 + bob);
        }
        g.fillStyle(0x8d6e63, 1);
        g.fillEllipse(x, y + bob, r * 2, r * 1.5);
        g.fillStyle(0xf3d9c0, 1);
        g.fillCircle(x + r * 0.75, y + r * 0.1 + bob, r * 0.4);
        g.fillStyle(0x3e2723, 1);
        g.fillCircle(x + r * 1.05, y + r * 0.1 + bob, r * 0.1);
        g.fillCircle(x + r * 0.7, y - r * 0.05 + bob, r * 0.08);
        break;
      case 'jelly':
      case 'jellet': {
        const wob = Math.sin(t * 6) * r * 0.08;
        g.fillStyle(0x7ed6c8, 0.85);
        g.fillEllipse(x, y + r * 0.1 + bob, r * 2 + wob, r * 1.7 - wob);
        g.fillStyle(0xffffff, 0.6);
        g.fillEllipse(x - r * 0.35, y - r * 0.3 + bob, r * 0.6, r * 0.3);
        g.fillStyle(0x24534d, 1);
        g.fillCircle(x - r * 0.3, y + bob, r * 0.12);
        g.fillCircle(x + r * 0.3, y + bob, r * 0.12);
        break;
      }
      case 'digger':
        g.fillStyle(0x5d4037, 1);
        g.fillEllipse(x, y + bob, r * 2, r * 1.6);
        g.fillStyle(0xf8bbd0, 1);
        g.fillCircle(x + r * 0.85, y + bob, r * 0.22);
        g.fillStyle(0xd7ccc8, 1);
        g.fillEllipse(x + r * 0.55, y + r * 0.55 + bob, r * 0.6, r * 0.3);
        g.fillStyle(0x212121, 1);
        g.fillCircle(x + r * 0.45, y - r * 0.3 + bob, r * 0.1);
        break;
      case 'fairy': {
        const flap = Math.abs(Math.sin(t * 14));
        g.fillStyle(0xe1f5fe, 0.9);
        g.fillEllipse(x - r * 0.75, y - r * 0.4 + bob, r * 1.1, r * (0.5 + 0.6 * flap));
        g.fillEllipse(x + r * 0.75, y - r * 0.4 + bob, r * 1.1, r * (0.5 + 0.6 * flap));
        g.fillStyle(0xa5d6a7, 1);
        g.fillCircle(x, y + bob, r * 0.7);
        g.fillStyle(0xfff59d, 1);
        g.fillCircle(x, y - r * 0.85 + bob, r * 0.25);
        break;
      }
      case 'bat': {
        const flap = Math.sin(t * 16);
        g.fillStyle(0x4a3f6b, 1);
        g.fillTriangle(x, y + bob, x - r * 1.6, y - r * (0.4 + 0.6 * flap) + bob, x - r * 0.6, y + r * 0.5 + bob);
        g.fillTriangle(x, y + bob, x + r * 1.6, y - r * (0.4 + 0.6 * flap) + bob, x + r * 0.6, y + r * 0.5 + bob);
        g.fillStyle(0x5e5287, 1);
        g.fillCircle(x, y + bob, r * 0.7);
        g.fillStyle(0xff5252, 1);
        g.fillCircle(x - r * 0.25, y - r * 0.1 + bob, r * 0.12);
        g.fillCircle(x + r * 0.25, y - r * 0.1 + bob, r * 0.12);
        break;
      }
      case 'mushroom':
        g.fillStyle(0xfff3e0, 1);
        g.fillRect(x - r * 0.45, y - r * 0.1 + bob, r * 0.9, r * 0.9);
        g.fillStyle(0xe63946, 1);
        g.fillEllipse(x, y - r * 0.25 + bob, r * 2, r * 1.3);
        g.fillStyle(0xffffff, 1);
        g.fillCircle(x - r * 0.4, y - r * 0.4 + bob, r * 0.2);
        g.fillCircle(x + r * 0.35, y - r * 0.3 + bob, r * 0.16);
        break;
      case 'squirrel':
        g.fillStyle(0xd9822b, 1);
        g.fillCircle(x - r * 0.9, y - r * 0.5 + bob, r * 0.7);
        g.fillStyle(0xf4a259, 1);
        g.fillCircle(x, y + bob, r);
        g.fillStyle(0x3d2b1f, 1);
        g.fillCircle(x + r * 0.35, y - r * 0.2 + bob, r * 0.15);
        break;
      case 'turtle':
        g.fillStyle(0x8bc34a, 1);
        g.fillCircle(x + r * 0.9, y + bob, r * 0.35);
        g.fillStyle(0x5f8d3a, 1);
        g.fillEllipse(x, y + bob, r * 2, r * 1.5);
        g.fillStyle(0x7fae55, 1);
        g.fillCircle(x, y + bob, r * 0.45);
        break;
      case 'giant':
        g.fillStyle(0x9e9e9e, 1);
        g.fillRoundedRect(x - r, y - r + bob, r * 2, r * 2, r * 0.5);
        g.fillStyle(0x7cb342, 1);
        g.fillEllipse(x, y - r * 0.9 + bob, r * 1.4, r * 0.5);
        g.fillStyle(0x424242, 1);
        g.fillCircle(x - r * 0.35, y - r * 0.2 + bob, r * 0.15);
        g.fillCircle(x + r * 0.35, y - r * 0.2 + bob, r * 0.15);
        break;
      case 'shadow':
        g.fillStyle(0x9575cd, 0.35);
        g.fillCircle(x, y + bob, r * 1.4);
        g.fillStyle(0x7e57c2, 1);
        g.fillCircle(x, y + bob, r);
        g.fillStyle(0xfff59d, 1);
        g.fillCircle(x - r * 0.35, y - r * 0.15 + bob, r * 0.2);
        g.fillCircle(x + r * 0.35, y - r * 0.15 + bob, r * 0.2);
        break;
      case 'toad':
        g.fillStyle(0x6b8e23, 1);
        g.fillEllipse(x, y + r * 0.2 + bob, r * 2.1, r * 1.5);
        g.fillStyle(0x9acd32, 1);
        g.fillCircle(x - r * 0.5, y - r * 0.45 + bob, r * 0.38);
        g.fillCircle(x + r * 0.5, y - r * 0.45 + bob, r * 0.38);
        g.fillStyle(0x2f3b12, 1);
        g.fillCircle(x - r * 0.5, y - r * 0.45 + bob, r * 0.16);
        g.fillCircle(x + r * 0.5, y - r * 0.45 + bob, r * 0.16);
        g.fillStyle(0xffd166, 1);
        g.fillTriangle(x - r * 0.4, y - r * 0.75 + bob, x, y - r * 1.15 + bob, x + r * 0.4, y - r * 0.75 + bob);
        break;
      case 'wolf':
        g.fillStyle(0xb0bec5, 1);
        g.fillEllipse(x, y + bob, r * 2.1, r * 1.3);
        g.fillStyle(0xeceff1, 1);
        g.fillCircle(x + r * 0.85, y - r * 0.3 + bob, r * 0.55);
        g.fillStyle(0x90a4ae, 1);
        g.fillTriangle(x + r * 0.6, y - r * 0.7 + bob, x + r * 0.75, y - r * 1.2 + bob, x + r * 0.95, y - r * 0.75 + bob);
        g.fillTriangle(x + r * 0.95, y - r * 0.7 + bob, x + r * 1.15, y - r * 1.15 + bob, x + r * 1.25, y - r * 0.6 + bob);
        g.fillStyle(0x4fc3f7, 1);
        g.fillCircle(x + r * 0.95, y - r * 0.35 + bob, r * 0.12);
        g.fillStyle(0xeceff1, 1);
        g.fillEllipse(x - r * 1.05, y - r * 0.2 + bob, r * 0.8, r * 0.4);
        break;
      case 'snowking':
        g.fillStyle(0xffffff, 1);
        g.fillCircle(x, y + r * 0.35 + bob, r * 0.9);
        g.fillCircle(x, y - r * 0.55 + bob, r * 0.6);
        g.lineStyle(2, 0xb0c4d4, 1);
        g.strokeCircle(x, y + r * 0.35 + bob, r * 0.9);
        g.strokeCircle(x, y - r * 0.55 + bob, r * 0.6);
        g.fillStyle(0xffd166, 1);
        g.fillTriangle(x - r * 0.45, y - r * 1.05 + bob, x - r * 0.3, y - r * 1.45 + bob, x - r * 0.1, y - r * 1.05 + bob);
        g.fillTriangle(x - r * 0.15, y - r * 1.05 + bob, x, y - r * 1.55 + bob, x + r * 0.15, y - r * 1.05 + bob);
        g.fillTriangle(x + r * 0.1, y - r * 1.05 + bob, x + r * 0.3, y - r * 1.45 + bob, x + r * 0.45, y - r * 1.05 + bob);
        g.fillStyle(0x37474f, 1);
        g.fillCircle(x - r * 0.2, y - r * 0.6 + bob, r * 0.08);
        g.fillCircle(x + r * 0.2, y - r * 0.6 + bob, r * 0.08);
        g.fillStyle(0xff8a65, 1);
        g.fillTriangle(x, y - r * 0.5 + bob, x + r * 0.35, y - r * 0.42 + bob, x, y - r * 0.38 + bob);
        break;
      case 'mole':
        g.fillStyle(0x6d4c41, 1);
        g.fillEllipse(x, y + bob, r * 2, r * 1.6);
        g.fillStyle(0xf8bbd0, 1);
        g.fillCircle(x + r * 0.85, y + bob, r * 0.22);
        g.fillStyle(0x212121, 1);
        g.fillCircle(x + r * 0.45, y - r * 0.3 + bob, r * 0.09);
        g.fillStyle(0xffd54f, 1);
        g.fillRect(x - r * 0.5, y - r * 0.95 + bob, r * 0.9, r * 0.25);
        g.fillStyle(0xfff59d, 1);
        g.fillCircle(x - r * 0.05, y - r * 0.82 + bob, r * 0.14);
        break;
      case 'bear':
        g.fillStyle(0x8d5a3b, 1);
        g.fillCircle(x - r * 0.65, y - r * 0.7 + bob, r * 0.3);
        g.fillCircle(x + r * 0.65, y - r * 0.7 + bob, r * 0.3);
        g.fillCircle(x, y + bob, r);
        g.fillStyle(0xd7b48a, 1);
        g.fillEllipse(x, y + r * 0.3 + bob, r * 0.9, r * 0.6);
        g.fillStyle(0x3e2723, 1);
        g.fillCircle(x - r * 0.35, y - r * 0.2 + bob, r * 0.1);
        g.fillCircle(x + r * 0.35, y - r * 0.2 + bob, r * 0.1);
        g.fillCircle(x, y + r * 0.2 + bob, r * 0.12);
        g.fillStyle(0xe07a3f, 1);
        g.fillEllipse(x + r * 0.5, y - r * 0.85 + bob, r * 0.45, r * 0.25);
        break;
      case 'golem':
        g.fillStyle(0x7e8bbf, 1);
        g.fillRoundedRect(x - r, y - r * 0.8 + bob, r * 2, r * 1.8, r * 0.4);
        g.fillStyle(0x7fe3f5, 1);
        g.fillTriangle(x - r * 0.6, y - r * 0.8 + bob, x - r * 0.35, y - r * 1.4 + bob, x - r * 0.1, y - r * 0.8 + bob);
        g.fillStyle(0xd59cf5, 1);
        g.fillTriangle(x + r * 0.1, y - r * 0.8 + bob, x + r * 0.4, y - r * 1.5 + bob, x + r * 0.7, y - r * 0.8 + bob);
        g.fillStyle(0xfff59d, 1);
        g.fillCircle(x - r * 0.35, y - r * 0.1 + bob, r * 0.14);
        g.fillCircle(x + r * 0.35, y - r * 0.1 + bob, r * 0.14);
        break;
      case 'gatekeeper':
        g.fillStyle(0xfff3b0, 0.3);
        g.fillCircle(x, y + bob, r * 1.5);
        g.fillStyle(0x3949ab, 1);
        g.fillRoundedRect(x - r * 0.9, y - r + bob, r * 1.8, r * 2, { tl: r * 0.9, tr: r * 0.9, bl: r * 0.2, br: r * 0.2 });
        g.fillStyle(0xffd166, 1);
        g.fillCircle(x, y - r * 0.2 + bob, r * 0.45);
        g.fillStyle(0x3949ab, 1);
        g.fillCircle(x, y - r * 0.2 + bob, r * 0.2);
        g.fillStyle(0xfff59d, 1);
        g.fillTriangle(x - r * 0.12, y - r * 1.25 + bob, x, y - r * 1.6 + bob, x + r * 0.12, y - r * 1.25 + bob);
        break;
      case 'queen':
        g.fillStyle(0x2e7d32, 0.35);
        g.fillCircle(x, y + bob, r * 1.45);
        g.fillStyle(0x4e342e, 1);
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2 + t * 0.5;
          g.fillTriangle(
            x + Math.cos(a) * r * 0.8,
            y + Math.sin(a) * r * 0.8 + bob,
            x + Math.cos(a + 0.25) * r * 1.25,
            y + Math.sin(a + 0.25) * r * 1.25 + bob,
            x + Math.cos(a + 0.5) * r * 0.8,
            y + Math.sin(a + 0.5) * r * 0.8 + bob,
          );
        }
        g.fillStyle(0x66bb6a, 1);
        g.fillCircle(x, y + bob, r * 0.85);
        g.fillStyle(0xf48fb1, 1);
        g.fillCircle(x, y - r * 0.7 + bob, r * 0.28);
        g.fillStyle(0xfff59d, 1);
        g.fillCircle(x - r * 0.3, y - r * 0.05 + bob, r * 0.14);
        g.fillCircle(x + r * 0.3, y - r * 0.05 + bob, r * 0.14);
        break;
    }
    // 다른 모양을 빌린 보스는 왕관으로 구분한다
    if (def.boss && def.look) {
      const cy = y - r * 1.05 + bob;
      g.fillStyle(0xffd166, 1);
      g.fillRect(x - r * 0.4, cy, r * 0.8, r * 0.22);
      g.fillTriangle(x - r * 0.4, cy, x - r * 0.3, cy - r * 0.3, x - r * 0.15, cy);
      g.fillTriangle(x - r * 0.12, cy, x, cy - r * 0.38, x + r * 0.12, cy);
      g.fillTriangle(x + r * 0.15, cy, x + r * 0.3, cy - r * 0.3, x + r * 0.4, cy);
      g.fillStyle(0xe76f51, 1);
      g.fillCircle(x, cy + r * 0.1, r * 0.06);
    }
    if (def.armor) {
      // 방어하는 적: 작은 방패 표시
      g.fillStyle(0xb0bec5, 1);
      g.fillRoundedRect(x - r - 4, y - r * 0.2 + bob, 8, 10, 3);
      g.lineStyle(1, 0x607d8b, 1);
      g.strokeRoundedRect(x - r - 4, y - r * 0.2 + bob, 8, 10, 3);
    }
  }

  // ---------- UI (즉시 모드) ----------

  private label(
    x: number,
    y: number,
    s: string,
    opt: { size?: number; color?: string; ox?: number; oy?: number; depth?: number; wrap?: number; align?: 'left' | 'center'; alpha?: number } = {},
  ): Phaser.GameObjects.Text {
    let t = this.texts[this.ti];
    if (!t) {
      t = this.add.text(0, 0, '', { ...pf(11), color: UI.bone, lineSpacing: 3 });
      this.texts.push(t);
    }
    this.ti++;
    const f = pf(opt.size ?? 11);
    if (t.style.fontSize !== f.fontSize || t.style.fontFamily !== f.fontFamily) t.setFontFamily(f.fontFamily).setFontSize(f.fontSize);
    t.setColor(opt.color ?? UI.bone)
      .setWordWrapWidth(opt.wrap ?? 0)
      .setAlign(opt.align ?? 'left')
      .setOrigin(opt.ox ?? 0, opt.oy ?? 0)
      .setDepth(opt.depth ?? 3)
      .setAlpha(opt.alpha ?? 1)
      .setPosition(Math.round(x), Math.round(y))
      .setVisible(true);
    if (t.text !== s) t.setText(s);
    return t;
  }

  private icon(x: number, y: number, key: string, opt: { scale?: number; depth?: number; alpha?: number; tint?: number; ox?: number; oy?: number } = {}): void {
    if (!this.textures.exists(key)) return;
    let im = this.imgs[this.ii];
    if (!im) {
      im = this.add.image(0, 0, key);
      this.imgs.push(im);
    }
    this.ii++;
    im.setTexture(key)
      .setScale(opt.scale ?? 2)
      .setOrigin(opt.ox ?? 0.5, opt.oy ?? 0.5)
      .setDepth(opt.depth ?? 3)
      .setAlpha(opt.alpha ?? 1)
      .setPosition(Math.round(x), Math.round(y))
      .setVisible(true);
    if (opt.tint !== undefined) im.setTint(opt.tint);
    else im.clearTint();
  }

  private hit(x: number, y: number, w: number, h: number, fn: () => void): void {
    this.hits.push({ x, y, w, h, fn });
  }

  /** 청동 테두리 판(검은 바깥선 → 청동 → 검은 안선 → 바탕) */
  private frame(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, fill: number = UI.panel, border: number = UI.bronze): void {
    g.fillStyle(UI.frameDark, 1).fillRect(x, y, w, h);
    g.fillStyle(border, 1).fillRect(x + 2, y + 2, w - 4, h - 4);
    g.fillStyle(UI.frameDark, 1).fillRect(x + 4, y + 4, w - 8, h - 8);
    g.fillStyle(fill, 1).fillRect(x + 5, y + 5, w - 10, h - 10);
    // 모서리: 금 마름모 장식(고딕 장식 못)
    for (const [cx, cy] of [
      [x + 4, y + 4],
      [x + w - 4, y + 4],
      [x + 4, y + h - 4],
      [x + w - 4, y + h - 4],
    ]) {
      g.fillStyle(UI.frameDark, 1).fillTriangle(cx - 6, cy, cx, cy - 6, cx + 6, cy).fillTriangle(cx - 6, cy, cx, cy + 6, cx + 6, cy);
      g.fillStyle(UI.bronzeLight, 1).fillTriangle(cx - 4, cy, cx, cy - 4, cx + 4, cy).fillTriangle(cx - 4, cy, cx, cy + 4, cx + 4, cy);
    }
    // 위 가운데 작은 뾰족 장식
    if (w > 120) {
      const mx = x + w / 2;
      g.fillStyle(UI.frameDark, 1).fillTriangle(mx - 9, y + 3, mx, y - 6, mx + 9, y + 3);
      g.fillStyle(UI.bronzeLight, 1).fillTriangle(mx - 6, y + 2, mx, y - 3, mx + 6, y + 2);
    }
  }

  private button(
    g: Phaser.GameObjects.Graphics,
    x: number,
    y: number,
    w: number,
    h: number,
    text: string,
    fn: (() => void) | null,
    opt: { state?: 'normal' | 'on' | 'off' | 'danger'; size?: number; depth?: number } = {},
  ): void {
    const state = opt.state ?? 'normal';
    const fill = state === 'danger' ? UI.blood : state === 'on' ? UI.panel2 : state === 'off' ? UI.inset : UI.panel;
    const border = state === 'danger' ? UI.bloodLight : state === 'on' ? UI.bronzeLight : state === 'off' ? 0x3a2e24 : UI.bronze;
    g.fillStyle(UI.frameDark, 1).fillRect(x, y, w, h);
    g.fillStyle(border, 1).fillRect(x + 2, y + 2, w - 4, h - 4);
    g.fillStyle(fill, 1).fillRect(x + 4, y + 4, w - 8, h - 8);
    g.fillStyle(0xffffff, state === 'off' ? 0 : 0.06).fillRect(x + 4, y + 4, w - 8, 2);
    this.label(x + w / 2, y + h / 2, text, { size: opt.size ?? 11, color: state === 'off' ? UI.faint : UI.bone, ox: 0.5, oy: 0.5, depth: opt.depth ?? 3, align: 'center' });
    if (fn && state !== 'off') this.hit(x, y, w, h, fn);
  }

  private drawUi(dt: number): void {
    const g = this.uiG;
    this.modalG.clear();
    g.clear();
    this.ti = 0;
    this.ii = 0;
    this.hits = [];

    this.drawMapFrame(g);
    this.drawTopBar(g);
    this.drawParty(g);
    this.drawEnemyInfo(g);
    this.drawBottomBar(g);
    this.drawTowerPopup(g);
    this.drawToasts(g, dt);
    this.drawBanner(g, dt);
    this.drawIntro();
    this.drawLoadout();
    this.drawEndModal();
    this.drawMenu();

    for (let i = this.ti; i < this.texts.length; i++) this.texts[i].setVisible(false);
    for (let i = this.ii; i < this.imgs.length; i++) this.imgs[i].setVisible(false);
  }

  /** 맵 둘레 테두리(맵 그림 위에 겹쳐 가장자리를 정리한다) */
  private drawMapFrame(g: Phaser.GameObjects.Graphics): void {
    g.lineStyle(4, UI.frameDark, 1).strokeRect(MAP_X, TOP, MAP_W, MAP_H);
    g.lineStyle(2, UI.bronze, 1).strokeRect(MAP_X - 3, TOP - 3, MAP_W + 6, MAP_H + 6);
  }

  private drawTopBar(g: Phaser.GameObjects.Graphics): void {
    const w = this.world;
    g.fillStyle(UI.panel, 1).fillRect(0, 0, WIDTH, TOP - 4);
    g.fillStyle(UI.frameDark, 1).fillRect(0, TOP - 6, WIDTH, 3);
    g.fillStyle(UI.bronze, 1).fillRect(0, TOP - 4, WIDTH, 1);
    this.label(16, (TOP - 4) / 2, w.chapter.title, { size: 14, color: UI.goldText, oy: 0.5 });

    // 가운데: 체력 · 골드 · 라운드
    const cy = (TOP - 4) / 2;
    let x = 470;
    this.icon(x, cy, 'icon-heart', { scale: 2 });
    this.label(x + 14, cy, `${w.campHp}`, { size: 14, color: w.campHp <= 5 ? UI.red : UI.bone, oy: 0.5 });
    x += 80;
    this.icon(x, cy, 'icon-coin', { scale: 2 });
    this.label(x + 14, cy, `${w.gold}`, { size: 14, color: UI.goldText, oy: 0.5 });
    x += 90;
    this.icon(x, cy, 'icon-flag', { scale: 2 });
    const boss = w.chapter.bosses.some((b) => b.round === w.round);
    const roundText = w.round === 0 ? `출발 전 · ${w.finalRound}라운드` : `${w.round} / ${w.finalRound} 라운드`;
    this.label(x + 14, cy, roundText, { size: 14, color: UI.bone, oy: 0.5 });
    if (boss && w.phase === 'wave') this.label(x + 140, cy, '보스', { size: 14, color: UI.red, oy: 0.5 });

    // 오른쪽: 배속 · 정지 · 메뉴
    const by = 6;
    this.button(g, WIDTH - 266, by, 80, 26, `배속 x${this.speed}`, () => this.cycleSpeed(), { state: this.speed > 1 ? 'on' : 'normal' });
    this.button(g, WIDTH - 180, by, 80, 26, this.paused ? '계속' : '일시정지', () => (this.paused = !this.paused), { state: this.paused ? 'on' : 'normal' });
    this.button(g, WIDTH - 94, by, 80, 26, '메뉴', () => (this.menuOpen = true));
  }

  /** 왼쪽 기둥: 일행 초상 */
  private drawParty(g: Phaser.GameObjects.Graphics): void {
    const w = this.world;
    this.frame(g, 0, TOP, MAP_X - 6, MAP_H);
    this.label(16, TOP + 14, w.chapter.loadout ? '들고 온 타워' : '일행', { size: 14, color: UI.goldText });
    const rows: { name: string; sub: string; icon: string; ok: boolean }[] = w.chapter.loadout ? [] : [{ name: '나 (견습 종지기)', sub: '아처 타워', icon: this.towerKey('arrow', 1), ok: true }];
    if (w.chapter.loadout) {
      // 들고 온 타워
      for (const k of w.loadout ?? []) rows.push({ name: TOWERS[k].name, sub: '들고 온 타워', icon: this.towerKey(k, 1), ok: true });
    } else for (const c of w.chapter.companions) {
      const ok = w.has(c.id);
      const icon = 'tower' in c.unlock ? this.towerKey(c.unlock.tower, 1) : 'px-raft';
      rows.push({ name: ok ? c.name : '???', sub: ok ? c.short : `${c.afterRound}라운드 뒤 합류`, icon, ok });
    }
    // 일행이 많으면(최대 8명) 줄 간격을 줄여 '이번 목표' 칸과 겹치지 않게 한다
    const room = MAP_BOTTOM - 164 - (TOP + 42);
    const step = Math.min(58, Math.floor(room / rows.length));
    const box = step - 10;
    const iconScale = this.towerIconScale() * Math.min(1, box / 48);
    rows.forEach((r, i) => {
      const y = TOP + 42 + i * step;
      g.fillStyle(UI.frameDark, 1).fillRect(12, y, box - 4, box);
      g.fillStyle(r.ok ? UI.panel2 : UI.inset, 1).fillRect(14, y + 2, box - 8, box - 4);
      const cx = 12 + (box - 4) / 2;
      if (r.ok) this.icon(cx, y + box - 4, r.icon, { scale: iconScale, ox: 0.5, oy: 1 });
      else this.icon(cx, y + box / 2, 'icon-lock', { scale: box >= 44 ? 2 : 1.5 });
      const tx = 12 + box + 4;
      this.label(tx, y + (box >= 44 ? 8 : 3), r.name, { color: r.ok ? UI.bone : UI.faint });
      this.label(tx, y + (box >= 44 ? 26 : 19), r.sub, { color: r.ok ? UI.dim : UI.faint, wrap: MAP_X - tx - 10 });
    });

    // 이번 목표 + 지나간 밤(종 모양 칸)
    const gy = MAP_BOTTOM - 150;
    g.fillStyle(UI.bronze, 1).fillRect(12, gy - 10, MAP_X - 30, 1);
    this.label(16, gy, '이번 목표', { size: 14, color: UI.goldText });
    this.label(16, gy + 22, w.chapter.goal, { color: UI.bone, wrap: MAP_X - 34 });
    const done = w.phase === 'won' ? w.finalRound : Math.max(0, w.round - (w.phase === 'wave' ? 1 : 0));
    for (let i = 0; i < w.finalRound; i++) {
      const bx = 16 + i * 18;
      const by = MAP_BOTTOM - 40;
      const boss = w.chapter.bosses.some((b) => b.round === i + 1);
      g.fillStyle(UI.frameDark, 1).fillRect(bx, by, 14, 16);
      g.fillStyle(i < done ? UI.gold : i === done && w.phase === 'wave' ? UI.bloodLight : UI.inset, 1).fillRect(bx + 2, by + 2, 10, 10);
      g.fillRect(bx + 5, by + 12, 4, 3);
      if (boss) g.fillStyle(UI.bloodLight, 1).fillRect(bx + 4, by - 4, 6, 2);
    }
    this.label(16, MAP_BOTTOM - 20, `${done} / ${w.finalRound} 무리를 막았다`, { color: UI.dim });
  }

  /** 오른쪽 기둥: 다음(또는 지금) 라운드의 적, 칸 정보 */
  private drawEnemyInfo(g: Phaser.GameObjects.Graphics): void {
    const w = this.world;
    const x0 = RIGHT_X + 6;
    const cw = WIDTH - x0;
    this.frame(g, x0, TOP, cw, MAP_H);
    const fighting = w.phase === 'wave';
    const r = fighting ? w.round : Math.min(w.round + 1, w.finalRound);
    this.label(x0 + 14, TOP + 14, fighting ? `${r}라운드 전투 중` : `다음: ${r}라운드`, { size: 14, color: UI.goldText });
    if (fighting) this.label(x0 + 14, TOP + 36, `남은 적 ${w.enemies.length}`, { color: UI.red });

    const wave = buildWave(w.chapter, r, w.lanes.length);
    const counts = new Map<EnemyKind, number>();
    for (const s of wave) counts.set(s.kind, (counts.get(s.kind) ?? 0) + 1);
    let y = TOP + 62;
    // 이번(다음) 라운드 사건
    const ev = roundEvent(w.chapter, r);
    if (ev) {
      const box = this.label(x0 + 14, y + 22, ROUND_EVENTS[ev].desc, { color: UI.dim, wrap: cw - 30 });
      const h = 30 + box.height;
      g.fillStyle(UI.blood, 0.35).fillRect(x0 + 10, y - 4, cw - 22, h);
      g.fillStyle(UI.bloodLight, 1).fillRect(x0 + 10, y - 4, 3, h);
      this.label(x0 + 18, y, `사건: ${ROUND_EVENTS[ev].name}`, { size: 14, color: UI.red });
      box.setPosition(x0 + 18, y + 22);
      y += h + 8;
    }
    const rows: { kind: EnemyKind; y: number }[] = [];
    for (const [kind, n] of counts) {
      rows.push({ kind, y });
      const def = ENEMIES[kind];
      g.fillStyle(UI.frameDark, 1).fillRect(x0 + 12, y, 30, 30);
      g.fillStyle(def.boss ? UI.blood : UI.inset, 1).fillRect(x0 + 13, y + 1, 28, 28);
      const ek = this.textures.exists(this.enemyKey(kind, 0)) ? this.enemyKey(kind, 0) : `px-${kind}-0`;
      const unit = this.textures.exists(this.enemyKey(kind, 0)) ? STYLES[this.art ?? 'gothic'].unit : 1;
      if (this.textures.exists(ek)) this.icon(x0 + 27, y + 15, ek, { scale: (def.boss ? 1 : 1.5) / unit });
      else this.icon(x0 + 27, y + 15, 'icon-skull', { scale: 2, tint: def.boss ? 0xff8a7a : 0xcfc4ad });
      this.label(x0 + 48, y + 2, def.name, { color: def.boss ? UI.red : UI.bone, wrap: cw - 64 });
      const traits = enemyTraits(def);
      this.label(x0 + 48, y + 17, [def.boss ? '보스' : `× ${n}`, ...traits].join(' · '), { color: def.boss ? UI.red : traits.length ? UI.goldText : UI.dim });
      y += 38;
    }

    // 칸 정보 / 카드 설명
    const infoY = TOP + MAP_H - 150;
    g.fillStyle(UI.bronze, 1).fillRect(x0 + 12, infoY - 10, cw - 24, 1);
    const card = this.cardRects.find((c) => this.pointer.x >= c.x && this.pointer.x <= c.x + c.w && this.pointer.y >= c.y && this.pointer.y <= c.y + c.h);
    let title = '지형';
    let body = '맵의 칸에 마우스를 올리면 지형 효과가 보입니다.';
    if (card) {
      const def = TOWERS[card.tower];
      const s = def.levels[0];
      title = def.name;
      body = this.towerBlurb(card.tower) + `\n피해 ${s.damage || '-'} · 사거리 ${s.range}`;
    } else if (this.pointer.x >= x0 && rows.some((r) => this.pointer.y >= r.y && this.pointer.y < r.y + 34)) {
      // 적 목록에 마우스를 올리면 특성과 상성(어떤 타워가 잘 듣는지)
      const kind = rows.find((r) => this.pointer.y >= r.y && this.pointer.y < r.y + 34)!.kind;
      title = ENEMIES[kind].name;
      body = this.enemyCounterInfo(kind);
    } else if (this.hover) body = this.terrainInfo(this.hover);
    this.label(x0 + 14, infoY, title, { size: 14, color: UI.goldText });
    this.label(x0 + 14, infoY + 22, body, { color: UI.dim, wrap: cw - 30 });
  }

  /** 단계 수치 한 줄(창·도감 공용) */
  private levelLine(kind: TowerKind, L: ReturnType<typeof towerLevel>): string {
    if (kind === 'drum') return `옆 타워 피해 +${Math.round(L.buff! * 100)}% · 범위 ${L.range}`;
    if (kind === 'poison') return `독 초당 ${L.dot} · ${L.dotTime}초 · 사거리 ${L.range}`;
    const extra = [L.shots ? `화살 ${L.shots}대` : '', L.chain ? `${L.chain}번 튐` : '', L.splash ? `폭발 ${L.splash}` : '', L.slow ? `감속 ${Math.round((1 - L.slow) * 100)}%` : '']
      .filter(Boolean)
      .join(' · ');
    return `피해 ${L.damage} · 사거리 ${L.range}${extra ? ` · ${extra}` : ''}`;
  }

  private towerBlurb(kind: TowerKind): string {
    switch (kind) {
      case 'arrow':
        return '한 적을 빠르게 쏜다. 날개 달린 적도 맞힌다. 한 방이 약해 단단한 적에겐 약하다.';
      case 'frost':
        return '주변 적을 모두 느리게 한다. 날개 달린 적도 느려진다.';
      case 'oven':
        return '느리지만 넓고 세게 터진다. 단단한 적에게 강하다. 날개 달린 적은 못 맞힌다.';
      case 'drum':
        return '쏘지 않는다. 바로 옆 타워의 피해를 올린다(단단한 적을 뚫는다).';
      case 'vine':
        return '길 위에 짓는다. 지나는 적을 찌르고 느리게 한다. 땅속에 숨은 적도 찌른다. 날개 달린 적은 못 막는다.';
      case 'catapult':
        return '아주 멀리 넓게 친다. 2칸 안은 못 맞힌다. 단단한 적에게 강하다. 날개 달린 적은 못 맞힌다.';
      case 'storm':
        return '번개가 가까운 적에게 튄다(튈 때마다 조금 약해짐). 적이 뭉치는 곳에 좋다. 날개 달린 적도 맞힌다.';
      case 'poison':
        return '사거리 안 적에게 독을 건다. 독은 단단함(방어)을 무시한다. 적이 오래 머무는 곳에 좋다. 날개 달린 적은 못 맞힌다.';
    }
  }

  /** 적 특성과 잘 듣는 타워 설명 */
  private enemyCounterInfo(kind: EnemyKind): string {
    const def = ENEMIES[kind];
    const lines: string[] = [];
    if (def.flying) lines.push('날개: 아처·서리·번개 타워만 맞힌다.');
    if (def.armor) lines.push(`단단함: 한 방마다 피해 ${def.armor} 감소. 화염·투석·북 타워로 뚫거나, 방어를 무시하는 독 타워를 쓴다.`);
    if (def.burrow) lines.push('땅속: 숨은 동안 덩굴 타워만 찌른다.');
    if (def.healAura) lines.push('치유: 주변 적을 회복시킨다. 한꺼번에 몰아쳐라.');
    if (def.split) lines.push('분열: 쓰러지면 작게 나뉜다. 범위 공격이 좋다.');
    if (!lines.length) lines.push('특별한 특성이 없다.');
    return lines.join('\n');
  }

  private terrainInfo(h: Point): string {
    const w = this.world;
    const ht = w.terrainAt(h);
    if (w.isPath(h)) {
      if (w.isBarricade(h)) return '바리케이드: 적이 이 갈래로 오지 못한다. 전투 전에 누르면 걷는다.';
      if (ht === 'swamp') return `늪길: 지나는 적이 ${Math.round((1 - SWAMP_SLOW) * 100)}% 느려진다.`;
      if (ht === 'scorch') return `불탄 길: 지나는 적이 초마다 ${SCORCH_DPS} 화상 피해를 입는다.`;
      if (ht === 'tunnel') return '동굴: 안을 지나는 적은 공격할 수 없다.';
      if (ht === 'ice') return `얼음길: 지나는 적이 ${Math.round((ICE_FAST - 1) * 100)}% 빨라진다.`;
      if (ht === 'water') return `다리: 좁아서 적이 ${Math.round((1 - BRIDGE_SLOW) * 100)}% 느려진다. 건넌 적은 ${WET_SECONDS}초 동안 젖어, 서리 타워에 더 꽁꽁 언다.`;
      return '길: 적이 다니는 길이다.';
    }
    if (ht === 'camp') return '야영지: 우리가 지키는 곳.';
    if (ht === 'nest') return '둥지: 적이 나오는 곳.';
    return TERRAIN_INFO[ht] ?? '';
  }

  /** 아래 막대: 타워 카드 줄 + 전투 시작 */
  private drawBottomBar(g: Phaser.GameObjects.Graphics): void {
    const w = this.world;
    const y0 = MAP_BOTTOM + 6;
    g.fillStyle(UI.frameDark, 1).fillRect(0, y0, WIDTH, HEIGHT - y0);
    g.fillStyle(UI.bronze, 1).fillRect(0, y0 + 2, WIDTH, 1);
    g.fillStyle(UI.panel, 1).fillRect(0, y0 + 3, WIDTH, HEIGHT - y0 - 3);

    // 왼쪽: 조작 안내
    if (w.barricadeLimit() > 0) {
      // 바리케이드: 갈림길 한쪽을 막아 적을 다른 길로 몬다
      const on = this.mode.kind === 'barricade';
      this.button(g, 14, y0 + 12, 150, 44, '', () => this.toggleMode({ kind: 'barricade' }), { state: on ? 'on' : w.phase === 'build' ? 'normal' : 'off' });
      this.icon(36, y0 + 34, `${this.prefix}-barricade`, { scale: this.pxScale * 0.75 });
      this.label(58, y0 + 20, `바리케이드 ${w.barricades.length}/${w.barricadeLimit()}`, { color: UI.bone });
      this.label(58, y0 + 36, on ? '길을 누르세요 (B)' : '갈림길 막기 (B)', { color: UI.faint });
      this.label(16, y0 + 66, 'U 강화 · S 판매 · F 배속 · M 메뉴', { color: UI.faint });
    } else this.label(16, y0 + 14, 'U 강화 · S 판매\nF 배속 · P 정지\nEsc 취소 · M 메뉴', { color: UI.faint });

    // 가운데: 타워 카드
    const kinds = w.needsLoadout() ? [] : w.chapterTowers();
    const cw = 100;
    const ch = 80;
    const gap = 8;
    const total = kinds.length * cw + (kinds.length - 1) * gap;
    let x = MAP_X + MAP_W / 2 - total / 2;
    const cy = y0 + 8;
    this.cardRects = [];
    kinds.forEach((kind, i) => {
      const def = TOWERS[kind];
      const unlocked = w.towerUnlocked(kind);
      const active = this.mode.kind === 'tower' && this.mode.tower === kind;
      const cost = def.levels[0].cost;
      const afford = w.gold >= cost;
      this.frame(g, x, cy, cw, ch, unlocked ? (active ? UI.panel2 : UI.panel) : UI.inset, active ? UI.bronzeLight : unlocked ? UI.bronze : 0x3a2e24);
      if (active) g.lineStyle(2, UI.gold, 1).strokeRect(x - 2, cy - 2, cw + 4, ch + 4);
      this.label(x + 9, cy + 7, `${i + 1}`, { color: UI.faint });
      // 스테인드글라스 창: 뾰족 아치 모양 유리 안에 타워 그림
      const gx = x + 18;
      const gw = cw - 36;
      const gTop = cy + 8;
      const gBot = cy + 44;
      const glass = unlocked ? GLASS[kind] : 0x4a4566;
      g.fillStyle(UI.frameDark, 1).fillRect(gx - 2, gTop + 10, gw + 4, gBot - gTop - 8).fillTriangle(gx - 2, gTop + 12, x + cw / 2, gTop - 4, gx + gw + 2, gTop + 12);
      g.fillStyle(glass, unlocked ? (afford ? 0.85 : 0.45) : 0.6).fillRect(gx, gTop + 12, gw, gBot - gTop - 12).fillTriangle(gx, gTop + 12, x + cw / 2, gTop - 1, gx + gw, gTop + 12);
      g.fillStyle(0xffffff, 0.18).fillRect(gx + 2, gTop + 12, 3, gBot - gTop - 14);
      if (unlocked) {
        this.icon(x + cw / 2, cy + 44, this.towerKey(kind, 1), { scale: this.towerIconScale(), ox: 0.5, oy: 1, alpha: afford ? 1 : 0.55 });
        this.label(x + cw / 2, cy + 46, def.name, { ox: 0.5, color: UI.bone });
        this.icon(x + cw / 2 - 14, cy + 66, 'icon-coin', { scale: 1.5 });
        this.label(x + cw / 2 - 6, cy + 66, `${cost}`, { oy: 0.5, color: afford ? UI.goldText : UI.red });
      } else {
        const who = w.towerCompanion(kind);
        this.icon(x + cw / 2, cy + 30, 'icon-lock', { scale: 2 });
        this.label(x + cw / 2, cy + 44, '???', { ox: 0.5, color: UI.faint });
        this.label(x + cw / 2, cy + 58, who ? `${who.afterRound}라운드 뒤` : '동료 필요', { ox: 0.5, color: UI.faint });
      }
      const k = kind;
      this.cardRects.push({ x, y: cy, w: cw, h: ch, tower: k });
      this.hit(x, cy, cw, ch, () => this.toggleMode({ kind: 'tower', tower: k }));
      x += cw + gap;
    });

    // 오른쪽: 전투 시작
    const bx = WIDTH - 150;
    const bw = 136;
    if (w.phase === 'build') {
      this.button(g, bx, cy + 4, bw, ch - 8, '', () => this.startRound(), { state: 'danger' });
      this.label(bx + bw / 2, cy + 30, '전투 시작', { size: 14, ox: 0.5, oy: 0.5, color: UI.bone });
      this.label(bx + bw / 2, cy + 54, 'Space', { ox: 0.5, oy: 0.5, color: '#d8a090' });
    } else if (w.phase === 'wave') {
      this.button(g, bx, cy + 4, bw, ch - 8, '', null, { state: 'off' });
      this.label(bx + bw / 2, cy + 30, '전투 중', { size: 14, ox: 0.5, oy: 0.5, color: UI.dim });
      this.label(bx + bw / 2, cy + 54, `남은 적 ${w.enemies.length}`, { ox: 0.5, oy: 0.5, color: UI.faint });
    }
  }

  /** 선택한 타워 옆에 뜨는 작은 창: 능력치 + 강화·판매 */
  private drawTowerPopup(g: Phaser.GameObjects.Graphics): void {
    const w = this.world;
    const sel = w.towers.find((x) => x.id === this.selectedTower);
    if (!sel || this.menuOpen) return;
    const s = w.stats(sel);
    const cost = w.upgradeCost(sel);
    const lines: string[] = [];
    if (sel.kind === 'drum') {
      lines.push(`옆 타워 피해 +${Math.round(s.buff! * 100)}% · 사거리 ${w.towerRange(sel).toFixed(1)}`);
    } else if (sel.kind === 'poison') {
      const buff = w.buffOf(sel);
      lines.push(`독 초당 ${w.poisonOf(sel)}${buff ? ` (북 +${Math.round(buff * 100)}%)` : ''} · 사거리 ${w.towerRange(sel).toFixed(1)}`);
      lines.push(`재사용 ${+w.cooldownOf(sel).toFixed(2)}초 · 독 ${s.dotTime}초 · 방어 무시`);
    } else {
      const buff = w.buffOf(sel);
      lines.push(`피해 ${w.damageOf(sel)}${buff ? ` (북 +${Math.round(buff * 100)}%)` : ''} · 사거리 ${w.towerRange(sel).toFixed(1)}`);
      const extra = [s.chain ? `${s.chain}번 튐` : '', s.shots ? `화살 ${s.shots}대` : '', s.slow ? `감속 ${Math.round((1 - s.slow) * 100)}%` : '', s.splash ? `폭발 ${s.splash}` : '', s.minRange ? `${s.minRange}칸 안 못 맞힘` : '', w.nearSpring(sel) ? '샘' : '']
        .filter(Boolean)
        .join(' · ');
      lines.push(`재사용 ${+w.cooldownOf(sel).toFixed(2)}초${extra ? ` · ${extra}` : ''}`);
    }
    const ground = w.terrainAt(sel);
    if (ground === 'hill') lines.push(`언덕: 사거리 +${HILL_RANGE_BONUS}`);
    if (ground === 'crystal') lines.push(`수정 밭: 피해 +${Math.round(CRYSTAL_DAMAGE_BONUS * 100)}%`);
    if (ground === 'pedestal') lines.push(`받침돌: 사거리 +${PEDESTAL_RANGE_BONUS}, 피해 +${Math.round(PEDESTAL_DAMAGE_BONUS * 100)}%`);
    const hero = w.nextIsHero(sel);
    if (hero) lines.push(`영웅 소환 가능: ${w.heroLimit() - w.heroCount()}명 남음 (이 챕터 ${w.heroLimit()}명)`);
    if (cost !== null) {
      const n = towerLevel(sel.kind, sel.level + 1);
      lines.push(`${hero ? towerName(sel.kind, HERO_LEVEL) : '다음 단계'}: ${this.levelLine(sel.kind, n)}`);
    }

    const pw = 230;
    const ph = 64 + lines.length * 16 + 40;
    const tx = MAP_X + sel.x * TILE + TILE / 2;
    const ty = TOP + sel.y * TILE;
    let px = tx + 34;
    if (px + pw > RIGHT_X - 4) px = tx - 34 - pw;
    const py = Math.max(TOP + 6, Math.min(MAP_BOTTOM - ph - 6, ty - 20));
    this.frame(g, px, py, pw, ph, UI.panel);
    this.label(px + 14, py + 12, towerName(sel.kind, sel.level), { size: 14, color: UI.goldText });
    this.label(px + pw - 14, py + 13, sel.level >= HERO_LEVEL ? '영웅' : '★'.repeat(sel.level) + '☆'.repeat(MAX_LEVEL - sel.level), { ox: 1, color: UI.goldText });
    lines.forEach((l, i) => this.label(px + 14, py + 38 + i * 16, l, { color: i === lines.length - 1 && cost !== null ? UI.dim : UI.bone, wrap: pw - 28 }));
    // 창을 누를 때 아래 맵이 눌리지 않게 막는다(버튼보다 먼저 넣어 버튼이 위에 오게)
    this.hit(px, py, pw, ph, () => {});
    const by = py + ph - 40;
    const half = (pw - 34) / 2;
    const heroFull = hero && w.heroCount() >= w.heroLimit();
    this.button(g, px + 12, by, half, 28, cost === null ? '최고 단계' : heroFull ? '영웅 자리 없음' : hero ? `영웅 소환 ${cost}G` : `강화 ${cost}G`, () => this.upgradeSelected(), {
      state: cost === null || heroFull || w.gold < cost ? 'off' : 'on',
    });
    this.button(g, px + 22 + half, by, half, 28, `판매 +${Math.floor(sel.invested * SELL_RATE)}G`, () => this.sellSelected());
  }

  private drawToasts(g: Phaser.GameObjects.Graphics, dt: number): void {
    this.toasts = this.toasts.filter((t) => (t.life -= dt) > 0);
    let y = TOP + 14;
    for (const t of this.toasts) {
      const a = Math.min(1, t.life / 0.6);
      const txt = this.label(MAP_X + MAP_W / 2, y + 14, t.text, { size: 14, ox: 0.5, oy: 0.5, depth: 5, alpha: a, color: t.tone === 'warn' ? '#f0a090' : t.tone === 'good' ? '#c8e6a8' : UI.bone });
      const tw = txt.width + 36;
      const x = MAP_X + MAP_W / 2 - tw / 2;
      const border = t.tone === 'warn' ? UI.bloodLight : t.tone === 'good' ? 0x5a7a3a : UI.bronze;
      g.fillStyle(UI.frameDark, 0.85 * a).fillRect(x, y, tw, 28);
      g.fillStyle(border, a).fillRect(x, y, 3, 28);
      g.fillStyle(border, a).fillRect(x + tw - 3, y, 3, 28);
      y += 34;
    }
  }

  private drawBanner(g: Phaser.GameObjects.Graphics, dt: number): void {
    const b = this.banner;
    if (!b) return;
    b.life -= dt;
    if (b.life <= 0 || this.world.round > 0) {
      this.banner = null;
      return;
    }
    const a = Math.min(1, b.life / 0.8);
    // 문단마다 줄바꿈된 실제 높이를 재서 차례로 쌓는다(긴 문단이 다음 줄과 겹치지 않게)
    const texts = b.lines.map((l, i) => {
      const goal = i === b.lines.length - 1;
      return this.label(0, 0, l, { size: goal ? 14 : 11, ox: 0.5, oy: 0, color: goal ? UI.goldText : UI.bone, alpha: a, depth: 5, wrap: MAP_W - 160, align: 'center' });
    });
    const GAP = 10;
    const bodyH = texts.reduce((sum, t) => sum + t.height, 0) + GAP * (texts.length - 1);
    const h = 58 + bodyH + 40;
    const top = TOP + MAP_H * 0.42 - h / 2;
    g.fillStyle(0x15111f, 0.85 * a).fillRect(MAP_X, top, MAP_W, h);
    g.fillStyle(UI.bronze, a).fillRect(MAP_X, top, MAP_W, 2).fillRect(MAP_X, top + h - 2, MAP_W, 2);
    this.label(MAP_X + MAP_W / 2, top + 30, b.title, { size: 22, ox: 0.5, oy: 0.5, color: UI.goldText, alpha: a, depth: 5 });
    let y = top + 58;
    texts.forEach((t, i) => {
      if (i === texts.length - 1) y += 4; // 목표 줄은 조금 띄운다
      t.setPosition(Math.round(MAP_X + MAP_W / 2), Math.round(y));
      y += t.height + GAP;
    });
    this.label(MAP_X + MAP_W / 2, top + h - 14, '전투 시작(Space)을 누르면 사라집니다', { ox: 0.5, oy: 0.5, color: UI.faint, alpha: a, depth: 5 });
  }

  private drawEndModal(): void {
    const w = this.world;
    if (w.phase !== 'won' && w.phase !== 'lost') return;
    const g = this.modalG;
    const next = CHAPTERS[this.chapterIndex + 1];
    g.fillStyle(0x000000, 0.6).fillRect(MAP_X, TOP, MAP_W, MAP_H);
    const pw = 600;
    const ph = 250;
    const px = MAP_X + MAP_W / 2 - pw / 2;
    const py = TOP + MAP_H / 2 - ph / 2;
    this.frame(g, px, py, pw, ph, UI.panel, w.phase === 'won' ? UI.bronzeLight : UI.bloodLight);
    const won = w.phase === 'won';
    const finalBoss = w.chapter.bosses.find((b) => b.round === w.finalRound);
    this.label(px + pw / 2, py + 42, won ? `${w.chapter.title} — 종이 울렸다` : '야영지가 무너졌다', { size: 22, ox: 0.5, oy: 0.5, color: won ? UI.goldText : UI.red, depth: 11 });
    const body = won
      ? `${w.chapter.outro}\n\n${finalBoss ? `${ENEMIES[finalBoss.kind].name}이(가) 물러났다. ` : ''}남은 체력 ${w.campHp}/20${next ? '\n순례단은 다시 흩어져 앞길을 살피러 간다.' : ''}`
      : `${w.round}번째 무리를 막지 못하고 야영지가 무너졌다.\n종은 아직 멈춰 있다. 처음부터 다시 버텨 보자.`;
    this.label(px + pw / 2, py + 108, body, { ox: 0.5, oy: 0.5, align: 'center', color: UI.bone, depth: 11, wrap: pw - 60 });
    const label = won && next ? `${next.id}챕터로 (Space)` : '다시 하기 (Space)';
    this.button(g, px + pw / 2 - 110, py + ph - 56, 220, 36, label, () => this.afterEnd(), { state: won ? 'on' : 'danger', size: 14, depth: 11 });
  }

  private drawMenu(): void {
    if (!this.menuOpen) return;
    const g = this.modalG;
    g.fillStyle(0x000000, 0.7).fillRect(0, 0, WIDTH, HEIGHT);
    // 메뉴 밖은 눌러도 아무 일 없게 막는다
    this.hit(0, 0, WIDTH, HEIGHT, () => {});
    if (this.codex) return this.drawCodex(g);
    const pw = 460;
    const ph = 400;
    const px = WIDTH / 2 - pw / 2;
    const py = HEIGHT / 2 - ph / 2;
    this.frame(g, px, py, pw, ph, UI.panel, UI.bronzeLight);
    this.label(px + 40, py + 250, '도감', { size: 14, color: UI.goldText, depth: 11 });
    this.button(g, px + 40, py + 276, pw / 2 - 50, 34, '몬스터 도감', () => this.openCodex('enemy'), { size: 14, depth: 11 });
    this.button(g, px + pw / 2 + 10, py + 276, pw / 2 - 50, 34, '타워 도감', () => this.openCodex('tower'), { size: 14, depth: 11 });
    this.label(px + pw / 2, py + 32, '메뉴', { size: 22, ox: 0.5, oy: 0.5, color: UI.goldText, depth: 11 });
    this.button(g, px + 40, py + 62, pw / 2 - 50, 34, '계속하기', () => (this.menuOpen = false), { state: 'on', size: 14, depth: 11 });
    this.button(g, px + pw / 2 + 10, py + 62, pw / 2 - 50, 34, '이 챕터 처음부터', () => this.newGame(this.chapterIndex), { state: 'danger', size: 14, depth: 11 });
    this.label(px + 40, py + 120, '챕터 선택', { size: 14, color: UI.goldText, depth: 11 });
    const bw = 68;
    CHAPTERS.forEach((ch, i) => {
      const bx = px + 40 + (i % 5) * (bw + 8);
      const by = py + 146 + Math.floor(i / 5) * 42;
      this.button(g, bx, by, bw, 34, `${ch.id}`, () => this.newGame(i), { state: i === this.chapterIndex ? 'on' : 'normal', size: 14, depth: 11 });
    });
    this.label(px + pw / 2, py + ph - 34, '다시 시작하거나 챕터를 바꾸면 지금 진행은 사라집니다.', { ox: 0.5, oy: 0.5, color: UI.faint, depth: 11 });
  }

  // ---------- 도감 ----------

  private openCodex(kind: 'enemy' | 'tower'): void {
    this.codex = kind;
    this.codexSel = 0;
  }

  /** 도감 순서: 처음 나오는 챕터 순, 같은 챕터면 일반 적 다음 보스 */
  private codexEnemies(): { kind: EnemyKind; chapters: number[] }[] {
    const ap = enemyAppearances();
    return [...ap.entries()]
      .map(([kind, chapters]) => ({ kind, chapters: chapters.sort((a, b) => a - b) }))
      .sort((a, b) => a.chapters[0] - b.chapters[0] || Number(ENEMIES[a.kind].boss) - Number(ENEMIES[b.kind].boss));
  }

  /** 그림을 box 안에 맞추는 배율(픽셀이 뭉개지지 않게 0.5 단위) */
  private fitScale(key: string, box: number, max = 4): number {
    if (!this.textures.exists(key)) return 1;
    const img = this.textures.get(key).getSourceImage() as HTMLCanvasElement;
    const k = Math.min(box / img.width, box / img.height, max);
    return Math.max(0.5, Math.floor(k * 2) / 2);
  }

  private drawCodex(g: Phaser.GameObjects.Graphics): void {
    const pw = 1040;
    const ph = 640;
    const px = WIDTH / 2 - pw / 2;
    const py = HEIGHT / 2 - ph / 2;
    this.frame(g, px, py, pw, ph, UI.panel, UI.bronzeLight);
    const enemyTab = this.codex === 'enemy';
    this.label(px + 30, py + 22, enemyTab ? '몬스터 도감' : '타워 도감', { size: 22, color: UI.goldText, depth: 11 });
    this.button(g, px + 250, py + 18, 120, 30, '몬스터', () => this.openCodex('enemy'), { state: enemyTab ? 'on' : 'normal', depth: 11 });
    this.button(g, px + 378, py + 18, 120, 30, '타워', () => this.openCodex('tower'), { state: enemyTab ? 'normal' : 'on', depth: 11 });
    this.button(g, px + pw - 150, py + 18, 120, 30, '메뉴로 (Esc)', () => (this.codex = null), { depth: 11 });
    g.fillStyle(UI.bronze, 1).fillRect(px + 20, py + 60, pw - 40, 1);
    const frame = Math.floor(this.time.now / 220) % 4;
    const style = 'hr';

    if (enemyTab) {
      const list = this.codexEnemies();
      this.codexSel = Math.min(this.codexSel, list.length - 1);
      const cell = 66;
      const gx = px + 30;
      const gy = py + 76;
      list.forEach((e, i) => {
        const cx = gx + (i % 5) * (cell + 6);
        const cy = gy + Math.floor(i / 5) * (cell + 6);
        const def = ENEMIES[e.kind];
        const sel = i === this.codexSel;
        g.fillStyle(UI.frameDark, 1).fillRect(cx, cy, cell, cell);
        g.fillStyle(sel ? UI.panel2 : def.boss ? 0x4a2236 : UI.inset, 1).fillRect(cx + 2, cy + 2, cell - 4, cell - 4);
        if (sel) g.lineStyle(2, UI.gold, 1).strokeRect(cx - 1, cy - 1, cell + 2, cell + 2);
        const key = `${style}-${e.kind}-${sel ? frame : 0}`;
        this.icon(cx + cell / 2, cy + cell / 2 + 4, key, { scale: this.fitScale(key, cell - 14, 2), depth: 11 });
        this.label(cx + 4, cy + 3, `${e.chapters[0]}`, { color: def.boss ? UI.red : UI.faint, depth: 11 });
        this.hit(cx, cy, cell, cell, () => (this.codexSel = i));
      });
      this.label(gx, py + ph - 34, '칸을 누르거나 방향키로 고른다. 왼쪽 위 숫자는 처음 나오는 챕터.', { color: UI.faint, depth: 11 });

      // 오른쪽: 자세히
      const sel = list[this.codexSel];
      const def = ENEMIES[sel.kind];
      const dx = px + 420;
      const dy = py + 80;
      g.fillStyle(UI.frameDark, 1).fillRect(dx, dy, 170, 170);
      g.fillStyle(def.boss ? 0x4a2236 : UI.inset, 1).fillRect(dx + 3, dy + 3, 164, 164);
      const big = `${style}-${sel.kind}-${frame}`;
      this.icon(dx + 85, dy + 92, big, { scale: this.fitScale(big, 140, 5), depth: 11 });
      const tx = dx + 190;
      this.label(tx, dy, def.name, { size: 22, color: def.boss ? UI.red : UI.goldText, depth: 11 });
      const traits = enemyTraits(def);
      this.label(tx, dy + 34, [def.boss ? '보스' : '일반 적', ...traits].join(' · '), { color: traits.length ? UI.goldText : UI.dim, depth: 11 });
      const stats = [
        `기본 체력 ${def.hp}${def.boss ? '' : ' (챕터·라운드마다 늘어난다)'}`,
        `속도 ${def.speed}칸/초 · 처치 골드 ${def.gold}`,
        `야영지에 닿으면 체력 −${def.leak}`,
      ];
      if (def.split) stats.push(`쓰러지면 ${ENEMIES[def.split.kind].name} ${def.split.count}마리로 나뉜다`);
      this.label(tx, dy + 62, stats.join('\n'), { color: UI.bone, depth: 11, wrap: pw - (tx - px) - 30 });
      this.label(tx, dy + 140, `나오는 곳: ${sel.chapters.map((c) => `${c}챕터`).join(', ')}`, { color: UI.dim, depth: 11, wrap: pw - (tx - px) - 30 });
      g.fillStyle(UI.bronze, 1).fillRect(dx, dy + 190, pw - (dx - px) - 30, 1);
      this.label(dx, dy + 206, '상대하는 법', { size: 14, color: UI.goldText, depth: 11 });
      this.label(dx, dy + 232, this.enemyCounterInfo(sel.kind), { color: UI.bone, depth: 11, wrap: pw - (dx - px) - 40 });
      if (def.lore) {
        this.label(dx, dy + 320, '사연', { size: 14, color: UI.goldText, depth: 11 });
        this.label(dx, dy + 346, def.lore, { color: UI.dim, depth: 11, wrap: pw - (dx - px) - 40 });
      }
      return;
    }

    // 타워 도감
    const kinds = Object.keys(TOWERS) as TowerKind[];
    this.codexSel = Math.min(this.codexSel, kinds.length - 1);
    const cell = 108;
    const gx = px + 30;
    const gy = py + 80;
    kinds.forEach((kind, i) => {
      const cx = gx + (i % 3) * (cell + 10);
      const cy = gy + Math.floor(i / 3) * (cell + 34);
      const sel = i === this.codexSel;
      g.fillStyle(UI.frameDark, 1).fillRect(cx, cy, cell, cell);
      g.fillStyle(sel ? UI.panel2 : UI.inset, 1).fillRect(cx + 2, cy + 2, cell - 4, cell - 4);
      g.fillStyle(GLASS[kind], 0.35).fillRect(cx + 2, cy + 2, cell - 4, cell - 4);
      if (sel) g.lineStyle(2, UI.gold, 1).strokeRect(cx - 1, cy - 1, cell + 2, cell + 2);
      const key = `${style}-${kind}-3`;
      this.icon(cx + cell / 2, cy + cell - 8, key, { scale: this.fitScale(key, cell - 20, 3), oy: 1, depth: 11 });
      this.label(cx + cell / 2, cy + cell + 6, TOWERS[kind].name, { ox: 0.5, color: sel ? UI.goldText : UI.bone, depth: 11 });
      this.hit(cx, cy, cell, cell + 24, () => (this.codexSel = i));
    });

    const kind = kinds[this.codexSel];
    const def = TOWERS[kind];
    const origin = towerOrigin(kind);
    const dx = px + 420;
    const dy = py + 80;
    this.label(dx, dy, def.name, { size: 22, color: UI.goldText, depth: 11 });
    this.label(dx, dy + 32, origin.companion ? `${origin.chapter}챕터부터 · ${origin.companion}${josaIGa(origin.companion)} 합류하면 지을 수 있다` : '처음부터 지을 수 있는 기본 타워', { color: UI.dim, depth: 11 });
    this.label(dx, dy + 56, this.towerBlurb(kind), { color: UI.bone, depth: 11, wrap: pw - (dx - px) - 40 });
    // 단계별 그림과 수치
    const top = def.hero ? HERO_LEVEL : MAX_LEVEL;
    const cw = top === 4 ? 140 : 184;
    for (let lv = 1; lv <= top; lv++) {
      const L = towerLevel(kind, lv);
      const isHero = lv >= HERO_LEVEL;
      const bx = dx + (lv - 1) * (cw + 10);
      const by = dy + 118;
      g.fillStyle(isHero ? UI.bronzeLight : UI.frameDark, 1).fillRect(bx, by, cw, 300);
      g.fillStyle(isHero ? 0x4a3a2a : UI.inset, 1).fillRect(bx + 2, by + 2, cw - 4, 296);
      const key = `${style}-${kind}-${lv}`;
      this.icon(bx + cw / 2, by + 128, key, { scale: this.fitScale(key, 110, 4), oy: 1, depth: 11 });
      this.label(bx + cw / 2, by + 140, isHero ? '영웅' : `${lv}단계 ${'★'.repeat(lv)}`, { ox: 0.5, size: 14, color: UI.goldText, depth: 11 });
      const lines = [lv === 1 ? `건설 ${L.cost}G` : isHero ? `소환 ${L.cost}G` : `강화 ${L.cost}G`];
      if (isHero) lines.push(def.hero!.name);
      lines.push(...this.levelLine(kind, L).split(' · '));
      if (L.cooldown) lines.push(`재사용 ${L.cooldown}초`);
      if (L.minRange) lines.push(`${L.minRange}칸 안은 못 맞힘`);
      this.label(bx + 12, by + 168, lines.join('\n'), { color: UI.bone, depth: 11, wrap: cw - 20 });
    }
    this.label(gx, py + ph - 34, '칸을 누르거나 방향키로 고른다.', { color: UI.faint, depth: 11 });
  }
}
