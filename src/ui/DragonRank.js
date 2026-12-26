import { trialsByDragon } from './DragonRecords.js';
import { FORMS, META, META_STEP } from '../sim/upgrades.js';
import { ACHIEVEMENTS } from './Save.js';

// 旅の記録を読み直して判定する。報酬の二重加算や旧セーブの移行処理は不要。
function rankPower(level){return level<=21?level-1:20+12*(level-21)/29}
const scrolls = [
  ['万喰','通算で喰った数',d=>d.eaten,[5,20,50,150,500,1500,5000,15000,50000,150000]],
  ['連環','最高の連なり',d=>d.bestChain,[2,3,5,8,15,20,30,40]],
  ['大輪','一度に囲んだ数',d=>d.bestLoop,[3,8,15,20,40,75,120,150]],
  ['尾月','尾喰いの累計',d=>d.tails,[1,3,10,25,50,100,300,1000]],
  ['破軍','倒した敵の累計',d=>d.kills,[1,5,20,50,100,300,1000,3000]],
  ['継承','倒した界の龍の種類',d=>Object.keys(d.slain||{}).length,[1,2,3,4,5,6]],
  ['輪廻','本編クリア回数',d=>d.clears,[2,3,5,10,20]],
  ['百相','本編をクリアした龍の種類',d=>Object.keys(d.wonBy||{}).length,[2,3,5,8,10,12]],
  ['逆鱗','むずかしいでクリア',d=>d.won?.hard,[1,3,5,10]],
  ['星狩','無限龍戦で倒した龍の累計',d=>d.felled,[1,5,15,50,150,500]],
  ['極彩','二つ目の別色を得た龍の種類',d=>Object.keys(d.rares||{}).length,[1,3,6,10]],
  ['夢醒','夢幻大蛇の討伐回数',d=>d.truths,[3,10]],
];

export function dragonRank(d) {

  const marks = ACHIEVEMENTS.map(([key,name])=>({title:'旅の証',name,n:d.ach?.[key]?1:0,goal:1}));
  for (const [title,name,read,goals] of scrolls) {
    const n = Math.max(0,Math.floor(read(d)||0));
    for (const goal of goals) marks.push({title,name,n:Math.min(n,goal),goal});
  }
  for(const f of FORMS){
    const best=d.dragonBests?.[f.id]||{};
    for(const [key,name,goals] of trialsByDragon){
      const n=key==='wins' ? d.wonBy?.[f.id]||0 : best[key]||0;
      for(const goal of goals)marks.push({id:f.id,title:f.name,name,n:Math.min(n,goal),goal});
    }
  }
  const count = marks.filter(m=>m.n>=m.goal).length;
  let level=1, rest=count, need=1;
  while(rest>=need){
    rest-=need;
    level++;
    need=level<=10?1:level<=20?3:Math.round(960*((level-20)/29)**1.56)-Math.round(960*((level-21)/29)**1.56);
  }
  const next=marks.filter(m=>m.n<m.goal&&(!m.id||m.id===d.form)).sort((a,b)=>b.n/b.goal-a.n/a.goal)[0];
  return {level,marks,count,rest,need,next};
}

export function dragonLoadout(d) {
  const meta=d.veinsOff?{}:{...d.meta};
  if (!d.levelOff) meta.dragonSteps=rankPower(dragonRank(d).level);
  return meta;
}

export function rankSummary(d,previous,priorCount) {
  const r=dragonRank(d);
  const off=[d.veinsOff?'龍脈':'', d.levelOff?'レベル':''].filter(Boolean);
  const before=previous && previous<r.level ? previous+' → ' : '';
  const earned=r.count-(priorCount??r.count);
  return '龍 Lv.'+before+r.level+(earned>0?'　龍印 +'+earned:'')+(off.length?'　'+off.join('・')+' 休止中':'');
}

export function sealPage(d,value){
  const r=dragonRank(d);
  const [group='near',filter='all',pos='0']=String(value||'near').split(':');
  const groupList=[['near','次の候補'],['common','共通'],...FORMS.map(f=>[f.id,f.name])];
  const scoped=r.marks.filter(m=>group==='near'?m.n<m.goal&&(!m.id||m.id===d.form):group===(m.id||'common'));
  if(group==='near')scoped.sort((a,b)=>b.n/b.goal-a.n/a.goal);
  const items=scoped.filter(m=>filter==='all'||(filter==='done')===(m.n===m.goal));
  const pages=Math.max(1,Math.ceil(items.length/8));
  const page=((Number(pos)||0)+pages)%pages;
  const button=(g,f,i,label,on=false)=>`<button class="btn" aria-pressed="${on}" data-a="seals" data-v="${g}:${f}:${i}">${label}</button>`;
  const marks=items.slice(page*8,page*8+8);
  return `<div class="scr dense"><div class="panel veins sealbook"><h2>龍印帳</h2>
    <p>龍 Lv.${r.level}　${r.count} / ${r.marks.length} 印　龍別の記録は一度の旅が対象（クリア累計を除く）</p>
    <div class="ranktabs">${groupList.map(([g,label])=>button(g,'all',0,label,g===group)).join('')}</div>
    <div class="rankline">${group==='near'?'<span>共通と選択中の龍</span>':[['all','すべて'],['open','未達'],['done','獲得済']].map(([f,t])=>button(group,f,0,t,filter===f)).join('')}
    ${button(group,filter,page-1,'前へ')}<span>${page+1} / ${pages}</span>${button(group,filter,page+1,'次へ')}<button class="btn" data-a="meta">龍脈へ戻る</button></div>
    <div class="sealgrid">${marks.map(m=>`<div class="seal ${m.n===m.goal?'done':''}"><b>${m.title}</b><span>${m.name}<progress aria-label="${m.name}" value="${m.n}" max="${m.goal}"></progress></span><small>${m.n===m.goal?'済　':''}${m.n}/${m.goal}</small></div>`).join('')||'<p>該当する印はありません</p>'}</div></div></div>`;
}

const veinOrder=['xp','pull','slay','pow','len','grab','turn','spd','mag','guard','calm','chain','dash','regen','roar','art','luck','gift'];
export function veinLimit(k,level){
  const steps=META[k].max/10;
  const t=Math.max(0,Math.min(49,level-1))/49;
  return 10*(1+Math.floor((steps-1)*t*(steps<50?1:.3+.7*t)));
}
function veinCost(d,k,level){
  const m=META[k], at=d.meta[k]||0, limit=veinLimit(k,level);
  const cap=Math.max(at,limit),to=Math.min(cap,at+10),full=at>=limit;
  let next=level+1;
  while(next<=50 && veinLimit(k,next)<=cap)next++;
  return {m,at,to,cost:m.cost,full,cap,next};
}
function veinRunes(at){
  const lit=at?((at/10-1)%10)+1:0;
  return Array.from({length:10},(_,i)=>`<i style="--j:${i}" class="${i<lit?'lit':''}"></i>`).join('');
}
function veinChart(d,key,bought,level){
  const axes=veinOrder.map((k,i)=>{
    const {m,at,to,full,cost,cap}=veinCost(d,k,level);
    const a=(10+i*20)*Math.PI/180;
    const point=r=>[150+Math.sin(a)*r,150-Math.cos(a)*r].map(v=>v.toFixed(2)).join(',');
    const radius=n=>12+117*Math.log1p(n/10)/Math.log1p(m.max/10);
    return {k,m,at,to,full,cost,cap,point,radius};
  });
  const shape=fn=>axes.map(v=>v.point(v.radius(fn(v)))).join(' ');
  const polygon=shape(v=>v.at);
  const rings=[.25,.5,.75,1].map(f=>'<polygon points="'+axes.map(v=>v.point(12+117*f)).join(' ')+'"/>').join('');
  const spokes=axes.map(({point,k,m})=>`<path d="M150,150 L${point(129)}" stroke="${k===key?'#ffda87':'#78634f80'}"/><text x="${point(141).split(',')[0]}" y="${point(141).split(',')[1]}" fill="${k===key?'#ffdf90':'#e2d3b7'}">${m.k}</text>`).join('');
  const rows=axes.map(({k,m,at,cost,full},i)=>`<button data-a="inspect" data-v="${k}" class="veincard ${k===key?'selected':''}" style="grid-column:${i<9?3:1};grid-row:${i<9?i+1:18-i}" aria-pressed="${k===key}" aria-label="${m.name} ${at}段 ${full?(at===m.max?'極み':'上限'):cost+'魂'}"><b>${m.k}</b><span>${m.name}</span><small>${at===m.max?'極':at+(full?'封':'段')}</small></button>`).join('');
  const old=shape(v=>bought&&v.k===key?Math.max(0,v.at-10):v.at);
  return `<div class="veinlist radarGrid">${rows}<div class="starMap"><svg viewBox="0 0 300 300" aria-label="龍脈の成長図" role="img"><g fill="none" stroke="#78634f88">${rings}</g>${spokes}
    <polygon points="${shape(v=>v.cap)}" fill="none" stroke="#d2a258" stroke-dasharray="3 4"/>
    <polygon points="${polygon}" fill="#40c6b564" stroke="#8bf4dc" stroke-width="2">${bought?'<animate attributeName="points" from="'+old+'" to="'+polygon+'" dur=".42s"/>':''}</polygon>
    ${axes.map(v=>`<circle cx="${v.point(v.radius(v.at)).split(',')[0]}" cy="${v.point(v.radius(v.at)).split(',')[1]}" r="${v.k===key?4:2}" fill="${v.k===key?'#ffce63':'#aef9e4'}"/>`).join('')}
    <circle cx="150" cy="150" r="4" fill="#fff0ba"/></svg><small>青緑は現在の段数　金の点線は上限</small></div></div>`;
}
export function autoVein(d,level=dragonRank(d).level){return veinOrder.filter(k=>{const v=veinCost(d,k,level);return !v.full&&v.cost<=d.souls}).sort((a,b)=>(d.meta[a]||0)-(d.meta[b]||0))[0]}
export function forgeHTML(d,key,bought,rally) {
  const r=dragonRank(d), n=rankPower(r.level), pct=k=>+(k*n).toFixed(1);
  const {m,at,to,cost,full,cap,next}=veinCost(d,key,r.level);
  const suggested=autoVein(d,r.level);
  const marks=at?Math.floor((at-1)/100):0;
  const tag=r.count<1000?'あと'+(r.need-r.rest)+'印で昇級':'龍印をすべて獲得';
  const cards=veinChart(d,key,bought,r.level);
  const toggles=[['levelOff','レベル'],['veinsOff','龍脈']].map(([k,t])=>`<button class="btn" data-a="restBonus" data-v="${k}" aria-pressed="${!d[k]}">${t}　${d[k]?'休止中':'有効'}</button>`).join('');
  let visible=to;
  while(visible<m.max && m.say(m.v(at))===m.say(m.v(visible)))visible+=META_STEP;
  return `<div class="scr dense"><div class="panel forge">
    <header><h2>龍脈を育てる</h2><div><strong>龍 Lv.${r.level}</strong>　全龍共通　${tag}<progress max="${r.need}" value="${r.count<1000?r.rest:r.need}" aria-label="次のレベル"></progress></div>
    <button class="btn" data-a="seals" data-v="near">龍印帳　${r.count} / ${r.marks.length}</button><strong>魂　${d.souls}</strong></header>
    <div class="powers"><span class="${d.levelOff?'sleep':''}">レベル効果　育ち +${pct(.8)}%　速さ・旋回 +${pct(.25)}%　輪の力 +${pct(.6)}%　連の猶予 +${pct(.4)}%</span>${toggles}<button class="btn" data-a="inspect" data-v="${suggested||''}" ${suggested?'':'disabled'}>おまかせ</button></div>
    <div class="forgebody">${cards}
    <section class="inspector ${bought?'awakened':''}">
      <div class="crest"><div class="orbit">${veinRunes(at)}</div>${m.k}</div>
      <h3>${m.name}　${at}<small> / ${cap} 段</small></h3>
      <div class="pips">${veinRunes(at)}</div>
      <small>${next<=50?'龍 Lv.'+next+' で上限 '+veinLimit(key,next)+'段':'上限解放済み'}　｜　1枠 10段</small>
      <p>${at?m.say(m.v(at)):'未強化'}${d.veinsOff?'（休止中）':''}</p>
      <p class="future">${full?(at===m.max?'極みに達した':'龍 Lv.'+next+' で再び強化できます'):visible+'段で '+m.say(m.v(visible))}</p>
      <button class="btn kindle" data-a="buy" data-v="${key}" ${full||cost>d.souls?'disabled':''}>${full?(at===m.max?'極み':'上限に到達'):cost>d.souls?'あと魂 '+(cost-d.souls)+' で強化':'魂 '+cost+' で '+to+'段へ'}</button>
      <div class="echoed" role="status">${bought?m.name+'　'+(at-10)+' → '+at+'段　✦':d.veinsOff?'龍脈を有効にすると効果が戻ります':'界の龍を喰うと魂を得る'}</div>
    </section></div>
    <footer>${rally}<span>${r.next?'次の龍印　'+r.next.name+'　'+r.next.n+' / '+r.next.goal:r.count===1000?'全ての龍印を集めた':'ほかの龍の龍印も見てみよう'}<small>変更は次の旅から。休止しても段数は残ります。</small></span>
    <button class="btn" data-a="title">もどる</button><button class="btn embark" data-a="start">旅に出る　›</button></footer>
  </div></div>`;
}
