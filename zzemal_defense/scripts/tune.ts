// 챕터별 시작 골드 자동 탐색(밸런스 작업용). 공략 봇은 넉넉히 이기고(체력 ≥ SMART_HP),
// 아처 타워만 봇·단순 봇은 지는 시작 골드 범위를 찾는다.
// 실행: npx vite-node scripts/tune.ts -- [챕터 번호]   KILL=처치 골드 배율(기본 1)
import { CHAPTERS, ENEMIES } from '../src/config';
import { botDeck, play } from './bots';

const SMART_HP = Number(process.env.SMART_HP ?? 1);
const KILL_MUL = Number(process.env.KILL ?? 1);
if (KILL_MUL !== 1) for (const e of Object.values(ENEMIES)) if (!e.boss) e.gold = Math.round(e.gold * KILL_MUL);
const only = process.argv[2] ? Number(process.argv[2]) : null;

for (const ch of CHAPTERS) {
  if (only !== null && ch.id !== only) continue;
  // PARAM=hp면 적 체력 배율(hpScale)을, 아니면 시작 골드를 바꿔 본다
  const hpMode = process.env.PARAM === 'hp';
  const orig = hpMode ? ch.wave.hpScale : ch.startGold;
  const ok: number[] = [];
  const rows: string[] = [];
  const values = hpMode ? Array.from({ length: 25 }, (_, i) => Math.round((orig * (0.6 + i * 0.05)) * 100) / 100) : Array.from({ length: 50 }, (_, i) => Math.round((orig * 0.8) / 10) * 10 + i * 20).filter((g) => g <= orig * 3);
  for (const g of values) {
    if (hpMode) ch.wave.hpScale = g;
    else ch.startGold = g;
    const s = play(ch, 'smart', botDeck(ch, 'smart'));
    const n = play(ch, 'naive');
    const a = play(ch, 'arrow');
    const pass = s.won && s.hp >= SMART_HP && !n.won && !a.won;
    if (pass) ok.push(g);
    const f = (r: ReturnType<typeof play>) => (r.won ? `승${r.hp}` : `패${r.round}`);
    rows.push(`${g}:${f(s)}/${f(n)}/${f(a)}${pass ? '✓' : ''}`);
  }
  if (hpMode) ch.wave.hpScale = orig;
  else ch.startGold = orig;
  console.log(`${ch.id}챕터(현재 ${orig}) 통과 ${hpMode ? '체력 배율' : '골드'}: ${ok.length ? ok.join(',') : '없음'}`);
  if (process.env.VERBOSE) console.log('  ' + rows.join('  '));
}
