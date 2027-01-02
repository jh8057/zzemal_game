// 주문 그림. viewBox 0 0 120 100. 동료 그림은 friends.ts에 있다.
import { ALLY_BOX as B, flame, FRIENDS } from './friends.ts';

const leaf = (x: number, y: number, a = 0, c = '#6fa84a'): string => `<path transform="translate(${x} ${y}) rotate(${a})" d="M0 0Q6 -14 18 -13Q16 0 0 0Z" fill="${c}"/>`;

const SPELLS: Record<string, string> = {
  spark: flame(38, 74, 1.1) + flame(66, 52, 0.9) + flame(86, 78, 0.8),
  puff: `${flame(88, 74, 1.6)}<path d="M14 40h32q10 0 10 -9t-10 -7M10 54h44M16 68h30q9 0 9 8t-8 7" fill="none" stroke="#dfe9ea" stroke-width="6" stroke-linecap="round"/>`,
  spread: flame(24, 82, 0.9) + flame(48, 82, 1.4) + flame(74, 82, 1.9) + flame(100, 82, 1.2),
  blaze: flame(34, 90, 1.9) + flame(88, 90, 1.9) + flame(61, 92, 3),
  step: '<path d="M4 30H52C66 30 66 12 52 12C44 12 42 18 44 24M2 50H62M8 70H50C62 70 62 88 50 88C42 88 40 82 42 78" stroke="#a8f4d8" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M60 16L116 50L60 84L74 50Z" fill="#46c8ac"/><path d="M60 16L116 50H74Z" fill="#e4fff0"/>',
  veil: `<path d="M60 10Q98 30 92 88H28Q22 30 60 10Z" fill="#2b3350"/><path d="M60 34Q78 46 74 88H46Q42 46 60 34Z" fill="#141a2e"/><circle cx="54" cy="58" r="3.5" fill="#f2d65f"/><circle cx="67" cy="58" r="3.5" fill="#f2d65f"/>`,
  parade: '<path d="M22 40h58V24l26 24 -26 24V56H22Z" fill="#7fc0c9" transform="translate(0 -14)"/><path d="M98 64H40V48L14 72l26 24V80h58Z" fill="#3f7f93" transform="translate(0 -4)"/>',
  rain: `<path d="M26 46a16 16 0 0 1 14 -24a22 22 0 0 1 40 4a14 14 0 0 1 8 26H34Z" fill="#cfdde2"/><path d="M38 60l-6 16M58 60l-6 16M78 60l-6 16" stroke="#5aa6c4" stroke-width="6" stroke-linecap="round"/>${leaf(52, 94, -10)}`,
  roots: `<path d="M60 8v34M60 42Q30 48 22 90M60 42Q90 48 98 90M60 42Q50 66 48 92M60 42Q72 66 74 92" fill="none" stroke="#8a6238" stroke-width="8" stroke-linecap="round"/>${leaf(60, 24, -10)}${leaf(60, 30, -110)}`,
  harvest: '<path d="M2 92L14 62L34 70L46 30L62 58L78 22L90 62L108 56L118 92Z" fill="#8a7468"/><path d="M46 30L62 58L56 92H34L34 70ZM78 22L90 62L86 92H70Z" fill="#c0a48c"/><path d="M4 94L30 82L44 92L62 78L80 92L96 80L118 94" stroke="#d8ff7a" stroke-width="6" fill="none"/><path d="M12 30l10 6 -8 8ZM98 20l10 8 -10 6ZM58 6l8 6 -8 6Z" fill="#a88e7c"/>',
  shield: '<path d="M60 4C82 16 102 18 110 22C112 58 96 84 60 98C24 84 8 58 10 22C18 18 38 16 60 4Z" fill="#2a6ad8"/><path d="M60 16C76 24 92 28 100 30C100 58 88 76 60 88C32 76 20 58 20 30C28 28 44 24 60 16Z" fill="#74c4f4"/><path d="M20 44C32 36 42 52 54 44C66 36 76 52 100 42M26 62C38 54 46 70 60 62C72 54 82 68 94 60" stroke="#f0fcff" stroke-width="6" fill="none" stroke-linecap="round"/>',
  map: '<path d="M60 40C96 40 118 54 118 68S96 96 60 96S2 82 2 68S24 40 60 40Z" fill="#1d4aa8"/><path d="M60 48C88 48 106 58 106 68S88 88 60 88S14 78 14 68S32 48 60 48Z" fill="#5ab4f0"/><path d="M60 58C74 58 84 62 84 68S74 78 60 78S36 74 36 68S46 58 60 58Z" fill="#e4faff"/><path d="M60 2C66 16 76 22 74 32C70 42 50 42 46 32C44 22 54 16 60 2Z" fill="#8ad4ff"/><path d="M22 14l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3ZM98 10l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3Z" fill="#fff0a0"/>',
};

export const isAlly = (id: string): boolean => id in FRIENDS;
export const allyArt = (id: string): string => `<svg viewBox="${B.x} ${B.y} ${B.w} ${B.h}">${FRIENDS[id]}</svg>`;
export const spellArt = (id: string): string => `<svg viewBox="0 0 120 100">${SPELLS[id] ?? ''}</svg>`;
export const hasSmallArt = (id: string): boolean => id in FRIENDS || id in SPELLS;
export const emberIcon = `<svg viewBox="-15 -30 30 32" aria-hidden="true">${flame(0, 0, 1)}</svg>`;
