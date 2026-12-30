// 맵 테마 색과 하늘 띠 색(치비 카툰 맵 src/art/toonMap.ts가 쓴다).
// 예전 픽셀 맵 그리기(renderPixelMap)는 쓰이지 않아 지웠다.

/** 나무 그림 계열(테마마다 다른 나무) */
export type TreeTheme = 'forest' | 'swamp' | 'snow' | 'autumn' | 'night' | 'meadow' | 'sea' | 'ruins' | 'volcano' | 'sky';

export interface MapPalette {
  grass: string[];
  grassLight: string;
  grassDark: string;
  tuft: string;
  cliff: string;
  water: string;
  waterWave: string;
  hillTop: string;
  hillLight: string;
  hillDirt: string;
  hillEdge: string;
  road: string;
  roadDark: string;
  roadLight: string;
  roadEdge: string;
  plank: string;
  plankGap: string;
  rail: string;
  flowers: string[];
  swamp: string;
  mud: string;
  ice: string;
  iceLight: string;
  rockLight: string;
  rockFace: string;
  tree: TreeTheme;
}

const BASE: MapPalette = {
  grass: ['#91b977', '#a4cd88', '#80a96d'],
  grassLight: '#d4df9a',
  grassDark: '#6f9a67',
  tuft: '#3e8a34',
  cliff: '#8a6644',
  water: '#3a8fe0',
  waterWave: '#9ad4fa',
  hillTop: '#7ccf5c',
  hillLight: '#a2e27e',
  hillDirt: '#9a7450',
  hillEdge: '#2e6a2a',
  road: '#dfc79a',
  roadDark: '#c49e68',
  roadLight: '#e8cc98',
  roadEdge: '#b0ad78',
  plank: '#a8743e',
  plankGap: '#6e4a28',
  rail: '#3a2414',
  flowers: ['#ffffff', '#ffd84a', '#ff6f8f', '#b48aff'],
  swamp: '#5f7a3e',
  mud: '#8a6a42',
  ice: '#bfe6f6',
  iceLight: '#f2fbff',
  rockLight: '#d0cadc',
  rockFace: '#6e6884',
  tree: 'forest',
};

/** 테마별 맵 색 */
export const MAP_PALETTES: Record<string, MapPalette> = {
  forest: BASE,
  swamp: {
    ...BASE,
    grass: ['#81aaa0', '#afd0b7', '#527f79'],
    grassLight: '#afd0b7',
    grassDark: '#527f79',
    tuft: '#4a7436',
    hillTop: '#86b462',
    hillLight: '#a4cc7c',
    water: '#497f84',
    waterWave: '#8cccc4',
    swamp: '#3f7a3a',
    mud: '#87947c',
    tree: 'swamp',
    road: '#b9c5aa',
    roadDark: '#859e8d',
    roadLight: '#e2e1bd',
    roadEdge: '#7b9c8c',
    rockFace: '#637d7a',
  },
  snow: {
    ...BASE,
    grass: ['#d6e9f0', '#f7fbff', '#b6d1df'],
    grassLight: '#f7fbff',
    grassDark: '#b6d1df',
    tuft: '#a9b8cc',
    cliff: '#7a88a4',
    hillTop: '#f6f9fc',
    hillLight: '#ffffff',
    hillDirt: '#9aa8c0',
    hillEdge: '#8a9ab4',
    road: '#cde1e6',
    roadDark: '#abc5d1',
    roadLight: '#f1f8f9',
    roadEdge: '#b0cbd7',
    flowers: ['#ffffff', '#cfe8ff', '#ffc8d8', '#d8ccff'],
    tree: 'snow',
    rockFace: '#91b0c5',
  },
  autumn: {
    ...BASE,
    grass: ['#d3a26f', '#efc591', '#aa7858'],
    grassLight: '#efc591',
    grassDark: '#aa7858',
    tuft: '#8a6e34',
    hillTop: '#d6b185',
    hillLight: '#f0d68a',
    road: '#d7b18a',
    roadDark: '#b58a64',
    roadLight: '#f0d1ab',
    roadEdge: '#ae865d',
    flowers: ['#ff8a4a', '#ffd04a', '#e8506a', '#ffffff'],
    tree: 'autumn',
    rockFace: '#956e5c',
  },
  // 5챕터 별빛 수정 들판: 달빛에 젖은 청록 들판, 연보라 돌길
  starlight: {
    ...BASE,
    grass: ['#8589b7', '#b3b7e0', '#61678d'],
    grassLight: '#b3b7e0',
    grassDark: '#61678d',
    tuft: '#3e665a',
    cliff: '#5a5080',
    water: '#536b9a',
    waterWave: '#8ab4ec',
    hillTop: '#9a9dc5',
    hillLight: '#8cc4ae',
    hillDirt: '#6a5a80',
    hillEdge: '#2e4a48',
    road: '#b9b5d1',
    roadDark: '#9294b6',
    roadLight: '#e0d8eb',
    roadEdge: '#8688ac',
    flowers: ['#ffffff', '#fff4a8', '#9fe8f7', '#d8b4ff'],
    tree: 'night',
    rockFace: '#7176a6',
  },
  // 6챕터 샘물 초원: 싱그러운 봄 풀밭, 밝은 모랫길
  meadow: {
    ...BASE,
    grass: ['#a8ca88', '#d4ebac', '#8eaf74'],
    grassLight: '#d4ebac',
    grassDark: '#8eaf74',
    tuft: '#4a9a38',
    hillTop: '#8ed866',
    hillLight: '#b4ec8a',
    road: '#e3d4a4',
    roadDark: '#b8bc86',
    roadLight: '#f5e7c7',
    roadEdge: '#a5b985',
    water: '#64b7c2',
    waterWave: '#b4f0f8',
    flowers: ['#ffffff', '#ffe066', '#ff9ab4', '#c8a8ff'],
    tree: 'meadow',
    rockFace: '#96a791',
  },
  // 7챕터 물결 군도: 모래빛 섬, 맑은 청록 바다
  sea: {
    ...BASE,
    grass: ['#c4c99b', '#e3e4b8', '#9daf89'],
    grassLight: '#e3e4b8',
    grassDark: '#9daf89',
    tuft: '#5e9a48',
    cliff: '#c8ac78',
    water: '#4fadb2',
    waterWave: '#9ae8e4',
    hillTop: '#a4d880',
    hillLight: '#c4ec9e',
    road: '#ebd7ad',
    roadDark: '#d3b98d',
    roadLight: '#fff0d2',
    roadEdge: '#aab991',
    plank: '#b4844a',
    flowers: ['#ffffff', '#ffe066', '#ff8a9a', '#7ae0ff'],
    tree: 'sea',
    rockFace: '#7e9e9b',
  },
  // 8챕터 옛 성터: 이끼 낀 잿빛 풀밭, 돌 포장길
  ruins: {
    ...BASE,
    grass: ['#a4aaa1', '#d1d2c7', '#7f8e87'],
    grassLight: '#d1d2c7',
    grassDark: '#7f8e87',
    tuft: '#54704c',
    cliff: '#7e7888',
    hillTop: '#aeb9ae',
    hillLight: '#acc894',
    hillDirt: '#8a8478',
    hillEdge: '#4a6040',
    road: '#c4c4bd',
    roadDark: '#9faaa4',
    roadLight: '#e1e0d7',
    roadEdge: '#8d9992',
    flowers: ['#ffffff', '#d8d0ff', '#ffe066', '#c8a8ff'],
    tree: 'ruins',
    rockFace: '#687b7e',
  },
  // 9챕터 용암 기슭: 잿빛 화산토, 검은 현무암 길
  volcano: {
    ...BASE,
    grass: ['#a9867a', '#c9a38b', '#806762'],
    grassLight: '#c9a38b',
    grassDark: '#806762',
    tuft: '#5e5048',
    cliff: '#5a3e36',
    hillTop: '#b39581',
    hillLight: '#b4a092',
    hillDirt: '#6a4e42',
    hillEdge: '#4a3a32',
    road: '#8b7774',
    roadDark: '#6b5656',
    roadLight: '#b1a099',
    roadEdge: '#6f5757',
    flowers: ['#ffb347', '#ff6a3a', '#ffe066', '#ffffff'],
    tree: 'volcano',
    rockFace: '#654b4a',
  },
  // 10챕터 구름 위: 금빛 풀밭, 흰 구름 바다
  sky: {
    ...BASE,
    grass: ['#d5cf9d', '#fff0bd', '#bbb787'],
    grassLight: '#fff0bd',
    grassDark: '#bbb787',
    tuft: '#94aa62',
    cliff: '#e8e4f4',
    hillTop: '#e1d5a6',
    hillLight: '#ecf6b8',
    hillDirt: '#e8e4f4',
    hillEdge: '#98aa6a',
    road: '#ebdbb1',
    roadDark: '#cdb783',
    roadLight: '#fff3d4',
    roadEdge: '#c1b188',
    water: '#8ab4ec',
    flowers: ['#ffffff', '#ffe066', '#ffb4cc', '#d8c8ff'],
    tree: 'sky',
    rockFace: '#aba7ab',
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
