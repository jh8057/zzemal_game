// 맵 테마 색과 하늘 띠 색(치비 카툰 맵 src/art/toonMap.ts가 쓴다).
// 예전 픽셀 맵 그리기(renderPixelMap)는 쓰이지 않아 지웠다.

/** 나무 그림 계열(테마마다 다른 나무) */
export type TreeTheme = 'forest' | 'swamp' | 'snow' | 'autumn' | 'night' | 'meadow' | 'sea' | 'ruins' | 'volcano' | 'sky';

export interface MapPalette {
  grass: string[];
  grassLight: string;
  grassDark: string;
  tuft: string;
  voidA: string;
  voidB: string;
  cliffTop: string;
  cliff: string;
  cliffDark: string;
  water: string;
  waterMid: string;
  waterWave: string;
  foam: string;
  hillTop: string;
  hillLight: string;
  hillDirt: string;
  hillEdgeDirt: string;
  hillEdge: string;
  hillShadow: string;
  road: string;
  roadDark: string;
  roadLight: string;
  roadEdge: string;
  plank: string;
  plankGap: string;
  rail: string;
  flowers: string[];
  swamp: string;
  swampDark: string;
  mud: string;
  mudEdge: string;
  ice: string;
  iceLight: string;
  rockTop: string;
  rockLight: string;
  rockFace: string;
  rockFaceDark: string;
  tunnel: string;
  tree: TreeTheme;
}

const BASE: MapPalette = {
  grass: ['#5fb24a', '#69bd52', '#57a845'],
  grassLight: '#86d064',
  grassDark: '#4a9a3c',
  tuft: '#3e8a34',
  voidA: '#3b3560',
  voidB: '#443d6c',
  cliffTop: '#a8825a',
  cliff: '#8a6644',
  cliffDark: '#664a32',
  water: '#3a8fe0',
  waterMid: '#58a9ee',
  waterWave: '#9ad4fa',
  foam: '#e8f8ff',
  hillTop: '#7ccf5c',
  hillLight: '#a2e27e',
  hillDirt: '#9a7450',
  hillEdgeDirt: '#76563a',
  hillEdge: '#2e6a2a',
  hillShadow: '#4c9a3e',
  road: '#d8b47c',
  roadDark: '#c49e68',
  roadLight: '#e8cc98',
  roadEdge: '#9a7448',
  plank: '#a8743e',
  plankGap: '#6e4a28',
  rail: '#3a2414',
  flowers: ['#ffffff', '#ffd84a', '#ff6f8f', '#b48aff'],
  swamp: '#5f7a3e',
  swampDark: '#465e2c',
  mud: '#8a6a42',
  mudEdge: '#5e4428',
  ice: '#bfe6f6',
  iceLight: '#f2fbff',
  rockTop: '#a9a2bb',
  rockLight: '#d0cadc',
  rockFace: '#6e6884',
  rockFaceDark: '#4e4964',
  tunnel: '#2a2236',
  tree: 'forest',
};

/** 테마별 맵 색 */
export const MAP_PALETTES: Record<string, MapPalette> = {
  forest: BASE,
  swamp: {
    ...BASE,
    grass: ['#6a9a4a', '#73a352', '#629046'],
    grassLight: '#8ab866',
    grassDark: '#55803e',
    tuft: '#4a7436',
    hillTop: '#86b462',
    hillLight: '#a4cc7c',
    hillShadow: '#5a8a42',
    water: '#3f8a8a',
    waterMid: '#5aa4a0',
    waterWave: '#8cccc4',
    swamp: '#3f7a3a',
    swampDark: '#2a5a2a',
    mud: '#9a6a3a',
    mudEdge: '#6a4422',
    tree: 'swamp',
  },
  snow: {
    ...BASE,
    grass: ['#e8eef6', '#dfe7f1', '#f2f6fb'],
    grassLight: '#ffffff',
    grassDark: '#c8d4e2',
    tuft: '#a9b8cc',
    voidA: '#2c3a5c',
    voidB: '#33446a',
    cliffTop: '#9aa8c0',
    cliff: '#7a88a4',
    cliffDark: '#5a6684',
    hillTop: '#f6f9fc',
    hillLight: '#ffffff',
    hillDirt: '#9aa8c0',
    hillEdgeDirt: '#7a88a4',
    hillEdge: '#8a9ab4',
    hillShadow: '#c4d0de',
    road: '#c8b494',
    roadDark: '#b4a080',
    roadLight: '#dccaaa',
    roadEdge: '#8a7a64',
    flowers: ['#ffffff', '#cfe8ff', '#ffc8d8', '#d8ccff'],
    tree: 'snow',
  },
  autumn: {
    ...BASE,
    grass: ['#c8a85a', '#d2b264', '#bc9c52'],
    grassLight: '#e4c87a',
    grassDark: '#a88a44',
    tuft: '#8a6e34',
    voidA: '#4a2a3a',
    voidB: '#563244',
    hillTop: '#dcc070',
    hillLight: '#f0d68a',
    hillShadow: '#a88a44',
    road: '#b48a5a',
    roadDark: '#9e764a',
    roadLight: '#c89c6c',
    roadEdge: '#6e4a2a',
    flowers: ['#ff8a4a', '#ffd04a', '#e8506a', '#ffffff'],
    tree: 'autumn',
  },
  // 5챕터 별빛 수정 들판: 달빛에 젖은 청록 들판, 연보라 돌길
  starlight: {
    ...BASE,
    grass: ['#5a8c7c', '#62947f', '#558676'],
    grassLight: '#7cb4a0',
    grassDark: '#4a7668',
    tuft: '#3e665a',
    voidA: '#1e1838',
    voidB: '#261e44',
    cliffTop: '#7a6e9a',
    cliff: '#5a5080',
    cliffDark: '#3e3660',
    water: '#2f5fa8',
    waterMid: '#4a7ec4',
    waterWave: '#8ab4ec',
    foam: '#d8e8ff',
    hillTop: '#6aa08c',
    hillLight: '#8cc4ae',
    hillDirt: '#6a5a80',
    hillEdgeDirt: '#4e4266',
    hillEdge: '#2e4a48',
    hillShadow: '#4c7a6a',
    road: '#b4a8c8',
    roadDark: '#9e92b4',
    roadLight: '#cec4de',
    roadEdge: '#6e6488',
    flowers: ['#ffffff', '#fff4a8', '#9fe8f7', '#d8b4ff'],
    tree: 'night',
  },
  // 6챕터 샘물 초원: 싱그러운 봄 풀밭, 밝은 모랫길
  meadow: {
    ...BASE,
    grass: ['#74c850', '#7ed25a', '#6abc4a'],
    grassLight: '#a4e47a',
    grassDark: '#5caa40',
    tuft: '#4a9a38',
    voidA: '#3a5a6a',
    voidB: '#426474',
    hillTop: '#8ed866',
    hillLight: '#b4ec8a',
    hillShadow: '#5cac44',
    road: '#e4c88c',
    roadDark: '#d0b276',
    roadLight: '#f2dcaa',
    roadEdge: '#a8865a',
    water: '#38b8d8',
    waterMid: '#62d0e6',
    waterWave: '#b4f0f8',
    flowers: ['#ffffff', '#ffe066', '#ff9ab4', '#c8a8ff'],
    tree: 'meadow',
  },
  // 7챕터 물결 군도: 모래빛 섬, 맑은 청록 바다
  sea: {
    ...BASE,
    grass: ['#8cc86a', '#96d072', '#82bc62'],
    grassLight: '#b4e08a',
    grassDark: '#70aa54',
    tuft: '#5e9a48',
    voidA: '#1e5a6a',
    voidB: '#246878',
    cliffTop: '#e8d4a0',
    cliff: '#c8ac78',
    cliffDark: '#a08454',
    water: '#2aa8b8',
    waterMid: '#4cc4cc',
    waterWave: '#9ae8e4',
    foam: '#f0fff8',
    hillTop: '#a4d880',
    hillLight: '#c4ec9e',
    hillShadow: '#76b058',
    road: '#f0dca8',
    roadDark: '#e0c890',
    roadLight: '#fff0c8',
    roadEdge: '#b49a68',
    plank: '#b4844a',
    flowers: ['#ffffff', '#ffe066', '#ff8a9a', '#7ae0ff'],
    tree: 'sea',
  },
  // 8챕터 옛 성터: 이끼 낀 잿빛 풀밭, 돌 포장길
  ruins: {
    ...BASE,
    grass: ['#7a9a6a', '#82a272', '#728e62'],
    grassLight: '#a0bc88',
    grassDark: '#62805a',
    tuft: '#54704c',
    voidA: '#3a4458',
    voidB: '#424e64',
    cliffTop: '#a8a2b0',
    cliff: '#7e7888',
    cliffDark: '#5a5664',
    hillTop: '#8eae7a',
    hillLight: '#acc894',
    hillDirt: '#8a8478',
    hillEdgeDirt: '#6a6458',
    hillEdge: '#4a6040',
    hillShadow: '#66845a',
    road: '#b4aea4',
    roadDark: '#9a9488',
    roadLight: '#ccc6bc',
    roadEdge: '#6e6a62',
    flowers: ['#ffffff', '#d8d0ff', '#ffe066', '#c8a8ff'],
    tree: 'ruins',
  },
  // 9챕터 용암 기슭: 잿빛 화산토, 검은 현무암 길
  volcano: {
    ...BASE,
    grass: ['#8a7a6e', '#927f72', '#827266'],
    grassLight: '#a89488',
    grassDark: '#726458',
    tuft: '#5e5048',
    voidA: '#3a1e22',
    voidB: '#46242a',
    cliffTop: '#7a5a4e',
    cliff: '#5a3e36',
    cliffDark: '#3e2a26',
    hillTop: '#9a8678',
    hillLight: '#b4a092',
    hillDirt: '#6a4e42',
    hillEdgeDirt: '#4e3830',
    hillEdge: '#4a3a32',
    hillShadow: '#6e5e52',
    road: '#5a4e4c',
    roadDark: '#4a403e',
    roadLight: '#6e6260',
    roadEdge: '#2e2626',
    flowers: ['#ffb347', '#ff6a3a', '#ffe066', '#ffffff'],
    tree: 'volcano',
  },
  // 10챕터 구름 위: 금빛 풀밭, 흰 구름 바다
  sky: {
    ...BASE,
    grass: ['#c4d888', '#cce090', '#b8cc7e'],
    grassLight: '#e4f0aa',
    grassDark: '#a8bc72',
    tuft: '#94aa62',
    voidA: '#f4f0f8',
    voidB: '#e4e0f0',
    cliffTop: '#ffffff',
    cliff: '#e8e4f4',
    cliffDark: '#c8c2dc',
    hillTop: '#d4e698',
    hillLight: '#ecf6b8',
    hillDirt: '#e8e4f4',
    hillEdgeDirt: '#c8c2dc',
    hillEdge: '#98aa6a',
    hillShadow: '#aec07a',
    road: '#f2e2b0',
    roadDark: '#e4d098',
    roadLight: '#fff4d0',
    roadEdge: '#c4a868',
    water: '#8ab4ec',
    waterMid: '#a8c8f2',
    flowers: ['#ffffff', '#ffe066', '#ffb4cc', '#d8c8ff'],
    tree: 'sky',
  },
};

/** 챕터 컨셉 색 하늘(맵 바깥, 위→아래 그라데이션). 그림 방향 6차 */
const SKIES: Record<string, { bands: string[]; stars?: boolean }> = {
  dusk: { bands: ['#3a2a5e', '#6a3a6e', '#b4566a', '#e8865a', '#f6b86a'] }, // 노을
  starlight: { bands: ['#140f30', '#22184a', '#382a6c', '#523a88', '#6e4c9c'], stars: true }, // 별이 뜬 밤 보라
  meadow: { bands: ['#6ec0e8', '#8ed0ec', '#b4e2e4', '#d4efc4', '#e6f6b0'] }, // 연둣빛 봄 하늘
  forest: { bands: ['#5aa8e8', '#78bcee', '#9ccff2', '#c0e2f4', '#e0f2f6'] }, // 맑은 아침 하늘색
  snow: { bands: ['#1e2a5a', '#34407a', '#5a5e96', '#a07aa8', '#e8a8bc'] }, // 차가운 새벽 남색 → 연분홍
  autumn: { bands: ['#d8783a', '#e8924a', '#f2ae5a', '#f6c672', '#f8dc96'] }, // 늦은 오후 호박색
  sea: { bands: ['#1e6a8a', '#2a8aa0', '#3caab4', '#6ac8c4', '#a8e4d8'] }, // 바다 청록
  ruins: { bands: ['#4a5468', '#5e6a7e', '#768294', '#909aa8', '#acb4be'] }, // 흐린 회청
  volcano: { bands: ['#2a1418', '#4a1e1e', '#7a2a22', '#b4442a', '#e07a3a'] }, // 붉은 연기
  sky: { bands: ['#f6c46a', '#f8d488', '#fae2a8', '#fcecc8', '#fff6e4'] }, // 금빛 새벽
};

/** 테마 색(치비 카툰 맵도 같이 쓴다) */
export function mapPalette(theme: string): MapPalette {
  return MAP_PALETTES[theme] ?? BASE;
}

/** 테마 하늘 띠 색 */
export function skyBands(theme: string): string[] {
  return (SKIES[theme] ?? SKIES.forest).bands;
}
