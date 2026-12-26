// 中心だけを通る小さな輪と、体が収まる輪を区別する。
function diskInside(test,x,z,r){
  if(!test(x,z))return false;
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8;
    if(!test(x+r*Math.cos(a),z+r*Math.sin(a)))return false;
  }
  return true;
}

export function bodyShare(b,inside){
  const p=b.pts;
  if(!p)return 0;
  const n=Math.max(1,Math.floor(p.length/2*(b.root??1)));
  let hits=0;
  for(let i=0;i<n;i++)if(inside(p[2*i],p[2*i+1]))hits++;
  return hits/n;
}

export function loopStrike(b,inside,source,poly,game){
  const main=(source==='loop'||source==='tail')&&!game.stand.sparing;
  if(b.dead||source==='stand')return null;
  const base=b.caught(inside,source,poly);
  if(b.dead||b.def.head||!main||(!b.pts&&!b.wardenRadius)){
    return base?{part:base,cap:b.most}:null;
  }
  if(b.wardenRadius){
    const whole=diskInside(inside,b.x,b.z,b.r*1.12);
    return whole||base?{whole,part:1,cap:b.most}:null;
  }
  if(game.melee&&!b.def.lord)return base?{part:base,cap:b.most}:null;
  const share=bodyShare(b,inside);
  b.share=share;
  const whole=share===1&&inside(b.x,b.z)&&(!b.def.apex||b.wrapped);
  if(whole){
    if(b.def.apex)b.wrapped=true;
    return {whole,share,part:1,cap:Infinity};
  }
  if(!base && (b.t<=.6||b.stagger>.6||share<.1||b.def.apex))return null;
  const scale=b.def.apex?1+share*.4:.55+share*1.6;
  return {share,part:scale,cap:b.most*scale};
}

// 自分が描く輪の内側へ入る前に、頭と進行方向の体から離れる。
export function steerLoop(b,to,dist){
  const g=b.game,d=g.d,p=b.serpent;
  if(g.melee&&!b.def.lord){
    let best=12*d.g,away=null;
    const avoid=(x,z)=>{
      const dx=p.x-x,dz=p.z-z,l=Math.hypot(dx,dz);
      if(l<best){best=l;away=Math.atan2(dz,dx)}
    };
    if(Math.hypot(p.x-d.x,p.z-d.z)<d.length+20*d.g){
      avoid(d.x,d.z);
      for(let j=0;j<g.bodyN;j+=4)avoid(g.bodyPts[2*j],g.bodyPts[2*j+1]);
    }
    for(const foe of g.melee.list)if(foe!==b&&!foe.dead&&foe!==b.tgt)avoid(foe.x,foe.z);
    if(away!==null)return away;
  }
  if(b.tgt!==d||b.wait>0||b.tired||b.def.apex||b.def.head)return null;
  const radius=Math.max(6*d.g,b.lap*.105);
  if(dist>radius*1.5){
    const lead=Math.min(radius*.65,(d.speed||0)*.36);
    return Math.atan2(d.z+Math.sin(d.dir)*lead-p.z,d.x+Math.cos(d.dir)*lead-p.x);
  }
  const side=Math.sin(to-p.dir)>0?1:-1;
  return to-side*(Math.PI/2+Math.max(-.57,Math.min(.57,(radius-dist)/radius)));
}

