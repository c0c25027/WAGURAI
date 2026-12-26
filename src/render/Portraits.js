import * as THREE from 'three';
import { SafeMaterial, CLEAN } from './SafeMaterial.js';
import { SerpentView } from './SerpentView.js';
import { SerpentPath } from '../sim/Dragon.js';

/** 絵の大きさ(画素)です。 */
const W = 440,
  H = 260;

/**
 * 龍の姿を1枚の絵にするクラスです。龍を選ぶ画面と、旅の終わりの知らせで使います。
 * 遊んでいるときと同じ形と色で描くため、選んだあとの見た目と食い違いません。描いた絵は覚えておき、使い回します。
 */
export class Portraits {
  /** @param {THREE.WebGLRenderer} renderer 描画器 */
  constructor(renderer) {
    this.r = renderer;
    this.urls = new Map();
    const v = (x) => ({ value: x }),
      black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
    black.needsUpdate = true;
    this.shared = {
      uTime: v(2.2),
      uLight: v(black),
      uLightO: v(new THREE.Vector4(0, 0, 200, 0)),
      uFocus: v(new THREE.Vector3()),
      uFogR: v(new THREE.Vector2(900, 1000)),
    };
    this.cam = new THREE.PerspectiveCamera(30, W / H, 1, 400);
    this.cam.position.set(0.5, 34, 28);
    this.cam.lookAt(0.5, 0, 0.8);
    this.path = this._pose();
    // 光の強さを、画面の色に直します。4つの点を平均して、輪郭をなめらかにします。体のない所の光は、明るさの分だけ濃くします
    this.m = new SafeMaterial({
      depthTest: false,
      depthWrite: false,
      blending: THREE.NoBlending,
      uniforms: { t: v(null) },
      vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `${CLEAN}uniform sampler2D t;
void main(){ivec2 p=ivec2(gl_FragCoord.xy)*2;vec4 s=vec4(0.);for(int i=0;i<4;i++){vec4 c=clean(texelFetch(t,p+ivec2(i&1,i>>1),0));vec3 x=c.rgb*1.25;x=clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);
x=pow(x,vec3(.4545));s+=vec4(x,max(min(c.a,1.),max(x.r,max(x.g,x.b))));}s*=.25;gl_FragColor=vec4(s.rgb/max(s.a,.001),s.a);}`,
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.m);
    this.quad.frustumCulled = false;
    this.qs = new THREE.Scene();
    this.qs.add(this.quad);
  }
  /** 輪を描きながら、頭をもたげる姿の道筋を作ります。@returns {SerpentPath} */
  _pose() {
    const p = new SerpentPath(-17, 9, -0.2, 64);
    for (let i = 0; i < 190; i++) {
      const u = i / 190;
      p.dir = -0.35 - 7.0 * Math.pow(Math.min(1, u / 0.86), 1.1) + (u > 0.86 ? (u - 0.86) * 7 : 0);
      p.advance(0.34 + 0.12 * Math.sin(u * 3.1), 0.2);
    }
    // 頭と体が、絵の真ん中に収まるように動かします
    const q = new Float32Array(160);
    p.sample(80, q);
    let x0 = 1e9,
      x1 = -1e9,
      z0 = 1e9,
      z1 = -1e9;
    for (let i = 0; i < 80; i++) {
      x0 = Math.min(x0, q[i * 2]);
      x1 = Math.max(x1, q[i * 2]);
      z0 = Math.min(z0, q[i * 2 + 1]);
      z1 = Math.max(z1, q[i * 2 + 1]);
    }
    p.transform((x0 + x1) / 2, (z0 + z1) / 2, 1);
    return p;
  }
  /**
   * 龍の絵を返します。初めてのときだけ描きます。
   * @param {string} key 絵の名前 @param {{body:number,fin:number,glow:number[],grand?:boolean}} look 色 @returns {string} 画像の URL
   */
  get(key, look) {
    if (!this.urls.has(key)) this.urls.set(key, this._draw(look));
    return this.urls.get(key);
  }
  /** 1枚描き、画像の URL にします。@param {object} look 色 @returns {string} */
  _draw(look) {
    const r = this.r,
      scene = new THREE.Scene(),
      view = new SerpentView(this.shared, look),
      // 小数の画像の読み出しは、できない機種があります。そのため、8ビットの画像に直してから読みます
      rt = new THREE.WebGLRenderTarget(W * 2, H * 2, {
        type: THREE.HalfFloatType,
        minFilter: THREE.NearestFilter,
        magFilter: THREE.NearestFilter,
      }),
      out = new THREE.WebGLRenderTarget(W, H, { depthBuffer: false }),
      px = new Uint8Array(W * H * 4),
      old = r.getRenderTarget(),
      clear = r.getClearColor(new THREE.Color()),
      alpha = r.getClearAlpha();
    scene.add(view.group);
    view.update(this.path, 1, 0, 2.2, 0, 0);
    r.setRenderTarget(rt);
    r.setClearColor(0, 0);
    r.clear();
    r.render(scene, this.cam);
    this.m.uniforms.t.value = rt.texture;
    r.setRenderTarget(out);
    r.render(this.qs, this.cam);
    r.readRenderTargetPixels(out, 0, 0, W, H, px);
    r.setRenderTarget(old);
    r.setClearColor(clear, alpha);
    rt.dispose();
    out.dispose();
    view.dispose();
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const g = c.getContext('2d'),
      im = g.createImageData(W, H);
    // 描画の画像は下の行から並ぶため、上下を返します
    for (let y = 0; y < H; y++) im.data.set(px.subarray(y * W * 4, (y + 1) * W * 4), (H - 1 - y) * W * 4);
    g.putImageData(im, 0, 0);
    return c.toDataURL('image/png');
  }
}
