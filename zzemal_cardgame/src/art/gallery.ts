// 화면에 쓰는 그림 창고. 고른 그림체로 미리 칠해 두고, 다른 화면은 여기서 꺼내 쓴다.
import { content as c } from '../data.ts';
import * as big from './big.ts';
import { smallArt as smallSketch } from './animals.ts';
import { enlarge, paint, quantize, type PaintOptions, type Style } from './paint.ts';
import { darkness, FLORA, flora, forestScene, gloom, softShadow, type Flora } from './scenery.ts';

interface Shelf { url: Map<string, string>; art: Map<string, HTMLCanvasElement> }
const shelves: Partial<Record<Style, Shelf>> = {};
let now: Style = 'retro';
export const styleNow = (): Style => now;
export const FACES: big.Facing[] = ['down', 'up', 'side'];
const POSE: Record<string, string> = {
  ready: '', low: '.head{transform:translate(-8px,14px) rotate(-5deg)}',
  swell: '.bulk,.spines,.wings,.claws,.cap{transform-box:fill-box;transform-origin:50% 100%;transform:scale(1.07)}',
  glow: '.eye{fill:#ff3b2b}.maw{fill:#d8461f}',
};
const dress = (svg: string, css: string) => svg.replace('>', `><style>${css}</style>`);

/** 괴물은 눈빛이 그늘에 묻히지 않게 눈만 한 번 더 그린다. dark면 눈만 남은 그림자다 */
async function monster(kind: string, pose: string, style: Style, o: PaintOptions, dark = false): Promise<HTMLCanvasElement> {
  const svg = dress(big.monsterArt(kind), POSE[pose]);
  const el = await paint(svg, style, o), ctx = el.getContext('2d')!;
  if (dark) { ctx.globalCompositeOperation = 'source-atop'; ctx.fillStyle = style === 'retro' ? '#15121d' : 'rgba(9,12,17,.93)'; ctx.fillRect(0, 0, el.width, el.height); ctx.globalCompositeOperation = 'source-over'; }
  const eyes = await paint(dress(big.monsterArt(kind), `${POSE[pose]} svg *{visibility:hidden} .eye${pose === 'glow' ? ',.maw' : ''}{visibility:visible!important}`), 'real', { ...o, w: style === 'retro' ? el.width / 1.6 - (o.pad ?? 0) * 1.25 : o.w, h: style === 'retro' ? el.height / 1.6 - (o.pad ?? 0) * 1.25 : o.h, coat: 0 });
  if (style === 'real') { ctx.shadowColor = pose === 'glow' ? '#ff4020' : 'rgba(255,200,90,.8)'; ctx.shadowBlur = pose === 'glow' ? 26 : 7; }
  ctx.drawImage(eyes, 0, 0); if (pose === 'glow') ctx.drawImage(eyes, 0, 0);
  ctx.shadowBlur = 0;
  if (style === 'retro') quantize(ctx, 0);
  return el;
}

export async function loadArt(style: Style, progress: (done: number, all: number) => void): Promise<void> {
  if (!shelves[style]) {
    const url: Shelf['url'] = new Map(), art: Shelf['art'] = new Map(), retro = style === 'retro', pad = retro ? 1 : 0;
    const keep = async (key: string, el: HTMLCanvasElement) => {
      const shown = retro ? enlarge(el, 4) : el;
      const blob = await new Promise<Blob>((ok, no) => shown.toBlob((b) => (b ? ok(b) : no(new Error(key))), 'image/png'));
      url.set(key, URL.createObjectURL(blob));
    };
    const jobs: (() => Promise<void>)[] = [];
    const put = (key: string, make: () => Promise<HTMLCanvasElement> | HTMLCanvasElement) => jobs.push(async () => { art.set(key, await make()); });
    const show = (key: string, make: () => Promise<HTMLCanvasElement> | HTMLCanvasElement) => jobs.push(async () => keep(key, await make()));
    show('back', () => forestScene(style));
    show('bush', () => flora('bush', 1, style));
    show('traveler', () => paint(big.travelerArt, style, { w: 98, h: 140, pad, coat: 0.5 }));
    for (const k of Object.values(c.cards)) {
      if (k.type === 'legend') {
        show(`legend:${k.id}`, () => paint(big.legendArt(k.id), style, retro ? { w: 210, h: 172, pad } : { w: 340, h: 278 }));
        put(`legend:${k.id}`, () => paint(big.legendArt(k.id), style, { w: 118, h: 97, pad }));
      } else show(`small:${k.id}`, () => paint(smallSketch(k.id), style, { w: 118, h: 98, pad, fine: 3, coat: k.type === 'spell' ? 0.3 : 1 }));
    }
    for (const id of Object.keys(c.minions)) show(`minion:${id}`, () => paint(big.minionArt(id), style, { w: 100, h: 80, pad }));
    for (const m of Object.values(c.monsters)) {
      for (const pose of Object.keys(POSE)) if (pose === 'ready' || Object.values(m.moves).some((v) => v.pose === pose)) show(`monster:${m.kind}:${pose}`, () => monster(m.kind, pose, style, { w: 330, h: 300, pad }));
      const s = m.boss ? { w: 330, h: 300, pad } : { w: 176, h: 160, pad };
      put(`monster:${m.kind}`, () => monster(m.kind, 'ready', style, s));
      put(`shadow:${m.kind}`, () => monster(m.kind, 'ready', style, s, true));
    }
    for (const f of FACES) for (const s of [-1, 0, 1]) put(`walk:${f}:${s}`, () => paint(big.walkerArt(f, s), style, { w: 67, h: 96, pad, coat: 0.35 }));
    const props: Record<string, number> = { chest: 72, chestOpen: 72, camp: 92, prints: 74, thorns: 190, log: 200, sign: 84, relic: 70 };
    for (const [id, n] of Object.entries(props)) put(`prop:${id}`, () => paint(big.propArt(id), style, { w: n, h: n, pad, coat: 0.6 }));
    for (const k of Object.keys(FLORA) as Flora[]) for (let i = 0; i < FLORA[k].n; i++) put(`${k}:${i}`, () => flora(k, i, style));
    put('prop:shade', () => darkness(style));
    put('shadow', softShadow);
    put('gloom', () => gloom(style));
    let at = performance.now();
    for (let i = 0; i < jobs.length; i++) {
      await jobs[i]();
      if (performance.now() - at > 60) { progress(i + 1, jobs.length); await new Promise((ok) => setTimeout(ok)); at = performance.now(); }
    }
    shelves[style] = { url, art };
  }
  now = style;
}

/** 맵 캔버스에 그릴 그림 */
export const sprite = (key: string): HTMLCanvasElement => shelves[now]!.art.get(key)!;
const frame = (key: string, w: number, h: number, cls = '', fill = 'xMidYMid meet'): string =>
  `<svg viewBox="0 0 ${w} ${h}" class="${cls}" preserveAspectRatio="${fill}" aria-hidden="true"><image href="${shelves[now]!.url.get(key)}" width="${w}" height="${h}" preserveAspectRatio="${fill}"/></svg>`;
export const legendArt = (id: string): string => frame(`legend:${id}`, 210, 172, 'legend-art');
export const smallArt = (id: string): string => frame(`small:${id}`, 120, 100);
export const minionArt = (id: string): string => frame(`minion:${id}`, 100, 80);
export const monsterArt = (kind: string, pose = 'ready'): string => frame(`monster:${kind}:${pose}`, 264, 240, 'monster-art');
export const travelerArt = (): string => frame('traveler', 70, 100);
export const bushArt = (): string => frame('bush', 110, 76, '', 'none');
export const forestBack = (): string => frame('back', 1280, 720, '', 'xMidYMid slice');
