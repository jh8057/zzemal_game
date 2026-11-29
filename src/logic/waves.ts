// 라운드별 적 구성. 사용자 확정: 라운드마다 정해진 규칙대로 몬스터 수가 늘어난다.
import { ENEMIES, SWARM_INTERVAL, roundEvent, type Chapter, type EnemyKind } from '../config';

export interface Spawn {
  kind: EnemyKind;
  at: number; // 라운드 시작 후 초
  lane: number; // 둥지 번호
  /** 정예(사건 '정예 무리') */
  elite?: boolean;
}

export function normalCount(ch: Chapter, round: number): number {
  return ch.wave.baseCount + ch.wave.perRound * (round - 1);
}

export function buildWave(ch: Chapter, round: number, lanes: number): Spawn[] {
  const r = ch.wave;
  const ev = roundEvent(ch, round);
  const interval = Math.max(r.minInterval, r.firstInterval - r.intervalStep * (round - 1)) * (ev === 'swarm' ? SWARM_INTERVAL : 1);
  const out: Spawn[] = [];
  const count = normalCount(ch, round);
  for (let i = 0; i < count; i++) {
    let kind: EnemyKind = 'mushroom';
    const special = r.specials?.find((sp) => round >= sp.from && i % sp.every === sp.every - 1);
    if (special) kind = special.kind;
    else if (round >= r.turtleFrom && i % 5 === 4) kind = 'turtle';
    else if (round >= r.squirrelFrom && i % 3 === 2) kind = 'squirrel';
    out.push({ kind, at: i * interval, lane: i % lanes, elite: ev === 'elite' && i % 4 === 3 && !ENEMIES[kind].boss });
  }
  for (const b of ch.bosses) if (b.round === round) out.push({ kind: b.kind, at: b.delay, lane: Math.min(b.lane, lanes - 1) });
  return out.sort((a, b) => a.at - b.at);
}
