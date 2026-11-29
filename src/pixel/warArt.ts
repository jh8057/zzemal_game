// 전쟁 중인 챕터의 어두운 겉모습(2026-11-29 컨셉 방향 17차).
// 밝은 맵 그림을 바탕으로 색을 빼고 어둡게 한 뒤, 불탄 자국·부서진 목책·꽂힌 화살·쓰러진 깃발을 얹는다.
// 화면에서는 이 그림을 밝은 맵 위에 겹쳐 두었다가, 챕터를 깨면 서서히 걷어 낸다.
import type { World } from '../logic/world';
import { hash } from './pix';

export interface WarLayer {
  canvas: HTMLCanvasElement;
  /** 불이 타는 곳(타일 좌표, 칸 가운데 바닥) */
  fires: { x: number; y: number }[];
}

/** 테마별 전쟁 색: 하늘·땅에 깔리는 연기 빛과 불빛 */
const WAR_TINT: Record<string, { smoke: [number, number, number]; glow: [number, number, number] }> = {
  default: { smoke: [52, 40, 64], glow: [255, 120, 50] },
  snow: { smoke: [40, 48, 74], glow: [255, 130, 70] },
  starlight: { smoke: [30, 24, 56], glow: [255, 120, 80] },
  volcano: { smoke: [56, 28, 28], glow: [255, 100, 40] },
  sky: { smoke: [70, 62, 84], glow: [255, 150, 70] },
};

export function renderWarLayer(bright: HTMLCanvasElement, w: World, unit: number, theme: string): WarLayer {
  const W = bright.width;
  const H = bright.height;
  const T = Math.round(16 * unit);
  const u = Math.max(1, Math.round(unit));
  const s = (n: number) => Math.round(n * unit);
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext('2d')!;
  ctx.drawImage(bright, 0, 0);

  // 1. 불 놓을 자리: 길에서 가까운 나무와 풀밭 몇 곳(맵마다 같은 자리)
  const fires: { x: number; y: number }[] = [];
  const nearPath = (x: number, y: number, r: number) => w.map.pathTiles.some((p) => Math.abs(p.x - x) <= r && Math.abs(p.y - y) <= r);
  const cands: { x: number; y: number; h: number }[] = [];
  for (let y = 0; y < w.map.height; y++)
    for (let x = 0; x < w.map.width; x++) {
      const t = w.map.terrain[y][x];
      if ((t === 'tree' || t === 'grass' || t === 'flower') && !w.isPath({ x, y }) && nearPath(x, y, 2)) cands.push({ x, y, h: hash(x, y, 91) + (t === 'tree' ? -0.3 : 0) });
    }
  cands.sort((a, b) => a.h - b.h);
  for (const c of cands) {
    if (fires.length >= 5) break;
    if (fires.some((f) => Math.abs(f.x - c.x) + Math.abs(f.y - c.y) < 4)) continue;
    fires.push({ x: c.x, y: c.y });
  }

  // 2. 색을 빼고 어둡게, 연기 빛으로 물들인 뒤 불 주변만 붉게 비춘다
  const tint = WAR_TINT[theme] ?? WAR_TINT.default;
  const img = ctx.getImageData(0, 0, W, H);
  const d = img.data;
  for (let Y = 0; Y < H; Y++)
    for (let X = 0; X < W; X++) {
      const i = (Y * W + X) * 4;
      const r = d[i];
      const g = d[i + 1];
      const b = d[i + 2];
      const lum = 0.3 * r + 0.59 * g + 0.11 * b;
      // 채도 70% 빼기 → 52% 밝기 → 연기 색 25% 섞기
      let nr = (r * 0.3 + lum * 0.7) * 0.52;
      let ng = (g * 0.3 + lum * 0.7) * 0.52;
      let nb = (b * 0.3 + lum * 0.7) * 0.52;
      nr = nr * 0.75 + tint.smoke[0] * 0.25;
      ng = ng * 0.75 + tint.smoke[1] * 0.25;
      nb = nb * 0.75 + tint.smoke[2] * 0.25;
      // 불빛: 가까운 불일수록 주황으로
      let glow = 0;
      for (const f of fires) {
        const dx = X - (f.x + 0.5) * T;
        const dy = Y - (f.y + 0.7) * T;
        const dist = Math.sqrt(dx * dx + dy * dy) / (T * 2.2);
        if (dist < 1) glow = Math.max(glow, (1 - dist) ** 2);
      }
      // 디더로 빛 경계를 픽셀답게
      const dith = ((Math.floor(X / u) + Math.floor(Y / u)) % 2) * 0.06;
      glow = Math.max(0, glow - dith) * 0.55;
      d[i] = nr + (tint.glow[0] - nr) * glow;
      d[i + 1] = ng + (tint.glow[1] - ng) * glow;
      d[i + 2] = nb + (tint.glow[2] - nb) * glow;
    }
  ctx.putImageData(img, 0, 0);

  // 3. 전쟁의 흔적(픽셀 단위로 직접 그린다)
  const px = (x: number, y: number, w2: number, h2: number, c: string) => {
    ctx.fillStyle = c;
    ctx.fillRect(Math.round(x), Math.round(y), Math.max(u, Math.round(w2)), Math.max(u, Math.round(h2)));
  };
  const free = (x: number, y: number) => {
    const t = w.map.terrain[y]?.[x];
    return (t === 'grass' || t === 'flower') && !w.isPath({ x, y });
  };

  // 불탄 자국: 불 자리와 길가 풀밭에 검게 그을린 얼룩
  const scar = (cx: number, cy: number, r: number) => {
    for (let yy = -r; yy <= r; yy += u)
      for (let xx = -r; xx <= r; xx += u) {
        const n = hash(Math.floor((cx + xx) / u), Math.floor((cy + yy) / u), 92);
        const k = (xx * xx + yy * yy) / (r * r);
        if (k < 0.55 + n * 0.45) px(cx + xx, cy + yy, u, u, k < 0.3 ? '#16101a' : n < 0.5 ? '#241a22' : '#2e2228');
      }
  };
  for (const f of fires) scar((f.x + 0.5) * T, (f.y + 0.8) * T, s(7));
  for (let y = 0; y < w.map.height; y++)
    for (let x = 0; x < w.map.width; x++) {
      if (!free(x, y) || !nearPath(x, y, 1)) continue;
      const h = hash(x, y, 93);
      if (h < 0.12) scar((x + 0.3 + hash(x, y, 94) * 0.4) * T, (y + 0.4 + hash(x, y, 95) * 0.4) * T, s(4));
      else if (h < 0.24) {
        // 부서진 목책: 기운 말뚝 두세 개와 부러진 가로대
        const bx = x * T + s(3);
        const by = y * T + s(6);
        for (let k = 0; k < 3; k++) {
          const lean = k === 1 ? s(1) : 0;
          px(bx + k * s(4) + lean, by - (k === 2 ? s(2) : s(5)), s(1.4), k === 2 ? s(5) : s(8), '#3a2618');
          px(bx + k * s(4) + lean, by - (k === 2 ? s(2) : s(5)), s(1.4), s(1), '#5a3c24');
        }
        px(bx, by - s(2), s(7), s(1.2), '#4a301c');
      } else if (h < 0.34) {
        // 땅에 꽂힌 화살 몇 대
        for (let k = 0; k < 3; k++) {
          const ax = x * T + s(3 + hash(x, y, 96 + k) * 10);
          const ay = y * T + s(6 + hash(x, y, 99 + k) * 6);
          px(ax, ay, s(0.8), s(4), '#2a1c14');
          px(ax - s(0.8), ay - s(1), s(2.4), s(1.2), '#c8c0b0');
        }
      } else if (h < 0.4) {
        // 쓰러진 깃발: 부러진 장대와 찢긴 붉은 천
        const bx = x * T + s(2);
        const by = y * T + s(11);
        px(bx, by, s(11), s(1), '#3a2618');
        px(bx + s(7), by - s(4), s(5), s(4), '#7a1e2a');
        px(bx + s(8), by - s(3), s(2), s(1), '#a8343e');
        px(bx + s(11), by - s(4), s(1), s(2), '#3a1218');
      }
    }

  // 야영지 둘레: 급하게 세운 목책(전선)
  const c = w.map.camp;
  for (let dy = -1; dy <= 1; dy++)
    for (let dx = -1; dx <= 1; dx++) {
      const x = c.x + dx;
      const y = c.y + dy;
      if ((dx || dy) && free(x, y)) {
        const bx = x * T + s(2);
        const by = y * T + s(12);
        for (let k = 0; k < 4; k++) {
          px(bx + k * s(3.5), by - s(7), s(1.5), s(7), '#4a301c');
          px(bx + k * s(3.5), by - s(8), s(1.5), s(1), '#8a6a4a');
        }
        px(bx, by - s(4), s(12), s(1.2), '#3a2414');
      }
    }

  return { canvas: cv, fires };
}
