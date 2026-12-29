// localStorage 읽고 쓰기. 저장이 막힌 브라우저에서도 게임은 계속된다.
import { content } from '../data.ts';
import type { Journey } from '../logic/journey.ts';
import { decodeSave, encodeSave } from '../logic/save.ts';

const JOURNEY = 'zzemal-cardgame/journey';
const SETTINGS = 'zzemal-cardgame/settings';

export type TipId = 'place' | 'next' | 'once' | 'pass';
export const TIP_IDS: TipId[] = ['place', 'next', 'once', 'pass'];
export interface Settings { fast: boolean; tips: TipId[] } // tips: 이미 본 안내

const read = (key: string): string | null => {
  try { return localStorage.getItem(key); } catch { return null; }
};
const write = (key: string, value: string): void => {
  try { localStorage.setItem(key, value); } catch { /* 저장할 수 없어도 이번 판은 이어 간다 */ }
};

export function loadJourney(): { journey: Journey | null; broken: boolean } {
  const text = read(JOURNEY);
  const journey = text === null ? null : decodeSave(content, text);
  return { journey, broken: text !== null && journey === null };
}
export const saveJourney = (j: Journey): void => write(JOURNEY, encodeSave(j));

export function loadSettings(): Settings {
  try {
    const s = JSON.parse(read(SETTINGS) ?? '{}');
    return { fast: s.fast === true, tips: Array.isArray(s.tips) ? TIP_IDS.filter((t) => s.tips.includes(t)) : [] };
  } catch {
    return { fast: false, tips: [] };
  }
}
export const saveSettings = (s: Settings): void => write(SETTINGS, JSON.stringify(s));
