// 화면에 쓰는 그림 창고. 시작할 때 모두 칠해 두고, 다른 화면은 여기서 꺼내 쓴다.
import { content as c } from '../data.ts';
import * as big from './big.ts';
import { monsterSketch, oddPose } from './fierce.ts';
import { ALLY_BOX as A } from './friends.ts';
import { INK, PAD, paint, type PaintOptions, type Rgb } from './paint.ts';
import { darkness, FLORA, flora, realmScene, gloom, softShadow, type Flora } from './scenery.ts';
import { allyArt as allySketch, isAlly, spellArt } from './spells.ts';

const url = new Map<string, string>(), art = new Map<string, HTMLCanvasElement>();
const FACES: big.Facing[] = ['down', 'up', 'side'];
const POSE: Record<string, string> = {
  ready: '', low: '.head{transform:translate(-8px,14px) rotate(-5deg)}',
  swell: '.bulk,.spines,.wings,.claws,.cap{transform-box:fill-box;transform-origin:50% 100%;transform:scale(1.07)}',
  glow: '.eye{fill:#ff3b2b}.maw{fill:#ff5a26}', odd: '',
};
/** 뒤에서 치는 빛. 속성마다 색이 달라 멀리서도 누구인지 보인다 */
const RIM: Record<string, Rgb> = { fire: [255, 196, 72], wind: [176, 255, 214], root: [206, 240, 90], road: [110, 214, 255], foe: [255, 84, 60] };
export const WALKER = { w: 78, h: 112 };
const dress = (svg: string, css: string) => svg.replace('>', `><style>${css}</style>`);

/** 눈빛이 그늘에 묻히지 않게 눈만 한 번 더 그린다. dark면 눈만 남은 그림자다 */
async function monster(kind: string, pose: string, o: PaintOptions, dark = false): Promise<HTMLCanvasElement> {
  const css = pose === 'odd' ? oddPose(kind) : POSE[pose];
  const el = await paint(dress(monsterSketch(kind, pose), css), { ...o, rim: RIM.foe }), ctx = el.getContext('2d')!;
  if (dark) { ctx.globalCompositeOperation = 'source-atop'; ctx.fillStyle = `rgba(${INK},.93)`; ctx.fillRect(0, 0, el.width, el.height); ctx.globalCompositeOperation = 'source-over'; }
  const eyes = await paint(dress(monsterSketch(kind, pose), `${css} svg *{visibility:hidden} .eye,.pupil${pose === 'glow' ? ',.maw' : ''}{visibility:visible!important}`), { ...o, raw: true });
  ctx.shadowColor = pose === 'glow' ? '#ff4020' : '#ffb340'; ctx.shadowBlur = pose === 'glow' ? 28 : 9;
  ctx.drawImage(eyes, 0, 0); if (pose === 'glow') ctx.drawImage(eyes, 0, 0);
  ctx.shadowBlur = 0;
  return el;
}

export async function loadArt(progress: (done: number, all: number) => void): Promise<void> {
  type Make = () => Promise<HTMLCanvasElement> | HTMLCanvasElement;
  const jobs: (() => Promise<void>)[] = [];
  const put = (key: string, make: Make) => jobs.push(async () => { art.set(key, await make()); });
  const show = (key: string, make: Make) => jobs.push(async () => {
    const el = await make(), blob = await new Promise<Blob>((ok, no) => el.toBlob((b) => (b ? ok(b) : no(new Error(key))), 'image/png'));
    url.set(key, URL.createObjectURL(blob));
  });
  show('back', realmScene);
  show('bush', () => flora('bush', 2));
  show('traveler', () => paint(big.travelerArt, { w: 126, h: 182, rim: RIM.wind }));
  for (const k of Object.values(c.cards)) {
    const rim = RIM[k.clan];
    if (k.type === 'legend') {
      show(`legend:${k.id}`, () => paint(big.legendArt(k.id), { w: 340, h: 312, rim, round: 8 }));
      put(`legend:${k.id}`, () => paint(big.legendArt(k.id), { w: 118, h: 108, rim }));
    } else if (isAlly(k.id)) show(`small:${k.id}`, () => paint(allySketch(k.id), { w: A.w, h: A.h, rim, scale: 2, round: 7 }));
    else show(`small:${k.id}`, () => paint(spellArt(k.id), { w: 120, h: 100, rim, scale: 2 }));
  }
  for (const id of Object.keys(c.minions)) show(`minion:${id}`, () => paint(big.minionArt(id), { w: 100, h: 80, rim: RIM.foe }));
  const placed = new Set(Object.values(c.nodes).map((n) => n.foe));
  for (const m of Object.values(c.monsters)) {
    if (m.base && !placed.has(m.id)) continue; // 맵에 없는 사나운 괴물은 칠하지 않는다
    for (const pose of Object.keys(POSE)) if (pose === 'ready' || Object.values(m.moves).some((v) => v.pose === pose)) show(`monster:${m.kind}:${pose}`, () => monster(m.kind, pose, { w: 330, h: 300 }));
    const s = m.boss ? { w: 330, h: 300 } : { w: 176, h: 160 };
    put(`monster:${m.kind}`, () => monster(m.kind, 'ready', s));
    put(`shadow:${m.kind}`, () => monster(m.kind, 'ready', s, true));
  }
  for (const f of FACES) for (const s of [-1, 0, 1]) put(`walk:${f}:${s}`, () => paint(big.walkerArt(f, s), { ...WALKER, rim: RIM.wind }));
  const props: Record<string, number> = { chest: 72, chestOpen: 72, camp: 92, thorns: 190, log: 200, sign: 84, relic: 70 };
  for (const [id, n] of Object.entries(props)) put(`prop:${id}`, () => paint(big.propArt(id), { w: n, h: n, rim: RIM.road }));
  put('prop:prints', () => paint(big.propArt('prints'), { w: 74, h: 74, raw: true }));
  for (const k of Object.keys(FLORA) as Flora[]) for (let i = 0; i < FLORA[k].n; i++) put(`${k}:${i}`, () => flora(k, i));
  put('prop:shade', darkness);
  put('shadow', softShadow);
  put('gloom', gloom);
  let at = performance.now();
  for (let i = 0; i < jobs.length; i++) {
    await jobs[i]();
    if (performance.now() - at > 60) { progress(i + 1, jobs.length); await new Promise((ok) => setTimeout(ok)); at = performance.now(); }
  }
}

/** 맵 캔버스에 그릴 그림 */
export const sprite = (key: string): HTMLCanvasElement => art.get(key)!;
const frame = (key: string, w: number, h: number, cls = '', pad = PAD): string =>
  `<svg viewBox="0 0 ${w} ${h}" class="${cls}" aria-hidden="true"><image href="${url.get(key)}" x="${-w * pad}" y="${-h * pad}" width="${w * (1 + pad * 2)}" height="${h * (1 + pad * 2)}"/></svg>`;
export const legendArt = (id: string): string => frame(`legend:${id}`, big.LEGEND_BOX.w, big.LEGEND_BOX.h, 'legend-art');
/** 대열에 선 동료의 온몸, 또는 주문 */
export const smallArt = (id: string): string => isAlly(id) ? frame(`small:${id}`, A.w, A.h, 'ally-art') : frame(`small:${id}`, 120, 100);
/** 카드에는 눈이 가운데 오도록 윗몸만 보인다 */
export const faceArt = (id: string): string => {
  if (!isAlly(id)) return smallArt(id);
  const y = Number(allySketch(id).match(/translate\([\d.]+ ([\d.]+)\) scale\([\d.]+\)"><path d="M-9 -4/)![1]);
  return frame(`small:${id}`, A.w, A.h).replace(/viewBox="[^"]+"/, `viewBox="-14 ${Math.max(-6, Math.min(A.h - 92, y - A.y - 56))} 152 101"`);
};
export const minionArt = (id: string): string => frame(`minion:${id}`, 100, 80);
export const monsterArt = (kind: string, pose = 'ready'): string => frame(`monster:${kind}:${pose}`, 264, 240, 'monster-art');
export const travelerArt = (): string => frame('traveler', 90, 130);
export const bushArt = (): string => frame('bush', 116, 78, '', 0);
export const realmBack = (): string => frame('back', 1280, 720, '', 0);
