import { FORMS } from '../sim/upgrades.js';
// 各龍の一度の旅の最高記録。繰り返し読み込んでも総数を加算しない。
export const trialsByDragon=[
  ['stage','旅で突破した世界',[1,2,3,4,5]],
  ['eaten','旅で喰った数',[100,500,1500,3000,5000]],
  ['kills','旅で敵を倒す',[5,15,30,60,100]],
  ['loops','旅で輪を閉じる',[5,20,50,100,200]],
  ['bestLoop','一度に囲む',[10,25,50,80,120]],
  ['bestChain','連なりを決める',[3,6,10,15,25]],
  ['tails','旅で尾喰い',[1,5,10,20,40]],
  ['level','旅の成長レベル',[5,15,30,50,75]],
  ['topLv','一つの力の段階',[2,4,6,9,12]],
  ['evos','旅で神化',[1,2,3,4,5]],
  ['clean','無傷で突破した世界',[1,2,3,4,5]],
  ['wins','本編クリア累計',[1,2,3,5,10]],
  ['felled','無限龍戦で撃破',[1,3,5,10,20]],
  ['held','無限龍戦で首位を保つ秒数',[5,15,30,60,120]],
  ['hard','むずかしいで本編クリア',[1]],
  ['swift','本編を12分以内でクリア',[1]],
  ['unhurt','無傷で本編クリア',[1]],
  ['truth','夢幻大蛇を討伐',[1]],
  ['hardSwift','むずかしいで本編を15分以内',[1]],
];

export function recordDragon(d,r,victory=false){
  if(!FORMS.some(f=>f.id===r.form))return;
  const book=d.dragonBests??={};
  const best=book[r.form]??={};
  const set=(k,v)=>{if(Number.isFinite(v)&&v>(best[k]||0))best[k]=Math.floor(v)};
  if(victory){best.truth=1;return}
  if(r.trial || r.redo)return;
  if(r.endless){set('held',r.held);set('felled',r.felled);return}
  if(r.from)return;
  for(const [k] of trialsByDragon.slice(0,10))set(k,r[k]);
  set('clean',r.hitAt??r.stage);
  if(!r.clear)return;
  if(r.diff==='hard'){
    best.hard=1;
    if(r.time>0 && r.time<=900)best.hardSwift=1;
  }
  if(r.time>0 && r.time<=720)best.swift=1;
  if(r.hitAt===null)best.unhurt=1;
}

