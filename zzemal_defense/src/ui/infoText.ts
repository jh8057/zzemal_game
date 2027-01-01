// 화면에 띄우는 설명 글(타워·적·지형). Phaser 없이 글만 만들어 GameScene의 창·도감·오른쪽 정보가 함께 쓴다.
import {
  BRIDGE_SLOW,
  COLS,
  ROWS,
  TOWERS,
  CRYSTAL_DAMAGE_BONUS,
  ENEMIES,
  enemyAppearances,
  HILL_RANGE_BONUS,
  ICE_FAST,
  PEDESTAL_DAMAGE_BONUS,
  PEDESTAL_RANGE_BONUS,
  SCORCH_DPS,
  SPRING_COOLDOWN,
  SWAMP_SLOW,
  WET_SECONDS,
  towerLevel,
  type EnemyKind,
  type TowerKind,
} from '../config';
import type { Point, Terrain } from '../logic/grid';
import { LANTERN, besideLantern, inLanternLight, lanternState } from '../logic/lanterns';
import type { BlockPreview, World } from '../logic/world';

const TERRAIN_INFO: Partial<Record<Terrain, string>> = {
  grass: '풀밭: 병사를 세울 수 있다.',
  flower: '꽃밭: 병사를 세울 수 있다.',
  hill: `언덕: 여기 선 병사는 사거리 +${HILL_RANGE_BONUS}.`,
  water: '강: 지을 수 없다. 다리를 건넌 적은 젖어서 서리술사에게 더 느려진다.',
  swamp: '늪: 지을 수 없다. 늪을 지나는 길에서는 적이 느려진다.',
  ice: '빙판: 지을 수 없다. 얼음길에서는 적이 미끄러져 빨라진다.',
  spring: `샘: 지을 수 없다. 바로 옆(대각선 포함) 병사는 ${Math.round((1 / SPRING_COOLDOWN - 1) * 100)}% 더 빨리 쏜다.`,
  pedestal: `받침돌: 여기 선 병사는 사거리 +${PEDESTAL_RANGE_BONUS}, 피해 +${Math.round(PEDESTAL_DAMAGE_BONUS * 100)}%.`,
  lava: '용암: 지을 수 없다.',
  crystal: `수정 밭: 여기 선 병사는 피해 +${Math.round(CRYSTAL_DAMAGE_BONUS * 100)}%.`,
  tree: '나무: 지을 수 없다.',
  rock: '바위: 지을 수 없다.',
  void: '절벽 아래: 지을 수 없다.',
};

const LANTERN_INFO = `옛 등불: 깨어난 뒤 ${LANTERN.window}라운드 안에 바로 옆 칸에서 병사가 ${LANTERN.hold}초 지키면 켜진다. 적이 옆에 있으면 멈춘다. 켜지면 ${LANTERN.radius}칸 안의 병사는 초마다 체력 ${LANTERN.heal * 100}%를 되찾고 적은 ${Math.round((1 - LANTERN.slow) * 100)}% 느려진다.`;

/** 단계 수치 한 줄(창·도감 공용) */
export function levelLine(kind: TowerKind, L: ReturnType<typeof towerLevel>): string {
  if (kind === 'drum') return `옆 병사 피해 +${Math.round(L.buff! * 100)}% · 범위 ${L.range}`;
  if (kind === 'poison') return `독 초당 ${L.dot} · ${L.dotTime}초 · 사거리 ${L.range}`;
  if (kind === 'shield') return `피해 ${L.damage} · 사거리 ${L.range} · 받는 피해 −${Math.round((L.guard ?? 0) * 100)}%${L.cover ? ` · 옆 병사 받는 피해 −${Math.round(L.cover * 100)}%` : ''}`;
  const extra = [L.shots ? `화살 ${L.shots}대` : '', L.chain ? `${L.chain}번 튐` : '', L.splash ? `폭발 ${L.splash}` : '', L.slow ? `감속 ${Math.round((1 - L.slow) * 100)}%` : '']
    .filter(Boolean)
    .join(' · ');
  return `피해 ${L.damage} · 사거리 ${L.range}${extra ? ` · ${extra}` : ''}`;
}

export function towerBlurb(kind: TowerKind): string {
  switch (kind) {
    case 'arrow':
      return '한 적을 빠르게 쏜다. 날개 달린 적도 맞힌다. 한 방이 약해 단단한 적에겐 약하다.';
    case 'frost':
      return '주변 적을 모두 느리게 한다. 날개 달린 적도 느려진다.';
    case 'oven':
      return '느리지만 넓고 세게 터진다. 단단한 적에게 강하다. 날개 달린 적은 못 맞힌다.';
    case 'drum':
      return '쏘지 않는다. 바로 옆 병사의 피해를 올린다(단단한 적을 뚫는다).';
    case 'vine':
      return '길 위에 선다. 지나는 적을 찌르고 느리게 한다. 둘레 한 칸을 지나는 적을 둘까지 붙잡는다. 땅속에 숨은 적도 찌른다. 날개 달린 적은 못 막는다.';
    case 'catapult':
      return '아주 멀리 넓게 친다. 2칸 안은 못 맞힌다. 단단한 적에게 강하다. 날개 달린 적은 못 맞힌다.';
    case 'storm':
      return '번개가 가까운 적에게 튄다(튈 때마다 조금 약해짐). 적이 뭉치는 곳에 좋다. 날개 달린 적도 맞힌다.';
    case 'poison':
      return '사거리 안 적에게 독을 건다. 독은 단단함(방어)을 무시한다. 적이 오래 머무는 곳에 좋다. 날개 달린 적은 못 맞힌다.';
    case 'shield':
      return '체력이 아주 높아 길을 오래 막는다. 둘레 한 칸을 지나는 적을 셋까지 붙잡아 넓은 길을 막는다. 공격은 약하다. 강화하면 받는 피해가 줄고, 영웅은 옆 병사도 지킨다. 날개 달린 적은 못 막는다.';
  }
}

/** 적 특성과 잘 듣는 병과 설명 */
export function enemyCounterInfo(kind: EnemyKind): string {
  const def = ENEMIES[kind];
  const lines: string[] = [];
  if (def.flying) lines.push(`날개: 궁수·서리술사·번개술사만 맞힌다.${def.boss ? ' 큰길을 따라 날지만 막거나 붙잡을 수 없다.' : ''}`);
  if (def.armor) lines.push(`단단함: 한 방마다 피해 ${def.armor} 감소. 화염술사·투석병·고수로 뚫거나, 방어를 무시하는 독술사를 쓴다.`);
  if (def.burrow) lines.push('땅속: 숨은 동안 덫꾼만 찌른다.');
  if (def.healAura) lines.push('치유: 주변 적을 회복시킨다. 한꺼번에 몰아쳐라.');
  if (def.split) lines.push('분열: 쓰러지면 작게 나뉜다. 범위 공격이 좋다.');
  if (!lines.length) lines.push('특별한 특성이 없다.');
  return lines.join('\n');
}

export function terrainInfo(w: World, h: Point): string {
  if (w.lanternAt(h)) return LANTERN_INFO;
  const ht = w.terrainAt(h);
  if (w.isPath(h)) {
    if (ht === 'swamp') return `늪길: 지나는 적이 ${Math.round((1 - SWAMP_SLOW) * 100)}% 느려진다.`;
    if (ht === 'scorch') return `불탄 길: 지나는 적이 초마다 ${SCORCH_DPS} 화상 피해를 입는다.`;
    if (ht === 'tunnel') return '동굴: 안을 지나는 적은 공격할 수 없다.';
    if (ht === 'ice') return `얼음길: 지나는 적이 ${Math.round((ICE_FAST - 1) * 100)}% 빨라진다.`;
    if (ht === 'water') return `다리: 좁아서 적이 ${Math.round((1 - BRIDGE_SLOW) * 100)}% 느려진다. 건넌 적은 ${WET_SECONDS}초 동안 젖어, 서리술사에게 더 꽁꽁 언다.`;
    return '옛길: 적도 병사도 지나갈 수 있는 흙길이다.';
  }
  if (ht === 'camp') return '진지: 우리가 지키는 곳.';
  if (ht === 'nest') return '둥지: 적이 나오는 곳.';
  return TERRAIN_INFO[ht] ?? '';
}

/** 몬스터 도감 순서: 처음 나오는 챕터 순, 같은 챕터면 일반 적 다음 보스 */
export function codexEnemyOrder(): { kind: EnemyKind; chapters: number[] }[] {
  return [...enemyAppearances().entries()]
    .map(([kind, chapters]) => ({ kind, chapters: [...chapters].sort((a, b) => a - b) }))
    .sort((a, b) => a.chapters[0] - b.chapters[0] || Number(ENEMIES[a.kind].boss) - Number(ENEMIES[b.kind].boss));
}

/**
 * 배치 미리보기 한 줄: 이 칸에 kind 타워를 지으면 받는 보너스와 닿는 길 칸 수.
 * 어디에 지을지(언덕·수정·받침돌·샘·북 옆, 길을 얼마나 덮는지) 고르는 판단을 돕는다.
 */
export function placementHints(w: World, kind: TowerKind, p: Point, soldier = ''): string[] {
  const out: string[] = [];
  const ground = w.terrainAt(p);
  if (ground === 'hill') out.push(`언덕 사거리 +${HILL_RANGE_BONUS}`);
  if (ground === 'pedestal') out.push(`받침돌 사거리 +${PEDESTAL_RANGE_BONUS}·피해 +${Math.round(PEDESTAL_DAMAGE_BONUS * 100)}%`);
  if (ground === 'crystal') out.push(`수정 피해 +${Math.round(CRYSTAL_DAMAGE_BONUS * 100)}%`);
  if (w.lanterns.some((l) => besideLantern(l, p) && !['lit', 'missed'].includes(lanternState(l, w.round)))) out.push('등불을 켤 수 있음');
  if (inLanternLight(w.lanterns, p)) out.push('등불빛 회복');
  if (kind !== 'drum' && w.nearSpring(p)) out.push('샘 옆 빨리 쏨');
  if (kind === 'drum') {
    const range = w.rangeAt(kind, 1, p, soldier);
    const n = w.towers.filter((t) => t.kind !== 'drum' && Math.hypot(t.x - p.x, t.y - p.y) <= range).length;
    out.push(n ? `옆 병사 ${n}명 강화` : '닿는 병사 없음');
    return out;
  }
  let buff = 0;
  for (const d of w.towers)
    if (d.kind === 'drum' && Math.hypot(d.x - p.x, d.y - p.y) <= w.towerRange(d)) buff = Math.max(buff, w.stats(d).buff ?? 0);
  if (buff > 0) out.push(`고수 피해 +${Math.round(buff * 100)}%`);
  out.push(`적 길 ${pathTilesInReach(w, kind, p, soldier)}칸에 닿음`);
  // 넓은 길 저지(2026-12-21): 둘레 한 칸을 지나는 적을 붙잡는 수
  out.push(`둘레 적 ${w.holdCap({ kind, level: 1 })}명 붙잡음`);
  // 열린 전장(27차): 지금 적이 오는 길 위에 서면 길을 막는다
  const block = blockHint(w.previewBlock(p));
  if (block) out.push(block);
  return out;
}

/** 이 칸에 세우면 적이 돌아가는지, 병사를 때려 뚫는지. 지금 적이 오는 길 위가 아니면 빈 글 */
export function blockHint({ turned, smashed, longer }: Pick<BlockPreview, 'turned' | 'smashed' | 'longer'>): string {
  const turn = longer > 0 ? `적이 ${longer}칸 돌아감` : '적이 옆으로 비켜 감';
  if (turned && smashed) return `길을 막음: 일부는 뚫고 ${turn}`;
  if (smashed) return '길을 막음: 적이 때려 뚫음';
  return turned ? `길을 막음: ${turn}` : '';
}

/** 이 칸의 1단계 kind 타워가 닿는, 지금 적이 오는 길 칸 수(칸 모양 범위면 그 모양, 아니면 칸 가운데가 사거리 안·최소 사거리 밖) */
export function pathTilesInReach(w: World, kind: TowerKind, p: Point, soldier = ''): number {
  const route = new Set(w.routeTiles().map((q) => `${q.x},${q.y}`));
  const onRoute = (q: Point) => route.has(`${q.x},${q.y}`);
  const shape = w.shapeOfTower({ kind, level: 1, x: p.x, y: p.y });
  if (shape) return shape.filter((q) => w.inBounds(q) && onRoute(q)).length;
  const range = w.rangeAt(kind, 1, p, soldier);
  const minR = TOWERS[kind].levels[0].minRange ?? 0;
  let n = 0;
  for (let y = 0; y < ROWS; y++)
    for (let x = 0; x < COLS; x++) {
      const d = Math.hypot(x - p.x, y - p.y);
      if (d <= range && d >= minR && onRoute({ x, y })) n++;
    }
  return n;
}
