// 밤 화면을 뺀 나머지 화면. 상태를 받아 HTML을 돌려주기만 한다.
import { dollArt, nightmareArt } from '../art/index.ts';
import { content } from '../data.ts';
import { canBuy, canRemove, type Ending, type Journey } from '../logic/journey.ts';
import { fullCard } from './cards.ts';
import type { Settings } from './store.ts';

const { rules } = content;
export const DREAMS = ['초저녁', '한밤', '새벽'];
const NODE_NAME = { battle: '밤', shop: '쉬는 시간', boss: '잠 도둑' };

export function hud(j: Journey): string {
  const track = content.run.map((n, i) => `<li class="${n.type} ${i < j.node ? 'done' : i === j.node ? 'now' : ''}" title="${NODE_NAME[n.type]}"></li>`).join('');
  return `<header class="hud">
    <span class="sleep" title="잠: 0이 되면 여정이 끝난다">잠 <b>${j.sleep}</b></span>
    <ol class="track" aria-label="여정 ${j.node + 1}/${content.run.length}">${track}</ol>
    <span class="where">${NODE_NAME[content.run[j.node].type]} (${j.node + 1}/${content.run.length})</span>
    <button data-do="deck">덱 ${j.deck.length}장</button>
    <button data-do="menu">설정</button>
  </header>`;
}

export function startScreen(o: { saved: boolean; broken: boolean; confirmNew: boolean }): string {
  return `<section class="title">
    <div class="window"><i class="moon"></i></div>
    <h1>인형들의 불침번</h1>
    <p>하룻밤에 꿈은 세 번 찾아오는데,<br>인형은 하룻밤에 한 번씩만 나설 수 있다.</p>
    <div class="guard">${['rabbit', 'cat', 'bear', 'elephant', 'hedgehog'].map(dollArt).join('')}</div>
    <div class="buttons">
      ${o.saved ? '<button class="primary" data-do="continue">이어 하기</button>' : ''}
      <button class="${o.saved ? '' : 'primary'}" data-do="new">${o.confirmNew ? '정말 새로 시작 (지금 여정은 사라져요)' : '새 여정'}</button>
      <button data-do="rules">규칙</button>
    </div>
    ${o.broken ? '<p class="notice">지난 저장을 읽을 수 없어요. 새 여정으로 시작해 주세요.</p>' : ''}
  </section>`;
}

export function chooseScreen(j: Journey): string {
  const boss = content.run[j.node].type === 'boss';
  return `${hud(j)}<section class="page">
    <h2>${boss ? '마지막 밤이에요' : '오늘 밤은 누구를 막을까요?'}</h2>
    <p class="lead">${boss ? '이기면 아이가 푹 자고, 지면 여정이 끝나요.' : `이기면 잠 +${rules.winSleep}, 내리 두 꿈을 이기면 +${rules.cleanWinSleep} 더. 지면 잠 -${rules.loseSleep}.`}</p>
    <div class="choices">${j.options.map((id) => {
      const e = content.enemies[id];
      return `<button class="enemy-choice" data-do="choose" data-id="${id}">${nightmareArt(id)}<strong>${e.name}</strong><span>${e.habit}</span></button>`;
    }).join('')}</div>
  </section>`;
}

export function rewardScreen(j: Journey): string {
  return `${hud(j)}<section class="page">
    <h2>새 인형을 한 장 데려가세요</h2>
    <p class="lead">고른 인형은 다음 밤부터 덱에 섞여요.</p>
    <div class="offer">${j.offer.map((id) => fullCard(id, { cls: 'pick', attrs: `role="button" tabindex="0" data-do="reward" data-id="${id}"` })).join('')}</div>
    <div class="buttons"><button data-do="reward">안 데려가기</button></div>
  </section>`;
}

export function shopScreen(j: Journey, marked: string | null): string {
  const buy = canBuy(content, j), remove = canRemove(content, j);
  return `${hud(j)}<section class="page shop">
    <h2>쉬는 시간</h2>
    <p class="lead">잠을 써서 덱을 다듬어요. 잠이 0이 되면 안 되니 마지막 1은 쓸 수 없어요.</p>
    <div class="shop-cols">
      <div><h3>데려오기</h3><div class="offer">${j.offer.map((id) => `<div class="sale">${fullCard(id)}<button data-do="buy" data-id="${id}" ${buy ? '' : 'disabled'}>잠 ${rules.shopCard}</button></div>`).join('') || '<p>다 데려왔어요.</p>'}</div></div>
      <div><h3>덱에서 빼기</h3>
        <div class="deck-grid compact">${groups(j.deck).map(([id, n]) => `<div class="stack">${fullCard(id, { cls: `pick ${marked === id ? 'marked' : ''}`, attrs: `role="button" tabindex="0" data-do="mark" data-id="${id}"` })}<span>${n}장</span></div>`).join('')}</div>
        <button data-do="remove" ${remove && marked ? '' : 'disabled'}>${marked ? `${content.cards[marked].name} 한 장 빼기 (잠 ${rules.shopRemove})` : '뺄 인형을 고르세요'}</button></div>
    </div>
    <div class="buttons"><button class="primary" data-do="leave-shop">다음 밤으로</button></div>
  </section>`;
}

const ENDINGS: Record<Ending, [string, string]> = {
  won: ['아이가 푹 잤어요', '인형들이 끝까지 불침번을 섰어요.'],
  bossLost: ['잠 도둑이 다녀갔어요', '마지막 밤을 막지 못했어요.'],
  noSleep: ['아이가 깨어 버렸어요', '남은 잠이 없어요.'],
};

export function endScreen(j: Journey): string {
  const [title, text] = ENDINGS[j.ending!];
  return `<section class="page end ${j.ending}">
    <h2>${title}</h2><p class="lead">${text}</p>
    <ol class="history">${j.history.map((h) => `<li class="${h.won ? 'won' : 'lost'}">${nightmareArt(h.enemy)}<strong>${content.enemies[h.enemy].name}</strong>
      <span class="pips">${h.dreams.map((w) => `<i class="${w ? 'won' : 'lost'}"></i>`).join('')}</span><span>${h.won ? '막음' : '못 막음'}${h.sleep ? ` · 잠 ${h.sleep > 0 ? '+' : ''}${h.sleep}` : ''}</span></li>`).join('')}</ol>
    <div class="buttons"><button class="primary" data-do="new">바로 새 여정</button><button data-do="deck">마지막 덱 보기</button><button data-do="title">처음으로</button></div>
    <p class="seed">여정 번호 ${j.seed}</p>
  </section>`;
}

/** 같은 카드를 묶는다. 무리 순서로 늘어놓는다. */
export function groups(deck: string[]): [string, number][] {
  const count = new Map<string, number>();
  for (const id of deck) count.set(id, (count.get(id) ?? 0) + 1);
  const order = Object.keys(content.cards);
  return [...count].sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0]));
}

const modal = (title: string, body: string) =>
  `<div class="shade" data-do="close"></div><section class="modal" role="dialog" aria-label="${title}"><header><h2>${title}</h2><button data-do="close">닫기</button></header><div class="modal-body">${body}</div></section>`;

export function deckModal(j: Journey): string {
  const left = new Map(groups((j.night?.deck ?? []).map((d) => d.id!)));
  const hand = new Map(groups((j.night?.hand ?? []).map((d) => d.id!)));
  const note = (id: string, n: number) => (j.night ? `${n}장 (덱 ${left.get(id) ?? 0}, 손 ${hand.get(id) ?? 0})` : `${n}장`);
  return modal(`내 덱 ${j.deck.length}장`, `${j.night ? `<p>아직 안 뽑은 카드 ${j.night.deck.length}장. 뽑는 순서는 알 수 없어요.</p>` : ''}
    <div class="deck-grid">${groups(j.deck).map(([id, n]) => `<div class="stack">${fullCard(id)}<span>${note(id, n)}</span></div>`).join('')}</div>`);
}

export function rulesModal(): string {
  const [second, third] = rules.drawAfterRound;
  return modal('규칙', `<ul class="rules">
    <li>하룻밤에 꿈이 세 번 와요. <b>두 꿈을 먼저 이기면</b> 그 밤을 막아요.</li>
    <li>인형을 한 장 놓을 때마다 악몽도 한 장 나와요. 끝났을 때 <b>힘 합이 같거나 크면</b> 그 꿈을 이겨요.</li>
    <li>쓴 인형은 그 밤에 돌아오지 않아요. <b>안 쓴 손패는 다음 꿈으로</b> 가져가요.</li>
    <li>카드는 처음에 ${rules.openingHand}장, 초저녁 뒤에 ${second}장, 한밤 뒤에 ${third}장만 뽑아요.</li>
    <li><b>그만</b>을 누르면 그 꿈에서는 더 놓을 수 없고, 남은 악몽이 나를 넘을 때까지 나와요. 질 꿈은 일찍 그만두고 카드를 아끼세요.</li>
    <li>이불에는 ${rules.boardLimit}장까지 놓여요. 인형 사이에도 끼울 수 있어요.</li></ul>
    <dl><dt>늦잠 N</dt><dd>꿈이 끝날 때 손에 있으면 힘이 N 올라요. 밤이 끝나면 원래대로 돌아가요.</dd>
    <dt>곁잠</dt><dd>꿈이 끝나도 절반 힘(내림)으로 이불에 남아요.</dd>
    <dt>솜뭉치</dt><dd>카드가 만드는 작은 인형이에요. 자리를 차지하고, 꿈이 끝나면 사라져요.</dd></dl>`);
}

export function menuModal(s: Settings): string {
  return modal('설정', `<div class="menu">
    <button data-do="fast" aria-pressed="${s.fast}">빠르게 보기: ${s.fast ? '켬' : '끔'}</button>
    <button data-do="reset-tips" ${s.tips.length ? '' : 'disabled'}>${s.tips.length ? '첫 밤 안내 다시 보기' : '첫 밤 안내가 켜져 있어요'}</button>
    <button data-do="rules">규칙</button>
    <button data-do="title">처음 화면으로 (여정은 저장돼요)</button></div>`);
}
