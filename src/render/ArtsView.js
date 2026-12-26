import * as THREE from 'three';
import { SafeMaterial } from './SafeMaterial.js';
import { NOISE } from './glsl.js';
import { DRAGON_ARTS } from '../sim/DragonArts.js';

/** 地面に敷く1枚の面の、頂点の計算です。uP は位置(X, Z, 幅の半分, 奥行きの半分)、uA は向きです。 */
const FLAT =
  'uniform vec4 uP;uniform float uA,uY;varying vec2 v;void main(){v=position.xz;vec2 q=v*uP.zw;float c=cos(uA),s=sin(uA);gl_Position=projectionMatrix*viewMatrix*vec4(uP.x+q.x*c-q.y*s,uY,uP.y+q.x*s+q.y*c,1.);}';
/** 敵の攻撃に重ねる、✕の並びです。色が見分けにくくても、危ない場所だと分かります。 */
const CROSS =
  'float crossy(vec2 p){vec2 c=fract(p)-.5;c=vec2(c.x+c.y,c.x-c.y)*.7071;return step(max(abs(c.x),abs(c.y)),.3)*step(min(abs(c.x),abs(c.y)),.055);}';

/** 光の色と、敵の技に使う警告の色です。 */
const HOT = [1, 0.14, 0.42];

/** 技1つの見た目の、共通の形です。技が終わったあとも、余韻の間は残ります。 */
export class Look {
  linger = 0;
  /** @param {object} shared 共有uniform @param {import('./Fx.js').Fx} fx 粒と明かり @param {object} a 技(sim の Art) */
  constructor(shared, fx, a) {
    this.shared = shared;
    this.fx = fx;
    this.a = a;
    this.rgb = a.rgb || DRAGON_ARTS[a.kind].rgb;
    this.group = new THREE.Group();
    this.over = 0;
    this.build();
  }
  /** 地面の面を1枚加えます。@param {string} frag 色の計算 @param {object} [u] uniform @param {boolean} [dark] 暗い面なら真(加算しません) @returns {THREE.ShaderMaterial} */
  flat(frag, u = {}, dark = false) {
    const m = new SafeMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: false,
      side: THREE.DoubleSide,
      blending: dark ? THREE.CustomBlending : THREE.AdditiveBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: {
        uTime: this.shared.uTime,
        uP: { value: new THREE.Vector4() },
        uA: { value: 0 },
        uY: { value: 0.25 },
        uK: { value: 0 },
        uF: { value: this.a.own ? 0 : 1 },
        uC: { value: new THREE.Vector3(...this.rgb) },
        uH: { value: new THREE.Vector3(...HOT) },
        ...u,
      },
      vertexShader: FLAT,
      fragmentShader: `varying vec2 v;uniform float uTime,uK,uF;uniform vec3 uC,uH;uniform vec4 uP;${NOISE}${CROSS}${frag}`,
    });
    this.mesh(PLANE, m, 5);
    return m;
  }
  /** 形を1つ加えます。@param {THREE.BufferGeometry} g 形 @param {THREE.Material} m 材質 @param {number} [order] 描く順 @returns {THREE.Mesh} */
  mesh(g, m, order = 9) {
    const q = new THREE.Mesh(g, m);
    q.frustumCulled = false;
    q.renderOrder = order;
    this.group.add(q);
    return q;
  }
  /** 形を作ります。技ごとに書きます。 */
  build() {}
  /** 毎フレームの更新です。@param {number} _dt 秒 */
  update(_dt) {}
  /** 使った形と材質を捨てます。 */
  dispose() {
    this.group.traverse((o) => {
      o.material?.dispose();
      if (o.geometry && !o.geometry.shared) o.geometry.dispose();
    });
  }
}

/** 使い回す、1辺2の四角い面です。 */
const PLANE = new THREE.BufferGeometry();
PLANE.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, -1, 1, 0, 1, -1, 0, 1], 3));
PLANE.shared = true;

/** 自分の灯の、しずくの形の炎です。敵の灯籠とは、形で見分けます。 */
const WISP = new THREE.LatheGeometry(
  [
    [0.02, -0.9],
    [0.55, -0.72],
    [0.85, -0.25],
    [0.8, 0.2],
    [0.5, 0.85],
    [0.22, 1.5],
    [0.02, 2.3],
  ].map(([x, y]) => new THREE.Vector2(x, y)),
  12,
);
WISP.shared = true;

/** 灯籠の胴(上下のすぼまった筒)です。 */
const LANTERN = new THREE.LatheGeometry(
  [
    [0.35, -1.15],
    [0.62, -1.05],
    [0.95, -0.55],
    [1, 0],
    [0.95, 0.55],
    [0.62, 1.05],
    [0.35, 1.15],
  ].map(([x, y]) => new THREE.Vector2(x, y)),
  14,
);
LANTERN.shared = true;

/** 霊: 敵の灯は大きな紙の灯籠、自分の灯は小さな鬼火です。 */
class OkuribiLook extends Look {
  /** 敵なら灯籠と足元の輪を、自分なら鬼火を作ります。 */
  build() {
    if (this.a.own) {
      this.m = new SafeMaterial({
        uniforms: { uTime: this.shared.uTime, uC: { value: new THREE.Vector3(...this.rgb) } },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexShader:
          'varying vec3 p;varying float f;uniform float uTime;void main(){p=position;vec3 q=position;float k=max(0.,q.y);q.x+=sin(uTime*11.+q.y*3.)*.16*k;q.z+=cos(uTime*9.+q.y*3.)*.12*k;vec4 w=modelViewMatrix*vec4(q,1.);f=abs(normalize(normalMatrix*normal).z);gl_Position=projectionMatrix*w;}',
        fragmentShader:
          'varying vec3 p;varying float f;uniform vec3 uC;void main(){float h=smoothstep(2.3,-.6,p.y);gl_FragColor=vec4((uC*(.35+f*.9)+vec3(.9)*f*f*f*h)*h,1.);}',
      });
      this.body = this.mesh(WISP, this.m);
      return;
    }
    this.m = new SafeMaterial({
      uniforms: { uTime: this.shared.uTime, uC: { value: new THREE.Vector3(...this.rgb) } },
      vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:
        'varying vec3 p;uniform vec3 uC;uniform float uTime;void main(){float rib=smoothstep(.0,.25,abs(fract(p.y*4.+.5)-.5));float cap=step(.98,abs(p.y));float f=.85+.15*sin(uTime*19.+p.x*4.);vec3 c=mix(uC*.12,uC*.62+vec3(.12),exp(-p.y*p.y*3.))*f*(.25+.75*rib);gl_FragColor=vec4(mix(c,vec3(.02,.02,.05),cap),1.);}',
    });
    this.body = this.mesh(LANTERN, this.m);
    this.ring = this.flat(
      'void main(){float d=length(v);if(d>1.)discard;float e=smoothstep(.12,.0,abs(d-.86));float a=fract(atan(v.y,v.x)*.9549+uTime*.5);gl_FragColor=vec4(uH*e*step(a,.62)*2.2+uC*(1.-d)*.25,1.);}',
    );
  }
  /** 灯を漂わせ、火の粉を落とします。@param {number} dt 秒 */
  update(dt) {
    const { a, fx } = this,
      g = a.g,
      s = Math.min(1, a.t * 2.5) * (a.own ? 1 : 2) * g,
      y = (2.6 + 0.5 * Math.sin(a.t * 4 + a.x)) * g;
    this.body.position.set(a.x, y, a.z);
    // 鬼火の尾は、進む向きの後ろへなびきます
    if (a.own) this.body.rotation.set(0, -a.a, 1.15, 'YXZ');
    else this.body.rotation.set(0.12 * Math.sin(a.t * 3), a.t * 0.8, 0.14 * Math.cos(a.t * 2.6));
    this.body.scale.setScalar(s);
    this.ring?.uniforms.uP.value.set(a.x, a.z, 2.5 * g, 2.5 * g);
    if (dt > 0 && Math.random() < dt * 22)
      fx.p(
        a.x + (Math.random() - 0.5) * g,
        y - g,
        a.z + (Math.random() - 0.5) * g,
        [0, 2 * g, 0],
        this.rgb.map((c) => c * 0.7),
        0.7,
        1.3 * g,
        3,
      );
  }
  /** @returns {{x:number,z:number,r:number,k:number}} 明かり */
  get lit() {
    return { x: this.a.x, z: this.a.z, r: 8 * this.a.g, k: 0.4 };
  }
}

/**
 * 稲妻1本の形です。幹と枝の帯を、1つの形にまとめます。曲がり方は、頂点の計算で決めます。
 * @param {number} arms 枝の数 @returns {THREE.BufferGeometry} position は、帯の上の割合(0 が地面か枝の先)・帯の左右(-1か1)・枝の番号(0 が幹)です
 */
function boltGeo(arms) {
  const P = [],
    I = [];
  for (let b = 0; b <= arms; b++) {
    const n = b ? 9 : 26,
      base = P.length / 3;
    for (let i = 0; i <= n; i++) P.push(i / n, -1, b, i / n, 1, b);
    for (let i = 0; i < n; i++) {
      const k = base + i * 2;
      I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setIndex(I);
  g.shared = true;
  return g;
}
/** 自分の雷(枝が少ない)と、敵の雷(枝が多い)の形です。 */
const BOLT_OWN = boltGeo(3),
  BOLT_FOE = boltGeo(9);

/** 雷: 空から落ちる稲妻と、地を走るひび割れです。敵の雷は、太く高く、枝が多く、落ちた所どうしが地面でつながります。 */
class IkazuchiLook extends Look {
  linger = 0.4;
  /** 地面の印と、稲妻と、敵の雷だけにある地を走る線を作ります。 */
  build() {
    const { a } = this;
    this.mark = this.flat(
      'uniform float uE;void main(){float d=length(v);if(d>1.)discard;float a=atan(v.y,v.x);if(uE<=0.){float e=smoothstep(.06,.0,abs(d-.62));float f=step(d,.65*uK);float X=crossy(v*2.4)*step(d,.62);float s=smoothstep(.1,.0,abs(d-.62-.12*vn(vec2(a*7.,uTime*16.))))*step(.55,vn(vec2(a*3.+uTime*5.,3.)));vec3 h=mix(uC,uH,uF);gl_FragColor=vec4(h*(e*1.5+f*.16+X*1.1*uF)+uC*s*(.4+uK),1.);return;}float k=1.-uE;float w=abs(fract(a*1.4324+.5*vn(vec2(d*5.,7.)))-.5);float c=smoothstep(.2*(1.-d)+.02,.0,w)*step(d,.35+uE*2.);float r=smoothstep(.09,.0,abs(d-sqrt(uE)));gl_FragColor=vec4((uC*(c*1.7+r*1.1)+vec3(1.)*exp(-d*d*22.)*.6)*k*k,1.);}',
      { uE: { value: 0 } },
    );
    if (a.px !== undefined)
      this.link = this.flat(
        'void main(){float y=(vn(vec2(v.x*4.+uP.x,floor(uTime*18.)))-.5)*1.5*(1.-v.x*v.x);float w=abs(v.y-y);gl_FragColor=vec4((uC*smoothstep(.45,.0,w)*.7+vec3(.9)*smoothstep(.12,.0,w))*uK,1.);}',
      );
    this.m = new SafeMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uP: { value: new THREE.Vector4() },
        uS: { value: 0 },
        uO: { value: 0 },
        uC: { value: new THREE.Vector3(...this.rgb) },
      },
      // uP は、位置(X, Z)・高さ・太さです。uS を変えると、稲妻の形が変わります
      vertexShader:
        'uniform vec4 uP;uniform float uS;varying float e,q;float h(float n){return fract(sin(n*12.9898+uS*78.233)*43758.5453)-.5;}float jag(float y,float s){float i=floor(y),f=y-i;return mix(h(i+s),h(i+1.+s),f);}float trunk(float y){return (jag(y*7.,0.)*.26+jag(y*19.,40.)*.09)*uP.z*min(1.,y*5.);}void main(){float t=position.x,b=position.z;e=position.y;vec2 c;float w;if(b<.5){c=vec2(trunk(t),t*uP.z);w=uP.w*(.75+.5*t);q=1.;}else{float y=.16+.8*(h(b*3.1)+.5),d=h(b*5.7)>0.?1.:-1.,L=uP.z*(.16+.3*(h(b*8.3)+.5)),k=1.-t;c=vec2(trunk(y)+d*k*L+jag(k*6.,b*50.)*L*.3*k,max(.0,y*uP.z-k*L*.75));w=uP.w*.5*t;q=.75;}gl_Position=projectionMatrix*viewMatrix*vec4(uP.x+c.x+e*w,.4+c.y,uP.y,1.);}',
      fragmentShader:
        'varying float e,q;uniform float uO;uniform vec3 uC;void main(){float d=abs(e);gl_FragColor=vec4((uC*pow(1.-d,1.6)*1.5+vec3(1.25)*smoothstep(.42,.1,d))*uO*q,1.);}',
    });
    this.bolt = this.mesh(a.own ? BOLT_OWN : BOLT_FOE, this.m, 11);
    this.bolt.visible = false;
  }
  /** 印を満たし、稲妻を落とします。稲妻は、またたきながら消えます。@param {number} dt 秒 */
  update(dt) {
    const { a, fx } = this,
      g = a.g,
      t = a.t - a.warn,
      q = t + this.over,
      M = this.mark.uniforms,
      R = a.r * 1.6;
    M.uP.value.set(a.x, a.z, R, R);
    M.uK.value = Math.min(1, a.t / a.warn);
    M.uE.value = t < 0 ? 0 : Math.min(1, 0.02 + q / 0.68);
    if (this.link) {
      const dx = a.x - a.px,
        dz = a.z - a.pz,
        l = Math.hypot(dx, dz),
        L = this.link.uniforms;
      L.uP.value.set((a.x + a.px) / 2, (a.z + a.pz) / 2, l / 2, 1.7 * g);
      L.uA.value = Math.atan2(dz, dx);
      L.uK.value = t < 0 ? 0.3 * M.uK.value : 1.3 * Math.max(0, 1 - q / 0.5);
    }
    this.bolt.visible = t >= 0;
    if (t < 0) return;
    const U = this.m.uniforms,
      step = Math.floor(q * 16);
    U.uP.value.set(a.x, a.z, (a.own ? 34 : 62) * g, a.r * (a.own ? 0.22 : 0.34));
    U.uS.value = (Math.abs(a.x) + step * 1.7) % 9.7;
    U.uO.value = Math.max(0, 1 - q / 0.6) * (step % 2 ? 0.55 : 1);
    if (dt > 0 && q < 0.2)
      for (let i = 0; i < (a.own ? 3 : 6); i++) {
        const w = Math.random() * 6.283,
          v = (16 + Math.random() * 26) * g;
        fx.p(a.x, 1.2 * g, a.z, [Math.cos(w) * v, (4 + Math.random() * 16) * g, Math.sin(w) * v], i % 2 ? [1.5, 1.5, 1.6] : this.rgb, 0.55, 0.9 * g, -26);
      }
  }
  /** @returns {{x:number,z:number,r:number,k:number}} 明かり */
  get lit() {
    const t = this.a.t - this.a.warn + this.over;
    return { x: this.a.x, z: this.a.z, r: this.a.r * 3, k: t > 0 ? 0.4 * Math.max(0, 1 - t / 0.5) : 0.06 };
  }
}

/** 波の帯です。x は前後(-1〜1)、z は左右(-1〜1)です。 */
const WAVE = (() => {
  const g = new THREE.PlaneGeometry(2, 2, 14, 48);
  g.rotateX(-Math.PI / 2);
  g.shared = true;
  return g;
})();

/** 水: 弓なりに盛り上がる大波と、引いていく泡です。 */
class OshioLook extends Look {
  linger = 0.45;
  /** 波を作ります。 */
  build() {
    this.m = new SafeMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: this.shared.uTime,
        uP: { value: new THREE.Vector4() },
        uA: { value: 0 },
        uG: { value: 1 },
        // 波の高さです。敵の波は、自分の波の倍を超える高さにします
        uT: { value: this.a.own ? 0.7 : 1.7 },
        uO: { value: 0 },
        uC: { value: new THREE.Vector3(...this.rgb) },
      },
      vertexShader:
        'uniform vec4 uP;uniform float uA,uG,uT;varying vec2 v;varying float h;void main(){v=vec2(position.x,position.z);float w=v.y*uP.z,u=v.x*9.*uG-4.*uG+uP.w-w*w/(uP.z*3.);float cx=(v.x-.62)*3.4,crest=exp(-cx*cx)*(1.-pow(abs(v.y),4.));h=crest;float c=cos(uA),s=sin(uA);u+=crest*crest*1.6*uG;gl_Position=projectionMatrix*viewMatrix*vec4(uP.x+u*c-w*s,.3+crest*5.2*uG*uT,uP.y+u*s+w*c,1.);}',
      fragmentShader: `varying vec2 v;varying float h;uniform float uTime,uO,uG;uniform vec3 uC;uniform vec4 uP;${NOISE}
void main(){vec2 q=vec2(v.x*3.,v.y*uP.z/uG*.32);float n=vn(q*2.+vec2(-uTime*3.,0.)),f=vn(q*5.+vec2(-uTime*5.,uTime));float foam=smoothstep(.52,.75,h*.75+f*.42)+smoothstep(.62,.8,n)*(1.-h)*.35*smoothstep(-1.,.2,v.x);vec3 c=mix(vec3(.01,.12,.2),uC*.7,h*.8+n*.25)+vec3(.85,1.,1.)*foam;float a=clamp(h*1.5+foam*.8+.22,0.,.92)*smoothstep(-1.,-.2,v.x)*smoothstep(1.,.9,abs(v.y))*smoothstep(1.,.9,v.x);gl_FragColor=vec4(c,a*uO);}`,
    });
    this.mesh(WAVE, this.m, 9);
    // 敵の波が来る前に、流れの向きを矢じりで示します。命を落とさない攻撃なので、✕は使いません
    this.way = this.flat(
      'void main(){float w=abs(v.y),x=v.x*uP.z/uP.w*2.+w*1.2-uTime*2.2;float c=smoothstep(.8,.96,fract(x))*step(fract(x),.97)*step(w,.9);float lane=step(.5,fract(w*2.5+.25));float e=smoothstep(.02,.0,abs(w-.97));gl_FragColor=vec4(uC*(c*.42*lane+e*.5)*uK*(1.-max(0.,v.x))*uF,1.);}',
    );
  }
  /** 波を進めます。@param {number} dt 秒 */
  update(dt) {
    const { a, fx } = this,
      U = this.m.uniforms,
      c = Math.cos(a.a),
      s = Math.sin(a.a),
      g = a.g,
      on = Math.min(1, Math.max(0, a.t - a.warn) * 4),
      len = a.speed * a.dur;
    U.uP.value.set(a.x, a.z, a.wide, a.front + this.over * a.speed);
    U.uA.value = a.a;
    U.uG.value = g;
    U.uO.value = on * (1 - this.over / 0.45);
    const W = this.way.uniforms;
    W.uP.value.set(a.x + (c * len) / 2, a.z + (s * len) / 2, len / 2, a.wide);
    W.uA.value = a.a;
    W.uK.value = Math.min(1, a.t * 3) * (1 - on);
    if (on > 0 && dt > 0 && !this.over)
      for (let i = 0; i < 6; i++) {
        const w = (Math.random() * 2 - 1) * a.wide * 0.95,
          u = a.front - (w * w) / (a.wide * 3);
        fx.p(a.x + c * u - s * w, 4 * g, a.z + s * u + c * w, [c * 22 * g, 6 * g, s * 22 * g], [0.6, 1.1, 1.15], 0.6, 0.9 * g, -24);
      }
  }
  /** @returns {{x:number,z:number,r:number,k:number}} 明かり */
  get lit() {
    const a = this.a;
    return { x: a.x + Math.cos(a.a) * a.front, z: a.z + Math.sin(a.a) * a.front, r: a.wide * 1.2, k: a.t > a.warn ? 0.6 : 0.1 };
  }
}

/** 星: 順に灯る星と、それを結ぶ光の線です。 */
class SeizaLook extends Look {
  linger = 0.5;
  /** 星・線・内側の面を作ります。 */
  build() {
    const { a } = this,
      p = a.poly,
      n = p.length / 2,
      P = [],
      U = [],
      quad = (x, z, ax, az, bx, bz, t, k) => {
        for (const [i, j] of [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, -1],
          [1, 1],
          [-1, 1],
        ]) {
          P.push(x + ax * i + bx * j, 0.5, z + az * i + bz * j);
          U.push(i, j, t, k);
        }
      };
    for (let i = 0; i < n; i++) {
      const x0 = p[i * 2],
        z0 = p[i * 2 + 1],
        j = (i + 1) % n,
        dx = (p[j * 2] - x0) / 2,
        dz = (p[j * 2 + 1] - z0) / 2,
        l = Math.hypot(dx, dz) || 1,
        w = 0.55 * a.g;
      quad(x0 + dx, z0 + dz, dx, dz, (-dz / l) * w, (dx / l) * w, 0, i / n);
      const r = (i % 2 ? 3.2 : 4.4) * a.g;
      quad(x0, z0, r, 0, 0, r, 1, i / n);
    }
    // 内側の面(扇形の三角形)です
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      for (const [x, z] of [
        [a.x, a.z],
        [p[i * 2], p[i * 2 + 1]],
        [p[j * 2], p[j * 2 + 1]],
      ]) {
        P.push(x, 0.25, z);
        U.push(x / (4.5 * a.g), z / (4.5 * a.g), 2, 0);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('aU', new THREE.Float32BufferAttribute(U, 4));
    this.m = new SafeMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: this.shared.uTime,
        uK: { value: 0 },
        uE: { value: 0 },
        uF: { value: a.own ? 0 : 1 },
        uC: { value: new THREE.Vector3(...this.rgb) },
        uH: { value: new THREE.Vector3(...HOT) },
      },
      vertexShader: 'attribute vec4 aU;varying vec4 u;void main(){u=aU;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec4 u;uniform float uTime,uK,uE,uF;uniform vec3 uC,uH;${CROSS}
void main(){vec3 c=vec3(0.);float k=clamp((uK-u.w)*6.,0.,1.);
if(u.z<.5){float x=u.x*.5+.5,on=smoothstep(k,k-.02,x)*step(.001,k);c=(uC*.45*smoothstep(1.,.0,abs(u.y))+vec3(.9)*smoothstep(.3,.0,abs(u.y)))*on;}
else if(u.z<1.5){vec2 q=abs(u.xy);float s=max(0.,1.-length(q)*1.05);float f=.02/(q.x*q.y*9.+.02)*s*s+.5*smoothstep(.3,.0,length(q));c=(uC*f*2.2+vec3(f*f))*smoothstep(.0,.3,k)*(.85+.15*sin(uTime*9.+u.w*30.));}
else{c=uC*.02+uF*uH*(crossy(u.xy)*.8*(.35+uK*.65)+.04*uK);c+=uC*.55*uE;}
gl_FragColor=vec4(c*(1.-uE*uE*.6)*(uE>0.?1.-uE*.9:1.),1.);}`,
    });
    this.mesh(g, this.m, 6);
  }
  /** 線を伸ばします。結び終えたあとは、内側が光って消えます。 */
  update() {
    const U = this.m.uniforms;
    U.uK.value = Math.min(1.2, (this.a.t / this.a.warn) * 1.05);
    U.uE.value = this.over ? 0.15 + (0.85 * this.over) / this.linger : 0;
  }
  /** @returns {{x:number,z:number,r:number,k:number}} 明かり */
  get lit() {
    return { x: this.a.x, z: this.a.z, r: 18 * this.a.g, k: this.over ? 0.6 * (1 - this.over / this.linger) : 0.12 };
  }
}

/** 火柱の筒です。 */
const FLAME = (() => {
  const g = new THREE.CylinderGeometry(0.34, 1, 1, 18, 12, true);
  g.translate(0, 0.5, 0);
  g.shared = true;
  return g;
})();

/** 炎: 赤く光る地面と、噴き上がる火柱です。 */
class KoenLook extends Look {
  linger = 0.35;
  /** 予告の円と、火柱を作ります。自分で選んだ龍の火柱は、その龍の色で燃えます。 */
  build() {
    const own = this.a.rgb;
    this.lo = own ? own.map((v) => v * 0.4) : [0.75, 0.07, 0.01];
    this.hi = own ? own.map((v) => v * 0.7 + 0.12) : [1.1, 0.5, 0.08];
    this.mark = this.flat(
      'void main(){float d=length(v);if(d>1.)discard;float e=smoothstep(.07,.0,abs(d-.94));float f=step(d,uK);float X=crossy(v*1.6);vec3 h=mix(uC,uH,uF);gl_FragColor=vec4(h*(e*1.3+f*(.12+.12*(1.-d)))+uF*uH*X*1.1+uC*vn(v*5.+uTime)*.3*uK*(1.-d),1.);}',
    );
    this.m = new SafeMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: this.shared.uTime,
        uO: { value: 0 },
        uS: { value: this.a.x * 0.7 },
        uLo: { value: new THREE.Vector3(...this.lo) },
        uHi: { value: new THREE.Vector3(...this.hi) },
      },
      vertexShader:
        'varying vec2 v;uniform float uTime,uS;void main(){v=uv;vec3 p=position;float w=1.+.18*sin(uTime*17.+uS+p.y*7.);p.xz*=w;p.x+=sin(p.y*5.-uTime*13.+uS)*.18*p.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
      fragmentShader: `varying vec2 v;uniform float uTime,uO,uS;uniform vec3 uLo,uHi;${NOISE}void main(){float n=vn(vec2(v.x*9.+uS,v.y*3.2-uTime*6.5));float a=smoothstep(v.y*1.05,v.y*1.05+.35,n+.28)*(1.-v.y*.5);vec3 c=mix(uLo,uHi,smoothstep(.35,.95,n*(1.25-v.y)));gl_FragColor=vec4(c*a*uO*.62,1.);}`,
    });
    this.pillar = this.mesh(FLAME, this.m, 9);
    this.pillar.visible = false;
  }
  /** 予告を満たし、火柱を噴き上げます。@param {number} dt 秒 */
  update(dt) {
    const { a, fx } = this,
      U = this.mark.uniforms,
      t = a.t - a.warn,
      g = a.g;
    U.uP.value.set(a.x, a.z, a.r, a.r);
    U.uK.value = Math.min(1, a.t / a.warn);
    this.pillar.parent.children[0].visible = t < 0;
    this.pillar.visible = t >= 0;
    if (t < 0) return;
    const q = t + this.over,
      up = 1 - Math.pow(1 - Math.min(1, q * 7), 3);
    this.pillar.position.set(a.x, 0, a.z);
    this.pillar.scale.set(a.r * 0.82, (a.own ? 11 : 26) * g * up, a.r * 0.82);
    this.m.uniforms.uO.value = Math.max(0, 1 - q / 0.8);
    if (dt > 0 && q < 0.35)
      for (let i = 0; i < 2; i++)
        fx.p(
          a.x + (Math.random() - 0.5) * a.r,
          2 * g,
          a.z + (Math.random() - 0.5) * a.r,
          [(Math.random() - 0.5) * 12 * g, (16 + Math.random() * 16) * g, (Math.random() - 0.5) * 12 * g],
          a.rgb || [1.3, 0.4 + Math.random() * 0.3, 0.08],
          0.9,
          1 * g,
          -20,
        );
  }
  /** @returns {{x:number,z:number,r:number,k:number}} 明かり */
  get lit() {
    const t = this.a.t - this.a.warn + this.over;
    return { x: this.a.x, z: this.a.z, r: this.a.r * 2.4, k: t > 0 ? 0.5 * Math.max(0, 1 - t / 0.8) : 0.04 };
  }
}

/** 球(黒い日)です。 */
const BALL = new THREE.SphereGeometry(1, 28, 18);
BALL.shared = true;

/** 闇: 光を吸う黒い日と、まわりの光の輪です。 */
class ShokuLook extends Look {
  linger = 0.3;
  /** 渦・黒い日・つぶれる範囲の円を作ります。 */
  build() {
    this.disk = this.flat(
      'void main(){float d=length(v);if(d>1.)discard;float a=atan(v.y,v.x);float n=swirl(a,1.9,d*9.+uTime*2.6,d*5.-uTime*.8);float s=smoothstep(1.,.25,d)*smoothstep(.1,.24,d);vec3 c=mix(uC*.2,uC*.95+vec3(.2,.05,.0),smoothstep(.35,.75,n))*s*smoothstep(.36,.66,n);c+=(uC+vec3(.6,.4,.2))*smoothstep(.03,.0,abs(d-.235))*1.3;gl_FragColor=vec4(c*uK,min(1.,smoothstep(.75,.0,d)*.8*uK));}',
      {},
      true,
    );
    this.zone = this.flat(
      'void main(){float d=length(v);if(d>1.)discard;float e=smoothstep(.05,.0,abs(d-.95));float X=crossy(v*2.1);gl_FragColor=vec4(uF*uH*(e*2.+X*1.2*step(.3,d)+step(d,uK)*.16+smoothstep(.04,.0,abs(d-uK))*1.3),1.);}',
    );
    this.core = this.mesh(BALL, new THREE.MeshBasicMaterial({ color: 0x000004, toneMapped: false, transparent: true, depthTest: false }));
    this.core.renderOrder = 11;
  }
  /** 渦を回し、光を吸いこみます。@param {number} dt 秒 */
  update(dt) {
    const { a, fx } = this,
      g = a.g,
      on = Math.min(1, a.t / a.warn),
      R = a.r * 1.5,
      end = this.over / this.linger,
      s = on * (1 - end) * (1 + 0.05 * Math.sin(a.t * 12)) * (a.k > 0.85 ? 1 - (a.k - 0.85) * 4 : 1);
    this.disk.uniforms.uP.value.set(a.x, a.z, R, R);
    this.disk.uniforms.uK.value = on * (1 - end);
    this.zone.uniforms.uP.value.set(a.x, a.z, a.r, a.r);
    this.zone.uniforms.uK.value = a.k;
    this.core.position.set(a.x, R * 0.2, a.z);
    this.core.scale.setScalar(Math.max(0.001, R * 0.2 * s));
    if (dt > 0 && !this.over)
      for (let i = 0; i < 3; i++) {
        const w = Math.random() * 6.283,
          q = R * (1 + Math.random() * 0.8);
        fx.p(
          a.x + Math.cos(w) * q,
          (1 + Math.random() * 3) * g,
          a.z + Math.sin(w) * q,
          [-Math.cos(w) * q * 2 - Math.sin(w) * q * 1.3, 0, -Math.sin(w) * q * 2 + Math.cos(w) * q * 1.3],
          this.rgb,
          0.7,
          0.9 * g,
        );
      }
  }
}

/** 無: 三方の空間が、欠けて消えます。 */
class MuLook extends Look {
  linger = 0.7;
  /** 扇の面を作ります。 */
  build() {
    this.m = this.flat(
      `uniform float uW,uE,uA0;void main(){float d=length(v);if(d>1.)discard;float a=atan(v.y,v.x);float m=mod(a+1.0472,2.0944)-1.0472;float w=(uW-abs(m))*d*uP.z*.25;if(w<0.)discard;
float e=smoothstep(.5,.0,w)+smoothstep(.012,.0,abs(d-.985));vec2 q=v*uP.z*.22;float X=crossy(q);float n=step(.5,fract(sin(dot(floor(v*uP.z*1.3)+floor(uTime*20.),vec2(12.9,78.2)))*43758.5));
if(uE<=0.){vec3 h=mix(uC,uH,uF);vec3 c=h*e*1.5+uF*uH*X*1.3+h*step(d,uK)*.12+h*smoothstep(.03,.0,abs(d-uK))*1.4;gl_FragColor=vec4(c,.25*uK);}
else{float k=1.-uE;float hole=smoothstep(uE*uE*1.1-.05,uE*uE*1.1+.05,1.-abs(m)/uW);vec3 c=uC*(e*2.2+n*.25*e)*k+vec3(1.)*exp(-uE*40.)*.25;gl_FragColor=vec4(c*hole,hole*k*.97);}}`,
      { uW: { value: this.a.half }, uE: { value: 0 }, uA0: { value: 0 } },
      true,
    );
  }
  /** 扇を広げます。消えたあとは、黒い欠けが閉じていきます。 */
  update() {
    const { a } = this,
      U = this.m.uniforms;
    U.uP.value.set(a.x, a.z, a.r, a.r);
    U.uA.value = a.a;
    U.uK.value = Math.min(1, a.t / a.warn);
    U.uE.value = this.over ? Math.min(1, this.over / this.linger) : 0;
  }
}

/** 満ち潮: 外へ広がる、泡立つ波の輪です。 */
class MichiLook extends Look {
  linger = 0.25;
  /** 波の面を作ります。 */
  build() {
    this.m = this.flat(
      'void main(){float d=length(v);if(d>1.)discard;float a=atan(v.y,v.x);float n=vn(vec2(a*9.,d*14.-uTime*5.));float w=smoothstep(.72,.97,d)*smoothstep(1.,.97,d);float foam=smoothstep(.9,.96,d+n*.04)*smoothstep(1.,.975,d);gl_FragColor=vec4((uC*w*(.35+.65*n)+(uC*.3+vec3(.6))*foam*.9)*uK,1.);}',
    );
  }
  /** 波を広げ、しぶきを上げます。@param {number} dt 秒 */
  update(dt) {
    const { a, fx } = this,
      U = this.m.uniforms;
    U.uP.value.set(a.x, a.z, a.r, a.r);
    U.uK.value = this.over ? 1 - this.over / this.linger : 1;
    if (dt > 0 && !this.over)
      for (let i = 0; i < 3; i++) {
        const q = Math.random() * 6.283;
        fx.p(
          a.x + Math.cos(q) * a.r,
          1.5 * a.g,
          a.z + Math.sin(q) * a.r,
          [Math.cos(q) * 12 * a.g, 8 * a.g, Math.sin(q) * 12 * a.g],
          this.rgb,
          0.5,
          0.8 * a.g,
          -24,
        );
      }
  }
  /** @returns {{x:number,z:number,r:number,k:number}} 明かり */
  get lit() {
    return { x: this.a.x, z: this.a.z, r: this.a.r * 1.1, k: 0.25 };
  }
}

/** 三つ星: 輪の跡に残る、十字に光る星です。 */
class HoshiLook extends Look {
  linger = 0.4;
  /** 星の面を作ります。 */
  build() {
    this.m = this.flat(
      'void main(){vec2 q=abs(v);float s=max(0.,1.-length(q)*1.05);float f=.02/(q.x*q.y*9.+.02)*s*s+.6*smoothstep(.3,.0,length(q));float e=smoothstep(.05,.0,abs(length(q)-.8))*.35;gl_FragColor=vec4((uC*(f*2.+e)+vec3(f*f))*uK*(.8+.2*sin(uTime*5.)),1.);}',
    );
  }
  /** 星をまたたかせます。 */
  update() {
    const { a } = this,
      U = this.m.uniforms,
      r = (3.8 + 3 * Math.max(0, 1 - a.t * 3)) * a.g;
    U.uP.value.set(a.x, a.z, r, r);
    U.uA.value = 0.3 * Math.sin(a.t);
    U.uK.value = Math.min(1, a.t * 4) * (this.over ? 1 - this.over / this.linger : 1);
  }
  /** @returns {{x:number,z:number,r:number,k:number}} 明かり */
  get lit() {
    return { x: this.a.x, z: this.a.z, r: 9 * this.a.g, k: 0.3 };
  }
}

/** スペースの技の、体や頭について動く見た目の共通の形です。終わるときに、すっと消えます。 */
class CastLook extends Look {
  linger = 0.3;
  /** @returns {number} 今の濃さ(0〜1)です。出始めと、終わったあとは薄くします */
  get k() {
    return this.over ? Math.max(0, 1 - this.over / this.linger) : Math.min(1, this.a.t * 8);
  }
  /** まわりに粒を散らします。@param {number} n 数 @param {number} r 半径 @param {number} v 外向きの速さ @param {number} [up] 上向きの速さ */
  spray(n, r, v, up = 6) {
    const { a, fx } = this;
    for (let i = 0; i < n; i++) {
      const q = Math.random() * 6.283,
        c = Math.cos(q),
        s = Math.sin(q);
      fx.p(a.x + c * r, 1.6 * a.g, a.z + s * r, [c * v, up * a.g, s * v], this.rgb, 0.6, 0.9 * a.g, -10);
    }
  }
  /** @returns {{x:number,z:number,r:number,k:number}} 明かり */
  get lit() {
    return { x: this.a.x, z: this.a.z, r: this.a.r > 1 ? this.a.r * 1.3 : 14 * this.a.g, k: 0.4 * this.k };
  }
}

/** 風渡り: 駆け抜けた道に残る、三日月の風です。 */
class GustLook extends CastLook {
  linger = 0.45;
  /** 風の面を5枚作ります。 */
  build() {
    this.m = Array.from({ length: 5 }, () =>
      this.flat(
        'void main(){vec2 q=v;float d=length(q-vec2(-.55,0.));float w=smoothstep(.62,1.28,d)*smoothstep(1.5,1.3,d)*smoothstep(1.,.3,abs(q.y));float n=vn(vec2(q.y*9.,d*14.-uTime*9.));gl_FragColor=vec4((uC*(.5+.9*n)+vec3(.5)*smoothstep(1.2,1.3,d))*w*uK*1.5,1.);}',
      ),
    );
  }
  /** 通った点の順に、風を並べます。@param {number} dt 秒 */
  update(dt) {
    const { a, fx } = this,
      W = a.way || [a.x, a.z],
      n = W.length / 2;
    this.m.forEach((m, i) => {
      const j = Math.floor(((i + 0.6) / 5) * (n - 1)),
        b = Math.max(0, j - 1),
        U = m.uniforms;
      U.uP.value.set(W[j * 2], W[j * 2 + 1], 7 * a.g, (6 + i) * a.g);
      U.uA.value = j ? Math.atan2(W[j * 2 + 1] - W[b * 2 + 1], W[j * 2] - W[b * 2]) : a.a;
      U.uK.value = this.k * (0.45 + 0.14 * i);
    });
    if (dt > 0 && !this.over)
      for (let i = 0; i < 5; i++) {
        const s = Math.random() < 0.5 ? -1 : 1,
          c = Math.cos(a.a + s * 1.5708),
          q = Math.sin(a.a + s * 1.5708);
        fx.p(a.x, 1.8 * a.g, a.z, [c * 20 * a.g, 3 * a.g, q * 20 * a.g], this.rgb, 0.5, 0.9 * a.g, 0);
      }
  }
}

/** 噛み砕き: 上下から閉じる、牙の並んだ大きな顎です。 */
class JawLook extends CastLook {
  linger = 0.2;
  /** 顎の影と、上下の牙の列を作ります。 */
  build() {
    this.m = this.flat(
      'uniform float uW;void main(){vec2 q=v;float d=length(q);if(d>1.)discard;float open=mix(.78,.02,uW);float t=abs(fract(q.x*3.5)-.5)*2.;float lip=open*sqrt(max(0.,1.-q.x*q.x));float y=abs(q.y);float tooth=step(lip-(.42*(1.-t)+.02)*(1.-.35*abs(q.x)),y)*step(y,lip+.06);float gum=smoothstep(lip,lip+.06,y)*smoothstep(1.,.86,d);float bite=smoothstep(.08,.0,y)*uW;gl_FragColor=vec4((vec3(1.05,1.,.9)*tooth*.9+uC*gum*(.5+.5*vn(q*9.))+uC*smoothstep(.92,1.,d)*.8+vec3(1.6,1.3,1.)*bite)*uK,1.);}',
      { uW: { value: 0 } },
    );
  }
  /** 予兆の間に開き、噛む瞬間に閉じます。 */
  update() {
    const { a } = this,
      U = this.m.uniforms;
    U.uP.value.set(a.x, a.z, a.r * 1.05, a.r * 1.05);
    U.uA.value = a.a;
    U.uW.value = a.t < a.warn ? 0 : Math.min(1, (a.t - a.warn) / 0.08);
    U.uK.value = this.k * (a.t < a.warn ? 0.85 : 1 - 0.6 * Math.min(1, (a.t - a.warn) / a.dur));
  }
}

/** 引き潮: 外から内へ巻きこむ、渦の波です。 */
class EbbLook extends CastLook {
  /** 渦の面を作ります。 */
  build() {
    this.m = this.flat(
      'uniform float uR;void main(){float d=length(v);if(d>1.)discard;float a=atan(v.y,v.x);float sp=mix(vn(vec2(a*2.5+d*9.+uTime*3.,d*18.+uTime*9.)),vn(vec2((a-6.2831853)*2.5+d*9.+uTime*3.,d*18.+uTime*9.)),smoothstep(2.2,3.1416,a));float w=smoothstep(uR-.02,uR+.03,d)*smoothstep(1.,uR+.12,d);float foam=smoothstep(.05,.0,abs(d-uR));gl_FragColor=vec4((uC*w*(.15+.75*sp*sp)+(uC*.5+vec3(.25))*foam*(.4+.6*sp))*uK,1.);}',
      { uR: { value: 1 } },
    );
  }
  /** 波の縁を、頭のまわりへ縮めます。@param {number} dt 秒 */
  update(dt) {
    const { a } = this,
      U = this.m.uniforms,
      R = a.from || a.r;
    U.uP.value.set(a.x, a.z, R * 1.05, R * 1.05);
    U.uR.value = a.r / (R * 1.05);
    U.uK.value = this.k;
    if (dt > 0 && !this.over) this.spray(4, a.r, -16 * a.g, 9);
  }
}

/** 炎の息: 前へ噴き続ける、扇の形の炎です。 */
class BreathLook extends CastLook {
  /** 炎の面を作ります。 */
  build() {
    this.m = this.flat(
      'uniform float uW;void main(){vec2 q=vec2(v.x*.5+.5,v.y*.5);float d=length(q),a=abs(atan(q.y,q.x));if(d>1.)discard;float n=fbm(vec2(d*5.-uTime*7.,a*7.+uTime));float e=smoothstep(uW,uW*.35,a+(n-.5)*.3*d)*smoothstep(1.,.55,d+(n-.5)*.5);vec3 c=mix(uC*.8,vec3(1.3,1.2,.95),smoothstep(.5,.0,d)*smoothstep(uW*.5,.0,a));gl_FragColor=vec4(c*e*(.12+1.5*n*n)*uK,1.);}',
      { uW: { value: this.a.half || 0.4 } },
    );
  }
  /** 頭の前に置き、火の粉を飛ばします。@param {number} dt 秒 */
  update(dt) {
    const { a, fx } = this,
      U = this.m.uniforms,
      l = (a.len * 1.12) / 2;
    U.uP.value.set(a.x + Math.cos(a.a) * l, a.z + Math.sin(a.a) * l, l, l * 2);
    U.uA.value = a.a;
    U.uK.value = this.k;
    if (dt > 0 && !this.over)
      for (let i = 0; i < 6; i++) {
        const q = a.a + (Math.random() - 0.5) * a.half * 1.7,
          v = (24 + Math.random() * 26) * a.g;
        fx.p(a.x, 2 * a.g, a.z, [Math.cos(q) * v, (2 + Math.random() * 6) * a.g, Math.sin(q) * v], i % 3 ? this.rgb : [1.5, 1.2, 0.6], 0.6, 1.5 * a.g, 2);
      }
  }
}

/** 闇衣: 頭のまわりで渦を巻く、闇の衣です。縁だけが光ります。 */
class VeilLook extends CastLook {
  /** 闇の面と、縁の光を作ります。 */
  build() {
    this.d = this.flat(
      'void main(){float d=length(v),a=atan(v.y,v.x);float n=swirl(a,1.6,d*5.-uTime*1.6,d*3.+uTime*.4);float k=smoothstep(1.,.5,d+(n-.5)*.5)*.72*uK;gl_FragColor=vec4(vec3(.012,.004,.03)*k,k);}',
      {},
      true,
    );
    this.m = this.flat(
      'void main(){float d=length(v),a=atan(v.y,v.x);float n=swirl(a,2.,d*6.-uTime*2.4,d*4.);float e=smoothstep(.16,.0,abs(d-.84+(n-.5)*.25));float w=smoothstep(.62,.8,n)*smoothstep(1.,.4,d);gl_FragColor=vec4((uC*e*(.5+n)+uC*w*.5)*uK,1.);}',
    );
  }
  /** 頭について動かします。@param {number} dt 秒 */
  update(dt) {
    for (const m of [this.d, this.m]) {
      m.uniforms.uP.value.set(this.a.x, this.a.z, this.a.r * 1.15, this.a.r * 1.15);
      m.uniforms.uK.value = this.k;
    }
    if (dt > 0 && !this.over) this.spray(1, this.a.r, -6 * this.a.g, 3);
  }
}

/** 凍て息: 扇の形に吹く凍る息です。地面には、割れ目の入った氷がしばらく残ります。 */
class FrostLook extends CastLook {
  linger = 2.4;
  /** 氷の面と、息の面を作ります。 */
  build() {
    const fan =
      'uniform float uW;vec2 h2(vec2 p){return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5);}float ice(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(float(x),float(y));float d=length(g+h2(i+g)-f);if(d<a){b=a;a=d;}else b=min(b,d);}return b-a;}';
    this.g = this.flat(
      `${fan}void main(){vec2 q=vec2(v.x*.5+.5,v.y*.5);float d=length(q),a=abs(atan(q.y,q.x));if(d>1.)discard;float n=vn(q*9.);float e=smoothstep(uW*1.08,uW*.8,a+(n-.5)*.25)*smoothstep(1.,.86,d+(n-.5)*.2);float k=ice(q*13.);vec3 c=mix(uC,vec3(.55,.85,1.2),.55)*(.07+.1*n+.95*smoothstep(.1,.0,k)+.2*smoothstep(.55,.8,k)*vn(q*40.));gl_FragColor=vec4(c*e*uK*.75,1.);}`,
      { uW: { value: this.a.half || 0.46 } },
    );
    this.m = this.flat(
      `uniform float uW;void main(){vec2 q=vec2(v.x*.5+.5,v.y*.5);float d=length(q),a=abs(atan(q.y,q.x));if(d>1.)discard;float n=fbm(vec2(d*7.-uTime*6.,a*9.+uTime));float e=smoothstep(uW,uW*.3,a+(n-.5)*.3*d)*smoothstep(1.,.5,d+(n-.5)*.5);vec3 c=mix(uC*vec3(.3,.42,.6),vec3(.75,.9,1.05),smoothstep(.45,.0,d)*smoothstep(uW*.6,.0,a));gl_FragColor=vec4(c*e*(.1+1.3*n*n)*uK,1.);}`,
      { uW: { value: this.a.half || 0.46 } },
    );
  }
  /** 息を頭の前に置き、氷の粒を飛ばします。@param {number} dt 秒 */
  update(dt) {
    const { a, fx } = this,
      l = (a.len * 1.08) / 2;
    for (const m of [this.g, this.m]) {
      m.uniforms.uP.value.set(a.x + Math.cos(a.a) * l, a.z + Math.sin(a.a) * l, l, l * 2);
      m.uniforms.uA.value = a.a;
    }
    this.g.uniforms.uK.value = this.over ? Math.pow(1 - this.over / this.linger, 0.6) : Math.min(1, a.t * 3);
    this.m.uniforms.uK.value = this.over ? Math.max(0, 1 - this.over * 4) : Math.min(1, a.t * 8);
    if (dt > 0 && !this.over)
      for (let i = 0; i < 7; i++) {
        const q = a.a + (Math.random() - 0.5) * a.half * 1.8,
          v = (28 + Math.random() * 30) * a.g;
        fx.p(
          a.x,
          2 * a.g,
          a.z,
          [Math.cos(q) * v, (2 + Math.random() * 7) * a.g, Math.sin(q) * v],
          i % 2 ? [0.5, 0.75, 1.05] : this.rgb.map((w) => w * 0.5),
          0.7,
          0.9 * a.g,
          -8,
        );
      }
  }
  /** @returns {{x:number,z:number,r:number,k:number}|null} 明かり。息が止んだら消えます */
  get lit() {
    return this.over
      ? null
      : { x: this.a.x + Math.cos(this.a.a) * this.a.len * 0.4, z: this.a.z + Math.sin(this.a.a) * this.a.len * 0.4, r: this.a.len * 0.8, k: 0.14 };
  }
}

/** 無: 刻止めが解けた瞬間、囲んだ所の世界が、欠けらになって消え、星の見える穴だけが残り、やがて閉じます。 */
class NullLook extends Look {
  linger = 0.1;
  /** 穴の面と、縁の光の輪を作ります。 */
  build() {
    this.m = this.flat(
      `uniform float uE,uG;float hs(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){vec2 p=v*1.25;float d=length(p),a=atan(p.y,p.x);if(d>1.24)discard;
vec2 q=p*uG,s=q+vec2(q.y,-q.x)*.35,id=floor(s),f=fract(s)-.5;float h=hs(id*2.+step(f.x+f.y,0.));
float on=smoothstep(0.,.035,uE),off=smoothstep(.45,.97,uE),R=1.+.05*sin(a*5.),r=R*on*(1.-off*off);
// 縁の外では、欠けらが1枚ずつ消えて、もどります
float chip=step(r,d)*step(d,1.24)*step((d-r)*2.6+.1+uE*.9,h);float gone=max(step(d,r),chip*step(uE,.6)),near=abs(d-r),rim=(exp(-near*60.)*1.1+exp(-near*14.)*.1)*step(.01,r);
vec2 g=p*uG*5.;float n=hs(floor(g)),star=step(.965,n)*smoothstep(.45,.1,length(fract(g)-.5))*(.5+.5*sin(uTime*6.+n*90.));
vec3 c=uC*pow(fbm(p*2.4+uTime*.1),4.)*.9+vec3(1.,1.1,1.35)*star;
float edge=smoothstep(.465,.5,max(abs(f.x),abs(f.y)));c+=uC*edge*(1.-smoothstep(.02,.16,uE))*.3+uC*edge*chip*.5;
gl_FragColor=vec4(c*gone+mix(uC,vec3(1.),.35)*rim,gone);}`,
      { uE: { value: 0 }, uG: { value: 6 } },
      true,
    );
    // 龍の体は、穴の手前に描きます
    this.m.depthTest = true;
    this.first = true;
  }
  /** 欠けて、開き、閉じます。始まりには欠けらが飛び散り、そのあとは、粒が中心へ吸われます。@param {number} dt 秒 */
  update(dt) {
    const { a, fx } = this,
      U = this.m.uniforms,
      e = Math.min(1, a.t / a.dur);
    // 面は少し大きめに敷き、中の計算では半径1が囲んだ大きさになるようにします
    U.uP.value.set(a.x, a.z, a.r * 1.55, a.r * 1.55);
    U.uE.value = e;
    U.uG.value = Math.max(5, (a.r / a.g) * 0.34);
    U.uY.value = 1.1 * a.g;
    if (dt <= 0 || this.over) return;
    const n = this.first ? 90 : 5;
    for (let i = 0; i < n; i++) {
      const q = Math.random() * 6.283,
        c = Math.cos(q),
        s = Math.sin(q),
        R = a.r * (this.first ? Math.sqrt(Math.random()) : 1),
        v = (this.first ? 16 + Math.random() * 26 : -a.r * 1.1) * (this.first ? a.g : 1);
      fx.p(
        a.x + c * R,
        1.5 * a.g,
        a.z + s * R,
        [c * v, (this.first ? 14 + Math.random() * 26 : 4) * a.g, s * v],
        i % 3 ? this.rgb.map((w) => w * 0.8) : [0.9, 1, 1.2],
        this.first ? 1.2 : 0.8,
        1 * a.g,
        this.first ? -14 : 0,
      );
    }
    this.first = false;
  }
  /** @returns {{x:number,z:number,r:number,k:number}} 明かり */
  get lit() {
    return { x: this.a.x, z: this.a.z, r: this.a.r * 1.8, k: 0.22 * (1 - Math.min(1, this.a.t / this.a.dur)) };
  }
}

/** 空裂き: アメーバのようにうねる裂け目です。切れる形は、はじめから点線で見せます。 */
class RiftLook extends Look {
  linger = 0.45;
  /** 裂け目の面を作ります。 */
  build() {
    const { a } = this,
      v4 = (q) => ({ value: new THREE.Vector4(...q) });
    this.m = this.flat(
      `uniform vec4 uD,uQ,uW;uniform float uE,uL;
void main(){float d=length(v)*1.3,a=atan(v.y,v.x);if(d>1.3)discard;vec4 k=vec4(2.,3.,5.,7.);
/* 切れる形と、いまうねっている形です。残り時間がなくなると、2つは重なります */ float goal=.8+dot(uD,sin(k*a+uQ)),now=(.8+dot(uD*(1.+uL*.9),sin(k*a+uQ+uW*uL)))*mix(.12,1.,pow(uK,.7));
vec3 h=mix(uC,uH,uF);float in1=smoothstep(now,now-.02,d),e=abs(d-now),n=fbm(v*5.+vec2(uTime*.35,-uTime*.2));
/* 中は、小さな泡と核を持つ、暗い膜です */ vec2 q=v*6.+n*1.6,f=fract(q)-.5;float cell=smoothstep(.34,.3,length(f+.18*sin(uTime*1.7+floor(q).yx*3.)))-smoothstep(.27,.2,length(f+.18*sin(uTime*1.7+floor(q).yx*3.)));
vec3 c=uC*in1*(.1+.45*pow(n,2.)+.3*cell*(.4+.6*n));c+=h*(smoothstep(.05,.0,e)*1.5+.28*exp(-e*9.))*(.75+.25*sin(a*24.+uTime*7.));
c+=uF*uH*in1*crossy(v*7.)*.55;c+=h*smoothstep(.02,.006,abs(d-goal))*step(.45,fract(a*7.64))*(.35+.5*uF)*(1.-uE);
/* 切れた瞬間に白く光り、消えます */ c=c*(1.-uE)+uE*(1.-uE)*(vec3(1.)*smoothstep(.09,.0,abs(d-goal))*2.+uC*smoothstep(goal,goal-.05,d)*.5);gl_FragColor=vec4(c,1.);}`,
      { uD: v4(a.depth), uQ: v4(a.phase), uW: v4(a.drift), uE: { value: 0 }, uL: { value: 1 } },
    );
    this.m.uniforms.uP.value.set(a.x, a.z, a.r * 1.3, a.r * 1.3);
  }
  /** 裂け目を広げます。 */
  update() {
    const { a } = this,
      U = this.m.uniforms;
    U.uK.value = Math.min(1, a.t / a.warn);
    U.uL.value = Math.max(0, a.warn - a.t);
    U.uE.value = this.over ? 0.1 + (0.9 * this.over) / this.linger : 0;
  }
  /** @returns {{x:number,z:number,r:number,k:number}} 明かり */
  get lit() {
    return { x: this.a.x, z: this.a.z, r: this.a.r * 1.8, k: this.over ? 0.5 * (1 - this.over / this.linger) : 0.14 };
  }
}

/** 技と見た目の対応です。 */
export const LOOKS = {
  gust: GustLook,
  jaw: JawLook,
  ebb: EbbLook,
  breath: BreathLook,
  veil: VeilLook,
  frost: FrostLook,
  null: NullLook,
  michi: MichiLook,
  hoshi: HoshiLook,
  okuribi: OkuribiLook,
  ikazuchi: IkazuchiLook,
  oshio: OshioLook,
  seiza: SeizaLook,
  koen: KoenLook,
  shoku: ShokuLook,
  mu: MuLook,
  saki: RiftLook,
};

/** 場に出ている界の龍の技を、まとめて描くクラスです。 */
export class ArtsView {
  /** @param {object} shared 共有uniform @param {THREE.Scene} scene 場面 @param {import('./Fx.js').Fx} fx 粒と明かり */
  constructor(shared, scene, fx) {
    this.shared = shared;
    this.scene = scene;
    this.fx = fx;
    this.map = new Map();
  }
  /** 技の見た目を1つ作ります。@param {object} a 技 @returns {Look} */
  _make(a) {
    const l = new LOOKS[a.kind](this.shared, this.fx, a);
    this.scene.add(l.group);
    this.map.set(a, l);
    return l;
  }
  /** 毎フレームの更新です。@param {number} dt 秒 @param {import('../sim/Game.js').Game} game ゲーム */
  update(dt, game) {
    const live = new Set(game.arts.list);
    for (const a of live) if (!this.map.has(a)) this._make(a);
    for (const [a, l] of this.map) {
      if (!live.has(a)) l.over += dt;
      if (l.over > l.linger || (l.over && !a.done)) this._drop(a, l);
      else {
        // 遅れて出る技は、始まるまで隠します
        l.group.visible = a.t >= 0;
        if (a.t >= 0) l.update(dt);
      }
    }
  }
  /** 明かりの地図に足す明かりを返します。@returns {Array<{x:number,z:number,r:number,k:number,c:number[]}>} */
  lights() {
    const out = [];
    for (const l of this.map.values()) {
      const q = l.lit;
      if (q) out.push({ ...q, c: l.a.own ? l.rgb.map(v => v * 0.4) : l.rgb });
    }
    return out;
  }
  /** 見た目を1つ片づけます。 */
  _drop(a, l) {
    this.scene.remove(l.group);
    l.dispose();
    this.map.delete(a);
  }
  /** すべて片づけます。世界が変わるときに使います。 */
  clear() {
    for (const [a, l] of this.map) this._drop(a, l);
  }
  /**
   * すべての材質を先に用意し、初めて技が出た瞬間の引っかかりを防ぎます。
   * @param {THREE.WebGLRenderer} r 描画器 @param {THREE.Camera} cam カメラ
   */
  warm(r, cam) {
    const g = 1,
      base = {
        x: 0,
        z: 0,
        a: 0,
        g,
        t: 0,
        warn: 1,
        own: false,
        r: 1,
        len: 1,
        w: 1,
        wide: 1,
        speed: 1,
        dur: 1,
        front: 0,
        k: 0,
        half: 0.5,
        px: 0,
        pz: 1,
        rgb: [1, 1, 1],
        safe: [{ x: 0, z: 0, r: 0.2 }],
        poly: [0, 0, 1, 0, 1, 1],
        depth: [0, 0, 0, 0],
        phase: [0, 0, 0, 0],
        drift: [0, 0, 0, 0],
      };
    for (const kind in LOOKS) this._make({ ...base, kind });
    // 自分の灯だけは、敵の灯と材質が違います
    this._make({ ...base, kind: 'okuribi', own: true });
    r.compile(this.scene, cam);
    this.clear();
  }
}
