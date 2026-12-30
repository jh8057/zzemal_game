// 한 장씩 따로 그린 동료. 자세와 몸이 서로 다르다. 오른쪽(괴물 쪽)을 보고, viewBox 0 0 120 100, 발바닥은 y=92.
const INK = '#2a2320';
export const flame = (x: number, y: number, s = 1): string => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 0C-12 -2 -13 -14 -4 -21C-4 -15 2 -17 1 -28C12 -20 14 -3 0 0Z" fill="#f2762e"/><path d="M0 -1C-6 -3 -5 -9 0 -14C6 -9 6 -2 0 -1Z" fill="#ffd866"/></g>`;
/** 날카로운 눈과 눈썹 */
const eye = (x: number, y: number): string => `<path d="M${x - 5} ${y - 3}L${x + 6} ${y}Q${x + 1} ${y + 5} ${x - 4} ${y + 2}Z" fill="#ffd766"/><path d="M${x + 1} ${y - 1}v4" stroke="${INK}" stroke-width="2"/><path d="M${x - 7} ${y - 5}L${x + 7} ${y - 1}" stroke="${INK}" stroke-width="2.600" stroke-linecap="round"/>`;

export const FRIENDS: Record<string, string> = {
  // 배를 깔고 기며, 등 위로 말아 올린 꼬리 끝에 불을 붙인다
  newt: `<path d="M44 74L30 80L22 92H38L42 85L54 80ZM82 74L76 84L68 92H84L90 82Z" fill="#7d2f24"/>
    <path d="M28 84C4 78 0 44 18 30C26 22 38 24 40 32C30 30 22 38 22 48C22 60 34 62 46 60C62 54 76 58 86 58L92 76C76 88 48 90 28 84Z" fill="#d1593a"/><path d="M34 85C54 90 78 86 92 76L90 70C74 78 52 80 34 85Z" fill="#f6c98a"/>
    <path d="M40 62L44 46L54 58L60 42L68 57L76 44L82 58Z" fill="#8fa0a8"/><path d="M44 46l3 14M60 42l2 15M76 44l1 13" stroke="#4d5a66" stroke-width="2.500"/>
    <path d="M78 58C80 44 96 40 106 48C114 52 119 58 118 64C114 72 100 76 88 76C80 74 77 66 78 58Z" fill="#d1593a"/><path d="M92 71C102 71 112 68 118 63C116 72 102 77 90 76Z" fill="#f6c98a"/>${eye(100, 55)}
    <path d="M54 78L48 86L54 92H40L38 86L42 76ZM92 76L98 84L108 92H92L84 80Z" fill="#d1593a"/>${flame(38, 34, 1.1)}`,
  // 두 발로 서서 갈고리 지팡이에 건 등불을 치켜든다
  mole: `<path d="M34 86L28 92H50L52 84ZM58 86L56 92H78L68 84Z" fill="#c98f86"/>
    <path d="M22 88C14 60 22 34 44 30C64 30 74 54 74 88C58 94 36 94 22 88Z" fill="#6b5563"/><path d="M46 90C44 70 50 56 62 54C72 62 74 76 74 88C66 92 54 92 46 90Z" fill="#cbaa9c"/>
    <path d="M18 88C10 62 18 40 34 34L54 48C40 56 34 72 36 92C28 92 22 90 18 88Z" fill="#3f6470"/>
    <path d="M30 34C30 14 52 8 64 18C74 24 82 32 86 38C84 44 74 46 64 48C48 52 32 48 30 34Z" fill="#7d6575"/><path d="M76 30C84 30 90 36 88 42C82 46 74 42 76 30Z" fill="#ea9a94"/><path d="M54 26l9 3" stroke="${INK}" stroke-width="3.500" stroke-linecap="round"/><path d="M28 30C28 12 48 4 62 16C50 16 40 24 38 44C32 42 28 38 28 30Z" fill="#3f6470"/>
    <path d="M92 92L88 14C90 4 106 4 106 16" stroke="#7a4a2c" stroke-width="4.500" fill="none" stroke-linecap="round"/><path d="M98 20H114L117 44H95Z" fill="#ffd95a"/><path d="M96 20H116L106 12ZM93 43H119V49H93Z" fill="#6e3a2c"/><path d="M106 40C99 38 101 31 106 25C111 31 113 38 106 40Z" fill="#f2762e"/>
    <path d="M56 56C68 54 80 54 90 58L88 70C76 70 64 70 54 70Z" fill="#6b5563"/><path d="M82 55L98 54L95 59L100 61L95 64L99 68L84 71Z" fill="#f0c4b4"/>`,
  // 주저앉아 화로를 끌어안는다
  badger: `<path d="M8 84C2 56 16 30 44 30C68 32 78 56 76 88C58 94 22 96 8 84Z" fill="#565364"/><path d="M34 90C32 72 42 60 58 58C72 64 76 76 76 88C64 93 48 93 34 90Z" fill="#a8a2ac"/>
    <path d="M40 92C44 80 60 78 72 84L76 92Z" fill="#33303f"/>
    <path d="M24 34C24 14 44 4 62 10C76 14 88 26 92 38C88 46 76 48 62 48C44 52 26 50 24 34Z" fill="#f3ecdc"/><path d="M34 14C44 6 58 8 66 16C74 22 80 28 84 34C72 38 56 36 46 32C38 28 34 22 34 14Z" fill="#33303f"/><path d="M26 22C20 14 26 4 36 8L40 18Z" fill="#33303f"/><path d="M86 32C92 32 95 38 92 42C87 42 84 38 86 32Z" fill="${INK}"/><path d="M58 21L70 26Q64 31 58 27Z" fill="#ffd766"/><path d="M64 23v5" stroke="${INK}" stroke-width="2"/>
    <path d="M74 66H116L110 86H80Z" fill="#c9603a"/><path d="M71 60H119V68H71Z" fill="#f0b060"/><path d="M84 86L80 93M106 86L110 93" stroke="#6e3a2c" stroke-width="5"/>${flame(84, 62, 0.9)}${flame(108, 62, 0.8)}${flame(96, 63, 1.5)}
    <path d="M26 54C38 48 50 54 58 64L86 70L84 82C66 84 44 80 30 70Z" fill="#565364"/><path d="M82 69L92 70L90 74L93 77L88 79L89 83L80 82Z" fill="#33303f"/>`,
  // 발끝으로 달리며 불씨를 던진다
  raccoon: `<path d="M34 66C20 72 6 62 6 44C6 30 16 24 24 30C30 36 22 44 26 52C30 58 38 56 42 56Z" fill="#8c8594"/><path d="M6 44C6 40 7 37 8 34L25 38C24 41 24 44 24 46ZM8 58C10 62 13 65 16 67L30 56C27 54 26 51 25 49Z" fill="#332d3d"/>
    <path d="M44 66L28 78L12 80L10 88L30 89L54 78ZM60 66L70 78L64 92H80L82 76L74 60Z" fill="#4d4757"/>
    <path d="M32 62C32 42 50 32 66 34C80 38 84 54 76 66C66 78 40 78 32 62Z" fill="#8c8594"/><path d="M50 74C54 60 66 50 80 50C82 58 78 66 72 70C66 75 58 76 50 74Z" fill="#e2d7c6"/>
    <path d="M52 18L50 4L62 10ZM74 12L82 0L86 14Z" fill="#4d4757"/><path d="M48 28C48 12 64 6 78 10C88 14 98 24 102 32C98 40 86 42 74 42C60 44 48 40 48 28Z" fill="#a39cab"/><path d="M58 20C70 14 82 18 90 28C82 36 68 34 58 32Z" fill="#332d3d"/><path d="M80 36C88 36 96 34 102 31C100 40 88 43 78 42Z" fill="#f1e8d8"/><circle cx="101" cy="31" r="3.500" fill="${INK}"/><path d="M74 23L85 27Q79 32 73 28Z" fill="#ffd766"/><path d="M80 25v4" stroke="${INK}" stroke-width="2"/>
    <path d="M62 46C74 46 86 52 98 56L96 66C82 66 68 62 58 58Z" fill="#8c8594"/><path d="M92 54L106 56L108 64L94 67Z" fill="#332d3d"/>${flame(108, 58, 1)}<circle cx="96" cy="78" r="3" fill="#f2762e"/><circle cx="110" cy="74" r="2.500" fill="#ffd866"/>`,
  // 온몸을 뻗어 덮친다. 꼬리는 뒤로 흐르는 불이다
  lynx: `<path d="M34 62C22 58 20 46 4 50C10 42 8 36 0 28C14 28 20 32 26 30C24 24 20 20 18 12C32 16 40 30 46 46Z" fill="#f2762e"/><path d="M36 56C28 52 26 44 14 42C20 38 24 38 30 38C36 42 40 48 42 52Z" fill="#ffd866"/>
    <path d="M42 62L26 74L10 78L4 88L22 86L52 74ZM76 52L92 62L106 62L110 70L92 72L70 64Z" fill="#8d4a22"/>
    <path d="M30 62C32 46 48 42 62 38C74 32 88 32 92 44C92 56 80 62 68 66C56 74 34 78 30 62Z" fill="#e0883a"/><path d="M42 73C56 72 72 60 92 50C90 58 80 62 68 66C60 71 50 75 42 73Z" fill="#fbe3b4"/><path d="M44 47l5 11M55 42l5 11M66 37l4 10" stroke="#8d4a22" stroke-width="4" stroke-linecap="round"/>
    <path d="M48 62L38 78L24 86L22 94L40 92L58 72ZM82 50L98 50L112 46L118 52L104 60L84 62Z" fill="#e0883a"/><path d="M112 46l7 1M114 50l6 2M112 54l5 3" stroke="#fff3d6" stroke-width="2.500" stroke-linecap="round"/>
    <path d="M72 20L66 -2L84 12ZM90 12L96 -4L101 16Z" fill="#8d4a22"/><path d="M68 28C66 14 80 8 92 10C104 12 114 22 116 30C112 38 102 42 92 42L84 50L80 42L74 46C70 40 68 34 68 28Z" fill="#e0883a"/><path d="M92 36C100 36 110 33 116 29C115 39 104 45 92 44L84 52L80 43Z" fill="#fbe3b4"/><path d="M100 38L112 35L108 41Z" fill="#401d20"/><circle cx="115" cy="28" r="3" fill="${INK}"/>${eye(96, 24)}`,
};
