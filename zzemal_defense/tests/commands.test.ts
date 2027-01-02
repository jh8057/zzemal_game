import { describe, expect, it } from 'vitest';
import { CHAPTERS, COMMANDS, FIRST_AID, WAR_DRUM, type CommandKind } from '../src/config';
import { COMMAND_ORDER, loadCommand, saveCommand } from '../src/logic/commands';
import { World } from '../src/logic/world';

/** 궁수 한 명이 표적 하나를 끝없이 쏘는 판. 기술을 쓰거나 안 쓰고 seconds초 동안 쏜 화살 수를 센다 */
function battle(kind: CommandKind): World {
  const w = new World(CHAPTERS[0], ['C==========S', '............']);
  w.sandbox = true;
  w.gold = 1e6;
  w.setCommand(kind);
  expect(w.placeTower('arrow', { x: 5, y: 1 }).ok).toBe(true);
  w.startRound();
  w.step(0.05);
  return w;
}
function shots(cast: boolean, seconds: number): number {
  const w = battle('drum');
  const e = w.enemies[0];
  const t = w.towers[0];
  if (cast) expect(w.castCommand().ok).toBe(true);
  let n = 0;
  for (let i = 0; i < seconds * 60; i++) {
    w.enemies = [Object.assign(e, { x: 5.5, y: 0.5, hp: 1e9, heldBy: 0, attacking: 0, slowFactor: 0, slowUntil: 1e9 })];
    const before = t.cooldown;
    w.step(1 / 60);
    if (t.cooldown > before) n++;
  }
  return n;
}

describe('지휘 기술(D-04)', () => {
  it('전투 전에만 고를 수 있고, 고른 기술만 쓴다', () => {
    const w = battle('breath');
    expect(w.setCommand('rain').ok).toBe(false);
    expect(w.castCommand().ok).toBe(true);
    expect(w.events.some((e) => e.type === 'breath')).toBe(true);
    expect(w.events.some((e) => e.type === 'rain')).toBe(false);
  });

  it('기술마다 정한 시간이 지나야 다시 쓸 수 있다', () => {
    for (const kind of COMMAND_ORDER) {
      const w = battle(kind);
      w.towers[0].hp = 1;
      expect(w.castCommand({ x: 5, y: 0.5 }).ok).toBe(true);
      expect(w.commandCooldownLeft()).toBe(COMMANDS[kind].cooldown);
      expect(w.castCommand({ x: 5, y: 0.5 }).reason).toContain('초 뒤');
    }
  });

  it('화살비를 맵 밖에 쏘면 재사용 시간을 쓰지 않는다', () => {
    const w = battle('rain');
    expect(w.castCommand({ x: 99, y: 0 }).ok).toBe(false);
    expect(w.commandCooldownLeft()).toBe(0);
  });

  it('돌격 북소리는 정한 시간 동안만 공격을 빠르게 한다', () => {
    const plain = shots(false, WAR_DRUM.seconds);
    const fast = shots(true, WAR_DRUM.seconds);
    expect(fast / plain).toBeGreaterThan(1.25);
    // 끝난 뒤에는 원래 빠르기로 돌아온다: 두 배 길이를 재도 더 쏜 수가 늘지 않는다
    expect(shots(true, WAR_DRUM.seconds * 2) - shots(false, WAR_DRUM.seconds * 2)).toBeLessThanOrEqual(fast - plain + 1);
  });

  it('응급 처치는 최대 체력의 정한 만큼 채우고 넘치지 않는다. 다친 병사가 없으면 쓰지 않는다', () => {
    const w = battle('aid');
    const t = w.towers[0];
    expect(w.castCommand().ok).toBe(false);
    expect(w.commandCooldownLeft()).toBe(0);
    t.hp = t.maxHp * 0.2;
    expect(w.castCommand().ok).toBe(true);
    expect(t.hp).toBeCloseTo(t.maxHp * (0.2 + FIRST_AID.heal));
    w.commandReadyAt = 0;
    t.hp = t.maxHp - 1;
    w.castCommand();
    expect(t.hp).toBe(t.maxHp);
  });

  it('고른 기술을 저장하고, 저장이 없거나 이상하면 화살비로 시작한다', () => {
    const box = new Map<string, string>();
    const storage = { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => void box.set(k, v) };
    expect(loadCommand(storage)).toBe('rain');
    for (const kind of COMMAND_ORDER) {
      saveCommand(kind, storage);
      expect(loadCommand(storage)).toBe(kind);
    }
    box.forEach((_, k) => box.set(k, 'nope'));
    expect(loadCommand(storage)).toBe('rain');
  });
});
