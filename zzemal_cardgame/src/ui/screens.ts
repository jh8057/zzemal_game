import { relicArt } from '../art/relics.ts';
// 싸움이 아닌 화면. 모두 문자열을 돌려주고, 누르는 일은 data-act로 app.ts에 넘긴다.
import { realmBack, legendArt, monsterArt, travelerArt } from '../art/gallery.ts';
import { content as c } from '../data.ts';
import { campHeal, deckReady, legendsOwned, whyNotAdd, MAX_DECKS, type Adventure } from '../logic/adventure.ts';
import { moveOwner } from '../logic/battle.ts';
import { cardHtml, detailHtml, rich } from './card-view.ts';

const escape = (s: string) => s.replace(/[&<>"']/g, (ch) => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[ch]!));
const FINDS = Object.values(c.cards).filter((k) => k.tier === 'find');
export const hud = (a: Adventure): string => `<header class="hud"><b>${c.chapter.name}</b><span class="rule" title="${c.chapter.rule}">${c.chapter.rule}</span>
  ${a.lastRecap ? '<button data-act="recap">지난 싸움</button>' : ''}<button data-act="codex">괴물 도감 ${a.known.length}</button><button data-act="rules">규칙</button><button data-act="sound-settings">소리</button><button data-act="fast">빠르게</button></header>`;

export const partner = (): string => `<section class="partner"><div class="back">${realmBack()}</div>
  <h1>정령계를 걷는 모험</h1><p>불, 바람, 땅, 물의 정령이 사는 곳에 들어섰어요. 전설의 정령 하나가 따라나서려 해요. 누구와 함께 걸을까요?</p>
  <div class="trio">${Object.values(c.cards).filter((k) => k.type === 'legend').map((k) => `<button class="legend-pick ${k.clan}" data-act="partner" data-id="${k.id}">
    ${legendArt(k.id)}<h2>${k.name}</h2><b>${c.clans[k.clan].plan}</b><p>${rich(k.text)}</p><small>길에서: ${k.trail}</small></button>`).join('')}</div></section>`;

export function deck(a: Adventure, tab: string): string {
  const count = (id: string) => a.deck.filter((x) => x === id).length;
  const show = Object.values(c.cards).filter((k) => tab === 'all' || k.clan === tab).sort((x, y) => Number(y.type === 'legend') - Number(x.type === 'legend') || x.cost - y.cost);
  const mine = show.filter((k) => a.owned.includes(k.id)), rest = show.filter((k) => !a.owned.includes(k.id));
  const kinds = [...new Set(a.deck)].sort((x, y) => c.cards[x].cost - c.cards[y].cost || x.localeCompare(y));
  const curve = Array.from({ length: 7 }, (_, i) => a.deck.filter((id) => c.cards[id].cost === i + 1).length);
  const left = c.rules.deckSize - a.deck.length;
  const legends = legendsOwned(c, a);
  return `<section class="deck"><div class="shelf"><header><h1>덱 짜기</h1><button data-act="sound-settings">소리</button><nav>${['all', ...Object.keys(c.clans)].map((t) => `<button data-act="tab" data-id="${t}" class="${t} ${t === tab ? 'on' : ''}">${t === 'all' ? '전체' : c.clans[t as 'fire'].name}</button>`).join('')}</nav></header>
    <p class="plan">${tab === 'all' ? '카드를 누르면 덱에 들어가요. 같은 카드는 2장, 전설은 종류마다 1장씩 3장까지예요.' : c.clans[tab as 'fire'].plan}</p>
    <div class="grid" data-keep="shelf">${mine.map((k) => cardHtml(k.id, { cls: whyNotAdd(c, a, k.id) ? 'full' : '', badge: count(k.id) ? `${count(k.id)}장` : '', attrs: `data-act="add" data-id="${k.id}" role="button" tabindex="0"` })).join('')}
    ${rest.map((k) => cardHtml(k.id, { cls: 'locked', badge: k.type === 'legend' ? '빛자국·보스' : '숲에서' })).join('')}</div></div>
    <aside><div class="deck-slots"><div class="slot-buttons">${a.deckSlots.map((s,i) => `<button data-act="switch-deck" data-id="${i}" class="${i === a.activeDeck ? 'on' : ''}" title="${escape(s.name)}">${i+1}</button>`).join('')}<button data-act="new-deck" ${a.deckSlots.length >= MAX_DECKS ? 'disabled' : ''} title="새 빈 덱">+</button></div><label>덱 이름 <input data-deck-name maxlength="24" value="${escape(a.deckSlots[a.activeDeck].name)}" aria-label="덱 이름"></label></div><h2>내 덱 <b class="${left ? '' : 'ok'}">${a.deck.length} / ${c.rules.deckSize}</b></h2>
      <div class="curve" title="비용별 장수">${curve.map((n, i) => `<div><span>${n || ''}</span><i style="height:${n * 6}px"></i><small>${i + 1}</small></div>`).join('')}</div>
      <ul data-keep="list">${kinds.map((id) => `<li class="${c.cards[id].clan} ${c.cards[id].type}" data-act="remove" data-id="${id}" data-card="${id}" role="button" tabindex="0"><i>${c.cards[id].cost}</i><span>${c.cards[id].name}</span><b>${count(id) > 1 ? '×2' : ''}</b></li>`).join('')}</ul>
      ${legends.length > 1 ? `<div class="lead"><span>함께 걸을 전설</span>${legends.map((id) => `<button data-act="lead" data-id="${id}" class="${a.lead === id ? 'on' : ''}" title="${c.cards[id].name}">${legendArt(id)}</button>`).join('')}</div>` : ''}
      <div class="recipes"><span>막막하면 추천 덱에서 시작하세요</span>${c.recipes.map((r) => `<button data-act="recipe" data-id="${r.clan}" class="${r.clan}">${r.name}</button>`).join('')}</div>
      <button data-act="practice" ${deckReady(c, a) ? '' : 'disabled'}>연습 허수아비와 싸우기</button><div class="go"><button data-act="clear-deck">비우기</button><button class="primary" data-act="walk" ${deckReady(c, a) ? '' : 'disabled'}>${left > 0 ? `${left}장 더 넣으세요` : a.done.length ? '숲으로 돌아가기' : '숲으로 떠나기'}</button></div>
    </aside><div class="peek"></div></section>`;
}

const FIRE = '<svg viewBox="0 0 60 50"><path d="M10 44L50 34M10 34L50 44" stroke="#7a5432" stroke-width="7" stroke-linecap="round"/><path d="M30 36C14 34 16 20 24 12C25 20 31 16 30 4C46 14 46 32 30 36Z" fill="#f2762e"/><path d="M30 35C23 32 25 25 30 20C37 26 36 33 30 35Z" fill="#ffd866"/></svg>';

export const reward = (a: Adventure): string => `<section class="pick"><div class="back">${realmBack()}</div>
  <h1>${a.phase === 'legend' ? '전설이 따라나서려 해요' : a.relicOffer.length ? '카드 또는 유물 하나를 고르세요' : '카드를 하나 고르세요'}</h1>
  <p>${a.phase === 'legend' ? '전설은 덱에 한 장씩, 모두 3장까지 넣을 수 있어요.' : `고른 카드는 2장까지 덱에 넣을 수 있고, 져도 사라지지 않아요.${a.picks > 1 ? ` 이번에는 ${a.picks}번 골라요.` : ''}${a.relicOffer.length ? ' 유물은 이번 모험 동안만 이어져요.' : ''}`}</p>
  <div class="trio">${a.offer.map((id) => `<div class="choice"><div data-act="take" data-id="${id}" role="button" tabindex="0">${cardHtml(id, { cls: 'large' })}</div><small>${c.clans[c.cards[id].clan].name} · ${c.clans[c.cards[id].clan].plan}</small></div>`).join('')}${a.relicOffer.map(id=>`<button class="relic-choice" data-act="take" data-id="${id}">${relicArt(id)}<h2>${c.relics[id].name}</h2><p>${c.relics[id].text}</p><small>이번 모험의 유물</small></button>`).join('')}</div>
  <button data-act="skip">받지 않고 지나가기</button></section>`;

export const camp = (a: Adventure): string => `<section class="pick camp"><div class="back">${realmBack()}</div><div class="bonfire">${FIRE}</div>
  <div class="resting">${travelerArt()}${legendArt(a.lead!)}</div><h1>야영지</h1>
  <p>불가에 앉아 체력을 ${Math.min(campHeal(c, a), a.maxHp - a.hp)} 회복해요. 지금 ${a.hp} / ${a.maxHp}${a.lead === 'stump' ? '<br>그루가 바람을 막아 줘서 더 푹 쉬어요.' : ''}</p><div class="go"><button data-act="leave-camp">나중에 쉬기</button><button class="primary" data-act="rest">쉬고 떠나기</button></div></section>`;

const notes = (a: Adventure, foe: string): string => Object.entries(c.monsters[foe].moves).map(([k, v]) => (a.known.includes(`${moveOwner(c, foe, k)}.${k}`)
  ? `<li><b>${v.sign}</b><span>${v.name}: ${v.note}</span></li>` : '<li class="blank"><b>아직 모르는 낌새</b><span>겪어 보면 적혀요</span></li>')).join('');

export const defeat = (a: Adventure): string => `<section class="pick defeat"><div class="back">${realmBack()}</div>
  <div class="fallen">${monsterArt(c.monsters[a.lastFoe!].kind)}</div><h1>${c.monsters[a.lastFoe!].name}에게 쓰러졌어요</h1>
  <p>마지막에 맞은 것은 ‘${a.killer ?? '알 수 없는 기술'}’이에요. 이제 이만큼 알아요.</p><ul class="notes">${notes(a, a.lastFoe!)}</ul>
  <p>카드와 도감은 그대로 남았어요. 덱을 고쳐서 숲 어귀부터 다시 걸어요.</p><button class="primary" data-act="restart">덱 고쳐서 다시 걷기</button></section>`;

export const clear = (a: Adventure): string => `<section class="pick clear"><div class="back">${realmBack()}</div><div class="resting">${travelerArt()}${legendsOwned(c, a).map(legendArt).join('')}</div>
  <h1>빛나는 숲을 지났어요</h1><p>찾은 카드 ${FINDS.filter((k) => a.owned.includes(k.id)).length} / ${FINDS.length}, 함께하는 전설 ${legendsOwned(c, a).length} / 3, 도감 ${a.known.length}줄.</p>
  <p>다음 챕터 ‘늪’은 아직 만드는 중이에요. 새 전설과 다른 덱으로 숲을 다시 걸어 보세요.</p><button class="primary" data-act="restart">다른 덱으로 다시 걷기</button></section>`;

export const rulesModal = (): string => `<div class="sheet"><h1>걷고 싸우는 법</h1><ol>
  <li><b>정령</b> 불은 쌓아서 터뜨리고, 바람은 치고 빠지고, 땅은 참고 자라고, 물은 어느 덱에나 스며요. 눈이 둘이면 동료, 구멍 하나가 타고 있으면 핵을 빼앗긴 괴물이에요.</li>
  <li><b>걷기</b> 방향키(WASD)를 누르거나 화면을 끌어서 걸어요. 가고 싶은 곳을 눌러도 돼요. 괴물은 길목을 막고, 막힌 길은 맞는 전설과 함께 걸을 때 열려요. 강을 건너면 돌아올 수 없어요.</li>
  <li><b>이기는 법</b> 괴물 체력을 0으로 만들면 이겨요. 내 체력 ${c.rules.heroHp}이 0이 되면 져요.</li>
  <li><b>마나</b> 1턴에 1, 2턴에 2처럼 매 턴 늘고 최대 ${c.rules.maxMana}이에요. 카드 왼쪽 위 숫자만큼 써요.</li>
  <li><b>대열</b> 동료를 ${c.rules.lineSize}명까지 한 줄로 세워요. 오른쪽 끝이 맨 앞이에요. 괴물은 보통 맨 앞을 때리고, 막지 못한 피해는 내가 받아요.</li>
  <li><b>공격</b> 동료는 다음 턴부터 한 턴에 한 번 공격해요. 선봉 동료를 맨 앞에 놓으면 바로 공격해요. 공격해도 반격은 없어요.</li>
  <li><b>낌새</b> 괴물은 다음에 할 일을 몸짓으로 내비쳐요. 뜻은 알려 주지 않아요. 한 번 겪으면 도감에 적히고, 같은 몸짓은 언제나 같은 기술이에요.</li>
  <li><b>수풀</b> 동료가 둘 이상이면 맨 뒤 동료는 수풀에 숨어 휩쓰는 공격을 피해요.</li>
  <li><b>오래 끌면</b> ${c.rules.rageTurn}턴부터 괴물이 사나워져 매 차례 피해를 더 줘요.</li></ol>
  <h2>카드에 적힌 말</h2><dl>${Object.entries(c.keywords).map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>
  <div class="foot"><small>스페이스 살펴보기 · E 턴 끝내기 · A 모두 공격 · Esc 취소</small><button data-act="reset">처음부터 새로 시작</button><button class="primary" data-act="close">알겠어요</button></div></div>`;

export const codexModal = (a: Adventure): string => `<div class="sheet codex"><h1>괴물 도감</h1><div>${Object.values(c.monsters).filter((m) => !m.base || a.met.includes(m.id)).map((m) => (a.met.includes(m.id)
  ? `<article><i>${monsterArt(m.kind)}</i><div><h2>${m.name} <small>체력 ${m.hp}</small></h2><ul class="notes">${notes(a, m.id)}</ul></div></article>`
  : `<article class="unmet"><i>${monsterArt(m.kind)}</i><div><h2>???</h2><p>아직 만나지 못했어요.</p></div></article>`)).join('')}</div>
  <div class="foot"><button class="primary" data-act="close">닫기</button></div></div>`;
export const resetModal = (): string => `<div class="sheet small"><h1>처음부터 시작할까요?</h1><p>얻은 카드, 전설, 도감이 모두 사라져요.</p><div class="foot"><button data-act="close">그만두기</button><button data-act="reset-yes">모두 지우고 시작</button></div></div>`;
export { detailHtml };

export const practiceResult = (damage: number[]): string => `<div class="sheet small"><h1>연습 완료</h1><p>5턴 동안 준 피해: ${damage.reduce((a,b) => a+b,0)}</p><ol>${damage.map((d,i) => `<li>${i+1}턴 · 피해 ${d}</li>`).join('')}</ol><p>모험의 체력, 보상, 도감에는 영향이 없어요.</p><div class="foot"><button class="primary" data-act="close">덱 짜기로 돌아가기</button></div></div>`;

export const trailEvent = (a: Adventure): string => {
  const event = c.events[a.trailEvent!];
  const cards = [...new Set(a.deck)].filter(id => c.cards[id].cost - (a.discounts[id] ?? 0) > 1);
  return `<section class="pick trail-event"><div class="back">${realmBack()}</div><h1>${event.name}</h1><p>${event.text} · 현재 체력 ${a.hp} / ${a.maxHp}</p>
  <div class="event-options">${event.choices.map((q,i) => !q.lead || a.lead === q.lead ? `<article><h2>${q.label}</h2><p>${[q.costHp ? `체력 -${q.costHp}` : '', q.heal ? `체력 +${Math.min(q.heal,a.maxHp-a.hp+(q.costHp ?? 0))}` : '', q.discount ? `고른 카드 한 장 비용 -${q.discount} (이번 모험)` : '', q.reward ? `카드 하나 선택: ${a.offer.map(id=>c.cards[id].name).join(', ') || '후보 없음'}` : ''].filter(Boolean).join(' · ')}</p>
  ${q.discount ? `<select data-event-card="${i}" aria-label="비용을 낮출 카드">${cards.map(id=>`<option value="${id}">${c.cards[id].name} (${c.cards[id].cost-(a.discounts[id]??0)} → ${c.cards[id].cost-(a.discounts[id]??0)-q.discount!})</option>`).join('')}</select>` : ''}
  <button data-act="trail-choice" data-id="${i}" ${a.hp <= (q.costHp??0) || (q.discount && !cards.length) || (q.reward && !a.offer.length) ? 'disabled' : ''}>선택</button></article>` : '').join('')}</div><button data-act="trail-leave">지나가기 (변화 없음)</button></section>`;
};

export const recapModal = (a: Adventure): string => {
  const r=a.lastRecap!;
  return `<div class="sheet small"><h1>싸움 돌아보기 · ${r.result==='won'?'승리':'패배'}</h1><dl class="recap">
  <dt>가장 큰 피해를 준 카드</dt><dd>${r.damage ? `${c.cards[r.damage.id].name} · 실제 피해 ${r.damage.n}` : '없음'}</dd>
  <dt>한 번에 터뜨린 최대 불씨</dt><dd>${r.maxBurst}개</dd><dt>가장 크게 자란 동료</dt><dd>${r.growth ? `${c.cards[r.growth.id].name} · 자람으로 공격력 +${r.growth.n}, 체력 +${r.growth.n}` : '없음'}</dd>
  ${r.result==='lost'?`<dt>체력을 가장 많이 깎은 기술</dt><dd>${r.received ? `${escape(r.received.id)} · 피해 ${r.received.n}` : '없음'}</dd>`:''}</dl><div class="foot"><button class="primary" data-act="close">계속하기</button></div></div>`;
};

export const soundModal = (s: import('./store.ts').Settings): string => `<div class="sheet small"><h1>효과음 설정</h1><div class="sound-controls"><label>음량 <b data-volume-value>${Math.round(s.volume*100)}%</b><input data-volume type="range" min="0" max="100" value="${Math.round(s.volume*100)}"></label><label><input data-muted type="checkbox" ${s.muted?'checked':''}> 효과음 끄기</label></div><div class="foot"><button class="primary" data-act="close">닫기</button></div></div>`;
