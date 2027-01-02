// 마지막으로 고른 지휘 기술을 기억한다. 기술의 수치는 config.ts의 COMMANDS, 규칙은 world.ts의 castCommand에 있다.
import { COMMANDS, type CommandKind } from '../config';

const KEY = 'zzemal-defense:command:v1';
export const COMMAND_ORDER = Object.keys(COMMANDS) as CommandKind[];

/** 저장이 없거나 모르는 값이면 화살비 */
export function loadCommand(storage: Pick<Storage, 'getItem'> | undefined = globalThis.localStorage): CommandKind {
  try {
    const raw = storage?.getItem(KEY);
    return COMMAND_ORDER.find((k) => k === raw) ?? 'rain';
  } catch {
    return 'rain';
  }
}

export function saveCommand(kind: CommandKind, storage: Pick<Storage, 'setItem'> | undefined = globalThis.localStorage): void {
  try {
    storage?.setItem(KEY, kind);
  } catch {
    // 저장소를 못 쓰면 이번 판에서만 기억한다
  }
}
