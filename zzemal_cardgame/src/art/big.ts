// 큰 그림: 전설, 괴물, 여행자, 배경. 전설은 오른쪽을, 괴물은 왼쪽을 본다.
const INK = '#221b22';

const LEGEND: Record<string, string> = {
  ember: `<g class="breathe">
    <path class="flap" d="M92 78Q40 60 26 8Q58 22 72 14Q82 32 100 34Q112 50 116 74Z" fill="#8f2f2a"/><path d="M92 76Q56 52 28 10M94 72Q80 44 72 16M100 70Q104 52 100 36" stroke="#5e1d20" stroke-width="3" fill="none"/>
    <path d="M78 118Q34 148 18 116Q14 100 26 94Q26 116 52 112Q66 108 74 96Z" fill="#c8432f"/>
    <path d="M26 96Q12 92 14 74Q20 80 24 76Q22 66 30 58Q30 68 38 72Q42 88 26 96Z" fill="#f6902f"/><path d="M26 93q-6 -6 -1 -14q8 6 1 14Z" fill="#ffe07a"/>
    <path d="M84 138l-8 26h18l6 -22ZM120 138l2 26h18l-4 -30Z" fill="#a33528"/>
    <ellipse cx="104" cy="112" rx="38" ry="34" fill="#d4502f"/><path d="M112 88Q142 98 136 128Q124 148 104 144Q118 118 112 88Z" fill="#ffc874"/><path d="M119 104q12 0 18 2M120 116q10 1 17 2M117 128q9 2 15 1" stroke="#e2933f" stroke-width="3" fill="none"/>
    <path d="M100 142l-6 24h20l6 -22Z" fill="#d4502f"/>
    <path d="M112 92Q112 66 124 58L150 72Q144 92 134 104Z" fill="#d4502f"/>
    <path d="M118 38Q104 26 102 8Q118 14 130 28ZM140 28Q140 10 154 2Q156 18 152 32Z" fill="#f3dcae" stroke="#8f2f2a" stroke-width="2"/>
    <path d="M110 58Q108 28 142 26Q160 28 166 44Q186 48 186 62Q180 78 156 78Q120 84 110 58Z" fill="#dd5b34"/><path d="M150 70Q170 74 185 64Q180 78 156 80Q138 82 126 76Q140 76 150 70Z" fill="#ffc874"/>
    <circle cx="146" cy="48" r="10" fill="#fff3cf"/><circle cx="149" cy="48" r="6.4" fill="${INK}"/><circle cx="151.500" cy="45" r="2.300" fill="#fff"/><path d="M134 38q10 -8 20 -2" stroke="#8f2f2a" stroke-width="4" fill="none" stroke-linecap="round"/>
    <circle cx="178" cy="55" r="2.400" fill="${INK}"/><path d="M160 71l4 7 4 -8" fill="#fff"/>
    <path d="M190 64q12 -8 8 -18q12 8 8 20q-4 10 -16 8Z" fill="#f6902f"/></g>`,
  shade: `<g class="breathe">
    <path class="flap" d="M70 118Q10 140 8 92Q8 48 48 22Q40 52 58 66Q78 82 84 104Z" fill="#2e3157"/><path d="M48 22Q26 34 16 60Q28 52 38 58Q38 40 48 22Z" fill="#c8d2f4"/>
    <path d="M74 126l-10 40h14l14 -36ZM128 120l8 46h14l-6 -54Z" fill="#1f2142"/>
    <path d="M62 110Q64 80 100 82Q134 78 146 100Q148 130 118 134Q76 142 62 110Z" fill="#383c6b"/><path d="M122 88Q148 96 142 118Q134 132 118 130Q130 112 122 88Z" fill="#c8d2f4"/>
    <path d="M90 128l-4 38h14l8 -36ZM116 126l2 40h14l2 -44Z" fill="#383c6b"/><path d="M85 156h15v10h-15ZM118 156h14v10h-14Z" fill="#c8d2f4"/>
    <path d="M108 44L100 4L128 24ZM142 24L164 0L164 40Z" fill="#2e3157"/><path d="M110 36l-4 -20 14 12ZM150 24l9 -12 0 20Z" fill="#8f9be0"/>
    <path d="M104 48Q112 22 140 22Q166 26 170 48Q178 60 198 66Q188 78 164 80Q130 94 110 74Q100 62 104 48Z" fill="#434880"/><path d="M130 82Q150 62 197 66Q188 79 164 81Q146 88 130 82Z" fill="#dfe6fb"/>
    <path d="M142 50q12 -9 20 2q-10 6 -20 -2Z" fill="#ffe27a"/><path d="M152 46v9" stroke="${INK}" stroke-width="3.500"/><circle cx="195" cy="66" r="3.600" fill="${INK}"/>
    <path d="M112 78Q132 94 152 84L156 94Q132 106 108 90Z" fill="#8a5fb8"/><path d="M112 88Q84 92 70 78Q88 104 114 98Z" fill="#8a5fb8"/>
    <g fill="#8f9be0" opacity=".7"><circle cx="30" cy="150" r="4"/><circle cx="48" cy="162" r="2.500"/><circle cx="16" cy="136" r="2.500"/></g></g>`,
  stump: `<g class="breathe">
    <path d="M52 128h26v38H48ZM116 128h26v38h-28Z" fill="#4c4034"/>
    <path d="M26 112Q18 62 66 48Q112 34 142 62Q160 88 148 124Q132 148 84 148Q36 148 26 112Z" fill="#6f5b46"/><path d="M60 146Q88 114 140 130Q128 148 84 148Z" fill="#a98f6c"/>
    <path d="M30 78L40 40L64 46L74 20L98 34L112 22L124 54Q98 44 72 58Q48 66 30 78Z" fill="#84897f"/><path d="M40 40l10 24M74 20l2 32M98 34l-2 16M112 22l-4 26" stroke="#5d625a" stroke-width="3.500"/>
    <path d="M34 62Q44 46 62 50Q58 62 46 62Q42 70 34 62ZM88 38Q104 26 120 42Q110 50 100 44Q94 48 88 38Z" fill="#6f9c46"/>
    <path d="M84 24V6M84 14q-14 0 -14 -11q12 0 14 11ZM84 12q12 0 13 -11q-12 0 -13 11Z" fill="#8fc05c" stroke="#5a7a35" stroke-width="2"/>
    <path d="M36 128h26v38H32ZM100 130h26v36h-28Z" fill="#6f5b46"/><path d="M34 158h26M100 158h26" stroke="#3a3027" stroke-width="3" stroke-dasharray="4 5"/>
    <circle cx="126" cy="50" r="11" fill="#6f5b46"/><circle cx="126" cy="50" r="5" fill="#a98f6c"/><circle cx="160" cy="48" r="10" fill="#6f5b46"/>
    <circle cx="146" cy="76" r="31" fill="#7b664f"/><ellipse cx="164" cy="88" rx="19" ry="14" fill="#cfb68d"/><ellipse cx="174" cy="80" rx="7" ry="5" fill="${INK}"/><path d="M160 96q8 6 16 -1" stroke="${INK}" stroke-width="3" fill="none" stroke-linecap="round"/>
    <circle cx="150" cy="68" r="4.500" fill="${INK}"/><circle cx="151.500" cy="66.500" r="1.600" fill="#fff"/><path d="M142 58l14 2" stroke="#4c4034" stroke-width="4" stroke-linecap="round"/></g>`,
};
export const legendArt = (id: string): string => `<svg viewBox="0 0 210 172" class="legend-art" aria-hidden="true">${LEGEND[id]}</svg>`;

const eye = (x: number, y: number, r: number, c = '#f4d35e') => `<circle class="eye" cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const MONSTER: Record<string, string> = {
  wolf: `<path d="M212 150Q262 150 252 92Q240 114 206 112Z" fill="#5d6470"/><path d="M92 170l-14 62h22l18 -56ZM186 168l16 64h20l-8 -72Z" fill="#454b57"/>
    <path class="bulk" d="M64 134Q74 88 130 92Q196 82 220 126Q226 172 178 180Q108 196 76 172Z" fill="#6d7583"/><path d="M96 94l10 -20 12 16 12 -20 12 18 14 -18 8 20 16 -14 4 20Z" fill="#454b57"/>
    <path d="M112 172l-6 60h22l10 -58ZM164 172l4 60h22l0 -62Z" fill="#6d7583"/><path d="M102 224h24M168 224h24" stroke="#e8e2d2" stroke-width="5" stroke-dasharray="5 4"/>
    <g class="head"><path d="M86 74L84 30L112 58ZM116 58L140 26L136 78Z" fill="#454b57"/><path d="M76 98Q80 60 114 58Q144 64 144 104Q132 136 96 134Q48 142 20 122Q26 104 62 104Z" fill="#7d8695"/><path d="M22 122Q58 124 92 116Q94 134 62 138Q36 138 22 122Z" fill="#c4c8cc"/><path d="M36 128l5 12 5 -11 5 11 5 -12 6 11 4 -12" fill="#fff"/><circle cx="22" cy="116" r="6" fill="${INK}"/>${eye(92, 90, 6)}<path d="M78 78l24 6" stroke="#2f343d" stroke-width="5"/></g>`,
  hog: `<path d="M86 184l-6 48h26l6 -44ZM190 180l8 52h24l-2 -60Z" fill="#3d302c"/><g class="spines"><path d="M92 78L84 28L112 62L118 14L138 56L154 10L164 58L190 22L186 70L220 48L204 92L240 88L216 118L246 128L214 146Z" fill="#c7b795"/></g>
    <path class="bulk" d="M54 138Q60 76 142 74Q222 78 226 144Q222 198 140 198Q62 198 54 138Z" fill="#6b4f45"/><path d="M116 188l-4 44h28l2 -42ZM162 190l4 42h26l0 -46Z" fill="#6b4f45"/>
    <g class="head"><path d="M94 86L92 54L118 80Z" fill="#4d3731"/><path d="M46 140Q48 92 96 92Q134 100 130 146Q120 184 82 182Q40 178 46 140Z" fill="#7d5d51"/><rect x="24" y="126" width="38" height="38" rx="14" fill="#c39584"/><path d="M36 138v13M49 138v13" stroke="${INK}" stroke-width="5" stroke-linecap="round"/><path d="M60 164Q36 164 36 184Q58 192 74 170ZM88 170Q84 186 72 190Q92 194 100 172Z" fill="#f6eed9"/>${eye(86, 122, 6)}<path d="M70 108l24 6" stroke="#3d302c" stroke-width="6"/></g>`,
  shroom: `<path d="M84 128Q78 232 104 232H168Q192 230 184 128Z" fill="#e8d9bb"/><path d="M92 214h84M88 196h94" stroke="#cbb892" stroke-width="4"/><path d="M98 222q-18 12 -30 8q2 -16 22 -20ZM172 222q18 12 30 8q-2 -16 -22 -20Z" fill="#d3c19c"/>
    <g class="cap bulk"><path d="M26 134Q28 34 134 30Q240 34 242 134Q190 156 134 154Q78 156 26 134Z" fill="#8c3f5b"/><path d="M26 134Q78 156 134 154Q190 156 242 134Q236 150 134 164Q34 150 26 134Z" fill="#5d2740"/><g fill="#f1d9c0"><ellipse cx="88" cy="78" rx="19" ry="14"/><ellipse cx="154" cy="58" rx="16" ry="11"/><ellipse cx="194" cy="104" rx="20" ry="14"/><ellipse cx="124" cy="116" rx="12" ry="9"/><ellipse cx="58" cy="116" rx="10" ry="8"/></g></g>
    <g class="head"><path d="M104 184q8 7 16 0M142 184q8 7 16 0" stroke="${INK}" stroke-width="5" fill="none" stroke-linecap="round"/><ellipse cx="131" cy="202" rx="7" ry="5" fill="${INK}"/>${eye(112, 184, 0.1)}</g>`,
  spider: `<g fill="none" stroke="#2f2a3a" stroke-width="9" stroke-linejoin="round" stroke-linecap="round"><path d="M176 140L220 80L250 150M182 154L232 122L256 200M180 168L226 160L240 232M168 176L200 184L206 234"/><g class="claws"><path d="M96 140L58 70L22 130M92 154L42 116L14 190M96 168L56 158L40 230M106 178L82 186L76 234"/></g></g>
    <ellipse class="bulk belly" cx="178" cy="122" rx="62" ry="56" fill="#4a4060"/><path d="M178 78l16 26 -16 18 -16 -18ZM178 128l12 18 -12 14 -12 -14Z" fill="#d9a93e"/>
    <g class="head"><ellipse cx="108" cy="152" rx="40" ry="35" fill="#5b5075"/><path d="M84 178Q82 198 94 204M106 184Q106 202 116 206" stroke="#e8e2d2" stroke-width="7" fill="none" stroke-linecap="round"/>${eye(86, 146, 8)}${eye(108, 142, 9)}${eye(78, 162, 5)}${eye(126, 152, 5)}${eye(98, 126, 4)}${eye(118, 126, 4)}</g>`,
  owl: `<g class="wings"><path d="M70 96Q14 110 20 200Q50 190 66 208Q76 190 90 200ZM194 96Q250 110 246 200Q214 190 200 208Q190 190 176 200Z" fill="#4d3b33"/></g>
    <path class="bulk" d="M58 130Q58 40 132 38Q208 40 208 130Q210 222 132 224Q56 222 58 130Z" fill="#6d5546"/><path d="M84 160Q88 122 132 124Q178 122 182 160Q180 214 132 216Q86 214 84 160Z" fill="#cbb18a"/><path d="M100 148q8 9 16 0M126 148q8 9 16 0M150 148q8 9 16 0M112 170q8 9 16 0M138 170q8 9 16 0M124 192q8 9 16 0" stroke="#8a6f55" stroke-width="4" fill="none"/>
    <path d="M106 222v12M118 222v12M148 222v12M160 222v12" stroke="#d9a93e" stroke-width="7" stroke-linecap="round"/>
    <g class="head"><path d="M66 74L52 18L100 44ZM200 74L214 18L166 44Z" fill="#4d3b33"/><circle cx="100" cy="90" r="33" fill="#e6d5b5"/><circle cx="164" cy="90" r="33" fill="#e6d5b5"/>${eye(98, 90, 21, '#e8a33a')}${eye(162, 90, 21, '#e8a33a')}<circle cx="94" cy="90" r="9" fill="${INK}"/><circle cx="158" cy="90" r="9" fill="${INK}"/><path d="M120 104L132 134L144 104Z" fill="#d9a93e"/></g>`,
  tree: `<path d="M60 236Q74 200 70 150Q62 90 84 60L180 56Q206 90 198 150Q196 204 214 236Q190 222 176 236Q160 222 142 238Q124 222 104 238Q86 222 60 236Z" class="bulk" fill="#4e3d33"/><path d="M92 74Q88 130 94 190M180 74Q188 130 178 200M136 176Q132 200 138 226" stroke="#33271f" stroke-width="6" fill="none"/>
    <g class="claws"><path d="M78 110Q34 108 20 60M34 88Q16 92 6 80M28 74Q34 58 30 44M74 142Q38 150 22 186M36 160Q18 160 8 170" stroke="#4e3d33" stroke-width="13" fill="none" stroke-linecap="round"/></g><path d="M194 104Q236 96 246 50M232 84Q250 84 258 72M196 140Q232 150 244 184" stroke="#4e3d33" stroke-width="13" fill="none" stroke-linecap="round"/>
    <g class="leaves"><path d="M40 52Q36 4 90 14Q112 -10 146 8Q186 -8 206 20Q254 20 236 62Q214 84 184 70Q158 88 130 72Q100 88 78 72Q50 80 40 52Z" fill="#7a4a2c"/><path d="M62 44Q74 24 98 34Q120 14 146 30Q174 16 194 38Q180 52 160 46Q138 60 118 48Q92 62 62 44Z" fill="#a5642f"/></g>
    <g class="head">${eye(108, 112, 11, '#f0b44a')}${eye(162, 112, 11, '#f0b44a')}<path d="M92 94l28 12M178 94l-28 12" stroke="#2a1f19" stroke-width="8" stroke-linecap="round"/><path class="maw" d="M98 150Q134 132 172 150Q176 196 134 198Q94 196 98 150Z" fill="#1c120f"/><path d="M104 150l8 16 9 -20ZM130 143l8 18 9 -18ZM156 146l6 18 8 -14ZM112 192l8 -16 8 20ZM142 197l6 -20 9 16Z" fill="#cbb18a"/></g>`,
};
export const monsterArt = (kind: string): string => `<svg viewBox="0 0 264 240" class="monster-art" aria-hidden="true">${MONSTER[kind]}</svg>`;
export const minionArt = (id: string): string => id === 'spiderling'
  ? '<svg viewBox="0 0 100 80" aria-hidden="true"><g fill="none" stroke="#2f2a3a" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path d="M36 46L16 24 6 50M38 54L16 50 12 74M64 46L84 24 94 50M62 54L84 50 88 74"/></g><circle cx="50" cy="46" r="21" fill="#5b5075"/><circle cx="42" cy="44" r="5" fill="#f4d35e"/><circle cx="55" cy="42" r="5" fill="#f4d35e"/></svg>'
  : '<svg viewBox="0 0 100 80" aria-hidden="true"><path d="M36 78Q42 50 36 30H64Q58 52 66 78Z" fill="#5f4b3e"/><path d="M36 48Q16 46 12 28M64 46Q84 42 88 26" stroke="#5f4b3e" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M26 30Q22 6 50 8Q80 4 74 30Q50 42 26 30Z" fill="#a5642f"/><circle cx="44" cy="46" r="4.500" fill="#f0b44a"/><circle cx="57" cy="46" r="4.500" fill="#f0b44a"/></svg>';

export const travelerArt = `<svg viewBox="0 0 70 100" aria-hidden="true"><path d="M26 74l-4 22h10l4 -20ZM40 74l3 22h10l-4 -22Z" fill="#3b2c26"/><path d="M18 78Q20 40 36 38Q54 40 54 78Q36 86 18 78Z" fill="#2f6d62"/><path d="M18 78Q12 56 26 42Q24 64 30 80Z" fill="#20504a"/><circle cx="37" cy="28" r="14" fill="#f0cfa6"/><path d="M20 28Q18 8 38 10Q56 12 53 26Q42 20 32 22Q28 30 20 28Z" fill="#6b3f2a"/><circle cx="43" cy="28" r="2.200" fill="${INK}"/><path d="M60 94L58 34" stroke="#7a5432" stroke-width="4" stroke-linecap="round"/><path d="M52 56l8 2" stroke="#f0cfa6" stroke-width="6" stroke-linecap="round"/><rect x="10" y="46" width="13" height="18" rx="4" fill="#a87444"/></svg>`;

const trunk = (x: number, w: number, c: string) => `<path d="M${x} 0L${x + w * 0.2} 470Q${x - w * 0.3} 500 ${x - w * 0.6} 510H${x + w * 1.7}Q${x + w * 1.2} 500 ${x + w * 0.9} 470L${x + w} 0Z" fill="${c}"/>`;
/** 숲 배경. 어두운 안쪽에서 밝은 빈터로 이어진다 */
export const forestBack = `<svg viewBox="0 0 1280 720" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
  <defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2d5a52"/><stop offset=".55" stop-color="#9fbf8a"/><stop offset="1" stop-color="#dcd793"/></linearGradient><radialGradient id="sun" cx=".56" cy=".36" r=".42"><stop offset="0" stop-color="#fff6c4" stop-opacity=".95"/><stop offset="1" stop-color="#fff6c4" stop-opacity="0"/></radialGradient></defs>
  <rect width="1280" height="720" fill="url(#sky)"/><rect width="1280" height="720" fill="url(#sun)"/>
  <g opacity=".55">${[120, 240, 330, 470, 560, 830, 900, 1040, 1130].map((x, i) => trunk(x, 26 + (i % 3) * 8, '#7fa583')).join('')}</g>
  <g opacity=".85">${[40, 205, 400, 980, 1090, 1215].map((x, i) => trunk(x, 44 + (i % 2) * 16, '#4c7a62')).join('')}</g>
  <path d="M0 0H1280V70Q1200 120 1120 84Q1040 130 950 80Q860 118 780 66Q690 96 610 60Q520 100 430 66Q330 124 250 80Q150 130 80 88Q30 110 0 84Z" fill="#1f4a40"/>
  ${trunk(-30, 96, '#24443a')}${trunk(1232, 100, '#24443a')}
  <path d="M0 446Q300 420 640 436T1280 440V720H0Z" fill="#5d8a4a"/><path d="M0 482Q340 454 700 472T1280 474V720H0Z" fill="#3f6b3e"/><path d="M0 560Q400 536 760 552T1280 548V720H0Z" fill="#1d3a30"/></svg>`;
export const bushArt = `<svg viewBox="0 0 150 80" preserveAspectRatio="none" aria-hidden="true"><path d="M2 80Q-2 48 24 46Q26 18 54 26Q72 2 96 22Q124 14 128 44Q152 48 148 80Z" fill="#2c5a3a"/><path d="M14 80Q14 58 34 60Q42 38 62 48Q80 28 98 46Q122 42 124 64Q140 66 138 80Z" fill="#3f7a48"/><path d="M40 70l8 -14M74 66l4 -16M104 72l8 -12" stroke="#79ab5c" stroke-width="4" stroke-linecap="round"/></svg>`;
