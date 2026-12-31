import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { BLOCK, CHAPTERS, CLASS_FROM, CLASS_NAME, DECK_SIZE, HEIGHT, SOLDIERS, TOWERS, WIDTH, defaultDeck, soldierById, type Soldier, type TowerKind } from '../src/config';
import { World } from '../src/logic/world';
import { matchupOf, recommended } from '../src/logic/matchup';
import { drawCodex, type CodexHost } from '../src/ui/codex';
import { classMembers, codexTowerOrder } from '../src/ui/codexNav';
import { DECK_PAGE, deckFilters, deckPages, filterSoldiers, turnPage, type DeckFilter } from '../src/ui/deckList';
import { drawDeckPick } from '../src/ui/deckPick';
import type { UiKit } from '../src/ui/kit';
import { GLASS } from '../src/ui/theme';
import { DECK_TRIALS, deckCandidates } from '../scripts/bots';

// 적 그림은 캔버스가 있어야 읽히므로 도감이 쓰는 장 수만 흉내 낸다
vi.mock('../src/art/shadowArmy', () => ({ ENEMY_FRAMES: 8 }));

// D-02: 병사 100명·병과 25개가 되어도 화면과 봇이 버티는지. 가짜 병사는 이 파일 안에서만 넣었다 뺀다.
const CH10 = CHAPTERS[9];
const REAL_KINDS = Object.keys(TOWERS) as TowerKind[];

interface Box { x: number; y: number; w: number; h: number; text: string }

/** 그린 자리만 적어 두는 가짜 UI. 글자 하나는 12px로 넉넉하게 친다 */
function recorder() {
  const boxes: Box[] = [];
  const hits: (Box & { fn: () => void })[] = [];
  const label = (x: number, y: number, s: string, o: { size?: number; ox?: number; oy?: number; wrap?: number; fit?: number } = {}) => {
    const ch = (o.size ?? 11) >= 16 ? 25 : (o.size ?? 11) >= 14 ? 16 : 12;
    let w = 0;
    let rows = 0;
    for (const line of String(s).split('\n')) {
      const lw = [...line].reduce((sum, c) => sum + (c.charCodeAt(0) > 0x2e80 ? ch : ch * 0.55), 0);
      w = Math.max(w, o.wrap ? Math.min(lw, o.wrap) : lw);
      rows += o.wrap ? Math.max(1, Math.ceil(lw / o.wrap)) : 1;
    }
    if (o.fit) w = Math.min(w, o.fit);
    const h = rows * (ch + 5);
    boxes.push({ x: x - w * (o.ox ?? 0), y: y - h * (o.oy ?? 0), w, h, text: s });
    return { width: w, height: h };
  };
  const hit = (x: number, y: number, w: number, h: number, fn: () => void) => void hits.push({ x, y, w, h, text: '', fn });
  const ui = {
    label,
    hit,
    icon: () => {},
    frame: (_g: unknown, x: number, y: number, w: number, h: number) => void boxes.push({ x, y, w, h, text: '판' }),
    button: (_g: unknown, x: number, y: number, w: number, h: number, text: string, fn: (() => void) | null) => {
      boxes.push({ x, y, w, h, text });
      if (fn) hits.push({ x, y, w, h, text, fn });
    },
  } as unknown as UiKit;
  const g: unknown = new Proxy({}, { get: () => () => g });
  return { ui, g: g as Phaser.GameObjects.Graphics, boxes, hits };
}

function expectInside(boxes: Box[], area: Box): void {
  const out = boxes.filter((b) => b.x < area.x - 0.5 || b.y < area.y - 0.5 || b.x + b.w > area.x + area.w + 0.5 || b.y + b.h > area.y + area.h + 0.5);
  expect(out).toEqual([]);
}

function deckScreen(filter: DeckFilter, page: number, pointer = { x: -1, y: -1 }) {
  const r = recorder();
  const toggled: string[] = [];
  const world = new World(CH10);
  drawDeckPick(r.ui, r.g, {
    world, pick: world.deck, view: { filter, page }, setView: () => {}, pointer,
    soldierKey: (id) => id, fitScale: () => 1, toggle: (id) => toggled.push(id), pickCommand: () => {}, reset: () => {}, confirm: () => {},
  });
  return { ...r, toggled };
}

function codexScreen(sel: number, member: number) {
  const r = recorder();
  const host: CodexHost = {
    tab: 'tower', sel, setSel: () => {}, chapter: CH10, deck: defaultDeck(CH10), hp: 20, gold: 100, member, setMember: () => {},
    filter: '전체', setFilter: () => {}, open: () => {}, close: () => {}, now: 0, style: 'tn', fitScale: () => 1,
  };
  drawCodex(r.ui, r.g, host);
  return r;
}

describe('지금 병사 18명', () => {
  it('봇 덱 후보는 모든 조합 그대로이고 상한을 넘지 않는다', () => {
    for (const ch of CHAPTERS) expect(deckCandidates(ch).length).toBeLessThanOrEqual(DECK_TRIALS);
    expect(deckCandidates(CH10)).toHaveLength(84);
  });

  it('추천 병과는 이유가 있고, 그 챕터에서 열린 병과만 나온다', () => {
    for (const ch of CHAPTERS) {
      const kinds = REAL_KINDS.filter((k) => CLASS_FROM[k] <= ch.id);
      for (const m of recommended(ch, kinds)) {
        expect(m.reasons.length).toBeGreaterThan(0);
        expect(CLASS_FROM[m.kind]).toBeLessThanOrEqual(ch.id);
      }
      expect(deckFilters(ch).some((f) => f.id === 'recommend')).toBe(recommended(ch, kinds).length > 0);
    }
  });

  it('날개 보스가 나오는 9챕터는 날개를 못 맞히는 투석병보다 번개술사를 높게 본다', () => {
    expect(matchupOf(CHAPTERS[8], 'storm').score).toBeGreaterThan(matchupOf(CHAPTERS[8], 'catapult').score);
  });
});

describe('가짜 병사를 넣어 병사 100명, 병과 25개', () => {
  const decksBefore = CHAPTERS.map((ch) => defaultDeck(ch));
  const fakeKinds = Array.from({ length: 16 }, (_, i) => `fake${i}` as TowerKind);
  const realCount = SOLDIERS.length;

  beforeAll(() => {
    for (const k of fakeKinds) {
      TOWERS[k] = TOWERS.arrow;
      CLASS_NAME[k] = '긴이름병과';
      CLASS_FROM[k] = 1;
      GLASS[k] = 0;
      BLOCK.hp[k] = 100;
      BLOCK.hold[k] = 1;
    }
    const kinds = [...REAL_KINDS, ...fakeKinds];
    for (let i = 0; SOLDIERS.length < 100; i++) {
      const fake: Soldier = { ...SOLDIERS[0], id: `f${i}`, name: '이름이긴병사', cls: kinds[i % kinds.length], trait: '아주 긴 능력 이름', traitDesc: '세 번째 화살마다 피해가 두 배 반이 된다', starter: undefined };
      SOLDIERS.push(fake);
    }
  });
  afterAll(() => {
    SOLDIERS.length = realCount;
    for (const k of fakeKinds) for (const t of [TOWERS, CLASS_NAME, CLASS_FROM, GLASS, BLOCK.hp, BLOCK.hold]) delete (t as Record<string, unknown>)[k];
  });

  it('starter가 아닌 병사는 처음 덱에 들어가지 않는다', () => {
    expect(CHAPTERS.map((ch) => defaultDeck(ch))).toEqual(decksBefore);
  });

  it('편성 창은 어느 필터와 쪽에서도 창 밖으로 나가지 않고, 모든 병사를 누를 수 있다', () => {
    const reach = new Set<string>();
    for (const f of deckFilters(CH10)) {
      const pages = deckPages(filterSoldiers(CH10, f.id).length);
      for (let p = 0; p < pages; p++) {
        const s = deckScreen(f.id, p);
        const [panel, ...rest] = s.boxes;
        expectInside([panel], { x: 0, y: 0, w: WIDTH, h: HEIGHT, text: '' });
        expectInside(rest, panel);
        for (const h of s.hits.slice(1)) if (!h.text) h.fn();
        s.toggled.forEach((id) => reach.add(id));
      }
    }
    expect(reach.size).toBe(100);
  });

  it('병사에 마우스를 올리면 능력이 창 안에 나온다', () => {
    for (const [i, sd] of filterSoldiers(CH10, 'all').slice(0, DECK_PAGE).entries()) {
      const cell = deckScreen('all', 0).hits.filter((h) => !h.text).slice(1 + DECK_SIZE)[i];
      const s = deckScreen('all', 0, { x: cell.x + 5, y: cell.y + 5 });
      expect(s.boxes.some((b) => b.text === `${sd.trait}: ${sd.traitDesc}`)).toBe(true);
      expectInside(s.boxes.slice(1), s.boxes[0]);
    }
  });

  it('쪽은 끝에서 처음으로 돌아간다', () => {
    expect(turnPage(5, 1, 100)).toBe(0);
    expect(turnPage(0, -1, 100)).toBe(5);
    expect(turnPage(0, 1, 5)).toBe(0);
  });

  it('도감은 모든 병과와 병사에서 창 밖으로 나가지 않는다', () => {
    const kinds = codexTowerOrder();
    expect(kinds).toHaveLength(25);
    kinds.forEach((k, sel) => classMembers(k).forEach((sd, m) => {
      const { boxes } = codexScreen(sel, m);
      expect(boxes.some((b) => b.text.startsWith(sd.name))).toBe(true);
      expectInside(boxes.slice(1), boxes[0]);
      // 왼쪽 병과 칸이 오른쪽 설명을 덮지 않는다
      const names = boxes.filter((b) => (Object.values(CLASS_NAME) as string[]).includes(b.text) && b.y > boxes[0].y + 100);
      expect(names).toHaveLength(25);
      for (const n of names) expect(n.x + n.w).toBeLessThan(boxes[0].x + 412);
    }));
  });

  it('봇 덱 후보가 상한을 넘지 않고, 늘 같은 순서로 나온다', () => {
    for (const ch of CHAPTERS) {
      const decks = deckCandidates(ch);
      expect(decks.length).toBeGreaterThan(0);
      expect(decks.length).toBeLessThanOrEqual(DECK_TRIALS);
      for (const d of decks) expect(d.map(soldierById)).toHaveLength(new Set(d).size);
      expect(deckCandidates(ch)).toEqual(decks);
    }
  });
});
