import { ENEMIES, SELL_RATE, TOWERS, HERO_LEVEL, MAX_LEVEL, towerLevel, soldierById, towerOrigin, type Chapter, type EnemyKind, type TowerKind } from '../config';
import { hitsFlying } from '../logic/counters';
import { buildWave } from '../logic/waves';
import { codexEnemyOrder } from './infoText';

export const filters = ['전체', '이 챕터', '보스', '비행', '장갑'] as const;
export type Filter = typeof filters[number];

export function enemyList(ch: Chapter, filter: Filter) {
  return codexEnemyOrder().filter(({ kind, chapters }) => {
    const def = ENEMIES[kind];
    switch (filter) {
      case '전체': return true;
      case '이 챕터': return chapters.includes(ch.id);
      case '보스': return def.boss;
      case '비행': return def.flying;
      case '장갑': return (def.armor ?? 0) > 0;
    }
  });
}

// 분열로 생기는 적은 직접 출현 수에 합산하지 않는다.
const schedules = new WeakMap<Chapter, Map<EnemyKind, string>>();
export function schedule(ch: Chapter, kind: EnemyKind): string {
  let cache = schedules.get(ch);
  if (!cache) {
    cache = new Map();
    schedules.set(ch, cache);
  }
  const known = cache.get(kind);
  if (known) return known;
  const rows: string[] = [];
  for (let r = 1; r <= ch.finalRound; r++) {
    const wave = buildWave(ch, r, 1);
    const count = wave.filter((s) => s.kind === kind).length;
    const split = wave.some((s) => {
      let child = ENEMIES[s.kind].split;
      while (child) {
        if (child.kind === kind) return true;
        child = ENEMIES[child.kind].split;
      }
      return false;
    });
    if (count || split) rows.push(`${r}R ${[count ? count + '마리' : '', split ? '분열' : ''].filter(Boolean).join('+')}`);
  }
  const result = rows.join('  ·  ') || '정규 라운드에 등장하지 않음';
  cache.set(kind, result);
  return result;
}

export function breach(hp: number, kind: EnemyKind): string {
  const leak = ENEMIES[kind].leak;
  if (!hp) return '진지 함락';
  if (!leak) return '진지 피해 없음';
  return hp <= leak ? '한 마리만 통과해도 패배' : `한 마리 통과 시 체력 ${hp} → ${hp - leak}`;
}

export function unitStatus(ch: Chapter, deck: string[], kind: TowerKind) {
  const from = towerOrigin(kind).chapter;
  if (from > ch.id) return `${from}챕터 해금`;
  const names = deck.map(soldierById).filter((s) => s.cls === kind).map((s) => s.name);
  return names.length ? `편성 · ${names.join(', ')}` : '미편성';
}

export function airUnits(ch: Chapter, deck: string[]) {
  const kinds = (Object.keys(TOWERS) as TowerKind[]).filter((k) => hitsFlying(k) && towerOrigin(k).chapter <= ch.id);
  const inDeck = new Set(deck.map((id) => soldierById(id).cls));
  // 도감 한 줄에 단추가 다섯 개까지 들어간다
  return kinds.sort((a, b) => Number(inDeck.has(b)) - Number(inDeck.has(a))).slice(0, 5);
}

export function budget(kind: TowerKind, gold: number) {
  let total = 0;
  return Array.from({ length: TOWERS[kind].hero ? HERO_LEVEL : MAX_LEVEL }, (_, i) => {
    total += towerLevel(kind, i + 1).cost;
    return { total, short: Math.max(0, total - gold), refund: Math.floor(total * SELL_RATE) };
  });
}
