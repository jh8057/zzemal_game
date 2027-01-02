// 걸어 다니는 맵 화면. 규칙은 logic/field.ts가 정하고, 여기서는 그리기와 조작만 한다.
import { sprite, WALKER } from '../art/gallery.ts';
import { noise, PAD } from '../art/paint.ts';
import { CHUNK, FLORA, groundChunk, TILE, type Flora } from '../art/scenery.ts';
import { content as c } from '../data.ts';
import { campHeal, whyNotEnter, type Adventure } from '../logic/adventure.ts';
import type { MapNode } from '../logic/content.ts';
import { blocked, bridgesDown, near, route, routeTo, step, tileAt, type Grid } from '../logic/field.ts';

interface Hooks { hud: string; enter: (id: string) => void; save: () => void; toast: (t: string) => void }
interface Thing { x: number; y: number; art: string; w: number; h: number; sway?: number; node?: MapNode }
type Pos = { x: number; y: number };
const SPEED = 5.2; // 1초에 걷는 칸
const KEYS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] };
const PROP: Partial<Record<MapNode['type'], string>> = { chest: 'chest', legendPath: 'chest', camp: 'camp', footprint: 'prints' };
const PROP_SIZE: Record<string, number> = { chest: 72, chestOpen: 72, camp: 92, prints: 74, thorns: 190, log: 200, sign: 84, relic: 70 };
const GATE: Record<string, string> = { ember: 'thorns', shade: 'shade', stump: 'log' };

/** 나무와 풀의 자리. 길 바로 아래쪽은 낮은 덤불만 두어 걷는 사람을 가리지 않는다 */
const plants: Thing[] = (() => {
  const out: Thing[] = [], rows = c.field.rows, open = (x: number, y: number) => tileAt(c, x, y) !== '#';
  const pick = (kind: Flora, x: number, y: number, k: number, sway = 0) => { const f = FLORA[kind]; out.push({ x, y, art: `${kind}:${Math.floor(noise(Math.floor(x) * 13, Math.floor(y) * 17) * f.n * 0.999)}`, w: f.w * k, h: f.h * k, sway }); };
  for (let y = 0; y < rows.length + 3; y++) for (let x = -1; x <= rows[0].length; x++) {
    const a = noise(x * 3.7 + 11, y * 4.3 + 3), b = noise(x * 5.9 + 70, y * 2.9 + 31), X = x + 0.5 + (a - 0.5) * 0.7, Y = y + 0.75 + (b - 0.5) * 0.4;
    if (tileAt(c, x, y) === ',') { pick('tall', X, y + 0.75 + b * 0.5, 0.8 + a * 0.45, 1); continue; }
    if (open(x, y)) continue;
    let gap = 9;
    for (let d = 1; d < 6 && gap === 9; d++) for (let s = -1; s <= 1; s++) if (open(x + s, y - d)) gap = d;
    const water = [-1, 0, 1].some((s) => tileAt(c, x + s, y) === '~' || tileAt(c, x, y + s) === '~');
    if (gap <= 2) { if (a > 0.24) pick(b > 0.72 ? 'rock' : b > 0.42 ? 'fern' : 'bush', X, Y, 0.8 + a * 0.35); continue; }
    if ((x + y * 2) % (water ? 4 : 2)) { if (b > 0.75) pick('fern', X, Y, 1); continue; }
    const region = noise(x * 0.09 + 5, y * 0.11), kind: Flora = a > 0.93 ? 'dead' : region + (b - 0.5) * 0.35 > 0.5 ? 'pine' : 'oak';
    pick(kind, X, Y, Math.min(0.82 + b * 0.34, ((gap + 0.5) * TILE) / FLORA[kind].h));
  }
  return out;
})();

export class FieldView {
  private a: Adventure; private h: Hooks; private root: HTMLElement;
  private ctx: CanvasRenderingContext2D; private grid: Grid; private k: number;
  private keys = new Set<string>(); private stick: { id: number; x: number; y: number; dx: number; dy: number; on: boolean } | null = null;
  private way: Pos[] = []; private goal: MapNode | null = null;
  private face: 'down' | 'up' | 'side' = 'side'; private flip = false; private moving = 0; private walked = 0;
  private trail: Pos[] = []; private buddy: Pos; private buddyFlip = false; private cam: Pos;
  private chunks = new Map<string, HTMLCanvasElement>();
  private raf = 0; private last = 0; private clock = 0; private saved = 0; private push = 0;
  private close: string | null = null; private ended = false; private destroyed = false;
  private ac = new AbortController();
  private calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor(root: HTMLElement, a: Adventure, h: Hooks) {
    this.root = root; this.a = a; this.h = h;
    this.k = Math.min(1.5, Math.max(1, devicePixelRatio * (root.getBoundingClientRect().width / 1280)));
    root.innerHTML = `<section class="map"><canvas class="field" width="${Math.round(1280 * this.k)}" height="${Math.round(720 * this.k)}" aria-label="걸어 다니는 정령계의 숲"></canvas>${h.hud}
      <div class="tag"></div><div class="stick"><i></i></div>
      <footer><div class="heart"><b>${a.hp}</b><small>/ ${a.maxHp}</small></div><div class="near"></div><button data-act="open-deck">덱 고치기</button></footer><div class="iris"></div></section>`;
    this.ctx = root.querySelector('canvas')!.getContext('2d')!;
    this.grid = blocked(c, a);
    this.buddy = { x: a.pos.x - 1, y: a.pos.y };
    if (this.grid[Math.floor(this.buddy.y)]?.[Math.floor(this.buddy.x)] !== false) this.buddy = { ...a.pos };
    this.cam = this.camGoal();
    const sig = { signal: this.ac.signal }, el = root.querySelector<HTMLElement>('canvas')!;
    addEventListener('keydown', (e) => this.key(e), sig);
    addEventListener('keyup', (e) => this.keys.delete(e.code), sig);
    addEventListener('blur', () => { this.keys.clear(); this.lift(); }, sig);
    addEventListener('pagehide', () => h.save(), sig);
    el.addEventListener('pointerdown', (e) => { if (this.ended || this.stick) return; el.setPointerCapture(e.pointerId); const p = this.at(e); this.stick = { id: e.pointerId, ...p, dx: 0, dy: 0, on: false }; }, sig);
    el.addEventListener('pointermove', (e) => this.drag(e), sig);
    el.addEventListener('pointerup', (e) => { const s = this.stick; if (s?.id !== e.pointerId) return; this.lift(); if (!s.on) this.tap(s); }, sig);
    el.addEventListener('pointercancel', () => this.lift(), sig);
    root.querySelector('.near')!.addEventListener('click', (e) => { if ((e.target as HTMLElement).closest('button')) this.act(this.close); }, sig);
    this.look();
    this.raf = requestAnimationFrame((t) => { this.last = t; this.frame(t); });
  }
  destroy(): void { this.destroyed = true; cancelAnimationFrame(this.raf); this.ac.abort(); }

  // ── 조작: 방향키, 끌어서 걷기, 눌러서 걸어가기 ──
  private at(e: PointerEvent): Pos { const r = this.root.getBoundingClientRect(), k = r.width / 1280; return { x: (e.clientX - r.left) / k, y: (e.clientY - r.top) / k }; }
  private busy(): boolean { return this.destroyed || this.ended || !!document.querySelector('#modal:not(:empty)'); }
  private key(e: KeyboardEvent): void {
    if (this.busy()) return;
    if (KEYS[e.code]) { e.preventDefault(); this.keys.add(e.code); this.halt(); }
    if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat && !(e.target as HTMLElement).closest?.('button')) { e.preventDefault(); this.act(this.close); }
  }
  private drag(e: PointerEvent): void {
    const s = this.stick;
    if (s?.id !== e.pointerId) return;
    const p = this.at(e), dx = p.x - s.x, dy = p.y - s.y, d = Math.hypot(dx, dy);
    if (!s.on && d < 14) return;
    if (!s.on) { s.on = true; this.halt(); }
    const m = Math.min(1, d / 60) / (d || 1);
    s.dx = dx * m; s.dy = dy * m;
    const el = this.root.querySelector<HTMLElement>('.stick')!;
    el.style.cssText = `display:block;left:${s.x}px;top:${s.y}px`;
    (el.firstElementChild as HTMLElement).style.translate = `${s.dx * 42}px ${s.dy * 42}px`;
  }
  private lift(): void { this.stick = null; this.root.querySelector<HTMLElement>('.stick')!.style.display = 'none'; }
  private halt(): void { this.way = []; this.goal = null; }
  private tap(p: Pos): void {
    if (this.busy()) return;
    const x = (p.x + this.cam.x) / TILE, y = (p.y + this.cam.y) / TILE;
    const n = Object.values(c.nodes).find((q) => q.type !== 'bridge' && !this.a.done.includes(q.id) && Math.abs(q.x + 0.5 - x) < this.reach(q) && y > q.y + 0.8 - this.reach(q) * 1.9 && y < q.y + 1.3);
    this.halt();
    if (n) {
      const way = routeTo(c, this.grid, this.a, n);
      if (!way) return this.h.toast('지금은 저기까지 갈 수 없어요');
      this.way = way; this.goal = n;
      return;
    }
    const X = Math.floor(x), Y = Math.floor(y);
    this.way = route(c, this.grid, this.a.pos, (u, v) => u === X && v === Y) ?? route(c, this.grid, this.a.pos, (u, v) => Math.hypot(u - X, v - Y) < 1.6) ?? [];
  }
  private reach(n: MapNode): number { return n.type === 'fight' ? (c.monsters[n.foe!].boss ? 2.4 : 1.4) : n.type === 'gate' ? 1.5 : 0.8; }

  private act(id: string | null): void {
    if (!id || this.busy()) return;
    const n = c.nodes[id], no = n.type === 'trace' ? '' : whyNotEnter(c, this.a, id);
    if (n.type === 'trace') return;
    if (no) return this.h.toast(no);
    this.halt(); this.keys.clear(); this.lift();
    if (n.type !== 'fight') return this.h.enter(id);
    this.ended = true;
    this.root.querySelector('.iris')!.classList.add('on');
    setTimeout(() => { if (!this.destroyed) this.h.enter(id); }, this.calm ? 80 : 620);
  }

  // ── 흐름 ──
  private frame(t: number): void {
    const dt = Math.min(0.05, (t - this.last) / 1000);
    this.last = t; this.clock += dt;
    if (!this.busy()) this.walk(dt);
    if (this.destroyed) return; // 걸으며 만난 자리에서 화면이 바뀌면 옛 캔버스를 더 그리지 않는다
    this.draw();
    this.raf = requestAnimationFrame((q) => this.frame(q));
  }
  private walk(dt: number): void {
    let dx = 0, dy = 0;
    for (const k of this.keys) { dx += KEYS[k][0]; dy += KEYS[k][1]; }
    if (this.stick?.on) { dx = this.stick.dx; dy = this.stick.dy; }
    const pos = this.a.pos, len = Math.hypot(dx, dy);
    if (len > 1) { dx /= len; dy /= len; }
    dx *= SPEED * dt; dy *= SPEED * dt;
    if (!len && this.way.length) {
      const p = this.way[0], d = Math.hypot(p.x - pos.x, p.y - pos.y), m = Math.min(1, (SPEED * dt) / (d || 1));
      dx = (p.x - pos.x) * m; dy = (p.y - pos.y) * m;
      if (d <= SPEED * dt) this.way.shift();
    }
    const was = { ...pos }, r = dx || dy ? step(c, this.a, this.grid, dx, dy) : 'stuck';
    if (r === 'crossed') {
      this.grid = blocked(c, this.a); this.chunks.clear(); this.halt();
      this.h.toast('등 뒤에서 다리가 무너졌어요. 이제 앞으로만 갈 수 있어요');
    }
    const went = Math.hypot(pos.x - was.x, pos.y - was.y);
    if (went > 0.0005) {
      this.moving = 0.12; this.walked += went;
      if (Math.abs(dx) >= Math.abs(dy) * 0.8) { this.face = 'side'; this.flip = dx < 0; } else this.face = dy < 0 ? 'up' : 'down';
      this.trail.push({ ...pos });
      if (this.trail.length > 90) this.trail.shift();
      if (this.clock - this.saved > 2) { this.saved = this.clock; this.h.save(); }
    } else { this.moving = Math.max(0, this.moving - dt); if (r === 'stuck' && this.way.length) this.way = []; }
    // 전설은 지나온 자리를 밟으며 따라온다
    const spot = [...this.trail].reverse().find((p) => Math.hypot(p.x - pos.x, p.y - pos.y) > 1.55);
    if (spot) { const d = Math.hypot(spot.x - this.buddy.x, spot.y - this.buddy.y), m = Math.min(1, (SPEED * 1.25 * dt) / (d || 1)); if (d > 0.05) { if (Math.abs(spot.x - this.buddy.x) > 0.05) this.buddyFlip = spot.x < this.buddy.x; this.buddy.x += (spot.x - this.buddy.x) * m; this.buddy.y += (spot.y - this.buddy.y) * m; } }
    this.look();
    const n = this.close ? c.nodes[this.close] : null;
    if (this.goal && !this.way.length) { const g = this.goal; this.goal = null; if (near(this.a, g) && g.type !== 'fight') this.act(g.id); }
    // 괴물에게 몸을 부딪치면 싸움이 시작된다
    this.push = n?.type === 'fight' && len && went < SPEED * dt * 0.3 ? this.push + dt : 0;
    if (this.push > 0.3) this.act(n!.id);
  }
  /** 손이 닿는 자리를 찾아 아래쪽 안내를 바꾼다 */
  private look(): void {
    const { pos, done } = this.a, d = (n: MapNode) => Math.hypot(n.x + 0.5 - pos.x, n.y + 0.5 - pos.y);
    const n = Object.values(c.nodes).filter((q) => q.type !== 'bridge' && !done.includes(q.id) && near(this.a, q)).sort((p, q) => d(p) - d(q))[0];
    if ((n?.id ?? null) === this.close && this.root.querySelector('.near')!.childElementCount) return;
    this.close = n?.id ?? null;
    this.root.querySelector('.near')!.innerHTML = n ? this.say(n) : `<p class="dim">${this.a.done.length ? '숲이 조용해요.' : '방향키나 화면을 끌어서 걸어요. 가고 싶은 곳을 눌러도 돼요.'}</p>`;
  }
  private say(n: MapNode): string {
    const line = (name: string, text: string, go = '') => `<p><b>${name}</b><span>${text}</span></p>${go ? `<button class="primary">${go}</button>` : ''}`;
    switch (n.type) {
      case 'fight': { const m = c.monsters[n.foe!]; return this.a.met.includes(m.id) ? line(m.name, m.boss ? '이 숲의 주인이에요.' : '전에 만난 적이 있어요. 낌새를 떠올려 보세요.', '맞서기') : line('???', m.boss ? '숲 전체가 숨을 죽였어요.' : '무언가 이쪽을 보고 있어요.', '맞서기'); }
      case 'event': return line('길가의 일', '정령계의 작은 만남. 결과를 보고 고를 수 있어요.', '살펴보기');
      case 'chest': return line('보물 상자', '카드 또는 유물 하나를 골라요.', '열기');
      case 'legendPath': return line(n.name!, '아무도 손대지 않은 상자예요. 카드나 유물을 두 번 골라요.', '열기');
      case 'camp': return line('야영지', `체력을 ${campHeal(c, this.a)} 회복해요. 한 번만 쉴 수 있어요.`, '불가에 앉기');
      case 'footprint': return line('낯선 빛자국', '새 전설을 만날 수 있어요.', '따라가기');
      case 'gate': return this.a.lead === n.legend ? line(n.name!, `${c.cards[n.legend!].name}가 앞으로 나서요.`, '맡기기') : line(n.name!, '지금은 지나갈 수 없어요. 다른 전설과 함께라면 열릴지도 몰라요.');
      default: return line(n.name!, n.text!);
    }
  }

  // ── 그리기 ──
  private camGoal(): Pos {
    const w = c.field.rows[0].length * TILE, h = c.field.rows.length * TILE;
    // 숲의 주인은 커서, 다가가면 화면을 위로 올려 온몸이 보이게 한다
    const boss = Object.values(c.nodes).some((n) => n.type === 'fight' && c.monsters[n.foe!].boss && !this.a.done.includes(n.id) && this.a.pos.y > n.y && this.a.pos.y - n.y < 6 && Math.abs(this.a.pos.x - n.x) < 5) ? 130 : 0;
    return { x: Math.max(0, Math.min(w - 1280, this.a.pos.x * TILE - 640)), y: Math.max(-42, Math.min(h - 640, this.a.pos.y * TILE - 350 - boss)) };
  }
  private draw(): void {
    const { ctx, k } = this, to = this.camGoal();
    this.cam.x += (to.x - this.cam.x) * 0.16; this.cam.y += (to.y - this.cam.y) * 0.16;
    const ox = this.cam.x * k, oy = this.cam.y * k, T = TILE * k;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0e0c2c'; ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    // 땅
    const S = CHUNK * T, first = !this.chunks.size;
    let made = 0;
    for (let y = Math.floor(oy / S); y * S < oy + 720 * k; y++) for (let x = Math.floor(ox / S); x * S < ox + 1280 * k; x++) {
      const id = `${x},${y}`;
      let g = this.chunks.get(id);
      if (!g) { if (!first && made++) continue; g = groundChunk(c.field.rows, x, y, !bridgesDown(c, this.a)); if (this.chunks.size > 28) this.chunks.delete(this.chunks.keys().next().value!); this.chunks.set(id, g); }
      ctx.drawImage(g, Math.floor(x * S - ox), Math.floor(y * S - oy), Math.ceil(S) + 1, Math.ceil(S) + 1);
    }
    this.water(ox, oy, T);
    // 서 있는 것들: 발밑이 아래일수록 앞에 그린다
    const L = this.cam.x / TILE - 3, R = L + 26, U = this.cam.y / TILE - 1, D = U + 18;
    const list: (Thing & { draw?: () => void })[] = plants.filter((p) => p.x > L && p.x < R && p.y > U && p.y < D);
    for (const n of Object.values(c.nodes)) if (n.x > L - 2 && n.x < R + 2 && n.y > U - 2 && n.y < D + 2) this.nodeThings(n, list);
    const bob = this.moving > 0 ? Math.abs(Math.sin(this.walked * 4.2)) * 5 : Math.sin(this.clock * 2) * 1.2;
    list.push({ ...this.buddy, y: this.buddy.y + 0.18, art: '', w: 118, h: 108, draw: () => this.stand(sprite(`legend:${this.a.lead}`), this.buddy.x, this.buddy.y + 0.18, 118, 108, ox, oy, this.buddyFlip, bob, 0.5) });
    const beat = this.moving > 0 ? [0, 1, 0, -1][Math.floor(this.walked * 2.6) % 4] : 0;
    list.push({ ...this.a.pos, y: this.a.pos.y + 0.22, art: '', ...WALKER, draw: () => this.stand(sprite(`walk:${this.face}:${beat}`), this.a.pos.x, this.a.pos.y + 0.22, WALKER.w, WALKER.h, ox, oy, this.flip && this.face === 'side', 0, 0.36) });
    list.sort((p, q) => p.y - q.y);
    for (const p of list) {
      if (p.draw) { p.draw(); continue; }
      const im = sprite(p.art), w = p.w * k, h = p.h * k;
      let sx = 0;
      if (p.sway) { const d = Math.hypot(p.x - this.a.pos.x, p.y - this.a.pos.y); sx = (Math.sin(this.clock * 1.6 + p.x) * 2 + (d < 0.9 && this.moving ? Math.sin(this.clock * 22) * 4 : 0)) * k; }
      // 걷는 사람을 덮는 나무는 비쳐 보인다
      const over = p.h > 120 && p.y > this.a.pos.y && p.y - this.a.pos.y < p.h / TILE && Math.abs(p.x - this.a.pos.x) < p.w / TILE / 2;
      if (over) ctx.globalAlpha = 0.45;
      if (p.h > 60) this.shade(p.x, p.y - 0.06, p.w * 0.27, ox, oy);
      ctx.drawImage(im, p.x * T - ox - w / 2 + sx, p.y * T - oy - h, w, h);
      ctx.globalAlpha = 1;
    }
    this.air(ox, oy, T);
    this.tag();
  }
  private shade(x: number, y: number, r: number, ox: number, oy: number): void {
    const { ctx, k } = this, T = TILE * k;
    ctx.drawImage(sprite('shadow'), x * T - ox - r * 1.25 * k, y * T - oy - r * 0.45 * k, r * 2.5 * k, r * 0.9 * k);
  }
  /** 살아 있는 것: 그림자, 좌우 뒤집기, 들썩임 */
  private stand(im: HTMLCanvasElement, x: number, y: number, w: number, h: number, ox: number, oy: number, flip: boolean, lift: number, wide: number): void {
    const { ctx, k } = this, T = TILE * k, W = w * k * (1 + PAD * 2), H = h * k * (1 + PAD * 2);
    this.shade(x, y - 0.04, w * wide * 0.8, ox, oy);
    ctx.save();
    ctx.translate(x * T - ox, y * T - oy - lift * k);
    if (flip) ctx.scale(-1, 1);
    ctx.drawImage(im, -W / 2, -H + h * k * PAD, W, H);
    ctx.restore();
  }
  private nodeThings(n: MapNode, list: (Thing & { draw?: () => void })[]): void {
    const done = this.a.done.includes(n.id), { k } = this, T = TILE * k, ox = this.cam.x * k, oy = this.cam.y * k;
    const x = n.x + 0.5, y = n.y + 0.9;
    const add = (art: string, w: number, h: number, yy: number, flip = false, lift = 0) => list.push({ x, y: yy, art, w, h, draw: () => this.stand(sprite(art), x, yy, w, h, ox, oy, flip, lift, 0.42) });
    if (n.type === 'fight' && !done) {
      const m = c.monsters[n.foe!], w = m.boss ? 330 : 176, h = m.boss ? 300 : 160;
      add(`${this.a.met.includes(m.id) ? 'monster' : 'shadow'}:${m.kind}`, w, h, n.y + 1.25, this.a.pos.x > x + 0.5, this.calm ? 0 : Math.sin(this.clock * 1.7 + n.x) * 2 + 2);
    } else if (n.type === 'gate' && !done) { const art = GATE[n.legend!], dark = art === 'shade'; add(`prop:${art}`, dark ? 250 : 200, dark ? 218 : PROP_SIZE[art], n.y + 1.45); }
    else if (n.type === 'event' && !done) { add('prop:sign', 84, 84, y); list.push({x,y:y+0.01,art:'',w:0,h:0,draw:()=>{this.ctx.save();this.ctx.font='bold 23px sans-serif';this.ctx.fillStyle='#ffda74';this.ctx.textAlign='center';this.ctx.fillText('!',x*T-ox,y*T-oy-72*k);this.ctx.restore();}}); }
    else if (n.type === 'trace') { const art = n.id === 't-start' ? 'sign' : 'relic'; if (n.id !== 't-pond') add(`prop:${art}`, PROP_SIZE[art], PROP_SIZE[art], y); }
    else if (PROP[n.type]) {
      if (n.type === 'footprint') { if (!done) list.push({ x, y: y - 2, art: '', w: 74, h: 74, draw: () => { const im = sprite('prop:prints'), W = 82 * k; this.ctx.drawImage(im, x * T - ox - W / 2, y * T - oy - W, W, W); } }); return; }
      const art = PROP[n.type]! + (done && n.type !== 'camp' ? 'Open' : '');
      add(`prop:${art}`, PROP_SIZE[art], PROP_SIZE[art], y);
      if (n.type === 'camp' && !done) list.push({ x, y: y + 0.01, art: '', w: 0, h: 0, draw: () => this.fire(x * T - ox, (y - 0.3) * T - oy) });
    }
  }
  /** 모닥불: 끝이 뾰족한 불꽃 혀를 먹선, 붉은색, 노란색 차례로 겹친다 */
  private fire(x: number, y: number): void {
    const { ctx, k } = this, t = this.clock;
    for (const [color, s] of [['#0d0714', 1.16], ['#e8432e', 1], ['#ff9a3a', 0.72], ['#ffeaa0', 0.4]] as const) {
      ctx.fillStyle = color; ctx.beginPath();
      for (let i = -1; i <= 1; i++) {
        const w = (i ? 11 : 16) * k * s, h = (i ? 34 : 58) * k * s * (0.9 + Math.sin(t * 8 + i * 2) * 0.12), X = x + i * 14 * k, tip = X + Math.sin(t * 5 + i) * 6 * k - i * 5 * k;
        ctx.moveTo(X - w, y); ctx.bezierCurveTo(X - w * 1.3, y - h * 0.45, tip - w * 0.1, y - h * 0.5, tip, y - h); ctx.bezierCurveTo(tip + w * 0.5, y - h * 0.5, X + w * 1.3, y - h * 0.4, X + w, y); ctx.quadraticCurveTo(X, y + 5 * k * s, X - w, y);
      }
      ctx.fill();
    }
  }
  private water(ox: number, oy: number, T: number): void {
    const { ctx, k } = this, x0 = Math.floor(ox / T), y0 = Math.floor(oy / T);
    ctx.fillStyle = '#e0fcff';
    for (let y = y0; y < y0 + 13; y++) for (let x = x0; x < x0 + 21; x++) if (tileAt(c, x, y) === '~') {
      const p = (this.clock * 0.35 + noise(x * 3.3, y * 7.7)) % 1, X = (x + noise(x, y * 2.2)) * T - ox, Y = (y + p) * T - oy, a = Math.sin(p * Math.PI), w = 17 * k * a;
      ctx.globalAlpha = a * 0.75;
      ctx.beginPath(); ctx.moveTo(X - w, Y); ctx.quadraticCurveTo(X, Y - 5 * k, X + w, Y); ctx.quadraticCurveTo(X, Y - 1.5 * k, X - w, Y); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  /** 등불, 밤빛, 떠오르는 정령 빛 */
  private air(ox: number, oy: number, T: number): void {
    const { ctx, k } = this, w = ctx.canvas.width, h = ctx.canvas.height, px = this.a.pos.x * T - ox, py = this.a.pos.y * T - oy;
    // 어둠의 막은 화면보다 크게 깔아, 맵 끝에서도 빛이 걷는 사람을 따라간다
    const W = w * 1.3, H = h * 1.3;
    ctx.drawImage(sprite('gloom'), Math.max(w - W, Math.min(0, px - W / 2)), Math.max(h - H, Math.min(0, py - H / 2)), W, H);
    ctx.globalCompositeOperation = 'lighter';
    const glow = (x: number, y: number, r: number, c0: string) => { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, c0); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); };
    glow(px + (this.flip ? -30 : 30) * k, py - 66 * k, 210 * k, `rgba(150,84,26,${0.5 + Math.sin(this.clock * 7) * 0.03})`);
    for (const n of Object.values(c.nodes)) if (n.type === 'camp' && !this.a.done.includes(n.id)) glow((n.x + 0.5) * T - ox, (n.y + 0.4) * T - oy, 240 * k, `rgba(210,80,30,${0.55 + Math.sin(this.clock * 9) * 0.05})`);
    ctx.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 26; i++) {
      const s = 0.5 + noise(i, 3) , x = (((i * 211.7 + Math.sin(this.clock * 0.7 + i) * 34) * k - ox) % w + w) % w, y = (((i * 137.3 - this.clock * 26 * s) * k - oy) % h + h) % h, r = (1.6 + s * 2) * k;
      ctx.globalAlpha = 0.35 + 0.6 * Math.abs(Math.sin(this.clock * 1.8 + i * 1.7)); ctx.fillStyle = ['#ff8a42', '#9ff5d0', '#d8f07a', '#7cc8ff'][i % 4];
      ctx.beginPath(); ctx.moveTo(x, y - r * 1.8); ctx.lineTo(x + r * 0.8, y); ctx.lineTo(x, y + r * 1.8); ctx.lineTo(x - r * 0.8, y); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  /** 가까운 괴물의 이름표 */
  private tag(): void {
    const el = this.root.querySelector<HTMLElement>('.tag')!, { pos, done, met } = this.a;
    const n = Object.values(c.nodes).find((q) => q.type === 'fight' && !done.includes(q.id) && Math.hypot(q.x + 0.5 - pos.x, q.y + 0.5 - pos.y) < 6.5);
    el.style.display = n ? '' : 'none';
    if (!n) return;
    const m = c.monsters[n.foe!], name = met.includes(m.id) ? m.name : '???';
    if (el.textContent !== name) el.textContent = name;
    el.style.left = `${(n.x + 0.5) * TILE - this.cam.x}px`; el.style.top = `${Math.max(80, (n.y + 1.25) * TILE - (m.boss ? 312 : 172) - this.cam.y)}px`;
  }
}
