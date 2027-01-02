// 등불 지키기(D-06, 사용자 아이디어 "맵 중간중간 몇 초씩 지켜야 되는 등불"): 꺼진 등불 옆에서 병사가 버티면 불이 켜진다.
// 규칙과 수치는 AI 가안이다. 자리와 라운드는 챕터 데이터(Chapter.lanterns)에 적혀 있고 무작위는 없다.
import type { Point } from './grid';

export const LANTERN = {
  /** 켜질 때까지 곁에서 지켜야 하는 전투 시간(초) */
  hold: 6,
  /** 깨어난 등불을 켤 수 있는 라운드 수(깨어난 라운드 포함) */
  window: 2,
  /** 켜진 등불빛이 닿는 거리(칸) */
  radius: 2,
  /** 빛 안의 병사가 초마다 되찾는 체력(최대 체력 비율) */
  heal: 0.02,
  /** 빛 안의 적 빠르기 배율 */
  slow: 0.8,
};

export interface LanternSpot extends Point {
  /** 이 라운드가 시작되면 깨어난다 */
  round: number;
}

export interface Lantern extends LanternSpot {
  /** 지금까지 지킨 시간(초) */
  charge: number;
  lit: boolean;
}

/** asleep 아직 잠듦 · next 다음 라운드에 깨어남 · open 지금 켤 수 있음 · lit 켜짐 · missed 이번 판에는 끝내 못 켬 */
export type LanternState = 'asleep' | 'next' | 'open' | 'lit' | 'missed';

/** open일 때 지금 무엇이 일어나나: burning 불이 차오름 · blocked 적이 옆에 있어 멈춤 · empty 지키는 병사가 없음 */
export type LanternWatch = 'burning' | 'blocked' | 'empty';

export const makeLanterns = (spots: LanternSpot[] = []): Lantern[] => spots.map((s) => ({ ...s, charge: 0, lit: false }));

/** round: 지금까지 시작한 라운드 수 */
export function lanternState(l: Lantern, round: number): LanternState {
  if (l.lit) return 'lit';
  if (round < l.round - 1) return 'asleep';
  if (round < l.round) return 'next';
  return round < l.round + LANTERN.window ? 'open' : 'missed';
}

/** 바로 옆 칸(대각선 포함)인지 */
export const besideLantern = (l: Point, p: Point): boolean => Math.max(Math.abs(l.x - p.x), Math.abs(l.y - p.y)) <= 1;

/** 병사와 적이 선 칸으로 지금 상태를 본다 */
export function lanternWatch(l: Point, soldiers: Point[], enemies: Point[]): LanternWatch {
  if (!soldiers.some((s) => besideLantern(l, s))) return 'empty';
  return enemies.some((e) => besideLantern(l, e)) ? 'blocked' : 'burning';
}

/** 칸 좌표 p(병사 칸, 또는 적의 실수 좌표 − 0.5)가 켜진 등불빛 안인지 */
export const inLanternLight = (lanterns: Lantern[], p: Point): boolean =>
  lanterns.some((l) => l.lit && Math.hypot(l.x - p.x, l.y - p.y) <= LANTERN.radius);
