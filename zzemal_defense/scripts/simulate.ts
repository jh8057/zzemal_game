// 난이도 가늠용 자동 플레이. 봇 규칙은 bots.ts에 있다.
// 실행: npm run simulate -- [챕터 번호, 생략하면 전부]   VERBOSE=1이면 라운드별 체력·골드 출력
// BOT=smart|arrow|naive 로 한 봇만 돌릴 수 있다(생략하면 셋 다).
import { CHAPTERS, COMMANDS, ENEMIES } from '../src/config';
import { COMMAND_ORDER } from '../src/logic/commands';
import { BOT_NAME, botChoke, botCommand, botDeck, play, type BotKind } from './bots';

// 실험용 손잡이: GOLD=시작 골드 배율, KILL=처치 골드 배율(설정 파일을 바꾸기 전에 가늠할 때)
const GOLD_MUL = Number(process.env.GOLD ?? 1);
const KILL_MUL = Number(process.env.KILL ?? 1);
if (GOLD_MUL !== 1) for (const c of CHAPTERS) c.startGold = Math.round(c.startGold * GOLD_MUL);
if (KILL_MUL !== 1) for (const e of Object.values(ENEMIES)) if (!e.boss) e.gold = Math.round(e.gold * KILL_MUL);

const only = process.argv[2] ? Number(process.argv[2]) : null;
const verbose = Boolean(process.env.VERBOSE);
const BOTS: BotKind[] = process.env.BOT ? [process.env.BOT as BotKind] : ['smart', 'arrow', 'naive'];

for (const ch of CHAPTERS) {
  if (only !== null && ch.id !== only) continue;
  const parts: string[] = [];
  for (const bot of BOTS) {
    const deck = botDeck(ch, bot);
    const choke = botChoke(ch, bot, deck);
    // COMMANDS=1이면 공략 봇의 덱으로 지휘 기술 네 가지를 견준다
    if (process.env.COMMANDS && bot === 'smart')
      for (const c of COMMAND_ORDER) {
        const v = play(ch, bot, deck, c, choke);
        console.log(`  ${ch.id}챕터 ${COMMANDS[c].name}: ${v.won ? `승리 ${v.hp}/20` : `패배(${v.round}라운드)`}`);
      }
    const command = botCommand(ch, bot, deck, choke);
    // CHOKES=1이면 길목마다, 막기에 맞는 덱으로 막은 결과를 견준다
    if (process.env.CHOKES && bot === 'smart')
      for (const c of [undefined, ...(ch.chokes ?? [])]) {
        const v = play(ch, bot, botDeck(ch, bot, c), command, c);
        console.log(`  ${ch.id}챕터 ${c ? `${c.name} 막기` : '막지 않음'}: ${v.won ? `승리 ${v.hp}/20` : `패배(${v.round}라운드)`}`);
      }
    const r = play(ch, bot, deck, command, choke);
    parts.push(`${BOT_NAME[bot]} ${r.won ? `승리 ${r.hp}/20` : `패배(${r.round}라운드)`} · ${COMMANDS[command].name}${choke ? ` · ${choke.name} 막기` : ''}${r.boss.length ? ` [${r.boss.join(', ')}]` : ''}${bot === 'smart' && process.env.DECK ? ` 덱 ${r.deck.join(',')}` : ''}`);
    if (verbose) {
      console.log(`  [${BOT_NAME[bot]}]`);
      for (const l of r.log) console.log(l);
    }
  }
  console.log(`${ch.title}: ${parts.join(' · ')}`);
}
