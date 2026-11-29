// 1챕터 픽셀 아트 스프라이트. 모두 코드로 직접 그린다(AI 제작, 외부 에셋 없음).
// 화면에서는 3배로 키워 쓴다(16픽셀 = 한 칸 48화면픽셀).
import { Pix, parseColor, hex, shade, type RGB } from './pix';

const mixHex = (a: string, b: string, t: number): string => {
  const pa = parseColor(a)!.rgb;
  const pb = parseColor(b)!.rgb;
  return hex(pa.map((v, i) => v + (pb[i] - v) * t) as RGB);
};

export const PX_SCALE = 3;

// 공용 색
const OUT = '#1c1428'; // 진한 테두리(고딕 스테인드글라스의 납선 느낌)
const SHADOW = 'rgba(30, 20, 50, 0.3)';
const STONE = '#b4aec2';
const STONE_D = '#7d7690';
const STONE_L = '#dcd6e6';
const WOOD = '#a0683a';
const WOOD_D = '#74482a';
const WOOD_L = '#c88a52';
const GOLD = '#ffd54a';
const GOLD_D = '#c4902a';

const shadow = (p: Pix, cx: number, cy: number, rx: number, ry: number) => p.under((t) => t.ellipse(cx, cy, rx, ry, SHADOW));

// ---------- 지형 장식 ----------

export type TreeTheme = 'forest' | 'swamp' | 'snow' | 'autumn' | 'night' | 'meadow' | 'sea' | 'ruins' | 'volcano' | 'sky';

export function tree(variant: number, theme: TreeTheme = 'forest'): Pix {
  const p = new Pix(16, 18);
  p.rect(7, 11, 2, 5, '#6a4426').set(8, 12, '#8a5c34').set(8, 14, '#8a5c34');
  if (theme === 'snow') {
    // 눈 쌓인 침엽수
    p.tri(2, 13, 8, 4, 14, 13, '#2f6a4a').tri(3.5, 9, 8, 1, 12.5, 9, '#3f8a5a');
    p.tri(5, 6, 8, 1, 11, 6, '#f4f8fc').tri(3, 12.5, 6, 10, 9, 12.5, '#f4f8fc');
    p.set(11, 8, '#f4f8fc');
    p.outline(OUT);
    shadow(p, 8, 16.2, 5.5, 1.6);
    return p;
  }
  if (theme === 'sea') {
    // 야자수: 휜 줄기와 늘어진 잎
    p.rect(7, 7, 2, 9, '#8a6a3a').set(8, 9, '#a8844a').set(7, 12, '#a8844a');
    p.tri(8, 6, 1, 9, 4, 5, '#3f9a4a').tri(8, 6, 15, 9, 12, 5, '#3f9a4a').tri(8, 6, 5, 1, 11, 1, '#5cbf5a');
    p.tri(8, 6, 2, 4, 6, 3, '#5cbf5a').tri(8, 6, 14, 4, 10, 3, '#5cbf5a');
    p.disc(7.5, 7, 1, '#6a4a2a').disc(9, 7.4, 1, '#6a4a2a'); // 열매
    p.outline(OUT);
    shadow(p, 8, 16.2, 5, 1.4);
    return p;
  }
  if (theme === 'volcano') {
    // 불에 그을린 마른 나무
    p.rect(7, 5, 2, 11, '#3a2a26').rect(4, 7, 3, 1, '#3a2a26').rect(3, 5, 1, 2, '#3a2a26').rect(9, 8, 3, 1, '#3a2a26').rect(12, 6, 1, 2, '#3a2a26');
    p.set(8, 6, '#5a4038').set(7, 10, '#5a4038').set(5, 7, '#ff8a3a').set(11, 8, '#ff8a3a');
    p.outline(OUT);
    shadow(p, 8, 16.2, 4, 1.2);
    return p;
  }
  const col =
    theme === 'sky'
      ? ['#e888b0', '#f6b4cc', '#fff0f4', '#e898b8'] // 구름 위 분홍 꽃나무
      : theme === 'ruins'
        ? ['#3e5a3a', '#557a4a', '#86a86a', '#46663e']
        : theme === 'autumn'
      ? ['#b4482a', '#e07a3a', '#ffc35a', '#c45a30']
      : theme === 'swamp'
        ? ['#2a6a2e', '#3f8a3a', '#7ab85a', '#2f7030']
        : theme === 'night'
          ? ['#244e5e', '#33707e', '#62acb6', '#2a5a66']
          : theme === 'meadow'
            ? ['#3f9a3a', '#5cc04a', '#a8e86a', '#48a840']
            : ['#2e7a3a', '#46a248', '#86d064', '#358a3e'];
  const big = variant % 2 === 0;
  p.disc(8, 7, big ? 6.6 : 5.8, col[0]);
  if (variant === 2) p.disc(4.5, 9, 3, col[0]).disc(11.5, 9.5, 3, col[0]);
  p.disc(7.2, 6.2, big ? 5.2 : 4.5, col[1]);
  p.disc(6, 4.6, 2.2, col[2]);
  p.set(9, 9, col[3]).set(11, 6, col[3]).set(5, 8, col[3]).set(7, 3, col[2]);
  if (theme === 'swamp') p.rect(3, 9, 1, 4, col[1]).rect(12, 9, 1, 5, col[1]); // 늘어진 가지
  if (theme === 'night') p.set(10, 5, '#fff4a8').set(4, 8, '#fff4a8'); // 반딧불
  if (theme === 'meadow') p.set(10, 5, '#ffb4c8').set(5, 7, '#ffb4c8').set(8, 9, '#ffffff'); // 봄꽃
  p.outline(OUT);
  shadow(p, 8, 16.2, 5.5, 1.6);
  return p;
}

export function rock(variant: number): Pix {
  const p = new Pix(16, 16);
  p.ellipse(8, 10.5, 6.2, 4.2, '#7d7690');
  p.ellipse(7.6, 9.6, 5.6, 3.7, '#a9a2bb');
  p.ellipse(6.4, 8.6, 2.6, 1.6, '#d6d0e2');
  if (variant % 2) p.disc(12.5, 12.5, 1.8, '#a9a2bb');
  p.set(9, 11, '#8d86a2').set(10, 10, '#8d86a2').set(5, 11, '#5fa848').set(6, 11, '#5fa848');
  p.outline(OUT);
  shadow(p, 8, 14.6, 6.5, 1.4);
  return p;
}

export function tent(): Pix {
  const p = new Pix(16, 16);
  p.tri(0.5, 14.5, 8, 1, 15.5, 14.5, '#a3243b');
  p.tri(3, 14.5, 8, 3.5, 13, 14.5, '#d8455a');
  for (let x = 4; x < 13; x += 3) p.rect(x, 9, 1, 6, '#ffd54a'); // 금색 줄무늬
  p.tri(5.6, 14.5, 8, 8.5, 10.4, 14.5, '#3a1a3a');
  p.rect(8, 0, 1, 3, '#5a3a22');
  p.rect(9, 0, 3, 2, GOLD);
  p.set(8, 12, '#ffb04a');
  p.outline(OUT);
  shadow(p, 8, 15, 7, 1.2);
  return p;
}

export function nest(): Pix {
  const p = new Pix(16, 16);
  p.ellipse(8, 10, 7.4, 4.8, '#6b4a3a');
  p.ellipse(8, 10.6, 5.4, 3.2, '#1b1220');
  p.ellipse(8, 11.4, 3.6, 1.8, '#0e0a12');
  // 가시 덤불
  p.set(1, 9, '#4a3328').set(2, 7, '#4a3328').set(14, 8, '#4a3328').set(13, 6, '#4a3328').set(4, 6, '#4a3328');
  p.set(5, 13, '#8a6a52').set(11, 13, '#8a6a52');
  p.outline(OUT);
  return p;
}

/** 수정 밭: 칸 네 귀퉁이에 수정 조각, 가운데는 은은한 빛(타워가 가운데 선다) */
export function crystalPatch(): Pix {
  const p = new Pix(16, 16);
  const shard = (cx: number, cy: number, h: number, c: string) => {
    p.tri(cx - 1.6, cy, cx, cy - h, cx + 1.6, cy, c);
    p.set(Math.floor(cx) - 1, Math.floor(cy - h / 2), '#ffffff');
  };
  shard(3, 6.5, 4.5, '#4fd0ec');
  shard(13, 7, 5, '#b57cf0');
  shard(3.5, 15, 4, '#b57cf0');
  shard(12.5, 15, 3.5, '#4fd0ec');
  p.outline(OUT);
  p.under((t) => t.ellipse(8, 9.5, 7, 5.5, 'rgba(190, 236, 255, 0.4)'));
  return p;
}

/** 샘: 돌로 두른 맑은 웅덩이 */
export function springPool(): Pix {
  const p = new Pix(16, 16);
  p.ellipse(8, 9.8, 6.8, 4.8, '#8a7656');
  p.ellipse(8, 9, 6.8, 4.6, '#c2ab84');
  p.ellipse(8, 8.8, 5.2, 3.4, '#6fc9ee');
  p.ellipse(8.4, 9.4, 3.4, 2, '#3fa4d8');
  p.set(6, 7, '#ffffff').set(7, 7, '#e8f8ff').set(10, 10, '#ffffff');
  p.set(2, 9, '#a89070').set(13, 11, '#a89070').set(9, 13, '#a89070');
  p.outline(OUT);
  shadow(p, 8, 14.2, 6.5, 1.2);
  return p;
}

// ---------- 타워 ----------

/** 단계 표시: 바닥 금색 점 */
function pips(p: Pix, lv: number, y: number): void {
  const x0 = 8 - lv;
  for (let k = 0; k < lv; k++) {
    p.set(x0 + k * 2, y, GOLD);
    p.set(x0 + k * 2 + 1, y, GOLD_D);
  }
}

export function arrowTower(lv: number): Pix {
  const p = new Pix(16, 22);
  // 돌 받침
  p.rect(3, 17, 10, 3, STONE).rect(3, 19, 10, 1, STONE_D).set(5, 17, STONE_L).set(10, 18, STONE_L);
  // 몸통
  const body = lv >= 3 ? '#7a6a5c' : WOOD;
  const bodyD = lv >= 3 ? '#54483e' : WOOD_D;
  p.rect(4, 9, 8, 8, body);
  for (let x = 5; x < 12; x += 2) p.rect(x, 9, 1, 8, bodyD);
  p.rect(4, 9, 1, 8, lv >= 3 ? '#9a8a7a' : WOOD_L);
  if (lv >= 3) p.rect(4, 15, 8, 1, GOLD_D);
  // 지붕
  // 고딕 첨탑: 가파른 지붕 + 금 꼭지(단계마다 진홍 → 청람 → 자수정)
  const roof = lv === 1 ? '#c2304a' : lv === 2 ? '#2f5fd0' : '#7a3ac8';
  const roofL = lv === 1 ? '#ee5a6e' : lv === 2 ? '#5a8cf0' : '#a86af0';
  p.tri(2.5, 10, 8, 0.5, 13.5, 10, roof);
  p.tri(5, 9.2, 8, 2.5, 8.4, 9.2, roofL);
  p.set(8, 0, GOLD);
  if (lv >= 2) p.rect(3, 9, 10, 1, GOLD);
  if (lv >= 3) p.set(4, 7, GOLD).set(11, 7, GOLD);
  // 뾰족 아치 창
  p.rect(7, 12, 2, 3, '#2a1a3a').set(7, 11, '#2a1a3a').set(8, 11, '#2a1a3a');
  p.set(7, 11, '#ffd54a');
  p.outline(OUT);
  pips(p, lv, 21);
  return p;
}

/** 영웅 아처 타워(4단계): 흰 돌 탑, 금 지붕과 깃발, 발코니에 초록 두건 영웅 궁수 */
export function heroArcherTower(): Pix {
  const p = new Pix(18, 26);
  // 넓은 돌 받침
  p.rect(2, 21, 14, 3, STONE).rect(2, 23, 14, 1, STONE_D).set(4, 21, STONE_L).set(12, 22, STONE_L);
  // 흰 돌 몸통과 금 띠
  p.rect(4, 12, 10, 9, '#e8e2f0');
  for (let y = 14; y < 21; y += 3) p.rect(4, y, 10, 1, '#b4aec2');
  p.rect(4, 12, 1, 9, '#ffffff').rect(4, 19, 10, 1, GOLD_D);
  p.rect(8, 15, 2, 4, '#2a1a3a').set(8, 14, '#2a1a3a').set(9, 14, '#2a1a3a').set(8, 15, GOLD);
  // 발코니(금 난간)
  p.rect(2, 11, 14, 2, GOLD).rect(2, 12, 14, 1, GOLD_D);
  // 영웅 궁수: 초록 두건과 망토, 활
  p.rect(7, 6, 4, 5, '#2f8a4a').rect(6, 8, 1, 3, '#246a3a');
  p.disc(9, 5, 1.8, '#f2c9a0');
  p.tri(6.6, 5, 9, 1.5, 11.4, 5, '#2f8a4a');
  p.set(10, 5, '#1c1428');
  // 활과 시위
  p.rect(13, 3, 1, 8, '#8a5a2a').set(12, 2, '#8a5a2a').set(12, 11, '#8a5a2a');
  p.rect(12, 3, 1, 8, '#f6eedb');
  p.rect(11, 7, 2, 1, '#f2c9a0');
  // 금 지붕 기둥과 깃발
  p.rect(3, 4, 1, 7, GOLD_D).rect(14, 4, 1, 7, GOLD_D);
  p.rect(3, 0, 1, 4, '#5a3a22').rect(4, 0, 4, 2, '#c2304a').set(4, 2, '#c2304a').set(5, 1, GOLD);
  p.outline(OUT);
  shadow(p, 9, 24.4, 7, 1.2);
  pips(p, 4, 25); // 영웅 표시: 금 점 네 개
  return p;
}

export function frostTower(lv: number): Pix {
  const p = new Pix(16, 22);
  p.rect(4, 17, 8, 3, STONE).rect(4, 19, 8, 1, STONE_D).set(6, 17, STONE_L);
  p.rect(6, 9, 4, 8, '#e3eef8').rect(9, 9, 1, 8, '#a9c2d8').rect(6, 9, 1, 8, '#ffffff');
  p.rect(5, 8, 6, 2, '#a9c2d8');
  const orb = lv === 1 ? '#6cc6f2' : lv === 2 ? '#3d9be6' : '#8a7cf2';
  const orbL = lv === 1 ? '#b8ecff' : lv === 2 ? '#8cd0ff' : '#c9bfff';
  const r = 3 + (lv - 1) * 0.6;
  p.disc(8, 5, r, orb);
  p.disc(7.2, 4.2, r * 0.45, orbL);
  if (lv >= 3) p.set(3, 3, '#ffffff').set(13, 2, '#ffffff').set(12, 8, '#ffffff');
  p.outline(OUT);
  pips(p, lv, 21);
  return p;
}

export function raft(): Pix {
  const p = new Pix(16, 7);
  p.rect(1, 1, 14, 4, '#9c6236');
  for (let x = 3; x < 15; x += 3) p.rect(x, 1, 1, 4, '#6b4426');
  p.rect(1, 1, 14, 1, '#c08049');
  p.outline(OUT);
  return p;
}

export function ovenTower(lv: number): Pix {
  const p = new Pix(16, 22);
  p.rect(2, 17, 12, 3, STONE).rect(2, 19, 12, 1, STONE_D);
  const body = lv === 1 ? '#7a3a26' : lv === 2 ? '#6a2e1e' : '#4e2418';
  p.ellipse(8, 13, 6, 5, body).rect(2, 13, 12, 4, body);
  p.ellipse(8, 14.5, 3, 2.4, '#e07a2a').ellipse(8, 15, 1.8, 1.4, '#ffd77a');
  p.rect(10, 4, 3, 6, STONE_D).rect(10, 4, 3, 1, STONE_L);
  if (lv >= 2) p.set(11, 2, '#8a8580').set(12, 1, '#8a8580');
  if (lv >= 3) p.rect(2, 12, 12, 1, GOLD_D);
  p.outline(OUT);
  pips(p, lv, 21);
  return p;
}

export function drumTower(lv: number): Pix {
  const p = new Pix(16, 22);
  p.rect(3, 18, 10, 2, STONE_D);
  p.rect(3, 10, 10, 8, lv === 3 ? '#6a2a2a' : '#5a3a26');
  for (let x = 4; x < 13; x += 3) p.rect(x, 11, 1, 6, GOLD_D);
  p.ellipse(8, 10, 5, 1.8, lv === 1 ? '#c9b28a' : lv === 2 ? '#d9c39a' : '#e6d6b0');
  p.rect(11, 3, 1, 6, '#3a2616').rect(4, 4, 1, 5, '#3a2616');
  p.disc(11.5, 3, 1.3, '#a08060').disc(4.5, 4, 1.3, '#a08060');
  p.outline(OUT);
  pips(p, lv, 21);
  return p;
}

export function vineTower(lv: number): Pix {
  const p = new Pix(16, 22);
  const g = lv === 3 ? '#23422a' : '#2f5530';
  p.ellipse(8, 15, 6.5, 4.5, g);
  p.ellipse(8, 15, 3.5, 2, '#1a1410');
  for (const [x, y] of [[2, 13], [13, 13], [4, 11], [11, 11], [8, 10], [3, 17], [12, 17]] as const) p.set(x, y, '#8a6a4a').set(x, y - 1, '#c9b28a');
  p.disc(11, 11.5, 1.5 + lv * 0.3, '#9a3a4a');
  p.outline(OUT);
  pips(p, lv, 21);
  return p;
}

export function catapultTower(lv: number): Pix {
  const p = new Pix(16, 22);
  p.rect(2, 15, 12, 3, WOOD_D).rect(2, 15, 12, 1, WOOD_L);
  p.disc(4, 18.5, 1.8, '#2a1d17').disc(12, 18.5, 1.8, '#2a1d17');
  p.tri(5, 15, 8, 8, 11, 15, WOOD);
  p.rect(7, 4, 1, 1, WOOD_D);
  for (let i = 0; i < 7; i++) p.set(8 + i, 9 - i, lv >= 2 ? WOOD_D : WOOD);
  p.disc(14, 2.5, 1.8, lv === 3 ? '#7a6a9a' : STONE);
  p.outline(OUT);
  pips(p, lv, 21);
  return p;
}

// ---------- 화면 아이콘 ----------

export function iconHeart(): Pix {
  const p = new Pix(9, 8);
  p.disc(2.5, 2.5, 2.4, '#a8322d').disc(6.5, 2.5, 2.4, '#a8322d').tri(0.3, 3, 4.5, 7.8, 8.7, 3, '#a8322d');
  p.set(2, 1, '#e06a5a');
  return p.outline(OUT);
}

export function iconCoin(): Pix {
  const p = new Pix(8, 8);
  p.disc(4, 4, 3.6, '#d9b45a').disc(4, 4, 2.2, '#8f6a2a').rect(3, 2, 2, 4, '#d9b45a');
  return p.outline(OUT);
}

export function iconSkull(): Pix {
  const p = new Pix(9, 9);
  p.disc(4.5, 4, 3.8, '#d8cbb0').rect(2, 6, 5, 2, '#d8cbb0');
  p.rect(2, 3, 2, 2, '#0b0807').rect(5, 3, 2, 2, '#0b0807').set(4, 6, '#0b0807');
  return p.outline(OUT);
}

export function iconFlag(): Pix {
  const p = new Pix(8, 9);
  p.rect(1, 0, 1, 9, '#8a6a4a').rect(2, 1, 5, 4, '#8e2424').rect(2, 1, 5, 1, '#b23a32');
  return p.outline(OUT);
}

export function iconLock(): Pix {
  const p = new Pix(9, 10);
  p.rect(2, 1, 1, 4, '#77746f').rect(6, 1, 1, 4, '#77746f').rect(3, 0, 3, 1, '#77746f');
  p.rect(1, 4, 7, 5, '#8f6a2a').set(4, 6, '#0b0807').set(4, 7, '#0b0807');
  return p.outline(OUT);
}

// ---------- 적 (4프레임, 성격이 보이게) ----------
// 모두 오른쪽을 보고 그린다(왼쪽으로 가면 화면에서 뒤집는다). 프레임 0~3.

/** 버섯 도깨비: 성난 눈썹과 송곳니, 깡충깡충 뛴다(0 찌그러짐 → 1 보통 → 2 늘어남(공중) → 3 보통) */
export function mushroom(frame: number): Pix {
  const p = new Pix(16, 18);
  const sq = [1, 0, -1, 0][frame]; // +1 납작, -1 길쭉
  const top = 2 + sq;
  const capRy = 4.2 - sq * 0.4;
  const capRx = 6.8 + sq * 0.6;
  const stemTop = 9 + sq;
  const stemH = 5 - sq;
  p.rect(5, stemTop, 6, stemH, '#f6e7d2').rect(10, stemTop, 1, stemH, '#d9c3a5');
  // 얼굴: 성난 눈썹 · 눈 · 송곳니
  p.set(6, stemTop, '#1c1428').set(9, stemTop, '#1c1428');
  p.set(6, stemTop + 1, '#1c1428').set(9, stemTop + 1, '#1c1428');
  p.set(7, stemTop + 3, '#1c1428').set(8, stemTop + 3, '#ffffff'); // 입과 송곳니
  p.ellipse(8, top + 4.5, capRx, capRy, '#d83a3a');
  p.ellipse(7, top + 3.6, capRx - 2.3, capRy - 1.6, '#f25a4e');
  p.set(4, top + 3, '#ffffff').set(5, top + 3, '#ffffff').set(9, top + 1, '#ffffff').set(11, top + 4, '#ffffff').set(12, top + 4, '#ffffff').set(7, top + 5, '#ffffff');
  // 눈썹(갓 아래로 비스듬히)
  p.set(5, stemTop - 1, '#5a1a1a').set(6, stemTop - 1, '#5a1a1a').set(10, stemTop - 1, '#5a1a1a').set(9, stemTop - 1, '#5a1a1a');
  const footY = stemTop + stemH;
  if (frame === 2) p.rect(5, footY, 2, 1, '#8a6a52').rect(9, footY, 2, 1, '#8a6a52');
  else p.rect(4, footY, 3, 1, '#8a6a52').rect(9, footY, 3, 1, '#8a6a52');
  p.outline(OUT);
  if (frame !== 2) shadow(p, 8, 17, 5, 1);
  return p;
}

/** 챕터 전령: 챕터마다 그 땅에 어울리는 꼬마가 달려와 적이 온다고 알린다(컨셉 방향 18차).
 *  모두 큰 머리·큰 눈(반짝이)·볼터치의 2등신 꼬마. 정면을 보고 통통 뛴다. */
export const HERALDS: Record<number, string> = {
  1: '도토리 숲 꼬마',
  2: '개구리 우비 꼬마 수도사',
  3: '털모자 꼬마 파수꾼',
  4: '안전모 꼬마 광부',
  5: '별 고깔 꼬마 별지기',
  6: '꽃 화관 꼬마 순례자',
  7: '세일러 꼬마 등대지기',
  8: '깃털 투구 꼬마 견습 기사',
  9: '고글 꼬마 대장장이',
  10: '구름 꼬마 천사',
};

interface HeraldLook {
  body: string;
  bodyD: string;
  hair: string;
  skin?: string;
}
const LOOKS: Record<number, HeraldLook> = {
  1: { body: '#e8913e', bodyD: '#b8612a', hair: '#8a5a2a' },
  2: { body: '#5fb24a', bodyD: '#3e8a34', hair: '#5fb24a' },
  3: { body: '#d8455a', bodyD: '#a3243b', hair: '#8a5a2a' },
  4: { body: '#4f7ab4', bodyD: '#34558a', hair: '#3a2a22' },
  5: { body: '#6a4ab4', bodyD: '#4a3088', hair: '#f2d27a' },
  6: { body: '#fff4f8', bodyD: '#f2c4d4', hair: '#f6c86a' },
  7: { body: '#ffffff', bodyD: '#2f4f9a', hair: '#e8913e' },
  8: { body: '#3a6ad8', bodyD: '#24489a', hair: '#8a5a2a' },
  9: { body: '#9a6a42', bodyD: '#6e4a28', hair: '#e8572f' },
  10: { body: '#bfe6f6', bodyD: '#8ac4e4', hair: '#fff8e0' },
};

export function herald(id: number, frame: number): Pix {
  const L = LOOKS[id] ?? LOOKS[1];
  const skin = L.skin ?? '#ffe2cc';
  const p = new Pix(16, 19);
  const hop = [0, -1, -2, -1][frame]; // 통통 뛴다
  const oy = 1 + hop;
  // 발(번갈아 든다)
  const lf = frame === 1 ? -1 : 0;
  const rf = frame === 3 ? -1 : 0;
  p.ellipse(6, 16.4 + oy + lf, 1.6, 1, '#5a3a2a').ellipse(10, 16.4 + oy + rf, 1.6, 1, '#5a3a2a');
  // 통통한 몸
  p.ellipse(8, 13.6 + oy, 3.4, 2.6, L.body);
  p.rect(5, 14 + oy, 6, 1, L.bodyD);
  // 짧은 팔(흔든다)
  const wave = frame % 2 ? -1 : 0;
  p.disc(4.4, 12.6 + oy + wave, 1.1, skin).disc(11.6, 12.6 + oy - wave, 1.1, skin);
  // 큰 둥근 머리(살짝 옆으로 넓게)
  p.ellipse(8, 7.6 + oy, 5.7, 5.1, skin);
  // 앞머리
  p.ellipse(8, 3.6 + oy, 4.8, 2.2, L.hair);
  p.set(4, 5 + oy, L.hair).set(11, 5 + oy, L.hair).set(7, 5 + oy, L.hair);
  // 큰 눈(2×3) + 위쪽 반짝이, 볼터치, 작은 웃는 입
  const eye = '#2a1e2e';
  for (const ex of [5, 10]) {
    p.rect(ex, 7 + oy, 2, 3, eye);
    p.set(ex, 7 + oy, '#ffffff');
    p.set(ex + 1, 9 + oy, '#5a4a7a');
  }
  p.ellipse(4.2, 10.4 + oy, 1.1, 0.6, '#ff9aaa').ellipse(11.8, 10.4 + oy, 1.1, 0.6, '#ff9aaa');
  p.set(7.5, 10.6 + oy, '#c0505a');
  p.set(8.5, 10.6 + oy, '#c0505a');

  // 챕터마다 다른 모자·소품
  const y = oy;
  switch (id) {
    case 1: // 도토리 모자
      p.ellipse(8, 2.6 + y, 5.4, 2.6, '#8a5a2a').ellipse(8, 2.2 + y, 4.6, 1.8, '#a8743e');
      for (let x = 4; x <= 12; x += 2) p.set(x, 2 + y, '#6e4a28');
      p.rect(7.5, -0.2 + y, 1, 1.4, '#5a3a22');
      p.ellipse(10.5, 0.4 + y, 1.4, 0.7, '#5fb24a');
      break;
    case 2: // 개구리 우비 후드
      p.ellipse(8, 3.6 + y, 5.8, 3, '#5fb24a').rect(2.4, 4 + y, 1.4, 6, '#5fb24a').rect(12.2, 4 + y, 1.4, 6, '#5fb24a');
      p.disc(4.8, 1.2 + y, 1.6, '#5fb24a').disc(11.2, 1.2 + y, 1.6, '#5fb24a');
      p.disc(4.8, 1 + y, 0.9, '#ffffff').disc(11.2, 1 + y, 0.9, '#ffffff');
      p.set(4.8, 1 + y, eye).set(11.2, 1 + y, eye);
      break;
    case 3: // 털모자와 방울, 분홍 귀마개
      p.ellipse(8, 2.8 + y, 5.4, 2.8, '#f2f4fa').rect(2.8, 3.6 + y, 10.4, 1.4, '#d8455a');
      p.disc(8, -0.2 + y, 1.5, '#ffffff');
      p.disc(2.8, 7.4 + y, 1.4, '#ff9aaa').disc(13.2, 7.4 + y, 1.4, '#ff9aaa');
      break;
    case 4: // 노란 안전모와 등불
      p.ellipse(8, 2.8 + y, 5.4, 2.8, '#ffd54a').rect(2.4, 4 + y, 11.2, 1, '#c4902a');
      p.disc(8, 2.4 + y, 1.2, '#fff8c8');
      p.set(8, 1.6 + y, '#ffffff');
      break;
    case 5: // 별 고깔모자
      p.tri(3, 4.2 + y, 9.4, -1.6 + y, 13, 4.2 + y, '#6a4ab4');
      p.rect(2.6, 3.6 + y, 10.8, 1.2, '#4a3088');
      p.set(9.4, -1.6 + y, '#ffd54a').set(8.4, -1.6 + y, '#ffd54a').set(10.4, -1.6 + y, '#ffd54a').set(9.4, -2.4 + y, '#ffd54a');
      p.set(6, 2 + y, '#ffd54a').set(10, 2.6 + y, '#fff4a8');
      break;
    case 6: // 꽃 화관
      ['#ff8aa8', '#ffffff', '#ffd54a', '#ff8aa8', '#c8a8ff'].forEach((c, i) => {
        const fx = 3.6 + i * 2.2;
        p.disc(fx, 2.6 + y + (i % 2 ? -0.4 : 0), 0.9, c);
        p.set(fx, 2.6 + y + (i % 2 ? -0.4 : 0), '#ffd54a');
      });
      p.rect(3, 3.2 + y, 10, 0.6, '#5fb24a');
      break;
    case 7: // 세일러 모자, 줄무늬 옷, 남색 리본
      p.ellipse(8, 2.6 + y, 4.8, 2, '#ffffff').rect(3.2, 3.4 + y, 9.6, 1.2, '#2f4f9a');
      p.rect(5, 12.4 + oy, 6, 0.8, '#2f4f9a').rect(5, 14.4 + oy, 6, 0.8, '#2f4f9a');
      p.tri(7, 11.4 + oy, 9, 11.4 + oy, 8, 12.8 + oy, '#d8455a');
      break;
    case 8: // 은빛 투구와 붉은 깃털, 금 단추
      p.ellipse(8, 3.2 + y, 5.4, 3, '#d0cadc').rect(2.6, 4.2 + y, 10.8, 1.2, '#a9a2bb');
      p.rect(7.6, 1 + y, 0.8, 3, '#a9a2bb');
      p.ellipse(10.6, -0.4 + y, 2.2, 1.2, '#e8506a').ellipse(12, 0.4 + y, 1.2, 0.8, '#ff7a8a');
      p.set(8, 13 + oy, '#ffd54a');
      break;
    case 9: // 이마 위 고글, 앞치마, 작은 망치
      p.rect(3, 3.4 + y, 10, 1, '#5a3a22');
      p.disc(6, 3.8 + y, 1.4, '#ffb347').disc(10, 3.8 + y, 1.4, '#ffb347');
      p.set(5.6, 3.4 + y, '#fff4c8').set(9.6, 3.4 + y, '#fff4c8');
      p.rect(6, 12.6 + oy, 4, 3, '#c8a878');
      p.rect(12.4, 10.4 + oy - wave, 0.8, 3, '#6e4a28').rect(11.8, 9.6 + oy - wave, 2, 1.2, '#7d7690');
      break;
    case 10: // 구름 후드와 작은 날개
      p.disc(4.6, 3.4 + y, 2, '#ffffff').disc(8, 2.2 + y, 2.6, '#ffffff').disc(11.4, 3.4 + y, 2, '#ffffff');
      p.set(8, 1 + y, '#ffe07a');
      p.under((q) => q.ellipse(2.4, 12 + oy, 1.8, 1.2, '#ffffff').ellipse(13.6, 12 + oy, 1.8, 1.2, '#ffffff'));
      break;
  }
  p.outline(OUT);
  shadow(p, 8, 18.2, 3.6, 0.8);
  return p;
}

/** 다람쥐 도적: 검은 복면, 등에 도토리 자루, 꼬리를 흔들며 종종걸음 */
export function squirrel(frame: number): Pix {
  const p = new Pix(18, 16);
  const wag = [0, -1, 0, 1][frame];
  // 꼬리(크게 말림, 흔들림)
  p.disc(4, 6 + wag, 3.8, '#b8612a');
  p.disc(4.4, 5.2 + wag, 2.6, '#e8913e');
  p.set(3, 3 + wag, '#f6c27a');
  // 도토리 자루
  p.disc(7.5, 6.5, 2.2, '#8a6a3a').set(7, 4, '#5a3a1a');
  // 몸·배
  p.ellipse(10.5, 9.5, 4.4, 3.6, '#e8913e');
  p.ellipse(11.5, 10.5, 2, 1.8, '#f6d6a8');
  // 머리·귀
  p.disc(13.5, 7, 2.6, '#e8913e');
  p.tri(12, 5, 13, 2, 14.2, 5, '#b8612a');
  // 도적 복면 + 반짝 눈
  p.rect(12, 6, 5, 1, '#1c1428');
  p.set(14, 6, '#ffffff');
  p.set(16, 8, '#5a2e1e');
  // 다리: 빠른 종종걸음
  const legs = [
    [8, 12, 12, 13],
    [9, 13, 13, 12],
    [8, 13, 12, 12],
    [9, 12, 13, 13],
  ][frame];
  p.rect(legs[0], legs[1], 2, 1, '#8a4a22').rect(legs[2], legs[3], 2, 1, '#8a4a22');
  p.outline(OUT);
  shadow(p, 10, 15, 5, 1);
  return p;
}

/** 돌거북: 이끼 낀 돌 등껍질, 졸린 눈, 느릿느릿 고개를 끄덕인다 */
export function turtle(frame: number): Pix {
  const p = new Pix(18, 16);
  const legA = frame % 2 === 0 ? 0 : 1;
  p.rect(3 + legA, 11, 2, 2, '#7fb04a').rect(10 - legA, 11, 2, 2, '#7fb04a');
  const nod = [0, 1, 1, 0][frame];
  // 머리
  p.disc(14.5, 8.5 + nod, 2.2, '#8cc455');
  p.rect(14, 8 + nod, 2, 1, '#2e5a22'); // 반쯤 감긴 졸린 눈
  p.set(16, 9.5 + nod, '#2e5a22');
  // 돌 등껍질 + 이끼
  p.ellipse(8, 8.5, 6.4, 4.2, '#7d7690');
  p.ellipse(7.6, 7.6, 5.2, 3.2, '#a9a2bb');
  p.set(5, 6, '#d6d0e2').set(6, 6, '#d6d0e2');
  p.rect(6, 5, 4, 1, '#5fa848').set(9, 4, '#5fa848').set(4, 7, '#5fa848');
  p.set(8, 9, '#7d7690').set(10, 8, '#7d7690').set(6, 9, '#7d7690');
  p.outline(OUT);
  shadow(p, 8, 14.6, 6.5, 1.2);
  return p;
}

/** 길 잃은 바위 거인: 이끼 머리, 빛나는 눈, 쿵쿵 무겁게 걷는다 */
export function giant(frame: number): Pix {
  const p = new Pix(24, 26);
  const step = [0, 1, 0, -1][frame];
  const lift = frame === 1 || frame === 3 ? 1 : 0;
  p.rect(6 + step, 20 - (frame === 1 ? 1 : 0), 4, 4, '#7d7690').rect(14 - step, 20 - (frame === 3 ? 1 : 0), 4, 4, '#7d7690');
  // 팔(반대로 흔든다)
  p.rect(0, 9 + lift - step, 4, 8, '#8d86a2').rect(20, 9 + lift + step, 4, 8, '#8d86a2');
  p.ellipse(12, 13 - lift, 9, 8, '#a9a2bb');
  p.ellipse(11, 11.5 - lift, 6.5, 5.5, '#c8c2d6');
  p.rect(7, 14 - lift, 3, 1, '#8d86a2').rect(14, 16 - lift, 4, 1, '#8d86a2');
  // 이끼 머리
  p.ellipse(12, 5.5 - lift, 6.2, 2.8, '#5fa848');
  p.set(8, 3 - lift, '#86d064').set(15, 3 - lift, '#86d064').set(11, 2 - lift, '#86d064');
  p.set(9, 7 - lift, '#ff6f8f'); // 꽃 한 송이
  // 빛나는 눈
  p.rect(8, 11 - lift, 2, 2, '#ffd54a').rect(14, 11 - lift, 2, 2, '#ffd54a');
  p.set(8, 11 - lift, '#ffffff').set(14, 11 - lift, '#ffffff');
  p.rect(10, 16 - lift, 4, 1, '#7d7690');
  p.outline(OUT);
  shadow(p, 12, 25, 9, 1.2);
  return p;
}

/** 숲의 큰 그림자: 출렁이는 망토 자락, 가끔 눈을 깜빡인다 */
export function shadowBoss(frame: number): Pix {
  const p = new Pix(26, 26);
  p.disc(13, 11, 12, 'rgba(149, 117, 205, 0.32)');
  const body = new Pix(26, 26);
  body.disc(13, 11, 8.4, '#6a4bb0');
  body.disc(11.5, 9.5, 5.8, '#8466cc');
  // 뿔
  body.tri(6, 6, 5, 0.5, 9, 4, '#4a3290').tri(20, 6, 21, 0.5, 17, 4, '#4a3290');
  // 출렁이는 망토 자락(프레임마다 물결이 옆으로 흐른다)
  for (let k = 0; k < 6; k++) {
    const x = 5 + k * 3;
    const h = 3 + ((k + frame) % 3);
    body.rect(x, 17, 2, h, '#6a4bb0');
  }
  // 눈: 3번 프레임에서 깜빡
  if (frame === 3) body.rect(8, 10, 3, 1, '#fff59d').rect(15, 10, 3, 1, '#fff59d');
  else body.rect(8, 9, 3, 2, '#fff59d').rect(15, 9, 3, 2, '#fff59d');
  body.rect(11, 14, 4, 1, '#2a1a4a');
  body.outline(OUT);
  for (let i = 0; i < p.px.length; i++) if (body.px[i]) p.px[i] = body.px[i];
  return p;
}

/** 늪 두꺼비 왕: 넙적한 몸, 툭 튀어나온 눈, 금관 */
export function toad(frame: number): Pix {
  const p = new Pix(26, 24);
  const squish = frame === 0 || frame === 2 ? 1 : 0;
  p.ellipse(13, 16 + squish * 0.5, 11 + squish, 6.5 - squish * 0.5, '#5a8a2a');
  p.ellipse(13, 17.5, 7, 3.5, '#c8d88a');
  p.disc(8, 9, 3.2, '#6a9a32').disc(18, 9, 3.2, '#6a9a32');
  p.disc(8, 9, 1.8, '#ffffff').disc(18, 9, 1.8, '#ffffff');
  p.rect(8, 9, 1, 1, '#1c1428').rect(18, 9, 1, 1, '#1c1428');
  p.rect(9, 15, 8, 1, '#2e4a16');
  p.tri(9, 6, 10, 2, 11.5, 6, '#ffd54a').tri(12, 6, 13, 1.5, 14, 6, '#ffd54a').tri(14.5, 6, 16, 2, 17, 6, '#ffd54a');
  p.rect(9, 6, 8, 1, '#c4902a');
  p.rect(4 - (frame === 1 ? 1 : 0), 20, 4, 2, '#4a7a22').rect(18 + (frame === 3 ? 1 : 0), 20, 4, 2, '#4a7a22');
  p.outline(OUT);
  shadow(p, 13, 23, 10, 1.2);
  return p;
}

/** 가시덤불 여왕: 가시 고리 속 초록 몸, 장미 왕관 */
export function queen(frame: number): Pix {
  const p = new Pix(26, 26);
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2 + frame * 0.15;
    p.tri(13 + Math.cos(a - 0.25) * 7, 13 + Math.sin(a - 0.25) * 7, 13 + Math.cos(a) * 12.5, 13 + Math.sin(a) * 12.5, 13 + Math.cos(a + 0.25) * 7, 13 + Math.sin(a + 0.25) * 7, '#6a3e26');
  }
  p.disc(13, 13, 8, '#3f8a3a').disc(11.5, 11.5, 5, '#5aaa4a');
  p.disc(13, 5.5, 2.8, '#e8506a').disc(12.5, 5, 1.3, '#ff8aa0');
  p.rect(9, 12, 2, 2, '#ffe27a').rect(15, 12, 2, 2, '#ffe27a');
  p.rect(11, 16, 4, 1, '#1c3a1a');
  p.outline(OUT);
  return p;
}

/** 서리 늑대 우두머리: 은청색 몸, 뾰족 귀, 얼음빛 눈. 빠르게 달린다 */
export function wolf(frame: number): Pix {
  const p = new Pix(26, 20);
  const leg = [0, 1, 0, -1][frame];
  p.rect(6 + leg, 14, 2, 4, '#5a6a80').rect(10 - leg, 14, 2, 4, '#5a6a80').rect(15 + leg, 14, 2, 4, '#5a6a80').rect(19 - leg, 14, 2, 4, '#5a6a80');
  p.ellipse(13, 11, 9, 4.5, '#8a9ab4');
  p.ellipse(13, 9.5, 7, 2.5, '#b4c4da');
  p.tri(1, 8 + leg * 0.5, 5, 10, 4, 13, '#8a9ab4'); // 꼬리
  p.disc(21, 8, 3.6, '#8a9ab4');
  p.tri(19, 5, 20, 1, 21.5, 5, '#5a6a80').tri(21.5, 5, 23, 1.5, 24, 6, '#5a6a80');
  p.rect(23, 9, 3, 2, '#b4c4da');
  p.set(25, 9, '#1c1428');
  p.rect(21, 7, 1, 1, '#7ae0ff');
  p.ellipse(19, 12, 2.2, 2, '#f4f8fc');
  p.outline(OUT);
  shadow(p, 13, 19, 10, 1);
  return p;
}

/** 고개의 눈사람 왕: 눈덩이 둘, 왕관, 석탄 눈, 당근 코, 나뭇가지 팔 */
export function snowking(frame: number): Pix {
  const p = new Pix(24, 28);
  const tilt = [0, 1, 0, -1][frame];
  p.disc(12, 20, 7.5, '#f4f8fc').disc(10.5, 18.5, 4.5, '#ffffff');
  p.disc(12 + tilt * 0.3, 10, 5.2, '#f4f8fc');
  p.rect(9, 9, 1, 1, '#1c1428').rect(14, 9, 1, 1, '#1c1428');
  p.tri(12, 10.5, 17, 11.5, 12, 12, '#f08a3a');
  p.set(12, 18, '#1c1428').set(12, 21, '#1c1428');
  p.rect(1, 15 - tilt, 5, 1, '#6a4426').rect(18, 15 + tilt, 5, 1, '#6a4426').set(1, 14 - tilt, '#6a4426').set(22, 14 + tilt, '#6a4426');
  p.tri(7.5, 5, 8.5, 1, 10, 5, '#ffd54a').tri(10.5, 5, 12, 0.5, 13.5, 5, '#ffd54a').tri(14, 5, 15.5, 1, 16.5, 5, '#ffd54a');
  p.rect(8, 5, 8, 1, '#c4902a').set(12, 3, '#e8506a');
  p.outline('#4a5a7a');
  shadow(p, 12, 27, 8, 1.2);
  return p;
}

/** 두더지 굴착왕: 갈색 몸, 분홍 코, 등불 단 광부 모자 */
export function mole(frame: number): Pix {
  const p = new Pix(24, 22);
  const dig = frame % 2;
  p.ellipse(11, 14, 9, 6.5, '#6a4a3a');
  p.ellipse(10, 12.5, 6, 3.5, '#8a6a52');
  p.disc(19, 13, 2, '#ff9ab4');
  p.rect(16, 11, 1, 1, '#1c1428');
  p.rect(18 + dig, 17, 3, 2, '#f6d6a8').rect(4 - dig, 18, 3, 2, '#f6d6a8'); // 큰 앞발
  p.ellipse(11, 7, 6, 3, '#ffc83a').rect(5, 8, 12, 1, '#c4902a');
  p.disc(16, 6, 1.8, '#fff4a8');
  p.outline(OUT);
  shadow(p, 11, 21, 9, 1);
  return p;
}

/** 단풍 숲의 늙은 곰: 둥근 갈색 몸, 귀, 주둥이, 머리에 단풍잎 */
export function bear(frame: number): Pix {
  const p = new Pix(26, 26);
  const step = [0, 1, 0, -1][frame];
  p.rect(6 + step, 20, 5, 4, '#5a3a22').rect(15 - step, 20, 5, 4, '#5a3a22');
  p.disc(13, 15, 9, '#8a5a34').disc(12, 13.5, 6, '#a06e42');
  p.disc(6.5, 6, 2.6, '#8a5a34').disc(19.5, 6, 2.6, '#8a5a34');
  p.disc(13, 9, 6.5, '#8a5a34');
  p.ellipse(13, 11.5, 3.2, 2.2, '#d8b88a');
  p.rect(12, 10, 2, 1, '#1c1428');
  p.rect(10, 7, 1, 1, '#1c1428').rect(15, 7, 1, 1, '#1c1428');
  p.tri(15, 3, 18, 1, 19, 4, '#e0602a').set(17, 3, '#ffc35a');
  p.outline(OUT);
  shadow(p, 13, 25, 9, 1.2);
  return p;
}

/** 가시 고슴도치: 등 가시를 곤두세우고 종종걸음. 분홍 볼, 까만 코 */
export function hedgehog(frame: number): Pix {
  const p = new Pix(18, 16);
  // 가시: 등을 따라 바깥으로 뻗는다(프레임마다 번갈아 들썩)
  for (let k = 0; k <= 8; k++) {
    const a = Math.PI + (k / 8) * Math.PI * 0.95;
    const tip = 7.2 + ((k + frame) % 2) * 0.6;
    p.tri(8 + Math.cos(a - 0.22) * 4.5, 9.5 + Math.sin(a - 0.22) * 4, 8 + Math.cos(a) * tip, 9.5 + Math.sin(a) * tip * 0.85, 8 + Math.cos(a + 0.22) * 4.5, 9.5 + Math.sin(a + 0.22) * 4, '#4a3026');
  }
  p.ellipse(8.5, 10, 6, 4.2, '#7a5238');
  p.set(5, 8, '#a87a58').set(8, 7, '#a87a58').set(11, 8, '#a87a58').set(6, 10, '#5a3a2a').set(10, 10, '#5a3a2a');
  // 얼굴
  p.ellipse(13.6, 10.6, 3, 2.6, '#f0d6b4');
  p.set(16, 10, '#1c1428').set(14, 9, '#1c1428').set(14, 11, '#ff9ab4');
  const legs = [
    [6, 13, 11, 14],
    [7, 14, 12, 13],
    [6, 14, 11, 13],
    [7, 13, 12, 14],
  ][frame];
  p.rect(legs[0], legs[1], 2, 1, '#5a3a2a').rect(legs[2], legs[3], 2, 1, '#5a3a2a');
  p.outline(OUT);
  shadow(p, 9, 15, 6, 1);
  return p;
}

/** 고슴도치 기사: 큰 고슴도치가 투구와 붉은 깃털, 금테 방패를 갖췄다. 무겁게 걷는다 */
export function hedgeknight(frame: number): Pix {
  const p = new Pix(26, 22);
  const step = [0, 1, 0, -1][frame];
  const lift = frame === 1 || frame === 3 ? 1 : 0;
  p.rect(6 + step, 17, 3, 3, '#5a3a2a').rect(15 - step, 17, 3, 3, '#5a3a2a');
  for (let k = 0; k <= 10; k++) {
    const a = Math.PI + (k / 10) * Math.PI * 0.9;
    p.tri(11 + Math.cos(a - 0.18) * 6.5, 12 - lift + Math.sin(a - 0.18) * 5, 11 + Math.cos(a) * 10.5, 12 - lift + Math.sin(a) * 9, 11 + Math.cos(a + 0.18) * 6.5, 12 - lift + Math.sin(a + 0.18) * 5, '#4a3026');
  }
  p.ellipse(11.5, 13 - lift, 8.5, 6, '#7a5238');
  p.set(7, 10 - lift, '#a87a58').set(11, 9 - lift, '#a87a58').set(15, 10 - lift, '#a87a58');
  // 얼굴과 투구
  p.ellipse(20, 13.5 - lift, 3.6, 3, '#f0d6b4');
  p.set(23, 13 - lift, '#1c1428');
  p.ellipse(19.5, 10.8 - lift, 4.2, 2.6, '#b0bec5');
  p.rect(17, 11 - lift, 5, 1, '#5a6474');
  p.tri(17.5, 9 - lift, 16.5, 3 - lift, 20, 8.5 - lift, '#d83a3a');
  // 방패
  p.ellipse(11, 15 - lift, 3.6, 4.2, GOLD_D);
  p.ellipse(11, 15 - lift, 2.5, 3.1, '#c83a4a');
  p.set(11, 15 - lift, GOLD);
  p.outline(OUT);
  shadow(p, 12, 21, 9, 1.1);
  return p;
}

/** 샘의 늙은 거북: 이끼와 꽃이 핀 큰 등껍질, 흰 눈썹과 수염. 아주 느릿느릿 */
export function oldturtle(frame: number): Pix {
  const p = new Pix(30, 22);
  const legA = frame % 2 === 0 ? 0 : 1;
  p.rect(5 + legA, 15, 3, 3, '#6a9a3e').rect(17 - legA, 15, 3, 3, '#6a9a3e');
  const nod = [0, 1, 1, 0][frame];
  p.disc(25.5, 12 + nod, 3, '#8cc455');
  p.rect(25, 11 + nod, 2, 1, '#2e5a22');
  p.rect(24, 9 + nod, 4, 1, '#f4f8fc'); // 흰 눈썹
  p.tri(25, 14 + nod, 26.5, 18 + nod, 28, 14 + nod, '#f4f8fc'); // 수염
  p.ellipse(13, 12, 10.5, 6.5, '#4a5e44');
  p.ellipse(12.5, 10.6, 9.2, 5.6, '#7d9a6e');
  // 등껍질 무늬와 이끼
  p.set(9, 9, '#a8c494').set(13, 8, '#a8c494').set(17, 9, '#a8c494').set(11, 12, '#5e7a52').set(15, 12, '#5e7a52');
  p.rect(7, 6, 9, 1, '#5fa848').set(10, 5, '#5fa848').set(14, 5, '#5fa848');
  // 꽃과 물방울
  p.disc(9, 5, 1.2, '#ff9ab4').set(9, 5, '#ffe066');
  p.set(15, 4, '#ffffff').set(16, 4, '#ffe066');
  p.set(19, 7, '#7fd3f0').set(20, 8, '#7fd3f0');
  p.outline(OUT);
  shadow(p, 13, 20.5, 11, 1.2);
  return p;
}

/** 수정 골렘: 푸른 돌 몸에 수정이 돋았다. 가슴에서 보랏빛 핵이 빛난다. 쿵쿵 걷는다 */
export function golem(frame: number): Pix {
  const p = new Pix(24, 26);
  const step = [0, 1, 0, -1][frame];
  const lift = frame === 1 || frame === 3 ? 1 : 0;
  p.rect(6 + step, 20 - (frame === 1 ? 1 : 0), 4, 4, '#5a6088').rect(14 - step, 20 - (frame === 3 ? 1 : 0), 4, 4, '#5a6088');
  p.rect(0, 10 + lift - step, 4, 8, '#6e78a4').rect(20, 10 + lift + step, 4, 8, '#6e78a4');
  p.rect(0, 17 + lift - step, 4, 2, '#7fe3f5').rect(20, 17 + lift + step, 4, 2, '#7fe3f5'); // 수정 주먹
  p.ellipse(12, 14 - lift, 8.6, 7.6, '#7e8bbf');
  p.ellipse(11, 12.5 - lift, 6, 5, '#9aa6d4');
  p.set(7, 16 - lift, '#5a6088').set(8, 17 - lift, '#5a6088').set(16, 11 - lift, '#5a6088');
  // 등과 머리의 수정
  p.tri(5, 9 - lift, 7, 2 - lift, 9.5, 9 - lift, '#7fe3f5');
  p.tri(9.5, 7 - lift, 12, 0.5, 14.5, 7 - lift, '#d59cf5');
  p.tri(14.5, 8 - lift, 17, 2.5 - lift, 19, 8.5 - lift, '#7fe3f5');
  p.set(7, 5 - lift, '#ffffff').set(11, 3, '#ffffff').set(16, 5 - lift, '#ffffff');
  // 눈과 핵
  p.rect(8, 12 - lift, 2, 1, '#fff59d').rect(14, 12 - lift, 2, 1, '#fff59d');
  p.disc(12, 16.5 - lift, 1.7, '#d59cf5').set(12, 16 - lift, '#ffffff');
  p.outline(OUT);
  shadow(p, 12, 25, 9, 1.2);
  return p;
}

/** 별빛 문지기: 남색 두건 망토, 가슴에 금빛 별 고리, 등불 지팡이. 둥실 떠다닌다 */
export function gatekeeper(frame: number): Pix {
  const p = new Pix(26, 28);
  p.disc(13, 13, 12.5, 'rgba(255, 243, 176, 0.22)');
  const body = new Pix(26, 28);
  body.rect(7, 13, 12, 11, '#3949ab').tri(4, 25, 9, 13, 9, 25, '#3949ab').tri(22, 25, 17, 13, 17, 25, '#3949ab');
  body.tri(9, 24, 13, 11, 17, 24, '#5c6bc0');
  for (let k = 0; k < 5; k++) body.rect(5 + k * 3.4, 24, 2, 1 + ((k + frame) % 3), '#3949ab'); // 출렁이는 자락
  body.disc(13, 9.5, 6, '#3949ab');
  body.disc(13, 10.5, 3.8, '#1a1440');
  if (frame === 3) body.rect(11, 10, 1, 1, '#fff59d').rect(14, 10, 1, 1, '#fff59d');
  else body.rect(11, 9, 1, 2, '#fff59d').rect(14, 9, 1, 2, '#fff59d');
  body.tri(11.8, 4, 13, 0.5, 14.2, 4, '#fff59d'); // 두건 끝 별
  body.disc(13, 17.5, 2.6, GOLD).disc(13, 17.5, 1.3, '#3949ab');
  body.rect(22, 8, 1, 17, GOLD_D);
  body.disc(22.5, 6.5, 1.8, '#fff59d');
  body.outline(OUT);
  for (let i = 0; i < p.px.length; i++) if (body.px[i]) p.px[i] = body.px[i];
  // 둘레의 작은 별(프레임마다 번갈아 반짝)
  const stars = frame % 2 ? [[3, 6], [24, 15], [2, 19]] : [[23, 2], [3, 13], [24, 21]];
  for (const [x, y] of stars) p.set(x, y, '#fff59d');
  return p;
}

/** 받침돌: 둥근 돌 단(타워가 그 위에 선다) */
export function pedestal(): Pix {
  const p = new Pix(16, 16);
  p.ellipse(8, 11, 7.2, 4.6, '#7d7468');
  p.ellipse(8, 9.6, 7.2, 4.4, '#cfc6b6');
  p.ellipse(8, 9.6, 5, 2.8, '#b8ae9c');
  p.set(3, 9, '#e8e0d0').set(4, 8, '#e8e0d0').set(12, 11, '#9a9080');
  p.outline(OUT);
  return p;
}

/** 젤리: 말랑하게 출렁이는 청록 덩어리. size 1 보통, 0.65 꼬마 */
function jellyBody(frame: number, size: number, crown: boolean): Pix {
  const W = crown ? 24 : 16;
  const H = crown ? 22 : 16;
  const p = new Pix(W, H);
  const cx = W / 2;
  const sq = [1, 0, -1, 0][frame];
  const rx = (W * 0.38 + sq * 0.6) * (crown ? 1 : size);
  const ry = (H * 0.3 - sq * 0.5) * (crown ? 1 : size);
  const cy = H - 2 - ry;
  p.ellipse(cx, cy, rx, ry, '#4fb8a8');
  p.ellipse(cx - 0.5, cy - 0.6, rx - 1.2, ry - 1, '#7ed6c8');
  p.ellipse(cx - rx * 0.4, cy - ry * 0.45, rx * 0.3, ry * 0.25, '#e8fffb');
  const ey = Math.round(cy);
  p.set(Math.round(cx - rx * 0.25), ey, '#24534d').set(Math.round(cx + rx * 0.35), ey, '#24534d');
  p.set(Math.round(cx + rx * 0.05), ey + 1, '#24534d');
  if (crown) {
    const ty = cy - ry - 0.5;
    p.tri(cx - 4, ty, cx - 3, ty - 4, cx - 1.5, ty, GOLD).tri(cx - 1, ty, cx, ty - 5, cx + 1, ty, GOLD).tri(cx + 1.5, ty, cx + 3, ty - 4, cx + 4, ty, GOLD);
    p.rect(cx - 4, ty, 8, 1, GOLD_D).set(cx, ty - 2, '#e8506a');
  }
  p.outline(OUT);
  shadow(p, cx, H - 1, rx, 1);
  return p;
}
export const jelly = (f: number) => jellyBody(f, 1, false);
export const jellet = (f: number) => jellyBody(f, 0.65, false);
/** 왕젤리: 큰 젤리에 금관 */
export const jellyking = (f: number) => jellyBody(f, 1, true);

/** 굴파기 두더지: 작은 갈색 몸, 분홍 코, 큰 앞발로 흙을 판다 */
export function digger(frame: number): Pix {
  const p = new Pix(18, 16);
  const dig = frame % 2;
  p.ellipse(8.5, 10.5, 6, 4.2, '#6a4a3a');
  p.ellipse(8, 9.5, 4, 2.4, '#8a6a52');
  p.disc(14.5, 10.5, 1.6, '#ff9ab4');
  p.set(12, 9, '#1c1428');
  p.rect(12 + dig, 13, 3, 1, '#f6d6a8').rect(3 - dig, 13, 3, 1, '#f6d6a8');
  p.set(2 + dig * 2, 14, '#8a6a42').set(15 - dig, 14, '#8a6a42'); // 튀는 흙
  p.outline(OUT);
  shadow(p, 8.5, 15, 6, 1);
  return p;
}

/** 치유 요정: 연둣빛 작은 요정, 파닥이는 날개, 머리 위 잎사귀 */
export function fairy(frame: number): Pix {
  const p = new Pix(16, 16);
  const up = frame % 2 === 0;
  p.ellipse(4.5, up ? 6 : 8, 3, up ? 3 : 2, '#e8fff0').ellipse(11.5, up ? 6 : 8, 3, up ? 3 : 2, '#e8fff0');
  p.disc(8, 8.5, 3, '#9be7a0');
  p.disc(8, 5.5, 2.2, '#ffe8d0');
  p.set(7, 5, '#1c1428').set(9, 5, '#1c1428');
  p.tri(7, 3.5, 8, 1, 9.5, 3.5, '#5cbf5a');
  p.rect(7, 11, 1, 2, '#9be7a0').rect(9, 11, 1, 2, '#9be7a0');
  p.outline(OUT);
  p.under((t) => t.disc(8, 8, 7, 'rgba(155, 231, 160, 0.22)'));
  return p;
}

/** 그림자 박쥐: 보랏빛 날개를 퍼덕이는 작은 박쥐, 붉은 눈 */
export function bat(frame: number): Pix {
  const p = new Pix(18, 14);
  const up = [1, 0, -1, 0][frame];
  p.tri(9, 7, 1, 4 - up * 2, 4, 10, '#4a3a6a').tri(9, 7, 17, 4 - up * 2, 14, 10, '#4a3a6a');
  p.tri(9, 7, 3, 6 - up * 2, 5, 9, '#6a5a8e').tri(9, 7, 15, 6 - up * 2, 13, 9, '#6a5a8e');
  p.disc(9, 8, 2.8, '#3a2a56');
  p.tri(7, 6, 7.5, 3.5, 8.5, 6, '#3a2a56').tri(9.5, 6, 10.5, 3.5, 11, 6, '#3a2a56');
  p.set(8, 8, '#ff4a5a').set(10, 8, '#ff4a5a');
  p.outline(OUT);
  return p;
}

/** 폭풍 박쥐왕: 큰 박쥐, 번개 깃든 날개 끝, 번개 왕관 */
export function stormbat(frame: number): Pix {
  const p = new Pix(28, 20);
  const up = [1, 0, -1, 0][frame];
  p.tri(14, 11, 1, 5 - up * 3, 6, 16, '#3e3a7a').tri(14, 11, 27, 5 - up * 3, 22, 16, '#3e3a7a');
  p.tri(14, 11, 4, 8 - up * 3, 8, 14, '#5a58a8').tri(14, 11, 24, 8 - up * 3, 20, 14, '#5a58a8');
  p.set(2, 5 - up * 3, '#fff59d').set(25, 5 - up * 3, '#fff59d');
  p.disc(14, 12, 4.2, '#2e2a5e');
  p.tri(11, 9, 11.5, 5, 13, 9, '#2e2a5e').tri(15, 9, 16.5, 5, 17, 9, '#2e2a5e');
  p.set(12, 12, '#7ae0ff').set(16, 12, '#7ae0ff').set(14, 14, '#fff59d');
  // 번개 왕관
  p.tri(11, 5, 12, 1.5, 13, 5, '#fff59d').tri(13.2, 5, 14, 0.5, 14.8, 5, '#fff59d').tri(15, 5, 16, 1.5, 17, 5, '#fff59d');
  p.outline(OUT);
  return p;
}

/** 물결 큰 메기: 청록 몸, 긴 수염, 꼬리를 흔들며 미끄러진다 */
export function catfish(frame: number): Pix {
  const p = new Pix(30, 20);
  const sw = [0, 1, 0, -1][frame];
  p.tri(1, 6 + sw, 6, 11, 1, 16 - sw, '#3a7a88'); // 꼬리
  p.ellipse(15, 11, 11, 5.6, '#4f9dab');
  p.ellipse(15, 13, 9, 2.8, '#c8e8e0'); // 배
  p.ellipse(14, 9, 8, 2.4, '#6ab8c4');
  p.tri(12, 6, 15, 2, 18, 6, '#3a7a88'); // 등지느러미
  p.disc(24, 10, 1.3, '#ffffff').set(24, 10, '#1c1428');
  p.rect(25, 13, 3, 1, '#2a5a64');
  p.rect(25, 12, 4, 1, '#c8a86a').rect(28, 13, 1, 3, '#c8a86a').rect(25, 14, 2, 1, '#c8a86a').rect(23, 15, 1, 3, '#c8a86a'); // 수염
  p.set(9, 9, '#9ad4dc').set(17, 8, '#9ad4dc');
  p.outline(OUT);
  shadow(p, 15, 18.5, 11, 1);
  return p;
}

/** 옛 성의 갑옷 유령: 빈 갑옷이 둥실 떠 있다. 투구 틈에 푸른 불꽃, 녹슨 검 */
export function ghostknight(frame: number): Pix {
  const p = new Pix(24, 26);
  const bob = [0, 1, 0, -1][frame];
  p.disc(12, 13, 11, 'rgba(160, 200, 255, 0.18)');
  const b = new Pix(24, 26);
  b.rect(7, 12 + bob, 10, 8, '#9fa8c0').rect(8, 13 + bob, 8, 1, '#c8d0e4');
  b.tri(6, 21 + bob, 12, 14 + bob, 18, 21 + bob, '#7e86a0');
  b.rect(4, 12 + bob, 3, 3, '#b8c0d4').rect(17, 12 + bob, 3, 3, '#b8c0d4'); // 어깨
  b.disc(12, 7 + bob, 4.6, '#b8c0d4');
  b.rect(9, 7 + bob, 6, 1, '#1a1a2e');
  b.set(10, 7 + bob, '#7ae0ff').set(13, 7 + bob, '#7ae0ff');
  b.tri(11, 2.5 + bob, 12, 0.5, 13.5, 2.5 + bob, '#d83a3a'); // 깃
  b.rect(20, 6 + bob, 1, 13, '#a89a7a').rect(18, 17 + bob, 5, 1, '#6a5a3a'); // 검
  for (let k = 0; k < 4; k++) b.rect(7 + k * 2.6, 21 + bob, 2, 1 + ((k + frame) % 2) * 2, 'rgba(160, 200, 255, 0.6)');
  b.outline(OUT);
  for (let i = 0; i < p.px.length; i++) if (b.px[i]) p.px[i] = b.px[i];
  return p;
}

/** 무너진 성의 돌왕: 성벽 돌이 모인 거인, 금 왕관, 쿵쿵 걷는다 */
export function stoneking(frame: number): Pix {
  const p = new Pix(26, 28);
  const step = [0, 1, 0, -1][frame];
  const lift = frame === 1 || frame === 3 ? 1 : 0;
  p.rect(6 + step, 22, 5, 4, '#6a6470').rect(15 - step, 22, 5, 4, '#6a6470');
  p.rect(0, 11 + lift - step, 5, 9, '#7d7690').rect(21, 11 + lift + step, 5, 9, '#7d7690');
  p.rect(4, 8 - lift, 18, 15, '#9a94a8');
  // 벽돌 줄눈
  for (let y = 10; y < 22; y += 3) p.rect(4, y - lift, 18, 1, '#7d7690');
  for (let y = 8; y < 22; y += 6) for (let x = 7; x < 22; x += 6) p.rect(x, y - lift, 1, 3, '#7d7690');
  p.rect(9, 13 - lift, 2, 2, '#ffd54a').rect(15, 13 - lift, 2, 2, '#ffd54a');
  p.set(9, 13 - lift, '#ffffff').set(15, 13 - lift, '#ffffff');
  p.tri(7, 8 - lift, 8.5, 2, 10, 8 - lift, GOLD).tri(11.5, 8 - lift, 13, 0.5, 14.5, 8 - lift, GOLD).tri(16, 8 - lift, 17.5, 2, 19, 8 - lift, GOLD);
  p.rect(7, 7 - lift, 12, 1, GOLD_D).set(13, 4, '#e8506a');
  p.set(5, 18 - lift, '#5fa848').set(6, 18 - lift, '#5fa848'); // 이끼
  p.outline(OUT);
  shadow(p, 13, 27, 10, 1.2);
  return p;
}

/** 불도롱뇽: 주황 몸에 불씨 무늬, 꼬리 끝 불꽃. 낮게 기어간다 */
export function salamander(frame: number): Pix {
  const p = new Pix(28, 16);
  const leg = frame % 2;
  p.tri(1, 8, 8, 9, 8, 12, '#d86a2a'); // 꼬리
  p.disc(1.5, 7.5 - leg, 1.6, '#ffd54a');
  p.ellipse(14, 10, 8, 3.4, '#f08a3c');
  p.ellipse(13.5, 9, 6.5, 1.8, '#ffb064');
  p.disc(23, 9, 3.2, '#f08a3c');
  p.set(24, 8, '#1c1428').set(25, 10, '#a84a1a');
  p.set(11, 9, '#ffe066').set(15, 8, '#ffe066').set(18, 10, '#ffe066');
  p.rect(9 + leg, 12, 2, 2, '#c85a24').rect(18 - leg, 12, 2, 2, '#c85a24');
  p.outline(OUT);
  shadow(p, 14, 15, 10, 1);
  p.under((t) => t.ellipse(14, 9, 13, 7, 'rgba(155, 231, 160, 0.16)')); // 치유 기운
  return p;
}

/** 잿빛 불새: 붉은 불꽃 날개, 끝은 잿빛. 크게 날갯짓한다 */
export function firebird(frame: number): Pix {
  const p = new Pix(30, 24);
  const up = [1, 0, -1, 0][frame];
  p.tri(15, 12, 1, 6 - up * 4, 7, 17, '#d64545').tri(15, 12, 29, 6 - up * 4, 23, 17, '#d64545');
  p.tri(15, 12, 4, 9 - up * 4, 9, 15, '#f08a3c').tri(15, 12, 26, 9 - up * 4, 21, 15, '#f08a3c');
  p.set(1, 6 - up * 4, '#8a8090').set(2, 6 - up * 4, '#8a8090').set(28, 6 - up * 4, '#8a8090').set(27, 6 - up * 4, '#8a8090');
  p.ellipse(15, 14, 4, 5.5, '#d64545');
  p.ellipse(15, 15, 2.4, 3.4, '#ffd54a');
  p.disc(15, 8, 2.8, '#d64545');
  p.tri(16.5, 8, 20, 9, 16.5, 10, '#ffd54a'); // 부리
  p.set(16, 7, '#1c1428');
  p.tri(13, 6, 14, 1.5, 15.5, 6, '#ffb064'); // 볏
  p.tri(13, 19, 15, 23, 17, 19, '#8a8090'); // 잿빛 꼬리
  p.outline(OUT);
  return p;
}

/** 대종을 삼킨 고요: 잿빛 대종 속에 웅크린 그림자, 두 눈만 빛난다 */
export function cloudguard(frame: number): Pix {
  const p = new Pix(30, 30);
  p.disc(15, 15, 14, 'rgba(120, 110, 140, 0.25)');
  const b = new Pix(30, 30);
  const sway = [0, 1, 0, -1][frame];
  b.rect(13.5, 1, 3, 3, '#8a8494'); // 고리
  b.ellipse(15, 9, 7, 6, '#a8a2b4');
  b.rect(8, 9, 14, 11, '#a8a2b4');
  b.tri(3, 25, 8, 12, 8, 25, '#a8a2b4').tri(27, 25, 22, 12, 22, 25, '#a8a2b4');
  b.rect(4, 24, 22, 2, '#7d7690');
  b.rect(8, 12, 14, 1, '#c8c2d6').rect(6, 21, 18, 1, '#c8c2d6');
  b.ellipse(15, 21 + sway * 0.3, 7, 3.4, '#1c1428'); // 종 입구의 어둠
  b.rect(11, 20 + sway * 0.3, 2, 1, '#e8e0ff').rect(17, 20 + sway * 0.3, 2, 1, '#e8e0ff');
  b.set(9, 15, '#6a6478').set(20, 11, '#6a6478').set(14, 17, '#6a6478'); // 금
  for (let k = 0; k < 4; k++) b.rect(7 + k * 4.5, 26, 2, 1 + ((k + frame) % 3), 'rgba(90, 80, 110, 0.7)');
  b.outline(OUT);
  for (let i = 0; i < p.px.length; i++) if (b.px[i]) p.px[i] = b.px[i];
  return p;
}

/** 적마다 대표 색(쓰러질 때 튀는 파편 색) */
export const ENEMY_COLOR: Record<string, number> = {
  toad: 0x5a8a2a,
  queen: 0x3f8a3a,
  wolf: 0x8a9ab4,
  snowking: 0xf4f8fc,
  mole: 0x6a4a3a,
  bear: 0x8a5a34,
  mushroom: 0xd83a3a,
  squirrel: 0xe8913e,
  turtle: 0xa9a2bb,
  giant: 0xc8c2d6,
  shadow: 0x8466cc,
  hedgehog: 0x7a5238,
  hedgeknight: 0x7a5238,
  oldturtle: 0x7d9a6e,
  golem: 0x9aa6d4,
  gatekeeper: 0x3949ab,
  jelly: 0x7ed6c8,
  jellet: 0x7ed6c8,
  jellyking: 0x7ed6c8,
  digger: 0x6a4a3a,
  fairy: 0x9be7a0,
  bat: 0x4a3a6a,
  stormbat: 0x5a58a8,
  catfish: 0x4f9dab,
  ghostknight: 0x9fa8c0,
  stoneking: 0x9a94a8,
  salamander: 0xf08a3c,
  firebird: 0xd64545,
  cloudguard: 0xa8a2b4,
};

/** 적마다 걷기 애니메이션 빠르기(초당 프레임)와 움직임 성격 */
export const ENEMY_MOTION: Record<string, { fps: number; style: 'hop' | 'scurry' | 'plod' | 'stomp' | 'float' }> = {
  mushroom: { fps: 7, style: 'hop' },
  squirrel: { fps: 14, style: 'scurry' },
  turtle: { fps: 3, style: 'plod' },
  giant: { fps: 4, style: 'stomp' },
  shadow: { fps: 5, style: 'float' },
  toad: { fps: 4, style: 'hop' },
  queen: { fps: 3, style: 'float' },
  wolf: { fps: 12, style: 'scurry' },
  snowking: { fps: 3, style: 'plod' },
  mole: { fps: 8, style: 'scurry' },
  bear: { fps: 4, style: 'stomp' },
  hedgehog: { fps: 10, style: 'scurry' },
  hedgeknight: { fps: 4, style: 'stomp' },
  oldturtle: { fps: 2.5, style: 'plod' },
  golem: { fps: 4, style: 'stomp' },
  gatekeeper: { fps: 4, style: 'float' },
  jelly: { fps: 6, style: 'hop' },
  jellet: { fps: 9, style: 'hop' },
  jellyking: { fps: 4, style: 'hop' },
  digger: { fps: 9, style: 'scurry' },
  fairy: { fps: 8, style: 'float' },
  bat: { fps: 12, style: 'float' },
  stormbat: { fps: 8, style: 'float' },
  catfish: { fps: 4, style: 'plod' },
  ghostknight: { fps: 4, style: 'float' },
  stoneking: { fps: 3, style: 'stomp' },
  salamander: { fps: 7, style: 'scurry' },
  firebird: { fps: 6, style: 'float' },
  cloudguard: { fps: 3, style: 'float' },
};

// ---------- 그림 버전(픽셀 스타일) ----------

/** 그림 버전 비교 시험(그림 방향 4차): 같은 그림을 해상도·색 규칙만 바꿔 뽑는다 */
export type PixelStyle = 'gothic' | 'hires' | 'dusk';
export const STYLES: Record<PixelStyle, { prefix: string; unit: number; label: string }> = {
  gothic: { prefix: 'px', unit: 1, label: '밝은 고딕 픽셀(16px)' },
  hires: { prefix: 'hr', unit: 1.5, label: '고해상도 픽셀(24px, 자동 음영)' },
  dusk: { prefix: 'dk', unit: 1.5, label: '황혼빛 고해상도(24px, 색 테두리·따뜻한 빛·긴 그림자)' },
};

const OUTLINES = new Set([OUT, '#4a5a7a']);

/** 그림 버전별 후처리 */
export function stylize(p: Pix, style: PixelStyle): Pix {
  if (style === 'hires') {
    // 빛은 왼쪽 위에서: 테두리에 닿은 위·왼쪽 면은 밝게, 아래·오른쪽 면은 어둡게
    const isEdge = (c: string | null) => c === null || OUTLINES.has(c) || (parseColor(c)?.a ?? 1) < 1;
    return p.map((c, x, y, q) => {
      if (OUTLINES.has(c) || (parseColor(c)?.a ?? 1) < 1) return c;
      if (isEdge(q.at(x, y - 1)) || isEdge(q.at(x - 1, y))) return shade(c, 0.22);
      if (isEdge(q.at(x, y + 1)) || isEdge(q.at(x + 1, y))) return shade(c, -0.22);
      if (isEdge(q.at(x, y + 2)) || isEdge(q.at(x + 2, y))) return shade(c, -0.1);
      return c;
    });
  }
  if (style === 'dusk') {
    // 황혼빛: 빛은 오른쪽 위에서. 밝은 면은 따뜻한 주황, 그늘은 서늘한 보라.
    // 테두리는 검정 대신 옆 색을 어둡게 한 '색 테두리'. 바닥 그림자는 장면에서 길게 따로 그린다.
    const solid = (c: string | null) => !!c && !OUTLINES.has(c) && (parseColor(c)?.a ?? 1) === 1;
    const warm = (c: string, t: number) => mixHex(c, '#ffc47a', t);
    const cool = (c: string, t: number) => mixHex(c, '#5a3f8a', t);
    return p.map((c, x, y, q) => {
      if ((parseColor(c)?.a ?? 1) < 1) return null; // 짧은 둥근 그림자는 없앤다
      if (OUTLINES.has(c)) {
        const near = [q.at(x - 1, y), q.at(x + 1, y), q.at(x, y - 1), q.at(x, y + 1)].find(solid);
        return near ? mixHex(shade(near, -0.55), '#2a1838', 0.35) : '#2a1838';
      }
      const lit = !solid(q.at(x, y - 1)) || !solid(q.at(x + 1, y));
      const dark = !solid(q.at(x, y + 1)) || !solid(q.at(x - 1, y));
      const dark2 = !solid(q.at(x, y + 2)) || !solid(q.at(x - 2, y));
      let out = warm(c, 0.1);
      if (lit) out = warm(shade(c, 0.12), 0.35);
      else if (dark) out = cool(shade(c, -0.15), 0.35);
      else if (dark2) out = cool(c, 0.15);
      return out;
    });
  }
  return p;
}

const TOWER_MAKERS: Record<string, (lv: number) => Pix> = {
  arrow: arrowTower,
  frost: frostTower,
  oven: ovenTower,
  drum: drumTower,
  vine: vineTower,
  catapult: catapultTower,
};
const ENEMY_MAKERS: Record<string, (f: number) => Pix> = {
  mushroom,
  squirrel,
  turtle,
  giant,
  shadow: shadowBoss,
  toad,
  queen,
  wolf,
  snowking,
  mole,
  bear,
  hedgehog,
  hedgeknight,
  oldturtle,
  golem,
  gatekeeper,
  jelly,
  jellet,
  jellyking,
  digger,
  fairy,
  bat,
  stormbat,
  catfish,
  ghostknight,
  stoneking,
  salamander,
  firebird,
  cloudguard,
};

/** 그림 버전 하나의 타워·적 텍스처 전부: [이름, 캔버스] */
export function buildStyleSprites(style: PixelStyle): [string, HTMLCanvasElement][] {
  const { prefix, unit } = STYLES[style];
  const prev = Pix.unit;
  Pix.unit = unit;
  const out: [string, HTMLCanvasElement][] = [];
  for (const [kind, make] of Object.entries(TOWER_MAKERS)) for (const lv of [1, 2, 3]) out.push([`${prefix}-${kind}-${lv}`, stylize(make(lv), style).toCanvas()]);
  out.push([`${prefix}-arrow-4`, stylize(heroArcherTower(), style).toCanvas()]);
  for (const [kind, make] of Object.entries(ENEMY_MAKERS)) for (const f of [0, 1, 2, 3]) out.push([`${prefix}-${kind}-${f}`, stylize(make(f), style).toCanvas()]);
  out.push([`${prefix}-raft`, stylize(raft(), style).toCanvas()]);
  for (const id of Object.keys(HERALDS).map(Number)) for (const f of [0, 1, 2, 3]) out.push([`${prefix}-herald-${id}-${f}`, stylize(herald(id, f), style).toCanvas()]);
  Pix.unit = prev;
  return out;
}

/** 화면 아이콘(모든 버전 공용) */
export const ICON_SPRITES: [string, () => Pix][] = [
  ['icon-heart', iconHeart],
  ['icon-coin', iconCoin],
  ['icon-skull', iconSkull],
  ['icon-flag', iconFlag],
  ['icon-lock', iconLock],
];
