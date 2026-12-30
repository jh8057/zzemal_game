// 외부 음원 없는 짧은 효과음. 낌새는 괴물/기술 id에 고정된 음색이다.
import type { Event } from '../logic/battle.ts';
export type Tone = { hz:number; end:number; at:number; duration:number; shape:OscillatorType };
const tone = (hz:number,end:number,duration:number,shape:OscillatorType='sine',at=0): Tone=>({hz,end,at,duration,shape});
export function cueTones(event: Event, foeId: string): Tone[] {
  switch (event.t) {
    case 'play': return [tone(430,230,.11,'triangle')];
    case 'attack': return [tone(190,95,.12,'sawtooth')];
    case 'embers': return [tone(440,720,.12,'triangle')];
    case 'burst': return [tone(160,50,.30,'triangle'),tone(330,75,.21,'sawtooth')];
    case 'grow': return [tone(300,460,.12),tone(460,690,.15,'sine',.09)];
    case 'legend': return [tone(190,285,.22,'triangle'),tone(285,430,.22,'triangle',.16),tone(430,570,.3,'triangle',.32)];
    case 'move': {
      // 같은 id 조합이면 같은 음, 다른 기술마다 구분되는 3음의 음높이.
      let hash=2166136261;
      for(const ch of foeId+'.'+event.key) hash=Math.imul(hash^ch.charCodeAt(0),16777619)>>>0;
      const a=170+(hash%97)*3, b=180+((hash>>>8)%97)*3, d=150+((hash>>>16)%97)*3;
      return [tone(a,a*.9,.16,'triangle'),tone(b,b*.9,.16,'triangle',.13),tone(d,d*.85,.19,'triangle',.26)];
    }
    default: return [];
  }
}
export class SoundEngine {
  private context: AudioContext | null = null;
  unlock(): void {
    try {
      if (!this.context) this.context=new AudioContext();
      if(this.context.state==='suspended') void this.context.resume().catch(()=>{});
    } catch { /* 소리를 지원하지 않는 환경에서도 게임 진행 */ }
  }
  play(event: Event, foeId: string, volume: number, muted: boolean): void {
    const c=this.context;
    if(!c||c.state!=='running'||muted||volume<=0) return;
    const start=c.currentTime;
    for(const t of cueTones(event,foeId)) {
      const osc=c.createOscillator(), gain=c.createGain();
      const at=start+t.at, end=at+t.duration;
      osc.type=t.shape; osc.frequency.setValueAtTime(t.hz,at); osc.frequency.exponentialRampToValueAtTime(t.end,end);
      gain.gain.setValueAtTime(.0001,at); gain.gain.exponentialRampToValueAtTime(Math.max(.0002,Math.min(1,volume)*.045),at+.018);
      gain.gain.exponentialRampToValueAtTime(.0001,end);
      osc.connect(gain); gain.connect(c.destination);
      osc.onended=()=>{osc.disconnect();gain.disconnect();}; osc.start(at);osc.stop(end+.01);
    }
  }
}
