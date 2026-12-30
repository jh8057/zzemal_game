// 동료 그림. 모두 오른쪽(괴물 쪽)을 본다. viewBox 0 0 120 100, 발바닥은 y=92.
interface Look {
  fur: string; belly?: string; ear?: 'round' | 'point' | 'long' | 'horn' | 'none'; tail?: 'thin' | 'bushy' | 'stub' | 'lizard' | 'none';
  nose?: 'dog' | 'short' | 'pig'; build?: 'small' | 'long' | 'big' | 'round'; under?: string; over?: string; face?: string; bird?: string;
}
const INK = '#2a2320';
const FRAME = { small: [24, 19, 19], long: [35, 16, 17], big: [36, 26, 20], round: [29, 25, 19] } as const;

function beast(l: Look): string {
  const [w, h, r] = FRAME[l.build ?? 'small'];
  const cy = 78 - h, hx = 50 + w * 0.86, hy = cy - h * 0.5;
  const belly = l.belly ?? '#f3e3c3';
  const tail = {
    thin: `<path d="M${54 - w} ${cy + 4}q-22 4 -18 -22" fill="none" stroke="${l.fur}" stroke-width="5" stroke-linecap="round"/>`,
    bushy: `<path d="M${56 - w} ${cy + 10}C${20 - w / 3} ${cy + 16} ${8} ${cy - 22} ${28 - w / 4} ${cy - 34}C${46 - w / 4} ${cy - 34} ${40 - w / 3} ${cy - 8} ${58 - w} ${cy - 4}Z" fill="${l.fur}"/><path d="M${28 - w / 4} ${cy - 34}q-11 2 -11 14q9 -5 17 0q3 -10 -6 -14Z" fill="${belly}"/>`,
    stub: `<circle cx="${51 - w}" cy="${cy}" r="7" fill="${belly}"/>`,
    lizard: `<path d="M${60 - w} ${cy - 8}Q${30 - w} ${cy + 26} 6 82Q${34 - w / 2} 96 ${62 - w / 2} ${cy + 14}Z" fill="${l.fur}"/>`,
    none: '',
  }[l.tail ?? 'thin'];
  const ear = {
    round: `<circle cx="${hx - 11}" cy="${hy - r + 3}" r="7.5" fill="${l.fur}"/><circle cx="${hx - 11}" cy="${hy - r + 3}" r="3.6" fill="${belly}"/><circle cx="${hx + 8}" cy="${hy - r + 2}" r="7" fill="${l.fur}"/>`,
    point: `<path d="M${hx - 17} ${hy - 7}L${hx - 13} ${hy - r - 14}L${hx - 1} ${hy - r + 3}ZM${hx + 1} ${hy - r + 3}L${hx + 10} ${hy - r - 12}L${hx + 15} ${hy - 7}Z" fill="${l.fur}"/><path d="M${hx - 13} ${hy - 11}l1.5 -13 7 10Z" fill="${belly}"/>`,
    long: `<path d="M${hx - 9} ${hy - r + 6}q-14 -34 -3 -36q9 1 9 34ZM${hx + 3} ${hy - r + 4}q0 -34 10 -33q8 4 -1 35Z" fill="${l.fur}"/><path d="M${hx - 8} ${hy - r + 2}q-6 -24 -2 -26q4 2 5 25Z" fill="${belly}"/>`,
    horn: `<path d="M${hx - 12} ${hy - r + 6}q-15 -5 -12 -21q4 11 17 11ZM${hx + 5} ${hy - r + 4}q15 -5 12 -21q-4 11 -17 12Z" fill="#eadfc4" stroke="${INK}" stroke-width="1.5"/>`,
    none: '',
  }[l.ear ?? 'round'];
  const nose = {
    dog: `<ellipse cx="${hx + r * 0.78}" cy="${hy + 6}" rx="11" ry="7.5" fill="${belly}"/><circle cx="${hx + r * 0.78 + 9}" cy="${hy + 3}" r="3.4" fill="${INK}"/>`,
    short: `<ellipse cx="${hx + r * 0.6}" cy="${hy + 7}" rx="7.5" ry="5.5" fill="${belly}"/><circle cx="${hx + r * 0.6 + 4}" cy="${hy + 4}" r="2.3" fill="${INK}"/>`,
    pig: `<rect x="${hx + r * 0.55}" y="${hy - 2}" width="13" height="14" rx="5" fill="${belly}"/><path d="M${hx + r * 0.55 + 5} ${hy + 3}v4M${hx + r * 0.55 + 9} ${hy + 3}v4" stroke="${INK}" stroke-width="2"/>`,
  }[l.nose ?? 'dog'];
  const dark = `color-mix(in srgb, ${l.fur} 66%, #1b1028)`;
  // 어깨에서 발끝으로 가늘어지는 다리와 발
  const leg = (x: number, c: string, hind = false) => `<path d="M${x - 2} ${cy}H${x + 12}L${x + 9} ${cy + h * 0.9}L${x + (hind ? 6 : 8)} 84L${x + 13} 88V92H${x}L${x + (hind ? 0 : 2)} 82L${x + (hind ? 4 : 1)} ${cy + h * 0.8}Z" fill="${c}"/>`;
  const L = 50 - w, R = 50 + w, top = cy - h;
  return `<g>${tail}${leg(54 - w * 0.8, dark, true)}${leg(45 + w * 0.45, dark)}${l.under ?? ''}
    <path d="M${L} ${cy + 2}C${L - 1} ${top + 4} ${L + w * 0.7} ${top + 3} 50 ${top + 4}C${R - w * 0.4} ${top - 5} ${R + 3} ${top + 4} ${R + 2} ${cy}C${R + 1} ${cy + h * 0.9} ${R - w * 0.5} ${cy + h} 52 ${cy + h * 0.62}C${50 - w * 0.4} ${cy + h * 0.66} ${L + 2} ${cy + h} ${L} ${cy + 2}Z" fill="${l.fur}"/>
    <path d="M${R + 1} ${cy - h * 0.2}C${R + 1} ${cy + h * 0.9} ${R - w * 0.5} ${cy + h} 52 ${cy + h * 0.62}C${50 + w * 0.3} ${cy + h * 0.5} ${R - w * 0.3} ${cy + h * 0.3} ${R + 1} ${cy - h * 0.2}Z" fill="${belly}"/>
    ${leg(60 - w * 0.8, l.fur, true)}${leg(50 + w * 0.5, l.fur)}${ear}<path d="M${hx - r} ${hy + 3}C${hx - r} ${hy - r * 0.8} ${hx - 3} ${hy - r * 1.1} ${hx + r * 0.5} ${hy - r * 0.62}L${hx + r * 0.95} ${hy + 1}L${hx + r * 0.9} ${hy + r * 0.62}L${hx} ${hy + r * 0.95}Q${hx - r * 0.8} ${hy + r} ${hx - r} ${hy + 3}Z" fill="${l.fur}"/>${l.face ?? ''}${nose}
    <path d="M${hx - 2} ${hy - 6}L${hx + 8} ${hy - 2}Q${hx + 3} ${hy + 2} ${hx - 1} ${hy - 1}Z" fill="#ffd766"/><path d="M${hx + 3} ${hy - 4}v4" stroke="${INK}" stroke-width="2"/><path d="M${hx - 4} ${hy - 7.5}L${hx + 9} ${hy - 3}" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>${l.over ?? ''}</g>`;
}

const bird = (fur: string, belly: string, beak: string, extra = ''): string => `<g>
  <path d="M34 62L4 74L12 60L2 54L36 48Z" fill="color-mix(in srgb, ${fur} 72%, #1b1420)"/>
  <path d="M50 80v12M62 80v12M46 92h10M58 92h10" stroke="${beak}" stroke-width="3.5" stroke-linecap="round"/>
  <ellipse cx="54" cy="60" rx="29" ry="22" fill="${fur}"/><ellipse cx="62" cy="67" rx="20" ry="14" fill="${belly}"/>
  <path d="M30 54Q50 40 62 60Q48 80 22 74Z" fill="color-mix(in srgb, ${fur} 80%, #1b1420)"/>
  <circle cx="78" cy="38" r="17" fill="${fur}"/><path d="M91 32L112 41L91 47Z" fill="${beak}"/>
  <path d="M77 32L88 36Q82 40 78 37Z" fill="#ffd766"/><path d="M83 34v4" stroke="${INK}" stroke-width="2"/><path d="M75 30L89 35" stroke="${INK}" stroke-width="2.600" stroke-linecap="round"/>${extra}</g>`;

const flame = (x: number, y: number, s = 1): string => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 0C-12 -2 -13 -14 -4 -21C-4 -15 2 -17 1 -28C12 -20 14 -3 0 0Z" fill="#f2762e"/><path d="M0 -1C-6 -3 -5 -9 0 -14C6 -9 6 -2 0 -1Z" fill="#ffd866"/></g>`;
const leaf = (x: number, y: number, a = 0, c = '#6fa84a'): string => `<path transform="translate(${x} ${y}) rotate(${a})" d="M0 0Q6 -14 18 -13Q16 0 0 0Z" fill="${c}"/>`;

const LOOKS: Record<string, () => string> = {
  newt: () => beast({ fur: '#c9583a', belly: '#f6c98a', ear: 'none', tail: 'lizard', nose: 'short', build: 'long', over: `${flame(16, 84, 0.8)}<path d="M34 50l6 -8 6 7 6 -8 6 8" fill="none" stroke="#7d2f24" stroke-width="4" stroke-linejoin="round"/>` }),
  mole: () => beast({ fur: '#6b5a5e', belly: '#d9b9a8', ear: 'none', tail: 'thin', nose: 'dog', over: `<path d="M84 60v-34" stroke="#7a5432" stroke-width="4" stroke-linecap="round"/><rect x="76" y="58" width="16" height="20" rx="4" fill="#ffd866" stroke="#7a5432" stroke-width="3"/>${flame(84, 75, 0.5)}` }),
  badger: () => beast({ fur: '#575460', belly: '#e9e4d6', build: 'big', tail: 'stub', face: '<path d="M70 22Q86 20 98 36L90 46Q80 34 66 34Z" fill="#f1ece0"/>', over: `<path d="M30 40q8 -16 26 -12l-2 14q-12 6 -24 -2Z" fill="#8a4a32"/>${flame(43, 34, 0.9)}` }),
  raccoon: () => beast({ fur: '#7c7680', belly: '#ddd3c4', tail: 'bushy', face: '<path d="M60 40Q76 32 88 44Q76 54 60 48Z" fill="#332d38"/>', over: flame(26, 34, 0.55) }),
  lynx: () => beast({ fur: '#dc8a3f', belly: '#fbe3b4', ear: 'point', tail: 'none', nose: 'short', build: 'long', under: flame(14, 72, 1.3), over: '<path d="M34 52l6 8M46 48l6 9M58 50l5 7" stroke="#8d4a1f" stroke-width="3.5" stroke-linecap="round"/>' }),
  mouse: () => beast({ fur: '#a89786', belly: '#f0dccb', tail: 'thin', nose: 'dog', over: '<path d="M52 60q12 8 22 -4l3 7q-13 11 -26 4Z" fill="#3f7f93"/><path d="M52 62l-16 -3 6 10Z" fill="#3f7f93"/>' }),
  weasel: () => beast({ fur: '#b0703c', belly: '#fff0d3', tail: 'thin', build: 'long', nose: 'dog', over: '<path d="M88 60L112 24" stroke="#d7dfe2" stroke-width="4.5" stroke-linecap="round"/><path d="M84 54l12 9" stroke="#6b4526" stroke-width="5" stroke-linecap="round"/>' }),
  crow: () => bird('#39374a', '#55536b', '#c6a24a', '<path d="M94 44q8 8 14 0" fill="none" stroke="#efe6cf" stroke-width="3"/><circle cx="101" cy="51" r="5" fill="#e6c55c"/>'),
  swallow: () => bird('#2f6d92', '#f8ead4', '#d98d3b', '<path d="M66 50q14 8 26 0l2 6q-15 9 -29 1Z" fill="#c9503e"/>'),
  marten: () => beast({ fur: '#6d4b37', belly: '#f3cf83', tail: 'bushy', build: 'long', nose: 'dog', over: '<path d="M26 32l12 -5 -3 13ZM40 18l9 7 -11 4Z" fill="#8fc7cf"/>' }),
  nightwolf: () => beast({ fur: '#434a66', belly: '#a9b2cc', ear: 'point', tail: 'bushy', build: 'big', over: '<path d="M20 44Q46 20 72 40L62 74Q36 84 16 70Z" fill="#262a40"/><path d="M58 44a9 9 0 1 0 6 14a11 11 0 0 1 -6 -14Z" fill="#e9d98f"/>' }),
  squirrel: () => beast({ fur: '#b5652f', belly: '#fbe2bd', ear: 'point', tail: 'bushy', nose: 'short', over: '<path d="M80 62q8 -6 14 1q0 14 -8 17q-8 -4 -6 -18Z" fill="#c99a4e"/><path d="M77 63q9 -9 20 0l-2 4h-16Z" fill="#6b4526"/>' }),
  hedgehog: () => beast({ fur: '#c29a6c', belly: '#f3dfbe', tail: 'none', nose: 'dog', build: 'round', over: '<path d="M70 26L62 14 54 25 44 12 38 27 24 20 26 36 10 36 18 48 6 56 20 62 12 74 28 72 40 60 58 52Z" fill="#6b5a2c"/><path d="M58 24l-6 14M42 24l0 16M28 34l10 12M20 52l14 4" stroke="#b9a75a" stroke-width="3"/>' }),
  rabbit: () => beast({ fur: '#e3d6c4', belly: '#fffaf0', ear: 'long', tail: 'stub', nose: 'short', over: leaf(70, 32, -30) + leaf(70, 32, -100, '#8fc05c') }),
  toad: () => beast({ fur: '#6e8a4a', belly: '#d9dfa4', ear: 'none', tail: 'none', nose: 'short', build: 'round', face: '<circle cx="70" cy="22" r="8" fill="#6e8a4a"/><circle cx="84" cy="22" r="8" fill="#6e8a4a"/>', over: '<path d="M24 48q10 -22 36 -16q-4 14 -18 14q-6 8 -18 2Z" fill="#46683a"/><circle cx="36" cy="40" r="3" fill="#f2d65f"/><circle cx="48" cy="37" r="3" fill="#f2d65f"/>' }),
  turtle: () => beast({ fur: '#8fa35a', belly: '#e6dfa8', ear: 'none', tail: 'stub', nose: 'short', build: 'long', over: `<path d="M12 66Q14 28 48 28Q80 30 80 66Z" fill="#5a6d43"/><path d="M30 64l8 -20h20l8 20M38 44l-10 -8M58 44l9 -7" fill="none" stroke="#8ea864" stroke-width="3.5"/>${leaf(46, 28, -20)}` }),
  bison: () => beast({ fur: '#7b5237', belly: '#a97b54', ear: 'horn', tail: 'thin', build: 'big', nose: 'dog', over: '<path d="M52 24Q74 14 82 30Q78 46 66 66Q50 52 52 24Z" fill="#533422"/>' }),
  pup: () => beast({ fur: '#e2b46c', belly: '#fff3db', ear: 'round', tail: 'thin', nose: 'dog', over: '<path d="M56 58q12 8 24 -3l2 7q-14 11 -27 3Z" fill="#c9503e"/><rect x="28" y="44" width="20" height="17" rx="5" fill="#7a5432"/><path d="M28 50h20" stroke="#4e3420" stroke-width="2.5"/>' }),
  duck: () => bird('#f4e9cf', '#fffaf0', '#e08a2c', '<path d="M58 28Q60 8 80 8Q98 10 98 28Z" fill="#8b949b"/><path d="M52 28h52" stroke="#5f686e" stroke-width="5" stroke-linecap="round"/><path d="M52 27l-12 -5" stroke="#5f686e" stroke-width="5" stroke-linecap="round"/>'),
  cat: () => beast({ fur: '#5b5a72', belly: '#efe6d6', ear: 'point', tail: 'thin', nose: 'short', over: '<ellipse cx="60" cy="72" rx="12" ry="10" fill="#c58a45"/><circle cx="60" cy="72" r="4" fill="#4e3420"/><path d="M68 66l22 -14" stroke="#7a5432" stroke-width="5" stroke-linecap="round"/><path d="M58 32q16 -14 36 -5l-3 -14q-16 -8 -26 2Z" fill="#a04438"/>' }),
  boar: () => beast({ fur: '#6a5a52', belly: '#b9998a', ear: 'point', tail: 'thin', nose: 'pig', build: 'big', over: '<path d="M22 32l8 -12 6 9 8 -12 7 10 9 -9 4 12" fill="none" stroke="#3b302c" stroke-width="5" stroke-linejoin="round"/><path d="M92 50q9 -2 8 -12" fill="none" stroke="#f6eed9" stroke-width="5" stroke-linecap="round"/>' }),
};

const SPELLS: Record<string, string> = {
  spark: flame(38, 74, 1.1) + flame(66, 52, 0.9) + flame(86, 78, 0.8),
  puff: `${flame(88, 74, 1.6)}<path d="M14 40h32q10 0 10 -9t-10 -7M10 54h44M16 68h30q9 0 9 8t-8 7" fill="none" stroke="#dfe9ea" stroke-width="6" stroke-linecap="round"/>`,
  spread: flame(24, 82, 0.9) + flame(48, 82, 1.4) + flame(74, 82, 1.9) + flame(100, 82, 1.2),
  blaze: flame(34, 90, 1.9) + flame(88, 90, 1.9) + flame(61, 92, 3),
  step: '<path d="M34 18h24v34q26 4 30 22v8H34Z" fill="#8a5a36"/><path d="M34 74h54v10H34Z" fill="#4e3420"/><path d="M34 26h24" stroke="#d9b26a" stroke-width="6"/><path d="M8 36h16M4 52h20M8 68h16" stroke="#dfe9ea" stroke-width="5" stroke-linecap="round"/>',
  veil: `<path d="M60 10Q98 30 92 88H28Q22 30 60 10Z" fill="#2b3350"/><path d="M60 34Q78 46 74 88H46Q42 46 60 34Z" fill="#141a2e"/><circle cx="54" cy="58" r="3.5" fill="#f2d65f"/><circle cx="67" cy="58" r="3.5" fill="#f2d65f"/>`,
  parade: '<path d="M22 40h58V24l26 24 -26 24V56H22Z" fill="#7fc0c9" transform="translate(0 -14)"/><path d="M98 64H40V48L14 72l26 24V80h58Z" fill="#3f7f93" transform="translate(0 -4)"/>',
  rain: `<path d="M26 46a16 16 0 0 1 14 -24a22 22 0 0 1 40 4a14 14 0 0 1 8 26H34Z" fill="#cfdde2"/><path d="M38 60l-6 16M58 60l-6 16M78 60l-6 16" stroke="#5aa6c4" stroke-width="6" stroke-linecap="round"/>${leaf(52, 94, -10)}`,
  roots: `<path d="M60 8v34M60 42Q30 48 22 90M60 42Q90 48 98 90M60 42Q50 66 48 92M60 42Q72 66 74 92" fill="none" stroke="#8a6238" stroke-width="8" stroke-linecap="round"/>${leaf(60, 24, -10)}${leaf(60, 30, -110)}`,
  harvest: '<path d="M30 90L60 44" stroke="#7a5432" stroke-width="9" stroke-linecap="round"/><path d="M58 46Q46 8 98 12Q72 22 70 52Z" fill="#d7dfe2"/><path d="M88 90V54M88 60l-9 -9M88 60l9 -9M88 72l-10 -9M88 72l10 -9" stroke="#d9a93e" stroke-width="6" stroke-linecap="round"/>',
  shield: '<path d="M60 10L98 22Q98 74 60 94Q22 74 22 22Z" fill="#8a5a36"/><path d="M60 18L90 28Q88 68 60 84Q32 68 30 28Z" fill="#b98350"/><path d="M60 18v66M32 46h56" stroke="#6b4526" stroke-width="5"/><circle cx="60" cy="46" r="9" fill="#d7dfe2"/>',
  map: '<path d="M16 26l28 -8 32 10 28 -8v58l-28 8 -32 -10 -28 8Z" fill="#ecd9a4"/><path d="M44 18v58M76 28v58" stroke="#c4a767" stroke-width="3"/><path d="M26 64q18 -26 32 -10t30 -20" fill="none" stroke="#a04438" stroke-width="4" stroke-dasharray="6 6"/><path d="M84 26l10 10M94 26l-10 10" stroke="#a04438" stroke-width="4"/>',
};

export function smallArt(id: string): string {
  return `<svg viewBox="0 0 120 100" aria-hidden="true">${LOOKS[id]?.() ?? SPELLS[id] ?? ''}</svg>`;
}
export const hasSmallArt = (id: string): boolean => id in LOOKS || id in SPELLS;
export const emberIcon = `<svg viewBox="-15 -30 30 32" aria-hidden="true">${flame(0, 0, 1)}</svg>`;
