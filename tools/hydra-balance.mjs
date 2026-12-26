import {Game} from '../src/sim/Game.js';
import {Bot} from '../src/sim/Bot.js';
import {Save} from '../src/ui/Save.js';
import {DEEP} from '../src/sim/stages.js';
import {FORMS} from '../src/sim/upgrades.js';
const kit=new Save(true).kit;
const all=process.argv.includes('--forms');
for(const skill of all?[.85]:[.35,.6,.85]){
 for(let i=0;i<(all?FORMS.length:6);i++){
  const seed=11+17*i,form=all?FORMS[i].id:'gold';
  const g=new Game({...kit,form,seed,stage:DEEP,truth:true,diff:'hard',trial:true}),bot=new Bot(skill,seed);
  if(!g.mortal)throw Error('invulnerable');
  let hits=0;
  for(let j=0;!g.over&&j<60*540;j++){
    if(g.choices)g.choose(bot.pick(g));
    g.step(1/60,bot.think(g,1/60));
    hits+=g.events.filter(e=>e.type==='scale').length;
    g.events.length=0;
  }
  console.log([skill,seed,form,g.over||'timeout',Math.round(g.time),hits,g.slain,g.scales].join(','));
 }
}
