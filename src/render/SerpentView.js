import * as THREE from 'three';
import { SafeMaterial } from './SafeMaterial.js';
import { Builder } from './Models.js';
import { DragonHead } from './DragonHead.js';
import { LIGHT, NOISE } from './glsl.js';

const N0 = 168,
  M = 16;
/** たてがみの房の数と、1房の点の数です。 */
const MANE = 13,
  MP = 11;
/**
 * 漆と金工の質感です。lit は、空・灯り・地平の照り返しを重ねた、つやのある光り方を返します。
 * 金の縁取り(GOLD)と、見る角度で色が変わる螺鈿(film)は、体・頭・鰭で共通に使います。
 */
const LACQUER = `
const vec3 GOLD=vec3(1.,.7,.3);
vec3 shine(vec3 R){ vec3 L=normalize(vec3(-.45,.75,.42)); float k=max(dot(R,L),0.),y=(R.y-.22)*7.; return vec3(.015,.02,.045)+vec3(.05,.07,.15)*smoothstep(.2,1.,R.y)+vec3(1.,.72,.4)*exp(-y*y)*.34+vec3(1.2,1.,.8)*pow(k,20.)*.6+vec3(1.3,1.15,.95)*pow(k,110.); }
vec3 film(float x){ return .5+.5*cos(6.2831853*(vec3(.0,.33,.67)+x)); }`;
export const BODY_FS = `
varying vec3 vN,vW,vT; varying vec2 vU; uniform vec3 uBody,uGlow,uSky; uniform vec3 uFin; uniform float uTime,uHurt,uDark,uPulse,uFire,uGold,uGrand,uDusk; ${LIGHT} ${NOISE} ${LACQUER}
void main(){ vec3 N=normalize(vN),V=normalize(cameraPosition-vW); if(dot(N,V)<0.)N=-N;
 /* 鱗: 頭側の鱗が、尾側の鱗に重なります。k はその画素の鱗の中の位置、e は縁までの近さです */
 vec2 g=vec2(vU.x*1.62,vU.y*18.); float row=floor(g.x)-1.; vec2 id=vec2(row,floor(g.y+.5*mod(row,2.))); vec2 k=vec2(g.x-row,fract(g.y+.5*mod(row,2.))-.5); float e=length(vec2(max(k.x-.92,0.)/.62,k.y/.53)); float ao=1.;
 if(e>1.){ ao=smoothstep(.0,.42,e-1.)*.75+.25; row+=1.; id=vec2(row,floor(g.y+.5*mod(row,2.))); k=vec2(g.x-row,fract(g.y+.5*mod(row,2.))-.5); e=length(vec2(max(k.x-.92,0.)/.62,k.y/.53)); }
 float h=h21(id); float rim=smoothstep(.8,.9,e),in1=1.-rim;
 vec3 T=normalize(vT-N*dot(vT,N)); vec3 B=cross(T,N);
 float far=clamp(length(fwidth(g))*1.1-.25,0.,1.); vec3 n2=normalize(N+(T*(k.x-.7)*.42+B*k.y*.8)*(1.-far));
 float ndv=max(dot(N,V),0.),fr=pow(1.-ndv,2.6); vec3 L=normalize(vec3(-.45,.75,.42)); float nd=max(dot(n2,L),0.); vec3 env=shine(reflect(-V,n2)),envN=shine(reflect(-V,N));
 float vein=smoothstep(.35,.0,abs(fract(k.y*7.+.5)-.5))*smoothstep(1.25,.5,k.x)*(1.-far);
 vec3 bd=mix(uBody*uBody,uBody,.45)*(.8+.28*h); vec3 c=bd*(.07+.5*nd*nd)*(.45+.55*smoothstep(.0,1.3,k.x))*(1.-.16*vein)+env*mix(uBody,vec3(1.),.1+fr*.4)*.8;
 float ir=uGrand>1.5?.62:uGrand>.5?.34:.13; c+=film(ndv*1.25+h*.35+vU.x*.018)*(uBody*.6+.12)*ir*(.35+env*.9)*in1;
 /* 金の縁取りと、背すじの金の板 */
 vec3 gold=mix(GOLD,uFin,.22); vec3 gl=gold*(.1+env*1.1+nd*.3); c=mix(c,gl,rim*(uGrand>.5?.95:.78)*(1.-far*.55)); float top=min(vU.y,1.-vU.y); float rid=smoothstep(.05,.036,top); float pl=fract(vU.x*.62); float pe=smoothstep(.5,.4,abs(pl-.5))*smoothstep(.05,.04,top); vec3 rc=mix(uFin*(.22+.5*nd)+envN*uFin*.8,gold*(.25+envN*1.25),1.-pe*.72); c=mix(c,rc,rid);
 c*=mix(ao,1.,far); float belly=smoothstep(.1,-.55,N.y); vec3 bl=mix(uBody,GOLD,.5)*(.08+.3*step(.12,fract(vU.x*1.4))); c=mix(c,bl,belly*.65);
 c+=uGlow*fr*.34; c+=uGlow*(1.-ao)*(.12+.12*sin(uTime*2.4-vU.x*.33));
 float pu=(vU.x-uPulse)*.16; pu=exp(-pu*pu); c+=uGlow*pu*1.9; c+=uFire*mix(uGlow,vec3(1.,.36,.08),uGold)*(.3+.8*vn(vec2(vU.x*.8-uTime*7.,vU.y*9.)));
 c=mix(c,(uBody*(.2+.35*nd)+env*uBody*.6)*(.6+.4*in1)+uGlow*(fr*1.5+rim*.9*(.6+.4*sin(uTime*3.-vU.x*.4))),uDark);
 if(uGrand>.5){ float bd2=smoothstep(.55,1.,sin(vU.x*.32-uTime*2.2+N.y*1.5)); c=mix(c,c*.6+uFin*.4+uGlow*.3,bd2*.5*(1.-belly)*in1); c+=(uGlow+.5)*step(.92,h)*pow(max(0.,sin(uTime*3.+h*170.)),12.)*in1*1.5; }
 if(uGrand>1.5){ /* 2色目のアナザーカラー: 金箔のかけらと、体を巡る文様 */ float lf=h21(floor(vec2(vU.x*4.,vU.y*34.))); c+=GOLD*step(.955,lf)*(.35+env*1.6); float wv=abs(fract(vU.y*3.+.16*sin(vU.x*.55-uTime*1.6)+vU.x*.05)-.5); c+=uGlow*smoothstep(.045,.0,wv)*(.55+.45*sin(vU.x*.5-uTime*3.))*.9; }
 /* 逆光: 体は暗く沈み、鱗の縁だけが光を拾います */ c=mix(c,uBody*uBody*(.05+.07*h)+mix(GOLD,uFin,.3)*rim*.3,uDusk);
 c+=uHurt*vec3(1.,.15,.3)*1.3; gl_FragColor=vec4(c,1.); }`;
const FIN_VS = `attribute vec4 iA; varying vec2 vU; varying float vK; varying vec3 vW; uniform float uTime; void main(){ vU=uv; vK=iA.x; vec3 p=position; float w=p.y*p.y; p.x-=w*(.36+.15*sin(uTime*5.-iA.y*.5)); p.z+=w*.26*sin(uTime*6.5-iA.y*.62+iA.z)+.05*sin(p.y*9.-uTime*7.+iA.y)*p.y; vec4 q=modelMatrix*instanceMatrix*vec4(p,1.); vW=q.xyz; gl_Position=projectionMatrix*viewMatrix*q; }`;
export const FIN_FS = `varying vec2 vU; varying float vK; varying vec3 vW; uniform vec3 uFin,uGlow; uniform float uHurt,uDark,uGrand,uTime; ${LACQUER} void main(){ float x=vU.x-.5,y=vU.y; float ray=.5+.5*cos(x*34.*(1.-.45*y)); vec3 c=mix(uFin*uFin*.22,uFin*.8,pow(y,1.1))*(.45+.6*ray); c+=uGlow*pow(max(0.,1.-abs(x)*6.),2.)*.12*(1.-y*.6); float ed=smoothstep(.36,.47,abs(x)); vec3 gold=mix(GOLD,uFin,.3)*(.16+.7*y*y); c=mix(c,gold,ed*(.6+.25*min(uGrand,1.))); c+=film(y*.9+x*.6+uTime*.05)*.14*min(uGrand,1.5)*y; c=mix(c,uGlow*(.25+y),uDark*.8); c+=min(uGrand,1.)*uGlow*pow(y,3.)*(.5+.3*sin(uTime*4.+vW.x*.3+vW.z*.3)); gl_FragColor=vec4(c+uHurt*vec3(.8,.1,.2),1.); }`;
/** 頭と手足の頂点の計算です。端を囲む龍(RimView)も使います。 */
export const HEAD_VS =
  'attribute vec3 color;attribute float aE,aJ;uniform float uJaw;varying vec3 vC,vN,vW,vL;varying float vE;void main(){vC=color;vL=position;vE=aE;vec3 p=position,n=normal;if(uJaw>0.&&aJ>.5){float s=sin(-uJaw),c=cos(uJaw);mat2 R=mat2(c,s,-s,c);p.xy=vec2(-.75,-.45)+R*(p.xy-vec2(-.75,-.45));n.xy=R*n.xy;}vN=mat3(modelMatrix)*n;vec4 w=modelMatrix*vec4(p,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}';
export const HEAD_FS = `varying vec3 vC,vN,vW,vL; varying float vE; uniform vec3 uGlow,uFin; uniform float uHurt,uDark,uGrand; ${LIGHT} ${LACQUER} void main(){ vec3 N=normalize(vN),V=normalize(cameraPosition-vW),L=normalize(vec3(-.45,.75,.42)); float nd=max(dot(N,L),0.),ndv=max(dot(N,V),0.),fr=pow(1.-ndv,2.6); vec3 env=shine(reflect(-V,N)); vec3 c;
 /* vE が 0.1〜0.16 の部分は、金工(角・牙・縁の飾り)です */
 if(vE>.1&&vE<.16){ float sg=.72+.28*smoothstep(.0,.3,abs(fract(vL.x*2.1+vL.y*2.6)-.5)); c=vC*(.07+.36*nd)*sg+env*mix(vC,GOLD,.45)*1.25; }
 else { vec2 q=vec2(vL.x*6.5,atan(vL.z,vL.y+.1)*5.); q.x+=.5*mod(floor(q.y),2.); float d=length((fract(q)-.5)*vec2(1.,1.06)+vec2(.12,0.)); float rm=smoothstep(.4,.48,d); vec3 sk=vC*(.05+.48*nd*nd)+env*mix(vC,vec3(1.),.1+.4*fr)*.8; sk+=film(ndv*1.2+vL.x*.1)*vC*(uGrand>1.5?.5:uGrand>.5?.28:.1); c=vE>.05?vC*(.3+.6*nd)+env*vC*.5:mix(sk,mix(GOLD,uFin,.2)*(.07+env+nd*.22),rm*.45*smoothstep(1.7,.9,vL.x)); }
 c+=uGlow*fr*.25+vC*max(vE-.16,0.); c=mix(c,vC*(.2+.35*nd)+env*vC*.6+uGlow*(fr*1.4+vE*.7),uDark); gl_FragColor=vec4(c+uHurt*vec3(1.,.15,.3),1.); }`;
const MANE_FS = `varying vec2 vU; uniform vec3 uFin,uGlow,uBody; uniform float uDark,uGrand,uTime,uHurt; ${LACQUER} void main(){ float x=abs(vU.x-.5)*2.,y=vU.y; vec3 c=mix(uFin*uFin*.25,uFin*.85,smoothstep(0.,.9,y))*(.4+.65*(.5+.5*cos(vU.x*30.))); c=mix(c,GOLD*(.14+.75*y*y),smoothstep(.62,.9,x)*.7); c+=uGlow*.22*y*y*(.7+.3*sin(uTime*5.-y*8.)); c+=film(y+uTime*.08)*.16*min(uGrand,1.5); c=mix(c,uGlow*(.3+y),uDark*.8); gl_FragColor=vec4(c+uHurt*vec3(.8,.1,.2),1.); }`;
/** 龍の画素に、印の値(uMask)を書くようにします。刻止めの間、自分の龍だけに色を残すために、仕上げの描画(Post)が読みます。@param {string} fs 画素の計算 @returns {string} */
const mark = (fs) => 'uniform float uMask;' + fs.replace(/,1\.\);\s*}\s*$/, ',uMask);}');
/** 2色目のアナザーカラーだけがまとう、体のまわりの炎のような光です。 */
const AURA_FS = `varying vec3 vN,vW; varying vec2 vU; uniform vec3 uGlow,uFin; uniform float uTime,uDark; ${NOISE} void main(){ vec3 V=normalize(cameraPosition-vW); float ed=pow(1.-abs(dot(normalize(vN),V)),1.4); float n=vn(vec2(vU.x*.55-uTime*3.4,vU.y*9.))*vn(vec2(vU.x*1.3-uTime*5.,vU.y*17.+4.)); vec3 c=mix(uGlow,uFin*1.3,vn(vec2(vU.x*.12-uTime*.6,2.)))*ed*n*1.5*smoothstep(1.,.7,ed)*(1.-uDark); gl_FragColor=vec4(c,1.); }`;

/** 炎の形をした鰭の形を作ります。 */
export function finGeo() {
  const s = 10,
    P = [],
    U = [],
    I = [];
  for (let i = 0; i <= s; i++) {
    const t = i / s,
      w = 0.55 * Math.pow(1 - t, 0.7) * (1 - 0.3 * Math.sin(t * 11)) + 0.012;
    for (const q of [-1, 1]) {
      P.push(q * w + t * t * -0.35, t, 0);
      U.push(q * 0.5 + 0.5, t);
    }
    if (i < s) {
      const a = i * 2;
      I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  g.setIndex(I);
  return g;
}
/** 小さな手足を作ります。 */
function legGeo(body) {
  const b = new Builder(),
    lt = new THREE.Color(body).lerp(new THREE.Color(0xffe2a0), 0.5).getHex();
  b.cyl(0.42, 0.24, 1.3, 0, 0, 0, body, 0, 10, { rz: 1.9, x: -0.2, y: -0.2 });
  b.cyl(0.25, 0.17, 1.15, 0, 0, 0, body, 0, 10, { rz: 0.7, x: -0.5, y: -0.95 });
  b.ball(0.27, -0.72, -0.5, 0, body, 0, 2).ball(0.25, -0.12, -1.4, 0, body, 0, 2, { sx: 1.2, sy: 0.7 });
  b.add(new THREE.TorusGeometry(0.22, 0.05, 5, 12), 0xffc865, 0.13, {
    x: -0.28,
    y: -1.2,
    z: 0,
    rx: 1.5708,
    ry: 0.7,
  });
  // ひじから後ろへなびく房です
  for (let i = -1; i < 2; i++)
    b.add(new THREE.ConeGeometry(0.13, 1.3, 4), lt, 0.13, {
      x: -1.25,
      y: -0.35 + i * 0.12,
      z: i * 0.14,
      rz: 1.35 + i * 0.2,
      sz: 0.4,
    });
  for (const [z, a, l] of [
    [-0.3, 0.5, 0.62],
    [-0.1, 0.15, 0.75],
    [0.12, -0.15, 0.75],
    [0.32, -0.5, 0.62],
  ]) {
    b.add(new THREE.CapsuleGeometry(0.085, l * 0.5, 2, 6), body, 0, {
      x: 0.16,
      y: -1.45,
      z,
      rz: 1.35,
      ry: a,
    });
    b.add(new THREE.ConeGeometry(0.07, 0.5, 6), 0xfff0cf, 0.13, {
      x: 0.16 + l * 0.75,
      y: -1.56,
      z: z - Math.sin(a) * l * 0.6,
      rz: -1.9,
      ry: a,
    });
  }
  return b.done();
}

/** 体の色の、明るさの下限です。これより暗いと、夜の地面の上で、龍が黒いかたまりに見えます。 */
const BODY_MIN = 0.36;
/**
 * 暗すぎる体の色を、色味を変えずに明るくします。
 * @param {number} hex 体の色 @returns {number} 明るさが BODY_MIN 以上の色
 */
export function litBody(hex) {
  const c = new THREE.Color(hex),
    h = c.getHSL({ h: 0, s: 0, l: 0 }, THREE.SRGBColorSpace);
  return h.l >= BODY_MIN ? hex : c.setHSL(h.h, Math.max(h.s, 0.3), BODY_MIN, THREE.SRGBColorSpace).getHex();
}

/** 体が地面にもぐるまでの長さ(体に沿った割合)と、沈みきる深さ(大きさ1あたり)です。鰭の先まで隠れる深さにします。 */
const DIVE = { over: 0.1, deep: 9 };

/** 自分の龍と、敵の龍を描くクラスです。体は毎フレーム、道筋に沿って作り直します。 */
export class SerpentView {
  /** @param {object} shared 共有uniform @param {{body:number,fin:number,glow:number[],dark?:number,grand?:boolean,rare?:boolean}} col 色。grand は、鱗のきらめきと流れる帯を、rare は、さらに金箔と光の衣を足すかどうかです @param {number} [cap] 体の節の上限です。とても長くなる龍だけ、大きくします @param {number} [sides] 体の輪切りの角の数です */
  constructor(shared, col, cap = N0, sides = M) {
    /** 体の輪切りの角の数です。画面を埋めるほど大きい体は、数を増やして、丸く見せます。 */
    this.sides = sides;
    const N = cap;
    /** 節の上限と、今使っている節の数です。 */
    this.cap = cap;
    this.n = N0;
    /** 体の太さを決める長さの倍率です。1より大きいと、体の先が細くならず、見えない先へ続いているように見えます。 */
    this.reach = 1;
    /** 体が地面にもぐりはじめる場所です(体に沿った割合)。1 なら、尾の先まで見せます。 */
    this.root = 1;
    /** 鰭の大きさの倍率です。 */
    this.fin = 1;
    /** 節の粗さです。1より大きいと、節を減らします。 */
    this.coarse = 1;
    this.group = new THREE.Group();
    this.pts = new Float32Array(N * 2);
    this.C = new Float32Array(N * 3);
    this.hist = 0;
    const G = new THREE.Vector3(...col.glow),
      body = litBody(col.body);
    this.u = {
      uTime: shared.uTime,
      uLight: shared.uLight,
      uLightO: shared.uLightO,
      uFog: { value: new THREE.Color(0) },
      uFocus: shared.uFocus,
      uFogR: shared.uFogR,
      uBody: { value: new THREE.Color(body) },
      uFin: { value: new THREE.Color(col.fin) },
      uGlow: { value: G },
      uSky: { value: new THREE.Color(0x6a78b8) },
      uHurt: { value: 0 },
      uDark: { value: col.dark || 0 },
      /** 逆光の度合いです。はるか上空を横切る龍(SkyDragon)だけが使います。 */
      uDusk: { value: 0 },
      uPulse: { value: -99 },
      /** 画素の濃さに書く値です。ふだんは1、刻止めの間の自分の龍は負の値にします。 */
      uMask: { value: 1 },
      uFire: { value: 0 },
      /** 炎の色が橙(不死の鰭)なら1、龍の色なら0です。 */
      uGold: { value: 0 },
      /** 口の開き具合(ラジアン)です。ムービーの咆哮で使います。 */
      uJaw: { value: 0 },
      uGrand: { value: col.rare === true ? 2 : col.grand ? 1 : 0 },
    };
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(N * (this.sides + 1) * 3);
    this.nor = new Float32Array(N * (this.sides + 1) * 3);
    /** 頭から尾へ向かう向きです。鱗の丸みの計算に使います。 */
    this.tan = new Float32Array(N * (this.sides + 1) * 3);
    const uv = new Float32Array(N * (this.sides + 1) * 2);
    this.uvs = uv;
    const I = [];
    for (let i = 0; i < N - 1; i++)
      for (let j = 0; j < this.sides; j++) {
        const a = i * (this.sides + 1) + j,
          b = a + this.sides + 1;
        I.push(a, a + 1, b, a + 1, b + 1, b);
      }
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('normal', new THREE.BufferAttribute(this.nor, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aT', new THREE.BufferAttribute(this.tan, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2).setUsage(THREE.DynamicDrawUsage));
    g.setIndex(I);
    this.body = new THREE.Mesh(
      g,
      new SafeMaterial({
        vertexShader:
          'attribute vec3 aT;varying vec3 vN,vW,vT;varying vec2 vU;void main(){vT=aT;vN=mat3(modelMatrix)*normal;vU=uv;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
        fragmentShader: mark(BODY_FS),
        uniforms: this.u,
        side: THREE.DoubleSide,
      }),
    );
    this.body.frustumCulled = false;
    this.group.add(this.body);
    if (col.rare === true) {
      this.aura = new THREE.Mesh(
        g,
        new SafeMaterial({
          vertexShader:
            'varying vec3 vN,vW;varying vec2 vU;uniform float uPuff;void main(){vN=mat3(modelMatrix)*normal;vU=uv;vec4 w=modelMatrix*vec4(position+normal*uPuff,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
          fragmentShader: AURA_FS,
          uniforms: { ...this.u, uPuff: { value: 0.8 } },
          transparent: true,
          depthWrite: false,
          // 光だけを足し、濃さ(アルファ)は変えません。選ぶ画面の絵で、光のまわりが黒く抜けないようにするためです
          blending: THREE.CustomBlending,
          blendSrc: THREE.OneFactor,
          blendDst: THREE.OneFactor,
          blendSrcAlpha: THREE.ZeroFactor,
          blendDstAlpha: THREE.OneFactor,
        }),
      );
      this.aura.frustumCulled = false;
      this.group.add(this.aura);
    }
    /** 鰭の列の上限です。 */
    this.nf = Math.round((78 * cap) / N0);
    this.fins = new THREE.InstancedMesh(
      finGeo(),
      new SafeMaterial({
        vertexShader: FIN_VS,
        fragmentShader: mark(FIN_FS),
        uniforms: this.u,
        side: THREE.DoubleSide,
      }),
      this.nf * 3 + 8,
    );
    const a = new Float32Array((this.nf * 3 + 8) * 4);
    for (let i = 0; i < a.length / 4; i++) {
      a[i * 4] = i % 3;
      a[i * 4 + 1] = i;
      a[i * 4 + 2] = (i % 3) * 2;
    }
    this.fins.geometry.setAttribute('iA', new THREE.InstancedBufferAttribute(a, 4));
    this.fins.frustumCulled = false;
    this.group.add(this.fins);
    const hm = new SafeMaterial({
      vertexShader: HEAD_VS,
      fragmentShader: mark(HEAD_FS),
      uniforms: this.u,
    });
    this.head = new THREE.Mesh(new DragonHead(body, col.fin).build(), hm);
    this.head.frustumCulled = false;
    this.group.add(this.head);
    const lg = legGeo(body);
    this.legs = [0.13, 0.13, 0.5, 0.5].map((at, i) => {
      const m = new THREE.Mesh(lg, hm);
      m.at = at;
      m.side = i % 2 ? 1 : -1;
      m.frustumCulled = false;
      this.group.add(m);
      return m;
    });
    this.wn = 14;
    const wg = new THREE.BufferGeometry();
    this.wp = new Float32Array(2 * this.wn * 2 * 3);
    wg.setAttribute('position', new THREE.BufferAttribute(this.wp, 3).setUsage(THREE.DynamicDrawUsage));
    const wi = [];
    for (let s = 0; s < 2; s++)
      for (let i = 0; i < this.wn - 1; i++) {
        const q = (s * this.wn + i) * 2;
        wi.push(q, q + 1, q + 2, q + 1, q + 3, q + 2);
      }
    wg.setIndex(wi);
    this.whisk = new THREE.Mesh(
      wg,
      new SafeMaterial({
        vertexShader: 'void main(){gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.);}',
        fragmentShader: mark('uniform vec3 uGlow;void main(){gl_FragColor=vec4(mix(vec3(1.,.7,.3),uGlow,.35)*.85,1.);}'),
        uniforms: this.u,
        side: THREE.DoubleSide,
      }),
    );
    this.whisk.frustumCulled = false;
    this.group.add(this.whisk);
    this._maneMesh();
    this.m = new THREE.Matrix4();
    this.v = new THREE.Vector3();
    this.X = new THREE.Vector3();
    this.Y = new THREE.Vector3();
    this.Z = new THREE.Vector3();
    this._tones(col, body);
    this.pulse = 1e3;
    this.hurt = 0;
    /** 体の太さの倍率です。長さと当たりは変えず、見た目だけを太くします。 */
    this.bulk = 1;
    this.roll = 0;
  }
  /**
   * 覚醒した色を持つ龍だけ、ふだんと覚醒の、2組のひれと光の色を用意します。頭の飾りは頂点に色があるため、形ごと2つ作ります。
   * @param {object} col 色。awake(覚醒の色)か、calm(覚醒する前の色)を持つことがあります @param {number} body 体の色
   */
  _tones(col, body) {
    const pair = col.calm ? [col.calm, col] : col.awake ? [col, col.awake] : null;
    if (!pair) return;
    this.tones = pair.map((q) => ({ fin: new THREE.Color(q.fin), glow: new THREE.Vector3(...q.glow) }));
    this.heads = pair.map((q) => (q.fin === col.fin ? this.head.geometry : new DragonHead(body, q.fin).build()));
    /** 覚醒の度合いです(0: ふだん、1: 覚醒)。 */
    this.woke = col.calm ? 1 : 0;
  }
  /** 体の光の色を、少しずつ変えます。@param {THREE.Vector3} c 目ざす色 @param {number} k 近づける割合 */
  dye(c, k) {
    (this.tones?.[0].glow || this.u.uGlow.value).lerp(c, k);
    if (this.tones) this.wake(this.woke);
  }
  /** 覚醒の度合いを変えます。覚醒の色を持たない龍では、何も起きません。@param {number} k 0〜1 */
  wake(k) {
    if (!this.tones) return;
    const [a, b] = this.tones;
    this.woke = k;
    this.u.uFin.value.lerpColors(a.fin, b.fin, k);
    this.u.uGlow.value.lerpVectors(a.glow, b.glow, k);
    this.head.geometry = this.heads[k > 0.5 ? 1 : 0];
  }
  /** 首のまわりになびく、たてがみの房を用意します。 */
  _maneMesh() {
    const g = new THREE.BufferGeometry(),
      uv = new Float32Array(MANE * MP * 4),
      I = [];
    this.mp = new Float32Array(MANE * MP * 6);
    for (let m = 0; m < MANE; m++)
      for (let i = 0; i < MP; i++) {
        const q = m * MP + i;
        uv.set([0, i / (MP - 1), 1, i / (MP - 1)], q * 4);
        if (i < MP - 1) I.push(q * 2, q * 2 + 1, q * 2 + 2, q * 2 + 1, q * 2 + 3, q * 2 + 2);
      }
    g.setAttribute('position', new THREE.BufferAttribute(this.mp, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(I);
    this.mane = new THREE.Mesh(
      g,
      new SafeMaterial({
        vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.);}',
        fragmentShader: mark(MANE_FS),
        uniforms: this.u,
        side: THREE.DoubleSide,
      }),
    );
    this.mane.frustumCulled = false;
    this.group.add(this.mane);
  }
  /** たてがみを、首から後ろへなびかせます。@param {number} g 大きさ @param {number} time 時刻 */
  _flow(g, time) {
    const C = this.C,
      N = this.n;
    let w = 0;
    for (let m = 0; m < MANE; m++) {
      const u = m / (MANE - 1) - 0.5,
        a = u * 3.5,
        c = Math.cos(a),
        s = Math.sin(a),
        long = 1.75 + 0.55 * Math.cos(m * 2.4);
      for (let i = 0; i < MP; i++) {
        const t = i / (MP - 1),
          f = 0.6 + t * 6.2 * long,
          k = Math.min(N - 2, Math.floor(f)),
          e = f - k,
          at = (q) => C[k * 3 + q] + (C[k * 3 + 3 + q] - C[k * 3 + q]) * e,
          dx = C[k * 3] - C[k * 3 + 3],
          dz = C[k * 3 + 2] - C[k * 3 + 5],
          dy = C[k * 3 + 1] - C[k * 3 + 4],
          l = Math.hypot(dx, dz) || 1,
          h = Math.hypot(l, dy),
          zx = -dz / l,
          zz = dx / l,
          // 首が傾いても、房が首のまわりに広がるように、上の向きも傾けます
          yx = (-zz * dy) / h,
          yy = l / h,
          yz = (zx * dy) / h,
          wave = Math.sin(time * 5.2 - t * 5 + m * 1.7) * t * 0.55,
          R = (1.25 + t * (1.5 + 0.5 * Math.sin(m * 3.1)) + wave * 0.5) * g,
          sw = wave * g,
          wd = 0.36 * g * Math.pow(1 - t, 0.6) * (1 + 0.4 * Math.sin(t * 7)) + 0.02 * g,
          up = c * R * 0.95 + 0.2 * g,
          x = at(0) + zx * (s * R + sw) + yx * up,
          y = at(1) + yy * up,
          z = at(2) + zz * (s * R + sw) + yz * up;
        this.mp[w++] = x - zx * c * wd;
        this.mp[w++] = y + s * wd;
        this.mp[w++] = z - zz * c * wd;
        this.mp[w++] = x + zx * c * wd;
        this.mp[w++] = y - s * wd;
        this.mp[w++] = z + zz * c * wd;
      }
    }
    this.mane.geometry.attributes.position.needsUpdate = true;
  }
  /** 体を光の波が走ります。 */
  flash() {
    this.pulse = 0;
  }
  /** 体の太さを返します。@param {number} t 0(頭)〜1(尾) @param {number} [neck] 首を頭のそばに縮める割合 @returns {number} */
  static radius(t, neck = 1) {
    return (t * neck < 0.06 ? 0.72 + t * neck * 5 : 1.02) * Math.pow(1 - Math.pow(t, 2.6), 0.75) + 0.05;
  }
  /** 体の長さに合わせて節の数を決め、使わない頂点を描かないようにします。長くなるほど節を増やし、曲がりがかくつかないようにします。@param {number} L 体の長さ @param {number} g 大きさ */
  _count(L, g) {
    if (this.cap <= N0) return;
    this.n = Math.min(this.cap, Math.max(N0, Math.ceil(L / g / (0.8 * this.coarse))));
    this.body.geometry.setDrawRange(0, (this.n - 1) * this.sides * 6);
  }
  /**
   * 道筋に合わせて、体・鰭・頭を並べ直します。
   * @param {import('../sim/Dragon.js').SerpentPath} path 道筋 @param {number} g 大きさ @param {number} dt 秒 @param {number} time 時刻 @param {number} [lift] 浮き上がる高さ @param {number} [turn] 曲がる速さ
   */
  update(path, g, dt, time, lift = 0, turn = 0) {
    const L = path.length,
      P = this.pts,
      C = this.C;
    this._count(L, g);
    const N = this.n;
    path.sample(N, P);
    this.roll += (turn - this.roll) * Math.min(1, dt * 8);
    for (let i = 0; i < N; i++) {
      const s = (path.s - (L * i) / (N - 1)) / g;
      C[i * 3] = P[i * 2];
      C[i * 3 + 1] = (2.5 + 0.75 * Math.sin(s * 0.16) + 0.35 * Math.sin(s * 0.37 + 1)) * g * Math.min(1, 0.45 + 0.55 * (1 - i / N)) + lift - this._sink(i / (N - 1)) * g;
      C[i * 3 + 2] = P[i * 2 + 1];
    }
    this._form(L, g, dt, time, path.dir, 0);
  }
  /** 体のその場所を、地面の下へ沈める深さです。@param {number} u 体に沿った割合 @returns {number} 大きさ1あたりの深さ */
  _sink(u) {
    return SerpentView.sink(u, this.root);
  }
  /** 尾を地の底へもぐらせるときの、体の深さです。@param {number} u 体に沿った割合 @param {number} root もぐりはじめる場所。1なら、もぐりません @returns {number} 大きさ1あたりの深さ */
  static sink(u, root) {
    const k = root < 1 ? Math.min(1, Math.max(0, (u - root) / DIVE.over)) : 0;
    return k * k * (3 - 2 * k) * DIVE.deep;
  }
  /**
   * ムービーのために、立体の道すじに沿って体を並べます。体は、上下にも自由にうねります。
   * @param {{at:(s:number,o:THREE.Vector3)=>THREE.Vector3}} way 道すじ。at は、始まりからの距離 s の場所を返します
   * @param {number} s 頭のある距離 @param {number} L 体の長さ @param {number} g 大きさ @param {number} dt 秒 @param {number} time 時刻 @param {number} [sway] 体のうねりの幅
   */
  fly(way, s, L, g, dt, time, sway = 1) {
    this._count(L, g);
    const N = this.n,
      C = this.C,
      v = this.v;
    for (let i = 0; i < N; i++) {
      const q = (L * i) / (N - 1),
        k = Math.min(1, q / (14 * g)) * sway * g;
      way.at(s - q, v);
      C[i * 3] = v.x + Math.sin(q / g / 7 - time * 2.6) * k;
      C[i * 3 + 1] = v.y + Math.sin(q / g / 9.5 - time * 2.1 + 1) * k * 0.7;
      C[i * 3 + 2] = v.z + Math.cos(q / g / 8 - time * 2.3) * k;
    }
    way.at(s + 1.5 * g, v);
    this.roll = 0;
    this._form(L, g, dt, time, Math.atan2(v.z - C[2], v.x - C[0]), Math.atan2(v.y - C[1], Math.hypot(v.x - C[0], v.z - C[2])));
  }
  /**
   * 体の中心の点(C)に合わせて、体・鰭・頭・手足・ひげを組み立てます。
   * @param {number} L 体の長さ @param {number} g 大きさ @param {number} dt 秒 @param {number} time 時刻 @param {number} dir 頭の向き @param {number} pitch 頭を上げる角度
   */
  _form(L, g, dt, time, dir, pitch) {
    const C = this.C,
      N = this.n,
      nf = Math.round((78 * N) / N0),
      // 首と前足は、体がどれだけ長くても、頭のそばに置きます
      neck = Math.max(1, (L * this.reach) / g / 200);
    this.pulse += dt * 170;
    this.u.uPulse.value = this.pulse;
    this.hurt = Math.max(0, this.hurt - dt * 3);
    this.u.uHurt.value = this.hurt;
    const S = (v, i, k) => v[i * 3 + k];
    let o = 0,
      q = 0,
      f = 0;
    const X = this.X,
      Y = this.Y,
      Z = this.Z,
      seg = L / (N - 1) / g,
      // 太くなった体に合わせて、頭と鰭も、少し控えめに大きくします
      wide = 1 + (this.bulk - 1) * 0.7;
    for (let i = 0; i < N; i++) {
      const a = Math.max(0, i - 1),
        b = Math.min(N - 1, i + 1);
      X.set(S(C, a, 0) - S(C, b, 0), S(C, a, 1) - S(C, b, 1), S(C, a, 2) - S(C, b, 2)).normalize();
      Z.set(-X.z, 0, X.x).normalize();
      Y.crossVectors(Z, X).negate();
      if (Y.y < 0) Y.negate();
      const t = i / (N - 1) / this.reach,
        r = SerpentView.radius(t, neck) * g * 1.36 * this.bulk;
      for (let j = 0; j <= this.sides; j++) {
        const w = (j / this.sides) * 6.28318,
          c = Math.cos(w),
          s = Math.sin(w),
          nx = Y.x * c + Z.x * s,
          ny = Y.y * c + Z.y * s,
          nz = Y.z * c + Z.z * s;
        this.pos[o] = S(C, i, 0) + nx * r;
        this.pos[o + 1] = S(C, i, 1) + ny * r * 0.94;
        this.pos[o + 2] = S(C, i, 2) + nz * r;
        this.nor[o] = nx;
        this.nor[o + 1] = ny;
        this.nor[o + 2] = nz;
        this.tan[o] = -X.x;
        this.tan[o + 1] = -X.y;
        this.tan[o + 2] = -X.z;
        o += 3;
        this.uvs[q++] = i * seg;
        this.uvs[q++] = j / this.sides;
      }
      if (f < nf && i >= (f / nf) * (N - 4) + 3) {
        const big = this.fin * g * wide * (2.35 + 0.7 * Math.sin(f * 1.7)) * (0.45 + 0.75 * Math.pow(1 - t, 0.5)) * (t * neck < 0.1 ? 1.35 : 1),
          px = S(C, i, 0),
          py = S(C, i, 1),
          pz = S(C, i, 2);
        this._fin(f * 3, X, Y, Z, 0, big, px, py, pz, r);
        this._fin(f * 3 + 1, X, Y, Z, 1.35, big * 0.72, px, py, pz, r);
        this._fin(f * 3 + 2, X, Y, Z, -1.35, big * 0.72, px, py, pz, r);
        f++;
      }
      if (i === N - 2) for (let k = 0; k < 8; k++) this._fin(nf * 3 + k, X, Y, Z, (k / 8) * 6.28, g * 2.3, S(C, i, 0), S(C, i, 1), S(C, i, 2), 0.1 * g, 1.1);
    }
    for (const n of ['position', 'normal', 'aT', 'uv']) {
      const a = this.body.geometry.attributes[n];
      // 使っている節の分だけを送ります
      if (this.cap > N0) {
        a.clearUpdateRanges();
        a.addUpdateRange(0, N * (this.sides + 1) * a.itemSize);
      }
      a.needsUpdate = true;
    }
    this.fins.count = nf * 3 + 8;
    this.fins.instanceMatrix.needsUpdate = true;
    this._flow(g, time);
    if (this.aura) this.aura.material.uniforms.uPuff.value = 0.85 * g;
    const hy = C[1] + 0.35 * g,
      hs = 1.5 * g * wide;
    this.head.position.set(C[0], hy, C[2]);
    this.head.rotation.set(this.roll * 0.1, -dir, pitch + 0.05 * Math.sin(time * 3), 'YXZ');
    this.head.scale.setScalar(hs);
    for (const m of this.legs) {
      const i = Math.floor((m.at / neck) * this.reach * (N - 1)),
        a = Math.max(1, i),
        d = Math.atan2(S(C, a - 1, 2) - S(C, a + 1, 2), S(C, a - 1, 0) - S(C, a + 1, 0));
      const r = 1.05 * g;
      m.position.set(S(C, i, 0) - Math.sin(d) * r * m.side, S(C, i, 1) - 0.2 * g, S(C, i, 2) + Math.cos(d) * r * m.side);
      const up = pitch ? Math.atan2(S(C, a - 1, 1) - S(C, a + 1, 1), Math.hypot(S(C, a - 1, 0) - S(C, a + 1, 0), S(C, a - 1, 2) - S(C, a + 1, 2))) : 0;
      m.rotation.set(m.side * 0.55, -d, up + 0.35 * Math.sin(time * 5 + m.at * 20 + m.side), 'YXZ');
      m.scale.setScalar(0.92 * g);
    }
    const cd = Math.cos(dir),
      sd = Math.sin(dir),
      cp = Math.cos(pitch),
      sp = Math.sin(pitch);
    let w = 0;
    for (const s of [-1, 1])
      for (let i = 0; i < this.wn; i++) {
        const t = i / (this.wn - 1),
          bx = 2.55 - t * 5.4 + Math.sin(t * 3) * 0.6,
          bz = s * (0.45 + Math.sin(t * 2.4) * 1.7) + Math.sin(time * 4 - t * 5 + s) * t * 0.55 - this.roll * t * 0.35,
          by = 0.25 + t * 0.7 + Math.sin(time * 3.4 - t * 6) * t * 0.45,
          wd = 0.075 * (1 - t * 0.8) * hs;
        const fw = bx * cp - by * sp,
          x = C[0] + (cd * fw - sd * bz) * hs,
          z = C[2] + (sd * fw + cd * bz) * hs,
          y = hy + (bx * sp + by * cp) * hs;
        this.wp[w++] = x;
        this.wp[w++] = y + wd;
        this.wp[w++] = z - wd;
        this.wp[w++] = x;
        this.wp[w++] = y - wd;
        this.wp[w++] = z + wd;
      }
    this.whisk.geometry.attributes.position.needsUpdate = true;
  }
  /** 鰭を1枚置きます。a は体のまわりの角度です。 */
  _fin(i, X, Y, Z, a, s, px, py, pz, r, back = 0) {
    const c = Math.cos(a),
      q = Math.sin(a);
    let ux = Y.x * c + Z.x * q,
      uy = Y.y * c + Z.y * q,
      uz = Y.z * c + Z.z * q;
    const ox = ux * r * 0.86,
      oy = uy * r * 0.86,
      oz = uz * r * 0.86;
    const bk = 0.55 + back * 1.6;
    ux -= X.x * bk;
    uy -= X.y * bk;
    uz -= X.z * bk;
    const l = Math.hypot(ux, uy, uz);
    ux /= l;
    uy /= l;
    uz /= l;
    const fx = X.x,
      fy = X.y,
      fz = X.z,
      nx = fy * uz - fz * uy,
      ny = fz * ux - fx * uz,
      nz = fx * uy - fy * ux,
      e = this.fins.instanceMatrix.array,
      k = i * 16;
    e[k] = fx * s;
    e[k + 1] = fy * s;
    e[k + 2] = fz * s;
    e[k + 3] = 0;
    e[k + 4] = ux * s;
    e[k + 5] = uy * s;
    e[k + 6] = uz * s;
    e[k + 7] = 0;
    e[k + 8] = nx * s;
    e[k + 9] = ny * s;
    e[k + 10] = nz * s;
    e[k + 11] = 0;
    e[k + 12] = px + ox;
    e[k + 13] = py + oy;
    e[k + 14] = pz + oz;
    e[k + 15] = 1;
  }
  /**
   * 体と鰭を、向こうが透けて見える描き方に変えます。濃さは uMask で決めます。
   * 先に奥行きだけを書き、いちばん手前の面だけを重ねるため、重なった鱗や鰭が、濃く見えることはありません。
   * ほかの物をすべて描いたあとに描くので、敵の弾や攻撃の印も透けて見えます。
   */
  sheer() {
    for (const o of [this.body, this.fins]) {
      const m = o.material,
        front = o === this.body ? this.body.clone() : new THREE.InstancedMesh(o.geometry, m, 0);
      if (o === this.fins) {
        front.instanceMatrix = o.instanceMatrix;
        front.onBeforeRender = () => (front.count = o.count);
      }
      front.material = new SafeMaterial({ vertexShader: m.vertexShader, fragmentShader: m.fragmentShader, uniforms: m.uniforms, side: m.side, colorWrite: false, transparent: true });
      front.frustumCulled = false;
      front.renderOrder = 40;
      Object.assign(m, {
        transparent: true,
        depthWrite: false,
        blending: THREE.CustomBlending,
        blendSrc: THREE.SrcAlphaFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        // 画素の濃さは、仕上げの描画が印として読むため、変えません
        blendSrcAlpha: THREE.ZeroFactor,
        blendDstAlpha: THREE.OneFactor,
      });
      o.renderOrder = 41;
      this.group.add(front);
    }
  }
  /** 使い終わった資源を解放します。 */
  dispose() {
    this.group.removeFromParent();
    for (const g of this.heads || []) g.dispose();
    this.group.traverse((o) => {
      o.geometry?.dispose();
      o.material?.dispose();
    });
  }
}
