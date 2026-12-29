// 싸움이 아닌 화면. 모두 문자열을 돌려주고, 누르는 일은 data-act로 app.ts에 넘긴다.
import { forestBack, legendArt, monsterArt, travelerArt } from '../art/big.ts';
import { content as c } from '../data.ts';
import { campHeal, deckReady, legendsOwned, nextNodes, whyNotAdd, whyNotEnter, type Adventure } from '../logic/adventure.ts';
import type { MapNode } from '../logic/content.ts';
import { cardHtml, detailHtml, rich } from './card-view.ts';

const FINDS = Object.values(c.cards).filter((k) => k.tier === 'find');
export const hud = (a: Adventure): string => `<header class="hud"><b>${c.chapter.name}</b><span class="rule" title="${c.chapter.rule}">${c.chapter.rule}</span>
  <button data-act="codex">괴물 도감 ${a.known.length}</button><button data-act="rules">규칙</button><button data-act="fast">빠르게</button></header>`;

export const partner = (): string => `<section class="partner"><div class="back">${forestBack}</div>
  <h1>전설과 함께 걷는 모험</h1><p>숲 어귀에서 전설 하나가 따라나서려 해요. 누구와 함께 걸을까요?</p>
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
  return `<section class="deck"><div class="shelf"><header><h1>덱 짜기</h1><nav>${['all', ...Object.keys(c.clans)].map((t) => `<button data-act="tab" data-id="${t}" class="${t} ${t === tab ? 'on' : ''}">${t === 'all' ? '전체' : c.clans[t as 'fire'].name}</button>`).join('')}</nav></header>
    <p class="plan">${tab === 'all' ? '카드를 누르면 덱에 들어가요. 같은 카드는 2장, 전설은 종류마다 1장씩 3장까지예요.' : c.clans[tab as 'fire'].plan}</p>
    <div class="grid" data-keep="shelf">${mine.map((k) => cardHtml(k.id, { cls: whyNotAdd(c, a, k.id) ? 'full' : '', badge: count(k.id) ? `${count(k.id)}장` : '', attrs: `data-act="add" data-id="${k.id}" role="button" tabindex="0"` })).join('')}
    ${rest.map((k) => cardHtml(k.id, { cls: 'locked', badge: k.type === 'legend' ? '발자국·보스' : '숲에서' })).join('')}</div></div>
    <aside><h2>내 덱 <b class="${left ? '' : 'ok'}">${a.deck.length} / ${c.rules.deckSize}</b></h2>
      <div class="curve" title="비용별 장수">${curve.map((n, i) => `<div><span>${n || ''}</span><i style="height:${n * 6}px"></i><small>${i + 1}</small></div>`).join('')}</div>
      <ul data-keep="list">${kinds.map((id) => `<li class="${c.cards[id].clan} ${c.cards[id].type}" data-act="remove" data-id="${id}" data-card="${id}" role="button" tabindex="0"><i>${c.cards[id].cost}</i><span>${c.cards[id].name}</span><b>${count(id) > 1 ? '×2' : ''}</b></li>`).join('')}</ul>
      ${legends.length > 1 ? `<div class="lead"><span>함께 걸을 전설</span>${legends.map((id) => `<button data-act="lead" data-id="${id}" class="${a.lead === id ? 'on' : ''}" title="${c.cards[id].name}">${legendArt(id)}</button>`).join('')}</div>` : ''}
      <div class="recipes"><span>막막하면 추천 덱에서 시작하세요</span>${c.recipes.map((r) => `<button data-act="recipe" data-id="${r.clan}" class="${r.clan}">${r.name}</button>`).join('')}</div>
      <div class="go"><button data-act="clear-deck">비우기</button><button class="primary" data-act="walk" ${deckReady(c, a) ? '' : 'disabled'}>${left > 0 ? `${left}장 더 넣으세요` : a.at ? '숲길로 돌아가기' : '숲으로 떠나기'}</button></div>
    </aside><div class="peek"></div></section>`;
}

const X = (n: MapNode) => 150 + n.col * 146, Y = (n: MapNode) => 190 + n.row * 140;
const ICON: Record<string, string> = {
  chest: '<svg viewBox="0 0 60 50"><path d="M6 22Q6 6 30 6T54 22V44H6Z" fill="#a87444"/><path d="M6 22H54M14 9V44M46 9V44" stroke="#5a3a22" stroke-width="4"/><rect x="25" y="18" width="10" height="12" rx="2" fill="#f2cf5f"/></svg>',
  camp: '<svg viewBox="0 0 60 50"><path d="M10 44L50 34M10 34L50 44" stroke="#7a5432" stroke-width="7" stroke-linecap="round"/><path d="M30 36C14 34 16 20 24 12C25 20 31 16 30 4C46 14 46 32 30 36Z" fill="#f2762e"/><path d="M30 35C23 32 25 25 30 20C37 26 36 33 30 35Z" fill="#ffd866"/></svg>',
  footprint: '<svg viewBox="0 0 60 50"><g fill="#e9d98f"><ellipse cx="20" cy="34" rx="8" ry="7"/><circle cx="10" cy="24" r="4"/><circle cx="17" cy="19" r="4"/><circle cx="25" cy="20" r="4"/><ellipse cx="44" cy="20" rx="7" ry="6"/><circle cx="36" cy="11" r="3.500"/><circle cx="43" cy="7" r="3.500"/><circle cx="50" cy="9" r="3.500"/></g></svg>',
};
const LABEL: Record<string, string> = { chest: '보물 상자', camp: '야영지', footprint: '낯선 발자국' };

function about(a: Adventure, n: MapNode): string {
  switch (n.type) {
    case 'fight': return a.met.includes(n.foe!) ? `${c.monsters[n.foe!].name}${c.monsters[n.foe!].boss ? '. 이 숲의 주인' : ''}. 이기면 카드를 얻어요` : `${c.monsters[n.foe!].boss ? '이 숲의 주인' : '처음 보는 괴물'}이 있어요. 이기면 카드를 얻어요`;
    case 'chest': return '카드 3종 가운데 하나를 골라요';
    case 'camp': return `체력을 ${campHeal(c, a)} 회복해요`;
    case 'footprint': return '새 전설을 만날 수 있어요. 대신 쉬지 못해요';
    case 'legendPath': return `${c.cards[n.legend!].name}와 함께면 열려요. 카드를 두 번 골라요`;
  }
}
export function map(a: Adventure): string {
  const open = nextNodes(c, a);
  const nodes = Object.values(c.nodes);
  const here = a.at ? c.nodes[a.at] : null;
  const wx = here ? X(here) : 122, wy = (here ? Y(here) : Y(c.nodes[c.start[0]])) - 26;
  return `<section class="map"><div class="back">${forestBack}</div>${hud(a)}
    <svg class="roads" viewBox="0 0 1280 720">${nodes.flatMap((n) => n.next.map((t) => { const m = c.nodes[t]; const done = a.path.includes(n.id) && a.path.includes(t); const mid = (X(n) + X(m)) / 2; return `<path class="${done ? 'done' : n.id === a.at ? 'open' : ''}" d="M${X(n)} ${Y(n)}C${mid} ${Y(n)} ${mid} ${Y(m)} ${X(m)} ${Y(m)}"/>`; })).join('')}</svg>
    ${nodes.map((n) => {
      const can = !whyNotEnter(c, a, n.id), near = open.includes(n.id);
      const met = n.type === 'fight' && a.met.includes(n.foe!), boss = n.type === 'fight' && c.monsters[n.foe!].boss;
      const pic = n.type === 'fight' ? monsterArt(c.monsters[n.foe!].kind) : n.type === 'legendPath' ? legendArt(n.legend!) : ICON[n.type];
      const name = n.type === 'fight' ? (met ? c.monsters[n.foe!].name : boss ? '숲의 주인' : '???') : n.name ?? LABEL[n.type];
      return `<button class="node ${n.type} ${met ? 'met' : ''} ${boss ? 'boss' : ''} ${a.path.includes(n.id) ? 'done' : ''} ${near ? (can ? 'open' : 'shut') : ''}" style="left:${X(n)}px;top:${Y(n)}px" data-act="enter" data-id="${n.id}" title="${about(a, n)}"><i>${pic}</i><span>${name}</span></button>`;
    }).join('')}
    <div class="walker" style="left:${wx}px;top:${wy}px"><div class="buddy">${legendArt(a.lead!)}</div>${travelerArt}</div>
    <footer><div class="heart"><b>${a.hp}</b><small>/ ${a.maxHp}</small></div>
      <div class="choices">${open.map((id) => `<p class="${whyNotEnter(c, a, id) ? 'no' : ''}"><b>${c.nodes[id].type === 'fight' ? (a.met.includes(c.nodes[id].foe!) ? c.monsters[c.nodes[id].foe!].name : c.monsters[c.nodes[id].foe!].boss ? '숲의 주인' : '???') : c.nodes[id].name ?? LABEL[c.nodes[id].type]}</b> ${about(a, c.nodes[id])}</p>`).join('')}</div>
      <button data-act="open-deck">덱 고치기</button></footer></section>`;
}

export const reward = (a: Adventure): string => `<section class="pick"><div class="back">${forestBack}</div>
  <h1>${a.phase === 'legend' ? '전설이 따라나서려 해요' : '카드를 하나 고르세요'}</h1>
  <p>${a.phase === 'legend' ? '전설은 덱에 한 장씩, 모두 3장까지 넣을 수 있어요.' : `고른 카드는 2장까지 덱에 넣을 수 있고, 져도 사라지지 않아요.${a.picks > 1 ? ` 이번에는 ${a.picks}번 골라요.` : ''}`}</p>
  <div class="trio">${a.offer.map((id) => `<div class="choice"><div data-act="take" data-id="${id}" role="button" tabindex="0">${cardHtml(id, { cls: 'large' })}</div><small>${c.clans[c.cards[id].clan].name} · ${c.clans[c.cards[id].clan].plan}</small></div>`).join('')}</div>
  <button data-act="skip">받지 않고 지나가기</button></section>`;

export const camp = (a: Adventure): string => `<section class="pick camp"><div class="back">${forestBack}</div><div class="bonfire">${ICON.camp}</div>
  <div class="resting">${travelerArt}${legendArt(a.lead!)}</div><h1>야영지</h1>
  <p>불가에 앉아 체력을 ${Math.min(campHeal(c, a), a.maxHp - a.hp)} 회복해요. 지금 ${a.hp} / ${a.maxHp}${a.lead === 'stump' ? '<br>그루가 바람을 막아 줘서 더 푹 쉬어요.' : ''}</p><button class="primary" data-act="rest">쉬고 떠나기</button></section>`;

const notes = (a: Adventure, foe: string): string => Object.entries(c.monsters[foe].moves).map(([k, v]) => (a.known.includes(`${foe}.${k}`)
  ? `<li><b>${v.sign}</b><span>${v.name}: ${v.note}</span></li>` : '<li class="blank"><b>아직 모르는 낌새</b><span>겪어 보면 적혀요</span></li>')).join('');

export const defeat = (a: Adventure): string => `<section class="pick defeat"><div class="back">${forestBack}</div>
  <div class="fallen">${monsterArt(c.monsters[a.lastFoe!].kind)}</div><h1>${c.monsters[a.lastFoe!].name}에게 쓰러졌어요</h1>
  <p>마지막에 맞은 것은 ‘${a.killer ?? '알 수 없는 기술'}’이에요. 이제 이만큼 알아요.</p><ul class="notes">${notes(a, a.lastFoe!)}</ul>
  <p>카드와 도감은 그대로 남았어요. 덱을 고쳐서 숲 어귀부터 다시 걸어요.</p><button class="primary" data-act="restart">덱 고쳐서 다시 걷기</button></section>`;

export const clear = (a: Adventure): string => `<section class="pick clear"><div class="back">${forestBack}</div><div class="resting">${travelerArt}${legendsOwned(c, a).map(legendArt).join('')}</div>
  <h1>우거진 숲을 지났어요</h1><p>찾은 카드 ${FINDS.filter((k) => a.owned.includes(k.id)).length} / ${FINDS.length}, 함께하는 전설 ${legendsOwned(c, a).length} / 3, 도감 ${a.known.length}줄.</p>
  <p>다음 챕터 ‘늪’은 아직 만드는 중이에요. 새 전설과 다른 덱으로 숲을 다시 걸어 보세요.</p><button class="primary" data-act="restart">다른 덱으로 다시 걷기</button></section>`;

export const rulesModal = (): string => `<div class="sheet"><h1>싸우는 법</h1><ol>
  <li><b>이기는 법</b> 괴물 체력을 0으로 만들면 이겨요. 내 체력 ${c.rules.heroHp}이 0이 되면 져요.</li>
  <li><b>마나</b> 1턴에 1, 2턴에 2처럼 매 턴 늘고 최대 ${c.rules.maxMana}이에요. 카드 왼쪽 위 숫자만큼 써요.</li>
  <li><b>대열</b> 동료를 ${c.rules.lineSize}명까지 한 줄로 세워요. 오른쪽 끝이 맨 앞이에요. 괴물은 보통 맨 앞을 때리고, 막지 못한 피해는 내가 받아요.</li>
  <li><b>공격</b> 동료는 다음 턴부터 한 턴에 한 번 공격해요. 선봉 동료를 맨 앞에 놓으면 바로 공격해요. 공격해도 반격은 없어요.</li>
  <li><b>낌새</b> 괴물은 다음에 할 일을 몸짓으로 내비쳐요. 뜻은 알려 주지 않아요. 한 번 겪으면 도감에 적히고, 같은 몸짓은 언제나 같은 기술이에요.</li>
  <li><b>수풀</b> 동료가 둘 이상이면 맨 뒤 동료는 수풀에 숨어 휩쓰는 공격을 피해요.</li>
  <li><b>오래 끌면</b> ${c.rules.rageTurn}턴부터 괴물이 사나워져 매 차례 피해를 더 줘요.</li></ol>
  <h2>카드에 적힌 말</h2><dl>${Object.entries(c.keywords).map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>
  <div class="foot"><small>E 턴 끝내기 · A 모두 공격 · Esc 취소</small><button data-act="reset">처음부터 새로 시작</button><button class="primary" data-act="close">알겠어요</button></div></div>`;

export const codexModal = (a: Adventure): string => `<div class="sheet codex"><h1>괴물 도감</h1><div>${Object.values(c.monsters).map((m) => (a.met.includes(m.id)
  ? `<article><i>${monsterArt(m.kind)}</i><div><h2>${m.name} <small>체력 ${m.hp}</small></h2><ul class="notes">${notes(a, m.id)}</ul></div></article>`
  : `<article class="unmet"><i>${monsterArt(m.kind)}</i><div><h2>???</h2><p>아직 만나지 못했어요.</p></div></article>`)).join('')}</div>
  <div class="foot"><button class="primary" data-act="close">닫기</button></div></div>`;
export const resetModal = (): string => `<div class="sheet small"><h1>처음부터 시작할까요?</h1><p>얻은 카드, 전설, 도감이 모두 사라져요.</p><div class="foot"><button data-act="close">그만두기</button><button data-act="reset-yes">모두 지우고 시작</button></div></div>`;
export { detailHtml };
