// localStorage 읽고 쓰기. 저장이 막힌 브라우저에서도 게임은 계속된다.
import { content } from '../data.ts';
import type { Style } from '../art/paint.ts';
import type { Adventure } from '../logic/adventure.ts';
import { decodeSave, encodeSave } from '../logic/save.ts';

const KEY = 'zzemal-cardgame/legend-walk';
const SETTINGS = 'zzemal-cardgame/legend-walk-settings';
export interface Settings { fast: boolean; sawRules: boolean; style: Style }

const read = (key: string): string | null => { try { return localStorage.getItem(key); } catch { return null; } };
const write = (key: string, value: string): void => { try { localStorage.setItem(key, value); } catch { /* 저장이 막혀도 이번 판은 이어 간다 */ } };

export const loadAdventure = (): Adventure | null => { const t = read(KEY); return t === null ? null : decodeSave(content, t); };
export const saveAdventure = (a: Adventure): void => write(KEY, encodeSave(a));
export function loadSettings(): Settings {
  try { const s = JSON.parse(read(SETTINGS) ?? '{}'); return { fast: s.fast === true, sawRules: s.sawRules === true, style: s.style === 'real' ? 'real' : 'retro' }; } catch { return { fast: false, sawRules: false, style: 'retro' }; }
}
export const saveSettings = (s: Settings): void => write(SETTINGS, JSON.stringify(s));
