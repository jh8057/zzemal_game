import { ENEMIES, type EnemyKind } from '../config';
import type { Point } from './grid';
import type { Leak } from './world';

// 진 판 돌아보기(2026-12-13): 어느 적이 어느 둥지 길로 새어 들어왔는지 묶어서 보여 준다.
// 배치를 고칠 근거를 주려는 것이라, 깎은 체력이 큰 순서로 정렬한다.

export interface LeakGroup<K> {
  key: K;
  count: number;
  amount: number;
}

function group<K>(leaks: Leak[], keyOf: (l: Leak) => K): LeakGroup<K>[] {
  const map = new Map<K, LeakGroup<K>>();
  for (const l of leaks) {
    const k = keyOf(l);
    const g = map.get(k) ?? { key: k, count: 0, amount: 0 };
    g.count++;
    g.amount += l.amount;
    map.set(k, g);
  }
  // 깎은 체력이 큰 순, 같으면 마릿수가 많은 순(정렬은 안정적이라 그다음은 처음 샌 순서)
  return [...map.values()].sort((a, b) => b.amount - a.amount || b.count - a.count);
}

/** 둥지마다 방향 이름(북쪽·동쪽…). 가장 가까운 맵 가장자리로 부른다. 같은 쪽에 둘이면 북동쪽·남동쪽처럼 나누고, 그래도 겹치면 번호로 부른다 */
export function nestNames(nests: Point[], width: number, height: number): string[] {
  const offs = nests.map((n) => ({ dx: n.x + 0.5 - width / 2, dy: n.y + 0.5 - height / 2 }));
  const side = offs.map(({ dx, dy }) => (width / 2 - Math.abs(dx) <= height / 2 - Math.abs(dy) ? (dx < 0 ? '서' : '동') : dy < 0 ? '북' : '남'));
  const dup = (arr: string[], i: number) => arr.filter((o) => o === arr[i]).length > 1;
  const fine = side.map((s, i) => {
    if (!dup(side, i)) return s;
    const { dx, dy } = offs[i];
    return s === '동' || s === '서' ? (dy < 0 ? '북' : '남') + s : s + (dx < 0 ? '서' : '동');
  });
  return fine.map((d, i) => (dup(fine, i) ? `${i + 1}번` : `${d}쪽`));
}

/** 결과 창에 넣을 두 줄. 샌 적이 없으면 빈 배열, 둥지가 하나면 종류 줄만 */
export function leakLines(leaks: Leak[], names: string[], top = 3): string[] {
  if (leaks.length === 0) return [];
  const kinds = group<EnemyKind>(leaks, (l) => l.kind);
  const shown = kinds.slice(0, top).map((g) => `${ENEMIES[g.key].name} ${g.count}마리(-${g.amount})`);
  const rest = kinds.length - top;
  const lines = [`샌 적: ${shown.join(' · ')}${rest > 0 ? ` 외 ${rest}종` : ''}`];
  if (names.length > 1) {
    const nests = group<number>(leaks, (l) => l.nest);
    lines.push(`뚫린 길: ${nests.map((g) => `${names[g.key]} 둥지 -${g.amount}`).join(' · ')}`);
  }
  return lines;
}
