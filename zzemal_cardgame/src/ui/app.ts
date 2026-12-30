import { SoundEngine } from './sound.ts';
import { loadArt } from '../art/gallery.ts';
import { content as c } from '../data.ts';
import * as adv from '../logic/adventure.ts';
import { BattleView } from './battle-view.ts';
import { detailHtml } from './card-view.ts';
import { FieldView } from './field-view.ts';
import * as view from './screens.ts';
import { loadAdventure, loadSettings, saveAdventure, saveSettings } from './store.ts';

/** 받침에 맞춰 을/를을 붙인다 */
const withObject = (w: string): string => w + ((w.charCodeAt(w.length - 1) - 0xac00) % 28 ? '을' : '를');
const fresh = () => adv.newAdventure(c, (Date.now() ^ (Math.random() * 2 ** 31)) | 0);

export function startApp(): void {
  const stage = document.getElementById('stage')!, screen = document.getElementById('screen')!, modal = document.getElementById('modal')!, note = document.getElementById('toast')!;
  let a = loadAdventure() ?? fresh();
  const settings = loadSettings();
  const soundEngine = new SoundEngine();
  const sound = (e: import('../logic/battle.ts').Event, foeId:string) => soundEngine.play(e,foeId,settings.volume,settings.muted);
  let tab: string = 'all';
  let live: BattleView | FieldView | null = null; // 스스로 그리는 화면(싸움, 맵)
  let timer = 0;
  let practice: import('../logic/battle.ts').Battle | null = null;

  const fit = () => stage.style.setProperty('--scale', String(Math.min(document.documentElement.clientWidth / 1280, document.documentElement.clientHeight / 720)));
  addEventListener('resize', fit);
  fit();
  const toast = (t: string) => { note.textContent = t; note.className = 'on'; clearTimeout(timer); timer = window.setTimeout(() => { note.className = ''; }, 2200); };
  const learn = (seen: string[]) => { for (const k of seen) if (!a.known.includes(k)) { a.known.push(k); toast(`도감에 적었어요: ${c.monsters[k.split('.')[0]].moves[k.split('.')[1]].sign}`); } };

  function render(): void {
    saveAdventure(a);
    live?.destroy();
    live = null;
    stage.classList.toggle('fast', settings.fast);
    if (practice) {
      live = new BattleView(screen, practice, {
        known: () => [], learn: () => {}, save: () => {}, fast: () => settings.fast, toast, sound,
        hud: () => `<header class="hud"><b>덱 연습 · 5턴</b><button data-act="quit-practice">연습 나가기</button><button data-act="sound-settings">소리</button><button data-act="fast">빠르게</button></header>`,
        done: () => { const damage = [...practice!.practiceDamage!]; practice = null; render(); modal.innerHTML = view.practiceResult(damage); },
      });
      return;
    }
    if (a.phase === 'battle') {
      if (a.battle!.result) { adv.settle(c, a); render(); if (a.lastRecap) modal.innerHTML = view.recapModal(a); return; }
      live = new BattleView(screen, a.battle!, {
        known: () => a.known, learn, save: () => saveAdventure(a), fast: () => settings.fast, toast, sound, hud: () => view.hud(a),
        done: () => { adv.settle(c, a); render(); if (a.lastRecap) modal.innerHTML = view.recapModal(a); },
      });
      if (!settings.sawRules) { settings.sawRules = true; saveSettings(settings); modal.innerHTML = view.rulesModal(); }
      return;
    }
    if (a.phase === 'map') {
      live = new FieldView(screen, a, { hud: view.hud(a), save: () => saveAdventure(a), toast, enter: (id) => { if (adv.enter(c, a, id) && c.nodes[id].opened) toast(c.nodes[id].opened!); render(); } });
      return;
    }
    const keep = new Map([...screen.querySelectorAll<HTMLElement>('[data-keep]')].map((x) => [x.dataset.keep, x.scrollTop]));
    screen.innerHTML = {
      partner: view.partner, deck: () => view.deck(a, tab), reward: () => view.reward(a), legend: () => view.reward(a),
      event: () => view.trailEvent(a), camp: () => view.camp(a), defeat: () => view.defeat(a), clear: () => view.clear(a),
    }[a.phase as Exclude<adv.Phase, 'battle' | 'map'>]();
    screen.querySelectorAll<HTMLElement>('[data-keep]').forEach((x) => { x.scrollTop = keep.get(x.dataset.keep) ?? 0; });
  }

  const acts: Record<string, (id: string) => void> = {
    partner: (id) => { adv.choosePartner(c, a, id); tab = 'all'; },
    tab: (id) => { tab = id; screen.querySelector('[data-keep=shelf]')?.scrollTo(0, 0); },
    add: (id) => { const no = adv.whyNotAdd(c, a, id); if (no) toast(no); else adv.addCard(c, a, id); },
    remove: (id) => { adv.removeCard(a, id); },
    recipe: (id) => adv.useRecipe(c, a, id),
    practice: () => { practice = adv.startPractice(c, a); },
    'quit-practice': () => { practice = null; },
    'clear-deck': () => adv.clearDeck(a),
    'switch-deck': (id) => { adv.switchDeck(a, Number(id)); },
    'new-deck': () => { adv.newDeck(a); },
    lead: (id) => adv.setLead(c, a, id),
    walk: () => { adv.closeDeck(c, a); },
    'open-deck': () => adv.openDeck(a),
    take: (id) => { adv.take(c, a, id); toast(c.relics[id] ? `${c.relics[id].name} · 이번 모험에 적용돼요` : `${withObject(c.cards[id].name)} 얻었어요. ‘덱 고치기’에서 넣어 보세요`); },
    skip: () => { adv.take(c, a, null); },
    'trail-choice': (id) => adv.chooseTrail(c, a, Number(id), screen.querySelector<HTMLSelectElement>(`[data-event-card="${id}"]`)?.value),
    'trail-leave': () => adv.chooseTrail(c, a, null),
    rest: () => adv.rest(c, a),
    'leave-camp': () => adv.leaveCamp(a),
    restart: () => adv.restart(c, a),
    fast: () => { settings.fast = !settings.fast; saveSettings(settings); toast(settings.fast ? '연출을 빠르게 보여 줘요' : '연출을 천천히 보여 줘요'); },
    'reset-yes': () => { a = fresh(); modal.innerHTML = ''; },
  };
  /** 그림을 모두 칠한 뒤 첫 화면을 연다 */
  async function open(): Promise<void> {
    const cover = document.getElementById('loading')!;
    cover.className = 'on';
    await new Promise((ok) => setTimeout(ok, 40));
    await loadArt((n, all) => { cover.querySelector<HTMLElement>('i')!.style.width = `${(n / all) * 100}%`; });
    render();
    cover.className = '';
  }
  const press = (el: HTMLElement): void => {
    const act = el.dataset.act!;
    if (act === 'close') modal.innerHTML = '';
    else if (act === 'recap' && a.lastRecap) modal.innerHTML = view.recapModal(a);
    else if (act === 'sound-settings') modal.innerHTML = view.soundModal(settings);
    else if (act === 'rules') modal.innerHTML = view.rulesModal();
    else if (act === 'codex') modal.innerHTML = view.codexModal(a);
    else if (act === 'reset') modal.innerHTML = view.resetModal();
    else { acts[act]?.(el.dataset.id ?? ''); if (act !== 'fast') render(); }
  };
  const target = (e: Event) => { const el = (e.target as HTMLElement).closest<HTMLElement>('[data-act]'); return el && !(el as HTMLButtonElement).disabled ? el : null; };
  screen.addEventListener('change', (e) => {
    const el = e.target as HTMLInputElement;
    if (el.matches('[data-deck-name]')) {
      adv.renameDeck(a, el.value);
      el.value = a.deckSlots[a.activeDeck].name;
      saveAdventure(a);
      const btn = screen.querySelector<HTMLButtonElement>('[data-act=switch-deck].on');
      if (btn) btn.title = el.value;
    }
  });
  stage.addEventListener('pointerdown', () => soundEngine.unlock(), {capture:true});
  stage.addEventListener('keydown', () => soundEngine.unlock(), {capture:true});
  modal.addEventListener('input', (e) => {
    const el=e.target as HTMLInputElement;
    if (el.matches('[data-volume]')) { settings.volume=Number(el.value)/100; modal.querySelector<HTMLElement>('[data-volume-value]')!.textContent=el.value+'%'; }
    else if (el.matches('[data-muted]')) settings.muted=el.checked;
    else return;
    saveSettings(settings);
  });
  stage.addEventListener('click', (e) => {
    const el = target(e);
    if (el) press(el); else if (e.target === modal) modal.innerHTML = '';
  });
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape') modal.innerHTML = '';
    const el = target(e);
    if ((e.key === 'Enter' || e.key === ' ') && el && el.tagName !== 'BUTTON') { e.preventDefault(); press(el); }
  });
  // 덱 짜기에서 목록에 올린 카드의 풀이
  screen.addEventListener('pointerover', (e) => {
    const peek = screen.querySelector<HTMLElement>('.peek');
    if (!peek) return;
    const el = (e.target as HTMLElement).closest<HTMLElement>('aside li, .grid .card');
    peek.className = `peek ${el ? 'on' : ''} ${el?.matches('li') ? 'side' : ''}`;
    if (el) peek.innerHTML = detailHtml(el.dataset.card!);
  });
  void open();
}
