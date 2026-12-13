// 화면 배치 수치와 UI 색·글꼴(밝은 고딕 테마). Phaser 없이 값만 모아 둔다.
import { COLS, MAP_X, ROWS, TILE, TOP, type TowerKind } from '../config';

// 2026-12-13 도트 폐기: 픽셀 폰트(갈무리) 대신 둥근 고딕 시스템 글꼴. 굵게 써서 그림의 굵은 외곽선과 맞춘다
const FONT = '"Pretendard", "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif';
/** 글자 크기: 11(본문) · 14(제목) · 22(큰 제목) 세 단계 */
export function pf(size: number): { fontFamily: string; fontSize: string; fontStyle: string } {
  if (size >= 16) return { fontFamily: FONT, fontSize: '24px', fontStyle: 'bold' };
  if (size >= 14) return { fontFamily: FONT, fontSize: '15px', fontStyle: 'bold' };
  return { fontFamily: FONT, fontSize: '12px', fontStyle: 'bold' };
}
export const MAP_W = COLS * TILE;
export const MAP_H = ROWS * TILE;
export const MAP_BOTTOM = TOP + MAP_H;
export const RIGHT_X = MAP_X + MAP_W;

// UI 색(2026-12-13 카툰 그림에 맞춰 다시): 부드러운 남보라 판, 따뜻한 금빛 테두리, 크림색 글자
export const UI = {
  bg: 0x2c2644,
  panel: 0x3e3660,
  panel2: 0x544a80,
  inset: 0x2e2848,
  frameDark: 0x1c1630,
  bronze: 0xe0b45a,
  bronzeLight: 0xffd98a,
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
