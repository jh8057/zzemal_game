// 카드 모양. 이름, 문구, 수치는 모두 data/에서 온 것을 그대로 쓴다.
import { dollArt, nightmareArt } from '../art/index.ts';
import { content } from '../data.ts';
import { effectOf, type Doll, type Foe } from '../logic/night.ts';

const TRIBE_CLASS: Record<string, string> = { 자장가: 'lullaby', 쫓기: 'chase', 늦잠: 'late', 솜뭉치: 'cotton', 떠돌이: 'stray' };
const badge = (n: number | undefined) => (n ? `<b class="delta ${n > 0 ? 'up' : 'down'}">${n > 0 ? '+' : ''}${n}</b>` : '');
const tone = (power: number, base: number) => (power > base ? 'raised' : power < base ? 'lowered' : '');

/** 문구까지 다 보이는 카드(손패, 보상, 덱 보기) */
export function fullCard(id: string, o: { uid?: number; power?: number; cls?: string; attrs?: string } = {}): string {
  const c = content.cards[id];
  const power = o.power ?? c.power;
  return `<div class="card ${TRIBE_CLASS[c.tribe]} ${c.rarity === '귀함' ? 'rare' : ''} ${o.cls ?? ''}" ${o.uid === undefined ? '' : `data-uid="${o.uid}"`} ${o.attrs ?? ''}>
    <span class="power ${tone(power, c.power)}">${power}</span>
    ${dollArt(id)}
    <strong>${c.name}</strong>
    <p>${c.text}</p>
    <em>${c.tribe}${c.rarity === '귀함' ? ' · 귀함' : ''}</em>
  </div>`;
}

/** 이불 위의 작은 카드. 놓인 뒤에도 일할 효과만 꼬리표로 남긴다. */
export function boardCard(d: Doll, o: { delta?: number; cls?: string } = {}): string {
  const def = d.id === null ? null : content.cards[d.id];
  const tag = effectOf(content, d, 'stay') ? '곁잠' : effectOf(content, d, 'loseBuffHand') ? '지면 손패 힘 +' + effectOf(content, d, 'loseBuffHand')!.n : '';
  return `<div class="card small ${def ? TRIBE_CLASS[def.tribe] : 'puff'} ${o.cls ?? ''}" data-uid="${d.uid}" title="${def ? `${def.name}${def.text ? ` - ${def.text}` : ''}` : '솜뭉치'}">
    <span class="power ${tone(d.power, def?.power ?? d.power)}">${d.power}</span>
    ${dollArt(d.id)}
    <strong>${def?.name ?? '솜뭉치'}</strong>
    ${tag ? `<em>${tag}</em>` : ''}${badge(o.delta)}
  </div>`;
}

export function foeCard(f: Foe, enemy: string, delta?: number): string {
  return `<div class="card foe" data-uid="${f.uid}">
    <span class="power">${f.power}</span>
    ${nightmareArt(enemy)}
    ${f.hit ? `<em>가장 센 인형 -${f.hit}</em>` : ''}${badge(delta)}
  </div>`;
}
