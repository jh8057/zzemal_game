// 챕터 전령(컨셉 방향 18차): 챕터마다 그 땅에 어울리는 꼬마가 달려와 적이 온다고 알린다.
// 귀여움이 가장 중요해서 도형으로 그리지 않고 12×15 픽셀을 한 칸씩 직접 찍었다.
// 머리가 몸의 두 배인 2등신, 반짝이 든 큰 눈, 볼터치, 아주 작은 입. 테두리는 검정 대신 부드러운 진갈색.

export const HERALDS: Record<number, string> = {
  1: '숲에 그림자 군단이 몰려와요!',
  2: '개굴! 늪에서 그림자가 잔뜩 기어 나와요!',
  3: '으슬으슬… 고개 위로 서리 그림자가 미끄러져 와요!',
  4: '갱도가 흔들려요! 땅속에서 그림자가 올라와요!',
  5: '별이 깜빡여요… 그림자가 세 군데서 와요!',
  6: '샘이 조용해졌어요… 가시 그림자들이 다가와요!',
  7: '어이~ 다리 건너 물밑 그림자들이 올라온다!',
  8: '기, 기사단 비상! 빈 갑옷들이 일어났어요!',
  9: '앗 뜨거! 잿불 그림자들이 대장간으로 몰려와요!',
  10: '마지막이에요… 그림자 군단 전부가 몰려와요!',
};

/** 전령이 외치는 말(챕터·캐릭터마다 다르다). 다급하지만 귀엽게 */
export const HERALD_LINES: Record<number, string> = {
  1: '도토리 숲에 버섯 도깨비들이 몰려와요!',
  2: '개굴! 늪에서 뭔가 잔뜩 기어 나와요!',
  3: '으슬으슬… 고개 위에서 짐승들이 미끄러져 와요!',
  4: '갱도가 흔들려요! 땅속에서 뭔가 올라와요!',
  5: '별이 깜빡여요… 반짝이는 것들이 세 군데서 와요!',
  6: '샘이 조용해졌어요… 가시 무리가 다가와요!',
  7: '어이~ 다리 건너 물속 녀석들이 올라온다!',
  8: '기, 기사단 비상! 빈 갑옷들이 일어났어요!',
  9: '앗 뜨거! 불의 녀석들이 대장간으로 몰려와요!',
  10: '마지막이에요… 지금까지의 모두가 몰려와요!',
};

// 공통 몸(14×15). h 머리칼 · s 피부 · S 피부 그늘 · w 눈 반짝이 · e 눈 · b 볼터치 · m 입 · B 옷 · D 옷 그늘 · f 신발 · o 테두리
// 머리 10줄 · 몸 4줄의 아기 비율. 눈은 얼굴 아래쪽에 크게, 입은 연분홍 작은 웃음.
const BASE = [
  '..............',
  '....oooooo....',
  '..oohhhhhhoo..',
  '.ohhhhhhhhhho.',
  '.ohhhhhhhhhho.',
  'ohhhshhhhshhho',
  'ohssssssssssho',
  'osswesssswesso',
  'osseesssseesso',
  'obbsssmmsssbbo',
  '.osssssssssso.',
  '...oBBBBBBo...',
  '..osBBBBBBso..',
  '...oDBBBBDo...',
  '...ofo..ofo...',
];

interface Look {
  hair: string;
  body: string;
  bodyD: string;
  /** 모자·소품: 줄 번호 → 14글자(. 은 그대로 둔다) */
  over: Record<number, string>;
  /** 이 캐릭터만 쓰는 색 */
  colors: Record<string, string>;
}

const LOOKS: Record<number, Look> = {
  // 1 도토리 모자, 주황 웃옷
  1: {
    hair: '#a8683a',
    body: '#f0a04a',
    bodyD: '#c8743a',
    over: {
      0: '......oo......',
      1: '....ookkoo....',
      2: '..occcccccco..',
      3: '.occCcCcCcCco.',
      4: '.oddddddddddo.',
    },
    colors: { k: '#5a3a22', c: '#b07a44', C: '#8a5a30', d: '#6e4626' },
  },
  // 2 개구리 우비 후드
  2: {
    hair: '#6cc25a',
    body: '#6cc25a',
    bodyD: '#4a9a42',
    over: {
      0: '.ooo......ooo.',
      1: 'owEgo....ogEwo',
      2: 'oggggooooggggo',
      3: 'oggggggggggggo',
      4: 'oggggggggggggo',
      5: 'og..........go',
      6: 'og..........go',
      7: 'og..........go',
      8: 'og..........go',
    },
    colors: { g: '#6cc25a', E: '#2a1e2e' },
  },
  // 3 방울 털모자, 분홍 귀마개
  3: {
    hair: '#a8683a',
    body: '#e85a6a',
    bodyD: '#b83a50',
    over: {
      0: '......oo......',
      1: '.....owwo.....',
      2: '...ooWWWWoo...',
      3: '..oWWWWWWWWo..',
      4: '.orrrrrrrrrro.',
      5: 'orRrRrRrRrRrro',
      7: 'p............p',
      8: 'p............p',
    },
    colors: { W: '#f4f6fc', r: '#e85a6a', R: '#ffffff', p: '#ff9ab4' },
  },
  // 4 노란 안전모와 이마 등불
  4: {
    hair: '#4a3428',
    body: '#5a8ad0',
    bodyD: '#3e66a8',
    over: {
      1: '....oooooo....',
      2: '...oyyLLyyo...',
      3: '..oyyyLLyyyo..',
      4: '.oyyyyyyyyyyo.',
      5: 'oYYYYYYYYYYYYo',
    },
    colors: { y: '#ffd84a', Y: '#e0a830', L: '#fff8d0' },
  },
  // 5 별 고깔모자
  5: {
    hair: '#ffe08a',
    body: '#8a64d8',
    bodyD: '#6648b0',
    over: {
      0: '........o.....',
      1: '....oooPPoo...',
      2: '..ooPPPP*PPo..',
      3: '.oPPPPPPPPPPo.',
      4: '.oPP*PPPPP*Po.',
      5: 'oppppppppppppo',
    },
    colors: { P: '#8a64d8', p: '#5e44a0', '*': '#ffe066' },
  },
  // 6 꽃 화관, 연분홍 원피스
  6: {
    hair: '#ffd27a',
    body: '#fff0f4',
    bodyD: '#f4c4d4',
    over: {
      3: '.oPgYgPgYgPgo.',
    },
    colors: { P: '#ff8aa8', Y: '#ffe066', g: '#6cc25a' },
  },
  // 7 세일러 모자, 줄무늬 옷, 빨간 리본
  7: {
    hair: '#f0a04a',
    body: '#ffffff',
    bodyD: '#d8e0f0',
    over: {
      1: '....oooooo....',
      2: '..ooWWWWWWoo..',
      3: '.oWWWWWWWWWWo.',
      4: '.oNNNNNNNNNNo.',
      11: '......RR......',
      12: '....NNNNNN....',
    },
    colors: { W: '#ffffff', N: '#3a5aa8', R: '#e8505a' },
  },
  // 8 은 투구와 빨간 깃털, 파란 옷
  8: {
    hair: '#a8683a',
    body: '#4a7ae0',
    bodyD: '#3458b0',
    over: {
      0: '.....orro.....',
      1: '....oorroo....',
      2: '..ooMMrrMMoo..',
      3: '.oMMMMnnMMMMo.',
      4: '.oMMMMnnMMMMo.',
      5: 'onnnnnnnnnnnno',
      12: '......YY......',
    },
    colors: { M: '#dcd6e8', n: '#a8a0bc', r: '#ff6a7a', Y: '#ffd84a' },
  },
  // 9 이마 위 고글, 가죽 앞치마
  9: {
    hair: '#f06a3a',
    body: '#8a5a3a',
    bodyD: '#6a4228',
    over: {
      4: '.okGGkkkkGGko.',
      5: '...GG....GG...',
      12: '....aaaaaa....',
      13: '.....aaaa.....',
    },
    colors: { k: '#4a3020', G: '#ffb347', a: '#e8c89a' },
  },
  // 10 구름 후드와 금빛 고리, 하늘색 옷
  10: {
    hair: '#fff6d8',
    body: '#c8ecfa',
    bodyD: '#98cce8',
    over: {
      1: '...ooo..ooo...',
      2: '..oCCCooCCCo..',
      3: '.oCCCCCCCCCCo.',
      4: 'oCCCCCCCCCCCCo',
      5: 'oCC........CCo',
      6: 'oC..........Co',
      0: '....YYYYYY....',
    },
    colors: { C: '#ffffff', Y: '#ffe066' },
  },
};

const COMMON: Record<string, string> = {
  o: '#3b2a3a',
  s: '#ffe4d0',
  S: '#f4c8ae',
  w: '#ffffff',
  e: '#2a1e2e',
  b: '#ff8fa3',
  m: '#e87888',
  f: '#6e4a3a',
};

/** 전령 한 장(4프레임: 0 서기, 1·3 반쯤 뜀, 2 가장 높이). 위로 2픽셀 여유를 둔 14×17 캔버스 */
export function heraldCanvas(id: number, frame: number): HTMLCanvasElement {
  const L = LOOKS[id] ?? LOOKS[1];
  const rows = BASE.map((r, i) => {
    const o = L.over[i];
    if (!o) return r;
    return [...r].map((c, x) => (o[x] && o[x] !== '.' ? o[x] : c)).join('');
  });
  const pal: Record<string, string> = { ...COMMON, h: L.hair, B: L.body, D: L.bodyD, ...L.colors };
  // 모자 안쪽 덮개 색과 겹치지 않게: 눈·피부 기호는 늘 공통색
  pal.s = COMMON.s;
  pal.e = COMMON.e;
  const lift = [0, 1, 2, 1][frame];
  const cv = document.createElement('canvas');
  cv.width = 14;
  cv.height = 17;
  const ctx = cv.getContext('2d')!;
  // 바닥 그림자(뛰어오르면 작아진다)
  ctx.fillStyle = 'rgba(30, 20, 50, 0.28)';
  ctx.fillRect(4 + Math.floor(lift / 2), 16, 6 - lift, 1);
  rows.forEach((r, y) => {
    [...r].forEach((c, x) => {
      if (c === '.' || c === ' ') return;
      const col = pal[c];
      if (!col) return;
      ctx.fillStyle = col;
      ctx.fillRect(x, y + 2 - lift, 1, 1);
    });
  });
  return cv;
}
