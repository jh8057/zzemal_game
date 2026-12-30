// 맵 그림과 병사·적 스프라이트: 챕터가 바뀔 때 새로 준비하고, 매 프레임 규칙 상태(World)에 맞춘다.
// GameScene에서 떼어 냈다(mapOverlays.ts와 같은 방식). 규칙 상태는 읽기만 하고 바꾸지 않는다.
import Phaser from 'phaser';
import { ENEMIES, MAP_X, TILE, TOP, type EnemyKind, type TowerKind } from '../config';
import type { Enemy, World } from '../logic/world';
import { ENEMY_MOTION } from '../pixel/sprites';
import { TOON_PREFIX } from '../art/toon';
import { renderToonMap } from '../art/toonMap';
import { ENEMY_FRAMES } from '../art/shadowArmy';
import { ChapterAmbience } from './terrainFx';

/** 그림을 화면에서 줄이는 배율(한 칸 96px 그림 → 48px) */
export const PX_SCALE = 0.5;

function isBlinking(time: number, id: number): boolean {
  return (time + id * 1.37) % 4.3 < 0.16;
}

/** 화면에서 깡충 뛰는 덩어리 적 */
const BLOB_KINDS = new Set<EnemyKind>(['jelly', 'jellet', 'jellyking']);

/** 병과 대표 그림(그 병과 첫 병사) */
export function towerKey(kind: TowerKind, lv: number): string {
  return `${TOON_PREFIX}-${kind}-${lv}`;
}

/** 병사 그림(soldier가 ''이면 병과 대표) */
export function soldierKey(soldier: string, kind: TowerKind, lv: number): string {
  return soldier ? `${TOON_PREFIX}-s-${soldier}-${lv}` : towerKey(kind, lv);
}

/** 적 걸음 그림 한 장 */
export function enemyKey(kind: EnemyKind, frame: number): string {
  return `${TOON_PREFIX}-${kind}-${frame}`;
}

type EnemySprite = { img: Phaser.GameObjects.Image; lastX: number; flip: boolean; lastHp: number; flashUntil: number; born: number };

export class UnitSprites {
  private idleTime = 0;
  private mapImage: Phaser.GameObjects.Image | null = null;
  private towers = new Map<number, Phaser.GameObjects.Image>();
  private enemies = new Map<number, EnemySprite>();
  private preview: Phaser.GameObjects.Image | null = null;

  private ambience: ChapterAmbience;

  constructor(private scene: Phaser.Scene) { this.ambience = new ChapterAmbience(scene); }

  /** 챕터가 바뀔 때 맵 그림과 스프라이트를 새로 준비한다 */
  reset(w: World): void {
    this.towers.forEach((s) => s.destroy());
    this.towers.clear();
    this.enemies.forEach((s) => s.img.destroy());
    this.enemies.clear();
    this.preview?.destroy();
    this.mapImage?.destroy();
    const { add, textures } = this.scene;
    const key = 'px-map';
    if (textures.exists(key)) textures.remove(key);
    textures.addCanvas(key, renderToonMap(w, w.chapter.artTheme ?? 'forest'));
    this.mapImage = add.image(MAP_X, TOP, key).setOrigin(0, 0).setScale(PX_SCALE).setDepth(0.5);
    this.ambience.reset(w);
    this.preview = add.image(0, 0, towerKey('arrow', 1)).setOrigin(0.5, 1).setScale(PX_SCALE).setAlpha(0.6).setDepth(1.5).setVisible(false);
  }

  /** 배치 미리보기 병사. visible이 false면 숨긴다. (x, y)는 그림 발밑 화면 좌표 */
  showPreview(key: string, x: number, y: number, visible: boolean): void {
    this.preview?.setTexture(key).setPosition(x, y).setVisible(visible);
  }

  hidePreview(): void {
    this.preview?.setVisible(false);
  }

  /** 적 그림의 머리 높이(화면 픽셀). 체력 막대를 그 위에 둔다 */
  enemyTop(e: Enemy): number {
    const s = this.enemies.get(e.id);
    return s ? s.img.y - s.img.displayHeight * s.img.originY : TOP + e.y * TILE - ENEMIES[e.kind].radius * TILE;
  }

  /** 타워·적 그림을 규칙 상태에 맞춘다. speed = 게임 배속(걸음 그림 속도) */
  sync(w: World, speed: number, idleDt: number): void {
    this.idleTime += idleDt;
    this.ambience.sync(w, idleDt);
    this.syncTowers(w);
    this.syncEnemies(w, speed);
  }

  private syncTowers(w: World): void {
    const seen = new Set<number>();
    for (const tw of w.towers) {
      seen.add(tw.id);
      const bx = MAP_X + tw.x * TILE + TILE / 2;
      const by = TOP + (tw.y + 1) * TILE;
      let s = this.towers.get(tw.id);
      if (!s) {
        s = this.scene.add.image(bx, by, soldierKey(tw.soldier, tw.kind, 1)).setOrigin(0.5, 1).setScale(PX_SCALE);
        this.towers.set(tw.id, s);
      }
      const base = soldierKey(tw.soldier, tw.kind, tw.level);
      // 개별 병사의 눈 깜빡임을 엇갈리게 하고 일시정지 중에는 동작도 멈춘다.
      const key = tw.soldier && isBlinking(this.idleTime, tw.id) ? `${base}-blink` : base;
      if (s.texture.key !== key && this.scene.textures.exists(key)) s.setTexture(key);
      s.setPosition(bx, by + 4).setDepth(1 + tw.y * 0.01);
    }
    for (const [id, s] of this.towers)
      if (!seen.has(id)) {
        s.destroy();
        this.towers.delete(id);
      }
  }

  private syncEnemies(w: World, speed: number): void {
    const seen = new Set<number>();
    const now = this.scene.time.now;
    for (const e of w.enemies) {
      seen.add(e.id);
      let s = this.enemies.get(e.id);
      if (!s) {
        if (!this.scene.textures.exists(enemyKey(e.kind, 0))) continue;
        s = {
          img: this.scene.add.image(0, 0, enemyKey(e.kind, 0)).setOrigin(0.5, 0.75).setScale(PX_SCALE),
          lastX: e.x,
          flip: e.x > w.map.width / 2,
          lastHp: e.hp,
          flashUntil: 0,
          born: now,
        };
        this.enemies.set(e.id, s);
      }
      if (Math.abs(e.x - s.lastX) > 0.001) s.flip = e.x < s.lastX; // 왼쪽으로 가면 좌우 반전(그림은 오른쪽을 본다)
      s.lastX = e.x;
      if (e.hp < s.lastHp - 0.01) s.flashUntil = now + 90; // 맞으면 잠깐 붉게
      s.lastHp = e.hp;
      const slow = e.slowUntil > w.time ? e.slowFactor : 1;
      const age = (now - s.born) / 250;
      const motion = ENEMY_MOTION[e.kind] ?? { fps: 6, style: 'plod' };
      // 걸음 한 바퀴 = 예전 4프레임 시간. 그림이 8프레임으로 걷고 내려앉으므로 화면 흔들기는 덩어리 깡충·공중 둥실만 남긴다
      const phase = ((now / 1000) * motion.fps * slow * speed + e.id * 0.37) % 4;
      const frame = Math.floor(phase * (ENEMY_FRAMES / 4)) % ENEMY_FRAMES;
      const t = phase / 4;
      let dy = 0;
      if (BLOB_KINDS.has(e.kind)) dy = -Math.abs(Math.sin(t * Math.PI * 2)) * 9;
      else if (motion.style === 'float') dy = Math.sin(t * Math.PI * 2) * 4;
      let lx = 0;
      let ly = 0;
      if (e.attacking) {
        // 병사를 때릴 때: 앞으로 찌르듯 들썩인다
        const tw = w.towers.find((t) => t.id === e.attacking);
        if (tw) {
          const ax = tw.x + 0.5 - e.x;
          const ay = tw.y + 0.5 - e.y;
          const al = Math.hypot(ax, ay) || 1;
          const hitT = Math.max(0, Math.sin((now / 1000) * 9 + e.id));
          lx = (ax / al) * hitT * 10;
          ly = (ay / al) * hitT * 10;
          s.flip = ax < 0;
        }
      }
      s.img
        .setTexture(enemyKey(e.kind, frame))
        .setFlipX(s.flip)
        .setPosition(MAP_X + e.x * TILE + lx, TOP + e.y * TILE + dy + ly)
        .setDepth(1 + e.y * 0.01 + 0.005)
        .setVisible(w.targetable(e))
        .setAlpha(Math.min(1, age));
      if (e.elite) s.img.setScale(PX_SCALE * 1.3);
      // 맞으면 잠깐 붉게(그림자까지 칠하지 않도록 덧칠 대신 색조)
      if (now < s.flashUntil) s.img.setTint(0xff7070);
      else if (slow === 0) s.img.setTint(0x7fc8ff); // 얼음 숨결로 꽁꽁 언 적
      else if (slow < 1) s.img.setTint(0xb8e4ff);
      else if (e.elite) s.img.setTint(0xffe08a); // 정예: 금빛, 크게
      else if (e.armorBonus) s.img.setTint(0xc8ccdc); // 갑옷 무리: 쇳빛
      else if (e.poisonUntil > w.time) s.img.setTint(0xb8f08a);
      else s.img.setTint(0xffffff);
    }
    for (const [id, s] of this.enemies)
      if (!seen.has(id)) {
        s.img.destroy();
        this.enemies.delete(id);
      }
  }
}
