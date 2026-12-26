import * as THREE from 'three';
import { SafeMaterial } from './SafeMaterial.js';
import { NOISE, LIGHT } from './glsl.js';

const HOTC = [1, 0.16, 0.45],
  GOLD = [1, 0.68, 0.26];

/** 粒・光の幕・予告の印・弾・稲妻・霧をまとめて描くクラスです。 */
export class Fx {
  /** @param {object} shared 共有uniform @param {THREE.Scene} scene 場面 @param {number} maxP 粒の最大数 */
  constructor(shared, scene, maxP = 7000) {
    this.shared = shared;
    this.scene = scene;
    this.maxP = maxP;
    this.pi = 0;
    this.lights = [];
    this.curtains = [];
    this.zaps = [];
    this.meteors = [];
    this.decals = [];
    this.tdecals = [];
    const g = new THREE.BufferGeometry();
    this.a = {};
    for (const [n, s] of [
      ['position', 3],
      ['aV', 3],
      ['aT', 4],
      ['aC', 3],
    ]) {
      const b = new THREE.BufferAttribute(new Float32Array(maxP * s), s).setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(n, b);
      this.a[n] = b;
    }
    this.uS = { value: 1 };
    this.points = new THREE.Points(
      g,
      new SafeMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uTime: shared.uTime, uS: this.uS },
        vertexShader:
          'attribute vec3 aV,aC;attribute vec4 aT;uniform float uTime,uS;varying vec3 vC;varying float vA;void main(){float t=(uTime-aT.x)/aT.y;if(t<0.||t>1.||aT.y<=0.){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=0.;return;}float s=t*aT.y,k=2.2;vec3 p=position+aV*(1.-exp(-k*s))/k;p.y+=aT.w*s*s*.5;p.y=max(p.y,.1);vA=pow(1.-t,1.4);vC=aC;vec4 v=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;gl_PointSize=min(90.,aT.z*(.35+.65*(1.-t))*uS/-v.z);}',
        fragmentShader:
          'varying vec3 vC;varying float vA;void main(){float d=length(gl_PointCoord-.5)*2.;float a=smoothstep(1.,.0,d);gl_FragColor=vec4(vC*(a*a*0.9+smoothstep(.35,.0,d)*0.75)*vA,1.);}',
      }),
    );
    this.points.frustumCulled = false;
    scene.add(this.points);
    this._bullets(scene);
    this._decals(scene);
    this._mist(scene);
    this._meteorMesh(scene);
  }
  /** 弾の描画を用意します。 */
  _bullets(scene) {
    const n = 640,
      g = new THREE.BufferGeometry();
    this.bp = new THREE.BufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.bn = n;
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute('aB', this.bp);
    this.bul = new THREE.Points(
      g,
      new SafeMaterial({
        transparent: true,
        depthWrite: false,
        depthTest: false,
        uniforms: { uS: this.uS, uTime: this.shared.uTime, uG: { value: 1 }, uOwn: this.shared.uOwn },
        vertexShader:
          'attribute vec4 aB;uniform float uS,uG,uTime;varying float vK;void main(){vK=aB.w;if(aB.w<0.){gl_Position=vec4(2.);gl_PointSize=0.;return;}vec4 v=viewMatrix*vec4(aB.x,1.8*uG,aB.z,1.);gl_Position=projectionMatrix*v;gl_PointSize=aB.y*uS/-v.z;}',
        fragmentShader:
          'varying float vK;uniform float uTime;uniform vec3 uOwn;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;vec3 h=vK<.5?vec3(1.,.13,.42):vK<1.5?uOwn:uOwn*.75+.25;float core=smoothstep(.42,.32,d),ring=smoothstep(.62,.5,d)*(1.-core),gl=pow(1.-d,1.8);vec3 c=mix(h*1.9*ring,vec3(1.75,1.6,1.65),core)+h*gl*.75;gl_FragColor=vec4(c,clamp(core+ring+gl*.45,0.,1.));}',
      }),
    );
    this.bul.frustumCulled = false;
    this.bul.renderOrder = 20;
    scene.add(this.bul);
  }
  /** 地面に置く印の描画を用意します。種類は 0:着弾点 1:衝撃波 2:光線 3:敵の足元 4:案内の輪 5:影の輪 6:氷 7:残環 8:宝の柱 9:巨大な体が貫く予告 10:柱のまわりに、自分の体が届く長さ です。 */
  _decals(scene) {
    const n = 420;
    this.dn = n;
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, -1, 1, 0, 1, -1, 0, 1], 3));
    this.dA = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.dB = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('iA', this.dA);
    g.setAttribute('iB', this.dB);
    g.instanceCount = 0;
    this.dec = new THREE.Mesh(
      g,
      new SafeMaterial({
        transparent: true,
        depthWrite: false,
        depthTest: false,
        side: THREE.DoubleSide,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        uniforms: { uTime: this.shared.uTime, uOwn: this.shared.uOwn },
        vertexShader:
          'attribute vec4 iA,iB;varying vec2 v;varying vec4 b;varying vec2 sz;void main(){v=position.xz;b=iB;sz=iA.zw;vec2 q=v*iA.zw;float c=cos(iB.z),s=sin(iB.z);q=vec2(q.x*c-q.y*s,q.x*s+q.y*c);gl_Position=projectionMatrix*viewMatrix*vec4(iA.x+q.x,.2,iA.y+q.y,1.);}',
        fragmentShader: `varying vec2 v;varying vec4 b;varying vec2 sz;uniform float uTime;uniform vec3 uOwn;${NOISE}
void main(){float d=length(v),a=atan(v.y,v.x),t=b.y;vec3 H=vec3(1.,.14,.42),G=vec3(1.,.68,.26);vec3 c=vec3(0.);float al=0.;float aa=fwidth(d)*1.5;
if(b.x<.5){float e=smoothstep(.05,.0,abs(d-.95));float f=step(d,t*.95);vec2 xx=vec2(v.x+v.y,v.x-v.y)*.7071;float X=step(max(abs(xx.x),abs(xx.y)),.5)*step(min(abs(xx.x),abs(xx.y)),.07);c=H*(e*2.2+f*.32*(1.-d*.4)+smoothstep(.04,.0,abs(d-t*.95))*1.4+X*1.5);al=.22*step(d,.95);}
else if(b.x<1.5){float m=mod(a+b.z-b.w,2.0944);float open=step(m,b.y);float w=1.7/sz.x;float e=smoothstep(w,.0,abs(d-(1.-w*1.4)));float in2=smoothstep(w*5.,.0,1.-w-d)*step(d,1.-w);c=H*(e*3.+in2*.5)+vec3(1.)*pow(e,4.)*1.4;c*=1.-open;float mid=smoothstep(b.y*.5,.0,abs(m-b.y*.5));float ar=step(abs(m-b.y*.5)*d*sz.x*.55,fract((d-1.)*sz.x*.32))*smoothstep(8./sz.x,.0,abs(d-1.));c+=G*open*(e*.5+ar*mid*1.5);al=e*.4*(1.-open);}
else if(b.x<2.5){float u=v.x*.5+.5,w=abs(v.y);if(b.w<.5){float e=smoothstep(.12,.0,abs(w-.86))+.16;c=H*e*(.6+.6*sin(uTime*30.))*(1.-u*.5);al=.05;}else{float e=smoothstep(1.,.25,w);c=(H*e*2.8+vec3(1.)*smoothstep(.45,.1,w)*2.6)*(.86+.14*sin(uTime*60.+u*30.))*(1.-u*.35);al=e*.6;}}
else if(b.x<3.5){float e=smoothstep(.12,.0,abs(d-.84));c=H*(e*.95+(1.-d)*.38);c*=step(d,1.);}
else if(b.x<4.5){float e=smoothstep(.022+aa,.0,abs(d-.93));float dash=step(.35,fract(a*3.8197+uTime*.9));float p=.72+.28*sin(uTime*4.);c=G*(e*dash*2.6*p+smoothstep(1.,.2,d)*.05*p+smoothstep(.16,.0,abs(d-.93))*.3*p);c*=step(d,1.);}
else if(b.x<5.5){float e=smoothstep(.1,.0,abs(d-.9));float s=smoothstep(t*6.4+.2,t*6.4-.4,mod(a+3.1416+uTime*1.5,6.2832));c=uOwn*(e*2.3*s+smoothstep(1.,.3,d)*.1);c*=step(d,1.);}
else if(b.x<6.5){float e=smoothstep(.09,.0,abs(d-t))+smoothstep(t,t-.5,d)*step(d,t)*.24;float cr=smoothstep(.62,.7,vn(v*14.));c=vec3(.55,.85,1.)*(e*1.9+cr*step(d,t)*.3)*(1.-t);c*=step(d,1.);}
else if(b.x<7.5){float e=smoothstep(.1,.0,abs(d-.9));c=G*e*(1.-t)*1.4*step(d,1.);}
else if(b.x>8.5&&b.x<9.5){float r=d*1.5,m=fract(a*1.9099);float sh=smoothstep(1.,.35,r/max(t,.15));float e=smoothstep(.05,.0,abs(r-1.));float go=smoothstep(.05,.0,abs(r-(b.w>.5?1.+(1.-t)*.45:t)));float ch=step(abs(m-.5)*2.,fract((b.w>.5?r:-r)*4.+uTime*2.2)*.8)*step(1.04,r)*smoothstep(1.45,1.1,r);c=H*(e*(1.6+t*1.6)+go*1.5+ch*.5+step(r,1.)*.1*(1.+sin(uTime*(8.+t*14.))));al=max(.72*sh*step(r,1.)*(.35+.65*t),e*.5);c*=step(d,1.);}
else if(b.x>9.5){float u=mod(a+uTime*.35,6.2832)/6.2832,full=step(1.,t);float w=2.2/sz.x;float e=smoothstep(w,.0,abs(d-.93));float on=step(u,t);float ds=step(.5,fract(u*40.));float head=smoothstep(.02,.0,abs(u-t))*(1.-full);float ar=step(abs(d-.93)*sz.x*.32,1.-fract(u*18.+uTime*.8)*1.)*step(fract(u*18.+uTime*.8),.8)*full;float e2=smoothstep(w,.0,abs(d-.93+5.*w))*full;c=G*(e*(on*2.1+(1.-on)*ds*.28)+head*smoothstep(w*3.,.0,abs(d-.93))*3.+(ar*smoothstep(w*3.2,.0,abs(d-.93))*1.5+e2*1.2)*(.7+.3*sin(uTime*7.)));c*=step(d,1.);}
else {float w=abs(v.x);c=G*smoothstep(1.,.0,w)*smoothstep(-1.,1.,v.y)*1.1;}
if(max(max(c.r,c.g),max(c.b,al))<.004)discard;gl_FragColor=vec4(c,al);}`,
      }),
    );
    this.dec.frustumCulled = false;
    this.dec.renderOrder = 5;
    scene.add(this.dec);
  }
  /** 地面をはう霧を用意します。 */
  _mist(scene) {
    const n = 34,
      g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, -1, 1, 0, 1, -1, 0, 1], 3));
    const a = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const q = (i * 0.618034) % 1,
        w = (i * 0.7548) % 1;
      a.set([q, w, 0.6 + ((i * 0.317) % 1) * 0.7, i], i * 4);
    }
    g.setAttribute('iA', new THREE.InstancedBufferAttribute(a, 4));
    g.instanceCount = n;
    this.mu = {
      uTime: this.shared.uTime,
      uLight: this.shared.uLight,
      uLightO: this.shared.uLightO,
      uFocus: this.shared.uFocus,
      uFogR: this.shared.uFogR,
      uFog: { value: new THREE.Color(0) },
      uG: { value: 1 },
      uCol: { value: new THREE.Color(0x20264a) },
      uAmt: { value: 1 },
    };
    this.mist = new THREE.Mesh(
      g,
      new SafeMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: this.mu,
        vertexShader:
          'attribute vec4 iA;uniform float uTime,uG;uniform vec3 uFocus;varying vec2 v;varying vec3 vW;varying float vS;void main(){v=position.xz;vS=iA.w;float R=150.*uG;vec2 c=(iA.xy*R+vec2(uTime*1.3,uTime*.5)*(.5+iA.z));c=mod(c-uFocus.xz+R*.5,R)-R*.5+uFocus.xz;vec3 p=vec3(c.x+position.x*17.*uG*iA.z,1.6*uG+iA.z*1.4*uG,c.y+position.z*12.*uG*iA.z);vW=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
        fragmentShader: `varying vec2 v;varying vec3 vW;varying float vS;uniform vec3 uCol;uniform float uTime,uAmt;${LIGHT}${NOISE}void main(){float d=length(v);if(d>1.)discard;float n=fbm(v*2.4+vS*3.7+uTime*.05);float a=smoothstep(1.,.15,d)*smoothstep(.34,.66,n)*.62*uAmt;vec3 c=uCol*(1.4+n)+min(lightAt(vW.xz),vec3(1.5))*.42;gl_FragColor=vec4(c,a*(1.-smoothstep(uFogR.x,uFogR.y,length(vW.xz-uFocus.xz))));}`,
      }),
    );
    this.mist.frustumCulled = false;
    this.mist.renderOrder = 8;
    scene.add(this.mist);
  }
  /** 流星の描画を用意します。 */
  _meteorMesh(scene) {
    const g = new THREE.ConeGeometry(0.9, 14, 8, 1, true);
    g.translate(0, 7, 0);
    this.met = new THREE.InstancedMesh(
      g,
      new SafeMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        vertexShader: 'varying float vY;void main(){vY=position.y/14.;gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.);}',
        fragmentShader: 'varying float vY;void main(){gl_FragColor=vec4(mix(vec3(3.,2.4,1.6),vec3(1.,.35,.1),smoothstep(0.,.4,vY))*pow(1.-vY,2.),1.);}',
      }),
      40,
    );
    this.met.count = 0;
    this.met.frustumCulled = false;
    scene.add(this.met);
  }

  /**
   * 粒を1つ飛ばします。
   * @param {number} x 位置 @param {number} y 高さ @param {number} z 位置 @param {number[]} v 速度 @param {number[]} c 色 @param {number} life 秒 @param {number} size 大きさ @param {number} g 重力
   */
  p(x, y, z, v, c, life, size, g = 0) {
    const i = this.pi;
    this.pi = (i + 1) % this.maxP;
    this.a.position.setXYZ(i, x, y, z);
    this.a.aV.setXYZ(i, v[0], v[1], v[2]);
    this.a.aT.setXYZW(i, this.shared.uTime.value, life, size, g);
    this.a.aC.setXYZ(i, c[0], c[1], c[2]);
    this.dirty = true;
  }
  /** 粒を四方に散らします。 */
  burst(x, y, z, n, c, sp, life = 0.9, size = 0.7, g = -14) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283,
        u = Math.random(),
        s = sp * (0.3 + Math.random());
      this.p(
        x,
        y,
        z,
        [Math.cos(a) * s * (1 - u * 0.5), s * u * 1.1, Math.sin(a) * s * (1 - u * 0.5)],
        c,
        life * (0.5 + Math.random() * 0.7),
        size * (0.5 + Math.random()),
        g,
      );
    }
  }
  /** 一時的な明かりを置きます。 */
  light(x, z, r, c, life) {
    this.lights.push({ x, z, r, c, life, t: 0 });
    if (this.lights.length > 60) this.lights.shift();
  }
  /** 今出ている光の幕と明かりを、すぐに消えていくところまで進めます。 */
  fadeOut() {
    for (const c of this.curtains) c.t = Math.max(c.t, c.dur * 0.96);
    for (const l of this.lights) l.t = Math.max(l.t, l.life * 0.96);
  }
  /** 時間で消える印を置きます。 */
  mark(o) {
    this.tdecals.push({ t: 0, ...o });
  }
  /**
   * 多角形に沿って、立ちのぼる光の幕を出します。
   * @param {number[]} poly 多角形(X と Z の並び) @param {number} k 多角形の倍率 @param {number} h 高さ @param {number[]} col 色 @param {number} dur 秒
   * @param {boolean} [still] 予告の線として使うなら真。広がらず、終わりの直前まで明るいままです
   */
  curtain(poly, k, h, col, dur, still = false) {
    let cx = 0,
      cz = 0;
    const n = poly.length / 2;
    for (let i = 0; i < poly.length; i += 2) {
      cx += poly[i] / n;
      cz += poly[i + 1] / n;
    }
    const P = [],
      U = [],
      I = [];
    for (let i = 0; i <= n; i++) {
      const j = (i % n) * 2,
        x = cx + (poly[j] - cx) * k,
        z = cz + (poly[j + 1] - cz) * k;
      for (const y of [0, 1]) {
        P.push(x, y, z);
        U.push(i / n, y);
      }
      if (i < n) {
        const a = i * 2;
        I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
    g.setIndex(I);
    const m = new THREE.Mesh(
      g,
      new SafeMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uT: { value: 0 },
          uStill: { value: still ? 1 : 0 },
          uH: { value: h },
          uC: { value: new THREE.Vector3(...col) },
          uTime: this.shared.uTime,
          uO: { value: new THREE.Vector2(cx, cz) },
        },
        vertexShader:
          'uniform float uT,uH,uStill;uniform vec2 uO;varying vec2 v;void main(){v=uv;vec3 p=position;float e=1.+uT*.14*(1.-uStill);p.xz=uO+(p.xz-uO)*e;p.y=p.y*uH*(1.-pow(1.-min(1.,uT*2.4),3.));gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
        fragmentShader: `uniform float uT,uTime,uStill;uniform vec3 uC;varying vec2 v;${NOISE}void main(){float n=vn(vec2(v.x*70.,v.y*2.5-uTime*5.));float k=mix(1.-uT,1.-smoothstep(.8,1.,uT),uStill);float a=pow(1.-v.y,1.6)*(.45+.9*n)*pow(k,1.5);a+=smoothstep(.09,.0,v.y)*2.*k;gl_FragColor=vec4(uC*a*1.5,1.);}`,
      }),
    );
    m.frustumCulled = false;
    m.renderOrder = 6;
    this.scene.add(m);
    this.curtains.push({ m, t: 0, dur });
  }
  /** 稲妻を出します。 */
  zap(x0, z0, x1, z1, g, y0 = 12, col = [0.75, 0.85, 1.3]) {
    const P = [],
      I = [],
      n = 11;
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        j = i && i < n ? 1.5 * g : 0,
        x = x0 + (x1 - x0) * t + (Math.random() - 0.5) * 2 * j,
        z = z0 + (z1 - z0) * t + (Math.random() - 0.5) * 2 * j,
        y = (y0 * (1 - t) + 0.4) * g + (Math.random() - 0.5) * j,
        w = 0.24 * g * (1 - t * 0.5);
      P.push(x - w, y, z, x + w, y + w, z);
      if (i < n) {
        const a = i * 2;
        I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const q = new THREE.BufferGeometry();
    q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    q.setIndex(I);
    const m = new THREE.Mesh(
      q,
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(...col).multiplyScalar(3.2),
        transparent: true,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    m.frustumCulled = false;
    this.scene.add(m);
    this.zaps.push({ m, t: 0 });
    this.light(x1, z1, 11 * g, [0.6, 0.8, 1.6], 0.35);
    this.burst(x1, 1 * g, z1, 12, [0.7, 0.85, 1.4], 15 * g, 0.5, 0.6 * g);
  }
  /** 流星を1つ落とします。 */
  meteor(x, z, t, g) {
    this.meteors.push({ x, z, t, d: t, g });
  }
  /** 毎フレームの更新です。 @param {number} dt 秒 @param {import('../sim/Game.js').Game} game ゲーム @param {number} g 大きさ */
  update(dt, game, g) {
    if (this.dirty) {
      for (const k in this.a) this.a[k].needsUpdate = true;
      this.dirty = false;
    }
    this.lights = this.lights.filter((l) => (l.t += dt) < l.life);
    this.curtains = this.curtains.filter((c) => {
      c.t += dt;
      const u = c.t / c.dur;
      c.m.material.uniforms.uT.value = Math.min(1, u);
      if (u < 1) return true;
      this.scene.remove(c.m);
      c.m.geometry.dispose();
      c.m.material.dispose();
      return false;
    });
    this.zaps = this.zaps.filter((c) => {
      c.t += dt;
      c.m.material.opacity = Math.max(0, 1 - c.t / 0.3) * (Math.sin(c.t * 90) > -0.5 ? 1 : 0.3);
      if (c.t < 0.3) return true;
      this.scene.remove(c.m);
      c.m.geometry.dispose();
      c.m.material.dispose();
      return false;
    });
    let mc = 0;
    const M = new THREE.Matrix4(),
      Q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.25, 0, 0.5));
    this.meteors = this.meteors.filter((m) => {
      m.t -= dt;
      if (m.t <= 0) return false;
      const k = m.t / 0.45;
      if (k < 1 && mc < 40) {
        const h = k * 70 * m.g;
        this.met.setMatrixAt(mc++, M.compose(new THREE.Vector3(m.x - h * 0.55, h, m.z + h * 0.25), Q, new THREE.Vector3(m.g * 1.3, m.g * 1.3, m.g * 1.3)));
      }
      return true;
    });
    this.met.count = mc;
    this.met.instanceMatrix.needsUpdate = true;
    // 弾
    let i = 0;
    const B = this.bp.array,
      put = (x, z, s, k) => {
        if (i < this.bn) {
          B[i * 4] = x;
          B[i * 4 + 1] = s;
          B[i * 4 + 2] = z;
          B[i * 4 + 3] = k;
          i++;
        }
      };
    const s0 = 3.1 * Math.pow(g, 0.7);
    for (const b of game.bullets) put(b.x, b.z, s0 * (b.k || 1) * Math.min(1, 0.3 + b.t * 5), 0);
    for (const b of game.bolts) put(b.x, b.z, 3.4 * g, 1);
    if (game.st.orb) {
      const R = (game.st.kuyo ? 11 : 7) * g;
      for (let k = 0; k < game.st.orb; k++) {
        const a = game.time * (game.st.kuyo ? 2.1 : 3) + (k / game.st.orb) * 6.283;
        put(game.d.x + Math.cos(a) * R, game.d.z + Math.sin(a) * R, 4.6 * g, 2);
      }
    }
    this.bul.geometry.setDrawRange(0, i);
    this.bp.needsUpdate = true;
    this.bul.material.uniforms.uG.value = g;
    // 印
    let n = 0;
    const A = this.dA.array,
      D = this.dB.array,
      dec = (x, z, sx, sz, ty, t, a = 0, w = 0) => {
        if (n < this.dn) {
          A.set([x, z, sx, sz], n * 4);
          D.set([ty, t, a, w], n * 4);
          n++;
        }
      };
    for (const e of game.foes.list)
      if (e.ice > 0) continue;
      else if (e.weak) dec(e.x, e.z, e.r * 2, e.r * 2, 4, 0);
      else if (e.kind === 'lamp') continue;
      else if (e.kind !== 'gold') dec(e.x, e.z, e.r * 1.75, e.r * 1.75, 3, 0);
      else dec(e.x, e.z - 9 * g, 1.7 * g, 9 * g, 8, 0);
    for (const q of game.foes.list)
      if (q.kind === 'charger' && q.st === 1) {
        const l = 17 * g;
        dec(q.x + Math.cos(q.a) * l, q.z + Math.sin(q.a) * l, l, 1.5 * g, 2, 0, q.a, 0);
      }
    // 巨大な虚空ノ龍が貫く場所と、夢幻大蛇の頭が落ちる場所、立っている柱と首です。柱の輪は、自分の体が届く長さだけ光り、囲めるようになると、閉じて二重になります
    if (game.boss?.strikes) {
      // 夢幻大蛇は首が多いため、弱った首と、いちばん近い首だけに、輪の印を出します
      const all = game.boss.alive,
        close = all?.reduce((b, h) => (h.cols.length && (!b || h.reach(game.d) < b.reach(game.d)) ? h : b), null),
        near = all ? all.filter((h) => h.ripe || (h === close && h.reach(game.d) < 60 * g)) : [game.boss];
      for (const q of game.boss.strikes) dec(q.x, q.z, q.r * 1.5, q.r * 1.5, 9, q.k, 0, q.down ? 1 : 0);
      for (const B of near)
        for (const c of B.cols) if (!c.a?.sink && c.x === B.x && c.z === B.z) dec(c.x, c.z, (B.r + 3 * g) / 0.93, (B.r + 3 * g) / 0.93, 10, B.ripe ? 1 : Math.min(0.97, B.fit));
    }
    for (const q of game.zones) dec(q.x, q.z, q.r, q.r, 0, q.t / q.dur);
    for (const q of game.rings) dec(q.x, q.z, q.r + 1.7 * 1.4, q.r + 1.7 * 1.4, 1, q.gap, 0, q.a);
    for (const q of game.beams)
      dec(q.src.x + (Math.cos(q.a) * q.len) / 2, q.src.z + (Math.sin(q.a) * q.len) / 2, q.len / 2, 1.9 * (q.k || 1) * g, 2, 0, q.a, q.t > q.warn ? 1 : 0);
    const E = game.happen.now;
    if (E?.kind === 'treat') {
      // 練習の光の輪と同じ形にし、「囲む場所」だと、説明なしで分かるようにします。消えるまでの間、少しずつ縮みます
      const r = game.happen.shown;
      // 明るい宇宙の世界では、重ねて描いて濃くします
      for (let i = game.stageIndex > 3 ? 3 : 1; i--; ) dec(E.x, E.z, r * 1.08, r * 1.08, 4, 0);
      dec(E.x, E.z - 14 * g, 2.4 * g, 14 * g, 8, 0);
    }
    if (game.guide) dec(game.guide.x, game.guide.z, game.guide.r * 1.08, game.guide.r * 1.08, 4, 0);
    this.tdecals = this.tdecals.filter((q) => {
      q.t += dt;
      const u = q.t / q.dur;
      if (u >= 1) return false;
      dec(q.x, q.z, q.r, q.r, q.ty, u);
      return true;
    });
    this.dec.geometry.instanceCount = n;
    this.dA.needsUpdate = true;
    this.dB.needsUpdate = true;
    for (const f of game.fires)
      if (Math.random() < dt * 26)
        this.p(
          f.x + (Math.random() - 0.5) * 3 * g,
          0.4 * g,
          f.z + (Math.random() - 0.5) * 3 * g,
          [0, 5 * g, 0],
          [1.4, 0.45 + Math.random() * 0.3, 0.1],
          0.6,
          1.9 * g,
          5,
        );
    for (const h of game.holes)
      for (let k = 0; k < 3; k++) {
        const a = Math.random() * 6.283,
          R = h.r * (1.1 + Math.random() * 0.7);
        this.p(
          h.x + Math.cos(a) * R,
          1 + Math.random() * 2,
          h.z + Math.sin(a) * R,
          [-Math.cos(a) * R * 2.2 - Math.sin(a) * R, 0, -Math.sin(a) * R * 2.2 + Math.cos(a) * R],
          [0.75, 0.4, 1.3],
          0.7,
          0.9 * g,
        );
      }
    this.mu.uG.value = g;
  }
  /** 世界が変わるときに、残った演出を消します。 */
  clear() {
    for (const c of [...this.curtains, ...this.zaps]) {
      this.scene.remove(c.m);
      c.m.geometry.dispose();
      c.m.material.dispose();
    }
    this.curtains = [];
    this.zaps = [];
    this.meteors = [];
    this.lights = [];
    this.tdecals = [];
    this.a.aT.array.fill(0);
    this.dirty = true;
  }
}
export { HOTC, GOLD };
