import * as THREE from 'three';
import { SafeMaterial } from './SafeMaterial.js';
import { Builder, MODELS as BASE } from './Models.js';
import { MORE } from './MoreModels.js';
import { MORE_SKY } from './MoreSky.js';
import { WARDS_LAND } from './WardsLand.js';
import { WARDS_SKY } from './WardsSky.js';
import { NOISE, LIGHT } from './glsl.js';
import { UNDER } from './under.js';
import { RimView } from './RimView.js';
import { ISLES } from '../sim/stages.js';
import { GroundPainter, NearGround } from './GroundPainter.js';
import { WARD_MAX } from '../sim/wards.js';

/** すべての物の形です。 */
const MODELS = { ...BASE, ...MORE, ...MORE_SKY, ...WARDS_LAND, ...WARDS_SKY };
/** 世界ごとの色です。fog=霧、sky=上からの光、ground=下からの光、moon=月明かり、edge=切り口の光、em=物の光の強さです。最後は、夢幻大蛇と戦う場所です。 */
export const LOOK = [
  { fog: 0x08080f, sky: 0x3a3e58, ground: 0x241a1c, moon: 0x9aa2c4, edge: [1, 0.62, 0.2], amb: 0.55, lit: 2.6 },
  { fog: 0x070d1e, sky: 0x3a4c86, ground: 0x141a30, moon: 0x86a4ea, edge: [1, 0.66, 0.26], amb: 0.42, lit: 1.7 },
  { fog: 0x06131f, sky: 0x44688a, ground: 0x0e2230, moon: 0xa6c8ee, edge: [1, 0.68, 0.28], amb: 0.42, lit: 1.5 },
  { fog: 0x03060f, sky: 0x55688f, ground: 0x122446, moon: 0xdfe9ff, edge: [1, 0.7, 0.3], amb: 0.55, lit: 1.4 },
  { fog: 0x080406, sky: 0x8a6a54, ground: 0x3a1a12, moon: 0xffdcae, edge: [1, 0.58, 0.18], amb: 0.8, lit: 1.4 },
  { fog: 0x06040f, sky: 0x6a5aa0, ground: 0x24123a, moon: 0xcfc0ff, edge: [1, 0.66, 0.3], amb: 0.74, lit: 1.3, em: 0.75 },
  { fog: 0x030207, sky: 0x7a6ab8, ground: 0x1c1030, moon: 0xe4d8ff, edge: [1, 0.78, 0.42], amb: 0.72, lit: 1.2, em: 0.55 },
  { fog: 0x04030c, sky: 0x7f86e6, ground: 0x1a1440, moon: 0xb6b2e6, edge: [0.75, 0.85, 1.5], amb: 0.34, lit: 1.2, em: 0.32 },
];
/** 世界の見た目を選びます。look のない世界は、地面の番号のものを使います。@param {object} stage 世界の定義 @returns {object} 霧・空・明かりなど */
export const lookAt = (stage) => LOOK[stage.look ?? stage.ground];
/** 龍戦の世界で、削った跡がふさがりはじめるまでの秒数です。物が戻る時間と合わせます。 */
const HEAL = 45;
/** 虚空ノ龍と戦う舞台で、貫かれた跡がふさがりはじめるまでの秒数です。 */
const MEND = 2.6;
/** 跡が、ふさがりはじめてから、ふさがり終えるまでの秒数です。 */
const HEAL_IN = 3;
/** 16進の色を、シェーダーに渡す色に変えます。@param {number} c 色 @returns {THREE.Color} 色 */
const v3 = (c) => new THREE.Color(c);

const OBJ_VS = `
attribute vec3 color; attribute float aE; attribute vec4 iA; varying vec3 vC,vN,vW,vL,vM; varying float vE; varying vec4 vA; uniform float uTime,uFloat,uDwarf;
void main(){ vC=color; vE=aE; vA=iA; vL=position; /* 模様は、物自身の向きで貼ります。置いた向きが違っても、面と模様の軸が食い違いません */ vM=normal; /* 虚空ノ龍と戦う間は、足元を中心に、物そのものが小さくなります */ vec3 p=position*uDwarf; mat4 m=modelMatrix*instanceMatrix; 
 p.x+=sin(uTime*46.+iA.y*40.)*iA.x*.16; p.y+=uFloat*sin(uTime*1.1+iA.y*30.)*.28;
 vec4 w=m*vec4(p,1.); vW=w.xyz; vN=normalize(mat3(m)*normal); gl_Position=projectionMatrix*viewMatrix*w; }`;
const OBJ_FS = `
varying vec3 vC,vN,vW,vL,vM; varying float vE; varying vec4 vA; uniform float uTime; uniform vec3 uSky,uGrd,uMoon,uMoonD; uniform float uFade,uEm; ${LIGHT} ${NOISE}
void main(){ vec3 N=normalize(vN); if(!gl_FrontFacing)N=-N; vec3 V=normalize(cameraPosition-vW);
 vec3 c=vC; vec3 L=mix(uGrd,uSky,N.y*.5+.5)*1.05+uMoon*max(dot(N,uMoonD),0.)*.95;
 vec3 lm=lightAt(vW.xz); lm=min(lm,vec3(2.2)); L+=lm*(.5+.5*max(N.y*.5+.55,0.))*1.1;
 vec3 col=c*L; float rim=pow(1.-max(dot(N,V),0.),3.); col+=rim*(uSky*.3+lm*.24);
 if(vE>-.4&&vE<-.1){ float tl=abs(vM.x)>abs(vM.z)?vL.z:vL.x; float ln=smoothstep(.0,.35,abs(fract(tl*3.2)-.5)); col*=.55+.75*ln; col+=c*uMoon*pow(max(dot(N,normalize(uMoonD+V)),0.),14.)*2.2; }
 if(vE>0.) col+=vC*vE*uEm*(.86+.14*sin(uTime*(2.+vA.y*5.)+vA.y*60.));
 if(vE<-.5&&abs(vM.y)<.5){ vec2 q=abs(vM.x)>abs(vM.z)?vL.zy:vL.xy; vec2 g=q*vec2(2.3,2.05); vec2 id=floor(g+.001); vec2 f=fract(g); float on=step(.42,h21(id+vA.y*91.)); vec2 aa=max(fwidth(g)*1.2,vec2(.002)); /* 窓が画素より細かくなる向きだけ、平均の明るさにします(遠くや斜めの面のちらつきを防ぎます) */ vec2 fr=smoothstep(vec2(.35),vec2(1.1),aa); float w=mix(smoothstep(.16,.16+aa.x,f.x)*(1.-smoothstep(.84-aa.x,.84,f.x)),.62,fr.x)*mix(smoothstep(.22,.22+aa.y,f.y)*(1.-smoothstep(.8-aa.y,.8,f.y)),.52,fr.y); float far=max(fr.x,fr.y),hh=h21(id.yx+vA.y*37.); vec3 wc=mix(mix(vec3(1.,.62,.24),vec3(.55,.8,1.),step(.8,hh)),vec3(.91,.66,.39),far); col+=wc*w*mix(on*(.5+hh*1.15),.42,far); }
 col+=vec3(1.,.55,.16)*vA.x*.7; col+=vec3(1.,.66,.26)*vA.z*(.12+rim*1.6);
 gl_FragColor=vec4(mix(fogIt(col,vW),col,clamp(vA.z*3.,0.,.8)),1.); if(uFade<.999)gl_FragColor.rgb=mix(uFog,gl_FragColor.rgb,uFade); }`;

/** 地区ごとの地面の色と模様です。境目は、ゆらした線でなめらかにつなぎます。 */
const WARD_GLSL = `
float wpat(float k,vec2 p,float n2){ float A=0.;
 if(k<.5) return 0.;
 if(k<1.5){ vec2 g=p*1.1,i=floor(g),f=fract(g)-.5; float h=h21(i+5.),a=atan(f.y,f.x)+h*6.; A=step(.72,h)*smoothstep(.34,.2,length(f)*(1.25-.35*abs(cos(a*2.5)))); }
 else if(k<2.5){ vec2 g=p/9.,i=floor(g),f=(fract(g)-.5)*9.; float h=h21(i+2.),d=length(f-(vec2(h,h21(i+7.))-.5)*3.); A=smoothstep(.22,.03,abs(fract(d*.75-h)-.5))*smoothstep(3.4,1.4,d); }
 else if(k<3.5){ vec2 q=abs(fract(p/3.2)-.5); A=smoothstep(.455,.49,max(q.x,q.y))*(.5+.5*h21(floor(p/3.2+.5)))+smoothstep(.1,.04,length(fract(p/3.2+.5)-.5))*.9; }
 else if(k<4.5){ vec2 r=vec2(1.,1.732),h=r*.5,g=p/2.8,a=mod(g,r)-h,b=mod(g-h,r)-h; vec2 q=dot(a,a)<dot(b,b)?a:b; vec2 id=g-q; q=abs(q); float d=max(dot(q,normalize(r)),q.x); A=smoothstep(.43,.49,d)+step(.86,h21(floor(id*9.)))*.28*smoothstep(.45,.3,d); }
 else if(k<5.5){ float w=(n2-.5)*.9; A=smoothstep(.36,.48,abs(fract((p.x+p.y)*.22+w)-.5))*.8; }
 else if(k<6.5){ vec2 g=p/11.,i=floor(g),f=(fract(g)-.5)*11.; float d=length(f),s=h21(i)>.5?1.:-1.; A=smoothstep(.45,1.,cos(atan(f.y,f.x)*2.+s*d*1.7))*smoothstep(5.4,2.5,d)*smoothstep(.2,1.,d); }
 else { float d1=9.,d2=9.; vec2 g=p/3.6,i=floor(g); for(int a=-1;a<2;a++)for(int b=-1;b<2;b++){ vec2 o=i+vec2(float(a),float(b)); float d=length(g-o-vec2(h21(o),h21(o+9.))); if(d<d1){d2=d1;d1=d;}else d2=min(d2,d);} A=smoothstep(.1,.015,d2-d1); }
 return A; }
void ward(vec2 p,float n,float n2,inout vec3 c,inout vec3 e){ if(uNW<1) return; vec2 q=p+(vec2(n,fbm(p*.06+40.))-.5)*26.+(n2-.5)*3.; float b1=1e9,b2=1e9; int k=0,k2=0; for(int i=0;i<WM;i++){ if(i>=uNW)break; float d=distance(q,uWS[i].xy); if(d<b1){b2=b1;k2=k;b1=d;k=i;}else if(d<b2){b2=d;k2=i;} }
 float bl=.5*smoothstep(7.,0.,b2-b1); vec3 T=uWT[k].rgb,T2=uWT[k2].rgb; vec3 t=mix(T,T2,bl); float lm=dot(c,vec3(.3,.5,.2)); c=mix(c,c*t,.9)+t*(lm*.22+.004); e*=mix(vec3(1.),t,.4);
 float A=wpat(uWP[k].x,p,n2)*uWP[k].y*(1.-bl*2.); e+=T*A*.5; e+=T*smoothstep(.7,.1,b2-b1)*.05; }`;

export const BAKE_FS = `
#define ISLES ${ISLES}
#define WM ${WARD_MAX}
varying vec2 vUv; uniform float uS,uHalf,uAmb; uniform vec2 uAt; uniform vec3 uIsles[ISLES]; uniform int uNI,uNW; uniform vec3 uWS[WM]; uniform vec4 uWT[WM]; uniform vec2 uWP[WM]; uniform sampler2D uOcc; ${NOISE} ${WARD_GLSL}
float road(float v,float B,float w){float f=mod(v,B);f=min(f,B-f);return smoothstep(w+.25,w-.25,f);}
void main(){ vec2 p=(vUv-.5)*2.*uHalf; p=uAt+vec2(p.x,-p.y); float s0=uS; vec3 c=vec3(0.),e=vec3(0.); float n=fbm(p*.06),n2=fbm(p*.32+9.),n3=vn(p*2.6);
 if(s0<.5){ c=mix(vec3(.035,.05,.06),vec3(.03,.07,.05),smoothstep(.35,.65,n)); c*=.6+.7*n2; c*=.8+.4*vn(p*7.); float r=max(road(p.x,22.,2.5),road(p.y,22.,2.5));
  vec2 bq=p*vec2(1.05,1.7); bq.x+=.5*mod(floor(bq.y),2.); vec2 bf=fract(bq); float gr=smoothstep(0.,.1,bf.x)*smoothstep(1.,.9,bf.x)*smoothstep(0.,.14,bf.y)*smoothstep(1.,.86,bf.y); vec3 rc=vec3(.115,.105,.12)*(.62+.55*h21(floor(bq)))*(.55+.45*gr)*(.8+.3*n2); c=mix(c,rc,r); float ed=max(smoothstep(.3,.1,abs(abs(mod(p.x+11.,22.)-11.)-2.7))*step(2.7,abs(mod(p.y+11.,22.)-11.)),smoothstep(.3,.1,abs(abs(mod(p.y+11.,22.)-11.)-2.7))*step(2.7,abs(mod(p.x+11.,22.)-11.))); c=mix(c,vec3(.17,.15,.15),ed*.7);
  /* 街区ごとの庭: 枯山水・苔庭・畑・石畳 */ vec2 bk=floor(p/22.); vec2 bc=(fract(p/22.)-.5)*22.; float bh=h21(bk+3.); float yard=smoothstep(4.6,4.3,max(abs(bc.x),abs(bc.y)));
  if(bh<.24){ vec2 o=(vec2(h21(bk+5.),h21(bk+6.))-.5)*4.; float rr=length(bc-o),r2=length(bc+o*.8); float rake=mix(.5+.5*sin(bc.x*9.),.5+.5*sin(min(rr,r2)*9.),smoothstep(2.6,1.8,min(rr,r2))); vec3 sand=vec3(.24,.23,.21)*(.72+.32*rake); sand=mix(sand,vec3(.07,.075,.07)*(.6+vn(p*4.)),smoothstep(.95,.8,rr*(1.+.2*n3))+smoothstep(.62,.5,r2)); c=mix(c,sand,yard); }
  else if(bh<.42){ vec3 fl=mix(vec3(.05,.09,.035),vec3(.10,.075,.04),step(.45,fract(bc.y*.85)))*(.7+.6*vn(p*5.)); fl=mix(fl,vec3(.16,.2,.07),step(.45,fract(bc.y*.85))*0.+step(fract(bc.y*.85),.45)*step(.55,vn(p*vec2(3.,8.)))*.7); c=mix(c,fl,yard); }
  else if(bh<.55){ float rp=length(bc*vec2(1.,1.25)+vec2(n2,n3)*1.4); c=mix(c,vec3(.13,.13,.12)*(.7+.5*vn(p*3.)),smoothstep(4.1,3.9,rp)); c=mix(c,vec3(.012,.05,.06),smoothstep(3.5,3.3,rp)); e+=smoothstep(3.3,3.,rp)*vec3(.06,.1,.12)*pow(vn(p*2.2),3.); e+=vec3(.6,.12,.06)*step(.965,h21(floor(p*2.2)))*smoothstep(3.,2.8,rp)*.35; }
  float lf=h21(floor(p*2.7)); vec2 lz=fract(p*2.7)-.5; c=mix(c,mix(vec3(.45,.1,.03),vec3(.42,.27,.05),h21(floor(p*2.7)+4.)),step(.955,lf)*smoothstep(.24,.14,length(lz*vec2(1.,1.7)))*.75);
  float sl=smoothstep(.5,.35,length(fract((p+vec2(0.,1.3))/vec2(4.4,22.)-.5)*vec2(4.4,22.)-vec2(2.2,11.)))*(1.-r)*.6; c+=vec3(.05)*sl;
  float d=length(p); float an=atan(p.y,p.x); float pr=smoothstep(12.5,12.,d); c=mix(c,vec3(.13,.115,.13)*(.7+.35*step(.5,fract(d*.5+.5*step(.5,fract(an*6.)))))*(.8+.3*n2),pr); c=mix(c,vec3(.4,.28,.12),pr*(smoothstep(.18,.06,abs(d-11.6))+smoothstep(.14,.05,abs(d-5.))));
  float rx=46.+sin(p.y*.035)*16.+sin(p.y*.011+1.)*10.; float w=abs(p.x-rx); float wat=smoothstep(5.2,4.7,w); c=mix(c,vec3(.13,.12,.14)*(.6+.6*vn(p*2.)),smoothstep(6.4,5.8,w)); float br=smoothstep(2.4,2.2,min(mod(p.y,22.),22.-mod(p.y,22.))); wat*=1.-br; c=mix(c,vec3(.012,.03,.065),wat); e+=wat*vec3(.05,.08,.16)*pow(vn(vec2((p.x-rx)*1.5,p.y*.8)+n2*2.),4.)*1.1; c=mix(c,vec3(.2,.045,.03)*(.65+.45*step(.12,fract((p.x-rx)*1.1))),br*smoothstep(6.4,6.,w)); c=mix(c,vec3(.5,.13,.06),br*smoothstep(6.4,6.,w)*smoothstep(1.95,2.05,min(mod(p.y,22.),22.-mod(p.y,22.)))); }
 else if(s0<1.5){ c=vec3(.075,.09,.14)*(.7+.6*n2); float r=max(road(p.x,26.,3.6),road(p.y,26.,3.6)); c=mix(c,vec3(.05,.055,.085),r); float lx=min(mod(p.x,26.),26.-mod(p.x,26.)),ly=min(mod(p.y,26.),26.-mod(p.y,26.)); float ox=step(5.,ly),oy=step(5.,lx); e+=vec3(1.,.62,.22)*.3*ox*smoothstep(.16,.04,lx)*step(.5,fract(p.y*.4)); e+=vec3(1.,.62,.22)*.3*oy*smoothstep(.16,.04,ly)*step(.5,fract(p.x*.4)); e+=vec3(.9,.34,.12)*.07*r; e+=vec3(1.,.72,.4)*.22*(ox*smoothstep(.2,.05,abs(lx-3.4))+oy*smoothstep(.2,.05,abs(ly-3.4))); float cw=step(3.6,ly)*step(ly,4.8)*step(lx,3.); c=mix(c,vec3(.4),cw*step(.5,fract(p.x*1.1))*.55); float pk=smoothstep(.6,.66,fbm(floor(p/26.)*3.1)); c=mix(c,vec3(.05,.13,.1)*(.7+.6*n2),pk*(1.-r)); /* 街区ごとの駐車場・広場・屋上の印 */ vec2 bk=floor(p/26.),bc=(fract(p/26.)-.5)*26.; float bh=h21(bk+9.),yd=smoothstep(8.6,8.3,max(abs(bc.x),abs(bc.y))); float walk=smoothstep(9.4,9.2,max(abs(bc.x),abs(bc.y)))*(1.-yd); c=mix(c,vec3(.13,.14,.18)*(.75+.3*step(.5,fract((p.x+p.y)*.9))),walk*.8); if(bh<.2){ c=mix(c,vec3(.045,.05,.07),yd); float ln=smoothstep(.09,.03,abs(fract(bc.x*.42)-.5)*2.4)*step(1.4,abs(fract(bc.y*.12)-.5)*8.3*.5); e+=vec3(.7,.75,.8)*.14*ln*yd; } else if(bh<.36){ float rr=length(bc); c=mix(c,vec3(.12,.12,.16)*(.8+.3*step(.5,fract(rr*.6))),yd); e+=vec3(.2,.7,1.)*yd*.3*smoothstep(.16,.04,abs(rr-3.4)); c=mix(c,vec3(.02,.06,.1),smoothstep(3.,2.8,rr)); } else if(bh<.46){ c=mix(c,vec3(.06,.13,.07)*(.8+.3*step(.5,fract(bc.x*.22))),yd); float co=max(smoothstep(.12,.04,abs(max(abs(bc.x)*.62,abs(bc.y))-4.6)),smoothstep(.12,.04,abs(length(bc)-1.8))); e+=vec3(.8)*.2*co*yd; }
  float mh=length(fract(p/vec2(6.5,26.)+vec2(0.,.5))*vec2(6.5,26.)-vec2(3.2,13.)); c=mix(c,vec3(.02,.025,.04),r*smoothstep(.55,.45,mh)); c*=.9+.2*vn(p*6.); float rl=smoothstep(.9,.7,abs(mod(p.y-13.,52.)-0.)); c=mix(c,vec3(.14,.14,.19),rl); }
 else if(s0<2.5){ float sh=-99.; for(int i=0;i<ISLES;i++){ if(i>=uNI)break; vec3 q=uIsles[i]; float a=atan(p.y-q.y,p.x-q.x); float R=q.z*(1.+.16*sin(a*3.+q.x)+.09*sin(a*7.+q.y)); sh=max(sh,R-length(p-q.xy)); } sh+= (n2-.5)*5.; float land=smoothstep(0.,.8,sh); float deep=smoothstep(-16.,0.,sh); vec3 sea=mix(vec3(.012,.045,.095),vec3(.03,.16,.2),deep*deep); sea+=vec3(.05,.09,.13)*pow(vn(p*vec2(.9,1.6)+n*6.),4.); e+=vec3(.5,.72,.8)*.3*smoothstep(-2.4,-.4,sh)*(1.-land)*smoothstep(.4,.7,n3); vec3 ld=mix(vec3(.34,.29,.2),vec3(.09,.19,.13),smoothstep(1.2,3.6,sh)); ld=mix(ld,vec3(.12,.15,.15),smoothstep(9.,16.,sh)); ld*=.62+.75*n2; /* 段々の岩肌・小道・さんご礁・遠くの波頭 */ ld*=.82+.3*smoothstep(.12,.3,abs(fract(sh*.42+n3*.18)-.5)); float pa=smoothstep(.1,.03,abs(n-.5+.05*(n2-.5))); ld=mix(ld,vec3(.38,.3,.18),pa*smoothstep(1.,3.,sh)*.6); float fd=step(.7,h21(floor(p/3.4)+7.))*smoothstep(2.,3.5,sh)*smoothstep(9.,7.,sh); ld=mix(ld,mix(vec3(.16,.22,.06),vec3(.3,.24,.08),h21(floor(p/3.4)))*(.75+.4*step(.5,fract(p.x*1.6+p.y*.5))),fd*.7); float rf=smoothstep(-7.,-3.,sh)*smoothstep(-1.,-3.,sh); sea+=mix(vec3(.0,.1,.1),vec3(.24,.07,.1),step(.62,vn(p*1.3+5.)))*rf*smoothstep(.45,.7,vn(p*.9))*.8; sea+=vec3(.2,.28,.32)*smoothstep(.05,.0,abs(fract((p.y+3.*vn(p*.25))*.11)-.5))*smoothstep(.55,.75,vn(p*vec2(.35,.9)+20.))*(1.-deep)*.5; c=mix(sea,ld,land); }
 else if(s0<3.5){ float l=fbm(p*.017+3.2)+.22*(fbm(p*.07)-.5); float land=smoothstep(.5,.525,l); vec3 sea=mix(vec3(.004,.02,.07),vec3(.01,.06,.13),smoothstep(.4,.5,l)); e+=vec3(.05,.2,.3)*smoothstep(.03,.0,abs(l-.5))*.35; vec3 ld=mix(vec3(.03,.075,.05),vec3(.12,.095,.06),smoothstep(.55,.7,l+.1*n2)); c=mix(sea,ld*(.6+.7*n2),land); vec2 cg=p*1.9+vec2(vn(p*.8),vn(p*.8+40.))*3.,ci=floor(cg); float pop=smoothstep(.46,.66,fbm(p*.11+4.))*land*smoothstep(.72,.54,l); float lt=step(1.-pop*.55,h21(ci))*smoothstep(.36,.05,length(fract(cg)-.5+(vec2(h21(ci+3.),h21(ci+8.))-.5)*.5)); e+=vec3(1.,.62,.24)*(lt*1.5+pop*.1); vec2 q=p*.024+vec2(fbm(p*.02),fbm(p*.02+9.))*1.6; float cl=smoothstep(.5,.78,fbm(q)); /* 川・山脈・渦を巻く嵐 */ float rv=smoothstep(.022,.006,abs(fbm(p*.05+60.)-.5))*land; c=mix(c,vec3(.01,.06,.12),rv*.85); float mt=pow(1.-abs(vn(p*.16+30.)*2.-1.),4.)*land; c+=vec3(.12,.12,.13)*mt*(.4+vn(p*1.7)); for(int k=0;k<4;k++){ vec2 o=(vec2(h21(vec2(float(k),2.)),h21(vec2(float(k),5.)))-.5)*uHalf*1.5; vec2 z=p-o; float sr=length(z),sa=atan(z.y,z.x)+log(sr+1.)*2.6; float sw=smoothstep(26.,4.,sr)*smoothstep(1.4,3.4,sr)*(.55+.45*cos(sa*2.))*(.6+.7*n2); c=mix(c,vec3(.24,.29,.38),sw*.75); } c=mix(c,vec3(.16,.2,.3)*(.6+.8*fbm(q*3.+2.)),cl*.7); e*=1.-cl*.75; float fr=smoothstep(.55,1.,length(p)/uHalf); e+=vec3(.05,.16,.4)*fr*.5; }
 else if(s0<4.5){ c=vec3(.008,.005,.012); vec2 q=p*.02; float w=fbm(q+vec2(fbm(q+3.),fbm(q+7.))*2.2); c+=vec3(.17,.05,.03)*pow(smoothstep(.3,.8,w),2.)*.75; c+=vec3(.05,.025,.12)*pow(smoothstep(.25,.8,fbm(q*1.7+20.)),2.)*.9; float d=length(p); for(int k=1;k<14;k++){ float R=14.+float(k)*19.; e+=vec3(1.,.66,.28)*.2*smoothstep(.26,.06,abs(d-R)); } e+=vec3(1.,.4,.1)*(.6*exp(-d*.09)+.05*exp(-d*.022)); float an=atan(p.y,p.x); e+=vec3(1.,.6,.25)*.12*smoothstep(1.1,0.,abs(d-14.-19.*3.)-5.)*step(.7,vn(vec2(an*60.,d*1.2))); /* 軌道の目盛り・黄道の星座・塵の筋 */ float ring=floor((d-14.)/19.+.5),rd=abs(d-14.-ring*19.); e+=vec3(1.,.7,.35)*.16*smoothstep(1.2,.9,rd)*step(rd,1.2)*smoothstep(.12,.03,abs(fract(an*(9.+ring*6.)*1.9099)-.5)*2.)*step(.5,ring); e+=vec3(.6,.5,1.)*.1*smoothstep(.5,.3,abs(rd-6.5-2.*vn(vec2(an*3.,ring))))*smoothstep(.55,.8,vn(vec2(an*9.,ring*3.))); vec2 zg=floor(p/9.),zf=fract(p/9.)-.5; float zh=h21(zg+2.); vec2 zp=(vec2(h21(zg+4.),h21(zg+6.))-.5)*.6; e+=vec3(.7,.85,1.)*step(.6,zh)*(smoothstep(.05,.0,length(zf-zp))*1.1+.0009/(dot(zf-zp,zf-zp)+.002)*.12); c*=.75+.5*vn(vec2(an*24.,d*.35)); float s=h21(floor(p*2.6)); e+=step(.988,s)*mix(vec3(.6,.75,1.),vec3(1.,.8,.5),h21(floor(p*2.6)+3.))*.7*smoothstep(.4,.0,length(fract(p*2.6)-.5)); }
 else if(s0<5.5){ float d=length(p),a=atan(p.y,p.x); float sp=cos(4.*(a-d*.026)); float arm=smoothstep(-.1,1.,sp+.7*(n2-.5))*smoothstep(uHalf*.95,20.,d); float dust=fbm(p*.09+vec2(sp)); c=vec3(.016,.01,.034); c+=mix(vec3(.11,.09,.3),vec3(.42,.15,.32),smoothstep(.4,.75,n))*arm*(.35+dust)*.62; c+=vec3(.6,.4,.18)*exp(-d*.07)*.42*(.4+1.1*n2)*(.5+.9*n); c*=1.-.6*smoothstep(.52,.72,fbm(p*.07+31.))*arm; /* 星の生まれる赤い雲と、青い泡、腕の間の細い筋 */ vec2 zg=floor(p/15.),zf=(fract(p/15.)-.5)*15.; float zh=h21(zg+2.); vec2 zp=(vec2(h21(zg+4.),h21(zg+6.))-.5)*7.; float zr=length(zf-zp)*(1.+.5*(n3-.5)),zs=1.4+2.2*h21(zg+8.); vec3 zc=mix(vec3(1.,.2,.35),vec3(.25,.6,1.),step(.6,h21(zg+9.))); c+=zc*step(.45,zh)*(smoothstep(.5,.0,abs(zr-zs))*.2+smoothstep(zs,.0,zr)*.1)*(.4+arm); c+=vec3(.16,.1,.3)*pow(1.-abs(vn(vec2(a*9.+d*.05,d*.12))*2.-1.),6.)*.35*(1.-arm); float s=h21(floor(p*3.)); e+=step(.988-arm*.012,s)*mix(vec3(.6,.75,1.),vec3(1.,.8,.5),h21(floor(p*3.)+5.))*.5*smoothstep(.42,.0,length(fract(p*3.)-.5)); }
 else { c=vec3(.007,.005,.014); vec2 q=p*.03+vec2(fbm(p*.02),fbm(p*.02+5.))*1.4; float r=1.-abs(fbm(q)*2.-1.); r=pow(r,7.); c+=mix(vec3(.2,.07,.36),vec3(.5,.28,.12),n2)*r*.55; /* 細い糸・はじまりの音の輪・小さな渦 */ float r2=pow(1.-abs(fbm(q*2.7+7.)*2.-1.),11.); c+=vec3(.16,.2,.5)*r2*.4; vec2 zg=floor(p/34.),zf=(fract(p/34.)-.5)*34.; float zr=length(zf-(vec2(h21(zg+4.),h21(zg+6.))-.5)*10.); c+=vec3(.3,.2,.45)*.3*smoothstep(.5,.0,abs(zr-7.-5.*h21(zg)))*(.3+n2); vec2 wg=floor(p/7.),wf=(fract(p/7.)-.5)*7.; float wa=atan(wf.y,wf.x)+length(wf)*2.2*(h21(wg+1.)>.5?1.:-1.); c+=mix(vec3(.5,.4,.9),vec3(.9,.6,.4),h21(wg+3.))*step(.72,h21(wg))*smoothstep(2.2,.2,length(wf))*(.25+.75*pow(.5+.5*cos(wa*2.),2.))*.22; float s=h21(floor(p*3.)); e+=step(.991-r*.02,s)*vec3(.95,.85,1.)*.42*smoothstep(.42,.0,length(fract(p*3.)-.5)); /* 星雲: 色の違う大きな雲を重ね、暗い塵で割ります */ vec2 nq=p*.0125+vec2(fbm(p*.011+3.),fbm(p*.011+17.))*2.4; float na=pow(smoothstep(.3,.82,fbm(nq)),1.6),nb=pow(smoothstep(.34,.8,fbm(nq*1.6+23.)),1.8),nc=pow(smoothstep(.42,.8,fbm(nq*2.3+51.)),2.); float du=smoothstep(.44,.66,fbm(p*.05+vec2(n2,n)*1.5+70.)); c+=(vec3(.02,.05,.2)*na+vec3(.13,.02,.14)*nb*nb+vec3(.0,.09,.12)*nc)*(.3+.95*n2)*(1.-.85*du); c+=vec3(.5,.3,.42)*pow(na*nb,2.)*.4*(1.-du);
  /* 遠くの銀河: 傾いた渦を、まばらに置きます */ vec2 gg=floor(p/46.),gf=(fract(p/46.)-.5)*46.-(vec2(h21(gg+14.),h21(gg+16.))-.5)*20.; float gh=h21(gg+12.),ga=gh*37.; gf=mat2(cos(ga),-sin(ga),sin(ga),cos(ga))*gf; gf.y*=1.7+gh*1.6; float gr=length(gf)/(4.+4.5*h21(gg+19.)); float gs=.35+.65*pow(.5+.5*cos(2.*atan(gf.y,gf.x)+gr*7.),1.5); vec3 gc=mix(vec3(.45,.55,1.),vec3(1.,.55,.7),h21(gg+21.)); float go=step(.42,gh); c+=go*(gc*exp(-gr*gr*3.4)*gs*.34+vec3(1.,.86,.66)*exp(-gr*gr*46.)*.8);
  /* 星: 大きさの違う3つの層と、光の筋を持つ明るい星 */ for(int k=0;k<2;k++){ float f=float(k),z=1.5+f*2.3; vec2 sp=p*z+f*31.,si=floor(sp); float h=h21(si+7.); e+=step(.965,h)*mix(vec3(.55,.72,1.),vec3(1.,.82,.6),h21(si+9.))*(.35+1.1*h21(si+11.))*smoothstep(.34,.0,length(fract(sp)-.5)); } vec2 bi=floor(p/13.),bf=(fract(p/13.)-.5)*13.-(vec2(h21(bi+24.),h21(bi+26.))-.5)*8.; float bd=length(bf),bb=step(.66,h21(bi+28.)); vec3 bc=mix(vec3(.6,.78,1.),vec3(1.,.75,.5),h21(bi+29.)); e+=bb*bc*(smoothstep(.34,.0,bd)*1.5+.05/(bd*bd+.12)*smoothstep(3.,.4,bd)+.5*exp(-abs(bf.x)*9.-abs(bf.y)*1.5)+.5*exp(-abs(bf.y)*9.-abs(bf.x)*1.5)); }
 ward(p,n,n2,c,e); vec4 oc=texture2D(uOcc,vUv); c*=1.-.62*clamp(oc.a,0.,1.); e+=oc.rgb*(.25+c*4.); gl_FragColor=vec4(sqrt(clamp(c+e/uAmb*.8,0.,1.)),1.); }`;

const GROUND_FS = `
#define HEAL_IN ${HEAL_IN.toFixed(1)}
varying vec3 vW,vP; uniform sampler2D uBase,uNear,uCut,uCosmos; uniform vec4 uNearW; uniform int uUnder; uniform float uTile; uniform float uHeal,uOil,uWarn,uWide,uHalf,uOut,uVeil,uTime,uArena,uFade,uSpace,uWall,uAmb,uLit,uClip,uMag; uniform vec3 uEdge,uHub,uPat; ${LIGHT} ${NOISE} ${UNDER}
float cutAt(vec2 p){ return texture2D(uCut,p/(2.*uHalf)+.5).r; }
void main(){ vec2 p=vP.xz; vec3 V=normalize(vW-cameraPosition); vec2 rag=(vec2(vn(p*.95),vn(p*.95+31.))-.5)*1.5+(vec2(vn(p*3.1+3.),vn(p*3.1+17.))-.5)*.55; vec2 q=p+rag;
 vec2 uv=q/(2.*uHalf)+.5; vec2 cb=abs(uv-.5); float has=step(max(cb.x,cb.y),.5); vec4 k=texture2D(uCut,uv)*has; float inC=smoothstep(.46,.54,k.r); float age=max(uTime-k.g/max(k.r,.02),0.); float hot=exp(-age*1.25); /* 時間がたつと、跡は端からふさがります */ float shut=smoothstep(uHeal,uHeal+HEAL_IN,age); inC=smoothstep(.46,.54,k.r-shut*(.4+.8*vn(p*.35)));
 /* 虚空ノ龍の第2の姿の舞台では、割れた下も、何もない黒い虚空です */ int U=uHub.z>.5?6:uUnder; float sp=uSpace,wl=uWall; /* 虚空ノ龍と戦う間は、地面の星の模様も、少しずつ小さくなります */ vec2 pb=p*uPat.z+uPat.xy; vec3 b=texture2D(uBase,vec2(pb.x,-pb.y)/(2.*uTile)+.5).rgb; if(uNearW.z>0.){ vec2 nd=abs(p-uNearW.xy); b=mix(b,texture2D(uNear,vec2(p.x,-p.y)/uNearW.w).rgb,smoothstep(uNearW.z,uNearW.z-30.,max(nd.x,nd.y))); } b*=b; float near=clamp(1.5-length(fwidth(p))*7.,0.,1.); float det=.8+.4*vn(p*5.3); det*=1.+near*(.34*(vn(p*14.)-.5)+.22*(vn(p*31.)-.5));
 if(U==2){ float sea=smoothstep(.0,.05,b.b-b.r); vec2 w=p*vec2(.55,1.25)+vec2(uTime*.22,sin(uTime*.2+p.x*.05)); b+=vec3(.09,.15,.18)*sea*pow(vn(w+vn(w*.6)*1.8),6.)*1.5; }
 vec3 lm=lightAt(vW.xz); lm=min(lm,vec3(1.6)); vec3 col=b*det*uAmb+b*lm*uLit+lm*.012;
 if(uOil>.5){ /* 夢幻大蛇の場所: 暗い水鏡に、虹の膜がゆっくり流れます */ vec2 oq=p*.014+vec2(uTime*.012,-uTime*.008); float ow=fbm(oq+fbm(oq*1.7+uTime*.02)*1.6); vec3 ir=.5+.5*cos(6.2832*(ow*2.6+length(p)*.004-uTime*.03+vec3(0.,.33,.67))); float ol=pow(smoothstep(.3,.75,fbm(oq*2.3+4.)),2.); float rp=.5+.5*sin(length(p)*.42-uTime*1.3+ow*9.); col=col*.5+ir*(.018+.085*ol)*(.5+.5*rp)*(.7+lm*.4); }
 if(uUnder==6&&uOil<.5){ /* 果て: 地面の下に、遠い星が何層も見えます。視点が動くと、深い層ほど遅れて動きます */ vec2 dw=V.xz/max(-V.y,.12); for(int i=0;i<3;i++){ float f=float(i); vec2 s=(p+dw*(9.+f*15.))*(.62-f*.14)+f*17.,si=floor(s); float h=h21(si+f*5.); vec2 o=fract(s)-.5-(vec2(h21(si+2.),h21(si+6.))-.5)*.6; float tw=.7+.3*sin(uTime*(1.+h*3.)+h*90.); col+=step(.74,h)*mix(vec3(.5,.7,1.),vec3(1.,.72,.75),h21(si+8.))*tw*(.5-f*.11)*smoothstep(.13,.0,length(o)); } vec2 a=(p+dw*34.)*.013; float m=fbm(a+vec2(uTime*.004,3.)); col+=(vec3(.05,.03,.16)*smoothstep(.35,.75,m)+vec3(.02,.09,.13)*smoothstep(.45,.8,fbm(a*1.7+9.)))*.55; }
 float d=length(p-uHub.xy); float bar=smoothstep(1.3,0.,abs(d-uArena)); if(uHub.z<.5) col+=uEdge*bar*(.2+.5*smoothstep(26.,4.,distance(vW.xz,uFocus.xz)*.6));
 /* 端の近くでは、内側を指す矢じりの模様が、内側へ流れます */ float rl=uArena-d; if(uHub.z<.5&&rl>0.&&rl<uWide*1.2){ float sg=uWide*.34,ar=atan(p.y,p.x)*uArena/sg; float ch=abs(fract((rl+abs(fract(ar)-.5)*sg*.9)/(sg*.62)-uTime*1.1)-.5); col+=vec3(1.,.34,.2)*smoothstep(.2,.12,ch)*smoothstep(uWide*1.2,uWide*.15,rl)*(.03+uWarn*.62)*smoothstep(uWide*2.4,uWide*.8,distance(vP.xz,uFocus.xz)); } col*=mix(1.,.2,smoothstep(uArena,uArena+16.,d));
 /* 夢幻大蛇の場所は、輪を続けて閉じるため、割れ目の光を弱めます */ vec3 ed=uEdge*(uOil>.5?.16:1.); float g1=texture2D(uCut,uv,2.5).r*has,g2=texture2D(uCut,uv,4.5).r*has; float line=smoothstep(.5,.0,abs(k.r-.5))*(1.-shut); { vec2 t1=texture2D(uCut,uv,2.5).rg,t2=texture2D(uCut,uv,4.5).rg; g1*=1.-smoothstep(uHeal,uHeal+HEAL_IN*.6,uTime-t1.y/max(t1.x,.02)); g2*=1.-smoothstep(uHeal,uHeal+HEAL_IN*.6,uTime-t2.y/max(t2.x,.02)); }
 col+=ed*(smoothstep(.02,.5,g1)*(1.-inC))*(.5+3.4*hot)*.75+ed*g2*(1.-inC)*(.06+.9*hot);
 if(inC>.001){ vec3 dv=V/max(-V.y,.12); vec3 cs=under(U,p,dv.xz,uTime);
  float wall=0.; float wy=0.; for(int i=1;i<=5;i++){ float t=float(i)*.2; vec2 o=q+dv.xz*wl*t; if(cutAt(o)<.5&&wall<.5){wall=1.;wy=t;} } vec3 wc=mix(b*.5+vec3(.03,.02,.03),vec3(.02,.015,.05),wy)*(1.+lm)+uEdge*(1.-wy)*(.12+hot*1.4); wc*=1.-wy*.55; if(uHub.z<.5) cs=mix(cs,wc,wall*(1.-sp*.85)*step(wy,.99)); cs+=ed*hot*.55*(1.-smoothstep(.5,1.,g2))+ed*hot*hot*.2; col=mix(col,cs,inC); }
 col+=ed*line*(.75+2.6*hot)*step(.03,k.r);
 if(uMag>.01){ float m=exp2(floor(log2(max(uMag,1.)))); float nn=fbm(p*.5*m)*.6+fbm(p*2.*m+9.)*.4; col*=mix(1.,.25+1.5*nn*nn*2.,clamp(uMag*.12,0.,1.)); }
 if(uClip>.001){ float rr=d/uArena; if(rr>1.06)discard; col+=uEdge*uClip*(smoothstep(.035,0.,abs(rr-1.0))*1.6+smoothstep(.6,1.,rr)*.16); }
 vec3 fc=fogIt(col,vW); /* 地面の端の切れ目が見えないよう、外へ行くほど霧に溶かします */ fc=mix(fc,uFog,smoothstep(uArena+9.,max(uArena+10.,min(uOut-1.,uArena+uVeil)),max(abs(p.x),abs(p.y)))*step(uClip,.001)); fc=mix(uFog,fc,uFade); /* 虚空ノ龍の第2の姿の舞台は、外側が、何もない黒い虚無です。縁は、ちぎれた形で途切れます */ if(uHub.z>.5) fc*=smoothstep(3.,-9.,d-uArena+(fbm(p*.035)-.5)*46.); gl_FragColor=vec4(fc,1.); }`;

/** 地面の絵の半分の幅がこれより広い世界では、見ている場所のまわりだけを、細かく描き足します。 */
const NEAR_FROM = 600;

/** 1つの世界を描くクラスです。地面・切り抜き・物(同じ形はまとめて描画)を持ちます。 */
export class WorldView {
  /** @param {object} o renderer・共有uniform・宇宙の画像・画質の設定をまとめたもの */
  constructor({ renderer, shared, cosmos, quality }, game) {
    this.renderer = renderer;
    this.game = game;
    /** 世界の番号です。0〜5 は旅の世界、6 は龍戦をする「果て」です。 */
    this.index = game.stage.ground;
    /** 龍戦の世界だけ、削った跡が時間でふさがります。 */
    this.heals = !!game.melee;
    this.scars = [];
    /** あとで舞台が広がる世界の、これまでの切り抜きです。広げたときに、描き直します。 */
    this.kept = [];
    const L = lookAt(game.stage);
    this.look = L;
    const stage = game.stage;
    // 地面の絵と切り抜きは、戦いの舞台の分だけ持ちます。その外は、絵を折り返して続けます
    this.half = game.rim.pen + 16;
    this.wide = game.rim.span + 16;
    /** 端を囲む龍です。 */
    this.rim = new RimView(shared, game.rim);
    // 龍戦の世界は広いため、地面の絵を敷きつめて使います
    this.tile = this.heals ? 166 : this.half;
    this.group = new THREE.Group();
    this.group.add(this.rim.group);
    this.objs = game.objs;
    /** 物が浮かぶかどうかです(0 地面に立つ、1 浮かぶ)。 */
    this.space = this.index >= 3 ? 1 : 0;
    this.u = {
      uTime: shared.uTime,
      uLight: shared.uLight,
      uLightO: shared.uLightO,
      uFog: { value: v3(L.fog) },
      uFocus: shared.uFocus,
      uFogR: shared.uFogR,
      uFade: { value: 1 },
      uEm: { value: L.em || 1 },
      uSky: { value: v3(L.sky) },
      uGrd: { value: v3(L.ground) },
      uMoon: { value: v3(L.moon) },
      uMoonD: { value: new THREE.Vector3(-0.45, 0.75, 0.42).normalize() },
      uFloat: { value: this.space },
      uDwarf: { value: 1 },
    };
    /** 世界の中心です。虚空ノ龍の全身を囲んだあとは、その場所になります。 */
    this.core = { x: 0, z: 0 };
    this._cut();
    this._bake(quality, game);
    const mat = new SafeMaterial({
      vertexShader: 'varying vec3 vW,vP;void main(){vP=position;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: GROUND_FS,
      uniforms: {
        ...this.u,
        uBase: { value: this.base.texture },
        uNear: { value: (this.near?.target || this.base).texture },
        uNearW: { value: this.near?.window || new THREE.Vector4() },
        uCut: { value: this.cut.texture },
        uUnder: { value: this.index },
        uCosmos: { value: cosmos },
        uTile: { value: this.tile },
        uHalf: { value: this.half },
        uOut: { value: this.wide },
        uVeil: { value: this.wide > this.half ? 60 : 1e4 },
        uArena: { value: game.rim.r },
        uHeal: { value: this.heals ? HEAL : 1e6 },
        uOil: { value: stage.look === 7 ? 1 : 0 },
        // 黒い虚無に囲まれた舞台の中心(x・z)と、いまその舞台にいるかどうかです
        uHub: { value: new THREE.Vector3(0, 0, stage.look === 7 ? 1 : 0) },
        // 地面の絵を読む場所の、ずれ(x・z)と、細かさです
        uPat: { value: new THREE.Vector3(0, 0, 1) },
        uWarn: { value: 0 },
        uWide: { value: 34 },
        uSpace: { value: this.space },
        uClip: { value: 0 },
        uMag: { value: 0 },
        uAmb: { value: L.amb },
        uLit: { value: L.lit },
        uWall: { value: this.space ? 1.2 : 4.2 },
        uEdge: { value: new THREE.Vector3(...L.edge) },
      },
    });
    const geo = new THREE.PlaneGeometry(this.wide * 2, this.wide * 2, 24, 24);
    /* 細かく分け、拡大中に奥行きの計算が崩れるのを防ぎます */ geo.rotateX(-Math.PI / 2);
    this.ground = new THREE.Mesh(geo, mat);
    this.ground.frustumCulled = false;
    this.group.add(this.ground);
    this.objMat = new SafeMaterial({ vertexShader: OBJ_VS, fragmentShader: OBJ_FS, uniforms: this.u, side: THREE.DoubleSide });
    this.flying = new Set();
    this.m = new THREE.Matrix4();
    this.q = new THREE.Quaternion();
    this.e = new THREE.Euler();
    this.p = new THREE.Vector3();
    this.s = new THREE.Vector3();
    this._objects(stage);
  }
  /** 切り抜きの跡を描きこむ画像を用意します。広い世界ほど、細かくします。 */
  _cut() {
    const S = this.half > 400 ? 4096 : 2048;
    this.cut?.dispose();
    this.cut = new THREE.WebGLRenderTarget(S, S, {
      type: THREE.HalfFloatType,
      format: THREE.RGFormat,
      depthBuffer: false,
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
      samples: this.half > 400 ? 0 : 4,
    });
    this.cutScene = new THREE.Scene();
    this.cutCam = new THREE.OrthographicCamera(-this.half, this.half, this.half, -this.half, -10, 10);
    this.cutMat = new SafeMaterial({
      vertexShader: 'void main(){gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
      fragmentShader: 'uniform float uT,uOn;void main(){gl_FragColor=vec4(uOn,uT*uOn,0.,1.);}',
      uniforms: { uT: { value: 0 }, uOn: { value: 1 } },
      side: THREE.DoubleSide,
      depthTest: false,
    });
    this.cutMesh = new THREE.Mesh(new THREE.BufferGeometry(), this.cutMat);
    this.cutMesh.frustumCulled = false;
    this.cutScene.add(this.cutMesh);
    this.cutQ = [];
    const r = this.renderer,
      t = r.getRenderTarget();
    r.setRenderTarget(this.cut);
    r.setClearColor(0, 0);
    r.clear();
    r.setRenderTarget(t);
  }
  /** 虚空ノ龍が端を遠くへ広げたとき、切り抜きの跡を、広い舞台の分まで持てるようにします。それまでの跡は、そのまま残します。 */
  spread() {
    const cuts = this.kept;
    this.half = this.wide;
    this._cut();
    this.cutQ = [...cuts];
    const u = this.ground.material.uniforms;
    u.uCut.value = this.cut.texture;
    u.uHalf.value = this.half;
    // 巨大な体が貫いた跡で、地面が無くならないように、跡は短い時間でふさがります
    u.uHeal.value = MEND;
  }
  /** 地面の絵を、最初に1度だけ描いておきます。物の足元の影と、灯りのにじみも入れます。 */
  _bake(quality, game) {
    const S = quality.bake,
      r = this.renderer,
      old = r.getRenderTarget(),
      isl = Array.from({ length: ISLES }, (_, i) => new THREE.Vector3(...(game.isles[i] || [0, 0, 0])));
    const painter = new GroundPainter(r, this.heals ? [] : game.objs, game.stage.types, this.space, {
      uS: { value: this.index },
      uAmb: { value: this.look.amb },
      uIsles: { value: isl },
      uNI: { value: game.isles.length },
      ...this._wards(game.wards),
    });
    this.base = new THREE.WebGLRenderTarget(S, S, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    this.base.texture.anisotropy = quality.aniso;
    this.base.texture.wrapS = this.base.texture.wrapT = THREE.MirroredRepeatWrapping;
    painter.paint(this.base, 0, 0, this.tile, 1024);
    // とても広い世界では、1枚の絵では粗くなるため、見ている場所のまわりだけを、細かく描き足します
    if (this.tile > NEAR_FROM) this.near = new NearGround(r, painter, quality);
    else painter.dispose();
    r.setRenderTarget(old);
  }
  /** 地区の配置を、地面の絵のシェーダーに渡す形にします。@param {import('../sim/wards.js').WardMap} [w] 地区の配置 @returns {object} uniform の一覧 */
  _wards(w) {
    const at = (i) => w?.seeds[i] || [0, 0, 0],
      list = (fn) => ({ value: Array.from({ length: WARD_MAX }, (_, i) => fn(at(i), w?.wards[at(i)[2]])) });
    return {
      uNW: { value: w?.seeds.length || 0 },
      uWS: list((s) => new THREE.Vector3(s[0], s[1], 0)),
      uWT: list((s, q) => new THREE.Vector4(...(q?.tint || [1, 1, 1]), 1)),
      uWP: list((s, q) => new THREE.Vector2(q?.pat || 0, q?.amp || 0)),
    };
  }
  /** 物の種類ごとに、まとめ描き用のメッシュを作ります。全部の物の姿を mats・attr に持ち、見える物だけを、毎回つめて描きます。 */
  _objects(stage) {
    const lists = stage.types.map(() => []);
    for (const o of this.objs) lists[o.ti].push(o);
    const shapes = {};
    this.meshes = stage.types.map((t, ti) => {
      // 同じ形は、作り直さずに使い回します
      if (!shapes[t.m]) {
        const b = new Builder();
        b.seed = 77 + ti * 13;
        MODELS[t.m](b);
        shapes[t.m] = b.done();
      }
      const geo = shapes[t.m].clone(),
        list = lists[ti],
        n = Math.max(1, list.length),
        im = new THREE.InstancedMesh(geo, this.objMat, n);
      im.count = 0;
      im.frustumCulled = false;
      im.list = list;
      im.mats = new Float32Array(n * 16);
      im.attr = new Float32Array(n * 4);
      list.forEach((o, i) => {
        o.vi = i;
        o.seed = (Math.sin(o.x * 12.9 + o.z * 78.2) * 43758.5) % 1;
        if (o.seed < 0) o.seed += 1;
        this._stand(im, o);
      });
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute('iA', new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage));
      this.group.add(im);
      return im;
    });
    this.seen = null;
  }
  /** 物を、置かれたままの姿にします。@param {object} im まとめ描きのメッシュ @param {object} o 物 */
  _stand(im, o) {
    this.p.set(o.x, 0, o.z);
    this.q.setFromEuler(this.e.set(0, -o.rot, 0));
    this.s.setScalar(o.sc);
    this.m.compose(this.p, this.q, this.s).toArray(im.mats, o.vi * 16);
    im.attr.set([0, o.seed, 0, 0], o.vi * 4);
    // セーブから再開した世界では、喰われた物を、はじめから隠します
    o.hide = !!o.st;
  }
  /** 喰われた物を、元の姿に戻します。@param {object[]} list 物の一覧 */
  revive(list) {
    for (const o of list) {
      this.flying.delete(o);
      this._stand(this.meshes[o.ti], o);
      // 見えない所で戻った物は、次に見える範囲が動いたときに選び直します
      const S = this.seen;
      if (S && Math.abs(o.x - this.group.position.x - S.x) < S.r + 24 && Math.abs(o.z - this.group.position.z - S.z) < S.r + 24) this.seen = null;
    }
  }
  /**
   * 見える範囲の物だけを選び、描く分をつめ直します。範囲がとても広いときは、小さな物を間引きます。
   * @param {{x:number,z:number,r:number,skip?:(o:object)=>boolean}} see 見える範囲(円)。skip は、ムービーでカメラの前をふさぐ物を除くための関数です
   */
  cull(see) {
    see = { ...see, x: see.x - this.group.position.x, z: see.z - this.group.position.z };
    const S = this.seen,
      pad = 9;
    if (S && !this.flying.size && Math.hypot(S.x - see.x, S.z - see.z) + see.r < S.r + pad && see.r > S.r * 0.7) return;
    this.seen = { ...see };
    const R = see.r + pad * 1.6,
      thin = see.r > 260,
      cut = see.r > 700 ? 0.25 : 0.45;
    for (const im of this.meshes) {
      const M = im.instanceMatrix.array,
        a = im.geometry.attributes.iA,
        A = a.array,
        L = im.list;
      let k = 0;
      for (let i = 0; i < L.length; i++) {
        const o = L[i];
        if (o.hide || see.skip?.(o) || (!o.st && (Math.abs(o.x - see.x) > R || Math.abs(o.z - see.z) > R || (thin && o.tier === 1 && o.seed > cut)))) continue;
        for (let q = 0; q < 16; q++) M[k * 16 + q] = im.mats[i * 16 + q];
        for (let q = 0; q < 4; q++) A[k * 4 + q] = im.attr[i * 4 + q];
        k++;
      }
      im.count = k;
      if (!k) continue;
      for (const [at, n] of [
        [im.instanceMatrix, k * 16],
        [a, k * 4],
      ]) {
        at.clearUpdateRanges();
        at.addUpdateRange(0, n);
        at.needsUpdate = true;
      }
    }
  }
  /**
   * 地面を切り抜きます。
   * @param {number[]} poly 多角形 @param {number} k 広げる倍率 @param {number} t 時刻
   */
  addCut(poly, k, t) {
    const c = { poly, k, t, on: 1 };
    this.cutQ.push(c);
    if (this.wide > this.half) this.kept.push(c);
    if (!this.heals) return;
    let x = 0,
      z = 0;
    const n = poly.length / 2;
    for (let i = 0; i < poly.length; i += 2) {
      x += poly[i] / n;
      z += poly[i + 1] / n;
    }
    let r = 0;
    for (let i = 0; i < poly.length; i += 2) r = Math.max(r, Math.hypot(poly[i] - x, poly[i + 1] - z) * k);
    this.scars.push({ ...c, on: 0, x, z, r });
  }
  /**
   * ふさがり終えた跡を、切り抜きの画像から消します。見た目は、シェーダーが先にふさいでいます。
   * 消した場所に、まだ新しい跡が重なっていれば、描き直します。@param {number} time 時刻
   */
  _heal(time) {
    // 切り抜きの画像は時刻を粗く持つため、少し待ってから消します
    const old = (c) => c.t + HEAL + HEAL_IN + 2 <= time;
    if (!old(this.scars[0])) return;
    const gone = this.scars.filter(old);
    this.scars = this.scars.filter((c) => !old(c));
    this.cutQ.push(...gone);
    for (const c of this.scars) if (gone.some((q) => Math.hypot(q.x - c.x, q.z - c.z) < q.r + c.r)) this.cutQ.push({ ...c, on: 1 });
  }
  /** たまった切り抜きを、まとめて描きこみます。 */
  _flushCuts() {
    if (!this.cutQ.length) return;
    const r = this.renderer,
      old = r.getRenderTarget(),
      ac = r.autoClear;
    r.autoClear = false;
    r.setRenderTarget(this.cut);
    for (const { poly, k, t, on } of this.cutQ) {
      let cx = 0,
        cz = 0;
      const n = poly.length / 2;
      for (let i = 0; i < poly.length; i += 2) {
        cx += poly[i] / n;
        cz += poly[i + 1] / n;
      }
      const v = [];
      for (let i = 0; i < poly.length; i += 2) v.push(new THREE.Vector2(cx + (poly[i] - cx) * k, cz + (poly[i + 1] - cz) * k));
      const tri = THREE.ShapeUtils.triangulateShape(v, []);
      const P = new Float32Array(tri.length * 9);
      tri.forEach((f, i) => f.forEach((j, q) => P.set([v[j].x, v[j].y, 0], i * 9 + q * 3)));
      this.cutMesh.geometry.dispose();
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(P, 3));
      this.cutMesh.geometry = g;
      this.cutMat.uniforms.uT.value = t;
      this.cutMat.uniforms.uOn.value = on;
      if (tri.length) r.render(this.cutScene, this.cutCam);
    }
    this.cutQ.length = 0;
    r.setRenderTarget(old);
    r.autoClear = ac;
  }
  /**
   * 物の動き(ひび割れの震え・喰われて飛ぶ様子)を進めます。
   * @param {number} dt 秒 @param {{x:number,z:number,g:number}} head 頭の位置 @param {number} time 時刻 @param {{x:number,z:number,r:number}} see 見える範囲
   */
  update(dt, head, time, see) {
    if (this.scars.length) this._heal(time);
    this._flushCuts();
    this.near?.follow(see.x, see.z);
    for (const o of this.game.objs === this.objs ? this.game.dyn : []) {
      // 広い世界の遠くで消える物は、飛ぶ様子を見せずに、その場で消します
      if ((this.near || o.wild) && o.dark && Math.hypot(o.x - see.x, o.z - see.z) > see.r + 60) o.hide = true;
      else this.flying.add(o);
    }
    if (this.game.objs === this.objs) this.game.dyn.length = 0;
    for (const o of this.flying) {
      const im = this.meshes[o.ti],
        A = im.attr,
        at = o.vi * 4;
      if (!o.st) {
        o.shake = Math.max(0, (o.shake || 0) - dt * 1.4);
        const dmg = 1 - o.hp / o.max;
        A[at] = Math.max(o.shake, dmg * 0.22);
        if (o.shake <= 0) this.flying.delete(o);
        this.p.set(o.x, 0, o.z);
        this.q.setFromEuler(this.e.set(dmg * 0.13 * Math.sin(o.seed * 40), -o.rot, dmg * 0.13 * Math.cos(o.seed * 40)));
        this.s.setScalar(o.sc);
        this.m.compose(this.p, this.q, this.s).toArray(im.mats, o.vi * 16);
        this.seen = null;
        continue;
      }
      o.ft += dt;
      const t = o.ft / o.fd;
      if (t >= 1) {
        o.hide = true;
        this.seen = null;
        this.flying.delete(o);
        continue;
      }
      const u = Math.max(0, t),
        lift = Math.min(1, u * 2.6),
        pull = u < 0.32 ? 0 : Math.pow((u - 0.32) / 0.68, 2.4),
        tx = o.toCenter ? this.core.x : o.dark ? o.cx : head.x,
        tz = o.toCenter ? this.core.z : o.dark ? o.cz : head.z,
        sw = u * u * 4.2 * (o.direct ? 0 : 1),
        dx = o.x - o.cx,
        dz = o.z - o.cz,
        c = Math.cos(sw),
        s = Math.sin(sw),
        r = 1 - u * 0.42;
      const x = o.cx + (dx * c - dz * s) * r,
        z = o.cz + (dx * s + dz * c) * r,
        h = (1 - (1 - lift) ** 2) * (2.2 + o.seed * 4.2 + o.tier * 0.8) * head.g;
      this.p.set(x + (tx - x) * pull, o.direct ? 1 : h + (2.4 * head.g - h) * pull, z + (tz - z) * pull);
      const w = u * (3 + o.seed * 5);
      this.q.setFromEuler(this.e.set(w * (o.seed - 0.5) * 2.4, -o.rot + w, w * (0.5 - o.seed) * 2));
      this.s.setScalar(o.sc * (1 - pull * 0.88) * (1 + 0.12 * Math.sin(lift * Math.PI)));
      this.m.compose(this.p, this.q, this.s).toArray(im.mats, o.vi * 16);
      A[at] = 0;
      A[at + 2] = Math.min(1, u * 1.1 + 0.16) * (o.dark ? 0 : 1);
    }
    this.cull(see);
  }
  /** 使い終わった資源を解放します。 */
  dispose() {
    this.group.removeFromParent();
    this.rim.dispose();
    this.cut.dispose();
    this.base.dispose();
    this.near?.dispose();
    this.ground.geometry.dispose();
    this.ground.material.dispose();
    this.objMat.dispose();
    for (const m of this.meshes) {
      m.geometry.dispose();
      m.dispose();
    }
    this.cutMesh.geometry.dispose();
    this.cutMat.dispose();
  }
}
