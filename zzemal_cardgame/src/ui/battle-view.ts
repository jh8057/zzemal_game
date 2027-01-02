import { relicArt } from '../art/relics.ts';
// 싸움 화면. 규칙은 logic/battle.ts가 풀고, 여기서는 사건을 한 장면씩 보여 준다.
import { bushArt, forestBack, legendArt, minionArt, monsterArt, smallArt } from '../art/gallery.ts';
import { content as c } from '../data.ts';
import { attack, attackOf, canAttack, canPlay, costOf, currentMove, endTurn, isHidden, monsterOf, moveKey, moveOwner, mulligan, play, previewPlay, rageOf, type Battle, type Event, type OnEvent, type Target } from '../logic/battle.ts';
import { cardHtml, detailHtml, emberIcon } from './card-view.ts';

interface Frame { e: Event; b: Battle }
interface Hooks { known: () => string[]; learn: (seen: string[]) => void; save: () => void; done: () => void; fast: () => boolean; toast: (t: string) => void; hud: () => string; sound: (e: Event, foeId:string) => void }

const FRONT = 768, STEP = 136;
const slotX = (i: number) => FRONT - i * STEP;
const WAIT: Partial<Record<Event['t'], number>> = { attack: 190, hit: 260, heal: 220, move: 850, burst: 420, die: 160, summon: 350, dizzy: 500, douse: 420, grow: 90, buff: 90, bind: 300, embers: 160, play: 180, turn: 200, line: 130, recall: 200, draw: 90, legend: 1700 };

export class BattleView {
  private root: HTMLElement; private real: Battle; private h: Hooks;
  private held: { uid: number; x: number; y: number; moved: boolean; down: boolean } | null = null;
  private striker: number | null = null;
  private replaceCards = new Set<number>();
  private busy = false; private skip = false; private gone = false;
  private wake: (() => void) | null = null;
  private ghost = document.createElement('div');
  private ac = new AbortController();

  constructor(root: HTMLElement, b: Battle, h: Hooks) {
    this.root = root; this.real = b; this.h = h;
    root.innerHTML = `<div class="battle"><div class="back">${forestBack()}</div><div class="scene"></div><div class="fx"></div></div>`;
    this.ghost.className = 'ghost';
    root.firstElementChild!.append(this.ghost);
    const on = (t: string, f: (e: any) => void) => root.addEventListener(t, f, { signal: this.ac.signal });
    on('pointerdown', (e) => this.down(e));
    addEventListener('pointermove', (e) => this.move(e), { signal: this.ac.signal });
    addEventListener('pointerup', (e) => this.up(e), { signal: this.ac.signal });
    addEventListener('pointercancel', () => this.drop(), { signal: this.ac.signal });
    on('pointerover', (e) => this.hover(e));
    addEventListener('keydown', (e) => this.key(e), { signal: this.ac.signal });
    this.draw(b);
  }
  destroy(): void { this.gone = true; this.ac.abort(); this.wake?.(); }

  // ── 그리기 ──
  private draw(b: Battle): void {
    const scene = this.root.querySelector<HTMLElement>('.scene')!;
    const old = new Map<string, DOMRect>();
    scene.querySelectorAll<HTMLElement>('[data-uid]').forEach((el) => old.set(el.dataset.uid!, el.getBoundingClientRect()));
    const m = monsterOf(c, b), mv = currentMove(c, b), known = this.h.known().includes(`${moveOwner(c, m.id, moveKey(c, b))}.${moveKey(c, b)}`);
    const mine = !this.busy && !b.result;
    const rage = rageOf(c, b);
    const n = b.hand.length, gap = Math.min(130, 660 / Math.max(1, n - 1));
    const total = mine ? this.volley(b) : 0;
    scene.innerHTML = `${this.h.hud()}
      <aside class="info">${this.hint(b)}</aside>${b.relics?.length ? `<div class="battle-relics" aria-label="이번 모험의 유물">${b.relics.map(id=>`<button title="${c.relics[id].name}: ${c.relics[id].text}" aria-label="${c.relics[id].name}: ${c.relics[id].text}">${relicArt(id)}<span>${c.relics[id].name}: ${c.relics[id].text}</span></button>`).join('')}</div>` : ''}
      <div class="foe pose-${mv.pose} ${b.foe.dizzy ? 'dizzy' : ''} ${this.striker !== null ? 'aim' : ''}" data-foe="foe">${b.practiceDamage ? '<div class="practice-dummy"><i></i><b></b><span></span></div>' : monsterArt(m.kind, mv.pose)}</div>
      <div class="foebar"><b>${m.name}</b><div class="bar"><i style="width:${(b.foe.hp / b.foe.maxHp) * 100}%"></i><span>${b.practiceDamage ? `피해 ${b.practiceDamage.reduce((a,n) => a+n,0)}` : `${b.foe.hp} / ${b.foe.maxHp}`}</span></div>
        ${b.embers ? `<span class="embers" title="쌓인 불씨">${emberIcon}${b.embers}</span>` : ''}</div>
      <div class="sign ${known ? 'known' : ''}"><b>${mv.sign}</b><span>${b.practiceDamage ? '공격하지 않아요' : known ? `${mv.name}: ${mv.note}` : '처음 보는 낌새예요'}</span>${b.foe.dizzy ? '<em>지쳐서 받는 피해 1.5배</em>' : ''}${rage ? `<em>사나워짐: 매 차례 나에게 ${rage}</em>` : ''}</div>
      ${b.line.map((u, i) => `<div class="unit ${c.cards[u.id].type} ${c.cards[u.id].clan} ${mine && u.attacks > 0 ? 'ready' : ''} ${u.uid === this.striker ? 'chosen' : ''}" data-uid="${u.uid}" data-card="${u.id}" style="left:${slotX(i) - 62}px">
          <div class="pic">${c.cards[u.id].type === 'legend' ? legendArt(u.id) : smallArt(u.id)}</div>${isHidden(c, b, i) ? `<div class="bush">${bushArt()}</div>` : ''}
          <span class="atk ${attackOf(c, b, i) > c.cards[u.id].atk! ? 'up' : ''}">${attackOf(c, b, i)}</span><span class="hp ${u.hp < u.maxHp ? 'hurt' : u.hp > c.cards[u.id].hp! ? 'up' : ''}">${Math.max(0, u.hp)}</span>
          <strong>${c.cards[u.id].name}</strong>${u.bound ? '<em>거미줄에 묶임</em>' : ''}</div>`).join('')}
      ${b.line.length ? '' : '<p class="empty">여기가 대열이에요. 오른쪽 끝이 맨 앞이에요.</p>'}
      <div class="ends"><span style="left:${slotX(0) - 30}px">맨 앞</span>${b.line.length > 1 ? `<span style="left:${slotX(b.line.length - 1) - 48}px">맨 뒤 · 수풀</span>` : ''}</div>
      ${b.minions.map((x, i) => `<div class="minion ${this.striker !== null ? 'aim' : ''}" data-uid="${x.uid}" data-foe="${x.uid}" title="${c.minions[x.id].name}: 괴물 차례마다 나에게 피해 ${c.minions[x.id].atk}" style="left:${862 + i * 98}px">${minionArt(x.id)}<span class="atk">${c.minions[x.id].atk}</span><span class="hp">${Math.max(0, x.hp)}</span></div>`).join('')}
      <div class="marks"></div>
      <div class="me" data-me><div class="heart"><b>${b.hp}</b><small>/ ${b.maxHp}</small></div>${b.ward ? `<span class="ward">받는 피해 -${b.ward}</span>` : ''}</div>
      <div class="mana"><div>${Array.from({ length: c.rules.maxMana }, (_, i) => `<i class="${i < b.mana ? 'on' : i < b.manaMax ? 'used' : ''}"></i>`).join('')}</div><b>마나 ${b.mana} / ${b.manaMax}</b></div>
      <div class="hand">${b.hand.map((i, at) => {
        const no = canPlay(c, b, i.uid);
        const off = at - (n - 1) / 2;
        return cardHtml(i.id, { cost: costOf(c, i), cls: `${mine && !no ? 'can' : ''} ${this.held?.uid === i.uid ? 'held' : ''}`, attrs: `data-uid="${i.uid}" style="left:${395 + off * gap}px;rotate:${off * 1.6}deg;top:${Math.abs(off) * Math.abs(off) * 1.5}px"` });
      }).join('')}</div>
      <div class="acts"><small>${b.turn}턴 · 남은 덱 ${b.deck.length}장</small>${b.practiceDamage ? `<small>턴별 피해: ${Array.from({length:b.turn},(_,i) => b.practiceDamage![i] ?? 0).join(' / ')}</small>` : ''}
        <button data-do="all" ${mine && b.line.some((u) => u.attacks > 0) ? '' : 'disabled'}>모두 공격${total ? ` <b>${total}</b>` : ''}</button>
        <button data-do="end" class="primary" ${mine ? '' : 'disabled'}>턴 끝내기</button></div>
      ${b.mulliganOpen ? `<div class="mulligan"><section><h1>첫 손패 바꾸기</h1><p>바꿀 카드를 고르세요. 비용 2 이하 동료는 덱에 있다면 한 장 이상 보장돼요.</p><div class="mulligan-cards">${b.hand.map(i => `<button class="${this.replaceCards.has(i.uid) ? 'selected' : ''}" data-mulligan="${i.uid}" aria-pressed="${this.replaceCards.has(i.uid)}">${cardHtml(i.id)}<span>${this.replaceCards.has(i.uid) ? '바꾸기' : '유지'}</span></button>`).join('')}</div><button class="primary" data-mulligan="confirm">${this.replaceCards.size ? `${this.replaceCards.size}장 바꾸고 시작` : '이대로 시작'}</button></section></div>` : ''}`;
    if (!this.h.fast()) scene.querySelectorAll<HTMLElement>('[data-uid]').forEach((el) => {
      const from = old.get(el.dataset.uid!);
      const to = el.getBoundingClientRect();
      const k = this.scale();
      if (from) {
        const dx = (from.left - to.left) / k, dy = (from.top - to.top) / k;
        if (Math.abs(dx) + Math.abs(dy) > 3) el.animate([{ translate: `${dx}px ${dy}px` }, { translate: '0 0' }], { duration: 220, easing: 'ease-out' });
      } else if (old.size) el.animate([{ opacity: 0, translate: '0 24px' }, { opacity: 1, translate: '0 0' }], { duration: 200 });
    });
    this.marks();
  }
  /** '모두 공격'을 누르면 줄어들 괴물 체력. 가시 같은 숨은 기술은 귀띔하지 않는다 */
  private volley(b: Battle): number {
    const x = structuredClone(b);
    for (const uid of x.line.map((u) => u.uid)) while (canAttack(x, uid) && attack(c, x, uid, 'foe'));
    return x.practiceDamage ? (x.practiceDamage[x.turn - 1] ?? 0) - (b.practiceDamage![b.turn - 1] ?? 0) : b.foe.hp - x.foe.hp;
  }
  private hint(b: Battle): string {
    if (b.result) return '';
    if (this.busy) return '<h3>괴물과 겨루는 중</h3><p>아무 곳이나 누르면 빨리 넘어가요.</p>';
    if (this.striker !== null) return '<h3>누구를 공격할까요?</h3><p>괴물이나 졸개를 누르세요.</p>';
    const can = b.hand.some((i) => !canPlay(c, b, i.uid)), hit = b.line.some((u) => u.attacks > 0);
    if (can) return `<h3>카드를 낼 수 있어요</h3><p>${b.line.length ? '카드를 대열로 끌어 놓으세요. 동료 사이에도 끼울 수 있어요.' : '카드를 대열로 끌어 놓으세요. 맨 앞 동료가 나 대신 맞아 줘요.'}</p>`;
    if (hit) return '<h3>공격할 수 있어요</h3><p>빛나는 동료를 누르거나 ‘모두 공격’을 누르세요. 공격해도 반격은 없지만, 낌새는 살피세요.</p>';
    return '<h3>할 일을 마쳤어요</h3><p>턴을 끝내면 괴물이 낌새대로 움직이고, 다음 턴에 마나가 늘어요.</p>';
  }

  // ── 카드 내기: 끌어 놓기, 또는 눌러 고른 뒤 자리 누르기 ──
  private scale(): number { return this.root.getBoundingClientRect().width / 1280; }
  private at(e: { clientX: number; clientY: number }): { x: number; y: number } {
    const r = this.root.getBoundingClientRect(), k = this.scale();
    return { x: (e.clientX - r.left) / k, y: (e.clientY - r.top) / k };
  }
  private down(e: PointerEvent): void {
    const t = e.target as HTMLElement;
    if (this.busy) { this.skip = true; this.wake?.(); return; }
    if (this.real.result) return;
    if (this.real.mulliganOpen) {
      const button = t.closest<HTMLElement>('[data-mulligan]');
      if (!button) return;
      if (button.dataset.mulligan === 'confirm') {
        mulligan(c, this.real, [...this.replaceCards]); this.replaceCards.clear(); this.h.save(); this.draw(this.real);
      } else {
        const uid = Number(button.dataset.mulligan);
        if (this.replaceCards.has(uid)) this.replaceCards.delete(uid); else this.replaceCards.add(uid);
        this.draw(this.real);
      }
      return;
    }
    const act = t.closest<HTMLButtonElement>('[data-do]');
    if (act) { if (!act.disabled) act.dataset.do === 'end' ? this.end() : this.all(); return; }
    const p = this.at(e);
    const inHand = t.closest<HTMLElement>('.hand .card');
    if (inHand) {
      e.preventDefault();
      const uid = Number(inHand.dataset.uid);
      const no = canPlay(c, this.real, uid);
      if (this.held?.uid === uid && !this.held.down) return this.drop();
      this.drop();
      if (no) { this.h.toast(no); inHand.animate([{ translate: '-5px' }, { translate: '5px' }, { translate: '0' }], 160); return; }
      this.held = { uid, ...p, moved: false, down: true };
      inHand.classList.add('held');
      this.marks();
      return;
    }
    if (this.held && !this.held.down) { this.place(p); return; }
    const foe = t.closest<HTMLElement>('[data-foe]');
    if (foe && this.striker !== null) { const s = this.striker; this.striker = null; this.strike(s, foe.dataset.foe === 'foe' ? 'foe' : Number(foe.dataset.foe)); return; }
    const unit = t.closest<HTMLElement>('.unit');
    if (unit) {
      const uid = Number(unit.dataset.uid);
      if (!canAttack(this.real, uid)) { this.h.toast('이 동료는 다음 턴에 공격할 수 있어요'); return; }
      if (!this.real.minions.length) return void this.strike(uid, 'foe');
      this.striker = this.striker === uid ? null : uid;
      this.draw(this.real);
    } else if (this.striker !== null) { this.striker = null; this.draw(this.real); }
  }
  private move(e: PointerEvent): void {
    if (!this.held) return;
    const p = this.at(e);
    if (this.held.down && Math.hypot(p.x - this.held.x, p.y - this.held.y) > 8) this.held.moved = true;
    if (this.held.moved) {
      const inst = this.real.hand.find((i) => i.uid === this.held!.uid)!;
      if (!this.ghost.firstChild) this.ghost.innerHTML = cardHtml(inst.id, { cost: costOf(c, inst) });
      this.ghost.style.transform = `translate(${p.x - 60}px, ${p.y - 90}px)`;
    }
    this.marks(p);
  }
  private up(e: PointerEvent): void {
    if (!this.held?.down) return;
    this.held.down = false;
    if (!this.held.moved) return; // 눌러서 고른 상태로 남는다
    this.place(this.at(e));
  }
  private drop(): void {
    if (!this.held) return;
    this.held = null;
    this.ghost.innerHTML = '';
    this.root.querySelectorAll('.held').forEach((x) => x.classList.remove('held'));
    this.marks();
  }
  private spot(p: { x: number; y: number }): number | null {
    if (!this.held || p.y > 478 || p.y < 60) return null;
    const k = c.cards[this.real.hand.find((i) => i.uid === this.held!.uid)!.id];
    const n = this.real.line.length;
    if (k.type !== 'spell') return Math.max(0, Math.min(n, Math.round((FRONT + STEP / 2 - p.x) / STEP)));
    if (!k.target) return 0;
    const i = Math.round((FRONT - p.x) / STEP);
    return i >= 0 && i < n && p.y > 200 ? i : null;
  }
  private marks(p?: { x: number; y: number }): void {
    const el = this.root.querySelector<HTMLElement>('.marks');
    if (!el) return;
    if (!this.held) { el.innerHTML = ''; return; }
    const k = c.cards[this.real.hand.find((i) => i.uid === this.held!.uid)!.id];
    const at = p ? this.spot(p) : null, n = this.real.line.length;
    const peek = at === null ? null : previewPlay(c, this.real, this.held.uid, at);
    const prediction = peek ? `<div class="play-prediction">${peek.line.map((u,i) => `<span style="left:${slotX(i)-62}px">${c.cards[u.id].name}<b>⚔ ${u.atk} · ♥ ${u.hp}</b></span>`).join('')}<small>놓은 직후 · 불씨 ${this.real.embers} → ${peek.embers} · 마나 ${peek.mana} · 내 체력 ${peek.hp}</small></div>` : '';
    if (k.type === 'spell') {
      el.innerHTML = k.target
        ? this.real.line.map((_, i) => `<i class="ring ${i === at ? 'on' : ''}" style="left:${slotX(i) - 66}px"></i>`).join('') + '<b class="say">동료 하나를 고르세요</b>'
         : `<b class="say ${at === 0 ? 'on' : ''}">여기에 놓으면 주문을 써요</b>`;
      el.innerHTML += prediction;
      return;
    }
    el.innerHTML = Array.from({ length: n + 1 }, (_, i) => {
      const says = [i === 0 ? '맨 앞' : i === n ? '맨 뒤' : '', i === 0 && k.vanguard ? '바로 공격' : '', i === n && n > 0 ? '수풀에 숨음' : '', k.id === 'crow' && i > 0 ? `${c.cards[this.real.line[i - 1].id].name} 되돌림` : ''].filter(Boolean).join(' · ');
      return `<i class="gap ${i === at ? 'on' : ''}" style="left:${FRONT + STEP / 2 - i * STEP}px">${i === at && says ? `<b>${says}</b>` : ''}</i>`;
    }).join('') + prediction;
  }
  private place(p: { x: number; y: number }): void {
    const at = this.spot(p), uid = this.held?.uid;
    this.drop();
    if (at === null || uid === undefined) return;
    void this.run((b, on) => play(c, b, uid, at, on));
  }

  private hover(e: PointerEvent): void {
    if (this.held?.moved || this.busy) return;
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-card]');
    const info = this.root.querySelector('.info');
    if (!info) return;
    if (!el) { info.innerHTML = this.hint(this.real); return; }
    info.innerHTML = detailHtml(el.dataset.card!);
  }
  private key(e: KeyboardEvent): void {
    if (document.querySelector('#modal:not(:empty)')) return;
    if (e.key === 'Escape') { this.drop(); this.striker = null; if (!this.busy) this.draw(this.real); }
    if (this.real.mulliganOpen || this.busy || this.real.result || e.repeat) return;
    if (e.key === 'e' || e.key === 'E' || e.key === 'ㄷ') this.end();
    if (e.key === 'a' || e.key === 'A' || e.key === 'ㅁ') this.all();
  }

  // ── 진행 ──
  private strike(uid: number, t: Target): Promise<void> { return this.run((b, on) => attack(c, b, uid, t, on)); }
  private all(): void {
    this.drop();
    void this.run((b, on) => {
      for (const uid of b.line.map((u) => u.uid)) while (canAttack(b, uid) && attack(c, b, uid, 'foe', on));
    });
  }
  private end(): void { this.drop(); this.striker = null; void this.run((b, on) => endTurn(c, b, on)); }

  /** 규칙은 한 번에 풀어 저장하고, 화면은 기록한 장면을 차례로 보여 준다 */
  private async run(act: (b: Battle, on: OnEvent) => unknown): Promise<void> {
    if (this.busy || this.real.result) return;
    const frames: Frame[] = [];
    const before = this.real.seen.length;
    act(this.real, (e, b) => frames.push({ e, b: structuredClone(b) }));
    if (this.real.seen.length > before) this.h.learn(this.real.seen);
    this.h.save();
    this.busy = true;
    this.skip = false;
    for (const f of frames) {
      if (this.gone) return;
      this.show(f);
      const ms = WAIT[f.e.t] ?? 0;
      if (ms && !this.skip) await this.pause(this.h.fast() ? ms * 0.35 : ms);
    }
    if (this.gone) return;
    this.busy = false;
    this.draw(this.real);
    if (this.real.result) { await this.pause(500); if (!this.gone) this.h.done(); }
  }
  private pause(ms: number): Promise<void> {
    return new Promise((ok) => {
      const t = setTimeout(go, ms);
      const self = this;
      function go() { clearTimeout(t); self.wake = null; ok(); }
      this.wake = go;
    });
  }
  private el(who: Target | 'me'): HTMLElement | null {
    return this.root.querySelector(who === 'me' ? '[data-me]' : who === 'foe' ? '.foe' : `.scene [data-uid="${who}"]`);
  }
  private show({ e, b }: Frame): void {
    this.h.sound(e, e.t === 'move' ? moveOwner(c, b.foe.id, e.key) : b.foe.id);
    if (e.t !== 'legend') this.draw(b);
    const fx = this.root.querySelector<HTMLElement>('.fx')!;
    const add = (html: string, ms: number) => { const d = document.createElement('div'); d.innerHTML = html; const x = d.firstElementChild as HTMLElement; fx.append(x); setTimeout(() => x.remove(), ms); return x; };
    const float = (who: Target | 'me', text: string, cls: string) => {
      const el = this.el(who); if (!el) return;
      const r = el.getBoundingClientRect(), p = this.at({ clientX: r.left + r.width / 2, clientY: r.top + r.height * 0.3 });
      add(`<b class="num ${cls}" style="left:${p.x + (Math.random() - 0.5) * 30}px;top:${p.y}px">${text}</b>`, 900);
    };
    switch (e.t) {
      case 'hit': float(e.who, `-${e.n}`, 'bad'); this.el(e.who)?.animate([{ translate: '9px' }, { translate: '-7px' }, { translate: '0' }], 180); if (e.who === 'me') add('<i class="flash"></i>', 400); break;
      case 'heal': float(e.who, `+${e.n}`, 'good'); break;
      case 'attack': { const d = e.target === 'me' ? '-46px 20px' : '54px -8px'; this.el(e.uid)?.animate([{ translate: '0' }, { translate: d }, { translate: '0' }], 240); break; }
      case 'grow': float(e.uid, '자람', 'good'); break;
      case 'buff': float(e.uid, '세짐', 'good'); break;
      case 'bind': float(e.uid, '묶임', 'bad'); break;
      case 'embers': float('foe', `불씨 +${e.n}`, 'fire'); break;
      case 'burst': add('<i class="boom"></i>', 600); break;
      case 'douse': float('foe', '불씨가 꺼짐', 'bad'); break;
      case 'dizzy': float('foe', '지쳤다!', 'good'); break;
      case 'move': {
        const m = c.monsters[b.foe.id], mv = m.moves[e.key];
        this.el('foe')?.animate([{ translate: '0' }, { translate: '-60px 12px' }, { translate: '0' }], { duration: 420, delay: 250 });
        if (mv.act.length) add(`<div class="cry"><b>${mv.name}</b><span>${mv.note}</span></div>`, 1300);
        break;
      }
      case 'legend': {
        const k = c.cards[e.id];
        add(`<div class="entrance ${k.clan}">${legendArt(e.id)}<div><small>전설</small><b>${k.name}</b><span>${k.entrance}</span></div></div>`, this.h.fast() ? 600 : 1750);
        this.draw(b);
        break;
      }
    }
  }
}
