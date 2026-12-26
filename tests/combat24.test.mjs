import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/sim/Game.js';
import {LAST} from '../src/sim/stages.js';
import {loopStrike} from '../src/sim/Encircle.js';
import {autoVein} from '../src/ui/DragonRank.js';
import {computeStats} from '../src/sim/upgrades.js';
test('自動選択と龍レベルの上限',()=>{
 const d={souls:8,meta:{xp:10}};
 assert.equal(autoVein(d),'pull');assert.equal(d.souls,8);
 assert.equal(autoVein({...d,souls:0}),undefined);
 const st=computeStats({},{dragonSteps:32});
 assert.equal(st.speed,1.08);assert.equal(st.turn,1.08);assert.equal(st.power,1.192);
});
test('番人は傷で縮み、中心だけと全身で判定が異なる',()=>{
 const g=new Game({seed:4});g._summon(g.stage.mid);
 const b=g.boss,r=b.r;b.t=4;
 assert.equal(b.max,b.def.hp*1.2);
 assert.equal(loopStrike(b,(x,z)=>Math.hypot(x-b.x,z-b.z)<1,'loop',[],g).whole,false);
 b.hit(.5);b.update(.1);assert.ok(b.r<r);
 assert.ok(loopStrike(b,()=>true,'loop',[],g).whole);
});
test('龍の部分包囲は単調増加し、尾まで入ると即死',()=>{
 const g=new Game({seed:5});g._summon(g.stage.dragon);const b=g.boss;b.t=5;
 assert.equal(b.max,b.def.hp*1.2);
 for(let j=0;j<b.pts.length;j+=2)b.pts[j]=b.x+j/2;
 const hit=n=>loopStrike(b,x=>x<b.x+n,'loop',[],g);
 assert.ok(hit(14).part<hit(35).part&&hit(35).part<hit(69).part);
 assert.ok(!hit(69).whole&&hit(70).whole);
 g.closeLoop([b.x-100,b.z-500,b.x+100,b.z-500,b.x+100,b.z+500,b.x-100,b.z+500],.9);assert.ok(b.dead);
});
test('虚空ノ龍は出現直後・地中の尾・露出後を区別',()=>{
 const g=new Game({seed:5,stage:LAST,last:'apex'});g.step(1/60,{dir:0,dash:false});const b=g.boss;assert.ok(b.def.apex);
 const all=()=>loopStrike(b,()=>true,'loop',[],g);
 assert.ok(!all()?.whole);b.t=5;assert.ok(!all()?.whole);
 b.bare=1;assert.ok(all().whole);b.hit(b.hp);assert.ok(b.dead);
});


test('界の龍の戦闘中だけ透明な外壁で押し戻す。第6世界は従来通り',()=>{
 for(let stage=0;stage<=LAST;stage++){
  const g=new Game({seed:7,stage});
  assert.equal(g.rim.clearWall,false);
  g.rim.unwind();
  assert.equal(g.rim.clearWall,stage<LAST);
  g.d.path.reset(g.rim.r,0,0,60);
  const scales=g.scales;g.shield=g.rimT=0;g._rimTouch();
  assert.ok(g.bump.x<0);
  if(stage<LAST){assert.equal(g.scales,scales);assert.equal(g.rimT,0)}
  else assert.ok(g.rimT>0);
 }
});

import {Bot} from '../src/sim/Bot.js';
test('自動強化は候補の位置を問わず神化を優先する',()=>{
 for(let i=0;i<3;i++){
  const choices=[{id:'long'},{id:'power'}];choices.splice(i,0,{id:'blackhole',evo:true});
  assert.equal(new Bot(1).pick({choices,lv:{long:5,power:6}}),i);
 }
});

test('育成済みの5枠は基本能力と重ならず、それぞれの技に反映される',()=>{
 const base=computeStats({}),s=computeStats({},{xp:30,pow:20,spd:10,turn:10,chain:10});
 for(const k of ['speed','turn','power','xp','chainTime'])assert.equal(s[k],base[k]);
 for(const k of ['tailPow','dashInv','chainGain','echoScale'])assert.ok(s[k]>base[k]);
 assert.ok(s.roarWait<base.roarWait);
});

import {veinLimit,forgeHTML} from '../src/ui/DragonRank.js';
import {META} from '../src/sim/upgrades.js';
test('18種類の上限を全50レベルで検証。引き継ぎ済みの段数を保護',()=>{
 for(const k in META){
  assert.equal(veinLimit(k,1),10);assert.equal(veinLimit(k,50),META[k].max);
  for(let i=2;i<=50;i++){
   const diff=veinLimit(k,i)-veinLimit(k,i-1);
   assert.ok(diff>=(k==='len'?0:10));assert.equal(diff%10,0);
  }
 }
 const d={souls:8,meta:Object.fromEntries(Object.keys(META).map(k=>[k,10]))};
 d.meta.pow=500;assert.equal(autoVein(d),undefined);
 assert.match(forgeHTML(d,'pow',false,''),/data-a="buy" data-v="pow" disabled/);
 assert.equal(d.meta.pow,500);
});
