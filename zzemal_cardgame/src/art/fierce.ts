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
    color: { '#54466e': '#6a3040', '#3a2f4c': '#331c2a', '#4a3c60': '#4c2434', '#8a90a8': '#c0a890', '#6a7088': '#7c6660', '#c8d0dc': '#f0dcc0', '#ff7a2a': '#ff3c5a', '#ffe07a': '#ffc0b0' },
    mark: '<path d="M92 66L112 92M104 60L122 82M44 172L62 196" stroke="#f0c0a8" stroke-width="5" stroke-linecap="round"/>',
    odd: '.head{transform:translate(8px,-10px) rotate(4deg)}.eye{transform-box:fill-box;transform-origin:center;transform:scale(1.1,.4)}',
  },
  'hog-fierce': {
    color: { '#8a5a48': '#4c5670', '#4c2c34': '#262c42', '#b87c58': '#66728e', '#dca878': '#98a8be', '#e8c078': '#ff8a5a', '#7a3a34': '#2e3650', '#7a9a3a': '#5a7a8a' },
    mark: '<path d="M110 92L124 108L114 118L130 130M70 146L82 158" stroke="#ff8a5a" stroke-width="5" fill="none" stroke-linecap="round"/>',
    odd: '.spines{transform-box:fill-box;transform-origin:50% 100%;transform:scale(1.02,.62)}.bulk{transform-box:fill-box;transform-origin:50% 100%;transform:scale(1.06,.8)}.head{transform:translate(-4px,30px) rotate(-5deg)}',
  },
  'shroom-fierce': {
    color: { '#3a9ab8': '#4a8a4c', '#1f5688': '#1f4a3c', '#d0f6f4': '#e0f47a', '#3a78a8': '#5a7a4a', '#234a7a': '#2c4634', '#9ae0ee': '#cdf06a', '#122a4a': '#14281e' },
    mark: '',
    odd: '.cap{transform-box:fill-box;transform-origin:50% 100%;transform:translate(0,30px) scale(1.06,.6)}.head{transform:translate(0,36px)}',
    oddMark: '<path d="M90 186C66 180 44 190 12 180M92 176C64 164 40 172 4 164M176 186C200 180 224 190 254 180M172 176C200 164 226 172 260 164" stroke="#cdf06a" stroke-width="5" fill="none" stroke-linecap="round"/>',
  },
  'spider-fierce': {
    color: { '#9a6440': '#5c5476', '#5c3424': '#2e2844', '#1c3a30': '#1a1630', '#b07a4c': '#6a6080', '#dcae74': '#a8a0c0', '#b8ec6a': '#fbf4ff', '#7ab83a': '#8a80b0' },
    mark: '<path d="M152 92L162 108L154 122" fill="none" stroke="#fbf4ff" stroke-width="5" stroke-linecap="round"/>',
    odd: '.claws{transform-box:fill-box;transform-origin:100% 50%;transform:rotate(-16deg)}.head{transform:translate(8px,-4px)}',
    oddMark: '<path d="M70 150L-20 128" stroke="#fbf4ff" stroke-width="6"/><path d="M46 138l-8 12M20 130l-8 12" stroke="#fbf4ff" stroke-width="4" stroke-linecap="round"/>',
  },
  'owl-fierce': {
    color: { '#2f8a9a': '#6a3a7a', '#a8f0dc': '#f0c8e8', '#2a5a7a': '#4a3468', '#183450': '#281c40', '#7ad0cc': '#b488c8', '#2f7a8e': '#5c3c78', '#f0a032': '#ff5a4a', '#e8f4ea': '#f4dce0' },
    mark: '<path d="M90 142C96 148 104 152 112 154M148 154C158 150 166 146 174 138" stroke="#d8405a" stroke-width="5" fill="none" stroke-linecap="round"/>',
    odd: '.head{transform-box:fill-box;transform-origin:50% 50%;transform:rotate(17deg)}.wings{transform-box:fill-box;transform-origin:50% 50%;transform:rotate(-8deg)}.eye{clip-path:inset(62% 0 0 0)}.pupil{clip-path:inset(75% 0 0 0)}',
    oddMark: '<path d="M66 114C72 88 96 56 132 56S192 88 198 114C176 126 88 126 66 114Z" fill="#5c3c78"/><path d="M68 114C92 126 172 126 196 114" stroke="#101826" stroke-width="7" fill="none"/>',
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
