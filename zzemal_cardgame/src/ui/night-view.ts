// 밤 화면. 규칙이 돌려준 기록(frames)을 차례로 보여 주고, 놓기와 그만을 받아 넘긴다.
import { nightmareArt } from '../art/index.ts';
import { content } from '../data.ts';
import { sleepChange, type Journey } from '../logic/journey.ts';
import { canPlace, preview, total, type Doll, type Frame, type Night, type NightAction, type NightEvent, type Preview } from '../logic/night.ts';
import { boardCard, foeCard, fullCard } from './cards.ts';
import { DREAMS, hud } from './screens.ts';
import type { Settings, TipId } from './store.ts';

/** 기록마다 멈추는 시간(ms). 악몽 한 장(나옴 + 깎기)은 1초를 넘기지 않는다. */
export const HOLD: Record<NightEvent['type'], number> = {
  place: 260, grow: 340, hit: 380, token: 320, draw: 320, foe: 460, pass: 420,
  dreamEnd: 1700, oversleep: 650, comfort: 650, dreamStart: 450, nightEnd: 0,
};
const FAST = 0.35;
const CARD_STEP = 114; // 이불 카드 너비 108 + 틈 6. style.css와 맞춘다

const TIPS: Record<TipId, string> = {
  place: '인형을 끌어다 이불에 놓아 보세요. 눌러서 고른 뒤 자리를 눌러도 돼요.',
  next: '다음에 나올 악몽 한 장은 늘 미리 보여요. 남은 장수도 확인하세요.',
  once: '쓴 인형은 오늘 밤 돌아오지 않아요. 안 쓴 손패만 다음 꿈으로 가요.',
  pass: '뒤집기 어려운 꿈은 그만두고 인형을 아끼세요. 셋 중 둘만 이기면 돼요.',
};

export interface NightHost {
  journey(): Journey;
  settings(): Settings;
  seeTips(ids: TipId[]): void;
  act(a: NightAction): void;
}

export class NightView {
  private view: Night | null = null; // 화면에 그려진 상태
  private frames: Frame[] = [];
  private timer = 0;
  private settledAt = 0; // 연출이 끝난 때
  private selected: number | null = null;
  private pos: number | null = null;
  private drag: { uid: number; x: number; y: number; moved: boolean } | null = null;
  private root: HTMLElement;
  private held: HTMLElement;
  private host: NightHost;

  constructor(root: HTMLElement, held: HTMLElement, host: NightHost) {
    this.root = root;
    this.held = held;
    this.host = host;
    window.addEventListener('pointermove', (e) => this.onMove(e));
    window.addEventListener('pointerup', (e) => this.onUp(e));
    window.addEventListener('pointercancel', () => this.cancel());
    window.addEventListener('keydown', (e) => { if (e.key === 'Escape') this.cancel(); });
  }

  get busy(): boolean { return this.timer !== 0; }
  private get night(): Night { return this.host.journey().night!; }
  private get active(): boolean { return this.view !== null && !this.busy; }

  open(): void { this.view = null; this.reset(); this.draw(this.night); }

  close(): void {
    clearTimeout(this.timer);
    this.timer = 0;
    this.frames = [];
    this.view = null;
    this.reset();
  }

  private reset(): void {
    this.selected = this.pos = this.drag = null;
    this.held.innerHTML = '';
  }

  // ── 연출 ──
  play(frames: Frame[]): void {
    this.reset();
    this.frames = [...frames];
    this.next();
  }

  private next(): void {
    const f = this.frames.shift();
    if (!f) {
      this.timer = 0;
      this.settledAt = performance.now();
      this.draw(this.night);
      return;
    }
    this.draw(f.view, f.event);
    const hold = HOLD[f.event.type] * (this.host.settings().fast ? FAST : 1);
    this.timer = window.setTimeout(() => this.next(), hold);
  }

  /** 눌러서 넘기기. 꿈 결과는 한 번 멈춰 보여 준다. 규칙은 이미 끝나 있어 상태는 어긋나지 않는다. */
  skip(): void {
    clearTimeout(this.timer);
    const stop = this.frames.findIndex((f) => f.event.type === 'dreamEnd');
    this.frames = stop < 0 ? [] : this.frames.slice(stop);
    this.next();
  }

  // ── 입력 ──
  /** 손패 카드를 눌렀으면 true */
  onDown(e: PointerEvent): boolean {
    if (!this.active || e.button !== 0) return false;
    const card = (e.target as Element).closest<HTMLElement>('.hand .card');
    if (!card || !canPlace(content, this.night)) return false;
    this.drag = { uid: Number(card.dataset.uid), x: e.clientX, y: e.clientY, moved: false };
    e.preventDefault();
    return true;
  }

  private onMove(e: PointerEvent): void {
    if (!this.active) return;
    if (this.drag && !this.drag.moved && Math.hypot(e.clientX - this.drag.x, e.clientY - this.drag.y) > 6) {
      this.drag.moved = true;
      this.selected = this.drag.uid;
      const d = this.night.hand.find((h) => h.uid === this.selected)!;
      this.held.innerHTML = fullCard(d.id!, { power: d.power });
    }
    if (this.selected === null) return;
    if (this.drag?.moved) {
      const box = this.held.parentElement!.getBoundingClientRect();
      const scale = box.width / 1280;
      this.held.style.transform = `translate(${(e.clientX - box.left) / scale - 54}px, ${(e.clientY - box.top) / scale - 60}px)`;
    }
    const pos = this.posAt(e.clientX, e.clientY);
    this.held.classList.toggle('over', pos !== null); // 이불 위에서는 미리 보기 카드가 잘 보이게 비킨다
    if (pos !== this.pos || this.drag?.moved) {
      const changed = pos !== this.pos || !this.root.querySelector('.hand .card.chosen');
      this.pos = pos;
      if (changed) this.draw(this.night);
    }
  }

  private onUp(e: PointerEvent): void {
    if (!this.active) return;
    const drag = this.drag;
    this.drag = null;
    if (drag && !drag.moved) { // 누르기: 고르거나 고른 것을 푼다
      this.selected = this.selected === drag.uid ? null : drag.uid;
      this.pos = null;
      this.draw(this.night);
      return;
    }
    if (this.selected === null) return;
    if (!drag && (e.target as Element).closest('.tip')) return; // 안내 말풍선을 누른 것
    const pos = this.posAt(e.clientX, e.clientY);
    if (pos !== null) this.commit({ type: 'place', uid: this.selected, pos });
    else if (drag) this.cancel();
  }

  pass(): void {
    // 연출을 넘기려고 연달아 누르다가 다음 꿈까지 그만두지 않게, 연출 직후에는 받지 않는다
    if (this.active && !this.night.result && performance.now() - this.settledAt > 400) this.commit({ type: 'pass' });
  }

  private commit(a: NightAction): void {
    const tip = this.tip();
    if (tip) this.host.seeTips([tip]);
    this.reset();
    this.host.act(a);
  }

  private cancel(): void {
    if (this.selected === null && !this.drag) return;
    this.reset();
    if (this.active) this.draw(this.night);
  }

  /** 화면 좌표가 이불 위면 끼울 자리. 유령 카드 때문에 흔들리지 않게, 놓기 전 배치로 셈한다. */
  private posAt(x: number, y: number): number | null {
    const box = this.root.querySelector('.quilt')?.getBoundingClientRect();
    if (!box || x < box.left || x > box.right || y < box.top || y > box.bottom) return null;
    const n = this.night.mine.length;
    const scale = this.held.parentElement!.getBoundingClientRect().width / 1280;
    const fromCenter = (x - (box.left + box.right) / 2) / scale;
    return Math.max(0, Math.min(n, Math.round(fromCenter / CARD_STEP + n / 2)));
  }

  // ── 안내 ──
  private tip(): TipId | null {
    const n = this.night, seen = this.host.settings().tips;
    if (n.result) return null;
    const behind = total(n.foe) - total(n.mine);
    const now: [TipId, boolean][] = [
      ['place', true],
      ['next', n.mine.length > 0],
      ['once', n.dream > 0],
      ['pass', n.records.every((r) => r.won) && n.foe.length > 1 && behind > 0],
    ];
    return now.find(([id, ok]) => ok && !seen.includes(id))?.[0] ?? null;
  }

  // ── 그리기 ──
  draw(n: Night, event?: NightEvent): void {
    const before = this.view;
    const rects = new Map<string, DOMRect>();
    if (event) {
      for (const el of this.root.querySelectorAll<HTMLElement>('[data-uid]')) {
        // 놓기 직전의 유령 카드가 손패보다 먼저 나오므로, 손을 뗀 자리에서 이어진다
        if (!rects.has(el.dataset.uid!)) rects.set(el.dataset.uid!, el.getBoundingClientRect());
      }
    }

    const look = !event && this.selected !== null && this.pos !== null ? preview(content, n, this.selected, this.pos) : null;
    this.root.innerHTML = this.html(n, event, look, deltas(before, n, event));
    this.view = n;
    if (event) this.slide(rects);
  }

  /** 자리가 바뀐 카드를 옛 자리에서 미끄러지게 한다 */
  private slide(rects: Map<string, DOMRect>): void {
    const scale = this.held.parentElement!.getBoundingClientRect().width / 1280;
    const ms = this.host.settings().fast ? 90 : 220;
    for (const el of this.root.querySelectorAll<HTMLElement>('[data-uid]')) {
      const old = rects.get(el.dataset.uid!);
      const now = el.getBoundingClientRect();
      if (!old) {
        el.animate([{ opacity: 0, transform: 'translateY(-24px) scale(.8)' }, { opacity: 1, transform: 'none' }], { duration: ms, easing: 'ease-out' });
        continue;
      }
      const dx = (old.left - now.left) / scale, dy = (old.top - now.top) / scale;
      if (Math.abs(dx) + Math.abs(dy) > 1) el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: ms, easing: 'ease-out' });
    }
  }

  private html(n: Night, event: NightEvent | undefined, look: Preview | null, delta: Record<number, number>): string {
    const enemy = content.enemies[n.enemy];
    const mine = total(n.mine), foe = total(n.foe);
    const shown = look?.changes ?? delta;
    const idle = !event && !n.result;
    const tip = idle && !look ? this.tip() : null;

    const board = n.mine.map((d) => boardCard(d, { delta: shown[d.uid], cls: event && delta[d.uid] ? 'bump' : '' }));
    if (look) {
      const d = n.hand.find((h) => h.uid === this.selected)!;
      const ghost: Doll[] = [{ ...d, power: d.power + (look.changes[d.uid] ?? 0) }, ...look.tokens.map((power, i) => ({ uid: -1 - i, id: null, power }))];
      board.splice(this.pos!, 0, ...ghost.map((g) => boardCard(g, { cls: 'ghost' })));
    }
    const next = n.queue[0];
    const sum = (now: number, then: number | undefined, cls: string) =>
      `<b class="sum ${cls}">${now}${then !== undefined && then !== now ? `<i>→ ${then}</i>` : ''}</b>`;
    const gap = (look ? look.mine - look.foe : mine - foe);
    const verdict = gap === 0 ? '비김: 이대로 끝나면 이겨요' : gap > 0 ? `${gap} 앞섬` : `${-gap} 뒤짐`;

    return `${hud(this.host.journey())}
    <section class="night ${this.selected !== null ? 'placing' : ''}">
      <div class="enemy">${nightmareArt(n.enemy)}<div><strong>${enemy.name}</strong><span>${enemy.habit}</span></div></div>
      <div class="row foes">${n.foe.map((f) => foeCard(f, n.enemy, shown[f.uid])).join('') || '<p class="empty">아직 나온 악몽이 없어요</p>'}</div>
      <div class="next"><span>다음 악몽</span>${next ? foeCard(next, n.enemy, shown[next.uid]) : '<div class="card foe none">끝</div>'}<span>남은 악몽 <b>${n.queue.length}</b>장</span></div>

      <div class="score">
        <ol class="dreams">${DREAMS.map((name, i) => {
          const r = n.records[i];
          return `<li class="${r ? (r.won ? 'won' : 'lost') : i === n.dream ? 'now' : ''}">${name}${r ? `<small>${r.mine}:${r.foe} ${r.won ? '이김' : '짐'}</small>` : ''}</li>`;
        }).join('')}</ol>
        <div class="versus"><span>나</span>${sum(mine, look?.mine, 'mine')}<em class="${gap >= 0 ? 'ahead' : 'behind'}">${verdict}</em>${sum(foe, look?.foe, 'foe')}<span>악몽</span></div>
      </div>

      <div class="piles"><span>이불 <b>${n.mine.length}</b>/${content.rules.boardLimit}</span><span>뽑을 카드 <b>${n.deck.length}</b>장</span></div>
      <div class="quilt"><div class="row">${board.join('') || `<p class="empty">${this.selected !== null ? '여기에 놓으세요' : '이불이 비어 있어요'}</p>`}</div></div>
      <button class="stop" data-do="pass" ${idle ? '' : 'disabled'}>그만<small>이 꿈에서 더 안 놓기</small></button>

      <p class="line">${this.line(n, event, look)}</p>
      <div class="hand" style="--n:${Math.max(n.hand.length, 11)}">${n.hand.map((d) => fullCard(d.id!, { uid: d.uid, power: d.power, cls: `${d.uid === this.selected ? 'chosen' : ''} ${event && delta[d.uid] ? 'bump' : ''}` })).join('')}</div>
      ${tip ? `<aside class="tip at-${tip}"><p>${TIPS[tip]}</p><button data-do="tip-ok" data-id="${tip}">알겠어요</button><button data-do="tip-skip">안내 끄기</button></aside>` : ''}
      ${event?.type === 'dreamEnd' ? `<div class="banner ${event.won ? 'won' : 'lost'}"><span>${DREAMS[event.dream]}</span><strong>${event.won ? '이겼어요' : '졌어요'}</strong><b>${event.mine} : ${event.foe}</b></div>` : ''}
      ${!event && n.result ? this.result(n) : ''}
    </section>`;
  }

  private line(n: Night, event: NightEvent | undefined, look: Preview | null): string {
    if (look) {
      const parts = [`놓으면 나 ${look.mine}, 악몽 ${look.foe}`];
      if (look.draws) parts.push(`${look.draws}장 뽑음`);
      if (look.tokens.length) parts.push(`솜뭉치 ${look.tokens.length}개`);
      return parts.join(' · ');
    }
    if (event) {
      switch (event.type) {
        case 'pass': return event.auto ? '더 놓을 수 없어 저절로 그만이 됐어요' : '그만! 남은 악몽이 나와요';
        case 'oversleep': return '손에서 늦잠을 자며 힘이 올랐어요';
        case 'comfort': return `눈물을 닦아 줘서 손패 힘 +${event.n}`;
        case 'dreamStart': return `${DREAMS[event.dream]} 꿈이 시작돼요`;
        case 'draw': return `${event.uids.length}장 뽑았어요`;
        default: return '';
      }
    }
    if (n.result) return '';
    if (this.selected !== null) return '이불에서 놓을 자리를 고르세요';
    return n.queue.length ? '' : '악몽이 다 나왔어요. 더 놓거나 그만을 누르세요';
  }

  private result(n: Night): string {
    const j = this.host.journey();
    const boss = content.run[j.node].type === 'boss';
    const won = n.result === 'won', change = sleepChange(content, n);
    return `<div class="veil"><div class="result ${n.result}"><h2>${won ? '밤을 막았어요' : '밤을 막지 못했어요'}</h2>
      <ol>${n.records.map((r, i) => `<li class="${r.won ? 'won' : 'lost'}"><span>${DREAMS[i]}</span><b>${r.mine} : ${r.foe}</b><span>${r.won ? '이김' : '짐'} · 카드 ${r.used}장</span></li>`).join('')}</ol>
      ${boss ? '' : `<p>잠 ${j.sleep} → <b>${Math.max(0, j.sleep + change)}</b></p>`}
      <button class="primary" data-do="leave-night">계속</button></div></div>`;
  }
}

/** 두 화면 사이에 힘이 바뀐 양. 꿈이 바뀔 때의 반감은 연출하지 않는다. */
function deltas(before: Night | null, now: Night, event?: NightEvent): Record<number, number> {
  const out: Record<number, number> = {};
  if (!before || !event || event.type === 'dreamStart') return out;
  const old = new Map([...before.hand, ...before.mine, ...before.foe, ...before.queue].map((c) => [c.uid, c.power]));
  for (const c of [...now.hand, ...now.mine, ...now.foe, ...now.queue]) {
    const was = old.get(c.uid);
    if (was !== undefined && was !== c.power) out[c.uid] = c.power - was;
  }
  return out;
}
