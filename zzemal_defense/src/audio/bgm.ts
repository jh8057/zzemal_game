// 배경 음악: 효과음처럼 파일 없이 WebAudio로 짧은 반복 악구를 연주한다.
// 정비 중(calm)·전투 중(battle)·보스 라운드(boss) 세 분위기. 화면이 매 프레임 update()를 불러 앞으로 0.25초 안의 음을 미리 예약한다.
// 소리 끄기(N)는 효과음과 같은 상태를 따른다.

export type Mood = 'calm' | 'battle' | 'boss';

type Wave = OscillatorType;

interface Track {
  bpm: number;
  /** 기준음(Hz). 아래 음들은 여기서 몇 반음 떨어졌는지로 적는다 */
  root: number;
  /** 8분음표 한 칸씩. null은 쉼표 */
  melody: (number | null)[];
  bass: (number | null)[];
  /** 쿵 소리를 넣을 칸 */
  kick: number[];
  lead: Wave;
  leadVol: number;
}

const _ = null;

export const TRACKS: Record<Mood, Track> = {
  // 장조 5음 음계로 느긋하게 오르내리는 아르페지오
  calm: {
    bpm: 84,
    root: 392, // G4
    melody: [0, 4, 7, 12, _, 9, 7, 4, 2, 7, 9, 14, _, 12, 9, 7],
    bass: [-24, _, _, _, _, _, _, _, -19, _, _, _, _, _, _, _],
    kick: [],
    lead: 'triangle',
    leadVol: 0.05,
  },
  // 단조, 빠른 템포에 네 박자마다 쿵
  battle: {
    bpm: 120,
    root: 440, // A4
    melody: [0, _, 3, 7, _, 3, 10, 7, 0, _, 3, 8, 7, _, 5, 3],
    bass: [-24, _, -24, _, -21, _, -21, _, -28, _, -28, _, -26, _, -26, _],
    kick: [0, 4, 8, 12],
    lead: 'square',
    leadVol: 0.022,
  },
  // 낮고 무거운 반음 진행, 두 박자마다 쿵
  boss: {
    bpm: 132,
    root: 293.66, // D4
    melody: [0, 1, _, 0, 6, _, 5, _, 0, 1, _, 3, 1, _, 0, _],
    bass: [-24, _, -24, -23, -24, _, -24, -18, -24, _, -24, -23, -24, _, -17, -18],
    kick: [0, 2, 4, 6, 8, 10, 12, 14],
    lead: 'sawtooth',
    leadVol: 0.018,
  },
};

export interface BgmNote {
  freq: number;
  dur: number;
  wave: Wave;
  vol: number;
  /** 쿵 소리: 주파수가 빠르게 떨어진다 */
  drop?: boolean;
}

const semi = (root: number, n: number) => root * Math.pow(2, n / 12);

/** 한 칸(8분음표)의 길이(초) */
export function stepSeconds(mood: Mood): number {
  return 60 / TRACKS[mood].bpm / 2;
}

/** 분위기의 step번째 칸에서 울릴 음들(악구 길이로 돌고 돈다) */
export function notesAt(mood: Mood, step: number): BgmNote[] {
  const t = TRACKS[mood];
  const i = ((step % t.melody.length) + t.melody.length) % t.melody.length;
  const len = stepSeconds(mood);
  const out: BgmNote[] = [];
  const m = t.melody[i];
  if (m !== null) out.push({ freq: semi(t.root, m), dur: len * 0.9, wave: t.lead, vol: t.leadVol });
  const b = t.bass[i % t.bass.length];
  if (b !== null) out.push({ freq: semi(t.root, b), dur: len * 1.8, wave: 'triangle', vol: 0.07 });
  if (t.kick.includes(i)) out.push({ freq: 150, dur: 0.12, wave: 'sine', vol: 0.12, drop: true });
  return out;
}

/** 전체 음량(효과음보다 작게) */
const MASTER = 0.4;
/** 미리 예약해 두는 시간(초) */
const AHEAD = 0.25;
/** 분위기를 바꿀 때 소리를 줄였다 키우는 시간(초) */
const FADE = 0.4;

export class Bgm {
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private mood: Mood | null = null;
  private step = 0;
  private nextAt = 0;
  /** 브라우저는 사용자가 한 번 누르기 전에는 소리를 막는다. 첫 입력 뒤에 켠다 */
  private unlocked = false;

  constructor(
    private makeContext: () => AudioContext | null = () =>
      typeof AudioContext === 'undefined' ? null : new AudioContext(),
  ) {}

  /** 첫 클릭·키 입력 때 부른다 */
  unlock(): void {
    this.unlocked = true;
    if (this.ctx?.state === 'suspended') void this.ctx.resume();
  }

  get current(): Mood | null {
    return this.mood;
  }

  /** 매 프레임 부른다. mood가 null이거나 꺼져 있으면 조용히 한다. 예약한 음 수를 돌려준다(테스트용) */
  update(mood: Mood | null, muted: boolean): number {
    if (!this.unlocked) return 0;
    if (muted) mood = null;
    if (!this.ctx) {
      if (mood === null) return 0;
      this.ctx = this.makeContext();
      if (!this.ctx) return 0;
      this.out = this.ctx.createGain();
      this.out.connect(this.ctx.destination);
    }
    const ctx = this.ctx;
    const out = this.out!;
    if (ctx.state === 'suspended') void ctx.resume();
    const now = ctx.currentTime;
    if (mood !== this.mood) {
      // 바뀔 때는 이미 예약한 음이 끊기지 않게 짧게 줄였다가 새 악구를 처음부터
      out.gain.cancelScheduledValues(now);
      out.gain.setValueAtTime(mood === null ? 1 : 0.0001, now);
      if (mood === null) out.gain.exponentialRampToValueAtTime(0.0001, now + FADE);
      else out.gain.exponentialRampToValueAtTime(1, now + FADE);
      this.mood = mood;
      this.step = 0;
      this.nextAt = now + 0.05;
    }
    if (this.mood === null) return 0;
    if (this.nextAt < now) this.nextAt = now; // 화면이 멈췄다 돌아오면 밀린 음은 건너뛴다
    let count = 0;
    while (this.nextAt < now + AHEAD) {
      for (const n of notesAt(this.mood, this.step)) {
        this.voice(ctx, out, n, this.nextAt);
        count++;
      }
      this.nextAt += stepSeconds(this.mood);
      this.step++;
    }
    return count;
  }

  private voice(ctx: AudioContext, out: GainNode, n: BgmNote, at: number): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = n.wave;
    osc.frequency.setValueAtTime(n.freq, at);
    if (n.drop) osc.frequency.exponentialRampToValueAtTime(45, at + n.dur);
    gain.gain.setValueAtTime(n.vol * MASTER, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + n.dur);
    osc.connect(gain).connect(out);
    osc.start(at);
    osc.stop(at + n.dur + 0.02);
  }
}
