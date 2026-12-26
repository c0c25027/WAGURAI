import test from 'node:test';
import assert from 'node:assert/strict';
import {GameAudio} from '../src/audio/Audio.js';
function fake(){
 const audio=new GameAudio({master:.8,bgm:.7,sfx:.9});
 const gain=()=>({gain:{setTargetAtTime(v){this.value=v},cancelScheduledValues(){},linearRampToValueAtTime(){},setValueAtTime(){}},connect(){return this}});
 audio.ctx={currentTime:5,createGain:gain,createBufferSource(){return {start(){},stop(t){this.stopTime=t},connect(n){return n}}}};
 audio.bus=gain();audio.gB=gain();audio.gS=gain();audio.apply();
 for(const n of ['town','town_x','title','ending'])audio.buf['bgm/'+n]={};
 return audio;
}
test('BGMと効果音を抑えて、ポーズ・非表示で消音し、ボス戦で復帰する',()=>{
 const a=fake();assert.ok(Math.abs(a.gB.gain.value-.0672)<1e-6);
 assert.ok(Math.abs(a.gS.gain.value-.18)<1e-6);
 for(const [state,hidden,amount] of [['pause',false,0],['play',false,1],['play',true,0],['over',false,.48]]){
  a.scene(state,{phase:'boss'},null,hidden);assert.equal(a.bus.gain.value,amount);
 }
});
test('曲変更時は前の音源を止め、タイトルと結末は繰り返さない',()=>{
 const a=fake();a.music('town');const orig=a.cur;assert.equal(orig.src.length,2);
 a.music('ending');assert.equal(a.cur.src[0].loop,false);
 for(const s of orig.src)assert.ok(s.stopTime<=6);
 orig.src[0].onended();assert.equal(a.cur.name,'ending');
 a.music('title');assert.equal(a.cur.src[0].loop,false);
 a.cur.src[0].onended();assert.equal(a.cur,null);
 a.music('town');a.music('missing');assert.equal(a.cur,null);
});

test('ムービー中は音源を両方止め、読込完了でも鳴らさず、終わった所で続きから再開する',()=>{
 const a=fake();a.buf['bgm/town'].duration=12;a.music('town',.5);
 const old=a.cur;a.ctx.currentTime+=3.05;a.filmStart();
 assert.equal(a.cur,null);
 for(const s of old.src)assert.equal(s.stopTime,a.ctx.currentTime);
 a.music('town',.4,true);a.scene('play',{phase:'boss'},{age:9},false);
 assert.equal(a.cur,null);assert.equal(a.level,0);
 a.ctx.currentTime+=9;a.filmEnd(true);
 assert.ok(Math.abs(a.cur.offset-3)<1e-6);
 assert.equal(a.cur.src.length,2);
 const playing=a.cur;a.filmEnd(true);assert.equal(a.cur,playing);
 a.filmStart();a.filmEnd(false);assert.equal(a.cur,null);assert.equal(a.want,null);
});
test('終幕ではフェード中の戦闘曲も止まり、終幕曲は一度だけ鳴る',()=>{
 const a=fake();a.music('town');const old=a.cur;a.music('ending');const end=a.cur;
 a.filmStart();for(const s of old.src)assert.equal(s.stopTime,a.ctx.currentTime);
 a.filmEnd(true);assert.equal(a.cur,end);assert.equal(end.src[0].loop,false);
});
