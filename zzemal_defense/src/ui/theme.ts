// 화면 배치 수치와 UI 색·글꼴(밝은 고딕 테마). Phaser 없이 값만 모아 둔다.
import { COLS, MAP_X, ROWS, TILE, TOP, type TowerKind } from '../config';

// 2026-12-13 도트 폐기: 픽셀 폰트(갈무리) 대신 둥근 고딕 시스템 글꼴. 굵게 써서 그림의 굵은 외곽선과 맞춘다
const FONT = '"Pretendard", "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif';
// 2026-12-13 잉크 고딕: 제목은 명조(붓글씨 같은 무게), 본문은 작은 글씨가 잘 읽히도록 고딕 유지
const SERIF = '"Nanum Myeongjo", "AppleMyungjo", "Batang", "Noto Serif KR", serif';
/** 글자 크기: 11(본문) · 14(제목) · 22(큰 제목) 세 단계 */
export function pf(size: number): { fontFamily: string; fontSize: string; fontStyle: string } {
  if (size >= 16) return { fontFamily: SERIF, fontSize: '25px', fontStyle: 'bold' };
  if (size >= 14) return { fontFamily: SERIF, fontSize: '16px', fontStyle: 'bold' };
  return { fontFamily: FONT, fontSize: '12px', fontStyle: 'bold' };
}
export const MAP_W = COLS * TILE;
export const MAP_H = ROWS * TILE;
export const MAP_BOTTOM = TOP + MAP_H;
export const RIGHT_X = MAP_X + MAP_W;

// UI 색(2026-12-13 그림 방향 8차 잉크 고딕): 먹빛 판, 바랜 청동 테두리, 양피지색 글자, 검붉은 경고
export const UI = {
  bg: 0x15100d,
  panel: 0x241b15,
  panel2: 0x3a2b1f,
  inset: 0x1a1310,
  frameDark: 0x070504,
  bronze: 0x7a5e36,
  bronzeLight: 0xb8935a,
  blood: 0x6e1c16,
  bloodLight: 0xa8382a,
  gold: 0xc8a040,
  bone: '#e8dcc0',
  dim: '#bcae96',
  faint: '#857563',
  goldText: '#d8b870',
  red: '#e0705a',
  green: '#a2bc72',
};
/** 병과별 색(카드 창). 빛바랜 안료 */
export const GLASS: Record<TowerKind, number> = {
  arrow: 0x7a3a2e,
  frost: 0x3a5478,
  oven: 0x8a5a2a,
  drum: 0x56386e,
  vine: 0x3a5e36,
  catapult: 0x4a4e58,
  storm: 0x8a7630,
  poison: 0x4a6a2e,
  shield: 0x6a4a3a,
};

/** 타워 놓을 칸 미리보기 색 */
export const PLACE = { ok: 0x8ab05a, bad: 0xb8502e };
