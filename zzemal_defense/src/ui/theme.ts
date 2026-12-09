// 화면 배치 수치와 UI 색·글꼴(밝은 고딕 테마). Phaser 없이 값만 모아 둔다.
import { COLS, MAP_X, ROWS, TILE, TOP, type TowerKind } from '../config';

const FALLBACK = '"Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif';
const FONT = `"Galmuri11", ${FALLBACK}`;
/** 갈무리 픽셀 폰트는 제 크기(11·14px)나 그 두 배에서 또렷하다. 원하는 크기를 가까운 크기로 맞춘다 */
export function pf(size: number): { fontFamily: string; fontSize: string } {
  if (size >= 16) return { fontFamily: FONT, fontSize: '22px' };
  if (size >= 14) return { fontFamily: `"Galmuri14", ${FALLBACK}`, fontSize: '14px' };
  return { fontFamily: FONT, fontSize: '11px' };
}
export const MAP_W = COLS * TILE;
export const MAP_H = ROWS * TILE;
export const MAP_BOTTOM = TOP + MAP_H;
export const RIGHT_X = MAP_X + MAP_W;

// 밝은 고딕 UI 색: 보랏빛 석재 판, 금 테두리, 상아색 글자, 스테인드글라스 보석색 강조(그림 방향 3차)
export const UI = {
  bg: 0x2a2540,
  panel: 0x3a3456,
  panel2: 0x4a4370,
  inset: 0x2a2542,
  frameDark: 0x15111f,
  bronze: 0xc49a3e,
  bronzeLight: 0xf2d27a,
  blood: 0xb02a48,
  bloodLight: 0xe8506a,
  gold: 0xffd54a,
  bone: '#f6eedb',
  dim: '#cfc4e2',
  faint: '#8f86ab',
  goldText: '#ffd96e',
  red: '#ff7a8a',
  green: '#a8e88a',
};
/** 타워별 스테인드글라스 색(카드 창) */
export const GLASS: Record<TowerKind, number> = {
  arrow: 0xc2304a,
  frost: 0x2f6fd8,
  oven: 0xd8862a,
  drum: 0x8a3ac8,
  vine: 0x2f9a4a,
  catapult: 0x5a6a8a,
  storm: 0xd8b42a,
  poison: 0x5aa83a,
};

/** 타워 놓을 칸 미리보기 색 */
export const PLACE = { ok: 0x6cc26c, bad: 0xe76f51 };
