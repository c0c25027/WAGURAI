import * as THREE from 'three';
import { SafeMaterial } from './SafeMaterial.js';
import { SerpentView } from './SerpentView.js';
import { NOISE } from './glsl.js';
import { lookAt } from './World.js';

/** 値を範囲に収めます。@param {number} v 値 @param {number} [a] 下限 @param {number} [b] 上限 @returns {number} */
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
/** ゆっくり始まり、ゆっくり終わる進み方です。@param {number} k 0〜1 @returns {number} 0〜1 */
export const ease = (k) => ((k = clamp(k)), k * k * (3 - 2 * k));
/** 速く始まり、ゆっくり終わる進み方です。@param {number} k 0〜1 @returns {number} 0〜1 */
export const out = (k) => 1 - (1 - clamp(k)) ** 3;
/** 2つの値の間です。@param {number} a 始め @param {number} b 終わり @param {number} k 割合 @returns {number} */
export const mix = (a, b, k) => a + (b - a) * k;

/** 龍やカメラが通る、なめらかな立体の道すじです。始まりより前と、終わりより先は、まっすぐに延ばします。 */
export class Flight {
  /** @param {THREE.Vector3[]} pts 通る点 */
  constructor(pts) {
    this.c = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    this.c.arcLengthDivisions = 260;
    /** 道すじの長さです。 */
    this.len = this.c.getLength();
    this.a = pts[0].clone();
    this.b = pts[pts.length - 1].clone();
    this.ta = this.c.getTangentAt(0);
    this.tb = this.c.getTangentAt(1);
  }
  /** 始まりからの距離 s の場所を求めます。@param {number} s 距離 @param {THREE.Vector3} o 結果を入れる先 @returns {THREE.Vector3} */
  at(s, o) {
    if (s <= 0) return o.copy(this.a).addScaledVector(this.ta, s);
    if (s >= this.len) return o.copy(this.b).addScaledVector(this.tb, s - this.len);
    return this.c.getPointAt(s / this.len, o);
  }
}

/** ムービーの間だけ見える空です。低い位置のカメラから、星・雲・月と、龍の色の光が見えます。 */
class FilmSky {
  /** @param {object} shared 共有 uniform @param {object} stage 世界の定義 */
  constructor(shared, stage) {
    const L = lookAt(stage),
      deep = (stage.look ?? stage.ground) >= 3;
    this.u = {
      uTime: shared.uTime,
      uFog: { value: new THREE.Color(L.fog) },
      uSky: { value: new THREE.Color(L.sky) },
      uMoon: { value: new THREE.Color(L.moon) },
      /** 龍の色と、その濃さです。 */
      uTint: { value: new THREE.Color(0) },
      uGlow: { value: 0 },
      /** 稲光や爆発の明るさです。 */
      uFlash: { value: 0 },
      uDeep: { value: deep ? 1 : 0 },
      uAt: { value: new THREE.Vector3(0, 0.3, -1).normalize() },
    };
    this.mesh = new THREE.Mesh(
      new THREE.SphereGeometry(1, 40, 24),
      new SafeMaterial({
        uniforms: this.u,
        side: THREE.BackSide,
        depthWrite: false,
        depthTest: false,
        vertexShader:
          'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+position*10.*max(1.,cameraPosition.y*.2),1.);}',
        fragmentShader: `varying vec3 vD;uniform vec3 uFog,uSky,uMoon,uTint,uAt;uniform float uTime,uGlow,uFlash,uDeep;${NOISE}
void main(){vec3 d=normalize(vD);float h=max(d.y,0.);vec3 c=mix(uFog,uSky*uSky*.55+uFog*.6,smoothstep(0.,.75,h));
/* 星は、向きを細かい升に分けて置きます */ vec2 q=vec2(atan(d.z,d.x)*26.,asin(clamp(d.y,-1.,1.))*30.);vec2 id=floor(q),f=fract(q)-.5;float r=h21(id);vec2 o=(vec2(h21(id+3.),h21(id+7.))-.5)*.7;float s=step(.8,r)*smoothstep(.03+.6*(r-.8)*(r-.8)*r*4.,0.,length((f-o)*vec2(cos(d.y*1.4),1.)));float up=smoothstep(.02,.3,h);
c+=mix(vec3(.7,.8,1.2),vec3(1.2,.9,.6),h21(id+9.))*s*(.35+1.3*uDeep)*(.65+.35*sin(uTime*3.+r*80.))*up;
/* 雲と星雲です。龍のいる向きほど、龍の色に照らされます */ vec2 p=d.xz/(h+.22);float n=fbm(p*1.5+vec2(uTime*.05,0.)),m=fbm(p*3.4-vec2(0.,uTime*.08)+n*2.);float cl=smoothstep(.42,.85,n*.62+m*.5)*up;float k=max(dot(d,uAt),0.);
c=mix(c,(uSky*.16+uFog*.5)*(.5+m),cl*(.75-.35*uDeep));c+=uTint*uGlow*(pow(k,7.)*.3+pow(k,2.5)*.1)*(.35+1.5*cl*m);c+=(uTint*.6+.5)*uFlash*(cl*m*1.4+.1);
/* 月は、宇宙に出るまでの世界だけに置きます */ vec3 M=normalize(vec3(-.42,.36,-.86));float md=dot(d,M);c+=(1.-uDeep)*uMoon*(smoothstep(.9972,.9978,md)*(.9+.5*vn(d.xy*42.))+pow(max(md,0.),90.)*.22);
/* 地平線より下は、遠くの地面の暗さに沈めます。地面の切れ目が見えません */ c=mix(uFog*.4,c,smoothstep(-.14,.02,d.y));gl_FragColor=vec4(c,1.);}`,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -50;
  }
  /** 使い終わった資源を解放します。 */
  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

/**
 * 戦いの前後に流す、3Dのムービー1本の土台です。流している間、ゲームの計算は止まります。
 * 場面(cuts)を順に進め、最後に、遊びのカメラへなめらかに戻します。いつでも飛ばせます。
 * 音と文字は、cue を通じて、画面の側(App)に頼みます。
 */
export class Film {
  /**
   * @param {import('./View.js').View} view 描画 @param {object} def 主役の龍の定義 @param {(k:string,...a:any[])=>void} cue 音と文字を頼む関数。k は 'sfx'(音)・'name'(名乗り)・'word'(短い文字)です
   */
  constructor(view, def, cue) {
    this.view = view;
    this.game = view.game;
    this.def = def;
    this.cue = cue;
    this.g = view.game.d.g;
    this.t = 0;
    this.i = -1;
    /** 場面の並びです。秒数と、入るとき・進むときの動作を持ちます。@type {{d:number,enter?:()=>void,play:(k:number,t:number,dt:number)=>void}[]} */
    this.cuts = [];
    /** 遊びのカメラへ戻る秒数です。 */
    this.back = 0.7;
    this.backT = 0;
    this.quake = 0;
    /** 暗さと、流れるにじみです。毎フレーム、場面が決めます。 */
    this.dark = 0;
    this.blur = 0;
    /** 自分の龍を見せるかどうかです。 */
    this.self = false;
    /** 世界を囲む虚空ノ龍の体の、せり上がり具合です(0 地の底、1 遊びのときの高さ。1より大きいと、さらに高く昇ります)。ないときは、描画に任せます。 */
    this.wall = undefined;
    /** 物を見せる範囲と、霧の始まり・終わりの距離です(大きさ1あたり)。 */
    this.wide = 1;
    this.focus = new THREE.Vector3();
    this.pos = new THREE.Vector3();
    this.aim = new THREE.Vector3();
    this.v = new THREE.Vector3();
    this.w = new THREE.Vector3();
    this.fov = 42;
    this.roll = 0;
    // 遊びのカメラの位置と向きを覚えておき、最後に戻ります
    const c = view.cam;
    this.home = { at: view.focus.clone(), p: c.position.clone(), q: c.quaternion.clone(), fov: c.fov, near: c.near, far: c.far };
    this._place();
    this.sky = new FilmSky(view.shared, view.game.stage);
    view.scene.add(this.sky.mesh);
    const G = def.look?.glow || [1, 0.4, 0.6];
    this.glow = G;
    this.sky.u.uTint.value.setRGB(...G);
    /** 出演する龍です。鍵は役の名前です。 */
    this.cast = {};
  }
  /** 終わったあとの遊びのカメラを、世界の中央の上に変えます。最後の龍を倒したあとは、中央から景色を見せるためです。 */
  _center() {
    const H = this.home;
    H.p.x -= H.at.x;
    H.p.z -= H.at.z;
    H.at.set(0, 0, 0);
  }
  /** 舞台の中心を決めます。カメラが端の龍の外に出ないように、中央へ寄せます。 */
  _place() {
    const d = this.game.d,
      r = Math.hypot(d.x, d.z),
      k = Math.min(1, Math.max(0, this.game.rim.r - 95 * this.g) / (r || 1));
    this.o = { x: d.x * k, z: d.z * k };
    this.focus.set(this.o.x, 0, this.o.z);
  }
  /**
   * 舞台の座標を、世界の座標に変えます。どれも、龍の大きさ g を1とします。
   * @param {number} f 奥への距離(負なら手前) @param {number} u 高さ @param {number} r 右への距離 @returns {THREE.Vector3}
   */
  pt(f, u, r) {
    return new THREE.Vector3(this.o.x + r * this.g, u * this.g, this.o.z - f * this.g);
  }
  /** 舞台の座標の並びから、道すじを作ります。@param {number[][]} L [奥, 高さ, 右] の並び @param {number} [m] 左右を反転するなら -1 @returns {Flight} */
  way(L, m = 1) {
    return new Flight(L.map(([f, u, r]) => this.pt(f, u, r * m)));
  }
  /** 龍を1体、舞台に呼びます。@param {string} key 役の名前 @param {object} look 見た目 @param {number} size 太さの倍率 @param {number} len 体の長さ(大きさ1あたり) @returns {object} 役 */
  call(key, look, size, len) {
    const v = new SerpentView(this.view.shared, look, len > 260 ? 420 : undefined);
    this.view.scene.add(v.group);
    return (this.cast[key] = { v, size: size * this.g, len: len * this.g, way: null, s: 0, jaw: 0, on: true, sway: 1 });
  }
  /** カメラを置きます。@param {THREE.Vector3} p 位置 @param {THREE.Vector3} at 見る先 @param {number} [fov] 画角 @param {number} [roll] 傾き */
  look(p, at, fov = 42, roll = 0) {
    this.pos.copy(p);
    this.aim.copy(at);
    this.fov = fov;
    this.roll = roll;
  }
  /** 画面を揺らします。@param {number} v 強さ */
  shake(v) {
    this.quake = Math.max(this.quake, v);
  }
  /** 稲光のように、空を光らせます。@param {number} v 明るさ */
  flash(v) {
    this.sky.u.uFlash.value = Math.max(this.sky.u.uFlash.value, v * (this.view.flashAmp ?? 1));
  }
  /**
   * 龍が吠えます。口が開き、空気が震え、口から光の粒が飛びます。
   * @param {object} c 役 @param {number} t 吠えはじめてからの秒数 @param {number} dt 秒 @param {number} [dur] 吠える秒数
   */
  roar(c, t, dt, dur = 1.1) {
    if (t < 0) return;
    if (!c.roared) {
      c.roared = true;
      this.shake(.65);
      this.flash(.55);
      this.view.fade.ab = 0.05;
      this.cue('sfx', 'boss', 1);
      this.cue('sfx', 'roar', 0.9, 0.7);
    }
    const k = out(t / 0.14) * (1 - ease((t - dur) / 0.35));
    c.jaw = 0.62 * k * (1 + 0.06 * Math.sin(t * 60));
    this.blur = Math.max(this.blur, 0.009 * k);
    this.shake(0.42 * k);
    if (dt > 0 && k > 0.4) {
      const h = c.v.head,
        f = this.v.set(1, -0.12, 0).applyQuaternion(h.quaternion),
        s = this.g;
      for (let i = 0; i < 5; i++)
        this.view.fx.p(
          h.position.x + f.x * 3 * c.size,
          h.position.y + f.y * 3 * c.size - 0.6 * c.size,
          h.position.z + f.z * 3 * c.size,
          [(f.x + (Math.random() - 0.5) * 0.7) * 60 * s, (f.y + (Math.random() - 0.5) * 0.5) * 50 * s, (f.z + (Math.random() - 0.5) * 0.7) * 60 * s],
          this.glow.map((q) => q * 0.9),
          0.7,
          0.55 * s,
        );
    }
  }
  /** 飛ばします。すぐに、遊びのカメラへ戻りはじめます。 */
  skip() {
    if (this.i >= this.cuts.length) return;
    this.back = Math.min(this.back, 0.35);
    this._leave();
  }
  /** 飛ばせるようになったかどうかです。始まった直後の、遊びの続きの操作では飛ばしません。@returns {boolean} */
  get canSkip() {
    return this.age > 0.45 && this.i < this.cuts.length;
  }
  /** 場面を終え、戻りの動きに入ります。龍は、本物の界の龍と入れ替わります。 */
  _leave() {
    this.i = this.cuts.length;
    this.backT = 0;
    this.out = { p: this.view.cam.position.clone(), q: this.view.cam.quaternion.clone(), fov: this.view.cam.fov };
    this.self = true;
    for (const c of Object.values(this.cast)) c.on = false;
    this.cue('leave');
    this.leave?.();
  }
  /** 戻りはじめたかどうかです。戻りの間は、本物の龍を見せます。@returns {boolean} */
  get leaving() {
    return this.i >= this.cuts.length;
  }
  /** 1フレーム進めます。@param {number} dt 秒 @returns {boolean} 終わったら真 */
  update(dt) {
    this.age = (this.age || 0) + dt;
    this.blur = 0;
    this.quake = Math.max(0, this.quake - dt * 1.6);
    this.sky.u.uFlash.value *= Math.exp(-dt * 7);
    if (!this.leaving) {
      let c = this.cuts[this.i];
      if (!c || this.t >= c.d) {
        this.t = c ? this.t - c.d : 0;
        c = this.cuts[++this.i];
        if (!c) this._leave();
        else {
          this.cue('hush');
          c.enter?.();
        }
      }
      if (c && !this.leaving) {
        c.play(clamp(this.t / c.d), this.t, dt);
        this.t += dt;
      }
    } else {
      this.backT += dt;
      if (this.wall !== undefined) this.wall += ((this.game.rim.gone ? 0 : 1) - this.wall) * Math.min(1, dt * 6);
    }
    this.stir?.(dt);
    for (const c of Object.values(this.cast)) {
      c.v.group.visible = c.on && !!c.way;
      if (!c.v.group.visible) continue;
      c.v.u.uJaw.value = c.jaw;
      c.v.u.uFog.value.copy(this.view.fogC);
      c.v.fly(c.way, c.s, c.len, c.size, dt, this.view.time, c.sway);
    }
    this._camera(dt);
    return this.leaving && this.backT >= this.back;
  }
  /** カメラを、描画に反映します。戻りの間は、遊びのカメラの位置へ寄せます。@param {number} dt 秒 */
  // 各カットの構図を保ったまま、登場と退場で逆方向に距離を変える。
  _scaleShot(camera,dt) {
    const mode=this.scaleShot;
    if(!mode)return;
    const cut=this.cuts[this.i];
    if(!cut)return;
    const u=Math.min(1,this.t/cut.d), k=u*u*(3-2*u);
    const late=this.i===this.cuts.length-1;
    const tier=Math.min(1,(this.game.stageIndex||0)/5);
    let lift=0, retreat=0;
    switch(mode){
      case 'warden': lift=-.075*k; retreat=.085*(1-k); break;
      case 'lord': lift=-(.02+.04*tier)*k; retreat=late?.08*(1-k)-.024*k:(.08+.08*tier)*(1-k); break;
      case 'void': lift=-.035*(1-k); retreat=late?.14*k:.08*(1-k); break;
      case 'unbound': lift=.04*k; retreat=late?.19*k:.12*(1-k); break;
      case 'hydra': lift=late?.05*k:-.035*(1-k); retreat=late?.12*k:.065*(1-k); break;
      case 'end': lift=.055*k; retreat=.15*k; break;
    }
    const p=camera.position, at=this.aim;
    const dist=Math.hypot(p.x-at.x,p.y-at.y,p.z-at.z);
    p.x+=(p.x-at.x)*retreat;
    p.z+=(p.z-at.z)*retreat;
    p.y=Math.max(1.25*this.g,p.y+(p.y-at.y)*retreat+dist*lift);
    // 着地の波紋、咆哮の風圧、宇宙での奥行きの目印。画面の中央は空ける。
    if(!this.view.fx?.p || dt<=0)return;
    const land=mode==='warden'&&this.landed&&!this.ripple;
    const roar=mode==='lord'&&this.lord?.roared&&!this.ripple;
    if(land||roar){
      this.ripple=true;
      const g=this.g, b=this.game.boss, c=land?b:this.lord.v.head.position;
      const r=land?b.r:5*g;
      for(let j=0;j<56;j++){
        const a=j*Math.PI/28, x=Math.cos(a), z=Math.sin(a);
        this.view.fx.p(c.x+x*r,land?.6*g:c.y,c.z+z*r,[x*r*3,(1+j%4)*g,z*r*3],this.glow,.55+.08*(j%4),.38*g,-3*g);
      }
    }
    if(mode==='warden'||mode==='lord'||dist<3*this.g)return;
    const tick=Math.floor(this.age*13);
    if(this.windTick===tick)return;
    this.windTick=tick;
    const a=tick*2.39996, depth=.3+.08*(tick%6), w=dist*depth;
    const dx=(at.x-p.x)/dist,dz=(at.z-p.z)/dist;
    const side=w*Math.cos(a)*.58, rise=w*Math.sin(a)*.33;
    const sign=mode==='end'?1:-1;
    this.view.fx.p(p.x+dx*w-dz*side,p.y+(at.y-p.y)*depth+rise,p.z+dz*w+dx*side,
      [sign*dx*w*.27,sign*w*.09,sign*dz*w*.27],mode==='end'?[1,.77,.39]:[.52,.7,.94],1.15,w*.005);
  }

  _camera(dt) {
    const c = this.view.cam,
      g = this.g;
    if (this.leaving) {
      const k = ease(this.backT / this.back),
        h = this.home;
      c.position.lerpVectors(this.out.p, h.p, k);
      c.quaternion.slerpQuaternions(this.out.q, h.q, k);
      c.fov = mix(this.out.fov, h.fov, k);
      this.dark *= Math.exp(-dt * 8);
      this.sky.u.uGlow.value *= Math.exp(-dt * 6);
    } else {
      c.position.copy(this.pos);
      this._scaleShot(c,dt);
      c.lookAt(this.aim);
      c.fov = this.fov;
      const q = this.quake * this.quake * (this.view.shakeAmp ?? 1),
        T = this.view.live * 34;
      c.position.x += Math.sin(T * 1.3) * q * 1.3 * g;
      c.position.y += Math.sin(T * 1.7 + 2) * q * 1.3 * g;
      c.rotateZ(this.roll * .45 + Math.sin(T) * q * .009);
    }
    // 地面より下へは、もぐりません
    c.position.y = Math.max(c.position.y, 1.2 * g);
    c.near = 0.6 * g;
    c.far = 1400 * g * this.wide;
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
  }
  /** 使い終わった資源を解放し、カメラの設定を元に戻します。 */
  dispose() {
    this.sky.dispose();
    for (const c of Object.values(this.cast)) c.v.dispose();
    const c = this.view.cam;
    c.fov = this.home.fov;
    c.near = this.home.near;
    c.far = this.home.far;
    c.position.copy(this.home.p);
    c.quaternion.copy(this.home.q);
    c.updateProjectionMatrix();
  }
}
