import {describe,it,expect} from 'vitest';
import {cueTones} from '../src/ui/sound.ts';
import {decodeSettings} from '../src/ui/store.ts';
import {moveOwner} from '../src/logic/battle.ts';
import {c} from './helpers.ts';
describe('효과음',()=>{
  it('주요 사건에 합성음이 있고 모든 기술은 안정적으로 구별된다',()=>{
    const cases = [{t:'play',id:'mouse',uid:1},{t:'attack',uid:1,target:'foe'},{t:'embers',n:1},{t:'burst',n:4},{t:'grow',uid:1},{t:'legend',id:'ember',uid:1}] as const;
    for(const e of cases) expect(cueTones(e,'wolf').length).toBeGreaterThan(0);
    const sounds=Object.values(c.monsters).flatMap(m=>Object.keys(m.moves).filter(key=>moveOwner(c,m.id,key)===m.id).map(key=>{
      const notes=cueTones({t:'move',key},m.id);
      expect(cueTones({t:'move',key},m.id)).toEqual(notes);
      return JSON.stringify(notes);
    }));
    expect(new Set(sounds).size).toBe(sounds.length);
  });
  it('음량, 끄기 설정이 JSON을 왕복하고 옛 설정은 기본값을 받는다',()=>{
    expect(decodeSettings(JSON.stringify({fast:true,sawRules:true,volume:.2,muted:true}))).toEqual({fast:true,sawRules:true,volume:.2,muted:true});
    expect(decodeSettings('{"fast":true}')).toMatchObject({fast:true,volume:.5,muted:false});
  });
});
