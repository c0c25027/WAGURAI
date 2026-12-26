import {Game} from '../src/sim/Game.js';
import {Bot} from '../src/sim/Bot.js';
import {Save} from '../src/ui/Save.js';
import {dragonLoadout,dragonRank} from '../src/ui/DragonRank.js';
const save=new Save(true);
for(const seed of [7,28,45]){
 const b=new Bot(.45,seed);
 const g=new Game({seed,run:'rank'+seed,diff:'normal',practice:true,tutorial:seed===7,meta:dragonLoadout(save.d)});
 const start=dragonRank(save.d);
 for(let i=0;i<60*1300&&!g.over;i++){
  if(g.choices)g.choose(b.pick(g));
  g.step(1/60,b.think(g,1/60));
  for(const e of g.events)if(e.type==='bossDead'&&!e.mid)save.slay(e.def.id);
  g.events.length=0;
 }
 save.add(g.won||g.result());
 const end=dragonRank(save.d);
 console.log({seed,over:g.over,time:Math.round(g.time),start:start.level,level:end.level,seals:end.count});
}
