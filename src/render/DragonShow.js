import * as THREE from 'three';
import { SafeMaterial, CLEAN } from './SafeMaterial.js';
import { SerpentView } from './SerpentView.js';
import { SerpentPath } from '../sim/Dragon.js';

/** 絵の大きさ(画素)です。表示する枠の、およそ2倍の細かさです。 */
const W = 960,
  H = 400;
/** 泳ぐ道(8の字)の、横と奥行きの半分です。 */
const AX = 17,
  AZ = 8.5;

/**
 * 龍を選ぶ画面で、見ている龍を泳がせるクラスです。
 * 遊んでいるときと同じ形・色・長さ・速さで動かすため、能力の違いが見た目でも分かります。
 * 描いた絵は、画面の <canvas> へ写します。
 */
export class DragonShow {
  /** @param {THREE.WebGLRenderer} renderer 描画器(遊ぶ画面と共通です) */
  constructor(renderer) {
    this.r = renderer;
    const v = (x) => ({ value: x }),
      black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
    black.needsUpdate = true;
    this.shared = {
      uTime: v(0),
      uLight: v(black),
      uLightO: v(new THREE.Vector4(0, 0, 200, 0)),
      uFocus: v(new THREE.Vector3()),
      uFogR: v(new THREE.Vector2(900, 1000)),
    };
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(30, W / H, 1, 400);
    this.cam.position.set(0, 33, 27);
    this.cam.lookAt(0, 0, 0.6);
    this.rt = new THREE.WebGLRenderTarget(W, H, {
      type: THREE.HalfFloatType,
      samples: 4,
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
    });
    // 漆の地に金粉をまいた背景を敷き、龍の光をにじませて重ねます
    this.m = new SafeMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: {
        t: v(this.rt.texture),
        uC: v(new THREE.Vector3(1, 1, 1)),
        uTime: this.shared.uTime,
      },
      vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `${CLEAN}varying vec2 v;uniform sampler2D t;uniform vec3 uC;uniform float uTime;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
void main(){vec2 q=(v-.5)*vec2(2.4,1.);vec3 bg=mix(vec3(.03,.024,.04),vec3(.004,.003,.007),smoothstep(.05,.95,length(q)))+uC*.028*exp(-dot(q,q)*5.);
vec2 g=v*vec2(170.,71.);float s=h(floor(g)),d=smoothstep(.5,.05,length(fract(g)-.5));float cl=smoothstep(.45,.85,sin(q.x*3.1+q.y*5.)*.5+.5+.25*sin(q.x*9.-q.y*4.));bg+=vec3(.9,.6,.25)*d*step(.965-.05*cl,s)*(.1+.3*cl)*(.6+.4*sin(uTime*1.5+s*90.));
vec4 c=clean(texture2D(t,v));vec3 b=max(clean(textureLod(t,v,3.).rgb)-.25,0.)*.16+clean(textureLod(t,v,5.).rgb)*.14;vec3 x=(bg*(1.-min(c.a,1.))+c.rgb+b)*1.12;
x=clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);gl_FragColor=vec4(pow(x,vec3(.4545)),1.);}`,
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.m);
    this.quad.frustumCulled = false;
    this.qs = new THREE.Scene();
    this.qs.add(this.quad);
    this.key = '';
  }
  /**
   * 泳がせる龍を変えます。同じ龍なら、何もしません。
   * @param {string} key 龍と色の名前 @param {object} look 色 @param {{length?:number,speed?:number,turn?:number,hit?:number}} mod 能力の比 @param {number} [size] 始まりの体の大きさ
   */
  set(key, look, mod = {}, size = 1) {
    if (key === this.key) return;
    this.key = key;
    this.view?.dispose();
    this.view = new SerpentView(this.shared, look);
    this.scene.add(this.view.group);
    this.m.uniforms.uC.value.set(...look.glow);
    this.mod = mod;
    /** 龍の太さです。頭の大きい龍は、少し太く見せます。 */
    this.g = 0.92 * Math.pow(mod.hit || 1, 0.35) * size;
    this.u = 0;
    this.flashT = 0.6;
    this.path = new SerpentPath(0, 0, 0, 40 * (mod.length || 1));
    for (let i = 0; i < 260; i++) this._swim(0.02);
  }
  /** 8の字の道に沿って、頭を進めます。@param {number} dt 秒 */
  _swim(dt) {
    const p = this.path,
      d = 15 * (this.mod.speed || 1) * dt,
      at = (u) => [AX * Math.sin(u), AZ * Math.sin(u * 2)];
    let [x, z] = at(this.u + 0.16);
    // 頭より少し先の点を追いかけます。追いつきそうなときだけ、点を先へ進めます
    while (Math.hypot(x - p.x, z - p.z) < 4.2) {
      this.u += 0.02;
      [x, z] = at(this.u + 0.16);
    }
    const w = Math.atan2(z - p.z, x - p.x) - p.dir,
      e = Math.atan2(Math.sin(w), Math.cos(w));
    this.turn = e * 5;
    p.dir += e * Math.min(1, dt * 9 * (this.mod.turn || 1));
    p.advance(d, 0.35);
  }
  /** 1フレーム進めて、画面の枠へ写します。@param {number} dt 秒 @param {Iterable<HTMLCanvasElement>} list 写す先 */
  draw(dt, list) {
    if (!this.view) return;
    const r = this.r;
    dt = Math.min(dt, 0.05);
    this.shared.uTime.value += dt;
    for (let i = 0; i < 2; i++) this._swim(dt / 2);
    if ((this.flashT -= dt) < 0) {
      this.flashT = 4.5;
      this.view.flash();
    }
    this.view.update(this.path, this.g, dt, this.shared.uTime.value, 0, this.turn);
    r.setRenderTarget(this.rt);
    r.setClearColor(0, 0);
    r.clear();
    r.render(this.scene, this.cam);
    r.setRenderTarget(null);
    const s = r.getSize(new THREE.Vector2()),
      w = Math.min(W, s.x),
      h = Math.min(H, s.y);
    r.setViewport(0, s.y - h, w, h);
    r.render(this.qs, this.cam);
    for (const c of list) {
      const g = c.getContext('2d'),
        k = Math.max(c.width / w, c.height / h);
      g.drawImage(r.domElement, (w - c.width / k) / 2, (h - c.height / k) / 2, c.width / k, c.height / k, 0, 0, c.width, c.height);
    }
    r.setViewport(0, 0, s.x, s.y);
    // 題名画面の裏に、描きかけの絵が残らないように消します
    r.setClearColor(0, 1);
    r.clear();
  }
}
