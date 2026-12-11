// 모든 밸런스 수치와 챕터 데이터. 조정은 여기서 한다.
// 이름·수치·맵은 AI 가안이다 (보관함 03-Projects/인디 디펜스 게임/ 결정 기록 11차).

export const TILE = 48;
export const COLS = 20;
export const ROWS = 12;
// 화면 배치: 위 상태 막대 · 가운데 맵(좌우에 일행/적 정보 기둥) · 아래 타워 카드 줄
export const TOP = 44;
export const MAP_X = 160;
export const BOTTOM = 100;
export const WIDTH = COLS * TILE + MAP_X * 2; // 1280
export const HEIGHT = TOP + ROWS * TILE + BOTTOM; // 720

export const CAMP_HP = 20;
export const SELL_RATE = 0.6;
/** 언덕 위 타워의 사거리 보너스(타일) */
export const HILL_RANGE_BONUS = 1.0;
/** 늪길(:) 위를 걷는 적의 속도 배율 */
export const SWAMP_SLOW = 0.6;
/** 얼음길(/) 위를 걷는 적의 속도 배율(미끄러져 빨라진다) */
export const ICE_FAST = 1.35;
/** 수정 밭(+) 위 타워의 피해 증가율 */
export const CRYSTAL_DAMAGE_BONUS = 0.5;
/** 샘(U) 바로 옆(대각선 포함) 타워의 재사용 시간 배율 */
export const SPRING_COOLDOWN = 0.7;
/** 받침돌(P) 위 타워: 사거리 보너스와 피해 증가율 */
export const PEDESTAL_RANGE_BONUS = 1.0;
export const PEDESTAL_DAMAGE_BONUS = 0.5;
/** 다리(H) 위를 건너는 적의 속도 배율(좁은 다리에 줄지어 건넌다) */
export const BRIDGE_SLOW = 0.7;
/** 강을 건넌 적은 이 시간(초) 동안 젖는다 */
export const WET_SECONDS = 4;
/** 젖은 적이 서리 타워에 맞으면 감속 배율에 이 값을 한 번 더 곱한다(더 꽁꽁 언다) */
export const WET_FROST_MUL = 0.7;
/** 불탄 길(h) 위 적이 초마다 받는 피해 */
export const SCORCH_DPS = 12;
/**
 * 화살비(액티브 기술, 2026-12-10): 전투 중 `Q` → 맵 클릭으로 그 자리에 화살을 쏟아붓는다.
 * 피해는 이번 라운드 일반 적 체력 배율을 곱한다(라운드가 갈수록 세짐). 날개 적도 맞는다. 재사용 시간은 전투 시간 기준.
 */
export const ARROW_RAIN = { damage: 40, radius: 1.3, cooldown: 30 };
/**
 * 얼음 숨결(두 번째 액티브 기술, 2026-12-12 가안): 전투 중 `W`로 맵 위 보이는 적 전부를 잠깐 얼린다(멈춤).
 * 보스는 완전히 멈추지 않고 bossFactor만큼 느려진다. 피해는 없다. 재사용 시간은 전투 시간 기준.
 */
export const FROST_BREATH = { seconds: 2.5, bossFactor: 0.5, cooldown: 45 };

// ---------- 타워와 강화 ----------

export type TowerKind = 'arrow' | 'frost' | 'oven' | 'drum' | 'vine' | 'catapult' | 'storm' | 'poison';
export interface TowerLevel {
  /** 이 단계로 올리는 비용(1단계는 건설 비용) */
  cost: number;
  damage: number;
  range: number; // 타일
  cooldown: number; // 초
  splash: number; // 폭발 반경(타일), 0이면 단일 대상
  slow?: number; // 속도 배율
  /** 북 타워: 사거리 안 다른 타워의 피해 증가율(겹치면 가장 큰 값 하나만) */
  buff?: number;
  /** 투석 타워: 이보다 가까운 적은 맞히지 못한다 */
  minRange?: number;
  /** 한 번에 쏘는 화살 수(영웅). 서로 다른 적을 노린다 */
  shots?: number;
  /** 번개 타워: 첫 적을 맞힌 뒤 가까운 적에게 몇 번 더 튀는지(튈 때마다 피해 ×0.8) */
  chain?: number;
  /** 독 타워: 사거리 안 적에게 거는 독(초당 피해, 방어 무시)과 지속 시간 */
  dot?: number;
  dotTime?: number;
}
export interface TowerDef {
  name: string;
  projectileSpeed: number; // 타일/초, 0이면 투사체 없음(주변 파동)
  slowDuration?: number;
  levels: TowerLevel[]; // 1~3단계
  /** 4단계 강화 = 영웅 소환(2026-11-29 컨셉 방향 18차). 챕터마다 부를 수 있는 수가 정해져 있다 */
  hero?: { name: string; level: TowerLevel };
}
export const TOWERS: Record<TowerKind, TowerDef> = {
  arrow: {
    name: '아처 타워',
    projectileSpeed: 10,
    levels: [
      { cost: 50, damage: 10, range: 2.5, cooldown: 0.7, splash: 0 },
      { cost: 45, damage: 16, range: 2.8, cooldown: 0.62, splash: 0 },
      { cost: 80, damage: 25, range: 3.1, cooldown: 0.55, splash: 0 },
    ],
    // 영웅 아처: 화살 두 대를 서로 다른 적에게 쏜다(수치는 AI 가안)
    hero: { name: '영웅 아처 타워', level: { cost: 220, damage: 34, range: 3.6, cooldown: 0.45, splash: 0, shots: 2 } },
  },
  frost: {
    name: '서리 타워',
    projectileSpeed: 0,
    slowDuration: 1.2,
    levels: [
      { cost: 70, damage: 4, range: 2.0, cooldown: 1.0, splash: 0, slow: 0.55 },
      { cost: 55, damage: 7, range: 2.3, cooldown: 1.0, splash: 0, slow: 0.45 },
      { cost: 90, damage: 11, range: 2.6, cooldown: 0.9, splash: 0, slow: 0.35 },
    ],
    hero: { name: '영웅 서리 타워', level: { cost: 200, damage: 18, range: 3.2, cooldown: 0.8, splash: 0, slow: 0.25 } },
  },
  oven: {
    name: '화염 타워',
    projectileSpeed: 5,
    levels: [
      { cost: 100, damage: 30, range: 3.0, cooldown: 2.2, splash: 1.0 },
      { cost: 75, damage: 48, range: 3.2, cooldown: 2.1, splash: 1.1 },
      { cost: 120, damage: 72, range: 3.4, cooldown: 2.0, splash: 1.25 },
    ],
    hero: { name: '영웅 화염 타워', level: { cost: 240, damage: 120, range: 3.8, cooldown: 1.8, splash: 1.6 } },
  },
  drum: {
    name: '북 타워',
    projectileSpeed: 0,
    levels: [
      { cost: 80, damage: 0, range: 1.5, cooldown: 0, splash: 0, buff: 0.25 },
      { cost: 60, damage: 0, range: 1.5, cooldown: 0, splash: 0, buff: 0.4 },
      { cost: 100, damage: 0, range: 2.1, cooldown: 0, splash: 0, buff: 0.5 },
    ],
    hero: { name: '영웅 북 타워', level: { cost: 200, damage: 0, range: 2.6, cooldown: 0, splash: 0, buff: 0.75 } },
  },
  // 덩굴 타워: 길 칸 위에만 짓는다. 그 칸을 지나는 적을 찌르고 느리게 한다
  vine: {
    name: '덩굴 타워',
    projectileSpeed: 0,
    slowDuration: 0.6,
    levels: [
      { cost: 60, damage: 7, range: 0.7, cooldown: 0.4, splash: 0, slow: 0.6 },
      { cost: 50, damage: 12, range: 0.7, cooldown: 0.4, splash: 0, slow: 0.5 },
      { cost: 90, damage: 18, range: 1.2, cooldown: 0.4, splash: 0, slow: 0.45 },
    ],
    hero: { name: '영웅 덩굴 타워', level: { cost: 180, damage: 30, range: 1.6, cooldown: 0.35, splash: 0, slow: 0.35 } },
  },
  // 투석 타워: 아주 멀리 넓게 맞히지만 가까운 적은 못 맞힌다
  catapult: {
    name: '투석 타워',
    projectileSpeed: 4,
    levels: [
      { cost: 110, damage: 55, range: 5.0, cooldown: 3.0, splash: 1.2, minRange: 2.0 },
      { cost: 80, damage: 85, range: 5.5, cooldown: 2.8, splash: 1.3, minRange: 2.0 },
      { cost: 130, damage: 125, range: 6.0, cooldown: 2.6, splash: 1.4, minRange: 2.0 },
    ],
    hero: { name: '영웅 투석 타워', level: { cost: 260, damage: 200, range: 6.8, cooldown: 2.4, splash: 1.7, minRange: 2.0 } },
  },
  // 번개 타워(2026-11-29 컨셉 방향 19차): 번개가 가까운 적에게 튄다. 날개 달린 적도 맞힌다 → 길이 합쳐져 적이 뭉치는 곳
  storm: {
    name: '번개 타워',
    projectileSpeed: 0,
    levels: [
      { cost: 90, damage: 18, range: 2.6, cooldown: 1.3, splash: 0, chain: 2 },
      { cost: 70, damage: 28, range: 2.8, cooldown: 1.2, splash: 0, chain: 3 },
      { cost: 110, damage: 42, range: 3.0, cooldown: 1.1, splash: 0, chain: 4 },
    ],
    hero: { name: '영웅 번개 타워', level: { cost: 240, damage: 60, range: 3.3, cooldown: 0.9, splash: 0, chain: 6 } },
  },
  // 독 타워(19차): 사거리 안 적에게 독을 건다. 독은 방어를 무시한다 → 적이 오래 머무는 긴 길가. 땅 위 적만
  poison: {
    name: '독 타워',
    projectileSpeed: 0,
    levels: [
      { cost: 80, damage: 0, range: 1.8, cooldown: 1.5, splash: 0, dot: 10, dotTime: 3 },
      { cost: 60, damage: 0, range: 2.0, cooldown: 1.5, splash: 0, dot: 16, dotTime: 3 },
      { cost: 100, damage: 0, range: 2.3, cooldown: 1.4, splash: 0, dot: 24, dotTime: 3 },
    ],
    hero: { name: '영웅 독 타워', level: { cost: 230, damage: 0, range: 2.8, cooldown: 1.2, splash: 0, dot: 40, dotTime: 3.5 } },
  },
};
export const MAX_LEVEL = 3;
/** 영웅 단계(4단계) */
export const HERO_LEVEL = 4;
/** 챕터에 heroLimit이 없을 때 부를 수 있는 영웅 수 */
export const HERO_LIMIT_DEFAULT = 1;

/** 타워 단계 수치(4단계는 영웅) */
export function towerLevel(kind: TowerKind, level: number): TowerLevel {
  const def = TOWERS[kind];
  return level >= HERO_LEVEL && def.hero ? def.hero.level : def.levels[Math.min(level, MAX_LEVEL) - 1];
}

/** 받침 있으면 '이', 없으면 '가' */
export function josaIGa(word: string): string {
  const c = word.charCodeAt(word.length - 1) - 0xac00;
  return c >= 0 && c <= 11171 && c % 28 !== 0 ? '이' : '가';
}

/** 단계에 맞는 타워 이름(영웅이면 영웅 이름) */
export function towerName(kind: TowerKind, level: number): string {
  const def = TOWERS[kind];
  return level >= HERO_LEVEL && def.hero ? def.hero.name : def.name;
}

// ---------- 적 ----------

export type EnemyKind = 'mushroom' | 'squirrel' | 'turtle' | 'giant' | 'shadow' | 'toad' | 'queen' | 'wolf' | 'snowking' | 'mole' | 'bear' | 'golem' | 'gatekeeper'
  | 'hedgehog' | 'jelly' | 'jellet' | 'digger' | 'fairy' | 'bat'
  | 'hedgeknight' | 'oldturtle' | 'jellyking' | 'catfish' | 'ghostknight' | 'stoneking' | 'salamander' | 'firebird' | 'stormbat' | 'cloudguard';
export interface EnemyDef {
  name: string;
  hp: number;
  speed: number; // 타일/초
  gold: number;
  leak: number; // 야영지에 닿았을 때 깎는 체력
  radius: number; // 타일 단위(그리기용)
  boss: boolean;
  /** 한 번 맞을 때마다 깎는 피해(최소 1은 들어간다) */
  armor?: number;
  /** 쓰러지면 이 적들로 나뉜다 */
  split?: { kind: EnemyKind; count: number };
  /** 주변 적의 체력을 초마다 최대 체력의 일부만큼 채운다 */
  healAura?: { radius: number; perSec: number };
  /** 하늘을 난다: 화염·투석·덩굴·독 타워는 맞히지 못한다(아처·서리·번개 타워만) */
  flying?: boolean;
  /** cycle초마다 hidden초 동안 땅속에 숨어 공격받지 않는다(덩굴 타워만 찌른다) */
  burrow?: { cycle: number; hidden: number };
  /** 그림: 다른 적 모양을 빌려 쓰거나('blob'은 둥근 몸) color로 칠한다. 보스면 왕관을 씌운다 */
  look?: EnemyKind | 'blob';
  color?: number;
  /** 보스 사연 한 줄(나타날 때 알림) */
  lore?: string;
}
/** 지상 공격만 하는 타워(날개 달린 적을 못 맞힌다) */
/** 한 적을 골라 쏘는 타워의 노림(2026-12-09). T 또는 타워 창에서 바꾼다 */
export type AimMode = 'first' | 'strong' | 'weak';
export const AIM_MODES: AimMode[] = ['first', 'strong', 'weak'];
export const AIM_NAMES: Record<AimMode, string> = { first: '앞쪽', strong: '튼튼한 적', weak: '약한 적' };
/** 노림을 고를 수 있는 타워(나머지는 범위 안 적을 모두 맞히거나 쏘지 않는다) */
export const AIMED: TowerKind[] = ['arrow', 'oven', 'catapult', 'storm'];

export const GROUND_ONLY: TowerKind[] = ['oven', 'catapult', 'vine', 'poison'];

/** 적 특성 짧은 표시(오른쪽 적 목록) */
export function enemyTraits(def: EnemyDef): string[] {
  const out: string[] = [];
  if (def.flying) out.push('날개');
  if (def.armor) out.push(`단단함 ${def.armor}`);
  if (def.burrow) out.push('땅속');
  if (def.healAura) out.push('치유');
  if (def.split) out.push('분열');
  return out;
}

export const ENEMIES: Record<EnemyKind, EnemyDef> = {
  mushroom: { name: '버섯 도깨비', hp: 60, speed: 1.0, gold: 7, leak: 1, radius: 0.28, boss: false },
  squirrel: { name: '다람쥐 도적', hp: 36, speed: 1.75, gold: 6, leak: 1, radius: 0.22, boss: false },
  turtle: { name: '돌거북', hp: 200, speed: 0.6, gold: 13, leak: 2, radius: 0.36, boss: false },
  giant: { name: '길 잃은 바위 거인', hp: 2340, speed: 0.45, gold: 60, leak: 5, radius: 0.46, boss: true, lore: '고요에 길을 잃고 헤매는 숲의 문지기.' },
  shadow: { name: '숲의 큰 그림자', hp: 10000, speed: 0.4, gold: 0, leak: 10, radius: 0.5, boss: true, lore: '잿빛 고요가 숲을 뒤집어쓰고 처음 모습을 드러냈다.' },
  toad: { name: '늪 두꺼비 왕', hp: 2700, speed: 0.5, gold: 80, leak: 5, radius: 0.48, boss: true, armor: 6, lore: '수도원 성가대를 이끌던 늪의 왕. 목소리를 잃고 성이 났다.' },
  queen: { name: '가시덤불 여왕', hp: 7000, speed: 0.42, gold: 0, leak: 10, radius: 0.52, boss: true, armor: 8, lore: '멈춘 종탑을 휘감아 삼킨 덩굴.' },
  wolf: { name: '서리 늑대 우두머리', hp: 2160, speed: 0.75, gold: 80, leak: 5, radius: 0.44, boss: true, lore: '고개를 지키던 늑대 무리의 우두머리. 울음소리를 잃었다.' },
  snowking: { name: '고개의 눈사람 왕', hp: 12000, speed: 0.4, gold: 0, leak: 10, radius: 0.54, boss: true, armor: 10, lore: '얼어붙은 종을 품고 잠든 눈의 왕.' },
  mole: { name: '두더지 굴착왕', hp: 3600, speed: 0.55, gold: 90, leak: 5, radius: 0.46, boss: true, burrow: { cycle: 4, hidden: 2 }, lore: '갱도 종을 땅속으로 끌고 들어간 굴착왕.' },
  bear: { name: '단풍 숲의 늙은 곰', hp: 13000, speed: 0.38, gold: 0, leak: 10, radius: 0.54, boss: true, armor: 10, lore: '협곡 단풍나무를 지키던 늙은 곰. 고요에 잠을 빼앗겼다.' },
  golem: { name: '수정 골렘', hp: 2600, speed: 0.45, gold: 100, leak: 5, radius: 0.5, boss: true, armor: 8, lore: '고요를 머금은 수정이 뭉쳐 깨어난 거인.' },
  gatekeeper: { name: '별빛 문지기', hp: 19000, speed: 0.35, gold: 0, leak: 10, radius: 0.56, boss: true, flying: true, lore: '관측소 문을 지키던 문지기. 더는 별을 볼 수 없다.' },
  // 6~10챕터 일반 적
  hedgehog: { name: '가시 고슴도치', hp: 100, speed: 0.8, gold: 12, leak: 1, radius: 0.3, boss: false, armor: 4 },
  jelly: { name: '분열 젤리', hp: 120, speed: 0.75, gold: 6, leak: 1, radius: 0.32, boss: false, split: { kind: 'jellet', count: 2 } },
  jellet: { name: '꼬마 젤리', hp: 40, speed: 1.15, gold: 3, leak: 1, radius: 0.2, boss: false },
  digger: { name: '굴파기 두더지', hp: 110, speed: 0.9, gold: 11, leak: 1, radius: 0.28, boss: false, burrow: { cycle: 4, hidden: 1.5 } },
  fairy: { name: '치유 요정', hp: 80, speed: 1.0, gold: 12, leak: 1, radius: 0.22, boss: false, healAura: { radius: 1.5, perSec: 0.04 } },
  bat: { name: '그림자 박쥐', hp: 45, speed: 2.1, gold: 5, leak: 1, radius: 0.2, boss: false, flying: true },
  // 6~10챕터 보스
  hedgeknight: { name: '고슴도치 기사', hp: 3150, speed: 0.5, gold: 100, leak: 5, radius: 0.48, boss: true, armor: 12, look: 'hedgehog', lore: '샘을 지키겠다며 가시를 세운 기사. 이제는 누구도 들이지 않는다.' },
  oldturtle: { name: '샘의 늙은 거북', hp: 13000, speed: 0.33, gold: 0, leak: 10, radius: 0.56, boss: true, armor: 10, look: 'turtle', lore: '샘 바닥에서 백 년을 잔 거북. 고요에 깨어나 성이 났다.' },
  jellyking: { name: '왕젤리', hp: 3420, speed: 0.45, gold: 100, leak: 5, radius: 0.5, boss: true, split: { kind: 'jelly', count: 4 }, look: 'jelly', lore: '물결 따라 불어난 젤리들의 왕.' },
  catfish: { name: '물결 큰 메기', hp: 22000, speed: 0.36, gold: 0, leak: 10, radius: 0.56, boss: true, burrow: { cycle: 5, hidden: 2 }, look: 'blob', color: 0x4f9dab, lore: '등대 아래 진흙에 숨어 종소리를 삼켜 온 큰 메기.' },
  ghostknight: { name: '옛 성의 갑옷 유령', hp: 4050, speed: 0.5, gold: 110, leak: 5, radius: 0.48, boss: true, burrow: { cycle: 5, hidden: 1.5 }, look: 'blob', color: 0x9fa8c0, lore: '아직도 성을 지킨다고 믿는 기사의 빈 갑옷.' },
  stoneking: { name: '무너진 성의 돌왕', hp: 26000, speed: 0.32, gold: 0, leak: 10, radius: 0.56, boss: true, armor: 10, look: 'giant', lore: '무너진 성의 돌이 모여 왕관을 쓴 것.' },
  salamander: { name: '불도롱뇽', hp: 4950, speed: 0.55, gold: 120, leak: 5, radius: 0.48, boss: true, healAura: { radius: 1.5, perSec: 0.01 }, look: 'blob', color: 0xf08a3c, lore: '대장간 불씨를 지키던 도롱뇽.' },
  firebird: { name: '잿빛 불새', hp: 11600, speed: 0.38, gold: 0, leak: 10, radius: 0.56, boss: true, flying: true, look: 'blob', color: 0xd64545, lore: '꺼진 불꽃이 재가 되어 날아오른 새.' },
  stormbat: { name: '폭풍 박쥐왕', hp: 5400, speed: 0.8, gold: 130, leak: 5, radius: 0.48, boss: true, flying: true, look: 'bat', lore: '대종탑 처마에 깃든 폭풍 박쥐들의 왕.' },
  cloudguard: { name: '대종을 삼킨 고요', hp: 36000, speed: 0.33, gold: 0, leak: 10, radius: 0.58, boss: true, armor: 6, look: 'gatekeeper', lore: '멈춘 대종 속에 웅크린 잿빛 고요 그 자체.' },
};

// ---------- 동료 ----------

// 동료는 챕터마다 정해져 있고, 챕터가 끝나면 헤어진다(결정 5차). 싸우지 않고 건설만 열어 준다.
export type Unlock = { tower: TowerKind } | { water: true };
export interface Companion {
  id: string;
  afterRound: number;
  name: string;
  unlock: Unlock;
  short: string; // 일행 목록에 쓰는 짧은 설명
  text: string; // 합류 메시지
  /** 합류할 때 하는 말 */
  line?: string;
}

// ---------- 이야기 ----------
// 전제(AI 가안, 보관함 03-Projects/인디 디펜스 게임/스토리 설계안.md):
// 구름 위 길 끝의 대종이 멈추자 땅의 노래가 끊기고 잿빛 고요가 번진다. 고요에 홀린 생물들이 길을 막는다.
// 견습 종지기인 나는 대종을 다시 울릴 종추를 지고, 길목마다 멈춘 종을 하나씩 울리며 길 끝으로 간다.
// 2026-11-29 컨셉 방향 17차: 땅 곳곳이 전쟁 중이고, 나는 챕터마다 그 싸움을 도우러 간다.
export const PROLOGUE =
  '구름 위 길 끝의 대종이 멈추자 잿빛 고요가 번졌고, 고요에 홀린 무리가 땅 곳곳을 덮쳤다. 마을마다 싸움이 한창이다. 견습 종지기인 나는 종추를 지고, 싸우는 이들을 도우며 멈춘 종을 울리러 간다.';

// ---------- 챕터 ----------

export interface WaveRule {
  baseCount: number; // 1라운드 일반 몬스터 수
  perRound: number; // 라운드마다 추가
  squirrelFrom: number; // 이 라운드부터 3마리 중 1마리
  turtleFrom: number; // 이 라운드부터 5마리 중 1마리
  firstInterval: number;
  intervalStep: number;
  minInterval: number;
  hpScale: number; // 챕터 기본 체력 배율
  hpGrowth: number; // 라운드마다 체력 증가율
  /** 특별한 적: from 라운드부터 every마리 중 1마리(앞에 적힌 것이 먼저) */
  specials?: { kind: EnemyKind; from: number; every: number }[];
}
export interface BossSpawn {
  kind: EnemyKind;
  round: number;
  delay: number;
  lane: number; // 몇 번째 둥지에서 나오는지
}
export type Theme = 'forest' | 'snow' | 'autumn' | 'twilight' | 'meadow' | 'sea' | 'ruins' | 'volcano' | 'sky';
export interface Chapter {
  id: number;
  theme: Theme;
  /** 그림 버전(그림 방향 6차에서 고해상도로 확정): 2 황혼빛 고해상도(노을), 나머지는 고해상도 */
  art: 'hires' | 'dusk';
  /** 픽셀 맵 색 테마(forest·swamp·snow·autumn·starlight·meadow·sea·ruins·volcano·sky). 하늘 색도 이것으로 고른다. 없으면 forest */
  artTheme?: string;
  title: string;
  /** 이 밤의 상황(챕터 시작 띠) */
  intro: string;
  /** 이번 챕터의 목표 한 줄 */
  goal: string;
  /** 이긴 뒤 이야기와 다음 길로 이어지는 한 줄 */
  outro: string;
  map: string[];
  startGold: number;
  finalRound: number;
  wave: WaveRule;
  bosses: BossSpawn[];
  companions: Companion[];
  /** 이 챕터에서 부를 수 있는 영웅 수(없으면 HERO_LIMIT_DEFAULT) */
  heroLimit?: number;
  /** 타워 공격 범위를 모양(칸 묶음)으로 쓰는지(2026-11-29 컨셉 방향 23차 시험). 모양이 정해진 타워만 해당 */
  shapes?: boolean;
}

// 맵 기호
// .  풀밭   *  꽃밭(풀밭과 같음)   ^  언덕(타워 사거리 +0.75)
// ~  물(지을 수 없음)   %  늪(지을 수 없음)
// T  나무   #  바위   _  절벽 아래(맵 밖)
// C  야영지   S  둥지(적이 나오는 곳, 여럿 가능)
// -  빙판(지을 수 없음)   +  수정 밭(타워 피해 +30%)
// U  샘(지을 수 없음, 바로 옆 타워가 더 빨리 쏨)   P  받침돌(사거리 +1, 피해 +20%)   L  용암(지을 수 없음)
// =  길   H  다리(물 위 길)   :  늪길(지나는 적이 느려짐)   /  얼음길(지나는 적이 빨라짐)
// O  동굴 길(안을 지나는 적은 공격할 수 없음)   h  불탄 길(지나는 적이 화상 피해)
export const CHAPTERS: Chapter[] = [
  {
    id: 1,
    theme: 'forest',
    art: 'hires',
    title: '1챕터 · 굽이 강 숲길',
    intro: '숲 마을이 사흘째 불타고 있다. 숲 예배당의 종이 멈추자 고요에 홀린 숲의 무리가 동쪽 둥지에서 쏟아졌고, 마을 사람들이 강가 목책에서 버틴다. 다리를 건넌 적은 젖어서 서리에 약하다.',
    goal: '새벽까지 버텨 숲 예배당의 종을 다시 울린다.',
    outro: '숲 예배당의 종이 울렸다. 홀렸던 숲의 무리가 잠에서 깬 듯 흩어지고, 종소리가 늪지 쪽 길을 가리킨다.',
    map: [
      '___.T..*..~~..T..___',
      '__....T...~~.....T__',
      '_.#.......~~.*=====S',
      '.....*....~~..=..#..',
      'T...======~~..=.^...',
      '..T.=....=.~~.=.^^.#',
      '_...=.^^.=.~~.=...T.',
      '_C===.^..=.~~*=.#...',
      '_..T.....==HH==...#.',
      '__..*.....^.~~....T_',
      '___.T.....^..~~..___',
      '____....T....~~.____',
    ],
    startGold: 180,
    finalRound: 7,
    heroLimit: 1,
    shapes: true,
    wave: {
      baseCount: 9,
      perRound: 4,
      squirrelFrom: 2,
      turtleFrom: 5,
      firstInterval: 1.2,
      intervalStep: 0.07,
      minInterval: 0.45,
      hpScale: 1.0,
      hpGrowth: 0.6,
    },
    bosses: [
      { kind: 'giant', round: 4, delay: 4, lane: 0 },
      { kind: 'shadow', round: 7, delay: 6, lane: 0 },
    ],
    companions: [
      { id: 'mage', afterRound: 1, name: '견습 마법사', unlock: { tower: 'frost' }, short: '서리 타워', text: '서리 타워를 지을 수 있다 (주변 적 감속)', line: '종소리를 따라왔어요! 서리는 맡겨 주세요.' },
    ],
  },
  {
    id: 2,
    theme: 'forest',
    art: 'dusk',
    artTheme: 'swamp',
    title: '2챕터 · 두 갈래 늪지',
    intro: '늪 수도원이 포위당했다. 노래를 잃은 늪의 생물들이 두 갈래 길로 밀려오고, 수도사들은 종탑에 갇혀 있다. 늪길에서는 적이 느려진다.',
    goal: '수도원 종탑을 지켜 내고 종을 울린다.',
    outro: '수도원 종이 다시 울렸다. 늪에 노래가 돌아오고, 종소리가 서리 고개를 가리킨다.',
    map: [
      '_TT....#......S..T__',
      '__.....*.^^...=..___',
      '_..T.....^...^=.T...',
      '_C==..%%.....*=....#',
      '#..=..=========...^.',
      '_..=.%:%..=.^^......',
      '_.T=.%:%..=..^...T..',
      '__.=.^:...=.~~~.....',
      '__.===:...=.~~~~...T',
      '___.*.T...==HHH====S',
      '____...T.^..~~~..___',
      '_____......~~~._____',
    ],
    startGold: 200,
    finalRound: 7,
    wave: {
      baseCount: 12,
      perRound: 4,
      squirrelFrom: 1,
      turtleFrom: 4,
      firstInterval: 1.0,
      intervalStep: 0.06,
      minInterval: 0.4,
      hpScale: 1.44,
      hpGrowth: 0.5,
    },
    bosses: [
      { kind: 'toad', round: 4, delay: 4, lane: 1 },
      { kind: 'queen', round: 7, delay: 6, lane: 1 },
    ],
    companions: [
      { id: 'mage', afterRound: 1, name: '견습 마법사', unlock: { tower: 'frost' }, short: '서리 타워', text: '서리 타워를 지을 수 있다 (주변 적 감속)', line: '종소리를 따라왔어요! 서리는 맡겨 주세요.' },
      { id: 'cook', afterRound: 2, name: '불꽃 요리사', unlock: { tower: 'oven' }, short: '화염 타워', text: '화염 타워를 지을 수 있다 (범위 피해)', line: '긴 밤엔 불꽃이 최고지. 배도 든든히!' },
    ],
  },
  {
    id: 3,
    theme: 'snow',
    art: 'hires',
    artTheme: 'snow',
    title: '3챕터 · 서리 고개',
    intro: '서리 고개의 파수꾼들이 마지막 초소에서 버티고 있다. 고요가 바람 소리마저 삼켜, 얼어붙은 짐승들이 얼음길을 미끄러져 내려온다.',
    goal: '고개 종탑의 얼어붙은 종을 녹여 울린다.',
    outro: '얼음 종이 깨어나 맑게 울렸다. 눈보라가 걷히고 단풍 협곡으로 내려가는 길이 보인다.',
    map: [
      '__T..^^....T.....S__',
      '_....^.....#.....=._',
      '_..T......*..^..T=..',
      '...#......========.T',
      'T.....^^..=.^^...-..',
      '_..*......=..T..---.',
      '_.C=.^========.----.',
      '_.T=.^/.^^..T=..---.',
      '__.=../......=...#..',
      '__.====..T...=--^^..',
      '___.*..T.....=///==S',
      '____...T..^..-----__',
    ],
    startGold: 250,
    finalRound: 7,
    wave: {
      baseCount: 14,
      perRound: 4,
      squirrelFrom: 1,
      turtleFrom: 4,
      firstInterval: 0.9,
      intervalStep: 0.05,
      minInterval: 0.38,
      hpScale: 1.1,
      hpGrowth: 0.5,
    },
    bosses: [
      { kind: 'wolf', round: 4, delay: 4, lane: 1 },
      { kind: 'snowking', round: 7, delay: 6, lane: 0 },
    ],
    companions: [
      { id: 'mage', afterRound: 1, name: '견습 마법사', unlock: { tower: 'frost' }, short: '서리 타워', text: '서리 타워를 지을 수 있다 (주변 적 감속)', line: '종소리를 따라왔어요! 서리는 맡겨 주세요.' },
      { id: 'cook', afterRound: 2, name: '불꽃 요리사', unlock: { tower: 'oven' }, short: '화염 타워', text: '화염 타워를 지을 수 있다 (범위 피해)', line: '긴 밤엔 불꽃이 최고지. 배도 든든히!' },
      { id: 'bard', afterRound: 3, name: '북치는 음유시인', unlock: { tower: 'drum' }, short: '북 타워', text: '북 타워를 지을 수 있다 (바로 옆 타워의 피해 증가)', line: '북으로 박자를 맞추면 다들 힘이 날 거야.' },
    ],
  },
  {
    id: 4,
    theme: 'autumn',
    art: 'hires',
    artTheme: 'autumn',
    title: '4챕터 · 단풍 협곡',
    intro: '광부 마을 사람들이 갱도 안으로 몰렸다. 갱도 종이 멈추자 땅속 짐승들이 동굴을 타고 쏟아진다. 동굴 안의 적은 공격할 수 없다.',
    goal: '갱도 입구의 광부 종을 울려 동굴을 잠재운다.',
    outro: '광부 종이 협곡에 메아리쳤다. 동굴이 조용해지고, 별빛 들판으로 가는 고갯길이 열린다.',
    map: [
      '__TT....^^....T..___',
      '_..#....*.....=====S',
      '_.....##.^^...=.T...',
      'T..T...#######=...^.',
      '_..^..=====OO==..^^.',
      '_C==..=..=####..*...',
      '_.T=.^=.^=.####~~~.T',
      '_..=..=..===OO==~~..',
      '__.====..^.####=~...',
      '__..*..T....^..=..T_',
      '___..T....^^...====S',
      '____.....T.....T.___',
    ],
    startGold: 320,
    finalRound: 7,
    wave: {
      baseCount: 16,
      perRound: 4,
      squirrelFrom: 1,
      turtleFrom: 3,
      firstInterval: 0.85,
      intervalStep: 0.05,
      minInterval: 0.36,
      hpScale: 1.6,
      hpGrowth: 0.5,
    },
    bosses: [
      { kind: 'mole', round: 4, delay: 4, lane: 1 },
      { kind: 'bear', round: 7, delay: 6, lane: 0 },
    ],
    companions: [
      { id: 'mage', afterRound: 1, name: '견습 마법사', unlock: { tower: 'frost' }, short: '서리 타워', text: '서리 타워를 지을 수 있다 (주변 적 감속)', line: '종소리를 따라왔어요! 서리는 맡겨 주세요.' },
      { id: 'cook', afterRound: 2, name: '불꽃 요리사', unlock: { tower: 'oven' }, short: '화염 타워', text: '화염 타워를 지을 수 있다 (범위 피해)', line: '긴 밤엔 불꽃이 최고지. 배도 든든히!' },
      { id: 'bard', afterRound: 3, name: '북치는 음유시인', unlock: { tower: 'drum' }, short: '북 타워', text: '북 타워를 지을 수 있다 (바로 옆 타워의 피해 증가)', line: '북으로 박자를 맞추면 다들 힘이 날 거야.' },
      { id: 'gardener', afterRound: 5, name: '정원사', unlock: { tower: 'vine' }, short: '덩굴 타워', text: '덩굴 타워를 길 위에 지을 수 있다 (지나는 적을 찌르고 느리게)', line: '덩굴이 길을 붙잡아 줄 거예요.' },
    ],
  },
  {
    id: 5,
    theme: 'twilight',
    art: 'hires',
    artTheme: 'starlight',
    title: '5챕터 · 별빛 수정 들판',
    intro: '별 관측소가 세 방향에서 공격받고 있다. 고요를 머금은 수정에서 빛나는 것들이 깨어났다. 수정 밭의 타워는 더 세게 친다.',
    goal: '관측소의 별종을 울려 하늘 길을 연다.',
    outro: '별종이 울리자 수정이 맑게 노래했다. 밤하늘에 길 끝으로 가는 별자리가 떠오른다. 아직 절반이다.',
    map: [
      '__T..^^..*S..T..^___',
      '_..#......=..T...^..',
      '_.T....^^.=.~~~..T._',
      '...T...====.~~~~#...',
      'T....^.=+..~~~...^..',
      '_..*..+=..T....T....',
      '_C==^==========.===S',
      '_.T=.=+=......=.=...',
      '__.=.=.======.=.=T..',
      '__.===..^...=.===.._',
      '___.*.T...^.=..T.___',
      '____......#.S...____',
    ],
    startGold: 340,
    finalRound: 7,
    wave: {
      baseCount: 16,
      perRound: 4,
      squirrelFrom: 1,
      turtleFrom: 3,
      firstInterval: 0.8,
      intervalStep: 0.05,
      minInterval: 0.34,
      hpScale: 1.7,
      hpGrowth: 0.65,
    },
    bosses: [
      { kind: 'golem', round: 4, delay: 4, lane: 1 },
      { kind: 'gatekeeper', round: 7, delay: 6, lane: 1 },
    ],
    companions: [
      { id: 'mage', afterRound: 1, name: '견습 마법사', unlock: { tower: 'frost' }, short: '서리 타워', text: '서리 타워를 지을 수 있다 (주변 적 감속)', line: '종소리를 따라왔어요! 서리는 맡겨 주세요.' },
      { id: 'cook', afterRound: 2, name: '불꽃 요리사', unlock: { tower: 'oven' }, short: '화염 타워', text: '화염 타워를 지을 수 있다 (범위 피해)', line: '긴 밤엔 불꽃이 최고지. 배도 든든히!' },
      { id: 'bard', afterRound: 3, name: '북치는 음유시인', unlock: { tower: 'drum' }, short: '북 타워', text: '북 타워를 지을 수 있다 (바로 옆 타워의 피해 증가)', line: '북으로 박자를 맞추면 다들 힘이 날 거야.' },
      { id: 'gardener', afterRound: 5, name: '정원사', unlock: { tower: 'vine' }, short: '덩굴 타워', text: '덩굴 타워를 길 위에 지을 수 있다 (지나는 적을 찌르고 느리게)', line: '덩굴이 길을 붙잡아 줄 거예요.' },
      { id: 'mason', afterRound: 6, name: '늙은 석공', unlock: { tower: 'catapult' }, short: '투석 타워', text: '투석 타워를 지을 수 있다 (아주 멀리, 가까운 적은 못 맞힘)', line: '돌은 멀리 던질수록 좋지.' },
    ],
  },
  {
    id: 6,
    theme: 'meadow',
    art: 'hires',
    artTheme: 'meadow',
    title: '6챕터 · 샘물 초원',
    intro: '세 샘에서 맑은 물줄기가 흘러내리는 성소의 초원. 가시를 세운 무리가 샘을 에워쌌다. 샘 옆 타워는 더 빨리 쏘고, 물줄기를 건넌 적은 젖는다.',
    goal: '샘의 성소에 걸린 물종을 울려 샘을 다시 노래하게 한다.',
    outro: '물종 소리에 샘이 다시 솟았다. 샘물이 흘러가는 쪽, 바다의 섬들로 길이 이어진다.',
    map: [
      '__..T...^^...T..S___',
      '_..*......U.....=...',
      '_..T..^^..~..T..=.T.',
      '....T.....~.=====..#',
      'T..^.....*~.=U~~~~~~',
      '_......T..~.=...T...',
      '_..^....==H========S',
      '_.T.....=.U..^^.....',
      '_C=...U.=.~T.....T..',
      '__====H==.~..^^...._',
      '___.*.~T..~^...T..__',
      '____..~.T.~...^.____',
    ],
    startGold: 380,
    finalRound: 7,
    wave: {
      baseCount: 16,
      perRound: 4,
      squirrelFrom: 1,
      turtleFrom: 3,
      firstInterval: 0.8,
      intervalStep: 0.05,
      minInterval: 0.33,
      hpScale: 1.7,
      hpGrowth: 0.55,
      specials: [{ kind: 'hedgehog', from: 2, every: 4 }],
    },
    bosses: [
      { kind: 'hedgeknight', round: 4, delay: 4, lane: 0 },
      { kind: 'oldturtle', round: 7, delay: 6, lane: 1 },
    ],
    companions: [
      { id: 'mage', afterRound: 1, name: '견습 마법사', unlock: { tower: 'frost' }, short: '서리 타워', text: '서리 타워를 지을 수 있다 (주변 적 감속)', line: '종소리를 따라왔어요! 서리는 맡겨 주세요.' },
      { id: 'cook', afterRound: 2, name: '불꽃 요리사', unlock: { tower: 'oven' }, short: '화염 타워', text: '화염 타워를 지을 수 있다 (범위 피해)', line: '긴 밤엔 불꽃이 최고지. 배도 든든히!' },
      { id: 'bard', afterRound: 2, name: '북치는 음유시인', unlock: { tower: 'drum' }, short: '북 타워', text: '북 타워를 지을 수 있다 (바로 옆 타워의 피해 증가)', line: '북으로 박자를 맞추면 다들 힘이 날 거야.' },
      { id: 'gardener', afterRound: 3, name: '정원사', unlock: { tower: 'vine' }, short: '덩굴 타워', text: '덩굴 타워를 길 위에 지을 수 있다 (지나는 적을 찌르고 느리게)', line: '덩굴이 길을 붙잡아 줄 거예요.' },
      { id: 'mason', afterRound: 3, name: '늙은 석공', unlock: { tower: 'catapult' }, short: '투석 타워', text: '투석 타워를 지을 수 있다 (아주 멀리, 가까운 적은 못 맞힘)', line: '돌은 멀리 던질수록 좋지.' },
      { id: 'stormcaller', afterRound: 4, name: '번개 술사', unlock: { tower: 'storm' }, short: '번개 타워', text: '번개 타워를 지을 수 있다 (가까운 적에게 번개가 튄다, 날개 적도)', line: '찌릿찌릿! 뭉쳐 있으면 한 번에 지져 줄게.' },
    ],
  },
  {
    id: 7,
    theme: 'sea',
    art: 'hires',
    artTheme: 'sea',
    title: '7챕터 · 물결 군도',
    intro: '섬마을 등대의 불이 꺼졌다. 물속 것들이 다리를 건너 섬마다 올라오고 있다. 물길이 땅을 갈라 지을 자리가 좁다.',
    goal: '섬 등대의 종을 울려 바닷길을 밝힌다.',
    outro: '등대 종이 울리고 불이 켜졌다. 불빛이 가리키는 언덕 위로 무너진 성이 보인다.',
    map: [
      '__T..^....~~..T~~.__',
      '_.....*...~~.==HH==S',
      '_.T====...~~.=.~~T..',
      '...=.^=..^~~.=.~~..^',
      'T..=..=..=HH==.~~.T.',
      '_C==..====~~*..~~...',
      '_..T.^...=~~..^~~.T.',
      '_.*..T...=HH==.~~^..',
      '__...^....~~.=.~~...',
      '__.T......~~.=.~~.T_',
      '___..^.T..~~.==HH==S',
      '____....T.~~...~~___',
    ],
    startGold: 400,
    finalRound: 7,
    wave: {
      baseCount: 16,
      perRound: 4,
      squirrelFrom: 1,
      turtleFrom: 3,
      firstInterval: 0.8,
      intervalStep: 0.05,
      minInterval: 0.33,
      hpScale: 1.45,
      hpGrowth: 0.55,
      specials: [{ kind: 'hedgehog', from: 3, every: 7 }, { kind: 'jelly', from: 2, every: 4 }],
    },
    bosses: [
      { kind: 'jellyking', round: 4, delay: 4, lane: 0 },
      { kind: 'catfish', round: 7, delay: 6, lane: 1 },
    ],
    companions: [
      { id: 'mage', afterRound: 1, name: '견습 마법사', unlock: { tower: 'frost' }, short: '서리 타워', text: '서리 타워를 지을 수 있다 (주변 적 감속)', line: '종소리를 따라왔어요! 서리는 맡겨 주세요.' },
      { id: 'cook', afterRound: 2, name: '불꽃 요리사', unlock: { tower: 'oven' }, short: '화염 타워', text: '화염 타워를 지을 수 있다 (범위 피해)', line: '긴 밤엔 불꽃이 최고지. 배도 든든히!' },
      { id: 'bard', afterRound: 2, name: '북치는 음유시인', unlock: { tower: 'drum' }, short: '북 타워', text: '북 타워를 지을 수 있다 (바로 옆 타워의 피해 증가)', line: '북으로 박자를 맞추면 다들 힘이 날 거야.' },
      { id: 'gardener', afterRound: 3, name: '정원사', unlock: { tower: 'vine' }, short: '덩굴 타워', text: '덩굴 타워를 길 위에 지을 수 있다 (지나는 적을 찌르고 느리게)', line: '덩굴이 길을 붙잡아 줄 거예요.' },
      { id: 'mason', afterRound: 3, name: '늙은 석공', unlock: { tower: 'catapult' }, short: '투석 타워', text: '투석 타워를 지을 수 있다 (아주 멀리, 가까운 적은 못 맞힘)', line: '돌은 멀리 던질수록 좋지.' },
      { id: 'stormcaller', afterRound: 3, name: '번개 술사', unlock: { tower: 'storm' }, short: '번개 타워', text: '번개 타워를 지을 수 있다 (가까운 적에게 번개가 튄다, 날개 적도)', line: '찌릿찌릿! 뭉쳐 있으면 한 번에 지져 줄게.' },
      { id: 'herbalist', afterRound: 4, name: '약초 마녀', unlock: { tower: 'poison' }, short: '독 타워', text: '독 타워를 지을 수 있다 (방어를 무시하는 독)', line: '딱딱한 껍질도 독은 못 막지. 후후.' },
    ],
  },
  {
    id: 8,
    theme: 'ruins',
    art: 'hires',
    artTheme: 'ruins',
    title: '8챕터 · 옛 성터',
    intro: '옛 기사단의 성이 다시 무너지기 직전이다. 성 예배당 종이 멈추자 쓰러진 갑옷과 돌이 일어나 적이 되었다. 받침돌 위 타워는 더 멀리, 더 세게 친다.',
    goal: '성 예배당의 종을 울려 옛 기사단의 맹세를 깨운다.',
    outro: '예배당 종이 울리자 갑옷 유령이 무릎을 꿇었다. 기사단의 기록에, 대종의 종추를 벼린 화산 대장간이 적혀 있다.',
    map: [
      '_S..#..T...^^..#..__',
      '_=..#.....#.....#...',
      '_======....=====..T.',
      '..#...=.#..=.##=.P..',
      'T.....=..^.=.P.=...T',
      '_...P.======...===C.',
      '_.#.....P=..#....#..',
      '_.....====..^^......',
      '..#...=..#....T..#..',
      '_======..^...#...T..',
      '_=..T....#....^...__',
      '_S...T....#....T.___',
    ],
    startGold: 460,
    finalRound: 7,
    wave: {
      baseCount: 17,
      perRound: 4,
      squirrelFrom: 1,
      turtleFrom: 3,
      firstInterval: 0.8,
      intervalStep: 0.05,
      minInterval: 0.33,
      hpScale: 1.6,
      hpGrowth: 0.55,
      specials: [{ kind: 'jelly', from: 3, every: 7 }, { kind: 'digger', from: 2, every: 4 }],
    },
    bosses: [
      { kind: 'ghostknight', round: 4, delay: 4, lane: 1 },
      { kind: 'stoneking', round: 7, delay: 6, lane: 0 },
    ],
    companions: [
      { id: 'mage', afterRound: 1, name: '견습 마법사', unlock: { tower: 'frost' }, short: '서리 타워', text: '서리 타워를 지을 수 있다 (주변 적 감속)', line: '종소리를 따라왔어요! 서리는 맡겨 주세요.' },
      { id: 'cook', afterRound: 2, name: '불꽃 요리사', unlock: { tower: 'oven' }, short: '화염 타워', text: '화염 타워를 지을 수 있다 (범위 피해)', line: '긴 밤엔 불꽃이 최고지. 배도 든든히!' },
      { id: 'bard', afterRound: 2, name: '북치는 음유시인', unlock: { tower: 'drum' }, short: '북 타워', text: '북 타워를 지을 수 있다 (바로 옆 타워의 피해 증가)', line: '북으로 박자를 맞추면 다들 힘이 날 거야.' },
      { id: 'gardener', afterRound: 3, name: '정원사', unlock: { tower: 'vine' }, short: '덩굴 타워', text: '덩굴 타워를 길 위에 지을 수 있다 (지나는 적을 찌르고 느리게)', line: '덩굴이 길을 붙잡아 줄 거예요.' },
      { id: 'mason', afterRound: 3, name: '늙은 석공', unlock: { tower: 'catapult' }, short: '투석 타워', text: '투석 타워를 지을 수 있다 (아주 멀리, 가까운 적은 못 맞힘)', line: '돌은 멀리 던질수록 좋지.' },
      { id: 'stormcaller', afterRound: 3, name: '번개 술사', unlock: { tower: 'storm' }, short: '번개 타워', text: '번개 타워를 지을 수 있다 (가까운 적에게 번개가 튄다, 날개 적도)', line: '찌릿찌릿! 뭉쳐 있으면 한 번에 지져 줄게.' },
      { id: 'herbalist', afterRound: 4, name: '약초 마녀', unlock: { tower: 'poison' }, short: '독 타워', text: '독 타워를 지을 수 있다 (방어를 무시하는 독)', line: '딱딱한 껍질도 독은 못 막지. 후후.' },
    ],
  },
  {
    id: 9,
    theme: 'volcano',
    art: 'hires',
    artTheme: 'volcano',
    title: '9챕터 · 용암 기슭',
    intro: '화산 대장간의 대장장이들이 불길 속에서 싸우고 있다. 고요가 불꽃 소리까지 삼켜 불의 생물들이 날뛴다. 불탄 길을 지나는 적은 화상을 입는다.',
    goal: '대장간 모루종을 울려 종추를 다시 벼린다.',
    outro: '모루종이 울리고 종추가 붉게 빛났다. 이제 대종을 울릴 수 있다. 구름 위로 오르는 길만 남았다.',
    map: [
      '_.S..T..LLLL..T..S._',
      '_.=..^.LLLLLL.^..=..',
      '..=....LLLLLL....=.#',
      '..=====.LLLL.=====..',
      'T.^...=.^LL^.=...^.T',
      '_..====..LL..====.._',
      '_..=.T..^..^..T.=.._',
      '_.L=...*....*...=L._',
      '_.L===hhh=hh=====L._',
      '__.T....^h^....T..__',
      '___..*...h....*..___',
      '____..T..C...T..____',
    ],
    startGold: 440,
    finalRound: 7,
    wave: {
      baseCount: 18,
      perRound: 4,
      squirrelFrom: 1,
      turtleFrom: 3,
      firstInterval: 0.8,
      intervalStep: 0.05,
      minInterval: 0.33,
      hpScale: 1.25,
      hpGrowth: 0.55,
      specials: [{ kind: 'hedgehog', from: 3, every: 6 }, { kind: 'fairy', from: 2, every: 5 }],
    },
    bosses: [
      { kind: 'salamander', round: 4, delay: 4, lane: 0 },
      { kind: 'firebird', round: 7, delay: 6, lane: 1 },
    ],
    companions: [
      { id: 'mage', afterRound: 1, name: '견습 마법사', unlock: { tower: 'frost' }, short: '서리 타워', text: '서리 타워를 지을 수 있다 (주변 적 감속)', line: '종소리를 따라왔어요! 서리는 맡겨 주세요.' },
      { id: 'cook', afterRound: 2, name: '불꽃 요리사', unlock: { tower: 'oven' }, short: '화염 타워', text: '화염 타워를 지을 수 있다 (범위 피해)', line: '긴 밤엔 불꽃이 최고지. 배도 든든히!' },
      { id: 'bard', afterRound: 2, name: '북치는 음유시인', unlock: { tower: 'drum' }, short: '북 타워', text: '북 타워를 지을 수 있다 (바로 옆 타워의 피해 증가)', line: '북으로 박자를 맞추면 다들 힘이 날 거야.' },
      { id: 'gardener', afterRound: 3, name: '정원사', unlock: { tower: 'vine' }, short: '덩굴 타워', text: '덩굴 타워를 길 위에 지을 수 있다 (지나는 적을 찌르고 느리게)', line: '덩굴이 길을 붙잡아 줄 거예요.' },
      { id: 'mason', afterRound: 3, name: '늙은 석공', unlock: { tower: 'catapult' }, short: '투석 타워', text: '투석 타워를 지을 수 있다 (아주 멀리, 가까운 적은 못 맞힘)', line: '돌은 멀리 던질수록 좋지.' },
      { id: 'stormcaller', afterRound: 3, name: '번개 술사', unlock: { tower: 'storm' }, short: '번개 타워', text: '번개 타워를 지을 수 있다 (가까운 적에게 번개가 튄다, 날개 적도)', line: '찌릿찌릿! 뭉쳐 있으면 한 번에 지져 줄게.' },
      { id: 'herbalist', afterRound: 4, name: '약초 마녀', unlock: { tower: 'poison' }, short: '독 타워', text: '독 타워를 지을 수 있다 (방어를 무시하는 독)', line: '딱딱한 껍질도 독은 못 막지. 후후.' },
    ],
  },
  {
    id: 10,
    theme: 'sky',
    art: 'hires',
    artTheme: 'sky',
    title: '10챕터 · 구름 위 길 끝',
    intro: '길의 끝, 구름 위 대종탑. 마지막 전장에 지금까지 도운 이들이 모였다. 고요의 한가운데에서 모든 것이 세 갈래로 몰려온다.',
    goal: '대종탑을 지켜 내고, 대종을 울린다.',
    outro: '대종이 울렸다. 잿빛 고요가 걷히고 땅의 노래가 돌아온다. 길 끝에서, 순례단이 처음으로 한자리에 모였다.',
    map: [
      '___..T..S..__..T.___',
      '__..^...=..___..^.._',
      '_..======.U.__..T...',
      '_.T=..*.^..._.=====S',
      '_..===.+...P..=.^.._',
      '__T..=.U.^....=..T__',
      '_..=======:::==.^.__',
      '_..=.^..+=U...P..___',
      '_C==..T..=..^..__.._',
      '__.*.....=======...T',
      '___.T..+..^....=.___',
      '____...__....T.S.___',
    ],
    startGold: 460,
    finalRound: 7,
    wave: {
      baseCount: 18,
      perRound: 5,
      squirrelFrom: 1,
      turtleFrom: 3,
      firstInterval: 0.8,
      intervalStep: 0.05,
      minInterval: 0.33,
      hpScale: 1.3,
      hpGrowth: 0.55,
      specials: [{ kind: 'bat', from: 1, every: 3 }, { kind: 'fairy', from: 3, every: 8 }, { kind: 'digger', from: 2, every: 7 }, { kind: 'jelly', from: 2, every: 6 }, { kind: 'hedgehog', from: 2, every: 5 }],
    },
    bosses: [
      { kind: 'stormbat', round: 4, delay: 4, lane: 1 },
      { kind: 'cloudguard', round: 7, delay: 6, lane: 0 },
    ],
    companions: [
      { id: 'mage', afterRound: 1, name: '견습 마법사', unlock: { tower: 'frost' }, short: '서리 타워', text: '서리 타워를 지을 수 있다 (주변 적 감속)', line: '종소리를 따라왔어요! 서리는 맡겨 주세요.' },
      { id: 'cook', afterRound: 2, name: '불꽃 요리사', unlock: { tower: 'oven' }, short: '화염 타워', text: '화염 타워를 지을 수 있다 (범위 피해)', line: '긴 밤엔 불꽃이 최고지. 배도 든든히!' },
      { id: 'bard', afterRound: 2, name: '북치는 음유시인', unlock: { tower: 'drum' }, short: '북 타워', text: '북 타워를 지을 수 있다 (바로 옆 타워의 피해 증가)', line: '북으로 박자를 맞추면 다들 힘이 날 거야.' },
      { id: 'gardener', afterRound: 3, name: '정원사', unlock: { tower: 'vine' }, short: '덩굴 타워', text: '덩굴 타워를 길 위에 지을 수 있다 (지나는 적을 찌르고 느리게)', line: '덩굴이 길을 붙잡아 줄 거예요.' },
      { id: 'mason', afterRound: 3, name: '늙은 석공', unlock: { tower: 'catapult' }, short: '투석 타워', text: '투석 타워를 지을 수 있다 (아주 멀리, 가까운 적은 못 맞힘)', line: '돌은 멀리 던질수록 좋지.' },
      { id: 'stormcaller', afterRound: 3, name: '번개 술사', unlock: { tower: 'storm' }, short: '번개 타워', text: '번개 타워를 지을 수 있다 (가까운 적에게 번개가 튄다, 날개 적도)', line: '찌릿찌릿! 뭉쳐 있으면 한 번에 지져 줄게.' },
      { id: 'herbalist', afterRound: 4, name: '약초 마녀', unlock: { tower: 'poison' }, short: '독 타워', text: '독 타워를 지을 수 있다 (방어를 무시하는 독)', line: '딱딱한 껍질도 독은 못 막지. 후후.' },
    ],
  },
];

/** 챕터에서 처음부터 지을 수 있는 타워 */
export const BASE_TOWER: TowerKind = 'arrow';

// ---------- 공격 범위 모양(2026-11-29 컨셉 방향 23차, 1챕터 시험) ----------
// 타워마다 공격 범위가 칸 모양으로 정해진다. 좌표는 타워 칸 기준 칸 차이.
// 2026-11-30: 방향(아처 직선 띠, R로 돌리기)은 지금 맵 구조(넓은 들판·자주 꺾이는 길)에 맞지 않아 뺐다.
// 아처는 원형 사거리로 돌아가고, 방향 없는 서리 둘레 모양만 남는다.
export interface Offset {
  dx: number;
  dy: number;
}

const rect = (x0: number, x1: number, y0: number, y1: number): Offset[] => {
  const out: Offset[] = [];
  for (let dx = x0; dx <= x1; dx++) for (let dy = y0; dy <= y1; dy++) out.push({ dx, dy });
  return out;
};

/** 타워 모양(자기 칸 포함). hill이면 언덕 보너스(서리는 한 겹 더) */
export function shapeOf(kind: TowerKind, level: number, hill = false): Offset[] | null {
  if (kind === 'frost') {
    // 둘레: 3×3, 3×3+십자 끝, 5×5에서 모서리 뺀 것, 영웅 5×5
    const r = level >= 3 ? 2 : 1;
    const base = rect(-r, r, -r, r).filter((o) => !(level === 3 && Math.abs(o.dx) === 2 && Math.abs(o.dy) === 2));
    if (level === 2) base.push({ dx: 2, dy: 0 }, { dx: -2, dy: 0 }, { dx: 0, dy: 2 }, { dx: 0, dy: -2 });
    if (hill) for (const o of rect(-r - 1, r + 1, -r - 1, r + 1)) if ((Math.abs(o.dx) === r + 1) !== (Math.abs(o.dy) === r + 1) && (o.dx === 0 || o.dy === 0)) base.push(o);
    return base;
  }
  return null;
}

/** 모양 칸(맵 좌표) */
export function shapeTiles(kind: TowerKind, level: number, x: number, y: number, hill = false): Offset[] | null {
  const sh = shapeOf(kind, level, hill);
  if (!sh) return null;
  return sh.map(({ dx, dy }) => ({ dx: x + dx, dy: y + dy }));
}

// ---------- 라운드 사건(2026-11-29 컨셉 방향 20차) ----------
// 일반 라운드(1라운드·보스 라운드 제외)마다 사건이 하나 붙는다. 무작위가 아니라 챕터·라운드로 정해져
// 다시 할 때는 대비할 수 있다. 다음 라운드 안내에 미리 보인다.
export type RoundEventKind = 'elite' | 'swarm' | 'rush' | 'fog' | 'armored';
export const ROUND_EVENTS: Record<RoundEventKind, { name: string; desc: string }> = {
  elite: { name: '정예 무리', desc: '네 마리 중 한 마리가 금빛 정예다(체력 ×2, 골드 ×2).' },
  swarm: { name: '몰아치기', desc: '적이 촘촘하게 몰려온다(나오는 간격 ×0.75).' },
  rush: { name: '질주', desc: '보스가 아닌 적이 모두 15% 빠르다.' },
  fog: { name: '짙은 안개', desc: '모든 타워의 사거리가 0.3 줄어든다. 언덕·받침돌이 더 귀하다.' },
  armored: { name: '갑옷 무리', desc: '보스가 아닌 적이 단단함 +2를 두른다. 한 방이 센 타워나 독이 좋다.' },
};
export const ELITE_HP = 2;
export const RUSH_SPEED = 1.15;
export const FOG_RANGE = 0.3;
export const ARMORED_BONUS = 2;
export const SWARM_INTERVAL = 0.75;

export function roundEvent(ch: Chapter, round: number): RoundEventKind | null {
  if (round <= 1 || round > ch.finalRound || ch.bosses.some((b) => b.round === round)) return null;
  const order: RoundEventKind[] = ['elite', 'swarm', 'rush', 'fog', 'armored'];
  return order[(ch.id * 3 + round * 2) % order.length];
}

// ---------- 도감 ----------

/** 적마다 나오는 챕터 번호(도감용). 일반 적·특별한 적·보스·분열로 생기는 적까지 */
export function enemyAppearances(): Map<EnemyKind, number[]> {
  const out = new Map<EnemyKind, number[]>();
  const add = (k: EnemyKind, id: number) => {
    const list = out.get(k) ?? [];
    if (!list.includes(id)) list.push(id);
    out.set(k, list);
    const sp = ENEMIES[k].split;
    if (sp) add(sp.kind, id);
  };
  for (const ch of CHAPTERS) {
    add('mushroom', ch.id);
    if (ch.wave.squirrelFrom <= ch.finalRound) add('squirrel', ch.id);
    if (ch.wave.turtleFrom <= ch.finalRound) add('turtle', ch.id);
    for (const s of ch.wave.specials ?? []) add(s.kind, ch.id);
    for (const b of ch.bosses) add(b.kind, ch.id);
  }
  return out;
}

/** 타워가 처음 쓰이는 챕터와 여는 동료(도감용) */
export function towerOrigin(kind: TowerKind): { chapter: number; companion: string | null } {
  if (kind === BASE_TOWER) return { chapter: 1, companion: null };
  for (const ch of CHAPTERS) {
    const c = ch.companions.find((m) => 'tower' in m.unlock && m.unlock.tower === kind);
    if (c) return { chapter: ch.id, companion: c.name };
  }
  return { chapter: 0, companion: null };
}

// ---------- 도전과제(2026-12-09) ----------
// 챕터마다 클리어와 함께 노려 볼 작은 목표 3개. 보상은 메뉴의 표시뿐이고 골드는 주지 않는다(골드는 적 처치로만).
// 타워 수 기준은 공략 봇이 쓴 최대 타워 수보다 조금 적게 잡은 가안이다.
export type Challenge =
  | { kind: 'flawless' } // 야영지 체력을 하나도 잃지 않고 클리어
  | { kind: 'bossClean' } // 마지막 라운드(최종 보스)에 적을 하나도 흘리지 않고 클리어
  | { kind: 'maxTowers'; n: number } // 동시에 서 있는 타워를 n개 이하로 유지하고 클리어
  | { kind: 'noSell' } // 타워를 한 번도 팔지 않고 클리어
  | { kind: 'noHero' }; // 영웅을 부르지 않고 클리어

export const CHALLENGES: Record<number, Challenge[]> = {
  1: [{ kind: 'bossClean' }, { kind: 'maxTowers', n: 7 }, { kind: 'noSell' }],
  2: [{ kind: 'flawless' }, { kind: 'maxTowers', n: 5 }, { kind: 'noHero' }],
  3: [{ kind: 'bossClean' }, { kind: 'maxTowers', n: 6 }, { kind: 'noSell' }],
  4: [{ kind: 'flawless' }, { kind: 'maxTowers', n: 8 }, { kind: 'noHero' }],
  5: [{ kind: 'flawless' }, { kind: 'maxTowers', n: 8 }, { kind: 'noSell' }],
  6: [{ kind: 'flawless' }, { kind: 'maxTowers', n: 8 }, { kind: 'noHero' }],
  7: [{ kind: 'bossClean' }, { kind: 'maxTowers', n: 10 }, { kind: 'noSell' }],
  8: [{ kind: 'flawless' }, { kind: 'maxTowers', n: 8 }, { kind: 'noHero' }],
  9: [{ kind: 'bossClean' }, { kind: 'maxTowers', n: 12 }, { kind: 'noSell' }],
  10: [{ kind: 'flawless' }, { kind: 'maxTowers', n: 9 }, { kind: 'noHero' }],
};
