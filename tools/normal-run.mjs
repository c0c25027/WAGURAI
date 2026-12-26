import {Game} from '../src/sim/Game.js';
import {Bot} from '../src/sim/Bot.js';
for (const skill of [.45,.7,.9]) {
 for (const seed of [7,28,45]) {
  const g=new Game({diff:'normal',seed,practice:true,tutorial:!process.argv[2],meta:process.argv[2]==="cap"?{dragonSteps:32}:process.argv[2]==="rank"?{dragonSteps:12}:process.argv[2]==='souls'?{xp:20,pull:10,slay:10}:{}}),b=new Bot(skill,seed);
  const trace=[];let upgrades=0;
  for(let n=0;n<60*1200&&!g.over;n++){
   if(g.choices){g.choose(b.pick(g));upgrades++}
   g.step(1/60,b.think(g,1/60));
   for(const e of g.events)if(['stage','tutorial','awaken','apex','dead','clear','bossDead'].includes(e.type))trace.push([e.type,g.stageIndex,Math.round(g.time)].join(':'));
   g.events.length=0;
  }
  console.log(skill,seed,g.over,g.stageIndex,Math.round(g.time),upgrades,trace.join(' '));
 }
}
