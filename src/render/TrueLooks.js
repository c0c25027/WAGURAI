import * as THREE from 'three';
import { SafeMaterial } from './SafeMaterial.js';
import { Look, LOOKS } from './ArtsView.js';

/** 風: 長い線の予告と、線を走り抜ける白い刃です。 */
class KazeLook extends Look {
  linger = 0.35;
  /** 線の面を作ります。 */
  build() {
    this.m = this.flat(
      `uniform float uE;void main(){float w=abs(v.y),x=v.x*uP.z;float L=smoothstep(1.,.82,abs(v.x));
if(uE<=0.){float e=smoothstep(.09,.0,abs(w-.72));float X=crossy(vec2(x,v.y*uP.w)*.21)*step(w,.6);float arrow=smoothstep(.75,.95,fract(x*.045+w*.35-uTime*1.4))*step(w,.7);float f=step(w,.7*uK);
gl_FragColor=vec4((mix(uC,uH,.55)*e*1.3+uH*X*1.1+uC*arrow*.5+uC*f*.16)*L*min(1.,uK*4.),1.);return;}
float head=uE*3.2-1.1,on=step(v.x,head),tail=exp(-max(0.,head-v.x)*2.2);float n=vn(vec2(x*.16-uTime*22.,v.y*4.));float core=smoothstep(.34,.0,w),wind=smoothstep(1.,.1,w)*(.25+n);
gl_FragColor=vec4((vec3(1.5)*core+uC*wind*1.5)*on*tail*L*(1.-uE*.6),1.);}`,
      { uE: { value: 0 } },
    );
  }
  /** 予告を満たし、刃を走らせます。@param {number} dt 秒 */
  update(dt) {
    const { a, fx } = this,
      U = this.m.uniforms,
      q = a.t - a.warn + this.over;
    U.uP.value.set(a.x, a.z, a.len, a.half * 1.4);
    U.uA.value = a.a;
    U.uK.value = Math.min(1, a.t / a.warn);
    U.uE.value = q < 0 ? 0 : Math.min(1, 0.01 + q / 0.6);
    if (q < 0 || q > 0.3 || !dt) return;
    const c = Math.cos(a.a),
      s = Math.sin(a.a);
    for (let i = 0; i < 5; i++) {
      const u = (Math.random() * 2 - 1) * a.len * 0.6,
        w = Math.random() < 0.5 ? -1 : 1;
      fx.p(a.x + c * u, 1.6 * a.g, a.z + s * u, [(c * 30 - s * w * 14) * a.g, 5 * a.g, (s * 30 + c * w * 14) * a.g], this.rgb, 0.5, 0.9 * a.g, -4);
    }
  }
}

/** 氷の柱の形です。傾きの違う、六角の結晶を束ねます。 */
const CRYSTAL = (() => {
  const P = [],
    N = [],
    m = new THREE.Matrix4(),
    e = new THREE.Euler();
  for (const [x, z, r, h, tx, tz] of [
    [0, 0, 0.52, 3.3, 0, 0],
    [0.5, 0.18, 0.34, 2.1, 0.1, -0.32],
    [-0.42, 0.34, 0.36, 2.4, 0.26, 0.24],
    [-0.16, -0.52, 0.32, 1.8, -0.34, 0.08],
    [0.3, -0.42, 0.24, 1.3, -0.3, -0.26],
    [-0.62, -0.18, 0.22, 1.1, -0.06, 0.4],
  ]) {
    const g = new THREE.CylinderGeometry(r * 0.72, r, h * 0.74, 6, 1, true).translate(0, h * 0.37, 0).toNonIndexed(),
      t = new THREE.ConeGeometry(r * 0.72, h * 0.3, 6, 1, true).translate(0, h * 0.89, 0).toNonIndexed();
    m.makeRotationFromEuler(e.set(tx, 0, tz)).setPosition(x, 0, z);
    for (const q of [g, t]) {
      q.applyMatrix4(m);
      q.computeVertexNormals();
      P.push(...q.attributes.position.array);
      N.push(...q.attributes.normal.array);
      q.dispose();
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.shared = true;
  return g;
})();

/** 氷: 印から突き出し、しばらく道を塞ぐ、氷の柱の束です。 */
class KoriLook extends Look {
  linger = 0.35;
  /** 足元の印と、結晶を作ります。 */
  build() {
    this.mark = this.flat(
      'uniform float uE;void main(){float d=length(v);if(d>1.)discard;float a=atan(v.y,v.x);float e=smoothstep(.07,.0,abs(d-.92));float X=crossy(v*1.7)*(1.-uE);float f=step(d,uK)*(1.-uE);float fr=smoothstep(.05,.0,abs(fract(a*.9549+vn(v*4.)*.3)-.5)-.02*(1.-d))*smoothstep(1.,.2,d);gl_FragColor=vec4(mix(uC,uH,.6)*(e*1.4+f*.15)+uH*X*1.1+uC*(fr*.6+.18*(1.-d))*uE,1.);}',
      { uE: { value: 0 } },
    );
    this.m = new SafeMaterial({
      uniforms: { uTime: this.shared.uTime, uC: { value: new THREE.Vector3(...this.rgb) }, uO: { value: 1 } },
      transparent: true,
      vertexShader:
        'varying vec3 n,w;varying float h;void main(){h=position.y;n=normalize(mat3(modelMatrix)*normal);vec4 q=modelMatrix*vec4(position,1.);w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}',
      fragmentShader:
        'varying vec3 n,w;varying float h;uniform vec3 uC;uniform float uO,uTime;void main(){vec3 V=normalize(cameraPosition-w);float d=max(dot(n,V),0.),f=pow(1.-d,2.5);float l=max(dot(n,normalize(vec3(-.45,.75,.42))),0.);float gl=pow(max(dot(reflect(-V,n),normalize(vec3(-.45,.75,.42))),0.),24.);vec3 c=mix(vec3(.03,.09,.2),uC*.42+vec3(.05,.12,.22),l*.8+h*.12)+uC*f*.8+vec3(1.4)*gl;gl_FragColor=vec4(c,(.78+.22*f)*uO);}',
    });
    this.ice = this.mesh(CRYSTAL, this.m, 8);
    this.ice.visible = false;
    this.ice.rotation.y = this.a.x * 3.7;
  }
  /** 印を満たし、柱を突き出します。消えるときは、砕けて沈みます。@param {number} dt 秒 */
  update(dt) {
    const { a, fx } = this,
      U = this.mark.uniforms,
      t = a.t - a.warn,
      g = a.g;
    U.uP.value.set(a.x, a.z, a.r, a.r);
    U.uK.value = Math.min(1, a.t / a.warn);
    U.uE.value = t < 0 ? 0 : 1 - this.over / this.linger;
    this.ice.visible = t >= 0;
    if (t < 0) return;
    const up = (1 - Math.pow(1 - Math.min(1, t * 9), 3)) * (1 - this.over / this.linger);
    this.ice.position.set(a.x, 0, a.z);
    this.ice.scale.set(a.r * 0.95, Math.max(0.01, a.r * 1.1 * up), a.r * 0.95);
    this.m.uniforms.uO.value = 1 - this.over / this.linger;
    if (dt > 0 && (t < 0.12 || this.over))
      for (let i = 0; i < 4; i++) {
        const w = Math.random() * 6.283,
          v = (8 + Math.random() * 14) * g;
        fx.p(a.x, 2 * g, a.z, [Math.cos(w) * v, (6 + Math.random() * 12) * g, Math.sin(w) * v], i % 2 ? [0.8, 1, 1.3] : this.rgb, 0.6, 0.8 * g, -26);
      }
  }
  /** @returns {{x:number,z:number,r:number,k:number}} 明かり */
  get lit() {
    return { x: this.a.x, z: this.a.z, r: this.a.r * 2.2, k: this.a.t > this.a.warn ? 0.22 : 0.04 };
  }
}

/** 顎: 開いたまま迫り、一気に閉じる、牙の並んだ巨大な顎です。 */
class AgoLook extends Look {
  linger = 0.25;
  /** 予告の円と、上下の牙の列を作ります。 */
  build() {
    this.m = this.flat(
      `uniform float uW,uE;void main(){vec2 q=v;float d=length(q);if(d>1.)discard;float open=mix(.86,.0,uW)*sqrt(max(0.,1.-q.x*q.x));float y=abs(q.y),s=q.y>0.?0.:.5;float t=abs(fract(q.x*4.5+s)-.5)*2.;float len=(.34*(1.-t)+.02)*(1.-.4*abs(q.x));
float tooth=step(open-len,y)*step(y,open+.02);float gum=smoothstep(open,open+.05,y)*smoothstep(1.,.9,d);float edge=smoothstep(.03,.0,abs(d-.97));float X=crossy(q*2.6)*step(y,open-len)*(1.-uW);float ring=smoothstep(.02,.0,abs(d-uK*.95))*(1.-uW);
vec3 c=vec3(1.05,.98,.86)*tooth*(.55+.45*(1.-t))+uC*gum*(.35+.5*vn(q*11.))+uH*(edge*1.6+X*1.1+ring*1.2)+vec3(1.7,1.3,.9)*smoothstep(.1,.0,y)*uW;gl_FragColor=vec4(c*(1.-uE)*min(1.,uK*5.),1.);}`,
      { uW: { value: 0 }, uE: { value: 0 } },
    );
  }
  /** 顎を開き、時間がきたら閉じます。@param {number} dt 秒 */
  update(dt) {
    const { a, fx } = this,
      U = this.m.uniforms,
      q = a.t - a.warn;
    U.uP.value.set(a.x, a.z, a.r * 1.03, a.r * 1.03);
    U.uA.value = a.a;
    U.uK.value = Math.min(1, a.t / a.warn);
    U.uW.value = q < 0 ? 0.1 * U.uK.value : Math.min(1, 0.1 + q / 0.07);
    U.uE.value = q < 0 ? 0 : Math.min(1, q / 0.55);
    if (dt > 0 && q > 0 && q < 0.12)
      for (let i = 0; i < 12; i++) {
        const u = (Math.random() * 2 - 1) * a.r,
          v = Math.random() < 0.5 ? -1 : 1,
          c = Math.cos(a.a),
          s = Math.sin(a.a);
        fx.p(a.x + c * u, 2 * a.g, a.z + s * u, [-s * v * 34 * a.g, 9 * a.g, c * v * 34 * a.g], i % 2 ? [1.6, 1.3, 0.9] : this.rgb, 0.6, 1.2 * a.g, -18);
      }
  }
  /** @returns {{x:number,z:number,r:number,k:number}} 明かり */
  get lit() {
    return { x: this.a.x, z: this.a.z, r: this.a.r * 1.4, k: this.a.lit ? 0.5 : 0.08 };
  }
}

/** 影: まわり一面が影に沈み、残された輪の内側だけが明るく残ります。 */
class KageLook extends Look {
  linger = 0.6;
  /** 影の面を作ります。安全な輪には、内側を指す矢じりを付けます。 */
  build() {
    const { a } = this;
    this.m = this.flat(
      `uniform vec3 uS[3];uniform float uE;void main(){float d=length(v);if(d>1.)discard;float q=9.,R=1.;vec2 c0=vec2(0.);for(int i=0;i<3;i++){float w=distance(v,uS[i].xy)-uS[i].z;if(w<q){q=w;R=uS[i].z;c0=uS[i].xy;}}
float px=uP.z,o=q*px;float out1=smoothstep(-.1,.25,o),rim=smoothstep(.75,.0,abs(o)),glow=exp(-abs(o)*.16);vec2 r=v-c0;float an=atan(r.y,r.x),l=length(r)/R;
float ch=smoothstep(.72,.95,fract(-l*2.2-uTime*1.2-abs(fract(an*1.9099)-.5)*.55))*step(l,1.)*step(.35,l);
float X=crossy(v*px*.17);float n=fbm(v*px*.045+vec2(uTime*.15,-uTime*.1));
if(uE<=0.){float dark=out1*(.3+.5*uK)*smoothstep(1.,.88,d);vec3 c=uH*X*out1*(.35+.75*uK)*smoothstep(1.,.8,d)+uC*n*out1*.22;c+=vec3(1.5,1.2,.6)*(rim*1.3+ch*.55)+vec3(.5,.4,.16)*glow*(1.-out1)*.5;gl_FragColor=vec4(c*min(1.,uK*5.),dark*min(1.,uK*5.));}
else{float k=1.-uE;vec3 c=uC*(n*.5+rim*2.)*k*out1+vec3(1.4,1.2,.7)*rim*k;gl_FragColor=vec4(c,out1*.94*k*smoothstep(1.,.93,d));}}`,
      // 逃げこめる輪がないときは、遠くへ置いて、見えなくします
      { uS: { value: [0, 1, 2].map(() => new THREE.Vector3(9, 9, 0.1)) }, uE: { value: 0 } },
      true,
    );
    const S = a.safe || [];
    S.forEach((q, i) => this.m.uniforms.uS.value[i].set((q.x - a.x) / a.r, (q.z - a.z) / a.r, q.r / a.r));
  }
  /** 影を濃くし、時間がきたら呑みます。 */
  update() {
    const { a } = this,
      U = this.m.uniforms;
    U.uP.value.set(a.x, a.z, a.r, a.r);
    U.uK.value = Math.min(1, a.t / a.warn);
    U.uE.value = this.over ? Math.min(1, 0.01 + this.over / this.linger) : 0;
  }
}

/** 終: 世界の端から端までが影に沈み、龍の頭を中心にした大きな時計の針が、1周するまでの残りを示します。光る輪の内側だけが残ります。 */
class TsuiLook extends KageLook {
  linger = 0.9;
  /** 影の面に、時計の文字盤と針を重ねます。針が通りすぎた所ほど、濃く沈みます。 */
  build() {
    const { a } = this;
    this.m = this.flat(
      `uniform vec3 uS[3];uniform float uE,uQ;void main(){float d=length(v);if(d>1.)discard;float q=9.,R=1.;vec2 c0=vec2(0.);for(int i=0;i<3;i++){float w=distance(v,uS[i].xy)-uS[i].z;if(w<q){q=w;R=uS[i].z;c0=uS[i].xy;}}
float px=uP.z,o=q*px,D=d*px;float out1=smoothstep(-.1,.25,o),rim=smoothstep(.9,.0,abs(o)),glow=exp(-abs(o)*.12);vec2 r=v-c0;float an=atan(r.y,r.x),l=length(r)/R;
float ch=smoothstep(.72,.95,fract(-l*2.2-uTime*1.6-abs(fract(an*1.9099)-.5)*.55))*step(l,1.)*step(.3,l);
float t=fract((atan(v.y,v.x)-uQ)*.159155+1.),past=step(t,uK),hand=smoothstep(1.1,.0,abs(fract(t-uK+.5)-.5)*6.2832*D)+.1*exp(-fract(uK-t+1.)*30.)*past;
float m=abs(fract(t*12.+.5)-.5)/12.*6.2832*D,tick=smoothstep(.7,.2,m)*step(.62,fract(D/62.)),face=smoothstep(.5,.1,abs(fract(D/62.)-.62)*62.);
float n=fbm(v*px*.035+vec2(uTime*.12,-uTime*.1)),X=crossy(v*px*.12);float open=min(1.,uK*7.);
if(uE<=0.){float dark=out1*(.34+.24*past+.26*uK);vec3 c=out1*(uC*(hand*1.5+(tick+face*.5)*(.22+.3*past)+n*.2*past)+uH*X*(.22+.55*uK)*(.45+.55*past));c+=vec3(1.5,1.25,.65)*(rim*1.7+ch*.7)+vec3(.6,.48,.2)*glow*(1.-out1)*.6;gl_FragColor=vec4(c*open,dark*open);}
else{float k=1.-uE;float w=smoothstep(16.,.0,abs(D-uE*260.));vec3 c=uC*(n*.7+rim*2.+w*1.4)*k*out1+vec3(1.5,1.3,.8)*rim*k;gl_FragColor=vec4(c,out1*.97*min(1.,k*1.6));}}`,
      { uS: { value: [0, 1, 2].map(() => new THREE.Vector3(0, 0, 0.1)) }, uE: { value: 0 }, uQ: { value: a.a || 0 } },
      true,
    );
    a.safe.forEach((q, i) => this.m.uniforms.uS.value[i].set((q.x - a.x) / a.r, (q.z - a.z) / a.r, q.r / a.r));
  }
}

Object.assign(LOOKS, {
  tsui: TsuiLook,
  kaze: KazeLook, kori: KoriLook, ago: AgoLook, kage: KageLook });
