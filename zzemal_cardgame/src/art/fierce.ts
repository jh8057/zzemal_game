// 사나운 괴물의 그림. 원래 괴물의 밑그림에서 색과 상처를 바꾸고, 새 낌새의 몸짓(odd)을 더한다.
import { monsterArt } from './big.ts';

interface Look {
  color: Record<string, string>; // 바꿀 색
  mark: string;                  // 머리에 붙어 함께 움직이는 흉터와 이끼
  odd: string;                   // 새 낌새의 몸짓
  oddMark?: string;              // 그 몸짓에만 나오는 것
}
const LOOK: Record<string, Look> = {
  'wolf-fierce': {
    color: { '#4a6f96': '#5b5563', '#5c86ad': '#77707e', '#2c3f63': '#2e2536', '#3c5b80': '#484150', '#a8324a': '#ddd3c0', '#ffd23f': '#ff5a3c' },
    mark: '<path d="M30 92L52 116M41 86L60 108" stroke="#f0c0a8" stroke-width="4.500" stroke-linecap="round"/><path d="M92 68L100 40L104 56L112 52L114 86Z" fill="#2e2536"/>',
    odd: '.head{transform:translate(8px,-14px) rotate(9deg)}.eye{transform-box:fill-box;transform-origin:center;transform:scale(1.5,.55)}',
  },
  'hog-fierce': {
    color: { '#8a3b34': '#4c5266', '#a34a3a': '#626a82', '#4a1c2c': '#272b3c', '#3a1626': '#1d2030', '#5d2338': '#2a3048', '#f0b548': '#ff7a4a', '#e58a6a': '#b98a94', 'M52 180C40 176 34 158 42 138C46 152 54 160 66 166Z': 'M52 180C44 178 39 170 39 162L46 166L49 158L56 164L66 166Z' },
    mark: '<path d="M60 134L78 156M70 130L84 146" stroke="#e8a48c" stroke-width="4" stroke-linecap="round"/>',
    odd: '.spines{transform-box:fill-box;transform-origin:70% 100%;transform:scale(1.06,.5) skewX(-24deg)}.head{transform:translate(4px,22px) rotate(-7deg)}.bulk{transform-box:fill-box;transform-origin:50% 100%;transform:scale(1.04,.9)}',
  },
  'shroom-fierce': {
    color: { '#d0305c': '#3c7a5c', '#7a1648': '#1c4238', '#ffd98a': '#cdf06a', '#e8cfa8': '#c9c2a0' },
    mark: '',
    odd: '.cap{transform-box:fill-box;transform-origin:50% 100%;transform:translate(0,26px) scale(1.08,.62)}.head{transform:translate(0,10px)}',
    oddMark: '<path d="M100 216C74 212 50 222 18 214M102 208C76 196 48 206 8 198M166 216C192 212 216 222 248 214M164 208C190 196 218 206 256 198" stroke="#cdf06a" stroke-width="4" fill="none" stroke-linecap="round"/>',
  },
  'spider-fierce': {
    color: { '#5a2a7a': '#2c2740', '#7a3a9a': '#453c60', '#3a1c5a': '#1e1930', '#5af0c0': '#fbf4ff' },
    mark: '<path d="M108 120L112 134L108 140L104 134ZM92 178C102 184 116 184 126 176" fill="none" stroke="#fbf4ff" stroke-width="4" stroke-linecap="round"/>',
    odd: '.claws{transform-box:fill-box;transform-origin:100% 50%;transform:rotate(16deg) scale(.86,1.05)}.head{transform:translate(12px,-4px) rotate(8deg)}',
    oddMark: '<path d="M98 190L-6 122" stroke="#fbf4ff" stroke-width="4"/><path d="M60 158l-9 8M34 142l-9 8M78 170l-8 8" stroke="#fbf4ff" stroke-width="3" stroke-linecap="round"/>',
  },
  'owl-fierce': {
    color: { '#5b3a86': '#3c4c6e', '#6f4598': '#506488', '#3b2566': '#223050', '#2a1748': '#141c32', '#e6a56a': '#d3d8e2', '#c8609a': '#8c3c5c', '#e39a2c': '#ff7a3c' },
    mark: '<path d="M86 108C94 118 108 118 116 110M148 110C156 118 170 118 178 108" stroke="#1a1024" stroke-width="5" fill="none" stroke-linecap="round"/>',
    odd: '.head{transform:translate(38px,-22px) rotate(17deg)}.eye[cx="158"],circle[cx="157"]{display:none}',
    oddMark: '<path d="M144 92C148 78 168 78 172 92C166 100 150 100 144 92Z" fill="#506488"/><path d="M144 92C150 101 166 101 172 92" stroke="#0d0714" stroke-width="5" fill="none" stroke-linecap="round"/>',
  },
};
/** 사나운 괴물만 짓는 몸짓의 이름. 다른 몸짓은 gallery.ts의 POSE가 정한다 */
export const oddPose = (kind: string): string => LOOK[kind]?.odd ?? '';

export function monsterSketch(kind: string, pose = 'ready'): string {
  const look = LOOK[kind];
  if (!look) return monsterArt(kind);
  let svg = monsterArt(kind.replace('-fierce', ''));
  for (const [from, to] of Object.entries(look.color)) svg = svg.replaceAll(from, to);
  const cut = svg.lastIndexOf('</g>'); // 머리가 언제나 마지막 묶음이다
  return svg.slice(0, cut) + look.mark + (pose === 'odd' ? look.oddMark ?? '' : '') + svg.slice(cut);
}
