import type { Soldier } from '../config';

// 등불지기 원화 좌표계. 전장에서 얼굴이 약 22px이므로 눈과 모자 윤곽은 굵게 남긴다.
export function drawLanternFace(ctx: CanvasRenderingContext2D, sd: Soldier, lv: number, blink: boolean): void {
  const { hair, cloth, accent } = sd.look;
  const ink = '#1e1620';
  const gold = '#ffce58';
  const cream = '#fff5d7';
  const trim = lv >= 3 ? gold : lv === 2 ? '#dbf4ff' : accent;
  function paint(path: Path2D, color: string, width: number): void {
    ctx.fillStyle = color;
    ctx.fill(path);
    if (width) {
      ctx.lineWidth = width;
      ctx.strokeStyle = ink;
      ctx.stroke(path);
    }
  }
  function shape(d: string, color: string, width = 4): void {
    paint(new Path2D(d), color, width);
  }
  function oval(x: number, y: number, rx: number, ry: number, color: string, width = 0): void {
    const p = new Path2D();
    p.ellipse(x, y, rx, ry, 0, 0, 2 * Math.PI);
    paint(p, color, width);
  }
  function line(d: string, color = ink, width = 3): void {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke(new Path2D(d));
  }
  ctx.save();
  ctx.lineJoin = ctx.lineCap = 'round';
  // 목도리와 두건
  shape('M89 102 Q114 101 129 119 L116 118 L118 128 Q99 124 89 102Z', accent, 3);
  const braid = ['rina', 'harin', 'daon', 'banjjak', 'sappun', 'mangchi', 'jjirit', 'yakcho', 'danbi'].includes(sd.id);
  if (!braid) shape('M50 33 Q71 12 97 19 L92 37Z', cloth);
  shape('M35 91 Q70 77 106 91 L100 112 Q70 124 39 110Z', accent);
  oval(70, 65, 44, 41, cloth, 5);
  line('M35 53 Q44 28 77 31', '#ffffff72', 5);
  oval(70, 73, 37, 28, '#211b30', 3);
  line('M40 83 Q69 111 100 83', '#49334c', 3);
  if (braid) {
    for (let i = 0; i < 4; i++) oval(104 + i % 2 * 4, 82 + i * 9, 6, 7, hair, 2.4);
    for (const [x, y] of [[99, 69], [110, 69], [104, 62], [104, 75]]) oval(x, y, 5, 5, cream, 1);
    oval(104, 69, 4, 4, gold);
  }
  for (const x of [55, 84]) {
    if (blink) {
      line(`M${x - 6} 78 q6 -6 12 0`, '#ffd97a', 4);
    } else {
      oval(x, 75, 10, 14, '#ffc25125');
      oval(x, 75, 6, 10, '#ffd97a');
      oval(x - 1, 72, 3.6, 5, '#fffbd4');
    }
  }
  oval(70, 107, 5, 5, trim, 2);

  // 숲의 궁수: 두건 밖으로 나온 여우 귀와 깃털
  if (sd.cls === 'arrow') {
    shape('M29 57 Q22 35 29 14 Q49 22 54 35 M86 34 Q99 19 113 16 Q118 34 109 56', cloth);
    shape('M33 43 L34 25 L45 36 M95 36 L108 26 L106 43', '#ffbb96', 0);
    shape('M95 52 Q107 29 126 32 Q120 52 95 52Z', cream, 3);
    oval(96, 51, 5, 5, accent, 2);
  }
  if (sd.cls === 'frost') {
    // 눈토끼 귀마개와 얼음 결정
    for (const x of [43, 96]) {
      oval(x, 31, 12, 23, cream, 4);
      oval(x, 30, 5, 14, '#96dcfa');
      oval(x < 70 ? 29 : 111, 73, 9, 14, cream, 3);
    }
    shape('M70 24 L76 38 L90 43 L76 48 L70 60 L64 48 L50 43 L64 38Z', '#8eefff', 3);
    oval(70, 42, 4, 6, '#fff');
  }
  if (sd.cls === 'oven') {
    shape('M31 48 Q42 14 94 15 L86 27 Q101 29 111 48Z', cloth);
    shape('M13 54 Q63 29 127 51 Q112 62 93 57 Q69 46 46 57 Q28 62 13 54Z', '#cb4331');
    shape('M69 50 Q48 47 60 26 L64 32 L74 9 Q97 43 69 50Z', '#ff8926', 3);
    shape('M70 47 Q62 44 72 29 Q80 43 70 47Z', '#fff7a1', 0);
  }
  if (sd.cls === 'drum') {
    for (const x of [34, 106]) {
      oval(x, 34, 16, 16, hair, 4);
      oval(x - 3, 30, 8, 5, '#ffffff54');
      oval(x, 51, 6, 6, gold, 2);
    }
    shape('M30 46 Q68 26 109 46 L112 59 Q70 42 28 59Z', accent);
    oval(70, 45, 12, 12, cream, 3);
    oval(70, 45, 7, 7, '#db4641');
  }
  if (sd.cls === 'vine') {
    for (const flip of [1, -1]) {
      ctx.save();
      ctx.translate(70, 0);
      ctx.scale(flip, 1);
      const branch = 'M23 39 L39 25 L40 11 M38 26 L51 22 L54 15';
      line(branch, ink, 10);
      line(branch, '#e2ad6e', 5);
      shape('M29 43 Q42 28 58 35 Q52 54 29 43Z', '#a6d659', 3);
      oval(29, 43, 5, 5, '#f07665', 2);
      ctx.restore();
    }
  }
  if (sd.cls === 'catapult') {
    shape('M27 54 Q27 16 70 17 Q112 18 114 54 Q69 45 27 54Z', '#ce8648');
    line('M29 44 Q70 34 112 44', ink, 8);
    for (const x of [50, 90]) {
      oval(x, 39, 17, 15, trim, 3);
      oval(x, 39, 12, 11, '#45647a', 2);
      line(`M${x - 7} 40 l7 -7`, '#c4faff', 4);
    }
  }
  if (sd.cls === 'storm') {
    shape('M36 56 L10 34 L26 34 L16 12 L53 35 M104 56 L130 34 L114 34 L124 12 L87 35', gold);
    shape('M72 15 L50 42 L66 42 L61 58 L91 31 L76 31 L85 15Z', '#fff19a', 3);
  }
  if (sd.cls === 'poison') {
    shape('M23 57 C8 54 22 15 69 14 C115 14 133 53 116 57 Q67 42 23 57Z', '#8854a6');
    for (const [x, y, r] of [[43, 37, 8], [74, 28, 9], [101, 40, 6]]) oval(x, y, r, r, '#d4f692');
    oval(106, 65, 7, 7, '#aee563', 3);
    oval(104, 63, 2, 2, cream);
  }
  if (sd.cls === 'shield') {
    shape('M67 31 Q47 8 87 9 L102 20 Q79 17 76 34Z', accent);
    shape('M26 62 Q26 26 70 25 Q115 26 114 62 L100 50 H40Z', '#7892b1');
    shape('M62 26 Q70 20 78 26 L80 50 L70 60 L60 50Z', trim, 3);
    for (const x of [42, 98]) oval(x, 42, 4, 4, cream);
  }
  ctx.restore();
}
