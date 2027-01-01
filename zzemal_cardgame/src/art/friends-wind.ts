// 한 장씩 따로 그린 바람 동료(백로그 P07). 자세와 몸이 서로 다르다. 오른쪽(괴물 쪽)을 보고, viewBox 0 0 120 100, 발바닥은 y=92.
const INK = '#2a2320';
/** 날카로운 눈과 눈썹 */
const eye = (x: number, y: number): string => `<path d="M${x - 5} ${y - 3}L${x + 6} ${y}Q${x + 1} ${y + 5} ${x - 4} ${y + 2}Z" fill="#ffd766"/><path d="M${x + 1} ${y - 1}v4" stroke="${INK}" stroke-width="2"/><path d="M${x - 7} ${y - 5}L${x + 7} ${y - 1}" stroke="${INK}" stroke-width="2.600" stroke-linecap="round"/>`;

export const WIND_FRIENDS: Record<string, string> = {
  // 몸을 낮춰 내달리며 바늘을 찌른다. 꼬리와 목도리가 뒤로 날린다
  mouse: `<path d="M34 66C20 70 16 58 8 62C2 66 4 74 10 74" fill="none" stroke="#c98f86" stroke-width="4" stroke-linecap="round"/>
    <path d="M40 70L24 80L10 80L8 87L28 89L50 80ZM70 72L84 82L98 82L98 89L78 90L62 80Z" fill="#6d5c58"/>
    <path d="M28 68C28 48 46 40 64 44C78 46 84 56 80 66C74 78 40 82 28 68Z" fill="#ab9788"/><path d="M42 76C52 70 68 66 82 62C80 74 58 80 42 76Z" fill="#f0dccb"/>
    <path d="M60 52C44 46 36 34 16 34C22 38 20 42 10 44C26 46 28 54 42 56C50 60 58 62 62 62Z" fill="#2f8ea6"/>
    <circle cx="70" cy="22" r="14" fill="#8a766c"/><circle cx="71" cy="23" r="8.500" fill="#e0a79a"/><circle cx="90" cy="18" r="11" fill="#ab9788"/><circle cx="91" cy="19" r="6" fill="#e0a79a"/>
    <path d="M62 44C62 30 76 24 90 28C102 32 112 42 116 48C112 54 98 58 84 58C72 58 62 54 62 44Z" fill="#ab9788"/><path d="M82 56C96 56 108 52 116 48C114 57 96 63 82 60Z" fill="#f0dccb"/><circle cx="115" cy="47" r="3.400" fill="#c9606a"/>${eye(93, 42)}
    <path d="M58 56C68 50 82 54 88 60L84 67C74 64 64 64 58 62Z" fill="#2f8ea6"/><path d="M82 72L119 64L84 77Z" fill="#dfe9ea"/><path d="M64 66C72 68 80 70 86 70L86 77C76 78 66 76 60 72Z" fill="#ab9788"/>`,
  // 길게 일어서서 깃발 창을 앞으로 겨눈다
  weasel: `<path d="M34 86C18 90 6 82 6 68C10 76 20 78 30 74Z" fill="#8a4e28"/><path d="M8 70C4 66 4 62 6 58C12 62 14 68 14 74Z" fill="${INK}"/>
    <path d="M30 84L28 92H48L46 82ZM52 82L54 92H74L64 80Z" fill="#7a4424"/>
    <path d="M26 86C22 66 42 62 42 46C42 36 46 28 54 24L74 34C74 48 64 56 64 68C66 80 62 90 50 90C38 92 28 92 26 86Z" fill="#b8713a"/><path d="M50 88C48 72 58 62 60 48L72 42C72 52 64 58 64 68C66 80 60 90 50 88Z" fill="#fff0d3"/>
    <path d="M36 62L62 68L60 76L30 74Z" fill="#2f6d92"/><circle cx="56" cy="71" r="4" fill="#f0b548"/>
    <path d="M52 16C48 8 56 4 62 10L62 20Z" fill="#8a4e28"/><path d="M48 26C48 12 62 8 74 12C84 16 92 24 96 30C92 36 82 38 72 38C58 40 48 36 48 26Z" fill="#b8713a"/><path d="M72 37C82 37 90 34 96 30C96 38 84 43 70 42Z" fill="#fff0d3"/><circle cx="95" cy="29" r="3" fill="${INK}"/>${eye(77, 24)}
    <path d="M14 66L108 48" stroke="#6b4526" stroke-width="4.500" stroke-linecap="round"/><path d="M102 42L120 45L106 55Z" fill="#dfe9ea"/><path d="M98 51L100 74L92 68L84 76L82 54Z" fill="#35a0b8"/>
    <path d="M58 46C66 46 74 50 78 52L76 60C66 60 58 58 52 54ZM40 54C46 52 52 56 54 60L48 66C42 64 38 62 36 60Z" fill="#8a4e28"/>`,
  // 어깨를 웅크리고 앉아 주머니를 물었다. 깃이 망토처럼 늘어진다
  crow: `<path d="M26 66L2 88L16 86L12 94L40 84Z" fill="#1f1e30"/><path d="M46 82L44 92M62 82L64 92" stroke="#b98f45" stroke-width="4.500"/><path d="M34 92H54M56 92H76" stroke="#b98f45" stroke-width="4.500" stroke-linecap="round"/>
    <path d="M22 70C16 44 34 22 58 22C78 24 82 44 78 62C74 80 52 88 38 86C28 84 24 78 22 70Z" fill="#45435c"/><path d="M52 84C66 82 76 72 79 56C72 50 64 54 58 62C54 70 52 78 52 84Z" fill="#6d6a86"/>
    <path d="M48 26C26 26 10 46 10 82L20 74L22 86L32 76L36 88L44 76L50 84C60 66 62 42 48 26Z" fill="#2c2b42"/><path d="M40 38C28 48 22 60 20 72M46 44C38 54 34 64 32 74M51 52C46 60 44 68 43 74" stroke="#5b86b0" stroke-width="2.600" fill="none"/>
    <path d="M52 30C50 14 64 4 78 8C90 12 94 22 92 32C86 44 60 46 52 30Z" fill="#45435c"/><path d="M58 14L46 4L62 8L60 -2L72 8Z" fill="#2c2b42"/><path d="M88 18C100 18 112 24 118 34C110 34 100 34 90 34Z" fill="#c6a24a"/><path d="M90 30L112 35C104 40 96 40 88 36Z" fill="#8a6a2c"/>${eye(80, 21)}
    <path d="M103 34L101 46" stroke="#efe6cf" stroke-width="2.500"/><path d="M96 46C88 54 88 70 102 72C116 70 116 54 108 46Z" fill="#a8432f"/><path d="M95 45H109V50H95Z" fill="#f0b548"/>`,
  // 몸을 기울여 미끄러지듯 난다. 긴 갈래 꼬리와 낫 같은 날개
  swallow: `<path d="M42 56L2 50L30 62L4 78L48 68Z" fill="#1d3f66"/>
    <path d="M62 50C50 34 34 12 8 2C14 22 28 46 50 62Z" fill="#1d4a72"/><path d="M14 8C26 24 40 42 54 54M22 22L40 46" stroke="#5fb4d6" stroke-width="2.600" fill="none"/>
    <path d="M38 62C48 48 72 40 90 44C100 50 98 62 86 68C70 76 48 74 38 62Z" fill="#2f78a4"/><path d="M50 71C64 66 82 66 96 56C96 66 80 76 64 76C58 76 52 74 50 71Z" fill="#f8ead4"/>
    <path d="M74 54C70 70 58 86 34 94C36 80 46 62 60 52Z" fill="#2f78a4"/><path d="M40 90C50 80 60 68 66 56M46 76L58 62" stroke="#8fd6ea" stroke-width="2.600" fill="none"/>
    <path d="M78 46C78 32 92 26 102 32C110 38 110 50 102 56C92 60 80 58 78 46Z" fill="#2f78a4"/><path d="M90 58C98 58 106 54 107 46C112 52 106 62 96 64Z" fill="#d0503e"/><path d="M106 40L120 46L106 50Z" fill="#e6a53c"/>${eye(98, 42)}
    <path d="M84 62L92 72L100 70" stroke="#6b4526" stroke-width="3" fill="none"/><path d="M93 70H107L109 86H91Z" fill="#ffd95a"/><path d="M90 70H110L100 63ZM89 85H111V89H89Z" fill="#6e3a2c"/>`,
  // 앞발로 땅을 짚고 몸을 뒤집어 넘는다
  marten: `<path d="M34 30C14 34 2 22 8 4C14 12 22 8 30 12C38 14 44 20 44 28Z" fill="#4a2f26"/><path d="M8 4C6 12 8 20 14 25C18 18 16 12 8 4Z" fill="#f3cf83"/>
    <path d="M46 24L58 8L74 4L76 11L64 16L58 32Z" fill="#4a2f26"/><path d="M68 60L60 78L58 92H72L72 82L80 66Z" fill="#4a2f26"/>
    <path d="M32 30C34 18 52 18 60 28C70 38 84 42 90 54C94 68 80 74 68 68C52 60 30 48 32 30Z" fill="#7d5138"/><path d="M58 34C66 42 84 44 90 56C92 64 86 70 80 70C78 58 64 50 58 34Z" fill="#f3cf83"/>
    <path d="M36 32L24 44L10 46L11 54L30 53L48 42Z" fill="#7d5138"/>
    <path d="M44 50L60 30L68 37L52 58Z" fill="#2f8ea6"/>
    <path d="M78 86C72 94 82 96 88 90ZM98 52C104 46 110 52 106 60Z" fill="#4a2f26"/><path d="M78 72C78 60 92 54 102 60C110 66 114 76 114 84C108 90 98 90 90 88C80 86 78 80 78 72Z" fill="#7d5138"/><path d="M90 88C100 90 109 88 114 83C113 92 100 96 88 92Z" fill="#f3cf83"/><circle cx="113" cy="82" r="3" fill="${INK}"/>${eye(98, 76)}
    <path d="M76 62L72 78L66 84L66 92H82L82 84L90 70Z" fill="#7d5138"/><path d="M14 66C28 78 40 82 52 82M8 78C18 86 26 89 38 90" stroke="#8fd6ea" stroke-width="3.500" fill="none" stroke-linecap="round"/>`,
  // 두건을 눌러쓰고 망토 속에서 초승달 칼을 뽑는다
  nightwolf: `<path d="M30 70C14 74 4 86 2 92H26L40 82Z" fill="#6a7596"/><path d="M36 78L32 92H52L52 80ZM62 78L66 92H86L74 76Z" fill="#20233c"/>
    <path d="M24 88C18 58 26 34 48 26L76 34C84 50 82 70 82 84C64 92 42 94 24 88Z" fill="#4b547a"/><path d="M54 90C54 72 62 56 76 48C82 58 82 74 82 84C74 88 62 90 54 90Z" fill="#a9b2cc"/>
    <path d="M44 24C22 34 12 60 10 92L20 86L26 94L36 86L44 94L50 84C50 66 58 50 72 44L62 26Z" fill="#232649"/><path d="M34 42C26 56 22 70 22 84M44 44C38 58 36 72 36 84" stroke="#5a62a0" stroke-width="2.600" fill="none"/>
    <path d="M46 16L40 -4L60 8ZM66 8L74 -6L80 14Z" fill="#232649"/><path d="M40 30C38 12 54 4 70 8C80 12 84 18 86 24L70 42C58 46 42 44 40 30Z" fill="#2f3463"/>
    <path d="M62 24C72 18 86 20 94 26C104 28 112 32 116 36C114 42 104 44 94 44C80 48 66 44 62 34Z" fill="#6a7596"/><path d="M84 42C96 42 108 42 116 37C114 46 102 50 88 49Z" fill="#c6cfe4"/><circle cx="115" cy="35" r="3.200" fill="${INK}"/>${eye(88, 30)}<path d="M62 22C70 14 82 14 88 22C80 20 72 24 68 36Z" fill="#2f3463"/>
    <path d="M50 42L74 46L72 54L48 50Z" fill="#8a5ab8"/><path d="M60 58C72 54 84 58 92 62L88 70C78 70 68 70 58 68Z" fill="#4b547a"/>
    <path d="M90 74C108 76 120 62 114 48C124 60 120 84 98 86C90 86 86 80 90 74Z" fill="#f2e6a8"/><path d="M84 60L96 62L97 72L90 80L82 72Z" fill="#232649"/>`,
};
