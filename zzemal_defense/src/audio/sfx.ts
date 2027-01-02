// 효과음: 파일 없이 WebAudio로 짧은 소리를 만들어 낸다(그림처럼 코드로 만드는 방식).
// 소리 끄기 상태는 localStorage에 남는다. 처치처럼 자주 나는 소리는 너무 겹치지 않게 간격을 둔다.

export type SfxName = 'build' | 'upgrade' | 'sell' | 'kill' | 'leak' | 'round' | 'boss' | 'win' | 'lose' | 'warn' | 'rain' | 'breath' | 'drum' | 'aid';

/** 맵에서 나는 소리 */
type MapSound = 'lanternWake' | 'lanternLit';

type Note = { freq: number; to?: number; at: number; dur: number; wave?: OscillatorType; vol?: number };

// 소리마다 음 몇 개(시작 시각·길이·주파수, to가 있으면 그 주파수로 미끄러짐)
export const SOUNDS: Record<SfxName | MapSound, Note[]> = {
  build: [
    { freq: 330, at: 0, dur: 0.07, wave: 'square', vol: 0.12 },
    { freq: 494, at: 0.06, dur: 0.1, wave: 'square', vol: 0.12 },
  ],
  upgrade: [
    { freq: 523, at: 0, dur: 0.08, wave: 'triangle' },
    { freq: 659, at: 0.07, dur: 0.08, wave: 'triangle' },
    { freq: 784, at: 0.14, dur: 0.16, wave: 'triangle' },
  ],
  // 얼음 숨결: 높은 음이 반짝이며 내려앉는다
  breath: [
    { freq: 1760, to: 880, at: 0, dur: 0.25, wave: 'sine', vol: 0.07 },
    { freq: 2350, to: 1175, at: 0.05, dur: 0.25, wave: 'sine', vol: 0.05 },
    { freq: 2640, at: 0.18, dur: 0.12, wave: 'triangle', vol: 0.04 },
  ],
  // 돌격 북소리: 낮은 북을 둥, 둥, 둥둥 친다
  drum: [0, 0.22, 0.44, 0.56].map((at) => ({ freq: 150, to: 55, at, dur: 0.2, wave: 'triangle' as const, vol: 0.3 })),
  // 응급 처치: 따뜻한 화음이 차례로 올라간다
  aid: [
    { freq: 392, at: 0, dur: 0.3, wave: 'sine', vol: 0.09 },
    { freq: 494, at: 0.08, dur: 0.3, wave: 'sine', vol: 0.09 },
    { freq: 587, at: 0.16, dur: 0.4, wave: 'sine', vol: 0.09 },
  ],
  // 화살비: 높은 휘파람 소리가 여러 번 떨어진다
  rain: [
    { freq: 1400, to: 500, at: 0, dur: 0.12, wave: 'triangle', vol: 0.08 },
    { freq: 1250, to: 450, at: 0.06, dur: 0.12, wave: 'triangle', vol: 0.08 },
    { freq: 1500, to: 520, at: 0.12, dur: 0.12, wave: 'triangle', vol: 0.08 },
    { freq: 140, to: 70, at: 0.2, dur: 0.14, wave: 'square', vol: 0.08 },
  ],
  // 등불이 깨어남: 낮게 두 번 울린다 / 켜짐: 불이 확 붙고 맑은 종소리가 이어진다
  lanternWake: [
    { freq: 294, at: 0, dur: 0.3, wave: 'sine', vol: 0.12 },
    { freq: 440, at: 0.18, dur: 0.45, wave: 'sine', vol: 0.1 },
  ],
  lanternLit: [
    { freq: 180, to: 520, at: 0, dur: 0.18, wave: 'sawtooth', vol: 0.06 },
    { freq: 659, at: 0.12, dur: 0.5, wave: 'triangle', vol: 0.12 },
    { freq: 988, at: 0.2, dur: 0.6, wave: 'sine', vol: 0.11 },
    { freq: 1319, at: 0.3, dur: 0.9, wave: 'sine', vol: 0.09 },
  ],
  sell: [{ freq: 880, to: 660, at: 0, dur: 0.12, wave: 'triangle' }],
  kill: [{ freq: 520, to: 180, at: 0, dur: 0.08, wave: 'square', vol: 0.06 }],
  leak: [{ freq: 160, to: 70, at: 0, dur: 0.25, wave: 'sawtooth', vol: 0.14 }],
  round: [
    { freq: 392, at: 0, dur: 0.12, wave: 'square', vol: 0.1 },
    { freq: 523, at: 0.12, dur: 0.2, wave: 'square', vol: 0.1 },
  ],
  boss: [
    { freq: 110, at: 0, dur: 0.3, wave: 'sawtooth', vol: 0.14 },
    { freq: 104, at: 0.32, dur: 0.45, wave: 'sawtooth', vol: 0.14 },
  ],
  win: [
    { freq: 523, at: 0, dur: 0.12, wave: 'triangle' },
    { freq: 659, at: 0.12, dur: 0.12, wave: 'triangle' },
    { freq: 784, at: 0.24, dur: 0.12, wave: 'triangle' },
    { freq: 1047, at: 0.36, dur: 0.4, wave: 'triangle' },
  ],
  lose: [
    { freq: 392, at: 0, dur: 0.2, wave: 'triangle' },
    { freq: 330, at: 0.2, dur: 0.2, wave: 'triangle' },
    { freq: 262, at: 0.4, dur: 0.5, wave: 'triangle' },
  ],
  warn: [{ freq: 200, at: 0, dur: 0.1, wave: 'square', vol: 0.07 }],
};

// 같은 소리를 다시 낼 수 있는 최소 간격(초). 없으면 매번 낸다.
const MIN_GAP: Partial<Record<SfxName | MapSound, number>> = { kill: 0.06, leak: 0.15, warn: 0.15 };

const KEY = 'zzemal-defense:muted:v1';
const MASTER = 0.5;

type Storage2 = Pick<Storage, 'getItem' | 'setItem'>;

export class Sfx {
  muted: boolean;
  private ctx: AudioContext | null = null;
  private last = new Map<SfxName | MapSound, number>();

  constructor(
    private storage: Storage2 | undefined = globalThis.localStorage,
    private makeContext: () => AudioContext | null = () =>
      typeof AudioContext === 'undefined' ? null : new AudioContext(),
  ) {
    let m = false;
    try {
      m = storage?.getItem(KEY) === '1';
    } catch {
      // 저장소를 못 쓰면 켜진 채로 시작
    }
    this.muted = m;
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    try {
      this.storage?.setItem(KEY, this.muted ? '1' : '0');
    } catch {
      // 이번 판에서만 기억한다
    }
    return this.muted;
  }

  /** 소리를 낸다. 실제로 냈으면 true(꺼져 있거나 간격이 짧아 건너뛰면 false). now는 테스트용. */
  play(name: SfxName | MapSound, now?: number): boolean {
    if (this.muted) return false;
    if (!this.ctx) this.ctx = this.makeContext();
    const ctx = this.ctx;
    if (!ctx) return false;
    if (ctx.state === 'suspended') void ctx.resume();
    const t = now ?? ctx.currentTime;
    const gap = MIN_GAP[name];
    const prev = this.last.get(name);
    if (gap !== undefined && prev !== undefined && t - prev < gap) return false;
    this.last.set(name, t);
    for (const n of SOUNDS[name]) {
      const start = ctx.currentTime + n.at;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = n.wave ?? 'sine';
      osc.frequency.setValueAtTime(n.freq, start);
      if (n.to) osc.frequency.exponentialRampToValueAtTime(n.to, start + n.dur);
      const vol = (n.vol ?? 0.1) * MASTER;
      gain.gain.setValueAtTime(vol, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + n.dur);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + n.dur + 0.02);
    }
    return true;
  }
}
