import { Assets } from '../Assets.js';
import * as THREE from 'three';
import { SafeMaterial } from './SafeMaterial.js';
import { WorldView, lookAt } from './World.js';
import './TrueLooks.js';
import { SerpentView } from './SerpentView.js';
import { SkyDragon } from './SkyDragon.js';
import { TitanView } from './TitanView.js';
import { ShardView, SHARD_RGB } from './ShardView.js';
import { DragonShow } from './DragonShow.js';
import { Fx, GOLD } from './Fx.js';
import { ArtsView } from './ArtsView.js';
import { Post } from './Post.js';
import { Portraits } from './Portraits.js';
import { Builder, FOES, BOSSES } from './Models.js';
import { NOISE, LIGHT } from './glsl.js';
import { damp, clamp, smooth } from '../sim/math.js';
import { DRAGON_ARTS } from '../sim/DragonArts.js';
import { awakeOf } from '../sim/Wardrobe.js';
import { rimNear } from '../sim/threats.js';
import { GOOD } from '../sim/Foes.js';
import { VOID_TITAN } from '../sim/Titan.js';
import { HydraView } from './HydraView.js';
import { KEEP, Sightline } from './Sightline.js';

/** 虚空ノ龍の節の演出に使う、紫の光です。 */
const VOID_RGB = [1.3, 0.6, 2.1];
/** 第2の姿の舞台の外の、虚無の色です。 */
const VOID_AIR = new THREE.Color(0x020106);
/** 避けられなかったときに、顔を大写しにする秒数です。App は、この間だけゲームを止めます。 */
export const MAW_TIME = 0.62;
/** 第2の姿の虚空ノ龍の、鰭の大きさです。体と技の印が隠れないように、ふつうの龍より小さくします。 */
const APEX_FIN = 0.62;
/** 第2の姿と戦う間に、カメラを引く割合です。 */
const APEX_ZOOM = 0.42;
/** 夢幻大蛇との戦いで長さが伸びるほど、自分の龍を太く見せる割合です。見た目だけで、当たる大きさは変わりません。 */
const VAST_BODY = 1.5;
/** 夢幻大蛇と戦う間に、カメラを引く割合です。 */
const HYDRA_ZOOM = 0.9;
/** カメラの引き具合を決める体の大きさの下限と、虚空ノ龍の長さを数える上限です。短い龍には寄らず、短さがそのまま見えるようにします。 */
const SPAN = [1, 1.36];
/** 無限龍戦のカメラの引き方です。len は体の長さから数える分の上限、max は全体の上限です。体が限りなく伸びても、まわりの技を読める近さを保ちます。 */
const DUEL_SPAN = { len: 1.6, max: 3 };
/**
 * 長くなった体が、頭から尾まで画面に収まるように、カメラを引くための値です。
 * from から full まで体が長くなる間に、引き始めます(大きさ1の龍の何倍か)。無限龍戦と虚空ノ龍では、soon 倍の短さから引きます。ahead は、頭の先に空ける長さ、most・vast・apex は、引く倍率の上限(ふつうの旅、無限龍戦と虚空ノ龍、第2の姿との戦い)です。
 * out と back は、引く速さと戻る速さです。輪を描くたびに画面が揺れないように、ゆっくり戻します。
 */
const FIT = { from: 1.5, full: 2.4, soon: 0.6, ahead: 42, room: 1.08, most: 1.9, vast: 2.8, apex: 1.4, out: 1.5, back: 0.3 };
/**
 * 頭を、画面の中央の近くに映すための値です。body は、体の真ん中へ寄せる割合、whole は、全身を収めるために、全身の真ん中へ寄せる割合の上限です。
 * lead は、進む先を何秒分先まで見るか、down は、画面の下へ進むときに足す割合です(斜めに見下ろすと、画面の下側ほど、見える地面が狭いためです)。
 * keep は、頭が中央から離れてよい限りです(画面の中央が0、端が1。横と縦)。
 */
const HEAD = { body: 0.06, whole: 0.14, lead: 0.16, down: 0.1, keep: [0.19, 0.19] };
/** 遠くに小さく映る龍の、節を減らす割合の上限です。 */
const COARSE = 2.6;
/** 長く伸びつづける龍の、体の節の上限です。long は自分の龍、foe は無限龍戦の敵の龍です。 */
const JOINTS = { long: 1008, foe: 504 };
/** 番人の頭を収める高さ(画面の中心が0、上の端が1)と、そのためにカメラを引く倍率の上限です。 */
const TOP = 0.56,
  PULL = 1.55;

/** 画質の段階です。res は解像度の倍率、msaa は輪郭の段階、bake は地面の絵の大きさです。 */
export const QUALITY = {
  high: { res: 1, msaa: 4, bake: 4096, aniso: 8, mist: 1 },
  mid: { res: 0.85, msaa: 2, bake: 2048, aniso: 4, mist: 0.8 },
  low: { res: 0.66, msaa: 0, bake: 2048, aniso: 2, mist: 0 },
};

/** 空を龍が横切る間に、カメラを引く倍率です。龍が隠す分より、見える町のほうが広くなります。 */
const SKY_WIDE = 1.3;
/** 自分の龍が隠れないように見下ろす角度を変えるときの、いちばん速い動きです(1秒あたりのラジアン)。 */
const SWAY = { up: 0.6, down: 0.3 };
/** ゲームの状態を、画面に描くクラスです。カメラ・明かり・演出もここで扱います。 */
export class View {
  /** @param {HTMLCanvasElement} canvas 描画先 @param {string} q 画質 */
  constructor(canvas, q = 'high') {
    this.canvas = canvas;
    this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: false });
    this.r.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.r.toneMapping = THREE.NoToneMapping;
    THREE.ColorManagement.enabled = true;
    /** 敵の龍の体です。鍵は、計算側の龍(Rival)です。 */
    this.rivals = new Map();
    this.quality = QUALITY[q];
    this.qname = q;
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(40, 16 / 9, 1, 900);
    this.dyn = 1;
    this.shakeAmp = 1;
    this.lightRT = new THREE.WebGLRenderTarget(256, 256, { type: THREE.HalfFloatType, depthBuffer: false });
    this.shared = {
      uTime: { value: 0 },
      /** 自分の龍だけの時刻です。刻止めの間も進みます。 */
      uLive: { value: 0 },
      uLight: { value: this.lightRT.texture },
      uLightO: { value: new THREE.Vector4(0, 0, 200, 0) },
      uFocus: { value: new THREE.Vector3() },
      uFogR: { value: new THREE.Vector2(50, 100) },
      /** 巨大な体と外壁を透かして、自分の龍を見せる所です(x・z・広さの並び)。 */
      uKeep: { value: KEEP.map(() => new THREE.Vector3()) },
      /** 自分の龍の、光の色です。輪の予告・弾返し・影の印が、同じ色を使います。 */
      uOwn: { value: new THREE.Vector3(1, 0.66, 0.24) },
    };
    this._lights();
    this.fx = new Fx(this.shared, this.scene);
    /** 夢幻大蛇の、12の首の見た目です。 */
    /** 色の計算に使う、使い回しの入れ物です。 */
    this.tone = new THREE.Vector3();
    this.hydra = new HydraView(this.shared, this.scene);
    /** 界の龍の技の見た目です。 */
    this.arts = new ArtsView(this.shared, this.scene, this.fx);
    this.post = new Post(this.r, 1280, 720, this.quality.msaa);
    /** 龍を選ぶ画面で使う、龍の絵です。 */
    this.portraits = new Portraits(this.r);
    this.show = new DragonShow(this.r);
    this.focus = new THREE.Vector3();
    /** 顔の大写しを始めてからの秒数です。見せていないときは null です。 */
    this.maw = null;
    this.trauma = 0;
    this.kick = 0;
    this.zoom = 1;
    this.fade = { flash: 0, ab: 0, blur: 0, hurt: 0, dark: 0 };
    this.foeMeshes = {};
    this.foeMat = this._foeMat();
    this.bossG = null;
    /** 日輪の、削った跡の奥に見える宇宙の画像です。 */
    this.cosmos = null;
    this.world = null;
    this.next = null;
    this.time = 0;
    this.live = 0;
    /** 刻止めの効き具合(0〜1)と、解けた瞬間の波の広がりです。 */
    this.still = 0;
    this.wave = 9;
    /** 刻止めのあと、無敵の点滅を出さない残りの秒数です。 */
    this.calm = 0;
    this.fogC = new THREE.Color();
    this.preview = this._preview(this.shared.uOwn);
    /** 敵の龍に囲まれかけている場所の予告です。 */
    this.danger = this._preview({ value: new THREE.Vector3(1, 0.12, 0.4) });
    this.shade = null;
    this.resize();
  }
  /** 宇宙の画像を読み込みます。@param {string} url 場所 @returns {Promise<void>} */
  async load(url) {
    const t = await new THREE.TextureLoader().loadAsync(Assets.url(url));
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    t.colorSpace = THREE.NoColorSpace;
    this.cosmos = t;
  }
  /** 明かりの地図の描画を用意します。 */
  _lights() {
    const n = 220,
      g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    this.la = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.lc = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('iP', this.la);
    g.setAttribute('iC', this.lc);
    this.ln = n;
    const m = new THREE.Mesh(
      g,
      new SafeMaterial({
        transparent: true,
        depthTest: false,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexShader: 'attribute vec3 iP,iC;varying vec2 v;varying vec3 c;void main(){v=position.xy;c=iC;gl_Position=vec4(iP.xy+v*iP.z,0.,1.);}',
        fragmentShader: 'varying vec2 v;varying vec3 c;void main(){float d=length(v);if(d>1.)discard;float a=pow(1.-d,2.2);gl_FragColor=vec4(c*a,1.);}',
      }),
    );
    m.frustumCulled = false;
    this.lm = m;
    this.ls = new THREE.Scene();
    this.ls.add(m);
    this.lcam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }
  /** 輪が閉じる前の予告の描画を用意します。@param {{value:THREE.Vector3}} uC 色の uniform @returns {THREE.Mesh} 予告の面 */
  _preview(uC) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(420 * 9), 3).setUsage(THREE.DynamicDrawUsage));
    const m = new THREE.Mesh(
      g,
      new SafeMaterial({
        transparent: true,
        depthWrite: false,
        depthTest: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: { uA: { value: 0 }, uC, uTime: this.shared.uTime },
        vertexShader: 'varying vec3 w;void main(){w=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
        fragmentShader: `varying vec3 w;uniform float uA,uTime;uniform vec3 uC;${NOISE}void main(){float s=smoothstep(.35,.5,abs(fract((w.x+w.z)*.09-uTime*.9)-.5));gl_FragColor=vec4(uC*uA*(.1+.26*s),1.);}`,
      }),
    );
    m.frustumCulled = false;
    m.renderOrder = 4;
    this.scene.add(m);
    return m;
  }
  /** 敵と主に使う材質を作ります。 */
  _foeMat() {
    this.fu = {
      uTime: this.shared.uTime,
      uLight: this.shared.uLight,
      uLightO: this.shared.uLightO,
      uFocus: this.shared.uFocus,
      uFogR: this.shared.uFogR,
      uFog: { value: new THREE.Color(0) },
      uSky: { value: new THREE.Color(0x6a74b0) },
      uGrd: { value: new THREE.Color(0x201828) },
    };
    const fs = `varying vec3 vC,vN,vW;varying float vE;varying vec3 vA;uniform vec3 uSky,uGrd;${LIGHT}void main(){vec3 N=normalize(vN);if(!gl_FrontFacing)N=-N;vec3 V=normalize(cameraPosition-vW);vec3 L=mix(uGrd,uSky,N.y*.5+.5)*1.25+vec3(.62,.66,.9)*max(dot(N,normalize(vec3(-.45,.75,.42))),0.)+lightAt(vW.xz)*.9;float fr=pow(1.-max(dot(N,V),0.),2.2);vec3 c=vC*L+vC*vE+vec3(1.,.2,.5)*fr*.85*vA.z;c=mix(c,vec3(.6,.9,1.3)*(.35+fr),vA.y);c+=vec3(1.7,1.25,.95)*vA.x;gl_FragColor=vec4(fogIt(c,vW),1.);}`;
    const mk = (inst) =>
      new SafeMaterial({
        side: THREE.DoubleSide,
        uniforms: inst ? this.fu : { ...this.fu, uA: { value: new THREE.Vector3(0, 0, 1) } },
        fragmentShader: fs,
        vertexShader: `attribute vec3 color;attribute float aE;${inst ? 'attribute vec3 iA;' : 'uniform vec3 uA;'}varying vec3 vC,vN,vW,vA;varying float vE;void main(){vC=color;vE=aE;vA=${inst ? 'iA' : 'uA'};mat4 m=modelMatrix${inst ? '*instanceMatrix' : ''};vec4 w=m*vec4(position,1.);vW=w.xyz;vN=normalize(mat3(m)*normal);gl_Position=projectionMatrix*viewMatrix*w;}`,
      });
    this.bossMat = mk(false);
    return mk(true);
  }
  /** 画面の大きさに合わせます。 */
  resize() {
    const w = innerWidth,
      h = innerHeight,
      k = Math.min(1, 2560 / (w * (window.devicePixelRatio || 1))) * (window.devicePixelRatio || 1);
    this.r.setPixelRatio(1);
    const cw = Math.round(w * Math.min(k, 1.5)),
      ch = Math.round(h * Math.min(k, 1.5));
    this.r.setSize(cw, ch, false);
    this.cam.aspect = w / h;
    this._aside();
    this.cw = cw;
    this.ch = ch;
    this._res();
  }
  /**
   * 画面の中で、龍が泳ぐ真ん中の位置をずらします。言葉を重ねる場面で、龍が隠れないようにするためです。
   * @param {number} x 右へずらす量(画面の幅が1) @param {number} y 上へずらす量(画面の高さが1)
   */
  aside(x, y) {
    this.shift = [x, y];
    this._aside();
  }
  /** ずらす量を、カメラに反映します。 */
  _aside() {
    const [x, y] = this.shift || [0, 0],
      w = innerWidth,
      h = innerHeight;
    if (x || y) this.cam.setViewOffset(w, h, -x * w, y * h, w, h);
    else this.cam.clearViewOffset();
    this.cam.updateProjectionMatrix();
  }
  /** 解像度の倍率を反映します。 */
  _res() {
    const s = this.quality.res * this.dyn;
    this.post.resize(Math.max(320, Math.round(this.cw * s)), Math.max(180, Math.round(this.ch * s)), this.quality.msaa);
  }
  /** 画質を変えます。@param {string} q high・mid・low */
  setQuality(q) {
    if (q === this.qname) return;
    this.qname = q;
    this.quality = QUALITY[q];
    this.dyn = 1;
    this._res();
  }
  /** 自動調整の結果を反映します。@param {string} q 画質 @param {number} dyn 解像度の割合(0.5〜1) */
  pace(q, dyn) {
    this.setQuality(q);
    if (Math.abs(this.dyn - dyn) < 1e-6) return;
    this.dyn = dyn;
    this._res();
  }
  /** 新しいゲームを始めるときに、描画を作り直します。@param {import('../sim/Game.js').Game} game ゲーム */
  start(game) {
    this.game = game;
    // 前の世界と龍は、新しい世界を描いたあとで捨てます。先に捨てると、同じシェーダーを作り直すことになり、再挑戦が遅くなります
    this._sweep();
    this.trash = [this.world, this.next, this.dragon].filter(Boolean);
    for (const v of this.trash) v.group.removeFromParent();
    this.hydra.update(null);
    this.next = null;
    for (const v of this.rivals.values()) v.dispose();
    this.rivals.clear();
    if (this.film) this.cut();
    this._shadeOff();
    this.fx.clear();
    this.arts.clear();
    this._bossOff();
    const f = game.look;
    this.dragon = this._body(game);
    this.still = 0;
    this.wave = 9;
    /** 敵の龍が時を止めている、残りの秒数(実時間)と、その度合いです。 */
    this.iced = 0;
    this.foeStill = 0;
    this._hue(f);
    this.scene.add(this.dragon.group);
    this.world = this._world(game);
    this.fogC.set(lookAt(game.stage).fog);
    this.focus.set(game.d.x, 0, game.d.z);
    this._foes(game.stage.ground);
    if (!this.warmed) {
      this.warmed = true;
      this.arts.warm(this.r, this.cam);
    }
    this.fit = null;
    this.lift = 0;
    this.thin = 0;
    this.zoom = game.boss?.heads ? 1.1 + HYDRA_ZOOM : 1;
    this.fade.dark = 0;
    this.warp = 0;
  }
  /** 自分の龍の光や粒に使う色を決めます。時を止めている間は、覚醒した色に変わります。@param {object} look 色 */
  _hue(look) {
    this.worn = look;
    this.glow = look.glow;
    this.shared.uOwn.value.set(...look.glow);
    /** アナザーカラーの演出に使う、2つ目の色(ひれの色)です。いつもの色の龍では null で、演出も出しません。 */
    this.gala = look.grand ? new THREE.Color(look.fin).toArray().map((v) => v * 0.95 + 0.03) : null;
  }
  /** 使い終えた世界と龍を捨てます。 */
  _sweep() {
    for (const v of this.trash || []) v.dispose();
    this.trash = null;
  }
  /** 世界の描画を1つ作ります。 */
  _world(g) {
    const w = new WorldView({ renderer: this.r, shared: this.shared, cosmos: this.cosmos, quality: this.quality }, g);
    this.scene.add(w.group);
    return w;
  }
  /** 敵の形を、世界に合わせて用意します。 */
  _foes(i) {
    for (const k in this.foeMeshes) {
      this.scene.remove(this.foeMeshes[k]);
      this.foeMeshes[k].geometry.dispose();
    }
    this.foeMeshes = {};
    const set = { ...FOES.machine, ...(i === 0 ? FOES.town : i >= 4 ? FOES.cosmic : {}), gold: FOES.gold, lamp: FOES.lamp };
    for (const k in set) {
      const b = new Builder();
      set[k](b);
      const g = b.done(),
        n = 120,
        m = new THREE.InstancedMesh(g, this.foeMat, n);
      g.setAttribute('iA', new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
      m.count = 0;
      m.frustumCulled = false;
      this.foeMeshes[k] = m;
      this.scene.add(m);
    }
  }
  /** 画面を揺らします。@param {number} v 強さ(0〜1) */
  shake(v) {
    // 小さな揺れが続いても、積み重なって揺れつづけないように、強いほうに少しだけ足します
    this.trauma = Math.min(1, Math.max(this.trauma, v) + 0.25 * Math.min(this.trauma, v));
  }
  /** 主の描画を消します。 */
  _bossOff() {
    if (this.bossG) {
      this.scene.remove(this.bossG);
      this.bossG.traverse((o) => {
        o.geometry?.dispose();
        if (o.material !== this.bossMat) o.material?.dispose();
      });
      this.bossG = null;
    }
  }
  /** 頭上を横切る龍の描画を消します。 */
  _shadeOff() {
    this.shade?.dispose();
    this.shade = null;
  }
  /** 主の描画を作ります。番人は置物の形です。界の龍の体は _lords が受け持ちます。@param {object} def 定義 */
  _bossOn(def) {
    this._bossOff();
    if (def.look) return;
    const G = new THREE.Group();
    this.bossParts = [];
    if (BOSSES[def.id]) {
      const { body, parts } = BOSSES[def.id]();
      G.add(new THREE.Mesh(body, this.bossMat));
      for (const p of parts) {
        const m = new THREE.Mesh(p.geo, this.bossMat);
        m.position.set(...p.at);
        m.rotation.y = p.ry || 0;
        m.ry = p.ry || 0;
        m.anim = p.anim;
        G.add(m);
        this.bossParts.push(m);
      }
    } else {
      const sun = def.id === 'sun',
        u = { uTime: this.shared.uTime, uHit: { value: 0 }, uR: { value: 0 } };
      const s = new THREE.Mesh(
        new THREE.SphereGeometry(1, 48, 32),
        new SafeMaterial({
          uniforms: u,
          vertexShader:
            'varying vec3 p,n,w;void main(){p=position;n=normalize(mat3(modelMatrix)*normal);vec4 q=modelMatrix*vec4(position,1.);w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}',
          fragmentShader: sun
            ? `varying vec3 p,n,w;uniform float uTime,uHit,uR;${NOISE}void main(){vec2 q=vec2(atan(p.z,p.x)*2.2,p.y*3.);float f=fbm(q*1.6+uTime*.12+fbm(q*2.4-uTime*.2)*1.6);float fr=pow(1.-max(dot(n,normalize(cameraPosition-w)),0.),2.);vec3 c=mix(vec3(.5,.06,.005),vec3(1.25,.52,.1),smoothstep(.3,.68,f));c+=vec3(1.4,.5,.12)*fr*.9;c=mix(c,vec3(2.6,.35,.5)*f*1.6,uR*.6);gl_FragColor=vec4(c+uHit*2.,1.);}`
            : `varying vec3 p,n,w;uniform float uTime,uHit;void main(){float fr=pow(1.-max(dot(n,normalize(cameraPosition-w)),0.),5.);gl_FragColor=vec4(vec3(1.8,1.1,.5)*fr*1.6+uHit*vec3(1.6,.6,1.8),1.);}`,
        }),
      );
      s.position.y = sun ? 0.9 : 1.1;
      G.add(s);
      G.u = u;
      s.spin = sun ? 0.12 : 0;
      const q = new THREE.Mesh(
        new THREE.PlaneGeometry(2, 2),
        new SafeMaterial({
          uniforms: u,
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          vertexShader: 'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.);}',
          fragmentShader: sun
            ? `varying vec2 v;uniform float uTime,uR;${NOISE}void main(){float d=length(v),a=atan(v.y,v.x);float r=fbm(vec2(a*3.+sin(a*2.),d*3.-uTime*.8));float k=smoothstep(1.,.36,d)*(.18+.95*pow(r,2.)*1.7);k+=exp(-abs(d-.42)*15.)*.6;gl_FragColor=vec4(mix(vec3(1.,.34,.06),vec3(1.1,.12,.25),uR*.7)*k*.6,1.);}`
            : `varying vec2 v;uniform float uTime;${NOISE}void main(){float d=length(v),a=atan(v.y,v.x);float s=swirl(a,2.,d*9.-uTime*2.6,d*14.);float k=smoothstep(.31,.37,d)*smoothstep(1.,.42,d);vec3 c=mix(vec3(1.5,.95,.45),vec3(.8,.12,.3),smoothstep(.36,.8,d));gl_FragColor=vec4(c*k*pow(s*1.5,1.6)*.8,1.);}`,
        }),
      );
      q.rotation.x = -Math.PI / 2 + (sun ? 0.5 : 0.3);
      q.scale.setScalar(sun ? 2.35 : 3.1);
      q.position.y = sun ? 0.9 : 1.1;
      G.add(q);
      if (!sun) {
        const h = q.clone();
        h.rotation.x = -0.35;
        h.scale.setScalar(1.75);
        G.add(h);
      }
    }
    /** 番人の頭の高さです。体の半径を1とした値で、番人ごとに違います。 */
    G.tall = Math.max(
      ...G.children.map((m) => {
        if (m.geometry.type === 'PlaneGeometry') return 0;
        m.geometry.computeBoundingBox();
        return m.position.y + m.geometry.boundingBox.max.y;
      }),
    );
    this.bossG = G;
    G.hit = 0;
    this.scene.add(G);
  }

  /** 円く立ちのぼる光の幕を出します。@param {number} x 中心X @param {number} z 中心Z @param {number} r 半径 @param {number} h 高さ @param {number[]} c 色 @param {number} dur 秒 */
  _halo(x, z, r, h, c, dur) {
    const p = [];
    for (let i = 0; i < 40; i++) p.push(x + Math.cos((i / 40) * 6.283) * r, z + Math.sin((i / 40) * 6.283) * r);
    this.fx.curtain(p, 1, h, c, dur);
  }
  /** アナザーカラーの龍が輪を閉じたときの演出です。外側に2色目の幕を重ね、光の粒を輪にそって巻き上げます。@param {object} e loop の出来事 @param {number} g 大きさ */
  _gala(e, g) {
    const { fx } = this,
      P = e.poly,
      m = P.length / 2;
    fx.curtain(P, e.k * 1.14, (e.src === 'tail' ? 17 : 11) * g, this.gala, 1.3);
    const n = Math.min(120, 40 + e.n);
    for (let i = 0; i < n; i++) {
      const j = Math.floor((i / n) * m) * 2,
        q = ((j / 2 + 2) % m) * 2,
        x = e.cx + (P[j] - e.cx) * e.k * 1.08,
        z = e.cz + (P[j + 1] - e.cz) * e.k * 1.08,
        l = Math.hypot(P[q] - P[j], P[q + 1] - P[j + 1]) || 1,
        s = (10 + (i % 5) * 3) * g;
      fx.p(
        x,
        0.8 * g,
        z,
        [((P[q] - P[j]) / l) * s, (9 + (i % 7) * 2.4) * g, ((P[q + 1] - P[j + 1]) / l) * s],
        i % 2 ? this.gala : this.glow,
        1.3 + (i % 3) * 0.3,
        1.15 * g,
        -5 * g,
      );
    }
  }
  /** アナザーカラーの龍の体に、2色の光の粒をらせん状に流します。@param {import('../sim/Game.js').Game} game ゲーム @param {number} g 大きさ */
  _stream(game, g) {
    const B = game.bodyPts;
    for (let i = 0; i < 2; i++) {
      const k = 1 + Math.floor((this.time * 26 + i * 35) % 70),
        a = Math.atan2(B[k * 2 - 1] - B[k * 2 + 1], B[k * 2 - 2] - B[k * 2]) + 1.5708,
        u = this.time * 9 + i * 3.14,
        w = Math.sin(u) * 2.6 * g;
      this.fx.p(
        B[k * 2] + Math.cos(a) * w,
        (2.2 + Math.cos(u) * 1.6) * g,
        B[k * 2 + 1] + Math.sin(a) * w,
        [Math.cos(a) * w * 0.8, 2.5 * g, Math.sin(a) * w * 0.8],
        i ? this.gala : this.glow,
        1.1,
        0.85 * g,
        1,
      );
    }
  }
  /** 熾火で燃え上がった体から、炎と火の粉を立ちのぼらせます。@param {import('../sim/Game.js').Game} game ゲーム @param {number} g 大きさ */
  _blaze(game, g) {
    const B = game.bodyPts;
    for (let i = 0; i < 9; i++) {
      const k = Math.floor(Math.random() * game.bodyN),
        c = i % 3 ? this.glow.map((v) => v * 1.5) : [1.5, 1.25, 0.8];
      this.fx.p(
        B[k * 2] + (Math.random() - 0.5) * 2.6 * g,
        (2 + Math.random() * 2) * g,
        B[k * 2 + 1] + (Math.random() - 0.5) * 2.6 * g,
        [(Math.random() - 0.5) * 5 * g, (9 + Math.random() * 12) * g, (Math.random() - 0.5) * 5 * g],
        c,
        0.7,
        (1.4 + Math.random()) * g,
        4,
      );
    }
  }
  /**
   * 起きたことを、見た目の演出に変えます。
   * @param {object} e 出来事
   */
  on(e) {
    const fx = this.fx,
      g = this.game.d.g,
      G = this.glow;
    switch (e.type) {
      case 'loop': {
        const src = e.src,
          main = src === 'loop' || src === 'tail',
          col = src === 'echo' || src === 'shadow' ? G.map((v) => v * 1.1) : src === 'tail' ? G.map((v) => v * 1.4 + 0.15) : G;
        this.world.addCut(e.poly, e.k, this.time);
        // 刻止めが解けたときは、光の幕の代わりに、世界の欠けた穴(ArtsView の NullLook)が見えるようにします
        if (e.erase) {
          this.world.addCut(e.poly, e.k * 1.05, this.time);
          break;
        }
        fx.curtain(e.poly, e.k, (src === 'tail' ? 11 : 6.5) * g, col, src === 'tail' ? 1.2 : 0.85);
        fx.light(
          e.cx,
          e.cz,
          e.rad * 2.3,
          col.map((c) => c * (main ? 2 : 1.1)),
          0.7,
        );
        const n = Math.min(110, 18 + e.n * 2);
        for (let i = 0; i < n; i++) {
          const j = Math.floor((Math.random() * e.poly.length) / 2) * 2,
            x = e.cx + (e.poly[j] - e.cx) * e.k,
            z = e.cz + (e.poly[j + 1] - e.cz) * e.k,
            a = Math.atan2(z - e.cz, x - e.cx),
            s = (4 + Math.random() * 14) * g;
          fx.p(
            x,
            0.6 * g,
            z,
            [Math.cos(a) * s, (6 + Math.random() * 14) * g, Math.sin(a) * s],
            [col[0] * 1.2, col[1], col[2]],
            0.6 + Math.random() * 0.9,
            (0.5 + Math.random() * 0.9) * g,
            -16 * g,
          );
        }
        if (this.gala && main) this._gala(e, g);
        if (main) {
          this.shake(clamp(0.16 + e.n * 0.008 + e.big * 0.05, 0, 0.62));
          this.kick = clamp(0.03 + e.n * 0.0012, 0, 0.13);
          this.fade.ab = Math.max(this.fade.ab, clamp(e.n * 0.0004, 0.002, 0.018));
          if (e.n >= 5) this.dragon.flash();
          if (e.n >= 40 || src === 'tail') this.fade.flash = Math.max(this.fade.flash, src === 'tail' ? 0.2 : 0.13);
        }
        break;
      }
      case 'bite':
        fx.burst(e.x, 1.4 * g, e.z, Math.min(8, 2 + e.n * 2), G, 8 * g, 0.5, 0.5 * g, -10);
        break;
      case 'kill':
        fx.burst(e.x, 1.6 * g, e.z, e.kind === 'gold' ? 60 : 13, GOOD.has(e.kind) ? [1.5, 1.05, 0.4] : [1.3, 0.24, 0.6], 13 * g, 0.7, 0.8 * g);
        fx.light(e.x, e.z, 8 * g, GOOD.has(e.kind) ? [2, 1.3, 0.5] : [1.3, 0.2, 0.6], 0.35);
        break;
      case 'block':
        fx.burst(e.x, 1.8 * g, e.z, 3, G, 9 * g, 0.3, 0.5 * g);
        break;
      case 'ice':
        fx.burst(e.x, 1.6 * g, e.z, 3, [0.6, 0.95, 1.4], 6 * g, 0.5, 0.5 * g);
        break;
      case 'spark':
        fx.burst(e.x, 1.6 * g, e.z, 8, [1.5, 0.7, 0.25], 13 * g, 0.4, 0.7 * g);
        fx.light(e.x, e.z, 7 * g, [1.6, 0.7, 0.2], 0.25);
        break;
      case 'crack':
        fx.burst(e.o.x, e.o.r * 0.8, e.o.z, 7, [1.1, 0.62, 0.22], 8 * g, 0.6, 0.55 * g);
        break;
      case 'boom':
        fx.burst(e.x, 0.6 * g, e.z, 26, [1.5, 0.3, 0.5], 19 * g, 0.7, 1 * g);
        fx.light(e.x, e.z, e.r * 2.6, [2.2, 0.4, 0.8], 0.4);
        this.shake(0.14);
        break;
      case 'meteor':
        fx.meteor(e.x, e.z, e.t, g);
        break;
      case 'meteorHit': {
        const p = [];
        for (let i = 0; i < 26; i++) {
          const a = (i / 26) * 6.283,
            r = e.r * (0.86 + 0.24 * Math.sin(i * 2.7));
          p.push(e.x + Math.cos(a) * r, e.z + Math.sin(a) * r);
        }
        this.world.addCut(p, 0.85, this.time);
        fx.burst(e.x, 1, e.z, 42, [1.6, 0.8, 0.3], 24 * g, 0.9, 1.1 * g);
        fx.light(e.x, e.z, e.r * 3, [2.6, 1.3, 0.4], 0.55);
        this.shake(0.24);
        break;
      }
      case 'bolt': {
        let x = e.x,
          z = e.z;
        e.hits.forEach(([a, b], i) => {
          fx.zap(i ? a + 3 * g : x, i ? b - 3 * g : z, a, b, g, i ? 22 : 9);
        });
        this.fade.flash = Math.max(this.fade.flash, 0.05);
        this.shake(0.1);
        break;
      }
      case 'frost':
        fx.mark({ x: e.x, z: e.z, r: e.r, ty: 6, dur: 0.9 });
        fx.light(e.x, e.z, e.r * 1.3, [0.4, 0.8, 1.3], 0.6);
        break;
      case 'shadow':
        fx.mark({ x: e.x, z: e.z, r: e.r, ty: 5, dur: 0.9 });
        break;
      case 'enemyLoop':
        this.world.addCut(e.poly, 0.94, this.time);
        fx.curtain(e.poly, 1, 9 * g, [1.3, 0.15, 0.7], 0.9);
        // 無限龍戦では、自分に届いた輪だけで、画面を揺らします
        if (!this.game.melee || e.hit) this.shake(0.4);
        break;
      case 'peril':
        // 刹那: 時が遅くなったことを、頭のまわりの輪と縁の色で知らせます
        this.fade.hurt = Math.max(this.fade.hurt, 0.55);
        fx.mark({ x: this.game.d.x, z: this.game.d.z, r: 7 * g, ty: 6, dur: 0.35 });
        fx.light(this.game.d.x, this.game.d.z, 26 * g, [0.7, 1, 1.5], 0.4);
        break;
      case 'sight':
        this._shadeOff();
        // 太さは、世界を囲んでいる体と同じです
        this.shade = new SkyDragon(this.shared, this.scene, e.def.look, this.world.rim.girth);
        break;
      case 'omen':
        this.shake(0.8);
        this.fade.hurt = 0.8;
        break;
      case 'happen':
        if (e.step === 'gone') break;
        fx.burst(e.x, 2 * g, e.z, e.step === 'won' ? 90 : 30, [1.7, 1.15, 0.4], (e.step === 'won' ? 24 : 12) * g, 1.1, 0.9 * g);
        fx.light(e.x, e.z, 26 * g, [2, 1.3, 0.5], 0.6);
        break;
      case 'dead':
        // 倒れた場面と、結果の画面の振り返りでは、画面を赤く縁取りません
        this.shake(1);
        this.fade.hurt = 0;
        this.fade.ab = 0.03;
        fx.burst(e.x, 2 * g, e.z, 50, [1.6, 0.3, 0.4], 22 * g, 0.9, 1 * g);
        this.fade.flash = 0.5;
        for (let i = 0; i < 72; i += 2)
          fx.burst(
            this.game.bodyPts[i * 2],
            2 * g,
            this.game.bodyPts[i * 2 + 1],
            14,
            G.map((v) => v * 1.4),
            12 * g,
            2.2,
            1 * g,
            -3,
          );
        break;
      case 'boss':
        this._bossOn(e.def);
        this.shake(0.6);
        fx.burst(e.x, 1, e.z, 90, [1.4, 0.24, 0.6], 34 * g, 1.3, 1.3 * g);
        fx.light(e.x, e.z, 48 * g, [2.2, 0.4, 0.9], 1.2);
        break;
      case 'bossHit':
        if (this.bossG) this.bossG.hit = 1;
        if (this.rivals.has(e.B)) this.rivals.get(e.B).hurt = 1;
        this.hydra.hurt(e.B);
        if (!e.main) {
          this.shake(0.12);
          break;
        }
        this.shake(0.6);
        this.fade.flash = Math.max(this.fade.flash, 0.22);
        this.fade.ab = 0.02;
        fx.burst(e.x, 5 * g, e.z, 90, [1.6, 0.9, 0.35], 30 * g, 1.1, 1.2 * g);
        fx.light(e.x, e.z, 40 * g, [2.6, 1.5, 0.6], 0.7);
        break;
      case 'bossDead':
        this.shake(1);
        this.fade.flash = 0.8;
        for (let i = 0; i < 5; i++)
          fx.burst(
            e.x + (Math.random() - 0.5) * 9 * g,
            4 * g,
            e.z + (Math.random() - 0.5) * 9 * g,
            90,
            i % 2 ? [1.6, 1, 0.4] : [1.5, 0.35, 0.6],
            (22 + i * 9) * g,
            1.8,
            1.5 * g,
            -9,
          );
        fx.light(e.x, e.z, 95 * g, [3, 1.9, 0.8], 1.6);
        this._bossOff();
        break;
      case 'rival':
        // 龍戦の龍が現れた場所を、その龍の色で知らせます。界の龍は、画面も揺れます
        fx.light(
          e.x,
          e.z,
          (e.lord ? 70 : 34) * g,
          e.def.look.glow.map((v) => v * 1.6),
          1.4,
        );
        fx.burst(e.x, 2 * g, e.z, e.lord ? 120 : 40, e.def.look.glow, 30 * g, 1.3, 1.3 * g, 2);
        if (e.lord) this.shake(0.8);
        break;
      case 'behead': {
        // 首が力を失い、その龍の色の光が、自分の龍へ流れこみます
        const c = e.act.rgb,
          d = this.game.d;
        this.shake(1);
        this.kick = 0.12;
        this.fade.flash = Math.max(this.fade.flash, 0.55);
        this.fade.ab = 0.03;
        this.dragon.flash();
        for (let i = 0; i < 90; i++) {
          const a = Math.random() * 6.283,
            r = Math.random() * 11 * g,
            x = e.x + Math.cos(a) * r,
            z = e.z + Math.sin(a) * r,
            t = 0.6 + Math.random() * 0.7;
          fx.p(x, (3 + Math.random() * 34) * g, z, [(d.x - x) / t, -10 * g, (d.z - z) / t], i % 3 ? c.map((v) => v * 1.4) : [1.6, 1.3, 0.7], t, (1.2 + Math.random() * 1.6) * g);
        }
        for (const h of [6, 22, 40]) fx.burst(e.x, h * g, e.z, 60, c.map((v) => v * 1.3), 34 * g, 1.6, 1.5 * g, -6);
        this._halo(e.x, e.z, 30 * g, 18 * g, c, 1);
        fx.light(e.x, e.z, 90 * g, c.map((v) => v * 1.8), 1.4);
        break;
      }
      case 'shrunk':
        this.shake(0.4);
        this.fade.hurt = Math.max(this.fade.hurt, 0.25);
        fx.burst(e.x, 2 * g, e.z, 30, [1.5, 0.4, 0.5], 16 * g, 0.7, 0.9 * g);
        break;
      case 'felled': {
        const c = e.def.look.glow.map((v) => v * 1.3),
          P = e.B.pts;
        for (let i = 0; i < P.length / 2; i += 2)
          fx.burst(P[i * 2], 2 * g, P[i * 2 + 1], e.lord ? 14 : 7, i % 4 ? c : [1.6, 1.1, 0.45], 15 * g, 1.6, 1.1 * g, -4);
        fx.light(
          e.x,
          e.z,
          (e.lord ? 90 : e.small ? 26 : 50) * g,
          c.map((v) => v * 1.6),
          1.2,
        );
        this._halo(e.x, e.z, (e.lord ? 34 : e.small ? 9 : 18) * g, 16 * g, e.def.look.glow, 1);
        if (e.small) break;
        this.fade.flash = Math.max(this.fade.flash, e.lord ? 0.6 : 0.2);
        this.shake(e.lord ? 1 : 0.5);
        break;
      }
      case 'slain':
        // ほかの龍が、別の龍に喰われました
        for (let i = 0; i < e.B.pts.length / 2; i += 4)
          fx.burst(e.B.pts[i * 2], 2 * g, e.B.pts[i * 2 + 1], 6, i % 8 ? e.B.def.look.glow : e.by.def.look.glow, 13 * g, 1.2, 1 * g, -4);
        fx.light(e.x, e.z, 30 * g, e.B.def.look.glow, 0.8);
        break;
      case 'giant':
        fx.light(e.x, e.z, 60 * g, [2.2, 1.5, 0.6], 1.6);
        fx.burst(e.x, 2 * g, e.z, 80, e.def.look.glow, 26 * g, 1.3, 1.4 * g, 2);
        break;
      case 'beyond':
        // 光の中から、重なった6つの世界を見下ろして昇りはじめます
        this.fade.flash = 1.2;
        break;
      case 'regrow':
        this.world.revive(e.list);
        break;
      case 'tired':
        fx.light(e.x, e.z, 30 * g, [0.5, 0.9, 1.6], 3);
        fx.burst(e.x, 3 * g, e.z, 40, [0.6, 1, 1.6], 12 * g, 1.6, 1 * g, 4);
        break;
      case 'stomp':
        this.shake(0.3);
        break;
      case 'wall':
        fx.burst(e.x, 2 * g, e.z, 34, [1.4, 0.7, 0.3], 22 * g, 0.7, 1 * g);
        fx.light(e.x, e.z, 26 * g, [1.8, 0.7, 0.3], 0.5);
        this.shake(0.3);
        break;
      case 'crash':
        // 敵の龍が、端の龍にぶつかりました
        fx.burst(e.x, 3 * g, e.z, 120, [1.8, 1.1, 0.4], 38 * g, 1.2, 1.4 * g);
        fx.light(e.x, e.z, 60 * g, [2.6, 1.4, 0.5], 0.8);
        this._halo(e.x, e.z, 14 * g, 14 * g, e.B.def.look.glow, 0.8);
        this.shake(0.8);
        break;
      case 'flee':
        fx.burst(e.x, 3 * g, e.z, 16, e.B.def.look.glow, 14 * g, 0.5, 0.8 * g);
        break;
      case 'heal':
        fx.burst(this.game.d.x, 2 * g, this.game.d.z, 30, [0.8, 1.4, 0.7], 9 * g, 1, 0.8 * g, 6);
        break;
      case 'treasure':
        this.fade.flash = 0.2;
        this.shake(0.3);
        break;
      case 'chosen':
        this.dragon.flash();
        fx.burst(this.game.d.x, 2 * g, this.game.d.z, e.evo ? 160 : 46, e.evo ? [1.7, 1.1, 0.5] : [1.1, 0.8, 0.35], (e.evo ? 34 : 16) * g, 1.1, 1 * g, -4);
        if (e.evo) {
          this.shake(0.6);
          this.fade.flash = 0.4;
        }
        break;
      case 'stir':
        this.shake(e.act === 'fall' ? 0.15 : 0.3);
        break;
      case 'pierce': {
        // 地面が割れ、体の太さの穴が開きます
        const p = [],
          near = 1 - smooth(20 * g, 120 * g, Math.hypot(e.x - this.game.d.x, e.z - this.game.d.z));
        for (let i = 0; i < 90; i++) {
          // 大きい穴でも、のこぎりの歯に見えないように、大小のうねりを重ねます
          const a = (i / 90) * 6.283,
            r = e.r * (1.13 + 0.06 * Math.sin(a * 3 + e.x) + 0.035 * Math.sin(a * 8 + e.z) + 0.025 * Math.sin(a * 19 + e.x));
          p.push(e.x + Math.cos(a) * r, e.z + Math.sin(a) * r);
        }
        this.world.addCut(p, 1, this.time);
        this.shake(0.35 + 0.55 * near);
        this.fade.ab = 0.02 + 0.03 * near;
        this.kick = 0.05 * near;
        for (let i = 0; i < 90; i++) {
          const a = Math.random() * 6.283,
            v = (0.4 + Math.random()) * 26 * g;
          fx.p(e.x + Math.cos(a) * e.r * 1.05, 0.5 * g, e.z + Math.sin(a) * e.r * 1.05, [Math.cos(a) * v, (0.3 + Math.random()) * 30 * g, Math.sin(a) * v], i % 3 ? VOID_RGB : [1.5, 1.3, 1.7], 1.2, (0.8 + Math.random() * 1.3) * g, -30 * g);
        }
        fx.mark({ x: e.x, z: e.z, r: e.r * 2.3, ty: 6, dur: 0.7 });
        fx.light(e.x, e.z, e.r * 3.4, VOID_RGB, 0.9);
        break;
      }
      case 'loom':
        this.shake(0.5);
        fx.light(e.x, e.z, 60 * g, VOID_RGB, 1);
        break;
      case 'shard':
        fx.burst(e.x, 2 * g, e.z, Math.min(30, 6 * e.n), SHARD_RGB, 12 * g, 0.55, 0.8 * g, 0);
        if (e.n > 2) this.dragon.flash();
        break;
      case 'slim':
        this.shake(0.3);
        fx.burst(e.x, 5 * g, e.z, 60, VOID_RGB, 30 * g, 0.9, 1.2 * g);
        break;
      case 'ripe':
        this.dragon.flash();
        this.fade.flash = 0.35;
        this._halo(this.game.d.x, this.game.d.z, 20 * g, 9 * g, [1.9, 1.5, 0.8], 1);
        break;
      case 'awaken':
        this.world.spread();
        this.shake(1);
        this.fade.ab = 0.05;
        this.fade.hurt = 0.6;
        break;
      case 'maw':
        this.maw = 0;
        this.shake(1);
        this.fade.hurt = 0.5;
        this.fade.ab = 0.03;
        break;
      case 'swell': {
        // 段が上がった瞬間、体が一気にふくらみ、光の輪が広がります
        this.dragon.flash();
        this.shake(0.7);
        this.kick = -0.14;
        this.fade.flash = 0.3;
        this.fade.ab = 0.04;
        const gold = this.glow.map((v) => v * 1.4);
        for (let i = 0; i < 3; i++) this._halo(e.x, e.z, (10 + 12 * i) * g, (12 - 3 * i) * g, i % 2 ? [1.9, 1.6, 1] : gold, 0.7 + 0.15 * i);
        for (let i = 0; i < this.game.bodyN; i += 2) fx.burst(this.game.bodyPts[i * 2], 2.5 * g, this.game.bodyPts[i * 2 + 1], 3, i % 4 ? gold : [1.9, 1.6, 1], 22 * g, 0.9, 1.5 * g, -4);
        fx.light(e.x, e.z, 90 * g, gold, 0.8);
        break;
      }
      case 'bared':
        // 尾が抜けて、全身が見えます
        this.shake(0.8);
        this._halo(e.x, e.z, 26 * g, 10 * g, VOID_RGB, 1);
        fx.burst(e.x, 3 * g, e.z, 80, VOID_RGB, 30 * g, 1, 1.4 * g);
        break;
      case 'gather':
        // 倒した瞬間、舞台のすべての星が、自分の龍へ集まります
        this.shake(1);
        this.fade.flash = 0.6;
        this.fade.ab = 0.05;
        this.dragon.flash();
        for (let i = 0; i < 4; i++) this._halo(e.x, e.z, (70 - 14 * i) * g, 12 * g, i % 2 ? [1.9, 1.6, 1] : this.glow.map((v) => v * 1.4), 1 + 0.3 * i);
        break;
      case 'surpass':
        // 930億光年に届き、宇宙を超えた瞬間です
        this.shake(1);
        this.fade.flash = 0.8;
        this.fade.ab = 0.05;
        this.dragon.flash();
        for (let i = 0; i < 3; i++) this._halo(e.x, e.z, (30 + 26 * i) * g, 14 * g, i % 2 ? this.glow.map((v) => v * 1.5) : [2, 1.7, 1.1], 1.1 + 0.3 * i);
        break;
      case 'shed':
        // 広い舞台に置き直します。外側は、何もない黒い虚無です
        this.world.ground.material.uniforms.uHub.value.set(e.B.hub.x, e.B.hub.z, 1);
        for (const o of this.game.objs) if (o.st === 9) o.hide = true;
        this.world.seen = null;
        this.fade.flash = 0.5;
        this.fade.ab = 0.05;
        this.settle();
        break;
      case 'bigbang':
        // 決着のムービーに、敵の技と、囲まれる予告を残しません
        this.arts.clear();
        this.warp = 0.001;
        this.shake(1);
        this.fade.flash = 0.4;
        this._halo(0, 0, 44, 26, [1.3, 1, 0.6], 2.2);
        if (e.hub) {
          // 決着した場所が、世界の中心に来るように、地面と物ごと移します
          this.world.group.position.set(-e.hub.x, 0, -e.hub.z);
          this.world.ground.material.uniforms.uHub.value.set(e.hub.x, e.hub.z, 1);
          this.world.core = { x: e.hub.x, z: e.hub.z };
          this.world.seen = null;
          this.focus.x -= e.hub.x;
          this.focus.z -= e.hub.z;
        }
        break;
      case 'artHit': {
        const c = e.rgb || DRAGON_ARTS[e.id].rgb;
        if (e.id === 'okuribi') fx.burst(e.x, 2 * g, e.z, 22, c, 15 * g, 0.7, 1 * g, -4);
        else if (e.id === 'seiza') {
          fx.curtain(e.poly, 1, 9 * g, c, 0.8);
          this.world.addCut(e.poly, 0.95, this.time);
        } else if (e.id === 'saki') {
          // 輪郭に沿って空間が切れ、内側が抜け落ちます
          this.world.addCut(e.poly, 1, this.time);
          fx.curtain(e.poly, 1, (e.own ? 4 : 7) * g, c.map((v) => v * 0.6), 0.6);
          for (let i = 0; i < e.poly.length; i += 4) fx.burst(e.poly[i], 1.5 * g, e.poly[i + 1], e.own ? 2 : 4, c, 16 * g, 0.7, 0.9 * g, -6);
          fx.light(e.x, e.z, e.r * 2.4, c, 0.6);
          this.shake(e.own ? 0.12 : 0.35);
        } else if (e.id === 'ikazuchi') {
          fx.burst(
            e.x,
            2 * g,
            e.z,
            e.own ? 16 : 26,
            c.map((v) => v * 0.7),
            32 * g,
            0.5,
            0.8 * g,
            -14,
          );
          fx.mark({ x: e.x, z: e.z, r: e.r * 1.4, ty: 6, dur: 0.6 });
          if (!e.soft) this.fade.flash = Math.max(this.fade.flash, 0.16);
        } else if (e.id === 'shoku') {
          fx.burst(e.x, 2 * g, e.z, 70, c, 30 * g, 0.9, 1.1 * g, 0);
          fx.mark({ x: e.x, z: e.z, r: e.r * 1.5, ty: 6, dur: 0.6 });
        } else if (e.id === 'ago') {
          // 噛み跡を地面に残し、砕けたかけらを飛ばします
          fx.burst(e.x, 2 * g, e.z, 60, [1.5, 1.2, 0.8], 34 * g, 0.9, 1.2 * g, -16);
          fx.mark({ x: e.x, z: e.z, r: e.r * 1.2, ty: 6, dur: 0.6 });
          const poly = [];
          for (let i = 0; i < 28; i++) {
            const a = (i / 28) * 6.283,
              r = e.r * (i % 2 ? 0.82 : 0.62);
            poly.push(e.x + Math.cos(a) * r, e.z + Math.sin(a) * r);
          }
          this.world.addCut(poly, 0.9, this.time);
        } else if (e.id === 'tsui') {
          // 世界がまるごと喰われます。残った輪だけが光ります
          this.fade.dark = Math.max(this.fade.dark, 0.5);
          this.fade.ab = 0.06;
          this.kick = 0.12;
          for (const q of e.safe) this._halo(q.x, q.z, q.r, 5 * g, [1.6, 1.35, 0.8], 0.9);
          for (let i = 0; i < 26; i++) {
            const a = i * 2.4,
              r = (14 + i * 3.6) * g,
              x = this.game.d.x + Math.cos(a) * r,
              z = this.game.d.z + Math.sin(a) * r;
            if (e.safe.every((q) => Math.hypot(q.x - x, q.z - z) > q.r)) fx.burst(x, 2 * g, z, 12, c, 26 * g, 1, 1.4 * g, 6);
          }
          return this.shake(0.9);
        } else if (e.id === 'kage') {
          this.fade.dark = Math.max(this.fade.dark, 0.25);
          for (const q of e.safe) this._halo(q.x, q.z, q.r, 3 * g, [1.4, 1.2, 0.7], 0.6);
          return this.shake(0.35);
        }
        if (e.id !== 'koen' && e.id !== 'ikazuchi')
          fx.light(
            e.x,
            e.z,
            e.r * 2.2,
            c.map((v) => v * 1.1),
            0.4,
          );
        if (e.id !== 'okuribi' && !e.soft) this.shake(e.own ? 0.14 : 0.3);
        break;
      }
      case 'trait':
        fx.burst(e.x, 2 * g, e.z, 34, this.glow, 20 * g, 0.8, 1.1 * g, 2);
        fx.light(
          e.x,
          e.z,
          22 * g,
          this.glow.map((v) => v * 1.4),
          0.6,
        );
        if (this.gala) this._halo(e.x, e.z, 13 * g, 9 * g, this.gala, 0.9);
        this.dragon.flash();
        break;
      case 'roar': {
        // スペースの技: 頭から前へ息が噴き、体が光り、足元に輪が走ります
        const c = this.glow.map((v) => v * 1.2),
          // 前へ噴く息は、咆哮と、前へ伸びる技だけで強く出します。ほかの技は、技そのものの見た目(ArtsView)を主役にします
          n = { hoko: 46, homura: 30, itebuki: 34, kazewatari: 34 }[e.id] || 14;
        for (let i = 0; i < n; i++) {
          const a = e.a + (Math.random() - 0.5) * (e.id === 'itebuki' ? 0.7 : 1.5),
            v = (26 + Math.random() * 34) * g;
          fx.p(
            e.x,
            (1 + Math.random() * 2) * g,
            e.z,
            [Math.cos(a) * v, (1 + Math.random() * 8) * g, Math.sin(a) * v],
            i % 3 ? c : [1.3, 1.3, 1.3],
            0.45,
            1.1 * g,
            -8,
          );
        }
        fx.light(e.x, e.z, 26 * g, this.glow, 0.4);
        if (this.gala) {
          // 外側の輪は、2色目で出します。白く飛ばないように、低く薄くします
          this._halo(e.x, e.z, 17 * g, 4.5 * g, this.gala, 0.8);
          fx.burst(e.x, 2 * g, e.z, 40, this.gala, 30 * g, 0.8, 1 * g, -6);
        }
        this.dragon.flash();
        this.shake(0.22);
        break;
      }
      case 'art':
        // 龍の体が技の色に光り、だれの技かを知らせます
        if (!e.own) {
          fx.light(
            e.x,
            e.z,
            34 * g,
            (e.act || DRAGON_ARTS[e.id]).rgb.map((v) => v * 1.6),
            0.8,
          );
          fx.burst(e.x, 3 * g, e.z, 40, (e.act || DRAGON_ARTS[e.id]).rgb, 20 * g, 0.9, 1.1 * g, 2);
          // 界の龍は、体のまわりに二重の光の輪を立てます。自分の技には、この輪がありません
          if (e.big)
            for (const k of [1, 1.6])
              this._halo(
                e.x,
                e.z,
                11 * k * g,
                (4 / k) * g,
                (e.act || DRAGON_ARTS[e.id]).rgb.map((v) => v * 0.4),
                0.7 * k,
              );
        } else this.dragon.flash();
        break;
      case 'defy':
        // 倒れる一撃を受けた瞬間です。砕けた光が散り、続けて刻止めの波(halt)が広がります
        fx.burst(e.x, 2 * g, e.z, 70, [1.6, 0.4, 0.6], 30 * g, 1, 1.3 * g);
        this.shake(1);
        this.fade.flash = 0.35;
        break;
      case 'halt':
        // 刻止め: 頭から灰色の波が広がり、世界が止まります
        this._halo(e.x, e.z, 14 * g, 12 * g, G, 0.6);
        this.fade.ab = 0.03;
        this.kick = -0.06;
        break;
      case 'hold':
        // 止まった世界に、囲んだ形の光が残ります
        fx.curtain(
          e.poly,
          1,
          7 * g,
          G.map((v) => v * 1.3),
          1.2,
        );
        fx.light(e.cx, e.cz, e.rad * 2, G, 1.2);
        this.dragon.flash();
        break;
      case 'resume':
        // 解けた瞬間: 囲んでいれば、色の裏返った波が、世界を走ります。止めている間に置いた光は、穴を隠さないように消します
        fx.fadeOut();
        if (e.n || e.stand) {
          this.wave = 0;
          this.fade.ab = 0.06;
          this.kick = 0.16;
          this.shake(0.9);
        } else this.fade.ab = 0.02;
        break;
      case 'ascend':
        if (!e.turn) break;
        // 環の龍が覚醒し、時を止める波が、頭から世界へ広がります
        this.fade.ab = 0.05;
        this.fade.flash = 0.35;
        this.shake(0.8);
        this._halo(e.turn.x, e.turn.z, 16 * g, 40 * g, this._awake({ def: this.game.wardrobe.dress(VOID_TITAN) }), 1.1);
        fx.light(e.turn.x, e.turn.z, 90 * g, this._awake({ def: this.game.wardrobe.dress(VOID_TITAN) }), 1.5);
        break;
      case 'collapse':
        // 時が動く瞬間に、色の裏返った波が走り、世界が丸ごと欠けて消えます
        fx.fadeOut();
        this.iced = 0;
        this.wave = 0;
        this.fade.ab = 0.06;
        this.kick = 0.16;
        this.shake(1);
        break;
      case 'poise':
        // 第2の姿の時止めの構え: 移る先に、体の形の光と、頭の印を出します
        for (let i = 0; i < e.pts.length; i += 6) fx.mark({ x: e.pts[i], z: e.pts[i + 1], r: (i ? 4.2 : 9) * g, ty: 6, dur: e.dur });
        fx.light(e.pts[0], e.pts[1], 40 * g, this._awake(e.B), e.dur);
        break;
      case 'freeze':
        // 時が止まり、世界の色が抜けます。止めた龍だけは、色が残ります
        this.iced = 0.34;
        this.fade.ab = 0.05;
        this._halo(e.x, e.z, 16 * g, 22 * g, this._awake(e.B), 0.7);
        break;
      case 'leapt':
        this.iced = 0;
        this.kick = 0.1;
        this.shake(0.55);
        this.fade.ab = 0.05;
        this._halo(e.x, e.z, 18 * g, 20 * g, this._awake(e.B), 0.9);
        fx.light(e.x, e.z, 60 * g, this._awake(e.B), 1);
        for (let i = 0; i < e.B.pts.length; i += 8) fx.burst(e.B.pts[i], 3 * g, e.B.pts[i + 1], 7, this._awake(e.B), 16 * g, 0.9, 1.2 * g, 2);
        break;
      case 'grow':
        this._halo(e.x, e.z, 10 * g, 14 * g, G, 0.9);
        fx.burst(
          e.x,
          3 * g,
          e.z,
          50,
          G.map((v) => v * 1.3),
          26 * g,
          1,
          1.3 * g,
          4,
        );
        fx.light(
          e.x,
          e.z,
          34 * g,
          G.map((v) => v * 1.6),
          0.9,
        );
        this.dragon.flash();
        break;
      case 'ignite':
        this._halo(
          e.x,
          e.z,
          12 * g,
          18 * g,
          G.map((v) => v * 1.4),
          0.9,
        );
        fx.burst(
          e.x,
          3 * g,
          e.z,
          80,
          G.map((v) => v * 1.4),
          30 * g,
          1,
          1.6 * g,
          6,
        );
        fx.light(
          e.x,
          e.z,
          44 * g,
          G.map((v) => v * 2),
          1.2,
        );
        this.shake(0.35);
        break;
      case 'frozen':
        fx.burst(e.x, 2 * g, e.z, 9, [1, 1.3, 1.6], 9 * g, 0.5, 0.8 * g, -12);
        break;
      case 'shatter':
        fx.burst(e.x, 2 * g, e.z, 34, [1.1, 1.4, 1.7], 26 * g, 0.8, 1.2 * g, -18);
        fx.mark({ x: e.x, z: e.z, r: e.r * 1.6, ty: 6, dur: 0.5 });
        fx.light(e.x, e.z, e.r * 2, [0.8, 1.1, 1.5], 0.35);
        break;
      case 'shards':
        fx.burst(
          e.x,
          2 * g,
          e.z,
          26,
          G.map((v) => v * 1.3),
          30 * g,
          0.7,
          1.7 * g,
          -26,
        );
        fx.mark({ x: e.x, z: e.z, r: e.r * 1.4, ty: 6, dur: 0.45 });
        fx.light(e.x, e.z, e.r * 2, G, 0.3);
        if (!e.soft) this.shake(0.14);
        break;
      case 'learn': {
        // 取りこんだ瞬間から、自分の龍の色に変わります
        const c = this.glow.map((v) => v * 1.15),
          d = this.game.d;
        for (let i = 0; i < 70; i++) {
          const a = Math.random() * 6.283,
            q = Math.random() * 16 * g,
            x = e.x + Math.cos(a) * q,
            z = e.z + Math.sin(a) * q;
          fx.p(x, 3 * g, z, [(d.x - x) * 2.2, (4 + Math.random() * 6) * g, (d.z - z) * 2.2], c, 1.1 + Math.random() * 0.5, 1.3 * g, -4);
        }
        fx.light(
          d.x,
          d.z,
          40 * g,
          c.map((v) => v * 1.6),
          1.6,
        );
        break;
      }
      case 'weak':
        // 技で弱った敵です。囲めば喰える印の輪が付きます
        fx.burst(e.x, 1.6 * g, e.z, 6, G, 9 * g, 0.4, 0.6 * g);
        break;
      case 'brink':
        fx.burst(e.x, 4 * g, e.z, 50, G, 22 * g, 0.9, 1.1 * g);
        break;
      case 'vortex':
        fx.mark({ x: e.x, z: e.z, r: e.r * 0.7, ty: 5, dur: e.dur });
        break;
      case 'wrath':
        // 逆鱗: 割れた鱗のまわりが、丸ごと喰われます
        this._halo(e.x, e.z, e.r * 0.6, e.r * 0.4, this.glow, 0.9);
        fx.burst(e.x, 2 * g, e.z, 90, this.glow, 34 * g, 0.9, 1.3 * g);
        this.shake(0.7);
        break;
      case 'mend':
        fx.burst(e.x, 2 * g, e.z, 40, [1.5, 1.1, 0.45], 9 * g, 1, 0.8 * g, 6);
        break;
      case 'scale':
        // 割れた鱗が、金の破片になって飛び散ります
        fx.burst(e.x, 2 * g, e.z, 46, [1.8, 1.2, 0.4], 24 * g, 0.9, 1.3 * g);
        fx.light(e.x, e.z, 16 * g, [1.6, 1, 0.4], 0.5);
        this.fade.flash = 0.25;
      // falls through
      case 'practice':
        this.shake(0.5);
        this.fade.hurt = 0.8;
        fx.burst(e.x, 2 * g, e.z, 30, [1.6, 0.3, 0.4], 16 * g, 0.7, 1 * g);
        break;
      case 'stage':
        break;
      default:
    }
  }
  /** 昇る演出の準備として、次の世界を作ります。 */
  prepareNext() {
    if (!this.next && this.game.nextWorld) {
      this.next = this._world(this.game.nextWorld);
      this.next.u.uFade.value = 0;
      this.next.group.visible = false;
    }
  }
  /** 世界を入れ替えます。@param {{cx:number,cz:number,k:number}} t 座標の変換 */
  swap(t) {
    this.world.dispose();
    this.world = this.next || this._world(this.game);
    this.next = null;
    this.world.game = this.game;
    // 旅から無限龍戦へ続くと、体は限りなく伸びるため、節の多い体に作り直します
    if (this.game.melee && this.dragon.cap < JOINTS.long) {
      const old = this.dragon;
      this.dragon = this._body(this.game);
      this.scene.add(this.dragon.group);
      this.scene.remove(old.group);
      old.dispose();
    }
    this.world.objs = this.game.objs;
    this.world.group.scale.setScalar(1);
    this.world.group.position.set(0, 0, 0);
    this.world.u.uFade.value = 1;
    this.world.ground.material.uniforms.uMag.value = 0;
    this.focus.set((this.focus.x - t.cx) * t.k, 0, (this.focus.z - t.cz) * t.k);
    this.fx.clear();
    this.arts.clear();
    this._foes(this.game.stage.ground);
  }

  /**
   * 1フレームを描きます。
   * @param {number} dt 秒(止め絵の間は0に近い値) @param {number} rdt 実時間の秒
   */
  render(dt, rdt) {
    if (this.film) return this._film(dt);
    const game = this.game,
      d = game.d,
      g = d.g,
      fx = this.fx,
      U = this.shared;
    // 刻止めの間は、自分の龍とカメラだけが動きます
    this.iced = Math.max(0, this.iced - rdt);
    this.foeStill = damp(this.foeStill, this.iced > 0 ? 1 : 0, this.iced > 0 ? (game.turn ? 9 : 26) : 14, rdt);
    this.still = damp(this.still, game.halt ? 1 : 0, game.halt ? 9 : 14, rdt);
    // 時を止めている間だけ、ひれと光の色が、覚醒した色に変わります
    if (this.dragon.tones) {
      this.woke = damp(this.woke ?? 0, game.roused ? 1 : 0, game.roused ? 9 : 14, rdt);
      this.dragon.wake(this.woke < 0.004 ? 0 : this.woke);
      const look = game.roused ? awakeOf(game.look) : game.look;
      if (this.worn.fin !== look.fin) this._hue(look);
    }
    this.wave += rdt * 1.5;
    if (this.maw !== null && (this.maw += rdt) >= MAW_TIME) this.maw = null;
    this.calm = game.halt ? 1.8 : Math.max(0, this.calm - rdt);
    const wdt = dt * (game.halt ? 0.05 : 1);
    this.time += wdt;
    this.live += dt;
    U.uTime.value = this.time;
    U.uLive.value = this.live;
    // 昇る演出: 今の世界を縮め、次の世界を外から縮めて重ねます
    let asc = 0;
    // 夢幻大蛇のいる場所へ切り替わるときは、昇らずに、時が止まり、世界ごと消えます
    const turn = game.phase === 'ascend' ? game.turn : null;
    if (turn) {
      if (!turn.broke) this.iced = 0.05;
      this.prepareNext();
    }
    if (game.phase === 'ascend' && !turn) {
      const z = smooth(1.5, game.ascendDur, game.phaseT);
      asc = Math.sin(Math.PI * clamp((game.phaseT - 1) / (game.ascendDur - 1), 0, 1));
      if (game.phaseT > 0.06) this.prepareNext();
      const P = game.pivot,
        S = Math.pow(1 / 52, z);
      this.world.group.scale.setScalar(S);
      this.world.group.position.set(P.x * (1 - S) - (game.dome ? this.world.core.x * S : 0), 0, P.z * (1 - S) - (game.dome ? this.world.core.z * S : 0));
      if (this.next) {
        const n = this.next.group,
          k = g * Math.pow(52, 1 - z);
        n.visible = z > 0.02;
        // 高さだけは抑え、次の世界の大きな物が、カメラの前をふさがないようにします
        n.scale.set(k, Math.min(k, g * 1.5), k);
        // 降り立つ場所(at)が、回る円の中心に重なるようにします
        const at = game.nextWorld?.at || { x: 0, z: 0 };
        n.position.set(P.x - at.x * k, -0.5 * (1 - z) - 0.12, P.z - at.z * k);
        this.next.u.uFade.value = smooth(0.12, 0.8, z);
        this.world.ground.material.uniforms.uClip.value = smooth(0, 0.18, z);
        this.next.ground.material.uniforms.uMag.value = k / g - 1 > 0.02 ? k / g : 0;
        this.fogC.set(lookAt(game.stage).fog).lerp(new THREE.Color(lookAt(game.nextWorld.stage).fog), z);
      }
    } else this._air(game);
    if (game.phase === 'gather') this._inflow(game, g, dt);
    if (game.phase === 'bigbang') {
      const t = game.phaseT;
      this.world.ground.material.uniforms.uClip.value = 0.4;
      this.fade.flash = Math.max(this.fade.flash, smooth(2.6, 5.2, t));
      this.shake(rdt * 1.2);
    }
    for (const w of [this.world, this.next]) if (w) w.u.uFog.value.copy(this.fogC);
    this.fu.uFog.value.copy(this.fogC);
    fx.mu.uFog.value.copy(this.fogC);
    fx.mu.uCol.value.set(lookAt(game.stage).sky).multiplyScalar(0.34);
    fx.mist.visible = this.quality.mist > 0 && game.phase !== 'ascend';
    fx.mu.uAmt.value = this.quality.mist * (this.world.space ? 0.45 : 1);
    // 顔の大写しの間は、手前に重なる光と、予告の面を隠します
    this._bare(this.maw !== null);
    this.r.setClearColor(this.fogC, 1);
    // カメラ: 頭のすぐ近くを見て、輪の全体が入る距離を保ちます
    let bx = 0,
      bz = 0;
    // 長い体でも頭を見失わないように、頭の側の点だけを見ます
    for (let i = 0; i < 72; i++) {
      bx += game.bodyPts[i * 2] / 72;
      bz += game.bodyPts[i * 2 + 1] / 72;
    }
    const la = (game.phase === 'ascend' && !turn) || game.phase === 'bigbang' ? 0 : HEAD.lead;
    // 進む先が広く見えるように、向いている側へ寄せます
    let fxx = d.x + (bx - d.x) * HEAD.body + Math.cos(d.dir) * d.speed * la,
      fz = d.z + (bz - d.z) * HEAD.body + Math.sin(d.dir) * d.speed * la * (1 + HEAD.down * Math.max(0, Math.sin(d.dir)));
    if (la === 0) {
      fxx = game.pivot?.x ?? bx;
      fz = game.pivot?.z ?? bz;
    }
    const lord = game.nearLord(60 * g);
    if (game.boss && !game.boss.serpent) {
      const k = 0.035;
      fxx += clamp(game.boss.x - fxx, -40 * g, 40 * g) * k;
      fz += clamp(game.boss.z - fz, -40 * g, 40 * g) * k;
    }
    const fit = this._fit(game, dt, fxx, fz);
    this.focus.x = damp(this.focus.x, fit.x, 6.2, dt);
    this.focus.z = damp(this.focus.z, fit.z, 6.2, dt);
    if (la) this._center(d);
    // 第1の姿とは、低いカメラで向き合い、見上げるほどの巨体に見せます。育つほど、ふだんの高さへ戻ります
    const dread = game.boss?.def.vast,
      necks = game.boss?.heads;
    this.low = damp(this.low || 0, dread ? 0.2 * (1 - game.boss.ready) : 0, 1.6, dt);
    const want =
      1 +
      
      (lord || game.boss ? 0.1 : 0) +
      // 巨大な虚空ノ龍とは、小さく見える所から始め、育つほど近くへ寄ります
      (dread ? 0.06 + 0.52 * (1 - game.boss.ready) : 0) +
      // 第2の姿は、ふつうの界の龍の2倍の大きさなので、体の流れが見えるように引きます。自分が育つほど、巨大さが分かるように寄ります
      (game.swarm || game.boss?.def.apex ? APEX_ZOOM * (1 - 0.5 * (game.swarm?.b || game.boss).ready) : 0) +
      asc * 0.32 +
      // 夢幻大蛇とは、扇形に並ぶ首が、画面の奥まで見えるように引きます
      (necks ? HYDRA_ZOOM : 0) +
      (game.phase === 'bigbang' ? 0.5 : 0);
    this.zoom = damp(this.zoom, want, 1.65, dt);
    this.kick = damp(this.kick, 0, 7, rdt);
    const flat = 1.12 + asc * 0.045 + (game.melee || dread || necks ? 0 : .057*(game.growth||0)),
      pitch = flat + Math.min(0.045, this.lift || 0),
      base = 66 * g * Math.pow(this._span(game), 0.42) * this.zoom * (this.range || 1) * (this.touchRange || 1),
      far = this._far(game, base, pitch, dt);
    this.tall = damp(this.tall ?? 1, this._tall(game, base, pitch), 2.4, dt);
    this.wide = damp(this.wide ?? 1, game.sight && !game.sight.gone ? SKY_WIDE : 1, 2.6, dt);
    const D = base * Math.max(this.tall, far, this.wide);
    this._clear(game, (dread || necks) && game.phase === 'boss', flat, D, rdt);
    /** カメラから、見ている場所までの距離です。 */
    this.dist = D;
    this.trauma = Math.max(0, this.trauma - rdt * 1.7);
    const T = this.trauma * this.trauma * this.shakeAmp * 0.22,
      tt = performance.now ? (this.shakeT = (this.shakeT || 0) + rdt * 34) : 0,
      sx = Math.sin(tt * 1.3) * T * 1.7 * g,
      sy = Math.sin(tt * 1.7 + 2) * T * 1.7 * g;
    this.cam.position.set(this.focus.x + sx, Math.sin(pitch) * D + sy, this.focus.z + Math.cos(pitch) * D);
    this.cam.lookAt(this.focus.x + sx * 0.6, 0, this.focus.z + sy * 0.4 - 1.5 * g);
    this.cam.rotation.z = 0;
    this.cam.near = D * (this.maw === null ? 0.05 : 0.012);
    this.cam.far = D * 7;
    this.cam.updateProjectionMatrix();
    this.cam.updateMatrixWorld();
    U.uFocus.value.copy(this.focus);
    U.uFogR.value.set(D * 0.78, D * 1.95);
    fx.uS.value = this.post.h / (2 * Math.tan((this.cam.fov * Math.PI) / 360));
    const lift = asc * 8 * g;
    this.dragon.u.uFog.value.copy(this.fogC);
    this.dragon.u.uGold.value = game.st.phoenix ? 1 : 0;
    this.dragon.u.uMask.value = this.still > 0.004 ? -8 : 1;
    const heat = game.trait.heat || 0;
    this.dragon.u.uFire.value = damp(this.dragon.u.uFire.value, Math.max(heat * (heat === 1 ? 1.5 : 0.8), game.st.phoenix ? 1 : d.dashing ? 0.35 : 0), 6, dt);
    this.dragon.group.visible = game.over !== 'dead';
    this.dragon.bulk = d.bulk * (1 + VAST_BODY * game.vast);
    this.dragon.update(d.path, g * d.size, dt, this.live, lift, d.turn);
    if (heat === 1 && dt > 0) this._blaze(game, g);
    if (
      d.inv > 0 &&
      d.inv < 1.7 &&
      !game.halt &&
      // 刻止めが解けた直後の無敵は、被弾の点滅と間違えないように、点滅させません
      this.calm <= 0 &&
      game.phase !== 'ascend' &&
      game.phase !== 'bigbang' &&
      !d.dashing &&
      this.dragon.hurt <= 0 &&
      Math.sin(this.time * 40) > 0.4
    )
      this.dragon.u.uHurt.value = 0.35;
    if (d.dashing && dt > 0)
      for (let i = 0; i < 2; i++) {
        const k = Math.floor(Math.random() * 20);
        fx.p(
          game.bodyPts[k * 2] + (Math.random() - 0.5) * 2 * g,
          (1 + Math.random() * 3) * g,
          game.bodyPts[k * 2 + 1] + (Math.random() - 0.5) * 2 * g,
          [0, 1, 0],
          [this.glow[0] * 1.2, this.glow[1], this.glow[2]],
          0.5,
          1 * g,
        );
      }
    if (this.gala && dt > 0 && game.over !== 'dead') this._stream(game, g);
    if (dt > 0 && Math.random() < 0.35) {
      const k = Math.floor(Math.random() * 72);
      fx.p(
        game.bodyPts[k * 2],
        2.4 * g,
        game.bodyPts[k * 2 + 1],
        [(Math.random() - 0.5) * 3 * g, 2 * g, (Math.random() - 0.5) * 3 * g],
        [this.glow[0], this.glow[1] * 0.9, this.glow[2]],
        1.5,
        0.5 * g,
        0.5,
      );
    }
    this._lords(game, g, wdt);
    const threat = game.lords.reduce((b, B) => (B.threat && B.threat.near > (b?.near || 0) ? B.threat : b), null);
    if (this.shade) {
      if (game.sight) this.shade.update(game.sight, this.focus, this.dist, this.fogC, dt, this.time);
      else this._shadeOff();
    }
    // 界の龍が近づくと、あたりが暗くなります
    this.fade.dark = damp(this.fade.dark, game.phase === 'omen' ? 0.34 : dread ? this._dread(game, g) : 0, 2.2, dt);
    this._rim(game, g, wdt);
    this.world.u.uDwarf.value = game.dwarf;
    this._shrink(game);
    this.world.update(wdt, { x: d.x, z: d.z, g }, this.time, this._see(D));
    this.next?.cull({ x: 0, z: 0, r: 1e4 });
    this._foeUpdate(game, g);
    this._bossUpdate(game, wdt);
    this.arts.update(wdt, game);
    fx.update(wdt, game, g);
    this._prev(this.preview, game.preview);
    this._prev(this.danger, game.over || game.phase === 'bigbang' ? null : threat);
    this._lightmap(game, g);
    const u = this.post.comp.uniforms,
      f = this.fade;
    for (const k of ['flash', 'ab', 'hurt']) f[k] = damp(f[k], 0, k === 'flash' ? 5 : 4.5, rdt);
    f.blur = damp(f.blur, asc * 0.012, 6, rdt);
    u.uFlash.value = f.flash * (this.flashAmp ?? 1);
    u.uAb.value = 0;
    u.uHurt.value = f.hurt + (threat && !game.over ? 0.35 * threat.near : 0);
    u.uBlur.value = f.blur;
    u.uTime.value = this.live;
    u.uStop.value = Math.max(this.still, this.foeStill);
    u.uWave.value.set(this.wave, Math.max(0, 1 - this.wave / 1.6) * (this.flashAmp ?? 1), this.cam.aspect);
    u.uOwn.value.copy(this.shared.uOwn.value);
    u.uDark.value = f.dark;
    // 時を止める波は、止めた龍の頭から広がります。画面の外にいるときは、近い端から広がります
    const v = new THREE.Vector3(turn ? turn.x : d.x, 2, turn ? turn.z : d.z).project(this.cam);
    if (turn) {
      v.x = clamp(v.x, -0.95, 0.95);
      v.y = clamp(v.y, -0.95, 0.95);
      u.uOwn.value.fromArray(this._awake({ def: game.wardrobe.dress(VOID_TITAN) }));
    }
    u.uC.value.set(asc > 0 ? 0.5 : v.x * 0.5 + 0.5, asc > 0 ? 0.5 : v.y * 0.5 + 0.5);
    this.post.render(this.scene, this.cam);
    if (this.trash) this._sweep();
  }
  /** 自分の龍を別の場所へ置き直したあと、遊びのカメラを、その真上へすぐに移します。このあとに流すムービーは、ここへ戻ります。 */
  settle() {
    const { d, boss } = this.game,
      pitch = 1.12;
    this.focus.set(d.x, 0, d.z);
    this.zoom = 1.1 + (boss?.heads ? HYDRA_ZOOM : boss?.def.apex ? APEX_ZOOM : 0);
    this.low = this.kick = 0;
    this.tall = 1;
    const D = 66 * d.g * Math.pow(this._span(this.game), 0.42) * this.zoom * (this.range || 1) * (this.touchRange || 1);
    this.dist = D;
    this.cam.position.set(d.x, Math.sin(pitch) * D, d.z + Math.cos(pitch) * D);
    this.cam.lookAt(d.x, 0, d.z - 1.5 * d.g);
  }
  /** ムービーを流しはじめます。@param {import('./Film.js').Film} film ムービー */
  roll(film) {
    this.film = film;
    this.fm4 ||= new THREE.Matrix4();
    this.siftI = -2;
    // 囲んだときの光の幕は、低いカメラでは板のように見えるため、始まりで消します
    this.fx.fadeOut();
    this.fade.blur = 0;
    this.world.seen = null;
  }
  /** ムービーを終え、遊びの画面に戻します。番人は、もう着地した姿から始めます。 */
  cut() {
    this.film?.dispose();
    this.film = null;
    this.fade.blur = 0;
    if (this.bossG) this.bossG.born = 1;
    this.world.seen = null;
  }
  /**
   * ムービーの間、描かなくてよい物を選びます。低いカメラでは遠くまで見えて重くなるため、画面の外の物と、遠くて点にしか見えない物を除きます。
   * 選び直しは、場面が変わったときと、0.2秒ごとに行います。
   * @param {import('./Film.js').Film} F ムービー @returns {(o:object)=>boolean} 除くなら真を返す関数
   */
  _sift(F) {
    if (F.i !== this.siftI || this.live - this.siftT > 0.2 || this.live < this.siftT) {
      this.siftI = F.i;
      this.siftT = this.live;
      this.world.seen = null;
    }
    const c = this.cam,
      p = c.position,
      g = F.g;
    this.frustum ||= new THREE.Frustum();
    this.ball ||= new THREE.Sphere();
    this.frustum.setFromProjectionMatrix(this.fm4.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse));
    return (o) => {
      if (F.clear?.(o)) return true;
      const r = o.r || 0,
        far = Math.hypot(o.x - p.x, o.z - p.z);
      if (far > 110 * g && r < far * 0.009) return true;
      this.ball.center.set(o.x, r, o.z);
      // 次に選び直すまでにカメラが動く分だけ、広めに残します
      this.ball.radius = r * 3 + 16 * g;
      return !this.frustum.intersectsSphere(this.ball);
    };
  }
  /** ムービーの1フレームを描きます。ゲームの計算は止まったままで、舞台・龍・光の粒だけが動きます。@param {number} dt 秒 */
  _film(dt) {
    const F = this.film,
      game = this.game,
      g = game.d.g,
      d = game.d,
      U = this.shared,
      f = this.fade;
    this.time += dt;
    this.live += dt;
    U.uTime.value = this.time;
    U.uLive.value = this.live;
    this._air(game);
    F.update(dt);
    U.uFocus.value.copy(F.focus);
    U.uFogR.value.set(190 * g * F.wide, 560 * g * F.wide);
    for (const w of [this.world, this.next]) if (w) w.u.uFog.value.copy(this.fogC);
    this.fu.uFog.value.copy(this.fogC);
    this.fx.mu.uFog.value.copy(this.fogC);
    this.fx.uS.value = this.post.h / (2 * Math.tan((this.cam.fov * Math.PI) / 360));
    this.fx.mist.visible = false;
    this.r.setClearColor(this.fogC, 1);
    // 自分の龍です。飛ばす道すじがあれば、それに沿って飛びます
    const D = this.dragon;
    D.group.visible = F.self;
    D.u.uFog.value.copy(this.fogC);
    D.u.uHurt.value = 0;
    if (F.self) {
      if (F.me) D.fly(F.me.way, F.me.s, F.me.len ?? d.path.length, g * d.size * 1.35 * (F.me.size ?? 1), dt, this.live);
      else D.update(d.path, g * d.size, dt, this.live, 0, d.turn);
    }
    // 本物の敵は、遊びのカメラへ戻りはじめてから見せます
    if (F.leaving) this._lords(game, g, dt);
    else {
      for (const v of this.rivals.values()) v.group.visible = false;
      this.titan?.show(false);
      this.shards?.show(false);
    }
    if (this.bossG) {
      this._bossUpdate(game, dt);
      this.bossG.position.y = F.high || 0;
      this.bossG.visible = F.high !== undefined || F.leaving;
    }
    this._rim(game, g, dt);
    F.stir?.(0);
    this.world.u.uDwarf.value = game.dwarf;
    this.world.update(dt, { x: d.x, z: d.z, g }, this.time, { x: F.focus.x, z: F.focus.z, r: 215 * g * Math.min(F.wide, 3), skip: F.leaving ? null : this._sift(F) });
    this.focus.copy(F.leaving ? F.home.at : F.focus);
    this.arts.update(0, game);
    this.fx.update(dt, game, g);
    this._prev(this.preview, null);
    this._prev(this.danger, null);
    this._lightmap(game, g);
    const u = this.post.comp.uniforms;
    for (const k of ['flash', 'ab', 'hurt']) f[k] = damp(f[k], 0, k === 'flash' ? 5 : 4.5, dt);
    u.uFlash.value = f.flash * (this.flashAmp ?? 1);
    u.uAb.value = Math.min(.0009, f.ab * .04);
    u.uHurt.value = 0;
    u.uBlur.value = F.blur * .28;
    u.uTime.value = this.live;
    u.uStop.value = 0;
    u.uWave.value.set(9, 0, this.cam.aspect);
    u.uDark.value = F.dark;
    u.uC.value.set(0.5, 0.5);
    this.post.render(this.scene, this.cam);
  }
  /** 霧の色を、いまいる世界に合わせます。第2の姿の舞台では、外の虚無に合わせて、ほぼ黒にします。@param {object} game ゲーム */
  _air(game) {
    this.fogC.set(lookAt(game.stage).fog);
    if (game.swarm || game.boss?.def.apex) this.fogC.lerp(VOID_AIR, 0.85);
  }
  /**
   * 顔の大写しの間、闇の中に虚空ノ龍の顔だけを残して、ほかをすべて隠します。終わったら、元の見え方に戻します。
   * @param {boolean} on 隠すなら真
   */
  _bare(on) {
    if (on) {
      this.veiled ||= [];
      const keep = [this.titan?.v.group];
      for (const o of this.scene.children) {
        if (!o.visible || o.isLight || o.isCamera || keep.includes(o)) continue;
        o.visible = false;
        this.veiled.push(o);
      }
    } else if (this.veiled) {
      for (const o of this.veiled) o.visible = true;
      this.veiled = null;
    }
  }
  /** 巨大な虚空ノ龍が襲ってくる前に、あたりを暗くする度合いです。すぐ近くを狙われているほど、暗くなります。@param {object} game ゲーム @param {number} g 大きさ @returns {number} 0〜1 */
  _dread(game, g) {
    const near = game.boss.strikes.reduce((b, s) => Math.max(b, s.k * smooth(1.4 * s.r, 0.5 * s.r, Math.hypot(s.x - game.d.x, s.z - game.d.z))), 0);
    return (0.1 + 0.32 * near) * (1 - 0.6 * game.boss.ready);
  }
  /** 物が小さくなるのに合わせて、地面の星の模様も、自分の龍のいる所を中心に小さくします。@param {object} game ゲーム */
  _shrink(game) {
    const u = this.world.ground.material.uniforms.uPat.value,
      k = Math.pow(game.dwarf, -0.5);
    u.x += this.focus.x * (u.z - k);
    u.y += this.focus.z * (u.z - k);
    u.z = k;
  }
  /** 端を囲む龍を動かし、近づいたときの地面の模様を強めます。@param {object} game ゲーム @param {number} g 大きさ @param {number} dt 秒 */
  _rim(game, g, dt) {
    const near = game.phase === 'ascend' || game.phase === 'bigbang' ? 0 : rimNear(game);
    this.rimNear = damp(this.rimNear || 0, near, 8, dt);
    for (const w of [this.world, this.next]) {
      if (!w) continue;
      const u = w.ground.material.uniforms;
      u.uArena.value = w === this.world && w.rim.rim === game.rim ? game.field.r : w.rim.rim.r;
      u.uWarn.value = this.rimNear;
      u.uWide.value = 34 * g;
      // 虚空ノ龍の体は、登場のムービーが上げ具合を決めます。それまでは、地の底に隠します
      const lift = this.film ? this.film.wall : w === this.next || game.phase === 'omen' ? 0 : undefined;
      w.rim.update(this.time, dt, this.fogC, w.u.uFade.value, !!game.sight, !!this.film || game.phase === 'omen', lift);
    }
  }
  /** 敵の龍の、覚醒した光の色です。@param {object} B 龍 @returns {number[]} */
  _awake(B) {
    return awakeOf(B.def.look).glow;
  }
  /** 自分の龍の体を作ります。「無限」と無限龍戦の龍は伸びつづけるため、節を多く用意します。@param {object} game ゲーム @returns {SerpentView} */
  _body(game) {
    return new SerpentView({ ...this.shared, uTime: this.shared.uLive }, game.look, game.melee || game.form.trait === 'muhen' ? JOINTS.long : undefined);
  }
  /** 龍の体のどこかが、画面に入りそうな所にあるかを返します。@param {object} B 龍 @param {number} g 大きさ @returns {boolean} */
  _inView(B, g) {
    const { x, z } = this.focus,
      P = B.pts,
      n = P.length / 2;
    if (Math.hypot(B.x - x, B.z - z) > 110 * g + (this.dist || 0) + B.serpent.length) return false;
    if (!this.game.melee) return true;
    const R = this._see(this.dist || 110 * g).r + B.serpent.length / n + 6 * g * B.girth;
    for (let i = 0; i < n; i++) if (Math.hypot(P[i * 2] - x, P[i * 2 + 1] - z) < R) return true;
    return false;
  }
  /** 敵の龍の体を、場にいる龍に合わせて作り、動かし、いなくなったら消します。@param {object} game ゲーム @param {number} g 大きさ @param {number} dt 秒 */
  _lords(game, g, dt) {
    this._giant(game, g, dt);
    for (const B of game.lords) {
      if (!B.serpent) continue;
      // 遠くの龍は、形の計算ごと省きます。まだ見えていない龍は、形も作りません
      const near = this._inView(B, g);
      let v = this.rivals.get(B);
      if (v) v.group.visible = near;
      if (!near) continue;
      if (!v) {
        v = new SerpentView(this.shared, B.def.look, game.melee ? JOINTS.foe : undefined);
        if (B.def.apex) {
          v.fin = APEX_FIN;
          v.wake(1);
        }
        this.rivals.set(B, v);
        this.scene.add(v.group);
      }
      v.u.uFog.value.copy(this.fogC);
      // 虚空ノ龍の第2の姿は、いま使う技の龍の色に、体の光が染まります
      if (B.tint) v.dye(this.tone.fromArray(B.tint), 1 - Math.exp(-dt * 1.6));
      // 時を止めて移ったあとの、技の間だけ、覚醒した色になります
      if (!B.def.apex && (B.leap || B.awake || v.woke > 0.001)) v.wake(damp(v.woke || 0, B.awake || B.leap ? 1 : 0, 5, dt));
      v.u.uMask.value = this.foeStill > 0.004 ? -8 : 1;
      // 虚空ノ龍の尾は、地の底にあります
      if (B.root !== undefined) {
        v.root = B.root;
        v.reach = B.reach ?? 1.6;
        this._dig(B, g, dt);
      }
      // 遠くから見る間は、節を減らして軽くします。画面での細かさは変わりません
      v.coarse = game.melee ? clamp(this.dist / (90 * g * Math.sqrt(B.girth)), 1, COARSE) : 1;
      v.update(B.serpent, g * B.girth, dt, this.time, 0, 0);
    }
    for (const [B, v] of this.rivals)
      if (!game.lords.includes(B)) {
        v.dispose();
        this.rivals.delete(B);
      }
  }
  /** 舞台じゅうから、自分の龍へ流れこむ星の光を出します。遠くの物は小さくて見えないため、光の筋で見せます。@param {object} game ゲーム @param {number} g 大きさ @param {number} dt 秒 */
  _inflow(game, g, dt) {
    if (dt <= 0 || game.phaseT > game.swarm.reach) return;
    const { x, z } = game.d,
      hue = [[1.9, 1.5, 0.8], [0.7, 1.1, 2], [1.7, 0.8, 1.9], this.glow];
    for (let i = 0; i < 46; i++) {
      const a = Math.random() * 6.283,
        r = (45 + Math.random() * 75) * g,
        t = 0.45 + Math.random() * 0.4,
        // 少し渦を巻いて集まります
        w = 0.35;
      this.fx.p(x + Math.cos(a) * r, (2 + Math.random() * 22) * g, z + Math.sin(a) * r, [(-(Math.cos(a) + Math.sin(a) * w) * r) / t, (-8 * g * Math.random()) / t, (-(Math.sin(a) - Math.cos(a) * w) * r) / t], hue[i % 4], t, (1 + Math.random() * 1.9) * g);
    }
  }
  /** 体が地面にもぐる所から、光の粒を噴き上げます。体が切れて見えず、地の底へ続いて見えるようにします。@param {object} B 主 @param {number} g 大きさ @param {number} dt 秒 */
  _dig(B, g, dt) {
    if (B.root >= 0.99 || dt <= 0 || Math.random() > dt * 26) return;
    const n = B.pts.length / 2,
      i = Math.min(n - 1, Math.floor((B.root + 0.045) * n)),
      a = Math.random() * 6.283,
      r = 1.7 * B.girth * g;
    this.fx.burst(B.pts[i * 2] + Math.cos(a) * r, 0.6 * g, B.pts[i * 2 + 1] + Math.sin(a) * r, 5, a > 3.14 ? B.def.look.glow : [1.5, 1.2, 1.9], 7 * g * Math.sqrt(B.girth), 0.9, 0.9 * g * Math.sqrt(B.girth), 9);
  }
  /**
   * 巨大な虚空ノ龍や、世界を囲む体に、自分の龍が隠れないように、見下ろす角度を上げます。それでも隠れる分は、体を透かします。
   * @param {object} game ゲーム @param {boolean} on 第1の姿か、夢幻大蛇と戦っている間なら真 @param {number} flat もとの角度 @param {number} D カメラの距離 @param {number} dt 実時間の秒
   */
  _clear(game, on, flat, D, dt) {
    let to = 0,
      left = 0;
    if (on) {
      const q = (this.line ||= new Sightline()),
        a = game.bodyPts;
      q.gather(game.boss, game.d, this.world.rim.mass);
      const best = q.pick(flat, D, this.focus, a, game.bodyN);
      to = best.pitch - flat;
      left = best.left;
    }
    Sightline.mark(this.shared.uKeep.value, game.bodyPts, game.bodyN, on ? game.d.g : 0);
    // 隠れるときは早めに上がり、見えるようになったら、ゆっくり戻します。どちらも、画面に酔わない速さまでにします
    const was = this.lift || 0,
      next = damp(was, to, to > was ? 3 : 0.8, dt);
    this.lift = was + clamp(next - was, -SWAY.down * dt, SWAY.up * dt);
    this.thin = damp(this.thin || 0, left, left > (this.thin || 0) ? 9 : 2.5, dt);
  }
  /**
   * 見る場所と、そこから見て、体の全身と頭の少し先が収まる広さを求めます。頭が中央から離れすぎないように、全身の真ん中へは、途中までしか寄せません。
   * @param {object} game ゲーム @param {number} dt 秒 @param {number} fx 頭のそばの、見たい場所X @param {number} fz 見たい場所Z @returns {{x:number,z:number,w:number,rx:number,rz:number}} x と z は見る場所、w は、全身を収める度合い(0〜1)、rx と rz は、見る場所から四角の遠い方の端までの距離
   */
  _fit(game, dt, fx, fz) {
    const f = (this.fit ||= { x: 0, z: 0, w: 0, rx: 0, rz: 0, k: 1 }),
      d = game.d,
      P = game.bodyPts,
      soon = game.melee || game.form.trait === 'muhen' ? FIT.soon : 1,
      long = d.path.length / (76 * d.g * soon),
      calm = game.phase !== 'ascend' && game.phase !== 'bigbang' && game.phase !== 'gather' && !game.boss?.def.vast;
    f.w = damp(f.w, calm ? clamp((long - FIT.from) / (FIT.full - FIT.from), 0, 1) : 0, 2, dt);
    let x0 = d.x + Math.min(0, Math.cos(d.dir)) * FIT.ahead * d.g,
      x1 = d.x + Math.max(0, Math.cos(d.dir)) * FIT.ahead * d.g,
      z0 = d.z + Math.min(0, Math.sin(d.dir)) * FIT.ahead * d.g,
      z1 = d.z + Math.max(0, Math.sin(d.dir)) * FIT.ahead * d.g;
    for (let i = 0; i < game.bodyN; i++) {
      x0 = Math.min(x0, P[i * 2]);
      x1 = Math.max(x1, P[i * 2]);
      z0 = Math.min(z0, P[i * 2 + 1]);
      z1 = Math.max(z1, P[i * 2 + 1]);
    }
    f.x = fx + ((x0 + x1) / 2 - fx) * f.w * HEAD.whole;
    f.z = fz + ((z0 + z1) / 2 - fz) * f.w * HEAD.whole;
    f.rx = Math.max(x1 - f.x, f.x - x0);
    f.rz = Math.max(z1 - f.z, f.z - z0);
    return f;
  }
  /** 頭が中央から離れすぎたときに、見る場所を頭へ寄せます。どの向きへ進んでも、頭のまわりに、同じくらいの余白を残します。@param {{x:number,z:number}} d 自分の龍 */
  _center(d) {
    const h = (this.dist || 0) * Math.tan((this.cam.fov * Math.PI) / 360),
      x = h * this.cam.aspect * HEAD.keep[0],
      z = (h / 0.84) * HEAD.keep[1];
    if (!h) return;
    this.focus.x = clamp(this.focus.x, d.x - x, d.x + x);
    this.focus.z = clamp(this.focus.z, d.z - z, d.z + z);
  }
  /** 全身を画面に収めるために、カメラを引く倍率です。@param {object} game ゲーム @param {number} base もとの距離 @param {number} pitch 見下ろす角度 @param {number} dt 秒 @returns {number} 1以上 */
  _far(game, base, pitch, dt) {
    const f = this.fit,
      t = Math.tan((this.cam.fov * Math.PI) / 360),
      need = (Math.max(f.rx / this.cam.aspect, f.rz * Math.sin(pitch)) / t + f.rz * Math.cos(pitch)) * FIT.room,
      most = game.boss?.def.apex ? FIT.apex : game.melee || game.form.trait === 'muhen' ? FIT.vast : FIT.most,
      to = 1 + (clamp(need / base, 1, most) - 1) * f.w;
    f.k = damp(f.k, to, to > f.k ? FIT.out : FIT.back, dt);
    return f.k;
  }
  /** カメラの引き具合を決める、体の大きさです。覚醒や世界の切り替わりで長さが急に変わっても画面が跳ねないように、いまの体の長さで決めます。虚空ノ龍は、長さがどこまで伸びても引きすぎないように、上限を設けます。@param {object} game ゲーム @returns {number} */
  _span(game) {
    const d = game.d;
    if (game.melee) return Math.min(DUEL_SPAN.max, Math.max(SPAN[0], d.size * d.size * Math.min(DUEL_SPAN.len, d.path.length / (76 * d.g))));
    return Math.max(SPAN[0], d.size * d.size * Math.min(game.form.trait === 'muhen' ? SPAN[1] : Infinity, d.path.length / (76 * d.g)));
  }
  /**
   * 背の高い番人の頭が、画面の上で切れないように、カメラを引く倍率を決めます。番人が遠く離れている間は、引きません。
   * @param {object} game ゲーム @param {number} D いまのカメラの距離 @param {number} pitch 見下ろす角度 @returns {number} 1以上の倍率
   */
  _tall(game, D, pitch) {
    const b = game.boss;
    if (!b || b.serpent || !this.bossG) return 1;
    const h = this.bossG.tall * b.r * 1.12,
      z = b.z - this.focus.z,
      far = Math.hypot(b.x - game.d.x, b.z - game.d.z) / game.d.g,
      // 頭が、画面の高さの TOP の位置に来る距離です(投影の式を、距離について解いたものです)
      need = (h * Math.cos(pitch) - z * Math.sin(pitch)) / (TOP * Math.tan((this.cam.fov * Math.PI) / 360)) + h * Math.sin(pitch) + z * Math.cos(pitch);
    return 1 + (clamp(need / D, 1, PULL) - 1) * (1 - smooth(55, 80, far));
  }
  /** 画面に見えている地面の範囲を、円で返します。@param {number} D カメラまでの距離 @returns {{x:number,z:number,r:number}} */
  _see(D) {
    let r = 0;
    for (const [a, b] of [
      [0, 0],
      [innerWidth, 0],
      [0, innerHeight],
    ]) {
      const p = this.toGround(a, b);
      r = Math.max(r, Math.hypot(p.x - this.focus.x, p.z - this.focus.z));
    }
    return { x: this.focus.x, z: this.focus.z, r: Math.min(r || D * 3, D * 3) + 8 };
  }
  /** 予告の面を更新します。@param {THREE.Mesh} m 面 @param {{poly:number[],near:number}|null} p 予告の形。ないときは消えていきます */
  _prev(m, p) {
    const u = m.material.uniforms.uA;
    u.value = damp(u.value, p ? 0.55 + 0.9 * p.near : 0, 14, 1 / 60);
    if (p) {
      const v = [];
      for (let i = 0; i < p.poly.length; i += 4) v.push(new THREE.Vector2(p.poly[i], p.poly[i + 1]));
      const tri = THREE.ShapeUtils.triangulateShape(v, []),
        a = m.geometry.attributes.position;
      let n = 0;
      for (const t of tri) for (const j of t) if (n < a.count) a.setXYZ(n++, v[j].x, 0.3, v[j].y);
      m.geometry.setDrawRange(0, n);
      a.needsUpdate = true;
    }
    m.visible = u.value > 0.01;
  }
  /** 立体に動く、巨大な虚空ノ龍と散らばる欠片、夢幻大蛇の首を描きます。いなくなったら片づけます。@param {import('../sim/Game.js').Game} game ゲーム @param {number} g 大きさ @param {number} dt 秒 */
  _giant(game, g, dt) {
    const B = game.boss,
      of = B?.def.vast ? B : null,
      me = { x: game.d.x, z: game.d.z, g },
      mask = this.foeStill > 0.004 ? -8 : 1;
    if (this.titan && this.titan.of !== of) {
      this.titan.dispose();
      this.titan = null;
    }
    if (of && !this.titan) {
      this.titan = new TitanView(this.shared, this.scene, of.def.look);
      this.titan.of = of;
    }
    if (B?.feed) {
      this.shards ||= new ShardView(this.shared, this.scene);
      this.shards.show(true);
      this.shards.update(B.shards, this.time, g);
    } else if (this.shards) {
      this.shards.dispose();
      this.shards = null;
    }
    this.hydra.update(B?.heads ? B : null, me, dt, this.time, this.fogC, mask, this.thin);
    if (!of) return;
    this.titan.show(true);
    if (this.maw !== null) this.titan.bite(this.maw / MAW_TIME, this.cam, this.dist, this.live, this.fogC);
    else this.titan.update(B, me, dt, this.time, this.fogC, mask, this.thin);
  }
  /** 敵の位置と向きを反映します。 */
  _foeUpdate(game, g) {
    const c = {},
      M = new THREE.Matrix4(),
      Q = new THREE.Quaternion(),
      E = new THREE.Euler(),
      P = new THREE.Vector3(),
      S = new THREE.Vector3();
    for (const e of game.foes.list) {
      const m = this.foeMeshes[e.kind];
      if (!m) continue;
      const i = c[e.kind] || 0;
      if (i >= 120) continue;
      c[e.kind] = i + 1;
      const a = e.kind === 'charger' && e.st ? e.a : e.kind === 'shooter' ? Math.atan2(game.d.z - e.z, game.d.x - e.x) : e.dir || 0;
      const s = (e.r / { chaser: 1.5, shooter: 1.8, charger: 1.9, swarm: 0.95, mine: 2.2, gold: 1.7, lamp: 1.4 }[e.kind]) * smooth(0, 0.5, e.born) * 1.25;
      P.set(e.x, (0.4 + 0.3 * Math.sin(this.time * 4 + e.seed * 9)) * g, e.z);
      Q.setFromEuler(
        E.set(
          e.weak ? 0.55 + 0.12 * Math.sin(this.time * 6 + e.seed * 9) : e.kind === 'swarm' ? Math.sin(this.time * 14 + e.seed * 9) * 0.5 : 0,
          -a + (e.kind === 'mine' ? this.time : 0),
          0,
        ),
      );
      m.setMatrixAt(i, M.compose(P, Q, S.setScalar(e.weak ? s * 0.88 : s)));
      m.geometry.attributes.iA.setXYZ(
        i,
        e.kind === 'charger' && e.st === 1 ? 0.5 + 0.5 * Math.sin(this.time * 40) : 0,
        e.ice > 0 ? 1 : e.cold > 0 ? 0.75 : e.weak ? 0.4 : 0,
        GOOD.has(e.kind) || e.weak ? 0 : 1,
      );
    }
    for (const k in this.foeMeshes) {
      const m = this.foeMeshes[k];
      m.count = c[k] || 0;
      if (m.count) {
        m.instanceMatrix.needsUpdate = true;
        m.geometry.attributes.iA.needsUpdate = true;
      }
    }
  }
  /** 主の位置と、手足の動きを反映します。 */
  _bossUpdate(game, dt) {
    const b = game.boss,
      G = this.bossG;
    if (!G || !b) return;
    const t = this.time;
    G.hit = Math.max(0, G.hit - dt * 2.6);
    const hop = b.def.id === 'neko' && !b.pat ? Math.abs(Math.sin(b.t * 5)) * 1.6 : 0,
      sq = 1 + 0.05 * Math.sin(b.t * 10) * (hop > 0 ? 1 : 0.3),
      born = G.born ?? 1 - Math.pow(1 - clamp(b.t / 0.9, 0, 1), 3);
    G.position.set(b.x, hop * game.d.g + (this.world.space ? 1.5 : 0) + (1 - born) * 60, b.z);
    G.rotation.set(b.stagger > 0 ? 0.18 * Math.sin(t * 34) : 0, -b.dir, 0, 'YXZ');
    G.scale.set(b.r * 1.12, b.r * 1.12 * sq, b.r * 1.12);
    this.bossMat.uniforms.uA.value.set(G.hit * 0.9, b.cold > 0 ? 0.5 : 0, b.rage ? 1.5 : 0.6);
    if (G.u) {
      G.u.uHit.value = G.hit;
      G.u.uR.value = b.rage ? 1 : 0;
      G.rotation.y = t * 0.1;
    }
    for (const m of this.bossParts || []) {
      if (m.anim === 'wave') m.rotation.z = -0.25 + (b.pat === 'fan' || b.pat === 'stomp' ? 0.95 * Math.sin(t * 14) : 0.42 * Math.sin(t * 3.4));
      if (m.anim === 'arm' || m.anim === 'arm2')
        m.rotation.set((m.anim === 'arm' ? -1 : 1) * 0.35, 0, 0.5 * Math.sin(t * 2.4 + (m.anim === 'arm' ? 0 : 3)) + (b.pat === 'beam' ? 1.2 : 0));
      if (m.anim === 'nod') {
        m.rotation.z = 0.14 * Math.sin(t * 2);
        m.position.x = 0.95 + (b.pat === 'charge' ? 0.14 : 0);
      }
      if (m.anim === 'gyro') m.rotation.set(t * 0.9, t * 0.5, 0);
      if (m.anim === 'gyro2') m.rotation.set(1.3 - t * 1.2, 0, t * 0.7);
      if (m.anim === 'gyro3') m.rotation.set(t * 1.6, 1.1, t * 0.4);
      if (m.anim === 'flip') m.rotation.set(0, m.ry + 0.4 * Math.sin(t * 3 + m.position.x * 4), 0);
      if (m.anim === 'eye') {
        const o = clamp(b.rage ? 1 : 0.32, 0, 1);
        m.scale.set(1, damp(m.scale.y, o * (Math.sin(t * 0.9) > 0.985 ? 0.1 : 1), 10, dt), 1);
      }
    }
  }
  /** 明かりの地図を描きます。龍の体・弾・爆発が、まわりを照らします。 */
  _lightmap(game, g) {
    const size = 150 * g * Math.pow(this._span(game), 0.42),
      O = this.shared.uLightO.value.set(this.focus.x, this.focus.z, size, 0),
      A = this.la.array,
      C = this.lc.array;
    let n = 0;
    const put = (x, z, r, c, k) => {
      if (n >= this.ln) return;
      A[n * 3] = ((x - O.x) / size) * 2;
      A[n * 3 + 1] = ((z - O.y) / size) * 2;
      A[n * 3 + 2] = (r / size) * 2;
      C[n * 3] = c[0] * k;
      C[n * 3 + 1] = c[1] * k;
      C[n * 3 + 2] = c[2] * k;
      n++;
    };
    const G = this.glow,
      heat = game.trait.heat === 1;
    if (game.over !== 'dead')
      for (let i = 0; i < Math.min(180, game.bodyN); i += 2)
        put(
          game.bodyPts[i * 2],
          game.bodyPts[i * 2 + 1],
          10.5 * g,
          this.gala && (i >> 3) & 1 ? this.gala : G,
          (this.gala ? 0.42 : 0.3) * (heat ? 1.6 : 1) * (1 - i / (game.bodyN * 1.5)),
        );
    put(game.d.x + Math.cos(game.d.dir) * 3 * g, game.d.z + Math.sin(game.d.dir) * 3 * g, 16 * g, G, 0.75);
    for (const l of this.fx.lights) {
      const k = 1 - l.t / l.life;
      put(l.x, l.z, l.r, l.c, k * k);
    }
    for (const B of game.lords) {
      if (Math.hypot(B.x - O.x, B.z - O.y) > size) continue;
      put(B.x, B.z, 26 * g, B.def.look?.glow || (B.def.id === 'sun' ? [1.4, 0.6, 0.2] : [1, 0.2, 0.5]), 0.6);
      if (B.serpent) for (let i = 0; i < 70; i += 6) put(B.pts[i * 2], B.pts[i * 2 + 1], 10 * g, B.def.look.glow, 0.4);
    }
    for (const l of this.arts.lights()) put(l.x, l.z, l.r, l.c, l.k);
    let k = 0;
    for (const b of game.bullets) {
      if (++k % 3 === 0) put(b.x, b.z, 4.4 * g, [1, 0.14, 0.45], 0.42);
    }
    for (const e of game.foes.list) if (GOOD.has(e.kind)) put(e.x, e.z, (e.kind === 'gold' ? 13 : 7) * g, GOLD, e.kind === 'gold' ? 1.3 : 0.7);
    const E = game.happen.now;
    if (E?.kind === 'treat') put(E.x, E.z, E.r * 1.5, GOLD, 0.8 + 0.2 * Math.sin(this.time * 6));
    for (const f of game.fires) put(f.x, f.z, 6 * g, [1, 0.42, 0.1], 0.5);
    this.lm.geometry.instanceCount = n;
    this.la.needsUpdate = true;
    this.lc.needsUpdate = true;
    const r = this.r;
    r.setRenderTarget(this.lightRT);
    r.setClearColor(0, 1);
    r.clear();
    r.render(this.ls, this.lcam);
    r.setClearColor(this.fogC, 1);
  }
  /** 世界の座標を、画面の座標に変えます。@returns {{x:number,y:number}} ピクセル */
  toScreen(x, y, z) {
    const v = new THREE.Vector3(x, y, z).project(this.cam);
    return { x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight };
  }
  /** 画面の座標を、地面の座標に変えます。@returns {{x:number,z:number}} 地面の位置 */
  toGround(px, py) {
    const v = new THREE.Vector3((px / innerWidth) * 2 - 1, -(py / innerHeight) * 2 + 1, 0.5).unproject(this.cam).sub(this.cam.position);
    const t = -this.cam.position.y / Math.min(-0.02, v.y);
    return { x: this.cam.position.x + v.x * t, z: this.cam.position.z + v.z * t };
  }
}
