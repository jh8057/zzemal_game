// 화면·입력·게임 루프. 규칙은 전부 logic/world.ts에 있고, 여기서는 그리기와 조작만 한다.
// 화면 배치: 위 상태 막대 · 왼쪽 일행 · 가운데 맵 · 오른쪽 적 정보 · 아래 타워 카드 줄.
// UI는 매 프레임 새로 그리는 방식(즉시 모드)이다. 글자·아이콘은 재사용 풀에서 꺼내 쓴다.
import Phaser from 'phaser';
import {
  ARROW_RAIN,
  AIM_NAMES,
  CHAPTERS,
  PROLOGUE,
  COLS,
  ENEMIES,
  HEIGHT,
  MAP_X,
  MAX_LEVEL,
  HERO_LEVEL,
  ROWS,
  TILE,
  TOP,
  TOWERS,
  WIDTH,
  DECK_SIZE,
  defaultDeck,
  soldierById,
  type CommandKind,
} from '../config';
import type { Point } from '../logic/grid';
import { Sfx } from '../audio/sfx';
import { filters, enemyList, type Filter } from '../ui/codexPlan';
import { classMembers, codexMove, codexTowerOrder } from '../ui/codexNav';
import { acceptKeyDown } from '../ui/keyInput';
import { placementHints } from '../ui/infoText';
import { drawBanner, drawBossBars, drawToasts, type Banner, type Toast, type Tone } from '../ui/mapOverlays';
import { drawEffects, type Effect } from '../ui/effects';
import { drawTerrainFx } from '../ui/terrainFx';
import { LanternView } from '../ui/lanternView';
import { drawRouteDots } from '../ui/routeDots';
import { drawChokeLabels, drawChokes } from '../ui/chokeView';
import { drawHerald, type HeraldIntro } from '../ui/herald';
import { drawEnemyPanel } from '../ui/enemyPanel';
import { MAP_BOTTOM, MAP_H, MAP_W, PLACE, RIGHT_X, UI, pf } from '../ui/theme';
import { loadProgress, recordClear, starsFor, type Progress } from '../logic/progress';
import { loadEndlessBest, recordEndless, type EndlessBest } from '../logic/endless';
import { challengeId, challengeName, challengeState, chapterChallenges, loadChallenges, recordChallenges, type ChallengeProgress } from '../logic/challenges';
import { loadCommand, saveCommand } from '../logic/commands';
import { World } from '../logic/world';
import { abilityOf } from '../logic/abilities';
import { Bgm, type Mood } from '../audio/bgm';
import { ENEMY_COLOR } from '../pixel/sprites';
import { TOON_ICONS, TOON_PREFIX, buildToonSprites } from '../art/toon';
import { drawWarMap, drawWarToken } from '../art/warMap';
import { PX_SCALE, UnitSprites, enemyKey, soldierKey } from '../ui/unitSprites';
import { UiKit, type LabelOpt } from '../ui/kit';
import { drawBottomBar, type CardRect } from '../ui/bottomBar';
import { drawTowerPopup } from '../ui/towerPopup';
import { drawDeckPick } from '../ui/deckPick';
import { filterSoldiers, turnPage, type DeckView } from '../ui/deckList';
import { drawPartyPanel } from '../ui/partyPanel';
import { drawTopBar } from '../ui/topBar';
import { drawEndModal } from '../ui/endModal';
import { drawCodex } from '../ui/codex';
import { WAR_MAP_H, WAR_MAP_W, drawMenu } from '../ui/menu';

type Mode = { kind: 'none' } | { kind: 'soldier'; id: string } | { kind: 'rain' };

/** 챕터마다 마지막으로 고른 덱을 기억한다(다시 할 때 같은 덱으로) */
const DECK_KEY = 'zzemal-defense:deck:v1';
function loadDecks(): Record<number, string[]> {
  try {
    const raw = globalThis.localStorage?.getItem(DECK_KEY);
    const data: unknown = raw ? JSON.parse(raw) : {};
    return data && typeof data === 'object' ? (data as Record<number, string[]>) : {};
  } catch {
    return {};
  }
}
function saveDeck(chapterId: number, deck: string[]): void {
  try {
    const all = loadDecks();
    all[chapterId] = deck;
    globalThis.localStorage?.setItem(DECK_KEY, JSON.stringify(all));
  } catch {
    // 저장소를 못 쓰면 이번 판에서만 기억한다
  }
}


/** 작전 지도 말 테 색(지금 챕터 금색, 깬 챕터 파랑, 남은 챕터 빨강) */
const WAR_RINGS = { now: '#e0b040', won: '#2f6fb3', foe: '#b8382c' } as const;

export class GameScene extends Phaser.Scene {
  private world!: World;
  private chapterIndex = 0;
  // 클리어한 챕터의 최고 별점(챕터 id → 1~3)과, 이번 판 기록을 이미 남겼는지
  private progress: Progress = loadProgress();
  private clearRecorded = false;
  // 챕터별로 달성한 도전과제, 이번 판에 새로 달성한 것, 이번 판에서 실패를 이미 알린 것
  private challenges: ChallengeProgress = loadChallenges();
  private freshChallenges: string[] = [];
  private failedNoticed = new Set<string>();
  // 효과음(N으로 끄고 켬)과, 승패 소리를 한 번만 내려고 기억하는 직전 단계
  private sfx = new Sfx();
  // 배경 음악(정비·전투·보스 분위기). 소리 끄기는 효과음과 같이 따른다
  private bgm = new Bgm();
  private lastPhase = '';
  private mode: Mode = { kind: 'none' };
  private selectedTower: number | null = null;
  private hover: Point | null = null;
  private pointer = { x: 0, y: 0 };
  private speed = 1;
  private paused = false;
  private menuOpen = false;
  /** 챕터 시작 덱 고르기 창(고른 병사 id). null이면 닫힘 */
  private deckPick: string[] | null = null;
  /** 편성 창의 필터와 쪽 */
  private deckView: DeckView = { filter: 'all', page: 0 };
  // 픽셀 아트 챕터용
  private sprites!: UnitSprites;
  private lanterns!: LanternView;
  // 챕터 시작 연출(컨셉 방향 18차): 전령이 달려와 외치고 야영지로 들어간다
  private fxG!: Phaser.GameObjects.Graphics;
  private intro: HeraldIntro | null = null;
  // 도감
  private codex: 'enemy' | 'tower' | null = null;
  private codexSel = { enemy: 0, tower: 0 };
  private codexFilter: Filter = '전체';
  /** 병사 도감에서 보는 병과 안의 병사 번호 */
  private codexMember = 0;

  private entG!: Phaser.GameObjects.Graphics;
  private shadowG!: Phaser.GameObjects.Graphics;
  private uiG!: Phaser.GameObjects.Graphics;
  private modalG!: Phaser.GameObjects.Graphics;
  /** 모달 안 그림(작전 지도 같은 이미지) 위에 다시 그리는 층 */
  private modalTopG!: Phaser.GameObjects.Graphics;
  // 즉시 모드 UI: 글자·아이콘 풀과 이번 프레임의 클릭 영역(src/ui/kit.ts)
  private ui = new UiKit(this);
  private cardRects: CardRect[] = [];
  private toasts: Toast[] = [];
  private banner: Banner | null = null;
  private effects: Effect[] = [];
  /** 끝없이 버티기 최고 기록과, 이번 판에서 새 기록을 세웠는지 */
  private endlessBest: EndlessBest = loadEndlessBest();
  private endlessNewBest = false;
  private endlessRecorded = false;
  private floaters: { text: Phaser.GameObjects.Text; life: number }[] = [];

  constructor() {
    super('game');
  }

  create(): void {
    const params = new URLSearchParams(window.location.search);
    this.speed = Number(params.get('speed')) || 1;
    const ch = Number(params.get('chapter'));
    if (ch >= 1 && ch <= CHAPTERS.length) this.chapterIndex = ch - 1;
    else {
      // 저장된 진행이 있으면 아직 깨지 않은 첫 챕터부터 이어 한다
      const next = CHAPTERS.findIndex((c) => !this.progress[c.id]);
      this.chapterIndex = next === -1 ? CHAPTERS.length - 1 : next;
    }

    this.cameras.main.setBackgroundColor(UI.bg);
    // 치비 카툰 스프라이트와 아이콘을 한 번만 만든다(2026-12-13 도트 폐기)
    for (const [key, make] of TOON_ICONS) if (!this.textures.exists(key)) this.textures.addCanvas(key, make());
    for (const [key, cv] of buildToonSprites()) if (!this.textures.exists(key)) this.textures.addCanvas(key, cv);
    // 작전 지도(메뉴의 챕터 고르기): 지도 한 장 + 챕터마다 최종 보스를 새긴 나무 말(테 색 3가지)
    if (!this.textures.exists('war-map')) this.textures.addCanvas('war-map', drawWarMap(WAR_MAP_W, WAR_MAP_H));
    for (const ch of CHAPTERS) {
      const boss = ch.bosses.find((b) => b.round === ch.finalRound) ?? ch.bosses[ch.bosses.length - 1];
      for (const [state, ring] of Object.entries(WAR_RINGS)) {
        const key = `war-${ch.id}-${state}`;
        if (boss && !this.textures.exists(key)) this.textures.addCanvas(key, drawWarToken(boss.kind, 96, ring));
      }
    }
    // 맵에 속한 그림은 맵 왼쪽 끝(MAP_X)만큼 옮겨 그린다
    this.entG = this.add.graphics().setDepth(1.95).setPosition(MAP_X, 0);
    this.shadowG = this.add.graphics().setDepth(0.9).setPosition(MAP_X, 0);
    this.uiG = this.add.graphics().setDepth(2);
    this.modalG = this.add.graphics().setDepth(10);
    this.modalTopG = this.add.graphics().setDepth(10.8);
    this.fxG = this.add.graphics().setDepth(1.92).setPosition(MAP_X, TOP);
    this.createVignette();
    this.sprites = new UnitSprites(this);
    this.lanterns = new LanternView(this);

    this.input.mouse?.disableContextMenu();
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      this.bgm.unlock();
      this.onPointerDown(p);
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => this.onPointerMove(p));
    this.input.keyboard?.on('keydown', (e: KeyboardEvent) => {
      this.bgm.unlock();
      this.onKey(e);
    });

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
      this.add.image(x, y, `${TOON_PREFIX}-herald-${id}-${frame}`).setOrigin(0.5, 1).setScale(1.6).setDepth(51);
      this.add.text(x, y + 10, `${id}`, { ...pf(14), color: '#2a1e2e' }).setOrigin(0.5, 0).setDepth(51);
    }
  }

  /** 자동 검증용: 도감을 연다 */
  debugCodex(kind: 'enemy' | 'tower', sel = 0): void {
    this.menuOpen = true;
    this.codex = kind;
    this.codexSel[kind] = sel;
    this.codexFilter = '전체';
  }

  /** 자동 검증용: 메뉴를 열고 닫는다 */
  debugMenu(open: boolean): void {
    this.menuOpen = open;
  }

  private newGame(index: number): void {
    this.chapterIndex = index;
    this.world = new World(CHAPTERS[index]);
    this.world.setCommand(loadCommand());
    this.clearRecorded = false;
    this.endlessNewBest = false;
    this.endlessRecorded = false;
    this.freshChallenges = [];
    this.failedNoticed.clear();
    this.lastPhase = 'build';
    this.mode = { kind: 'none' };
    this.selectedTower = null;
    this.menuOpen = false;
    this.paused = false;
    this.toasts = [];
    this.effects = [];
    this.floaters.forEach((f) => f.text.destroy());
    this.floaters = [];
    this.codex = null;
    this.codexSel = { enemy: 0, tower: 0 };
    this.codexFilter = '전체';
    this.sprites.reset(this.world);
    this.lanterns.reset(this.world);
    const ch = this.world.chapter;
    // 챕터 시작 띠: 1챕터는 전제부터
    this.banner = null;
    this.intro?.sprite.destroy();
    this.intro = null;
    // 덱 고르기부터(2026-12-13): 지난번 이 챕터에서 고른 덱, 없으면 처음 덱
    const saved = loadDecks()[ch.id];
    this.deckPick = saved ? World.validDeck(ch, saved) : [...this.world.deck];
    if (!this.deckPick.length) this.deckPick = [...this.world.deck];
    this.deckView = { filter: 'all', page: 0 };
  }

  /** 덱을 확정하고 챕터 시작 연출로 */
  private confirmDeck(): void {
    if (!this.deckPick) return;
    const res = this.world.setDeck(this.deckPick);
    if (!res.ok) return this.pushMessage(res.reason ?? '', 'warn');
    saveDeck(this.world.chapter.id, this.world.deck);
    this.deckPick = null;
    const ch = this.world.chapter;
    const lines = this.chapterIndex === 0 ? [PROLOGUE, ch.intro] : [ch.intro];
    this.startIntro({ title: ch.title, lines: [...lines, `목표 — ${ch.goal}`], life: this.chapterIndex === 0 ? 9 : 6 });
  }

  private toggleDeckPick(id: string): void {
    const pick = this.deckPick;
    if (!pick) return;
    const i = pick.indexOf(id);
    if (i >= 0) pick.splice(i, 1);
    else if (pick.length < DECK_SIZE) pick.push(id);
    else this.pushMessage(`덱은 ${DECK_SIZE}명까지예요`, 'warn');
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
    if (this.ui.click(p.x, p.y)) return;
    if (this.menuOpen || this.deckPick || w.phase === 'won' || w.phase === 'lost') return;
    const tile = this.tileAt(p.x, p.y);
    if (!tile) return;
    const m = this.mode;
    if (m.kind === 'rain') {
      // 화살비는 칸 가운데가 아니라 누른 자리에 떨어진다
      const res = w.castCommand({ x: (p.x - MAP_X) / TILE, y: (p.y - TOP) / TILE });
      if (res.ok) {
        this.sfx.play('rain');
        this.mode = { kind: 'none' };
      } else if (res.reason) {
        this.sfx.play('warn');
        this.pushMessage(res.reason, 'warn');
      }
    } else if (m.kind === 'soldier') {
      const res = w.placeSoldier(m.id, tile);
      if (res.ok) {
        this.sfx.play('build');
        this.mode = { kind: 'none' };
      } else if (res.reason) {
        this.sfx.play('warn');
        this.pushMessage(res.reason, 'warn');
      }
    } else {
      const t = w.towerAt(tile);
      this.selectedTower = t ? t.id : null;
    }
  }

  /** 이긴 뒤에는 다음 챕터로, 진 뒤에는 같은 챕터를 처음부터 */
  private afterEnd(): void {
    const w = this.world;
    if ((w.phase === 'won' || w.endless) && this.chapterIndex + 1 < CHAPTERS.length) this.newGame(this.chapterIndex + 1);
    else this.newGame(this.chapterIndex);
  }

  /** 깬 챕터를 이어서 끝없이 버틴다 */
  private continueEndless(): void {
    const r = this.world.continueEndless();
    if (!r.ok) this.pushMessage(r.reason ?? '', 'warn');
  }

  private toggleMode(mode: Mode): void {
    const w = this.world;
    if (mode.kind === 'soldier' && w.deployed(mode.id)) {
      // 이미 선 병사 카드를 누르면 그 병사를 고른다
      this.mode = { kind: 'none' };
      this.selectedTower = w.towers.find((t) => t.soldier === mode.id)?.id ?? null;
      return;
    }
    const same = JSON.stringify(mode) === JSON.stringify(this.mode);
    this.mode = same ? { kind: 'none' } : mode;
    this.selectedTower = null;
  }

  /** 지휘 기술(Q): 화살비는 겨누기를 켜고 끄고, 나머지는 바로 쓴다 */
  private useCommand(): void {
    const w = this.world;
    if (this.mode.kind === 'rain') {
      this.mode = { kind: 'none' };
      return;
    }
    const res = w.command === 'rain' ? w.checkCommand() : w.castCommand();
    if (!res.ok) return this.pushMessage(res.reason ?? '', 'warn');
    if (w.command === 'rain') this.toggleMode({ kind: 'rain' });
    else this.sfx.play(w.command);
  }

  private pickCommand(kind: CommandKind): void {
    if (this.world.setCommand(kind).ok) saveCommand(kind);
  }

  private upgradeSelected(): void {
    if (this.selectedTower === null) return;
    const res = this.world.upgradeTower(this.selectedTower);
    const t = this.world.towers.find((x) => x.id === this.selectedTower);
    if (res.ok) this.sfx.play('upgrade');
    if (res.ok && t && t.level < HERO_LEVEL) this.pushMessage(`${this.world.unitName(t)} ${t.level}단계`, 'good');
    else if (res.reason) {
      this.sfx.play('warn');
      this.pushMessage(res.reason, 'warn');
    }
  }

  private sellSelected(): void {
    if (this.selectedTower === null) return;
    const res = this.world.sellTower(this.selectedTower);
    if (res.ok) {
      this.selectedTower = null;
      this.sfx.play('sell');
    } else if (res.reason) this.pushMessage(res.reason, 'warn');
  }

  private cycleAimSelected(): void {
    if (this.selectedTower === null) return;
    const res = this.world.cycleAim(this.selectedTower);
    const t = this.world.towers.find((x) => x.id === this.selectedTower);
    if (res.ok && t) this.pushMessage(`${this.world.unitName(t)}: ${AIM_NAMES[t.aim ?? 'first']} 노림`, 'info');
    else if (res.reason) this.pushMessage(res.reason, 'warn');
  }

  /** 다음 라운드 부르기(1라운드는 전투 시작). 빨리 부르면 보너스 골드 */
  private startRound(): void {
    const w = this.world;
    this.endIntro();
    const res = w.callNextRound();
    if (!res.ok) {
      if (res.reason) this.pushMessage(res.reason, 'warn');
      return;
    }
    const boss = w.chapter.bosses.some((b) => b.round === w.round);
    this.sfx.play(boss ? 'boss' : 'round');
    const tag = w.round === w.finalRound ? ' — 마지막 라운드' : boss ? ' — 무언가 큰 것이 다가온다' : '';
    this.pushMessage(`${w.round}라운드 시작${tag}`, boss ? 'warn' : 'info');
  }

  private onKey(e: KeyboardEvent): void {
    if (!acceptKeyDown(e)) return;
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
    if (this.menuOpen && this.codex) {
      if (e.code === 'Tab') {
        e.preventDefault();
        this.openCodex(this.codex === 'enemy' ? 'tower' : 'enemy');
      } else if (this.codex === 'enemy' && e.code === 'KeyF') {
        this.filterCodex(filters[(filters.indexOf(this.codexFilter) + 1) % filters.length]);
      } else if (this.codex === 'tower' && (e.code === 'KeyQ' || e.code === 'KeyE')) {
        const n = classMembers(codexTowerOrder()[this.codexSel.tower]).length;
        this.codexMember = (this.codexMember + (e.code === 'KeyQ' ? n - 1 : 1)) % n;
      } else if (e.code.startsWith('Arrow') || e.code === 'Home' || e.code === 'End') {
        e.preventDefault();
        const count = this.codex === 'enemy' ? enemyList(w.chapter, this.codexFilter).length : undefined;
        this.codexSel[this.codex] = codexMove(this.codex, this.codexSel[this.codex], e.code, count);
        this.codexMember = 0;
      }
      return;
    }
    if (this.deckPick) {
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        this.confirmDeck();
      } else if (!this.menuOpen && (e.code === 'ArrowLeft' || e.code === 'ArrowRight')) {
        e.preventDefault();
        const count = filterSoldiers(w.chapter, this.deckView.filter).length;
        this.deckView.page = turnPage(this.deckView.page, e.code === 'ArrowLeft' ? -1 : 1, count);
      }
      return;
    }
    if (this.menuOpen) return;
    if (e.code === 'Space') {
      e.preventDefault();
      if (this.intro) this.endIntro();
      else if (w.phase === 'build' || (w.phase === 'wave' && w.canCallNext())) this.startRound();
      else if (w.phase === 'won' || w.phase === 'lost') this.afterEnd();
      return;
    }
    const digit = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8'].indexOf(e.code);
    if (digit >= 0) {
      const id = w.deck[digit];
      if (id) this.toggleMode({ kind: 'soldier', id });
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
      case 'KeyS':
        this.sellSelected();
        break;
      case 'KeyT':
        this.cycleAimSelected();
        break;
      case 'KeyN':
        this.toggleSound();
        break;
      case 'KeyQ':
        this.useCommand();
        break;
      case 'KeyE':
        if (w.phase === 'won') this.continueEndless();
        break;
    }
  }

  /** 지금 틀 배경 음악 분위기(끝난 판은 조용히, 승패 효과음만) */
  private musicMood(): Mood | null {
    const w = this.world;
    if (w.phase === 'won' || w.phase === 'lost') return null;
    if (w.phase === 'wave') return w.chapter.bosses.some((b) => b.round === w.round) ? 'boss' : 'battle';
    return 'calm';
  }

  private toggleSound(): void {
    const muted = this.sfx.toggleMute();
    this.pushMessage(muted ? '소리 끔 (N으로 다시 켜기)' : '소리 켬');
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
    if (!this.paused && !this.menuOpen && !this.deckPick) {
      const total = realDt * this.speed;
      const steps = Math.max(1, Math.ceil(total / (1 / 60)));
      for (let i = 0; i < steps; i++) w.step(total / steps);
    }
    if (w.phase === 'won' && !this.clearRecorded) {
      this.clearRecorded = true;
      this.progress = recordClear(w.chapter.id, starsFor(w.campHp));
      const r = recordChallenges(w.chapter.id, w);
      this.challenges = r.progress;
      this.freshChallenges = r.fresh.map(challengeId);
    }
    if (w.phase === 'lost' && w.endless && !this.endlessRecorded) {
      this.endlessRecorded = true;
      const before = this.endlessBest[w.chapter.id] ?? 0;
      this.endlessBest = recordEndless(w.chapter.id, w.endlessCleared);
      this.endlessNewBest = w.endlessCleared > before;
    }
    // 판 도중에 도전과제 조건을 어기면 한 번 알린다(진 판·끝없이 버티기는 알리지 않는다)
    if (w.phase !== 'lost' && !w.endless)
      for (const c of chapterChallenges(w.chapter.id)) {
        const id = challengeId(c);
        if (!this.failedNoticed.has(id) && challengeState(c, w) === 'failed') {
          this.failedNoticed.add(id);
          this.pushMessage(`도전과제 실패 — ${challengeName(c)}`, 'warn');
        }
      }
    this.bgm.update(this.musicMood(), this.sfx.muted);
    if (w.phase !== this.lastPhase) {
      if (w.phase === 'won') this.sfx.play('win');
      else if (w.phase === 'lost') this.sfx.play('lose');
      this.lastPhase = w.phase;
    }
    // 라운드가 끝나면 화살비 겨누기도 끝낸다
    if (this.mode.kind === 'rain' && w.phase !== 'wave') this.mode = { kind: 'none' };
    this.consumeEvents();

    this.drawEntities(realDt);
    this.drawUi(realDt);
  }

  private consumeEvents(): void {
    const w = this.world;
    for (const ev of w.events) {
      switch (ev.type) {
        case 'message': {
          const tone: Tone = ev.text.includes('쓰러졌다') ? 'warn' : ev.text.includes('켜졌다') || ev.text.includes('합류') || ev.text.includes('달려왔다') || ev.text.includes(': "') || ev.text.includes('물리쳤다') || ev.text.includes('막아 냈다') ? 'good' : ev.text.includes('나타났다') || ev.text.includes('무너졌다') ? 'warn' : 'info';
          this.pushMessage(ev.text.replace('🤝 ', ''), tone);
          break;
        }
        case 'explosion':
          this.effects.push({ kind: 'explosion', x: ev.x, y: ev.y, radius: ev.radius, life: 0.4, max: 0.4 });
          break;
        case 'pulse':
          this.effects.push({ kind: 'pulse', x: ev.x, y: ev.y, radius: ev.radius, life: 0.35, max: 0.35, tiles: ev.tiles });
          break;
        case 'bolt':
          this.effects.push({ kind: 'bolt', x: 0, y: 0, radius: 0, life: 0.22, max: 0.22, points: ev.points });
          break;
        case 'cloud':
          this.effects.push({ kind: 'cloud', x: ev.x, y: ev.y, radius: ev.radius, life: 0.6, max: 0.6 });
          break;
        case 'breath':
          // 얼린 적마다 하늘색 고리가 번쩍인다(서리 타워 효과 재사용)
          for (const f of ev.frozen) this.effects.push({ kind: 'pulse', x: f.x, y: f.y, radius: 0.6, life: 0.6, max: 0.6 });
          break;
        case 'drum':
          // 진지에서 금빛 북소리가 퍼져 나간다
          for (const k of [1, 2, 3]) {
            const c = w.map.camps[Math.floor(w.map.camps.length / 2)];
            this.effects.push({ kind: 'pulse', x: c.x + 0.5, y: c.y + 0.5, radius: k * 1.6, life: 0.4 + k * 0.2, max: 0.4 + k * 0.2, color: 0xffc94d });
          }
          break;
        case 'aid':
          for (const a of ev.healed) {
            this.effects.push({ kind: 'pulse', x: a.x, y: a.y, radius: 0.8, life: 0.7, max: 0.7, color: 0x7ee05a });
            const t = this.add
              .text(MAP_X + a.x * TILE, TOP + a.y * TILE - 24, `+${Math.round(a.amount)}`, { ...pf(14), color: '#a8f08a', stroke: '#12240c', strokeThickness: 4 })
              .setOrigin(0.5)
              .setDepth(4);
            this.floaters.push({ text: t, life: 1.1 });
          }
          break;
        case 'rain':
          this.effects.push({ kind: 'rain', x: ev.x, y: ev.y, radius: ev.radius, life: 0.5, max: 0.5 });
          break;
        case 'kill': {
          const bits = Array.from({ length: 8 }, (_, k) => {
            const a = (k / 8) * Math.PI * 2 + Math.random() * 0.4;
            const sp = 60 + Math.random() * 70;
            return { vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, size: 3 + Math.round(Math.random()) * 3 };
          });
          this.sfx.play('kill');
          this.effects.push({ kind: 'poof', x: ev.x, y: ev.y, radius: 0, life: 0.45, max: 0.45, bits, color: ENEMY_COLOR[ev.kind] ?? 0xf6eedb });
          if (ev.gold <= 0) break;
          const t = this.add
            .text(MAP_X + ev.x * TILE, TOP + ev.y * TILE, `+${ev.gold}`, { ...pf(11), color: UI.goldText, stroke: '#000000', strokeThickness: 3 })
            .setOrigin(0.5)
            .setDepth(4);
          this.floaters.push({ text: t, life: 0.8 });
          break;
        }
        case 'lantern':
          this.sfx.play(ev.what === 'lit' ? 'lanternLit' : 'lanternWake');
          break;
        case 'leak':
          this.sfx.play('leak');
          this.cameras.main.shake(140, 0.005);
          break;
        case 'skill': {
          const t = this.add
            .text(MAP_X + ev.x * TILE, TOP + ev.y * TILE - 30, ev.text, { ...pf(14), color: UI.goldText, stroke: '#3a1a10', strokeThickness: 4 })
            .setOrigin(0.5)
            .setDepth(4);
          this.floaters.push({ text: t, life: 0.9 });
          break;
        }
        case 'fall': {
          // 병사가 쓰러짐: 먼지가 일고 쓰러졌다는 글자
          const bits = Array.from({ length: 10 }, (_, k) => {
            const a = (k / 10) * Math.PI * 2;
            return { vx: Math.cos(a) * 70, vy: Math.sin(a) * 40 - 30, size: 4 };
          });
          this.effects.push({ kind: 'poof', x: ev.x, y: ev.y, radius: 0, life: 0.6, max: 0.6, bits, color: 0xbcae96 });
          const t = this.add
            .text(MAP_X + ev.x * TILE, TOP + ev.y * TILE - 20, '쓰러짐!', { ...pf(11), color: UI.red, stroke: '#000000', strokeThickness: 3 })
            .setOrigin(0.5)
            .setDepth(4);
          this.floaters.push({ text: t, life: 1.2 });
          this.sfx.play('leak');
          break;
        }
      }
    }
    w.events = [];
  }

  /** 텍스처 이름 앞머리(치비 카툰) */
  private get prefix(): string {
    return TOON_PREFIX;
  }

  /** 챕터 시작 연출: 전령이 길을 따라 야영지 앞까지 달려와 외치고, 야영지로 들어간다. 끝나면 챕터 띠를 띄운다 */
  private startIntro(banner: Banner): void {
    this.intro?.sprite.destroy();
    this.intro = null;
    const w = this.world;
    const path = w.routeFrom(0);
    if (!path.length) {
      this.banner = banner;
      return;
    }
    // 진지 앞 마지막 여섯 칸 + 진지(지금 적이 올 길을 따라)
    const tiles = path.slice(-7);
    const route = tiles.map((p) => ({ x: MAP_X + (p.x + 0.5) * TILE, y: TOP + (p.y + 0.8) * TILE }));
    const sprite = this.add.image(route[0].x, route[0].y, `${this.prefix}-herald-${this.world.chapter.id}-0`).setOrigin(0.5, 1).setScale(PX_SCALE).setDepth(1.9);
    this.intro = { route, start: this.time.now, sprite, banner };
  }

  /** 전령을 끝내고 챕터 띠를 띄운다(Space·전투 시작으로 건너뛸 수 있다) */
  private endIntro(): void {
    if (!this.intro) return;
    this.intro.sprite.destroy();
    this.banner = this.intro.banner;
    this.intro = null;
  }

  private drawIntro(): void {
    const g = this.fxG;
    g.clear();
    drawTerrainFx(g, this.world, this.time.now);
    if (this.intro && !drawHerald(this.ui, g, this.intro, this.prefix, this.world.chapter.id, this.time.now)) this.endIntro();
  }

  // ---------- 타워·적 그리기 ----------

  private drawEntities(realDt: number): void {
    const g = this.entG;
    const w = this.world;
    g.clear();
    const t = this.time.now / 1000;
    this.sprites.sync(w, this.speed, this.paused || this.menuOpen ? 0 : realDt);
    this.shadowG.clear();
    this.lanterns.draw(w, this.time.now);

    // 돌격 북소리가 울리는 동안 병사마다 금빛 물결이 솟는다
    if (w.drumLeft() > 0)
      for (const tw of w.towers) {
        const k = (t * 2.2 + tw.id * 0.3) % 1;
        const cx = tw.x * TILE + TILE / 2;
        const cy = TOP + (tw.y + 1) * TILE - 6;
        g.fillStyle(0xffa63d, 0.28).fillEllipse(cx, cy, 46, 18);
        g.lineStyle(3, 0xffd54a, 1 - k).strokeEllipse(cx, cy - k * 34, 40 + k * 10, 14 + k * 4);
      }

    for (const tw of w.towers) {
      if (tw.kind !== 'drum' && w.buffOf(tw) > 0) {
        g.lineStyle(2, 0xffc94d, 0.55 + 0.25 * Math.sin(t * 4));
        g.strokeEllipse(tw.x * TILE + TILE / 2, TOP + tw.y * TILE + TILE - 6, 38, 12);
      }
      if (tw.id === this.selectedTower) {
        const px = tw.x * TILE;
        const py = TOP + tw.y * TILE;
        const shape = w.shapeOfTower(tw);
        if (shape) this.drawShape(g, shape, 0xffd166, 0.32);
        else {
          g.lineStyle(2, 0x4a3f35, 0.7);
          g.strokeCircle(px + TILE / 2, py + TILE / 2, w.towerRange(tw) * TILE);
        }
        const minR = w.stats(tw).minRange;
        if (minR) {
          g.fillStyle(0xe76f51, 0.12);
          g.fillCircle(px + TILE / 2, py + TILE / 2, minR * TILE);
        }
        if (tw.level < MAX_LEVEL && !shape) {
          g.lineStyle(2, 0xe0a030, 0.5);
          g.strokeCircle(px + TILE / 2, py + TILE / 2, w.rangeAt(tw.kind, tw.level + 1, tw, tw.soldier) * TILE);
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
      const def = ENEMIES[e.kind];
      const r = def.radius * TILE;
      const bw = Math.max(24, r * 2);
      // 픽셀 체력 막대: 3픽셀 단위, 검은 테두리
      const bx = Math.round((e.x * TILE - bw / 2) / 3) * 3;
      const by = Math.round((this.sprites.enemyTop(e) - 9) / 3) * 3;
      const fill = Math.round(((bw - 6) * Math.max(0, e.hp)) / e.maxHp / 3) * 3;
      g.fillStyle(0x2a1d17, 1);
      g.fillRect(bx, by, bw, 9);
      g.fillStyle(0x5a2a2a, 1);
      g.fillRect(bx + 3, by + 3, bw - 6, 3);
      g.fillStyle(def.boss ? 0xff6b4a : 0x7ee05a, 1);
      g.fillRect(bx + 3, by + 3, fill, 3);
    }

    // 길막 병사 체력(27차): 맞고 있으면 머리 위에 막대(낮으면 붉게)
    for (const t of w.towers) {
      if (t.hp >= t.maxHp) continue;
      const bw = 40;
      const bx = t.x * TILE + TILE / 2 - bw / 2;
      const by = TOP + t.y * TILE - 6;
      const ratio = Math.max(0, t.hp / t.maxHp);
      g.fillStyle(0x0b0807, 1).fillRect(bx, by, bw, 8);
      g.fillStyle(0x3a2a20, 1).fillRect(bx + 2, by + 2, bw - 4, 4);
      g.fillStyle(ratio > 0.5 ? 0xe8c070 : ratio > 0.25 ? 0xe09040 : 0xd04030, 1).fillRect(bx + 2, by + 2, (bw - 4) * ratio, 4);
    }

    // 능력이 쌓이는 병사(도담의 속사 등): 발밑에 쌓인 만큼 금빛 칸이 켜진다
    for (const t of w.towers) {
      const ab = abilityOf(t);
      const pips = ab?.rule.pips?.(ab.a, t, w);
      if (!pips || pips.on <= 0) continue;
      const step = 8;
      const x0 = t.x * TILE + TILE / 2 - (pips.max * step) / 2;
      const y = TOP + (t.y + 1) * TILE - 1;
      g.fillStyle(0x2a1d17, 1).fillRoundedRect(x0 - 2, y - 2, pips.max * step + 3, 9, 3);
      for (let i = 0; i < pips.max; i++) g.fillStyle(i < pips.on ? (pips.on === pips.max ? 0xff9d3c : 0xffd54a) : 0x5a4a3c, 1).fillRect(x0 + i * step, y, step - 2, 5);
    }

    for (const p of w.projectiles) {
      // 픽셀 투사체: 3픽셀 격자에 맞춘 사각형
      const px = Math.round((p.x * TILE) / 3) * 3;
      const py = Math.round((TOP + p.y * TILE) / 3) * 3;
      if (p.kind === 'arrow') {
        g.fillStyle(0x2a1d17, 1);
        g.fillRect(px - 3, py - 3, 9, 6);
        g.fillStyle(0xe8d3a8, 1);
        g.fillRect(px - 3, py, 6, 3);
      } else if (p.kind === 'stone') {
        // 투석병의 돌: 보스를 노리는 큰 돌(망치)은 눈에 띄게 크다
        const target = w.enemies.find((e) => e.id === p.targetId);
        const ab = abilityOf(p.by);
        const r = target && (ab?.rule.damage?.(ab.a, p.by, target, w) ?? 1) > 1 ? 15 : 8;
        g.fillStyle(0x2a1d17, 1).fillCircle(px, py, r + 2);
        g.fillStyle(0x8f8578, 1).fillCircle(px, py, r);
        g.fillStyle(0xc4b9a6, 1).fillCircle(px - r * 0.3, py - r * 0.3, r * 0.45);
      } else {
        g.fillStyle(0x2a1d17, 1);
        g.fillRect(px - 6, py - 6, 12, 12);
        g.fillStyle(0xff8c42, 1);
        g.fillRect(px - 3, py - 3, 6, 6);
      }
    }

    this.effects = drawEffects(g, this.effects, realDt);
    this.floaters = this.floaters.filter((fl) => {
      fl.life -= realDt;
      fl.text.y -= 30 * realDt;
      fl.text.setAlpha(Math.max(0, fl.life / 0.8));
      if (fl.life <= 0) fl.text.destroy();
      return fl.life > 0;
    });

    // 적이 올 길. 병사를 세울 칸 위에 마우스를 두면 세운 뒤의 길을 미리 보여 준다
    const spot = this.mode.kind === 'soldier' && this.hover && w.checkSoldier(this.mode.id, this.hover).ok ? this.hover : null;
    drawRouteDots(g, w.allLanes(), spot ? w.previewBlock(spot).lanes : null, w.phase === 'build', this.time.now);
    drawChokes(g, w, this.time.now);

    // 타워 모드: 지을 수 있는 칸을 옅게 표시
    if (this.mode.kind === 'soldier') {
      const id = this.mode.id;
      for (let y = 0; y < ROWS; y++) {
        for (let x = 0; x < COLS; x++) {
          const r = w.checkSoldier(id, { x, y });
          // 골드만 부족한 칸도 지을 수 있는 자리로 보여 준다
          if (r.ok || r.reason === '골드가 부족해요') {
            g.fillStyle(0xffffff, w.terrainAt({ x, y }) === 'hill' ? 0.32 : 0.2);
            g.fillRoundedRect(x * TILE + 3, TOP + y * TILE + 3, TILE - 6, TILE - 6, 8);
          }
        }
      }
    }

    // 배치 미리보기(마우스가 맵을 벗어나거나 배치 모드가 끝나면 숨긴다)
    if (!this.hover || this.mode.kind !== 'soldier') this.sprites.hidePreview();
    if (this.hover && this.mode.kind === 'soldier') {
      const h = this.hover;
      const px = h.x * TILE;
      const py = TOP + h.y * TILE;
      const sid = this.mode.id;
      const kind = soldierById(sid).cls;
      const ok = w.checkSoldier(sid, h).ok;
      g.fillStyle(ok ? PLACE.ok : PLACE.bad, 0.3);
      g.fillRoundedRect(px, py, TILE, TILE, 8);
      this.sprites.showPreview(soldierKey(sid, kind, 1), MAP_X + px + TILE / 2, py + TILE + 4, ok);
      const shape = w.shapeOfTower({ kind, level: 1, x: h.x, y: h.y });
      if (shape) {
        this.drawShape(g, shape, ok ? 0x6ad86a : 0xe8506a, 0.3);
      } else {
        g.lineStyle(2, ok ? 0x2e7d32 : 0xb23a1f, 0.6);
        g.strokeCircle(px + TILE / 2, py + TILE / 2, w.rangeAt(kind, 1, h, sid) * TILE);
      }
      const minR = TOWERS[kind].levels[0].minRange;
      if (minR) {
        g.fillStyle(0xe76f51, 0.15);
        g.fillCircle(px + TILE / 2, py + TILE / 2, minR * TILE);
      }
    }
  }

  /** 칸 모양 범위를 칸마다 칠한다(길 칸은 더 진하게: 실제로 적이 지나가는 곳) */
  private drawShape(g: Phaser.GameObjects.Graphics, tiles: { x: number; y: number }[], color: number, alpha: number): void {
    const route = new Set(this.world.routeTiles().map((p) => `${p.x},${p.y}`));
    for (const q of tiles) {
      const onPath = route.has(`${q.x},${q.y}`);
      g.fillStyle(color, alpha * (onPath ? 1.6 : 0.7)).fillRect(q.x * TILE + 2, TOP + q.y * TILE + 2, TILE - 4, TILE - 4);
      g.lineStyle(1, color, Math.min(1, alpha * 3)).strokeRect(q.x * TILE + 2, TOP + q.y * TILE + 2, TILE - 4, TILE - 4);
    }
  }

  // ---------- UI (즉시 모드) ----------

  // 그리기 도구는 src/ui/kit.ts(UiKit)에 있다. 아래는 여러 그리기 함수가 짧게 부르도록 둔 위임이다.
  private label(x: number, y: number, s: string, opt?: LabelOpt): Phaser.GameObjects.Text {
    return this.ui.label(x, y, s, opt);
  }

  private hit(x: number, y: number, w: number, h: number, fn: () => void): void {
    this.ui.hit(x, y, w, h, fn);
  }

  private drawUi(dt: number): void {
    const g = this.uiG;
    this.modalG.clear();
    this.modalTopG.clear();
    g.clear();
    this.ui.begin();

    this.drawMapFrame(g);
    drawTopBar(this.ui, g, {
      world: this.world,
      muted: this.sfx.muted,
      speed: this.speed,
      paused: this.paused,
      toggleSound: () => this.toggleSound(),
      cycleSpeed: () => this.cycleSpeed(),
      togglePause: () => (this.paused = !this.paused),
      openMenu: () => (this.menuOpen = true),
    });
    drawPartyPanel(this.ui, g, {
      world: this.world,
      challenges: this.challenges,
      soldierKey: (id, kind, lv) => soldierKey(id, kind, lv),
      fitScale: (key, box, max) => this.fitScale(key, box, max),
      onPick: (id) => this.toggleMode({ kind: 'soldier', id }),
    });
    drawEnemyPanel(this.ui, g, {
      world: this.world,
      pointer: this.pointer,
      hover: this.hover,
      cardRects: this.cardRects,
      enemyKey: (kind, f) => enemyKey(kind, f),
      hasTexture: (key) => this.textures.exists(key),
      fitScale: (key, box, max) => this.fitScale(key, box, max),
    });
    // 챕터 소개 띠가 떠 있는 동안은 맵 이름표를 숨긴다(글자가 겹친다)
    if (!this.banner) {
      this.lanterns.drawLabels(this.ui, g, this.world);
      drawChokeLabels(this.ui, g, this.world);
    }
    drawBossBars(this.ui, g, this.world);
    this.drawBottomBar(g);
    drawTowerPopup(this.ui, g, {
      world: this.world,
      selectedTower: this.selectedTower,
      menuOpen: this.menuOpen,
      upgrade: () => this.upgradeSelected(),
      sell: () => this.sellSelected(),
      cycleAim: () => this.cycleAimSelected(),
    });
    this.drawPlaceHint(g);
    if (this.mode.kind === 'rain' && this.hover && !this.menuOpen) this.drawRainHint(g);
    this.toasts = drawToasts(this.ui, g, this.toasts, dt);
    // 타워를 고르거나 지으려 하면 띠를 걷는다(창과 겹치지 않게)
    this.banner = drawBanner(this.ui, g, this.banner, dt, this.world.round > 0 || this.selectedTower !== null || this.mode.kind !== 'none');
    this.drawIntro();
    drawEndModal(this.ui, this.modalG, {
      world: this.world,
      chapterIndex: this.chapterIndex,
      challenges: this.challenges,
      freshChallenges: this.freshChallenges,
      endlessBest: this.endlessBest,
      endlessNewBest: this.endlessNewBest,
      afterEnd: () => this.afterEnd(),
      continueEndless: () => this.continueEndless(),
    });
    if (this.deckPick && !this.menuOpen)
      drawDeckPick(this.ui, this.modalG, {
        world: this.world,
        pick: this.deckPick,
        view: this.deckView,
        setView: (view) => (this.deckView = view),
        pointer: this.pointer,
        soldierKey: (id, kind, lv) => soldierKey(id, kind, lv),
        fitScale: (key, box, max) => this.fitScale(key, box, max),
        toggle: (id) => this.toggleDeckPick(id),
        pickCommand: (kind) => this.pickCommand(kind),
        reset: () => (this.deckPick = defaultDeck(this.world.chapter)),
        confirm: () => this.confirmDeck(),
      });
    this.drawMenuModal();

    this.ui.end();
  }

  /** 맵 둘레 테두리(맵 그림 위에 겹쳐 가장자리를 정리한다) */
  private drawMapFrame(g: Phaser.GameObjects.Graphics): void {
    g.lineStyle(4, UI.frameDark, 1).strokeRect(MAP_X, TOP, MAP_W, MAP_H);
    g.lineStyle(2, UI.bronze, 1).strokeRect(MAP_X - 3, TOP - 3, MAP_W + 6, MAP_H + 6);
  }

  /** 아래 막대: 타워 카드 줄 + 전투 시작 */
  private drawBottomBar(g: Phaser.GameObjects.Graphics): void {
    const m = this.mode;
    this.cardRects = drawBottomBar(this.ui, g, {
      world: this.world,
      activeSoldier: m.kind === 'soldier' ? m.id : null,
      aimingRain: m.kind === 'rain',
      soldierKey: (id, kind, lv) => soldierKey(id, kind, lv),
      fitScale: (key, box, max) => this.fitScale(key, box, max),
      pickSoldier: (id) => this.toggleMode({ kind: 'soldier', id }),
      startRound: () => this.startRound(),
      useCommand: () => this.useCommand(),
    });
  }

  private drawRainHint(g: Phaser.GameObjects.Graphics): void {
    const { x, y } = this.pointer;
    const r = ARROW_RAIN.radius * TILE;
    const targets = this.world.rainTargets({ x: (x - MAP_X) / TILE, y: (y - TOP) / TILE });
    this.entG.fillStyle(0xffd54a, 0.18).fillCircle(x - MAP_X, y, r);
    this.entG.lineStyle(2, 0xffd54a, 0.9).strokeCircle(x - MAP_X, y, r);
    for (const e of targets) this.entG.lineStyle(2, 0xff7a8a, 0.9).strokeCircle(e.x * TILE, TOP + e.y * TILE, 10);

    const cx = Math.min(Math.max(x, MAP_X + 70), RIGHT_X - 70);
    const ty = y - r - 26 < TOP + 4 ? y + r + 8 : y - r - 26;
    const text = targets.length ? `명중 예상 ${targets.length}마리` : '대상 없음';
    const t = this.label(cx, ty, text, { ox: 0.5, color: targets.length ? UI.goldText : UI.bone, depth: 5 });
    g.fillStyle(UI.frameDark, 0.92).fillRoundedRect(cx - t.width / 2 - 6, ty - 3, t.width + 12, t.height + 6, 6);
  }

  /** 배치 미리보기 위 한 줄: 이 자리 보너스(지형·샘·북)와 닿는 길 칸 수 */
  private drawPlaceHint(g: Phaser.GameObjects.Graphics): void {
    const h = this.hover;
    if (!h || this.mode.kind !== 'soldier' || this.menuOpen) return;
    const sid = this.mode.id;
    const kind = soldierById(sid).cls;
    const w = this.world;
    if (!w.checkSoldier(sid, h).ok) return;
    const text = placementHints(w, kind, h, sid).join(' · ');
    if (!text) return;
    // 바로 옆 칸으로 비켜 가는 길을 가리지 않게 한 칸 띄운다
    const y = TOP + (h.y - 1) * TILE - 24;
    const ty = y < TOP + 4 ? TOP + (h.y + 2) * TILE + 6 : y;
    const t = this.label(0, ty, text, { ox: 0.5, color: UI.goldText, depth: 5 });
    const half = t.width / 2 + 10;
    const cx = Math.min(Math.max(MAP_X + h.x * TILE + TILE / 2, MAP_X + half), RIGHT_X - half);
    t.setX(cx);
    g.fillStyle(UI.frameDark, 0.85).fillRoundedRect(cx - t.width / 2 - 6, ty - 3, t.width + 12, t.height + 6, 6);
  }

  private drawMenuModal(): void {
    if (!this.menuOpen) return;
    const g = this.modalG;
    g.fillStyle(0x000000, 0.7).fillRect(0, 0, WIDTH, HEIGHT);
    // 메뉴 밖은 눌러도 아무 일 없게 막는다
    this.hit(0, 0, WIDTH, HEIGHT, () => {});
    if (this.codex)
      return drawCodex(this.ui, g, {
        tab: this.codex,
        sel: this.codexSel[this.codex],
        chapter: this.world.chapter,
        deck: this.deckPick ?? this.world.deck,
        gold: this.world.gold,
        hp: this.world.campHp,
        member: this.codexMember,
        setMember: (i) => (this.codexMember = i),
        filter: this.codexFilter,
        setFilter: (filter) => this.filterCodex(filter),
        setSel: (i) => {
          if (this.codex) this.codexSel[this.codex] = i;
          this.codexMember = 0;
        },
        open: (tab, index) => this.openCodex(tab, index),
        close: () => (this.codex = null),
        now: this.time.now,
        style: this.prefix,
        fitScale: (key, box, max) => this.fitScale(key, box, max),
      });
    drawMenu(this.ui, g, this.modalTopG, {
      chapterIndex: this.chapterIndex,
      progress: this.progress,
      challenges: this.challenges,
      close: () => (this.menuOpen = false),
      newGame: (i) => this.newGame(i),
      openCodex: (tab) => this.openCodex(tab),
    });
  }

  // ---------- 도감 ----------

  private filterCodex(filter: Filter): void {
    const chapter = this.world.chapter;
    const selected = enemyList(chapter, this.codexFilter)[this.codexSel.enemy];
    this.codexFilter = filter;
    const index = enemyList(chapter, filter).findIndex((e) => e.kind === selected?.kind);
    this.codexSel.enemy = Math.max(0, index);
  }

  private openCodex(kind: 'enemy' | 'tower', index?: number): void {
    this.codex = kind;
    if (index !== undefined) this.codexSel[kind] = index;
    this.codexMember = 0;
  }

  /** 그림을 box 안에 맞추는 배율 */
  private fitScale(key: string, box: number, max = 4): number {
    if (!this.textures.exists(key)) return 1;
    const img = this.textures.get(key).getSourceImage() as HTMLCanvasElement;
    return Math.min(box / img.width, box / img.height, max);
  }
}
