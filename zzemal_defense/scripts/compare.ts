// 같은 자리·같은 라운드에서 타워 한 종류(3단계)가 준 총 피해를 비교한다(새 타워 세기 가늠용).
// 실행: npx vite-node scripts/compare.ts -- [챕터] [라운드]
import { CHAPTERS, TOWERS, type TowerKind } from '../src/config';
import { World } from '../src/logic/world';

const chId = Number(process.argv[2] ?? 7);
const round = Number(process.argv[3] ?? 5);
const ch = CHAPTERS[chId - 1];
for (const kind of Object.keys(TOWERS) as TowerKind[]) {
  if (kind === 'drum') continue;
  const w = new World(ch);
  w.gold = 1e6;
  w.companions = ch.companions.map((c) => c.id);
  // 길이 가장 많이 지나는 빈 칸(사거리 2.5 기준)에 하나 짓는다
  let best: { x: number; y: number } | null = null;
  let bestN = -1;
  for (let y = 0; y < w.map.height; y++)
    for (let x = 0; x < w.map.width; x++) {
      const n = w.map.pathTiles.filter((p) => Math.hypot(p.x - x, p.y - y) <= 2.5).length;
      if (n > bestN && (kind === 'vine' ? w.isPath({ x, y }) : !w.isPath({ x, y })) && w.placeTower(kind, { x, y }).ok) {
        if (best) w.sellTower(w.towers[0].id);
        best = { x, y };
        bestN = n;
      } else if (w.towers.length > 1) w.sellTower(w.towers[w.towers.length - 1].id);
    }
  const t = w.towers[0];
  w.upgradeTower(t.id);
  w.upgradeTower(t.id);
  w.round = round - 1;
  w.campHp = 1e6;
  w.startRound();
  let dealt = 0;
  const hp = new Map<number, number>();
  for (let i = 0; i < 30 * 300 && w.phase === 'wave'; i++) {
    for (const e of w.enemies) hp.set(e.id, e.hp);
    w.step(1 / 30);
    for (const e of w.enemies) if (hp.has(e.id)) dealt += Math.max(0, hp.get(e.id)! - e.hp);
    for (const ev of w.events) if (ev.type === 'kill') dealt += 0; // 쓰러진 적의 마지막 피해는 생략(비교용)
    w.events = [];
  }
  const cost = TOWERS[kind].levels.reduce((s, l) => s + l.cost, 0);
  console.log(`${TOWERS[kind].name.padEnd(8)} 총 피해 ${Math.round(dealt)} · 골드당 ${(dealt / cost).toFixed(1)}`);
}
