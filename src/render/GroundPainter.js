import * as THREE from 'three';
import { SafeMaterial } from './SafeMaterial.js';
import { BAKE_FS } from './World.js';

/** 地面ににじむ灯りです。[赤, 緑, 青, 届く半径] の組です。 */
const GLOW = {
  lantern: [0.5, 0.17, 0.04, 5],
  stall: [0.42, 0.18, 0.05, 5],
  machiya: [0.22, 0.1, 0.03, 9],
  castle: [0.4, 0.2, 0.06, 26],
  pagoda: [0.4, 0.2, 0.06, 16],
  house: [0.14, 0.06, 0.02, 7],
  shop: [0.1, 0.2, 0.3, 5],
  tower: [0.6, 0.25, 0.1, 22],
  wheel: [0.4, 0.15, 0.3, 16],
  volcano: [0.7, 0.2, 0.05, 18],
  yagura: [0.35, 0.17, 0.05, 11],
  shrine: [0.32, 0.15, 0.05, 8],
  billboard: [0.3, 0.08, 0.25, 7],
  stadium: [0.3, 0.34, 0.4, 16],
  lighthouse: [0.4, 0.33, 0.18, 12],
  lavaball: [0.5, 0.18, 0.05, 11],
  crystal: [0.25, 0.14, 0.08, 6],
  binary: [0.18, 0.14, 0.12, 6],
  remnant: [0.12, 0.2, 0.2, 9],
  jet: [0.3, 0.24, 0.4, 14],
  village: [0.2, 0.1, 0.03, 4],
  redgiant: [0.5, 0.14, 0.05, 12],
  pulsar: [0.15, 0.25, 0.5, 14],
  star: [0.16, 0.1, 0.04, 4],
  bluestar: [0.05, 0.1, 0.22, 5],
  quasar: [0.3, 0.2, 0.35, 13],
  attractor: [0.5, 0.3, 0.15, 22],
  hole: [0.5, 0.2, 0.06, 16],
  supercluster: [0.2, 0.12, 0.25, 16],
  dashi: [0.5, 0.22, 0.06, 10],
  kingyo: [0.35, 0.1, 0.04, 4],
  teahouse: [0.3, 0.14, 0.05, 7],
  onsen: [0.36, 0.18, 0.06, 11],
  daibutsu: [0.34, 0.22, 0.08, 20],
  senbon: [0.34, 0.12, 0.04, 7],
  suisha: [0.3, 0.15, 0.04, 9],
  hologram: [0.45, 0.2, 0.55, 18],
  neonsign: [0.35, 0.15, 0.4, 8],
  vending: [0.14, 0.2, 0.24, 4],
  coaster: [0.42, 0.18, 0.2, 14],
  carousel: [0.45, 0.28, 0.16, 11],
  tent: [0.3, 0.14, 0.1, 7],
  glasshouse: [0.14, 0.36, 0.26, 11],
  ctower: [0.2, 0.28, 0.4, 13],
  runlight: [0.1, 0.18, 0.32, 3],
  pearl: [0.08, 0.3, 0.26, 4],
  squid: [0.36, 0.16, 0.12, 9],
  jelly: [0.18, 0.16, 0.36, 4],
  coral: [0.26, 0.1, 0.16, 3],
  fort: [0.32, 0.16, 0.05, 9],
  seastatue: [0.24, 0.22, 0.1, 12],
};

/** 物を振り分ける升目の1辺です。NearGround が1度に描く四角と、同じ大きさです。 */
const CELL = 80;
/** 描き足す絵が持つ、四角の数(1辺)です。 */
const CELLS = 8;
/** 1フレームに描く四角の数です。 */
const EACH = 2;

/**
 * 地面の絵を、世界の好きな場所の四角について描くクラスです。物の足元の影と、灯りのにじみも入れます。
 * 影とにじみは、物を升目に振り分けておき、描く四角にかかる分だけを使います。
 */
export class GroundPainter {
  /**
   * @param {THREE.WebGLRenderer} renderer 描画器 @param {object[]} objs 物の一覧 @param {object[]} types 物の種類の一覧
   * @param {number} soft 足元の影の弱さ(0 はっきり、1 なし) @param {object} uniforms 地面の絵のシェーダーに渡す値
   */
  constructor(renderer, objs, types, soft, uniforms) {
    this.r = renderer;
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.rows = objs.map((o) => {
      const g = GLOW[types[o.ti].m] || [0, 0, 0, 0],
        foot = o.r * 1.75,
        R = Math.max(foot, g[3]);
      return [o.x, o.z, R, g[0] * 0.55, g[1] * 0.55, g[2] * 0.55, foot / R];
    });
    this.spots = new SafeMaterial({
      vertexShader:
        'attribute vec3 iP;attribute vec4 iC;uniform vec3 uWin;varying vec2 v;varying vec4 c;void main(){v=position.xy;c=iC;vec2 q=(iP.xy-uWin.xy)/uWin.z;gl_Position=vec4(vec2(q.x,-q.y)+v*iP.z/uWin.z,0.,1.);}',
      fragmentShader: `varying vec2 v;varying vec4 c;uniform float uSp;void main(){float d=length(v);if(d>1.)discard;float g=pow(1.-d,2.);gl_FragColor=vec4(c.rgb*g,(1.-uSp)*smoothstep(c.a,c.a*.25,d)*.8);}`,
      uniforms: { uSp: { value: soft }, uWin: { value: new THREE.Vector3() } },
      transparent: true,
      depthTest: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneFactor,
      blendEquation: THREE.AddEquation,
    });
    this.land = new SafeMaterial({
      vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: BAKE_FS,
      uniforms: { ...uniforms, uAt: { value: new THREE.Vector2() }, uHalf: { value: 1 }, uOcc: { value: null } },
      depthTest: false,
    });
    this.landScene = new THREE.Scene();
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.land);
    this.quad.frustumCulled = false;
    this.landScene.add(this.quad);
    this.occ = null;
    this.bins = null;
  }
  /** その四角にかかる物を集めます。@param {number} x 真ん中X @param {number} z 真ん中Z @param {number} half 半分の幅 @returns {number[][]} 物の一覧 */
  _near(x, z, half) {
    if (half > CELL) return this.rows;
    if (!this.bins) {
      this.bins = new Map();
      for (const q of this.rows)
        for (let i = Math.floor((q[0] - q[2]) / CELL); i <= Math.floor((q[0] + q[2]) / CELL); i++)
          for (let j = Math.floor((q[1] - q[2]) / CELL); j <= Math.floor((q[1] + q[2]) / CELL); j++) {
            const k = `${i},${j}`;
            if (this.bins.has(k)) this.bins.get(k).push(q);
            else this.bins.set(k, [q]);
          }
    }
    return this.bins.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`) || [];
  }
  /**
   * 四角を1つ描きます。描く先は、画像の全体か、rect で決めた一部です。
   * @param {THREE.WebGLRenderTarget} target 描く先 @param {number} x 真ん中X @param {number} z 真ん中Z @param {number} half 半分の幅 @param {number} fine 影の画像の1辺 @param {number[]} [rect] 描く先の [左, 下, 幅, 高さ](画素)
   */
  paint(target, x, z, half, fine, rect) {
    const r = this.r,
      rows = this._near(x, z, half);
    if (this.occ?.width !== fine) {
      this.occ?.dispose();
      this.occ = new THREE.WebGLRenderTarget(fine, fine, { depthBuffer: false });
    }
    const g = new THREE.InstancedBufferGeometry(),
      P = new Float32Array(rows.length * 3),
      C = new Float32Array(rows.length * 4);
    rows.forEach((q, i) => {
      P.set(q.slice(0, 3), i * 3);
      C.set(q.slice(3), i * 4);
    });
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setAttribute('iP', new THREE.InstancedBufferAttribute(P, 3));
    g.setAttribute('iC', new THREE.InstancedBufferAttribute(C, 4));
    g.instanceCount = rows.length;
    const me = new THREE.Mesh(g, this.spots),
      sc = new THREE.Scene();
    me.frustumCulled = false;
    sc.add(me);
    this.spots.uniforms.uWin.value.set(x, z, half);
    r.setRenderTarget(this.occ);
    r.setClearColor(0, 0);
    r.clear();
    if (rows.length) r.render(sc, this.cam);
    this.land.uniforms.uAt.value.set(x, z);
    this.land.uniforms.uHalf.value = half;
    this.land.uniforms.uOcc.value = this.occ.texture;
    if (rect) {
      target.viewport.set(...rect);
      target.scissor.set(...rect);
      target.scissorTest = true;
    }
    const auto = r.autoClear;
    r.autoClear = false;
    r.setRenderTarget(target);
    r.render(this.landScene, this.cam);
    r.autoClear = auto;
    g.dispose();
  }
  /** 使い終わった資源を解放します。 */
  dispose() {
    this.occ?.dispose();
    this.spots.dispose();
    this.land.dispose();
    this.quad.geometry.dispose();
  }
}

/**
 * 見ている場所のまわりの地面を、細かく描いて持ちつづけるクラスです。
 * 1枚の画像を8×8の四角に分け、見ている場所が動くと、離れた四角を、新しく入る四角で上書きします。
 * 画像は繰り返して貼るため、四角の置き場所は、世界の位置だけで決まります。
 */
export class NearGround {
  /** @param {THREE.WebGLRenderer} renderer 描画器 @param {GroundPainter} painter 地面を描くもの @param {{bake:number,aniso:number}} quality 画質 */
  constructor(renderer, painter, quality) {
    this.r = renderer;
    this.painter = painter;
    this.px = quality.bake / CELLS;
    this.target = new THREE.WebGLRenderTarget(quality.bake, quality.bake, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    this.target.texture.anisotropy = quality.aniso;
    this.target.texture.wrapS = this.target.texture.wrapT = THREE.RepeatWrapping;
    /** 使ってよい範囲です。x・y は真ん中、z は半分の幅(0 なら使いません)、w は画像1枚分の世界の幅です。 */
    this.window = new THREE.Vector4(0, 0, 0, CELL * CELLS);
    /** 置き場所ごとに、いま入っている四角の番号です。 */
    this.held = new Map();
  }
  /** 見ている場所に合わせて、足りない四角を、近いものから描きます。はじめて使うときは、まとめて描きます。@param {number} x 位置X @param {number} z 位置Z */
  follow(x, z) {
    const i0 = Math.round(x / CELL) - CELLS / 2,
      j0 = Math.round(z / CELL) - CELLS / 2,
      miss = [];
    // 窓の外側の縁までの、いちばん短い距離です
    let half = Math.min(x - i0 * CELL, (i0 + CELLS) * CELL - x, z - j0 * CELL, (j0 + CELLS) * CELL - z);
    for (let i = i0; i < i0 + CELLS; i++)
      for (let j = j0; j < j0 + CELLS; j++)
        if (this.held.get(this._slot(i, j)) !== `${i},${j}`) {
          const d = Math.max(Math.abs((i + 0.5) * CELL - x), Math.abs((j + 0.5) * CELL - z)) - CELL / 2;
          miss.push({ i, j, d });
        }
    miss.sort((a, b) => a.d - b.d);
    // 半分以上が足りないときは、場所が大きく変わったときです。荒い絵を長く見せないように、まとめて描きます
    const n = miss.length > (CELLS * CELLS) / 2 ? miss.length : EACH;
    if (miss.length) {
      const old = this.r.getRenderTarget();
      for (const q of miss.splice(0, n)) this._paint(q.i, q.j);
      this.r.setRenderTarget(old);
    }
    for (const q of miss) half = Math.min(half, q.d);
    this.window.set(x, z, Math.max(0, half), CELL * CELLS);
  }
  /** 四角の置き場所です。@param {number} i 横の番号 @param {number} j 奥の番号 @returns {number} */
  _slot(i, j) {
    const m = (v) => ((v % CELLS) + CELLS) % CELLS;
    // 画像の縦は、世界の奥行きと逆向きです
    return m(i) + m(-j - 1) * CELLS;
  }
  /** 四角を1つ描きます。@param {number} i 横の番号 @param {number} j 奥の番号 */
  _paint(i, j) {
    const s = this._slot(i, j),
      p = this.px;
    this.painter.paint(this.target, (i + 0.5) * CELL, (j + 0.5) * CELL, CELL / 2, 256, [(s % CELLS) * p, Math.floor(s / CELLS) * p, p, p]);
    this.held.set(s, `${i},${j}`);
  }
  /** 使い終わった資源を解放します。 */
  dispose() {
    this.target.dispose();
    this.painter.dispose();
  }
}
