import { emberIcon } from '../art/animals.ts';
import { legendArt, smallArt } from '../art/gallery.ts';
import { content as c } from '../data.ts';
import type { Card } from '../logic/content.ts';

export const cardArt = (id: string): string => (c.cards[id].type === 'legend' ? legendArt(id) : smallArt(id));
export const keywordsOf = (k: Card): string[] => Object.keys(c.keywords).filter((w) => k.text.includes(w));
/** 카드 글에서 낱말 풀이가 있는 말을 굵게 */
export const rich = (text: string): string => text.replace(new RegExp(`(${Object.keys(c.keywords).join('|')})`, 'g'), '<b>$1</b>');

export interface CardOptions { cost?: number; cls?: string; attrs?: string; badge?: string }
export function cardHtml(id: string, o: CardOptions = {}): string {
  const k = c.cards[id];
  const cost = o.cost ?? k.cost;
  return `<div class="card ${k.clan} ${k.type} ${o.cls ?? ''}" data-card="${id}" ${o.attrs ?? ''}>
    <span class="cost ${cost < k.cost ? 'cheap' : ''}">${cost}</span>${o.badge ? `<span class="badge">${o.badge}</span>` : ''}
    <div class="pic">${cardArt(id)}</div><strong>${k.name}</strong><p>${rich(k.text)}</p>
    ${k.type === 'spell' ? '<span class="kind">주문</span>' : `<span class="atk" title="공격력">${k.atk}</span><span class="hp" title="체력">${k.hp}</span>`}</div>`;
}
export function detailHtml(id: string, extra = ''): string {
  const k = c.cards[id];
  const type = k.type === 'legend' ? '전설' : k.type === 'spell' ? '주문' : '동료';
  return `<h3>${k.name}</h3><small>${c.clans[k.clan].name} ${type} · 비용 ${k.cost}${k.type === 'spell' ? '' : ` · 공격력 ${k.atk} · 체력 ${k.hp}`}</small>
    <p>${rich(k.text)}</p>${extra}<dl>${keywordsOf(k).map((w) => `<dt>${w}</dt><dd>${c.keywords[w]}</dd>`).join('')}</dl>`;
}
export { emberIcon };
