// 화면·입력·게임 루프. 규칙은 전부 logic/world.ts에 있고, 여기서는 그리기와 조작만 한다.
// 화면 배치: 위 상태 막대 · 왼쪽 일행 · 가운데 맵 · 오른쪽 적 정보 · 아래 타워 카드 줄.
// UI는 매 프레임 새로 그리는 방식(즉시 모드)이다. 글자·아이콘은 재사용 풀에서 꺼내 쓴다.
import Phaser from 'phaser';
import {
  ARROW_RAIN,
  FROST_BREATH,
  AIMED,
  AIM_NAMES,
  ROUND_EVENTS,
  roundEvent,
  CHAPTERS,
  PROLOGUE,
  towerOrigin,
  COLS,
  ENEMIES,
  enemyTraits,
  HEIGHT,
  HILL_RANGE_BONUS,
  CRYSTAL_DAMAGE_BONUS,
  PEDESTAL_DAMAGE_BONUS,
  PEDESTAL_RANGE_BONUS,
  MAP_X,
  MAX_LEVEL,
  HERO_LEVEL,
  towerLevel,
  towerName,
  josaIGa,
  ROWS,
  SELL_RATE,
  TILE,
  TOP,
  TOWERS,
  WIDTH,
  type EnemyKind,
  type TowerKind,
} from '../config';
import type { Point } from '../logic/grid';
import { Sfx } from '../audio/sfx';
import { CODEX_COLS, codexMove, codexTowerOrder } from '../ui/codexNav';
import { codexEnemyOrder, enemyCounterInfo, levelLine, terrainInfo, towerBlurb } from '../ui/infoText';
import { GLASS, MAP_BOTTOM, MAP_H, MAP_W, PLACE, RIGHT_X, UI, pf } from '../ui/theme';
import { buildWave } from '../logic/waves';
import { loadProgress, recordClear, starsFor, type Progress } from '../logic/progress';
import { challengeId, challengeName, challengeState, chapterChallenges, loadChallenges, recordChallenges, type ChallengeProgress } from '../logic/challenges';
import { World, type Enemy } from '../logic/world';
import { renderPixelMap } from '../pixel/mapArt';
import { Bgm, type Mood } from '../audio/bgm';
import { HERALD_LINES } from '../pixel/heralds';
import { ENEMY_COLOR, ENEMY_MOTION, ICON_SPRITES, STYLES, buildStyleSprites, type PixelStyle } from '../pixel/sprites';

type Mode = { kind: 'none' } | { kind: 'tower'; tower: TowerKind } | { kind: 'rain' };

interface Effect {
  kind: 'explosion' | 'pulse' | 'poof' | 'bolt' | 'cloud' | 'rain';
  /** pulse: 칸 모양 범위라면 번쩍일 칸들 */
  tiles?: { x: number; y: number }[];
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
  // 픽셀 아트 챕터용
  private mapImage: Phaser.GameObjects.Image | null = null;
  private towerSprites = new Map<number, { body: Phaser.GameObjects.Image; raft: Phaser.GameObjects.Image | null }>();
  private enemySprites = new Map<number, { img: Phaser.GameObjects.Image; lastX: number; flip: boolean; lastHp: number; flashUntil: number; born: number }>();
  private previewSprite: Phaser.GameObjects.Image | null = null;
  // 챕터 시작 연출(컨셉 방향 18차): 전령이 달려와 외치고 야영지로 들어간다
  private fxG!: Phaser.GameObjects.Graphics;
  private intro: { route: { x: number; y: number }[]; start: number; sprite: Phaser.GameObjects.Image; banner: { title: string; lines: string[]; life: number } } | null = null;
  // 도감
  private codex: 'enemy' | 'tower' | null = null;
  private codexSel = 0;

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
    else {
      // 저장된 진행이 있으면 아직 깨지 않은 첫 챕터부터 이어 한다
      const next = CHAPTERS.findIndex((c) => !this.progress[c.id]);
      this.chapterIndex = next === -1 ? CHAPTERS.length - 1 : next;
    }

    this.cameras.main.setBackgroundColor(UI.bg);
    // 픽셀 아트 스프라이트와 아이콘을 한 번만 만든다
    for (const [key, make] of ICON_SPRITES) if (!this.textures.exists(key)) this.textures.addCanvas(key, make().toCanvas());
    for (const style of Object.keys(STYLES) as PixelStyle[])
      for (const [key, cv] of buildStyleSprites(style)) if (!this.textures.exists(key)) this.textures.addCanvas(key, cv);
    // 맵에 속한 그림은 맵 왼쪽 끝(MAP_X)만큼 옮겨 그린다
    this.entG = this.add.graphics().setDepth(1.95).setPosition(MAP_X, 0);
    this.shadowG = this.add.graphics().setDepth(0.9).setPosition(MAP_X, 0);
    this.uiG = this.add.graphics().setDepth(2);
    this.modalG = this.add.graphics().setDepth(10);
    this.fxG = this.add.graphics().setDepth(1.92).setPosition(MAP_X, TOP);
    this.createVignette();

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
    this.clearRecorded = false;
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
    if (this.menuOpen || w.phase === 'won' || w.phase === 'lost') return;
    const tile = this.tileAt(p.x, p.y);
    if (!tile) return;
    const m = this.mode;
    if (m.kind === 'rain') {
      // 화살비는 칸 가운데가 아니라 누른 자리에 떨어진다
      const res = w.castRain({ x: (p.x - MAP_X) / TILE, y: (p.y - TOP) / TILE });
      if (res.ok) {
        this.sfx.play('rain');
        this.mode = { kind: 'none' };
      } else if (res.reason) {
        this.sfx.play('warn');
        this.pushMessage(res.reason, 'warn');
      }
    } else if (m.kind === 'tower') {
      const res = w.placeTower(m.tower, tile);
      if (res.ok) this.sfx.play('build');
      else if (res.reason) {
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

  /** 화살비 겨누기를 켜고 끈다(전투 중, 재사용 시간이 끝났을 때만) */
  private toggleRain(): void {
    const w = this.world;
    if (this.mode.kind === 'rain') {
      this.mode = { kind: 'none' };
      return;
    }
    if (w.phase !== 'wave') return this.pushMessage('화살비는 전투 중에만 쓸 수 있어요', 'warn');
    const left = w.rainCooldownLeft();
    if (left > 0) return this.pushMessage(`화살비는 ${Math.ceil(left)}초 뒤에 다시 쓸 수 있어요`, 'warn');
    this.toggleMode({ kind: 'rain' });
  }

  /** 얼음 숨결: 겨누지 않고 바로 맵 위 적 전부를 얼린다 */
  private castBreath(): void {
    const res = this.world.castBreath();
    if (!res.ok) return this.pushMessage(res.reason ?? '', 'warn');
    this.sfx.play('breath');
  }

  private upgradeSelected(): void {
    if (this.selectedTower === null) return;
    const res = this.world.upgradeTower(this.selectedTower);
    const t = this.world.towers.find((x) => x.id === this.selectedTower);
    if (res.ok) this.sfx.play('upgrade');
    if (res.ok && t && t.level < HERO_LEVEL) this.pushMessage(`${TOWERS[t.kind].name} ${t.level}단계`, 'good');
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
    if (res.ok && t) this.pushMessage(`${TOWERS[t.kind].name}: ${AIM_NAMES[t.aim ?? 'first']} 노림`, 'info');
    else if (res.reason) this.pushMessage(res.reason, 'warn');
  }

  private startRound(): void {
    const w = this.world;
    if (w.phase !== 'build') return;
    this.endIntro();
    const res = w.startRound();
    if (!res.ok) return;
    const boss = w.chapter.bosses.some((b) => b.round === w.round);
    this.sfx.play(boss ? 'boss' : 'round');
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
        this.codexSel = codexMove(this.codex, this.codexSel, e.code);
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
        this.toggleRain();
        break;
      case 'KeyW':
        this.castBreath();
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
    if (!this.paused && !this.menuOpen) {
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
    // 판 도중에 도전과제 조건을 어기면 한 번 알린다(진 판은 알리지 않는다)
    if (w.phase !== 'lost')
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
          const tone: Tone = ev.text.includes('합류') || ev.text.includes('달려왔다') || ev.text.includes(': "') || ev.text.includes('물리쳤다') || ev.text.includes('막아 냈다') ? 'good' : ev.text.includes('나타났다') || ev.text.includes('무너졌다') ? 'warn' : 'info';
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
        case 'leak':
          this.sfx.play('leak');
          this.cameras.main.shake(140, 0.005);
          break;
      }
    }
    w.events = [];
  }

  /** 이 챕터의 그림 버전 */
  private get art(): PixelStyle {
    return this.world.chapter.art;
  }

  /** 이 버전의 텍스처 이름 앞머리 */
  private get prefix(): string {
    return STYLES[this.art].prefix;
  }

  /** 픽셀 한 개를 화면에서 몇 배로 키우는지(12px 4배, 16px 3배, 24px 2배) */
  private get pxScale(): number {
    return 3 / STYLES[this.art].unit;
  }

  private towerKey(kind: TowerKind, lv: number): string {
    return `${this.prefix}-${kind}-${lv}`;
  }

  /** 카드·초상의 타워 그림 크기(16px 기준 2배 = 화면 32px 폭) */
  private towerIconScale(): number {
    return 2 / STYLES[this.art].unit;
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
    if (!path?.length) {
      this.banner = banner;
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
    this.banner = this.intro.banner;
    this.intro = null;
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
    this.enemySprites.forEach((s) => s.img.destroy());
    this.enemySprites.clear();
    this.previewSprite?.destroy();
    this.previewSprite = null;
    this.mapImage?.destroy();
    this.mapImage = null;
    const key = 'px-map';
    if (this.textures.exists(key)) this.textures.remove(key);
    this.textures.addCanvas(key, renderPixelMap(this.world, this.art, this.world.chapter.artTheme ?? 'forest'));
    this.mapImage = this.add.image(MAP_X, TOP, key).setOrigin(0, 0).setScale(this.pxScale).setDepth(0.5);
    this.previewSprite = this.add.image(0, 0, this.towerKey('arrow', 1)).setOrigin(0.5, 1).setScale(this.pxScale).setAlpha(0.6).setDepth(1.5).setVisible(false);
  }

  /** 스프라이트 챕터: 타워·적 그림을 규칙 상태에 맞춘다 */
  private syncPixelSprites(): void {
    const w = this.world;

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
      else if (slow === 0) s.img.setTint(0x7fc8ff); // 얼음 숨결로 꽁꽁 언 적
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

  // ---------- 타워·적 그리기 ----------

  private drawEntities(realDt: number): void {
    const g = this.entG;
    const w = this.world;
    g.clear();
    const t = this.time.now / 1000;
    this.syncPixelSprites();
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
      const def = ENEMIES[e.kind];
      const r = def.radius * TILE;
      const bw = Math.max(24, r * 2);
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
      } else {
        g.fillStyle(0x2a1d17, 1);
        g.fillRect(px - 6, py - 6, 12, 12);
        g.fillStyle(0xff8c42, 1);
        g.fillRect(px - 3, py - 3, 6, 6);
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
      } else if (ef.kind === 'rain') {
        // 화살비: 둘레가 번쩍이고 화살 줄기가 위에서 떨어져 꽂힌다
        const cx = ef.x * TILE;
        const cy = TOP + ef.y * TILE;
        const r = ef.radius * TILE;
        g.fillStyle(0xfff1c2, 0.22 * k).fillCircle(cx, cy, r);
        g.lineStyle(2, 0xffd54a, 0.8 * k).strokeCircle(cx, cy, r);
        const fall = 1 - k;
        for (let i = 0; i < 12; i++) {
          const a = i * 2.39996;
          const d = r * Math.sqrt((i + 0.5) / 12);
          const ax = cx + Math.cos(a) * d;
          const ay = cy + Math.sin(a) * d * 0.8;
          const top = ay - 40 * (1 - Math.min(1, fall * 2 + (i % 3) * 0.15));
          g.lineStyle(2, 0x2a1d17, k).lineBetween(ax, top - 12, ax, top);
          g.fillStyle(0xe8d3a8, k).fillRect(ax - 2, top - 14, 4, 3);
        }
      } else if (ef.kind === 'cloud') {
        g.fillStyle(0x7ad84a, 0.18 * k);
        g.fillCircle(ef.x * TILE, TOP + ef.y * TILE, ef.radius * TILE * (0.7 + (1 - k) * 0.3));
      } else if (ef.tiles) {
        // 칸 모양 서리: 범위 칸이 하늘색으로 번쩍인다
        g.fillStyle(0x9ad1ff, 0.35 * k);
        for (const q of ef.tiles) g.fillRect(q.x * TILE + 3, TOP + q.y * TILE + 3, TILE - 6, TILE - 6);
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

    // 갈림길이 있는 맵: 전투 전에는 적이 갈 두 갈래를 점선으로 보여 준다
    if (w.phase === 'build' && w.map.routes.length > w.map.nests.length) {
      const dash = (this.time.now / 120) % 1;
      for (const l of w.lanes)
        for (let i = 1; i < l.pts.length; i++)
          for (let k = 0; k < 2; k++) {
            const f = (k + dash) / 2;
            const x = (l.pts[i - 1].x + (l.pts[i].x - l.pts[i - 1].x) * f) * TILE;
            const y = TOP + (l.pts[i - 1].y + (l.pts[i].y - l.pts[i - 1].y) * f) * TILE;
            g.fillStyle(0x2a1e2e, 0.6).fillCircle(x, y, 5);
            g.fillStyle(0xffe07a, 0.6).fillCircle(x, y, 3.5);
          }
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

    // 화살비 겨누기: 마우스 자리에 맞을 범위를 그린다
    if (this.mode.kind === 'rain' && this.hover) {
      const cx = this.pointer.x - MAP_X;
      const cy = this.pointer.y;
      const r = ARROW_RAIN.radius * TILE;
      g.fillStyle(0xffd54a, 0.18).fillCircle(cx, cy, r);
      g.lineStyle(2, 0xffd54a, 0.9).strokeCircle(cx, cy, r);
      for (const e of w.enemies)
        if (w.targetable(e) && Math.hypot(e.x * TILE - cx, TOP + e.y * TILE - cy) <= r) g.lineStyle(2, 0xff7a8a, 0.9).strokeCircle(e.x * TILE, TOP + e.y * TILE, 10);
    }

    // 배치 미리보기
    if (this.hover && this.mode.kind === 'tower') {
      const h = this.hover;
      const px = h.x * TILE;
      const py = TOP + h.y * TILE;
      const kind = this.mode.tower;
      const ok = w.checkTower(kind, h).ok;
      g.fillStyle(ok ? PLACE.ok : PLACE.bad, 0.3);
      g.fillRoundedRect(px, py, TILE, TILE, 8);
      if (this.previewSprite) {
        this.previewSprite
          .setTexture(this.towerKey(kind, 1))
          .setPosition(MAP_X + px + TILE / 2, py + TILE)
          .setVisible(ok);
      }
      const shape = w.shapeOfTower({ kind, level: 1, x: h.x, y: h.y });
      if (shape) {
        this.drawShape(g, shape, ok ? 0x6ad86a : 0xe8506a, 0.3);
      } else {
        g.lineStyle(2, ok ? 0x2e7d32 : 0xb23a1f, 0.6);
        g.strokeCircle(px + TILE / 2, py + TILE / 2, w.rangeAt(kind, 1, h) * TILE);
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
    const w = this.world;
    for (const q of tiles) {
      const onPath = w.isPath(q);
      g.fillStyle(color, alpha * (onPath ? 1.6 : 0.7)).fillRect(q.x * TILE + 2, TOP + q.y * TILE + 2, TILE - 4, TILE - 4);
      g.lineStyle(1, color, Math.min(1, alpha * 3)).strokeRect(q.x * TILE + 2, TOP + q.y * TILE + 2, TILE - 4, TILE - 4);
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
    this.drawBossBars(g);
    this.drawBottomBar(g);
    this.drawTowerPopup(g);
    this.drawToasts(g, dt);
    this.drawBanner(g, dt);
    this.drawIntro();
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
    this.button(g, WIDTH - 352, by, 80, 26, this.sfx.muted ? '소리 꺼짐' : '소리', () => this.toggleSound(), { state: this.sfx.muted ? 'on' : 'normal' });
    this.button(g, WIDTH - 266, by, 80, 26, `배속 x${this.speed}`, () => this.cycleSpeed(), { state: this.speed > 1 ? 'on' : 'normal' });
    this.button(g, WIDTH - 180, by, 80, 26, this.paused ? '계속' : '일시정지', () => (this.paused = !this.paused), { state: this.paused ? 'on' : 'normal' });
    this.button(g, WIDTH - 94, by, 80, 26, '메뉴', () => (this.menuOpen = true));
  }

  /** 왼쪽 기둥: 일행 초상 */
  private drawParty(g: Phaser.GameObjects.Graphics): void {
    const w = this.world;
    this.frame(g, 0, TOP, MAP_X - 6, MAP_H);
    this.label(16, TOP + 14, '일행', { size: 14, color: UI.goldText });
    const rows: { name: string; sub: string; icon: string; ok: boolean }[] = [{ name: '나 (견습 종지기)', sub: '아처 타워', icon: this.towerKey('arrow', 1), ok: true }];
    for (const c of w.chapter.companions) {
      const ok = w.has(c.id);
      const icon = 'tower' in c.unlock ? this.towerKey(c.unlock.tower, 1) : `${this.prefix}-raft`;
      rows.push({ name: ok ? c.name : '???', sub: ok ? c.short : `${c.afterRound}라운드 뒤 합류`, icon, ok });
    }
    // 일행이 많으면(최대 8명) 줄 간격을 줄여 '이번 목표' 칸과 겹치지 않게 한다
    const list = chapterChallenges(w.chapter.id);
    const chTop = MAP_BOTTOM - 164 - (list.length ? 30 + list.length * 18 : 0);
    const room = chTop - (TOP + 42);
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

    // 도전과제: 금색 칸은 달성(이번 판 또는 예전), 흐린 줄은 이번 판에서 실패
    if (list.length) {
      const saved = new Set(this.challenges[w.chapter.id] ?? []);
      g.fillStyle(UI.bronze, 1).fillRect(12, chTop - 6, MAP_X - 30, 1);
      this.label(16, chTop + 2, `도전과제 ${list.filter((c) => saved.has(challengeId(c))).length}/${list.length}`, { size: 14, color: UI.goldText });
      list.forEach((c, i) => {
        const y = chTop + 26 + i * 18;
        const st = challengeState(c, w);
        const got = st === 'done' || saved.has(challengeId(c));
        g.fillStyle(UI.frameDark, 1).fillRect(16, y + 1, 11, 11);
        g.fillStyle(got ? UI.gold : st === 'failed' ? UI.blood : UI.inset, 1).fillRect(18, y + 3, 7, 7);
        const t = this.label(32, y, challengeName(c), { color: st === 'failed' ? UI.faint : got ? UI.goldText : UI.bone });
        if (st === 'failed') g.fillStyle(UI.bloodLight, 0.8).fillRect(32, y + 7, t.width, 1);
      });
    }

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
      const ek = this.enemyKey(kind, 0);
      if (this.textures.exists(ek)) this.icon(x0 + 27, y + 15, ek, { scale: (def.boss ? 1 : 1.5) / STYLES[this.art].unit });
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
      body = towerBlurb(card.tower) + `\n피해 ${s.damage || '-'} · 사거리 ${s.range}`;
    } else if (this.pointer.x >= x0 && rows.some((r) => this.pointer.y >= r.y && this.pointer.y < r.y + 34)) {
      // 적 목록에 마우스를 올리면 특성과 상성(어떤 타워가 잘 듣는지)
      const kind = rows.find((r) => this.pointer.y >= r.y && this.pointer.y < r.y + 34)!.kind;
      title = ENEMIES[kind].name;
      body = enemyCounterInfo(kind);
    } else if (this.hover) body = terrainInfo(this.world, this.hover);
    this.label(x0 + 14, infoY, title, { size: 14, color: UI.goldText });
    this.label(x0 + 14, infoY + 22, body, { color: UI.dim, wrap: cw - 30 });
  }

  /** 아래 막대: 타워 카드 줄 + 전투 시작 */
  private drawBottomBar(g: Phaser.GameObjects.Graphics): void {
    const w = this.world;
    const y0 = MAP_BOTTOM + 6;
    g.fillStyle(UI.frameDark, 1).fillRect(0, y0, WIDTH, HEIGHT - y0);
    g.fillStyle(UI.bronze, 1).fillRect(0, y0 + 2, WIDTH, 1);
    g.fillStyle(UI.panel, 1).fillRect(0, y0 + 3, WIDTH, HEIGHT - y0 - 3);

    // 왼쪽: 조작 안내
    this.label(16, y0 + 14, 'U 강화 · S 판매 · T 노림\nQ 화살비 · W 얼음 숨결 · F 배속\nP 정지 · N 소리 · Esc 취소 · M 메뉴', { color: UI.faint });

    // 가운데: 타워 카드
    const kinds = w.chapterTowers();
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
      // 전투 중에는 이 자리가 위 화살비·아래 얼음 숨결 버튼이 된다(남은 재사용 시간은 왼쪽에서 차오르는 막대)
      const bh = (ch - 12) / 2;
      const skill = (y: number, title: string, left: number, cooldown: number, ready: string, on: boolean, fn: () => void) => {
        this.button(g, bx, y, bw, bh, '', fn, { state: left > 0 ? 'off' : on ? 'on' : 'normal' });
        if (left > 0) g.fillStyle(UI.bronze, 0.35).fillRect(bx + 4, y + 4, (bw - 8) * (1 - left / cooldown), bh - 8);
        this.label(bx + 10, y + bh / 2, title, { oy: 0.5, color: left > 0 ? UI.dim : UI.goldText });
        this.label(bx + bw - 10, y + bh / 2, left > 0 ? `${Math.ceil(left)}초` : ready, { ox: 1, oy: 0.5, color: UI.faint });
      };
      const aiming = this.mode.kind === 'rain';
      skill(cy + 4, aiming ? '맵을 누르세요' : 'Q 화살비', w.rainCooldownLeft(), ARROW_RAIN.cooldown, aiming ? '' : `피해 ${w.rainDamage()}`, aiming, () => this.toggleRain());
      skill(cy + 8 + bh, 'W 얼음 숨결', w.breathCooldownLeft(), FROST_BREATH.cooldown, `${FROST_BREATH.seconds}초 멈춤`, false, () => this.castBreath());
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
    const shaped = w.usesShape(sel.kind);
    if (shaped) lines.push('범위: 둘레 칸');
    if (ground === 'hill') lines.push(shaped ? '언덕: 범위 한 칸 더' : `언덕: 사거리 +${HILL_RANGE_BONUS}`);
    if (ground === 'crystal') lines.push(`수정 밭: 피해 +${Math.round(CRYSTAL_DAMAGE_BONUS * 100)}%`);
    if (ground === 'pedestal') lines.push(`받침돌: 사거리 +${PEDESTAL_RANGE_BONUS}, 피해 +${Math.round(PEDESTAL_DAMAGE_BONUS * 100)}%`);
    if (sel.kind !== 'drum') lines.push(`이번 판 준 피해 ${Math.round(sel.dealt ?? 0)}`);
    const hero = w.nextIsHero(sel);
    if (hero) lines.push(`영웅 소환 가능: ${w.heroLimit() - w.heroCount()}명 남음 (이 챕터 ${w.heroLimit()}명)`);
    if (cost !== null) {
      const n = towerLevel(sel.kind, sel.level + 1);
      lines.push(`${hero ? towerName(sel.kind, HERO_LEVEL) : '다음 단계'}: ${levelLine(sel.kind, n)}`);
    }

    // 칸 모양 범위 타워: 사거리 숫자 대신 범위 칸 수
    if (shaped) {
      const cur = w.shapeOfTower(sel)?.length ?? 0;
      const nxt = cost !== null ? (w.shapeOfTower({ ...sel, level: sel.level + 1 })?.length ?? 0) : 0;
      let first = true;
      for (let i = 0; i < lines.length; i++) {
        if (!/사거리 [+\d.]+/.test(lines[i])) continue;
        lines[i] = lines[i].replace(/사거리 [+\d.]+/, first ? `범위 ${cur}칸` : `범위 ${nxt}칸`);
        first = false;
      }
    }
    const aimed = AIMED.includes(sel.kind);
    const pw = 230;
    const ph = 64 + lines.length * 16 + 40 + (aimed ? 34 : 0);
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
    if (aimed) this.button(g, px + 12, by - 34, pw - 24, 28, `노림: ${AIM_NAMES[sel.aim ?? 'first']} (T로 바꾸기)`, () => this.cycleAimSelected());
    const heroFull = hero && w.heroCount() >= w.heroLimit();
    this.button(g, px + 12, by, half, 28, cost === null ? '최고 단계' : heroFull ? '영웅 자리 없음' : hero ? `영웅 소환 ${cost}G` : `강화 ${cost}G`, () => this.upgradeSelected(), {
      state: cost === null || heroFull || w.gold < cost ? 'off' : 'on',
    });
    this.button(g, px + 22 + half, by, half, 28, `판매 +${Math.floor(sel.invested * SELL_RATE)}G`, () => this.sellSelected());
  }

  /** 살아 있는 보스의 큰 체력 막대(맵 아래쪽 가운데). 여럿이면 위로 쌓는다 */
  private drawBossBars(g: Phaser.GameObjects.Graphics): void {
    const w = this.world;
    if (w.phase !== 'wave') return;
    const bosses = w.enemies.filter((e) => e.hp > 0 && ENEMIES[e.kind].boss);
    const bw = 420;
    const bh = 34;
    const x = MAP_X + MAP_W / 2 - bw / 2;
    bosses.forEach((e, i) => {
      const y = MAP_BOTTOM - 12 - bh - i * (bh + 6);
      const ratio = Math.max(0, Math.min(1, e.hp / e.maxHp));
      g.fillStyle(UI.frameDark, 0.85).fillRect(x, y, bw, bh);
      g.fillStyle(UI.bloodLight, 1).fillRect(x, y, 3, bh).fillRect(x + bw - 3, y, 3, bh);
      // 체력 칸: 3픽셀 단위로 맞춰 다른 픽셀 막대와 결을 맞춘다
      const inner = bw - 24;
      const fill = Math.round((inner * ratio) / 3) * 3;
      g.fillStyle(0x5a2a2a, 1).fillRect(x + 12, y + 22, inner, 6);
      g.fillStyle(0xff6b4a, 1).fillRect(x + 12, y + 22, fill, 6);
      g.fillStyle(0xffffff, 0.25).fillRect(x + 12, y + 22, fill, 2);
      this.label(x + 12, y + 5, ENEMIES[e.kind].name, { color: UI.red, depth: 4 });
      this.label(x + bw - 12, y + 5, `${Math.ceil(ratio * 100)}%`, { color: UI.bone, ox: 1, depth: 4 });
    });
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
    // 타워를 고르거나 지으려 하면 띠를 걷는다(창과 겹치지 않게)
    if (b.life <= 0 || this.world.round > 0 || this.selectedTower !== null || this.mode.kind !== 'none') {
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
    const ph = 294;
    const px = MAP_X + MAP_W / 2 - pw / 2;
    const py = TOP + MAP_H / 2 - ph / 2;
    this.frame(g, px, py, pw, ph, UI.panel, w.phase === 'won' ? UI.bronzeLight : UI.bloodLight);
    const won = w.phase === 'won';
    const finalBoss = w.chapter.bosses.find((b) => b.round === w.finalRound);
    this.label(px + pw / 2, py + 42, won ? `${w.chapter.title} — 종이 울렸다` : '야영지가 무너졌다', { size: 22, ox: 0.5, oy: 0.5, color: won ? UI.goldText : UI.red, depth: 11 });
    const body = won
      ? `${w.chapter.outro}\n\n${finalBoss ? `${ENEMIES[finalBoss.kind].name}이(가) 물러났다. ` : ''}남은 체력 ${w.campHp}/20${next ? '\n순례단은 다시 흩어져 앞길을 살피러 간다.' : ''}`
      : `${w.round}번째 무리를 막지 못하고 야영지가 무너졌다.\n종은 아직 멈춰 있다. 처음부터 다시 버텨 보자.`;
    if (won) this.drawStars(g, px + pw / 2, py + 72, starsFor(w.campHp), 9);
    this.label(px + pw / 2, py + 124, body, { ox: 0.5, oy: 0.5, align: 'center', color: UI.bone, depth: 11, wrap: pw - 60 });
    const mvp = w.topTower();
    if (mvp) this.label(px + pw / 2, py + ph - 100, `가장 활약한 타워: ${towerName(mvp.kind, mvp.level)} — 피해 ${Math.round(mvp.dealt!)}`, { ox: 0.5, oy: 0.5, color: UI.goldText, depth: 11 });
    if (won) {
      const list = chapterChallenges(w.chapter.id);
      const fresh = list.filter((c) => this.freshChallenges.includes(challengeId(c))).map(challengeName);
      const saved = (this.challenges[w.chapter.id] ?? []).length;
      const line = fresh.length ? `도전과제 달성! ${fresh.join(' · ')} (${saved}/${list.length})` : `도전과제 ${saved}/${list.length}`;
      this.label(px + pw / 2, py + ph - 76, line, { ox: 0.5, oy: 0.5, color: fresh.length ? UI.goldText : UI.dim, depth: 11 });
    }
    const label = won && next ? `${next.id}챕터로 (Space)` : '다시 하기 (Space)';
    this.button(g, px + pw / 2 - 110, py + ph - 56, 220, 36, label, () => this.afterEnd(), { state: won ? 'on' : 'danger', size: 14, depth: 11 });
  }

  /** 별점 3칸을 (cx, cy) 가운데에 그린다. 받은 별은 금색, 못 받은 별은 어둡게 */
  private drawStars(g: Phaser.GameObjects.Graphics, cx: number, cy: number, count: number, r: number): void {
    for (let i = 0; i < 3; i++) {
      const x = cx + (i - 1) * r * 2.4;
      const pts: Phaser.Math.Vector2[] = [];
      for (let k = 0; k < 10; k++) {
        const a = -Math.PI / 2 + (k * Math.PI) / 5;
        const rr = k % 2 === 0 ? r : r * 0.45;
        pts.push(new Phaser.Math.Vector2(Math.round(x + Math.cos(a) * rr), Math.round(cy + Math.sin(a) * rr)));
      }
      g.fillStyle(i < count ? UI.gold : UI.inset, 1).fillPoints(pts, true);
    }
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
    this.label(px + 40, py + 262, '도감', { size: 14, color: UI.goldText, depth: 11 });
    this.button(g, px + 40, py + 288, pw / 2 - 50, 34, '몬스터 도감', () => this.openCodex('enemy'), { size: 14, depth: 11 });
    this.button(g, px + pw / 2 + 10, py + 288, pw / 2 - 50, 34, '타워 도감', () => this.openCodex('tower'), { size: 14, depth: 11 });
    this.label(px + pw / 2, py + 32, '메뉴', { size: 22, ox: 0.5, oy: 0.5, color: UI.goldText, depth: 11 });
    this.button(g, px + 40, py + 62, pw / 2 - 50, 34, '계속하기', () => (this.menuOpen = false), { state: 'on', size: 14, depth: 11 });
    this.button(g, px + pw / 2 + 10, py + 62, pw / 2 - 50, 34, '이 챕터 처음부터', () => this.newGame(this.chapterIndex), { state: 'danger', size: 14, depth: 11 });
    this.label(px + 40, py + 120, '챕터 선택', { size: 14, color: UI.goldText, depth: 11 });
    const bw = 68;
    CHAPTERS.forEach((ch, i) => {
      const bx = px + 40 + (i % 5) * (bw + 8);
      const by = py + 146 + Math.floor(i / 5) * 54;
      this.button(g, bx, by, bw, 34, `${ch.id}`, () => this.newGame(i), { state: i === this.chapterIndex ? 'on' : 'normal', size: 14, depth: 11 });
      this.drawStars(g, bx + bw / 2, by + 42, this.progress[ch.id] ?? 0, 5);
      // 도전과제 달성 수(작은 칸)
      const total = chapterChallenges(ch.id).length;
      const got = (this.challenges[ch.id] ?? []).length;
      for (let k = 0; k < total; k++) g.fillStyle(k < got ? 0xa8e88a : UI.inset, 1).fillRect(bx + bw / 2 - (total * 8) / 2 + k * 8 + 1, by + 50, 6, 3);
    });
    this.label(px + pw / 2, py + ph - 34, '다시 시작하거나 챕터를 바꾸면 지금 진행은 사라집니다.', { ox: 0.5, oy: 0.5, color: UI.faint, depth: 11 });
  }

  // ---------- 도감 ----------

  private openCodex(kind: 'enemy' | 'tower'): void {
    this.codex = kind;
    this.codexSel = 0;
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
      const list = codexEnemyOrder();
      this.codexSel = Math.min(this.codexSel, list.length - 1);
      const cell = 66;
      const gx = px + 30;
      const gy = py + 76;
      list.forEach((e, i) => {
        const cols = CODEX_COLS.enemy;
        const cx = gx + (i % cols) * (cell + 6);
        const cy = gy + Math.floor(i / cols) * (cell + 6);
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
      this.label(dx, dy + 232, enemyCounterInfo(sel.kind), { color: UI.bone, depth: 11, wrap: pw - (dx - px) - 40 });
      if (def.lore) {
        this.label(dx, dy + 320, '사연', { size: 14, color: UI.goldText, depth: 11 });
        this.label(dx, dy + 346, def.lore, { color: UI.dim, depth: 11, wrap: pw - (dx - px) - 40 });
      }
      return;
    }

    // 타워 도감
    const kinds = codexTowerOrder();
    this.codexSel = Math.min(this.codexSel, kinds.length - 1);
    const cell = 108;
    const gx = px + 30;
    const gy = py + 80;
    kinds.forEach((kind, i) => {
      const cols = CODEX_COLS.tower;
      const cx = gx + (i % cols) * (cell + 10);
      const cy = gy + Math.floor(i / cols) * (cell + 34);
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
    this.label(dx, dy + 56, towerBlurb(kind), { color: UI.bone, depth: 11, wrap: pw - (dx - px) - 40 });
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
      lines.push(...levelLine(kind, L).split(' · '));
      if (L.cooldown) lines.push(`재사용 ${L.cooldown}초`);
      if (L.minRange) lines.push(`${L.minRange}칸 안은 못 맞힘`);
      this.label(bx + 12, by + 168, lines.join('\n'), { color: UI.bone, depth: 11, wrap: cw - 20 });
    }
    this.label(gx, py + ph - 34, '칸을 누르거나 방향키로 고른다.', { color: UI.faint, depth: 11 });
  }
}
