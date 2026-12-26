import test from 'node:test';
import assert from 'node:assert/strict';
import {dragonRank,dragonLoadout,forgeHTML,sealPage} from '../src/ui/DragonRank.js';
import {ACHIEVEMENTS} from '../src/ui/Save.js';
import {computeStats} from '../src/sim/upgrades.js';
const d={meta:{xp:20,slay:10},souls:3,eaten:150,bestLoop:8,bestChain:5,ach:{first:1}};
test('旧記録から1000印を判定し、同じ記録で重複しない',()=>{
  assert.equal(dragonRank({}).marks.length,1000);
  assert.equal(dragonRank({}).level,1);
  assert.equal(dragonRank({ach:{first:1}}).level,2);
  assert.equal(dragonRank(d).level,11);
  assert.deepEqual(dragonRank(d),dragonRank(JSON.parse(JSON.stringify(d))));
});
test('終盤は必要数が増え、全印で上限に達する',()=>{
  const all=Object.fromEntries(ACHIEVEMENTS.map(([k])=>[k,1]));
  const twelve=Object.fromEntries(Array.from({length:12},(_,k)=>[k,1]));
  const best=Object.fromEntries(trialsByDragon.map(([k,,goals])=>[k,goals.at(-1)]));
  const top=dragonRank({dragonBests:Object.fromEntries(FORMS.map(f=>[f.id,best])),ach:all,eaten:150000,bestChain:40,bestLoop:150,tails:1000,kills:3000,slain:twelve,clears:20,wonBy:Object.fromEntries(FORMS.map(f=>[f.id,10])),won:{hard:10},felled:500,rares:twelve,truths:10});
  assert.deepEqual([top.count,top.level,top.next],[1000,50,undefined]);
});
test('龍脈とレベルを独立して休止しても魂と段数が残る',()=>{
  for(const veinsOff of [false,true])for(const levelOff of [false,true]){
    const meta=dragonLoadout({...d,veinsOff,levelOff});
    const st=computeStats({},meta);
    assert.equal(st.slay>1,!veinsOff);
    assert.equal(st.power>1,!levelOff);
    assert.equal(st.length,1);
    assert.equal(st.speed>1,!levelOff);assert.equal(st.turn,st.speed);
    if(veinsOff && levelOff)assert.deepEqual(st,computeStats({}));
  }
  assert.deepEqual(d.meta,{xp:20,slay:10});
});
test('龍脈18種と龍印帳1000枠、最大段と魂不足では購入できない',()=>{
  assert.equal(forgeHTML(d,'xp',false,'').match(/class="veincard /g).length,18);
  for(const state of [{...d,souls:0},{...d,meta:{xp:5000}}])assert.match(forgeHTML(state,'xp',false,''),/data-a="buy" data-v="xp" disabled/);
  let total=0;
  for(const id of ["common",...FORMS.map(f=>f.id)])for(let i=0;i<(id==="common"?13:10);i++)total+=sealPage(d,id+":all:"+i).match(/class="seal /g).length;
  assert.equal(total,1000);
});

import { FORMS } from '../src/sim/upgrades.js';
import { recordDragon,trialsByDragon } from '../src/ui/DragonRecords.js';
test('龍別の印は重複せず、試練と途中再開を除外する',()=>{
 const a={};const r={form:'gold',loops:50,stage:3,hitAt:1};
 recordDragon(a,{...r,trial:true});recordDragon(a,{...r,from:2});
 assert.equal(dragonRank(a).count,0);
 recordDragon(a,r);recordDragon(a,r);
 const marks=dragonRank(a).marks;
 assert.equal(new Set(marks.map(m=>[m.title,m.name,m.goal].join('/'))).size,1000);
 assert.equal(marks.filter(m=>m.id==='gold'&&m.n===m.goal).length,7);
 assert.equal(marks.filter(m=>m.id==='jade'&&m.n===m.goal).length,0);
 recordDragon(a,r,true);
 assert.equal(a.dragonBests.gold.truth,1);
});

test('50段階すべてに到達でき、レベルの強化は旧上限を超えない',()=>{
 const d={meta:{},ach:{},dragonBests:{}};
 const levels=new Set([1]);
 const record=()=>{levels.add(dragonRank(d).level);assert.ok(dragonLoadout(d).dragonSteps<=32)};
 for(const [id] of ACHIEVEMENTS){d.ach[id]=1;record()}
 for(const k of ['eaten','bestChain','bestLoop','tails','kills','clears','felled','truths']){
   for(const x of [1,2,3,4,5,6,8,10,12,15,20,25,30,40,50,60,75,100,120,150,300,500,1000,1500,5000,15000,50000,150000]){d[k]=x;record()}
 }
 d.wonBy={};
 for(const f of FORMS){
   const b=d.dragonBests[f.id]={};
   for(const [k,,goals] of trialsByDragon)for(const goal of goals){
     if(k==='wins')d.wonBy[f.id]=goal;else b[k]=goal;
     record();
   }
 }
 d.rares=d.slain=d.wonBy;d.won={hard:10};record();
 assert.equal(levels.size,50);
 assert.equal(dragonLoadout(d).dragonSteps,32);
});
