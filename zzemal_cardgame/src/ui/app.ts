// 화면을 잇는 곳. 규칙은 모두 src/logic에 맡기고, 결과를 저장한 뒤 보여 준다.
import { content } from '../data.ts';
import { newJourney, step, type Journey, type JourneyAction } from '../logic/journey.ts';
import { NightView } from './night-view.ts';
import { chooseScreen, deckModal, endScreen, menuModal, rewardScreen, rulesModal, shopScreen, startScreen } from './screens.ts';
import { loadJourney, loadSettings, saveJourney, saveSettings, TIP_IDS, type Settings, type TipId } from './store.ts';

const $ = (id: string) => document.getElementById(id)!;

export function startApp(): void {
  const screen = $('screen'), modal = $('modal'), stage = $('stage');
  const loaded = loadJourney();
  let journey: Journey | null = loaded.journey;
  let broken = loaded.broken;
  let settings: Settings = loadSettings();
  let atTitle = true, confirmNew = false;
  let marked: string | null = null; // 쉬는 시간에 뺄 카드

  const setSettings = (s: Partial<Settings>) => saveSettings((settings = { ...settings, ...s }));
  const seeTips = (ids: TipId[]) => setSettings({ tips: TIP_IDS.filter((t) => settings.tips.includes(t) || ids.includes(t)) });
  const night = new NightView(screen, $('held'), {
    journey: () => journey!, settings: () => settings, seeTips,
    act: (action) => dispatch({ type: 'night', action }),
  });

  function dispatch(a: JourneyAction): void {
    const { state, frames } = step(content, journey!, a);
    journey = state;
    saveJourney(state); // 연출보다 먼저 저장해, 도중에 닫아도 결과가 같다
    if (a.type === 'night') night.play(frames);
    else show();
  }

  function show(): void {
    night.close();
    const j = journey;
    if (atTitle || !j) screen.innerHTML = startScreen({ saved: !!j && j.phase !== 'end', broken, confirmNew });
    else if (j.phase === 'night') night.open();
    else if (j.phase === 'choose') screen.innerHTML = chooseScreen(j);
    else if (j.phase === 'reward') screen.innerHTML = rewardScreen(j);
    else if (j.phase === 'shop') screen.innerHTML = shopScreen(j, marked);
    else screen.innerHTML = endScreen(j);
  }

  function begin(): void {
    if (atTitle && journey && journey.phase !== 'end' && !confirmNew) {
      confirmNew = true;
      return show();
    }
    const asked = Number(new URLSearchParams(location.search).get('seed'));
    journey = newJourney(content, asked || Math.floor(Math.random() * 1e9) + 1);
    saveJourney(journey);
    atTitle = confirmNew = broken = false;
    show();
  }

  const commands: Record<string, (id?: string) => void> = {
    new: begin,
    continue: () => { atTitle = confirmNew = false; show(); },
    title: () => { atTitle = true; confirmNew = false; modal.innerHTML = ''; show(); },
    choose: (id) => dispatch({ type: 'chooseNight', enemy: id! }),
    pass: () => night.pass(),
    'leave-night': () => dispatch({ type: 'leaveNight' }),
    reward: (id) => dispatch({ type: 'takeReward', card: id ?? null }),
    buy: (id) => dispatch({ type: 'buy', card: id! }),
    mark: (id) => { marked = marked === id ? null : id!; show(); },
    remove: () => { const card = marked!; marked = null; dispatch({ type: 'remove', card }); },
    'leave-shop': () => { marked = null; dispatch({ type: 'leaveShop' }); },
    deck: () => { modal.innerHTML = deckModal(journey!); },
    menu: () => { modal.innerHTML = menuModal(settings); },
    rules: () => { modal.innerHTML = rulesModal(); },
    close: () => { modal.innerHTML = ''; },
    fast: () => { setSettings({ fast: !settings.fast }); modal.innerHTML = menuModal(settings); },
    'reset-tips': () => { setSettings({ tips: [] }); modal.innerHTML = menuModal(settings); if (journey?.night && !atTitle) show(); },
    'tip-ok': (id) => { seeTips([id as TipId]); show(); },
    'tip-skip': () => { seeTips(TIP_IDS); show(); },
  };

  // 연출 중에 누르면 넘기기만 한다. 같은 누름이 새로 그려진 단추까지 누르지 않게 뒤따르는 click을 삼킨다.
  let swallow = false;
  window.addEventListener('pointerdown', (e) => {
    swallow = false;
    if (night.busy && !modal.innerHTML) {
      swallow = true;
      night.skip();
    } else if (!modal.innerHTML) night.onDown(e);
  });
  const run = (target: EventTarget | null) => {
    const el = (target as Element).closest<HTMLElement>('[data-do]');
    if (el && !(el as HTMLButtonElement).disabled) commands[el.dataset.do!](el.dataset.id);
  };
  window.addEventListener('click', (e) => {
    if (swallow) swallow = false;
    else run(e.target);
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') modal.innerHTML = '';
    // 단추 역할을 하는 카드는 브라우저가 Enter를 눌림으로 바꿔 주지 않는다
    if (e.key === 'Enter' && (e.target as Element).matches('.card[data-do]')) run(e.target);
  });

  // 1280×720으로 짠 무대를 창 크기에 맞춰 통째로 키운다
  const fit = () => stage.style.setProperty('--scale', String(Math.min(innerWidth / 1280, innerHeight / 720)));
  window.addEventListener('resize', fit);
  fit();
  show();
}
