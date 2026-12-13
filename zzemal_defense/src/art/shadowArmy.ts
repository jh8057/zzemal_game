// 그림자 군단(2026-12-13 그림 방향 7차, 사용자 선택): 적은 빛을 잃은 그림자다.
// 그림 방향 8차(잉크 고딕): 빛바랜 어두운 몸에 굵은 먹선과 빗금 명암, 눈만 빛난다.
// 움직임은 8프레임 걸음(다리는 엉덩이 축 회전, 몸은 내려앉고 기울기, 팔·꼬리는 반대·늦게).
// 모양은 100×100 상자, 왼쪽을 본다, 땅은 y=88. 부위에 무리(group)를 붙이면 프레임마다 다리·날개가 움직인다.
import { ENEMIES, type EnemyKind } from '../config';

type Ctx = CanvasRenderingContext2D;
type Pt = [number, number];
type Group = 'body' | 'legA' | 'legB' | 'wing' | 'wingB' | 'tail' | 'arm';

interface Part {
  p: Path2D;
  g?: Group;
}

interface Look {
  parts: Part[];
  /** 빛나는 눈 [x, y, 반지름] */
  eyes: [number, number, number][];
  /** 눈빛 색 */
  eye: string;
  /** 테두리 빛 색 */
  rim: string;
  /** 위에 더 그릴 빛(등불·수정 등) */
  glow?: { x: number; y: number; r: number; color: string }[];
  /** 공중(발밑 연기·그림자 없음) */
  fly?: boolean;
}

// ---------- 모양 도구 ----------

/** 꼭짓점 사이 가운데를 2차 곡선으로 잇는 둥근 다각형(r이 작을수록 모서리가 날카롭다) */
function smooth(pts: Pt[], r = 0.5): Path2D {
  const p = new Path2D();
  const n = pts.length;
  const mid = (a: Pt, b: Pt): Pt => [a[0] + (b[0] - a[0]) * r, a[1] + (b[1] - a[1]) * r];
  const m = mid(pts[n - 1], pts[0]);
  p.moveTo(m[0], m[1]);
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const mm = mid(a, pts[(i + 1) % n]);
    p.quadraticCurveTo(a[0], a[1], mm[0], mm[1]);
  }
  p.closePath();
  return p;
}

/** 꼭짓점을 그대로 잇는 각진 다각형 */
function poly(pts: Pt[]): Path2D {
  const p = new Path2D();
  pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
  p.closePath();
  return p;
}

function ell(cx: number, cy: number, rx: number, ry: number, rot = 0): Path2D {
  const p = new Path2D();
  p.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2);
  return p;
}

/** 굵기 w인 막대(창·지팡이) */
function stick(x1: number, y1: number, x2: number, y2: number, w: number): Path2D {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const l = Math.hypot(dx, dy) || 1;
  const nx = (-dy / l) * (w / 2);
  const ny = (dx / l) * (w / 2);
  return poly([
    [x1 + nx, y1 + ny],
    [x2 + nx, y2 + ny],
    [x2 - nx, y2 - ny],
    [x1 - nx, y1 - ny],
  ]);
}

/** 가시 돋친 둥근 등(중심 cx,cy, 반지름 rx·ry, 각도 a0→a1 사이에 가시 n개) */
function spikyArc(cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, n: number, k: number, close: Pt[]): Path2D {
  const pts: Pt[] = [];
  for (let i = 0; i <= n * 2; i++) {
    const a = a0 + ((a1 - a0) * i) / (n * 2);
    const s = i % 2 ? k : 1;
    pts.push([cx + Math.cos(a) * rx * s, cy + Math.sin(a) * ry * s]);
  }
  return poly([...pts, ...close]);
}

/** 해진 옷자락 아래끝(왼쪽 x0 → 오른쪽 x1, 땅 y, 톱니 n개) */
function ragged(x0: number, x1: number, y: number, n: number, depth: number): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i <= n * 2; i++) out.push([x1 - ((x1 - x0) * i) / (n * 2), i % 2 ? y - depth : y]);
  return out;
}

const legs = (a: Pt[], b: Pt[]): Part[] => [
  { p: smooth(a, 0.35), g: 'legA' },
  { p: smooth(b, 0.35), g: 'legB' },
];

// ---------- 테두리 빛과 눈 색(무리별) ----------
const VIOLET = '#c9a7ff';
const FROST = '#a8e4ff';
const EMBER = '#ffa060';
const MOSS = '#a8f0a0';
const CRYSTAL = '#8ff7ff';
const GOLD = '#ffd27a';

// ---------- 모양 ----------

const LOOKS: Record<string, Look> = {
  // 그림자 졸병: 두건 쓴 구부정한 창병
  grunt: {
    parts: [
      ...legs([[39, 62], [49, 62], [47, 88], [38, 88]], [[53, 62], [63, 62], [65, 88], [56, 88]]),
      { p: smooth([[36, 42], [52, 32], [66, 40], [72, 62], [68, 72], [36, 72], [30, 60]], 0.45) },
      { p: smooth([[28, 34], [36, 20], [50, 16], [64, 22], [76, 14], [68, 30], [58, 40], [38, 42]], 0.45) },
      { p: stick(10, 44, 62, 70, 3.2), g: 'arm' },
      { p: poly([[4, 40], [16, 43], [11, 50]]), g: 'arm' },
      { p: smooth([[36, 50], [52, 48], [48, 60], [30, 58]], 0.5), g: 'arm' },
    ],
    eyes: [
      [38, 30, 2.4],
      [46, 30, 2.4],
    ],
    eye: '#ffb347',
    rim: VIOLET,
  },
  // 그림자 척후병: 몸을 숙이고 달리는 두건 쓴 빠른 병사, 뒤로 날리는 망토
  scout: {
    parts: [
      ...legs([[36, 58], [47, 60], [34, 88], [23, 88]], [[50, 58], [60, 58], [76, 82], [66, 88]]),
      { p: smooth([[50, 34], [72, 28], [96, 32], [82, 42], [60, 52]], 0.4), g: 'tail' },
      { p: smooth([[30, 40], [46, 32], [62, 40], [58, 62], [38, 64]], 0.45) },
      { p: smooth([[20, 34], [28, 20], [42, 18], [56, 26], [46, 42], [28, 44]], 0.45) },
      { p: smooth([[30, 46], [42, 48], [24, 60], [14, 58]], 0.4), g: 'arm' },
      { p: poly([[16, 54], [2, 58], [16, 60]]), g: 'arm' },
    ],
    eyes: [
      [27, 33, 2.2],
      [34, 33, 2.2],
    ],
    eye: '#ffe066',
    rim: VIOLET,
  },
  // 그림자 방패병: 큰 방패를 앞세운 느린 중갑병
  shield: {
    parts: [
      ...legs([[48, 76], [58, 76], [58, 88], [46, 88]], [[66, 76], [76, 76], [78, 88], [66, 88]]),
      { p: smooth([[40, 34], [64, 30], [82, 44], [84, 78], [44, 80]], 0.45) },
      { p: smooth([[44, 16], [58, 12], [68, 20], [66, 34], [46, 36]], 0.5) },
      { p: poly([[54, 13], [62, 0], [63, 15]]) },
      { p: smooth([[18, 30], [48, 26], [50, 80], [34, 92], [18, 80]], 0.3), g: 'arm' },
    ],
    eyes: [
      [50, 22, 2],
      [57, 22, 2],
    ],
    eye: '#7dffb0',
    rim: VIOLET,
  },
  // 가시 갑옷 짐승: 등에 가시가 돋은 낮은 짐승(단단함)
  spiker: {
    parts: [
      ...legs([[30, 76], [40, 76], [40, 88], [28, 88]], [[64, 76], [74, 76], [76, 88], [64, 88]]),
      { p: spikyArc(54, 70, 36, 30, Math.PI * 1.02, Math.PI * 1.98, 7, 1.32, [[86, 80], [24, 80]]) },
      { p: smooth([[6, 72], [20, 58], [32, 64], [30, 78], [12, 78]], 0.45) },
    ],
    eyes: [[17, 65, 2.4]],
    eye: '#ff6a4a',
    rim: VIOLET,
  },
  // 갈라지는 그림자: 흘러내리는 덩어리(쓰러지면 나뉜다)
  splitter: {
    parts: [
      { p: new Path2D('M12,86 C8,60 26,28 50,26 C74,28 92,58 88,86 C80,80 74,90 64,84 C58,92 48,84 42,90 C34,82 22,92 12,86 Z') },
      { p: ell(80, 30, 6, 6), g: 'tail' },
      { p: ell(22, 34, 4, 4), g: 'tail' },
    ],
    eyes: [
      [38, 52, 2.6],
      [52, 47, 3],
      [63, 56, 2.2],
    ],
    eye: '#b2ff59',
    rim: MOSS,
  },
  // 그림자 조각: 갈라져 나온 작은 덩어리
  shard: {
    parts: [{ p: new Path2D('M50,36 C64,50 78,64 76,77 C74,88 26,88 24,77 C22,64 36,50 50,36 Z') }],
    eyes: [
      [43, 68, 2.6],
      [56, 68, 2.6],
    ],
    eye: '#b2ff59',
    rim: MOSS,
  },
  // 땅굴 그림자: 큰 발톱으로 땅을 파고드는 굽은 짐승
  digger: {
    parts: [
      { p: smooth([[20, 84], [24, 58], [44, 40], [70, 42], [86, 62], [90, 86]], 0.5) },
      { p: smooth([[4, 68], [20, 56], [32, 62], [26, 74]], 0.45) },
      { p: poly([[12, 74], [22, 68], [30, 80], [8, 88], [14, 82], [6, 84]]), g: 'legA' },
      { p: poly([[70, 76], [82, 72], [86, 88], [68, 88]]), g: 'legB' },
      { p: ell(40, 88, 22, 4) },
    ],
    eyes: [[17, 61, 2.2]],
    eye: '#ffb347',
    rim: VIOLET,
  },
  // 그림자 주술사: 등불 지팡이로 주변 그림자를 되살린다(치유)
  shaman: {
    parts: [
      { p: stick(24, 22, 26, 88, 3), g: 'arm' },
      { p: poly([[36, 30], [60, 28], [72, 82], ...ragged(30, 72, 88, 5, 6).slice(1, -1), [28, 82]]) },
      { p: smooth([[30, 32], [44, 10], [62, 12], [68, 32], [50, 40]], 0.5) },
      { p: smooth([[34, 46], [46, 44], [30, 56], [24, 52]], 0.5), g: 'arm' },
      { p: ell(25, 20, 6, 7), g: 'arm' },
    ],
    eyes: [
      [42, 26, 2],
      [50, 26, 2],
    ],
    eye: '#7dffb0',
    rim: MOSS,
    glow: [{ x: 25, y: 20, r: 14, color: '#8cffb0' }],
  },
  // 그림자 까마귀: 날개를 펼친 빠른 새(공중)
  crow: {
    parts: [
      { p: new Path2D('M52,48 C40,34 28,24 14,22 C20,30 24,36 32,40 C26,42 24,44 24,48 C34,48 42,50 48,52 Z'), g: 'wingB' },
      { p: poly([[66, 50], [90, 42], [86, 52], [92, 60]]), g: 'tail' },
      { p: ell(54, 50, 17, 10, -0.15) },
      { p: ell(36, 45, 9, 8) },
      { p: poly([[30, 42], [16, 47], [30, 50]]) },
      { p: new Path2D('M48,46 C44,28 60,10 82,8 C76,18 74,26 68,32 C74,32 78,34 80,38 C70,40 62,46 56,50 Z'), g: 'wing' },
    ],
    eyes: [[34, 44, 2.2]],
    eye: '#d46bff',
    rim: VIOLET,
    fly: true,
  },

  // ---------- 보스 ----------
  // 그림자 거인: 팔이 땅에 닿는 거대한 몸
  giant: {
    parts: [
      ...legs([[34, 66], [46, 66], [46, 88], [33, 88]], [[54, 66], [66, 66], [67, 88], [54, 88]]),
      { p: smooth([[24, 30], [76, 30], [86, 44], [80, 66], [20, 66], [14, 44]], 0.4) },
      { p: smooth([[14, 38], [26, 40], [22, 72], [6, 72]], 0.5), g: 'arm' },
      { p: ell(12, 78, 10, 9), g: 'arm' },
      { p: smooth([[74, 40], [86, 38], [94, 72], [78, 72]], 0.5), g: 'arm' },
      { p: ell(88, 78, 10, 9), g: 'arm' },
      { p: smooth([[40, 12], [60, 12], [63, 32], [37, 32]], 0.4) },
      { p: poly([[38, 16], [30, 4], [44, 13]]) },
      { p: poly([[62, 16], [70, 4], [56, 13]]) },
    ],
    eyes: [
      [45, 22, 2.6],
      [55, 22, 2.6],
    ],
    eye: '#ff3b3b',
    rim: EMBER,
  },
  // 망령: 해진 망토의 거대한 그림자, 긴 손톱
  wraith: {
    parts: [
      { p: poly([[34, 26], [66, 26], [80, 52], [90, 88], ...ragged(10, 90, 88, 6, 8).slice(1, -1), [10, 88], [22, 52]]) },
      { p: smooth([[30, 30], [40, 12], [60, 10], [70, 28], [50, 36]], 0.5) },
      { p: poly([[34, 22], [22, 2], [42, 16]]) },
      { p: poly([[66, 20], [80, 0], [62, 14]]) },
      { p: smooth([[30, 40], [42, 44], [16, 66], [6, 62]], 0.4), g: 'arm' },
      { p: poly([[8, 60], [0, 70], [6, 64], [2, 74], [10, 66], [10, 76], [14, 64]]), g: 'arm' },
    ],
    eyes: [
      [44, 26, 2.8],
      [56, 26, 2.8],
    ],
    eye: '#ff3b3b',
    rim: EMBER,
  },
  // 얼음 왕관 망령: 망령 + 얼음 가시 왕관
  wraithCrown: {
    parts: [] as Part[],
    eyes: [
      [44, 26, 2.8],
      [56, 26, 2.8],
    ],
    eye: '#a8e4ff',
    rim: FROST,
  },
  // 늪 두꺼비: 납작 엎드린 큰 짐승
  toad: {
    parts: [
      { p: smooth([[16, 74], [30, 72], [26, 88], [6, 88]], 0.4), g: 'legA' },
      { p: smooth([[70, 70], [92, 76], [96, 88], [66, 88]], 0.4), g: 'legB' },
      { p: new Path2D('M10,84 C6,56 26,34 52,34 C80,34 96,58 92,84 Z') },
      { p: ell(30, 36, 10, 9) },
      { p: ell(56, 31, 10, 9) },
    ],
    eyes: [
      [30, 35, 3],
      [56, 30, 3],
    ],
    eye: '#d4ff4a',
    rim: MOSS,
  },
  // 가시덤불 마녀: 가시 왕관과 덩굴 채찍
  witch: {
    parts: [
      { p: poly([[42, 30], [58, 30], [70, 56], [84, 88], [76, 82], [70, 88], [62, 82], [54, 88], [46, 82], [38, 88], [30, 82], [16, 88], [30, 56]]) },
      { p: poly([[30, 56], [24, 54], [28, 60]]) },
      { p: poly([[70, 56], [78, 52], [72, 60]]) },
      { p: smooth([[42, 22], [58, 22], [60, 36], [40, 36]], 0.4) },
      { p: ell(50, 15, 7, 8) },
      { p: poly([[42, 10], [44, 0], [47, 8], [50, -2], [53, 8], [56, 0], [58, 10]]) },
      { p: new Path2D('M42,30 C30,34 20,40 10,30 C6,24 8,18 14,16 C10,22 12,28 18,30 C26,32 34,28 40,26 Z'), g: 'arm' },
    ],
    eyes: [
      [47, 15, 2],
      [53, 15, 2],
    ],
    eye: '#b2ff59',
    rim: MOSS,
  },
  // 그림자 늑대: 갈기가 곤두선 늑대
  wolf: {
    parts: [
      ...legs([[30, 60], [40, 60], [38, 88], [30, 88]], [[72, 60], [82, 62], [84, 88], [74, 88]]),
      {
        p: smooth(
          [[4, 46], [14, 36], [22, 28], [22, 12], [30, 24], [34, 16], [38, 28], [44, 26], [48, 32], [54, 28], [58, 34], [72, 36], [86, 44], [98, 66], [90, 62], [86, 56], [84, 66], [60, 66], [40, 66], [24, 58], [14, 52], [6, 52]],
          0.42,
        ),
      },
      { p: smooth([[88, 50], [100, 58], [96, 72], [90, 60]], 0.4), g: 'tail' },
    ],
    eyes: [[18, 38, 2.8]],
    eye: '#a8e4ff',
    rim: FROST,
  },
  // 그림자 곰: 등이 솟은 큰 곰
  bear: {
    parts: [
      ...legs([[24, 64], [38, 64], [38, 88], [22, 88]], [[64, 64], [78, 64], [80, 88], [64, 88]]),
      { p: smooth([[20, 52], [30, 34], [52, 24], [76, 30], [90, 48], [86, 70], [24, 72]], 0.45) },
      { p: smooth([[2, 52], [12, 36], [26, 34], [32, 46], [26, 60], [10, 60]], 0.45) },
      { p: ell(20, 32, 5, 5) },
    ],
    eyes: [[13, 44, 2.6]],
    eye: '#ff8a3c',
    rim: EMBER,
  },
  // 수정 거인: 등에 수정이 돋은 각진 거인
  crystal: {
    parts: [
      ...legs([[32, 66], [46, 66], [46, 88], [30, 88]], [[56, 66], [70, 66], [72, 88], [56, 88]]),
      { p: poly([[22, 34], [44, 26], [74, 30], [88, 48], [80, 68], [22, 68], [14, 50]]) },
      { p: poly([[14, 42], [26, 44], [20, 76], [4, 72]]), g: 'arm' },
      { p: poly([[76, 44], [88, 42], [96, 72], [80, 76]]), g: 'arm' },
      { p: poly([[40, 10], [60, 12], [62, 30], [38, 30]]) },
      { p: poly([[50, 30], [56, 6], [62, 30]]) },
      { p: poly([[64, 32], [78, 10], [76, 36]]) },
      { p: poly([[74, 38], [94, 24], [86, 46]]) },
    ],
    eyes: [
      [45, 20, 2.4],
      [55, 20, 2.4],
    ],
    eye: '#8ff7ff',
    rim: CRYSTAL,
    glow: [
      { x: 58, y: 16, r: 10, color: '#8ff7ff' },
      { x: 80, y: 22, r: 10, color: '#8ff7ff' },
    ],
  },
  // 날개 달린 문지기: 고리 후광과 창, 큰 날개(공중)
  gate: {
    parts: [
      { p: new Path2D('M46,40 C30,26 14,18 2,20 C8,30 10,38 16,44 C8,46 6,52 8,58 C20,54 30,56 40,60 Z'), g: 'wingB' },
      { p: new Path2D('M54,40 C70,26 86,18 98,20 C92,30 90,38 84,44 C92,46 94,52 92,58 C80,54 70,56 60,60 Z'), g: 'wing' },
      { p: poly([[42, 34], [58, 34], [66, 70], ...ragged(34, 66, 82, 4, 6).slice(1, -1), [34, 70]]) },
      { p: ell(50, 24, 8, 9) },
      { p: stick(26, 14, 34, 84, 3), g: 'arm' },
      { p: poly([[24, 4], [30, 16], [22, 16]]), g: 'arm' },
      (() => {
        const p = new Path2D();
        p.ellipse(50, 10, 13, 4, 0, 0, Math.PI * 2);
        p.ellipse(50, 10, 9, 2, 0, Math.PI * 2, 0, true);
        return { p };
      })(),
    ],
    eyes: [
      [47, 24, 2],
      [53, 24, 2],
    ],
    eye: '#ffe9a0',
    rim: GOLD,
    fly: true,
  },
  // 거북 망령: 가시 등딱지
  turtle: {
    parts: [
      ...legs([[24, 70], [36, 70], [36, 88], [24, 88]], [[64, 70], [76, 70], [76, 88], [64, 88]]),
      { p: smooth([[4, 66], [12, 56], [24, 60], [22, 72], [10, 74]], 0.45) },
      { p: poly([[84, 68], [98, 72], [84, 78]]) },
      { p: spikyArc(52, 74, 38, 44, Math.PI * 1.0, Math.PI * 2.0, 6, 1.14, [[90, 74], [14, 74]]) },
    ],
    eyes: [[11, 63, 2.4]],
    eye: '#7dffb0',
    rim: MOSS,
  },
  // 심연의 메기: 수염 긴 큰 물고기(물속으로 숨는다)
  catfish: {
    parts: [
      { p: poly([[80, 58], [98, 40], [94, 60], [98, 80]]), g: 'tail' },
      { p: new Path2D('M8,62 C12,44 34,38 56,42 C72,44 84,52 86,60 C84,70 70,78 54,78 C34,80 12,76 8,62 Z') },
      { p: poly([[40, 44], [56, 26], [62, 44]]) },
      { p: poly([[44, 76], [54, 88], [58, 76]]), g: 'legA' },
      { p: new Path2D('M12,66 C4,70 2,78 6,86 L8,85 C6,78 8,72 14,68 Z'), g: 'arm' },
      { p: new Path2D('M14,58 C4,52 0,44 2,36 L4,36 C4,44 8,50 16,55 Z'), g: 'arm' },
    ],
    eyes: [[22, 54, 2.6]],
    eye: '#8ff7ff',
    rim: FROST,
  },
  // 빈 갑옷 기사: 투구 틈에서만 빛이 새어 나온다
  knight: {
    parts: [
      ...legs([[38, 70], [48, 70], [48, 88], [36, 88]], [[54, 70], [64, 70], [66, 88], [54, 88]]),
      { p: smooth([[34, 36], [66, 36], [70, 72], [30, 72]], 0.3) },
      { p: smooth([[24, 34], [40, 30], [40, 46], [22, 46]], 0.5) },
      { p: smooth([[60, 30], [76, 34], [78, 46], [60, 46]], 0.5) },
      { p: smooth([[40, 12], [60, 12], [62, 34], [38, 34]], 0.35) },
      { p: new Path2D('M56,12 C66,0 80,4 86,14 C76,10 68,12 62,18 Z') },
      { p: stick(16, 26, 16, 86, 5), g: 'arm' },
      { p: stick(8, 34, 24, 34, 4), g: 'arm' },
    ],
    eyes: [
      [45, 24, 2],
      [53, 24, 2],
    ],
    eye: '#a8e4ff',
    rim: FROST,
  },
  // 잿불 도롱뇽: 등에 불꽃 지느러미, 말린 꼬리
  lizard: {
    parts: [
      ...legs([[26, 70], [34, 70], [30, 88], [20, 88]], [[60, 70], [68, 70], [72, 88], [62, 88]]),
      { p: new Path2D('M74,68 C90,68 98,58 94,48 C90,42 84,46 86,52 C88,58 82,62 72,60 Z'), g: 'tail' },
      { p: new Path2D('M6,66 C8,56 20,52 30,54 C44,50 62,52 76,58 C80,66 74,74 60,76 C44,78 24,78 12,74 Z') },
      { p: poly([[30, 54], [34, 40], [40, 52], [46, 36], [52, 52], [58, 40], [62, 54], [68, 46], [70, 58]]) },
    ],
    eyes: [[14, 60, 2.4]],
    eye: '#ffd24a',
    rim: EMBER,
    glow: [{ x: 50, y: 46, r: 16, color: '#ff8a3c' }],
  },
  // 잿빛 불새: 넓은 날개와 긴 꼬리깃(공중)
  bird: {
    parts: [
      { p: new Path2D('M50,46 C36,30 20,22 4,24 C12,32 16,40 24,44 C14,46 12,50 14,56 C28,52 40,54 48,56 Z'), g: 'wingB' },
      { p: new Path2D('M58,56 C72,64 84,74 98,72 C90,80 78,82 66,76 C72,86 66,92 60,90 C58,78 54,68 52,60 Z'), g: 'tail' },
      { p: ell(52, 52, 14, 10, -0.3) },
      { p: ell(38, 40, 8, 7) },
      { p: poly([[32, 38], [20, 40], [32, 44]]) },
      { p: poly([[38, 34], [36, 22], [42, 32], [46, 24], [44, 36]]) },
      { p: new Path2D('M52,46 C54,26 70,10 92,8 C84,18 82,26 76,30 C84,32 86,36 86,40 C74,42 64,46 58,52 Z'), g: 'wing' },
    ],
    eyes: [[36, 39, 2.2]],
    eye: '#ffd24a',
    rim: EMBER,
    fly: true,
  },
};
// 얼음 왕관 망령 = 망령 + 얼음 가시 왕관
LOOKS.wraithCrown.parts = [...LOOKS.wraith.parts, { p: poly([[36, 12], [38, -2], [43, 8], [50, -4], [57, 8], [62, -2], [64, 12]]) }];

/** 적 종류 → 모양(같은 모양을 쓰는 보스는 테두리·눈 색으로 구분) */
const LOOK_OF: Record<EnemyKind, { look: string; rim?: string; eye?: string }> = {
  mushroom: { look: 'grunt' },
  squirrel: { look: 'scout' },
  turtle: { look: 'shield' },
  hedgehog: { look: 'spiker' },
  jelly: { look: 'splitter' },
  jellet: { look: 'shard' },
  digger: { look: 'digger' },
  fairy: { look: 'shaman' },
  bat: { look: 'crow' },
  giant: { look: 'giant' },
  shadow: { look: 'wraith' },
  toad: { look: 'toad' },
  queen: { look: 'witch' },
  wolf: { look: 'wolf' },
  snowking: { look: 'wraithCrown' },
  mole: { look: 'digger', rim: EMBER, eye: '#ff3b3b' },
  bear: { look: 'bear' },
  golem: { look: 'crystal' },
  gatekeeper: { look: 'gate' },
  hedgeknight: { look: 'spiker', rim: EMBER },
  oldturtle: { look: 'turtle' },
  jellyking: { look: 'splitter', rim: EMBER, eye: '#ff3b3b' },
  catfish: { look: 'catfish' },
  ghostknight: { look: 'knight' },
  stoneking: { look: 'giant', rim: GOLD, eye: '#ffd27a' },
  salamander: { look: 'lizard' },
  firebird: { look: 'bird' },
  stormbat: { look: 'crow', rim: FROST, eye: '#a8e4ff' },
  cloudguard: { look: 'gate', rim: '#ffffff', eye: '#ffffff' },
};

/** 이 적이 공중에서 그려지는지(모양 기준) */
export function shadowLookFlies(kind: EnemyKind): boolean {
  return !!LOOKS[LOOK_OF[kind].look].fly;
}

/** 걸음 한 바퀴의 프레임 수 */
export const ENEMY_FRAMES = 8;

type Gait = 'walk' | 'blob' | 'fly' | 'swim' | 'glide';
interface Rig {
  gait: Gait;
  /** 무리별 회전 중심과 크기 */
  pivot: Partial<Record<Group, { x: number; y: number; h: number; w: number }>>;
}
const RIGS = new WeakMap<Look, Rig>();
let probe: Ctx | null = null;

/** 부위 묶음의 둘레 상자(점 찍어 재기, 한 번만) */
function bounds(paths: Path2D[]): { x0: number; y0: number; x1: number; y1: number } {
  if (!probe) {
    const c = document.createElement('canvas');
    c.width = c.height = 4;
    probe = c.getContext('2d')!;
  }
  let x0 = 999, y0 = 999, x1 = -999, y1 = -999;
  for (let y = -10; y <= 104; y += 1)
    for (let x = -4; x <= 104; x += 1)
      if (paths.some((p) => probe!.isPointInPath(p, x, y))) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
  return { x0, y0, x1, y1 };
}

function rigOf(L: Look, name: string): Rig {
  let r = RIGS.get(L);
  if (r) return r;
  const groups = new Set(L.parts.map((q) => q.g).filter(Boolean) as Group[]);
  const gait: Gait = L.fly ? 'fly' : name === 'splitter' || name === 'shard' ? 'blob' : name === 'catfish' ? 'swim' : groups.has('legA') && groups.has('legB') ? 'walk' : 'glide';
  const pivot: Rig['pivot'] = {};
  for (const g of groups) {
    const b = bounds(L.parts.filter((q) => q.g === g).map((q) => q.p));
    const w = b.x1 - b.x0;
    const h = b.y1 - b.y0;
    // 다리·팔은 위 가운데(엉덩이·어깨), 꼬리·망토는 몸 쪽(왼쪽) 가운데, 날개는 뿌리(y=50)
    if (g === 'legA' || g === 'legB' || g === 'arm') pivot[g] = { x: (b.x0 + b.x1) / 2, y: b.y0, w, h };
    else if (g === 'tail') pivot[g] = { x: b.x0, y: (b.y0 + b.y1) / 2, w, h };
    else pivot[g] = { x: 50, y: 50, w, h };
  }
  r = { gait, pivot };
  RIGS.set(L, r);
  return r;
}

function rotAbout(m: DOMMatrix, x: number, y: number, rad: number): DOMMatrix {
  return m.translateSelf(x, y).rotateSelf((rad * 180) / Math.PI).translateSelf(-x, -y);
}

/** 프레임 f(0~7)의 몸 전체 변환과 부위별 변환.
 *  걷기: 다리가 엉덩이를 축으로 앞뒤로 흔들리고, 다리가 벌어질수록 몸이 내려앉고(두 걸음에 두 번), 몸은 앞으로 기운다.
 *  팔은 다리와 반대로, 꼬리·망토는 반 박자 늦게 따라온다. 덩어리는 눌렸다 늘어나고, 새는 날개를 내려친다. */
function pose(L: Look, name: string, f: number): { body: DOMMatrix; part: (q: Part) => DOMMatrix } {
  const rig = rigOf(L, name);
  const th = (f / ENEMY_FRAMES) * Math.PI * 2;
  const body = new DOMMatrix();
  const legAmp = 0.42;
  const legH = rig.pivot.legA?.h ?? 14;
  if (rig.gait === 'walk') {
    const a = legAmp * Math.sin(th);
    const drop = legH * (1 - Math.cos(a)); // 다리가 벌어지면 몸이 내려앉는다
    body.translateSelf(0, drop - 1.2);
    rotAbout(body, 50, 88, -0.05 - 0.035 * Math.cos(2 * th)); // 앞으로 기울고 걸음마다 끄덕
  } else if (rig.gait === 'blob') {
    const sq = Math.sin(th);
    body.translateSelf(50, 88).scaleSelf(1 - 0.1 * sq, 1 + 0.12 * sq).skewXSelf(-6 * Math.cos(th)).translateSelf(-50, -88);
  } else if (rig.gait === 'glide') {
    body.translateSelf(0, -1.5 + 1.5 * Math.cos(th));
    rotAbout(body, 50, 88, -0.04 + 0.035 * Math.sin(th));
  } else if (rig.gait === 'swim') {
    body.translateSelf(0, 2 * Math.sin(th));
    rotAbout(body, 50, 60, 0.06 * Math.sin(th));
  } else {
    // 날개를 내려칠 때 몸이 살짝 솟는다
    body.translateSelf(0, -3 * Math.sin(th));
    rotAbout(body, 50, 50, 0.05 * Math.cos(th));
  }
  const part = (q: Part): DOMMatrix => {
    const m = new DOMMatrix();
    const pv = q.g ? rig.pivot[q.g] : undefined;
    if (!q.g || !pv) return m;
    switch (q.g) {
      case 'legA':
      case 'legB': {
        const ph = q.g === 'legA' ? th : th + Math.PI;
        const a = (rig.gait === 'walk' ? legAmp : 0.25) * Math.sin(ph);
        // 앞으로 내딛는 다리만 들어 올린다
        const lift = Math.max(0, Math.cos(ph)) * Math.min(5, pv.h * 0.22);
        m.translateSelf(0, -lift);
        rotAbout(m, pv.x, pv.y, a);
        break;
      }
      case 'arm':
        rotAbout(m, pv.x, pv.y, -0.16 * Math.sin(th) + (rig.gait === 'walk' ? 0.03 * Math.cos(2 * th) : 0));
        break;
      case 'tail':
        rotAbout(m, pv.x, pv.y, (rig.gait === 'swim' ? 0.3 : 0.16) * Math.sin(th - 1.1));
        break;
      case 'wing':
      case 'wingB': {
        // 위로 펼쳤다가 몸 아래까지 내려친다
        const s = q.g === 'wing' ? 0.25 + 0.75 * Math.cos(th) : 0.3 + 0.6 * Math.cos(th - 0.3);
        m.translateSelf(0, 50).scaleSelf(1, s).translateSelf(0, -50);
        break;
      }
    }
    return m;
  };
  return { body, part };
}

function moved(q: Part, body: DOMMatrix, part: (q: Part) => DOMMatrix): Path2D {
  const p = new Path2D();
  p.addPath(q.p, body.multiply(part(q)));
  return p;
}

function hexRgb(h: string): [number, number, number] {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function mixHex(a: string, b: string, t: number): string {
  const [r1, g1, b1] = hexRgb(a);
  const [r2, g2, b2] = hexRgb(b);
  const c = (x: number, y: number) => Math.round(x + (y - x) * t);
  return `rgb(${c(r1, r2)},${c(g1, g2)},${c(b1, b2)})`;
}

const INK = '#0b0807';

/** 100×100 상자(땅 y=88)에 그림자 하나를 잉크 고딕으로 그린다(그림 방향 8차):
 *  빛바랜 어두운 몸 + 빗금 명암 + 굵은 먹선 + 빛나는 눈. 무리 색은 몸빛에 은은하게만 섞는다 */
function drawShadowLook(ctx: Ctx, L: Look, name: string, rim: string, eye: string, f: number, boss: boolean): void {
  const { body, part } = pose(L, name, f);
  const paths = L.parts.map((q) => moved(q, body, part));
  if (!L.fly) {
    // 땅에 번진 먹 그림자
    ctx.fillStyle = 'rgba(8,4,4,0.42)';
    ctx.beginPath();
    ctx.ellipse(50, 89, 30, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(8,4,4,0.3)';
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.arc(26 + i * 12 + Math.sin(f + i) * 2, 88 + (i % 2), 2 + ((i + f) % 3), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // 몸빛: 위가 조금 밝은 빛바랜 어둠, 무리 색을 은은히
  const top = mixHex(rim, boss ? '#3a1612' : '#2a2226', 0.72);
  const g = ctx.createLinearGradient(0, 0, 0, 92);
  g.addColorStop(0, top);
  g.addColorStop(1, boss ? '#1c0a08' : '#151013');
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  // 바깥 먹선(두껍게) → 부위마다 칠하고 안쪽 먹선
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5.2;
  for (const p of paths) ctx.stroke(p);
  for (const p of paths) {
    ctx.fillStyle = g;
    ctx.fill(p);
    ctx.lineWidth = 2.2;
    ctx.stroke(p);
  }
  // 빗금 명암: 오른쪽 아래일수록 촘촘한 먹 빗금
  const all = new Path2D();
  for (const p of paths) all.addPath(p);
  ctx.save();
  ctx.clip(all);
  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.lineWidth = 1.1;
  for (let k = -60; k < 160; k += 4) {
    ctx.beginPath();
    ctx.moveTo(k + 40, 20);
    ctx.lineTo(k - 20, 110);
    ctx.stroke();
  }
  // 왼쪽 위만 빗금을 걷어 낸 듯 밝게(빛이 닿는 면)
  const hl = ctx.createLinearGradient(10, 10, 70, 80);
  hl.addColorStop(0, mixHex(rim, '#2a2226', 0.45));
  hl.addColorStop(0.35, 'rgba(0,0,0,0)');
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = hl;
  ctx.fillRect(-10, -10, 120, 120);
  ctx.globalAlpha = 1;
  ctx.restore();
  // 다시 안쪽 먹선(빗금 위로)
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  for (const p of paths) ctx.stroke(p);
  // 등불·수정 같은 빛
  for (const gl of L.glow ?? []) {
    const c = body.transformPoint(new DOMPoint(gl.x, gl.y));
    const rg = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, gl.r);
    rg.addColorStop(0, gl.color);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.6 + 0.15 * Math.sin((f / ENEMY_FRAMES) * Math.PI * 4);
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(c.x, c.y, gl.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  // 빛나는 눈(몸과 함께 움직인다)
  for (const [x, y, r] of L.eyes) {
    const c = body.transformPoint(new DOMPoint(x, y));
    const rg = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, r * 4);
    rg.addColorStop(0, eye);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(c.x, c.y, r * 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff4d0';
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, r * 0.9, r * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** 적 그림 한 장(정사각형 S). 100×100 상자 기준으로 땅은 y≈84(장면이 originY 0.75에 맞춘다) */
export function drawShadowEnemy(kind: EnemyKind, frame: number, size: number): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const ctx = cv.getContext('2d')!;
  const def = ENEMIES[kind];
  const o = LOOK_OF[kind];
  const L = LOOKS[o.look];
  const boss = !!def.boss;
  // 먹선과 걸음 움직임이 가장자리에서 잘리지 않게 88%로 줄여 가운데 둔다
  const k = (size / 100) * 0.88;
  ctx.translate(size / 2, (84 / 100) * size);
  ctx.scale(k, k);
  ctx.translate(-50, -88);
  if (boss) {
    // 보스: 뒤에 붉은 기운
    const rg = ctx.createRadialGradient(50, 52, 8, 50, 52, 56);
    rg.addColorStop(0, 'rgba(200,40,30,0.28)');
    rg.addColorStop(1, 'rgba(255,70,70,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(-10, -10, 120, 120);
  }
  drawShadowLook(ctx, L, o.look, o.rim ?? L.rim, o.eye ?? L.eye, frame % ENEMY_FRAMES, boss);
  return cv;
}

/** 이 적의 실루엣(첫 프레임 부위들, 100×100 상자·땅 y=88). 작전 지도 말에 새길 때 쓴다 */
export function shadowLookPaths(kind: EnemyKind): Path2D[] {
  return LOOKS[LOOK_OF[kind].look].parts.map((q) => q.p);
}
