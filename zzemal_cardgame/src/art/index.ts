// 임시 그림. 백로그 P01·P03·P04에서 규격을 정해 다시 그릴 때 이 두 함수만 바꾸면 된다.
// 인형: 둥근 얼굴, 단추 눈, 꿰맨 자국. 악몽: 방 안 물건에 눈이 달린 모습.
const svg = (body: string, cls: string) => `<svg class="${cls}" viewBox="0 0 100 100" aria-hidden="true">${body}</svg>`;
const both = (one: string) => `${one}<g transform="translate(100 0) scale(-1 1)">${one}</g>`;
const INK = '#4a3550';

const ears = {
  round: (c: string) => both(`<circle cx="25" cy="29" r="13" fill="${c}"/><circle cx="25" cy="29" r="6.5" fill="#fff" opacity=".45"/>`),
  long: (c: string) => both(`<ellipse cx="34" cy="20" rx="9" ry="22" fill="${c}" transform="rotate(-8 34 20)"/><ellipse cx="34" cy="20" rx="4" ry="14" fill="#fff" opacity=".45" transform="rotate(-8 34 20)"/>`),
  cat: (c: string) => both(`<path d="M20 48 22 14 47 32Z" fill="${c}"/><path d="M26 36 27 23 37 31Z" fill="#fff" opacity=".45"/>`),
  flop: (c: string) => both(`<ellipse cx="17" cy="48" rx="10" ry="20" fill="${c}" transform="rotate(14 17 48)"/>`),
  big: (c: string) => both(`<ellipse cx="17" cy="50" rx="17" ry="21" fill="${c}"/><ellipse cx="17" cy="50" rx="10" ry="13" fill="#fff" opacity=".35"/>`),
  bulge: (c: string) => both(`<circle cx="32" cy="29" r="12" fill="${c}"/>`),
  none: () => '',
};
const beak = '<path d="M39 62Q50 56 61 62 50 74 39 62Z" fill="#f2a33c"/>';
const snout = '<ellipse cx="50" cy="66" rx="13" ry="9" fill="#fff" opacity=".6"/>';
const nose = `<ellipse cx="50" cy="62" rx="4.5" ry="3.2" fill="${INK}"/>`;

/** [몸 색, 귀, 덧그림, 뒤에 깔 그림] */
const dolls: Record<string, [string, keyof typeof ears, string, string?]> = {
  bear: ['#c98d5a', 'round', snout + nose],
  rabbit: ['#f1c3cd', 'long', nose + '<path d="M58 6l16 4-10 11z" fill="#d98a9b"/>'],
  duck: ['#f7d25a', 'none', beak + '<path d="M46 26q-4-14 6-14-2 6 2 14z" fill="#f7d25a"/><path d="M82 60h9m0-6v12" stroke="#8c8fa8" stroke-width="4" stroke-linecap="round"/>'],
  hedgehog: ['#e5c49b', 'none', nose, `<path d="M12 70 6 54l10-4-6-14 13 0-1-15 13 6 5-14 10 10 10-10 5 14 13-6-1 15 13 0-6 14 10 4-6 16z" fill="#8a6257"/>${[[22, 22], [50, 13], [78, 22]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4" fill="#e0664f"/>`).join('')}`],
  cat: ['#e8a557', 'cat', nose + '<path d="M42 28v9m8-11v11m8-9v9" stroke="#b9722c" stroke-width="4" stroke-linecap="round"/>'],
  elephant: ['#9fb4cf', 'big', '<path d="M50 56v18q0 9 9 7" stroke="#7f96b5" stroke-width="10" fill="none" stroke-linecap="round"/>'],
  musicbox: ['#f4ece0', 'flop', nose + [30, 42, 56, 69].map((x) => `<circle cx="${x}" cy="30" r="10" fill="#fff"/>`).join('') + '<path d="M80 74h10v-9" stroke="#c79a3a" stroke-width="4" fill="none" stroke-linecap="round"/>'],
  frogs: ['#7dbb6a', 'bulge', `<path d="M34 62q16 14 32 0" stroke="${INK}" stroke-width="3.5" fill="none" stroke-linecap="round"/>`],
  penguin: ['#4e5f86', 'none', '<ellipse cx="50" cy="64" rx="25" ry="21" fill="#fff"/>' + beak + '<path d="M80 30 92 12" stroke="#f3dca6" stroke-width="4" stroke-linecap="round"/>'],
  whale: ['#6fa3d8', 'none', `<path d="M24 68q26 16 52 0-6 20-26 20t-26-20z" fill="#e9f3fb"/><path d="M50 24V12m0 2q-12-10-15 0m15 0q12-10 15 0" stroke="#bfe0f7" stroke-width="4" fill="none" stroke-linecap="round"/>`],
  owl: ['#a98467', 'cat', both('<circle cx="35" cy="52" r="14" fill="#fbf0d8"/>') + '<path d="M45 60h10l-5 9z" fill="#f2a33c"/>'],
  crab: ['#e8745f', 'none', `<path d="M42 66q8 6 16 0" stroke="${INK}" stroke-width="3" fill="none" stroke-linecap="round"/>`, both('<path d="M22 60 8 40" stroke="#e8745f" stroke-width="6"/><path d="M8 42Q-6 24 10 16l1 13 9-9Q26 34 8 42Z" fill="#c9503d"/>')],
  puppy: ['#d9b48a', 'flop', snout + nose + `<path d="M29 41l12 5m30-5-12 5" stroke="${INK}" stroke-width="4" stroke-linecap="round"/><path d="M44 71l3 5 3-5 3 5 3-5" stroke="${INK}" stroke-width="2.5" fill="none"/>`],
  dragon: ['#6bb39b', 'none', both('<circle cx="43" cy="65" r="2.4" fill="#2f6b57"/>') + '<path d="M62 74l16 4-16 6z" fill="#f59a4a"/>', both('<path d="M30 34 18 8l22 16z" fill="#f3dca6"/>') + '<path d="M42 26l8-14 8 14z" fill="#e0664f"/>'],
  sloth: ['#b9a184', 'none', both('<ellipse cx="33" cy="55" rx="13" ry="8" fill="#7d6650" transform="rotate(-18 33 55)"/>') + nose],
  seal: ['#c3cddd', 'none', snout + nose + '<path d="M32 66 14 62m18 8-17 4m53-8 18-4m-18 8 17 4" stroke="#8a93a8" stroke-width="2"/>'],
  raccoon: ['#a7a9b8', 'cat', both('<ellipse cx="34" cy="53" rx="14" ry="9" fill="#55566b"/>') + nose + '<path d="M72 62q6 8 0 11-6-3 0-11z" fill="#8fd0f5"/>'],
  bigbear: ['#7f6a8f', 'round', snout + nose + '<path d="M18 38Q44 2 82 34L94 18Q70-6 42 8 22 18 18 38Z" fill="#5b8bd9"/><circle cx="93" cy="19" r="6" fill="#fff"/>'],
  mittens: ['#e58aa0', 'none', '<path d="M22 80h56" stroke="#fff" stroke-width="9" stroke-linecap="round"/>', '<ellipse cx="86" cy="50" rx="9" ry="15" fill="#e58aa0" transform="rotate(28 86 50)"/>'],
  hen: ['#fbf3e6', 'none', beak + '<path d="M36 26q0-14 9-9 5-12 10 0 10-5 9 9z" fill="#e0664f"/><ellipse cx="50" cy="77" rx="5" ry="6" fill="#e0664f"/>'],
  hippo: ['#a58fc0', 'round', '<ellipse cx="50" cy="69" rx="26" ry="15" fill="#c3b0da"/>' + both(`<ellipse cx="41" cy="65" rx="3" ry="4" fill="${INK}"/>`)],
  matryoshka: ['#d95f5f', 'none', '<circle cx="50" cy="55" r="23" fill="#fbe3cb"/><path d="M28 48Q50 22 72 48 50 38 28 48Z" fill="#6b4632"/><path d="M42 82l8-6 8 6-8 7z" fill="#f7d25a"/>'],
  sockmonkey: ['#a8795a', 'round', '<ellipse cx="50" cy="67" rx="19" ry="12" fill="#f4dcc0"/>' + `<path d="M40 68q10 7 20 0" stroke="#d95f5f" stroke-width="4" fill="none" stroke-linecap="round"/>` + '<path d="M22 38h56" stroke="#5a9a6e" stroke-width="7"/>'],
  knight: ['#b8bccb', 'round', nose + '<path d="M22 42 50 12 78 42Z" fill="#fff" stroke="#c9c2b3" stroke-width="2"/><path d="M50 12v30" stroke="#c9c2b3" stroke-width="2"/>'],
};

const eye = (x: number) => `<circle cx="${x}" cy="52" r="6" fill="${INK}"/><circle cx="${x - 1.7}" cy="50.4" r="1.2" fill="#fff"/><circle cx="${x + 1.7}" cy="50.4" r="1.2" fill="#fff"/>`;

/** 인형 그림. id가 null이면 솜뭉치. */
export function dollArt(id: string | null): string {
  if (id === null || !dolls[id]) {
    return svg(`${[[32, 48], [50, 36], [68, 48], [38, 66], [62, 66], [50, 56]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="19" fill="#fffdf7"/>`).join('')}${eye(40)}${eye(60)}`, 'doll');
  }
  const [color, ear, extra, behind = ''] = dolls[id];
  return svg(
    `${behind}${ears[ear](color)}<ellipse cx="50" cy="56" rx="37" ry="33" fill="${color}"/>` +
    `<path d="M50 23v13m-4-10h8m-8 6h8" stroke="${INK}" stroke-width="1.6" opacity=".4" fill="none"/>` +
    `${both('<circle cx="24" cy="65" r="5.5" fill="#ff8f8f" opacity=".45"/>')}${extra}${eye(35)}${eye(65)}`, 'doll');
}

const glow = (x: number, y: number, r = 7) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#ffe38a"/><circle cx="${x}" cy="${y + 1}" r="${r * 0.42}" fill="#2a1d3d"/>`;
const nightmares: Record<string, string> = {
  alarm: `<path d="M26 84l-8 10m56-10 8 10" stroke="#8d5a78" stroke-width="7" stroke-linecap="round"/><circle cx="27" cy="22" r="14" fill="#c9698a"/><circle cx="73" cy="22" r="14" fill="#c9698a"/><circle cx="50" cy="54" r="36" fill="#a34c70"/><circle cx="50" cy="54" r="28" fill="#f4e4ea"/><path d="M50 36v8m18 10h-7M32 54h7" stroke="#a34c70" stroke-width="3"/>${glow(39, 52)}${glow(61, 52)}<path d="M37 68l5-4 4 4 4-4 4 4 4-4 5 4" stroke="#2a1d3d" stroke-width="3" fill="none"/>`,
  shadow: `<path d="M50 24v-6q0-8 8-8t7 8" stroke="#a9a2c4" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M50 22 88 44Q82 70 86 96H14Q18 70 12 44Z" fill="#4b3f78"/><path d="M50 22 88 44M50 22 12 44" stroke="#a9a2c4" stroke-width="5" stroke-linecap="round"/>${glow(39, 52, 6)}${glow(61, 52, 6)}<path d="M42 68q8-5 16 0" stroke="#1d1633" stroke-width="3" fill="none"/>`,
  dust: `${[[26, 66, 20], [70, 70, 22], [50, 38, 22]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#857a96" stroke="#a79db6" stroke-width="5" stroke-dasharray="3 6"/>${glow(x - 7, y, 5)}${glow(x + 7, y, 5)}`).join('')}`,
  teeth: `<rect x="16" y="8" width="68" height="82" rx="6" fill="#7b5140"/><path d="M22 90v7m56-7v7" stroke="#7b5140" stroke-width="8"/><path d="M24 48h52v34H24z" fill="#241634"/><path d="M24 48l6 11 7-11 6 11 7-11 7 11 6-11 7 11 6-11zM24 82l6-10 7 10 6-10 7 10 7-10 6 10 7-10 6 10z" fill="#fff3dc"/><path d="M50 10v36" stroke="#5a382b" stroke-width="3"/>${glow(36, 30)}${glow(64, 30)}`,
  mosquito: `<ellipse cx="26" cy="34" rx="24" ry="10" fill="#cfe0f2" opacity=".65" transform="rotate(24 26 34)"/><ellipse cx="74" cy="34" rx="24" ry="10" fill="#cfe0f2" opacity=".65" transform="rotate(-24 74 34)"/><path d="M34 60 18 82m22-14-8 24m34-32 16 22m-22-14 8 24" stroke="#6c6288" stroke-width="3"/><ellipse cx="50" cy="60" rx="17" ry="24" fill="#6c6288"/><path d="M35 66h30M37 74h26" stroke="#e37b8b" stroke-width="5"/>${glow(41, 44, 9)}${glow(59, 44, 9)}<path d="M50 54v36" stroke="#2a1d3d" stroke-width="3" stroke-linecap="round"/>`,
  thunder: `<path d="M44 66h18l-8 12h12L40 98l6-16H34z" fill="#ffd45e"/><circle cx="28" cy="50" r="19" fill="#5e6796"/><circle cx="72" cy="50" r="19" fill="#5e6796"/><circle cx="50" cy="36" r="25" fill="#5e6796"/><rect x="22" y="44" width="56" height="25" rx="12" fill="#5e6796"/>${glow(39, 42)}${glow(61, 42)}<ellipse cx="50" cy="59" rx="8" ry="6" fill="#241634"/>`,
  sandman: `<path d="M50 6Q92 14 86 94H14Q8 14 50 6Z" fill="#37295c"/><path d="M50 22q26 4 22 36H28q-4-32 22-36z" fill="#1b1230"/>${glow(40, 46)}${glow(60, 46)}<path d="M60 70q20-8 26 8 2 18-16 18T54 82q0-8 6-12z" fill="#c9a869"/><path d="M60 71l16 1" stroke="#8d6f3a" stroke-width="4"/><path d="M66 80h9l-9 9h9" stroke="#6b5226" stroke-width="2.6" fill="none"/>`,
};
export const nightmareArt = (id: string): string => svg(nightmares[id] ?? nightmares.dust, 'nightmare');
