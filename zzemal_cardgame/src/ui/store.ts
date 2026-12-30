// localStorage 읽고 쓰기. 저장이 막힌 브라우저에서도 게임은 계속된다.
import { content } from '../data.ts';
import type { Adventure } from '../logic/adventure.ts';
import { decodeSave, encodeSave } from '../logic/save.ts';

const KEY = 'zzemal-cardgame/legend-walk';
const SETTINGS = 'zzemal-cardgame/legend-walk-settings';
export interface Settings { fast: boolean; sawRules: boolean; volume: number; muted: boolean }

const read = (key: string): string | null => { try { return localStorage.getItem(key); } catch { return null; } };
const write = (key: string, value: string): void => { try { localStorage.setItem(key, value); } catch { /* 저장이 막혀도 이번 판은 이어 간다 */ } };

export const loadAdventure = (): Adventure | null => { const t = read(KEY); return t === null ? null : decodeSave(content, t); };
export const saveAdventure = (a: Adventure): void => write(KEY, encodeSave(a));
export function decodeSettings(text: string): Settings {
  try {
    const s = JSON.parse(text);
    return { fast:s.fast===true, sawRules:s.sawRules===true, volume:typeof s.volume==='number' && Number.isFinite(s.volume) ? Math.min(1,Math.max(0,s.volume)) : .5, muted:s.muted===true };
  } catch { return { fast:false, sawRules:false, volume:.5, muted:false }; }
}
export function loadSettings(): Settings { return decodeSettings(read(SETTINGS) ?? '{}'); }
export const saveSettings = (s: Settings): void => write(SETTINGS, JSON.stringify(s));
