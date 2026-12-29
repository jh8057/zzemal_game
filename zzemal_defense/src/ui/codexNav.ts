// 도감 칸 고르기(방향키). Phaser 없이 계산만 해서 GameScene의 도감 그리기와 키 입력이 함께 쓴다.
import { SOLDIERS, TOWERS, type Soldier, type TowerKind } from '../config';
import { codexEnemyOrder } from './infoText';

export type CodexKind = 'enemy' | 'tower';

/** 도감 한 줄에 놓는 칸 수. 병과는 9개까지 크게 3칸, 더 많으면 작게 5칸 */
export function codexCols(kind: CodexKind, n = codexCount(kind)): number {
  return kind === 'tower' && n <= 9 ? 3 : 5;
}

/** 병과에 속한 병사(도감에서 넘겨 본다) */
export function classMembers(kind: TowerKind): Soldier[] {
  return SOLDIERS.filter((s) => s.cls === kind);
}

/** 타워 도감 순서(config의 TOWERS 순서) */
export function codexTowerOrder(): TowerKind[] {
  return Object.keys(TOWERS) as TowerKind[];
}

/** 도감 칸 수 */
export function codexCount(kind: CodexKind): number {
  return kind === 'enemy' ? codexEnemyOrder().length : codexTowerOrder().length;
}

/** 방향키 한 번 뒤 고른 칸. 좌우는 끝에서 반대쪽으로 넘어가고, 위아래는 한 줄씩 움직이되 칸이 없으면 그대로 */
export function codexMove(kind: CodexKind, sel: number, key: string, n = codexCount(kind)): number {
  if (key === 'Home') return 0;
  if (key === 'End') return n - 1;
  const cols = codexCols(kind, n);
  if (key === 'ArrowLeft') return (sel - 1 + n) % n;
  if (key === 'ArrowRight') return (sel + 1) % n;
  if (key === 'ArrowUp') return sel - cols >= 0 ? sel - cols : sel;
  if (key === 'ArrowDown') return sel + cols < n ? sel + cols : sel;
  return sel;
}
