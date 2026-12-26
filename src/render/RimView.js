import * as THREE from 'three';
import { SafeMaterial } from './SafeMaterial.js';
import { DragonHead } from './DragonHead.js';
import { BODY_FS, FIN_FS, HEAD_FS, HEAD_VS, finGeo, litBody } from './SerpentView.js';
import { KEEP_GLSL } from './Sightline.js';

/**
 * 体の太さ(半径)です。ふだん囲んでいる界の龍・最後の世界を囲む龍・外を回る次の世界の龍・龍戦の6体・虚空ノ龍の順です。
 * 旅の龍は、画面に全身の幅が収まらないほど太くし、世界を囲む龍が、とても大きいことを見せます。
 */
export const THICK = { coil: 52, last: 84, outer: 84, chain: 11, giant: 110 };
/** この太さを超える体は、一部を地面に沈め、鰭を短くします。 */
const HUGE = 20;
/** とても太い体を沈める深さです(太さに対する倍率)。手前の端で、体が自分の龍を隠さないようにします。 */
const SINK = 0.82;
/** 沈めた体は、地面の高さで見える幅が細くなります。見える縁が端の線に接するように、内側へ寄せる量です(太さに対する倍率)。 */
const PULL = 0.25;
/** 体が流れる速さ(1秒あたりの距離)と、界の龍が頭上を横切る間の倍率です。 */
const FLOW = 9,
  SURGE = 17;
/** 界の龍が倒れたとき、端の龍が外へ飛び去って消えるまでの秒数です。次の世界が広がりはじめる(1.5秒)前に終わります。 */
const LEAVE = 1.35;
/** 界の龍の登場ムービーが終わってから、外を回る次の世界の龍が、下からせり上がりきるまでの秒数です。 */
const RISE = 1.8;
/** 虚空ノ龍の体が、地の底に隠れているときの深さです(太さに対する倍率)。鰭の先まで隠れます。 */
const PIT = 3;
/** 体のまわりを分ける数と、鰭の列の数です。 */
const ROUND = 14,
  ROWS = 3;

/**
 * 端を囲む体の中心の道すじを求める関数です。頭の位置を決める JS の側(RimCoil._at)と、同じ式にします。
 * 波打っても、体の内側が端の線(uR)より中へは入りません。
 */
const PATH = `
uniform float uTime,uR,uT,uT0,uA0,uSpan,uSpin,uHead,uSink,uDive,uFinK,uPull;
float wide(float u){ /* 首だけを細くします。尾は細くならず、地の下へもぐります */ return mix(1.,.72+.28*smoothstep(0.,.025,u),uHead); }
vec3 mid(float u,out float a){ a=uA0+uSpin+u*uSpan; float r=uR+uT*(1.-uPull+.22*(1.+sin(a*9.+uTime*.35))); return vec3(cos(a)*r,uT*(.22+.2*sin(a*13.-uTime*.5)-uDive*(1.-smoothstep(0.,.11,min(u+uHead,1.-u))))-uSink,sin(a)*r); }`;
const BODY_VS = `${PATH} attribute vec2 aP; varying vec3 vN,vW,vT; varying vec2 vU; varying float vA;
void main(){ float a; vec3 c=mid(aP.x,a); vec3 o=vec3(cos(a),0.,sin(a)); float w=aP.y*6.2831853; vec3 n=vec3(0.,1.,0.)*cos(w)+o*sin(w); vec3 p=c+n*uT*wide(aP.x);
 vA=aP.x; vT=vec3(-sin(a),0.,cos(a)); vN=mat3(modelMatrix)*n; /* 頭のない体は、つなぎ目で鱗の列がずれないように、列の数を整えます */ /* 太さが変わっても、鱗の列の数は変えません */ float rows=uSpan*uR*1.1016/uT0; vU=vec2(aP.x*mix(floor(rows+.5),rows,uHead)/.81,aP.y); vec4 q=modelMatrix*vec4(p,1.); vW=q.xyz; gl_Position=projectionMatrix*viewMatrix*q; }`;
const FIN_VS = `${PATH} attribute vec2 iF; varying vec2 vU; varying float vK,vA; varying vec3 vW;
void main(){ vU=uv; vK=iF.y; vA=iF.x; float a; vec3 c=mid(iF.x,a); vec3 o=vec3(cos(a),0.,sin(a)),f=vec3(sin(a),0.,-cos(a)); float th=(iF.y-1.)*1.3,w=wide(iF.x); vec3 u=vec3(0.,cos(th),0.)+o*sin(th); vec3 lean=normalize(u-f*.55),n=cross(f,lean);
 float s=uT*(1.5+.45*sin(iF.x*911.))*(iF.y==1.?1.:iF.y==0.?.38:.8)*w*uFinK; /* 内側の列は、遊べる範囲にかぶらないように短くします */ vec3 p=position; float k=p.y*p.y; p.x-=k*(.36+.12*sin(uTime*2.-iF.x*300.)); p.z+=k*.22*sin(uTime*2.4-iF.x*340.+iF.y);
 vec4 q=modelMatrix*vec4(c+u*uT*w*.86+(f*p.x+lean*p.y+n*p.z)*s,1.); vW=q.xyz; gl_Position=projectionMatrix*viewMatrix*q; }`;
/** 遠くを霧に溶かし、ほどけた所を消し、消えぎわを光らせます。 */
const veil = (fs) =>
  `varying float vA; uniform float uGone,uFade; uniform vec3 uFog,uFocus; uniform vec2 uFogR;${KEEP_GLSL}\n${fs
    .replace(
      'uniform sampler2D uLight; uniform vec4 uLightO; uniform vec3 uFog; uniform vec3 uFocus; uniform vec2 uFogR;',
      'uniform sampler2D uLight; uniform vec4 uLightO;',
    )
    .replace(
      /\}\s*$/,
      '',
    )} float gone=1.-uGone-vA; if(gone<0.||keepOf(vW)*.9>grainOf(gl_FragCoord.xy))discard; gl_FragColor.rgb+=uGlow*smoothstep(.03,0.,gone)*step(.001,uGone)*2.; gl_FragColor.rgb=mix(gl_FragColor.rgb,uFog,smoothstep(uFogR.x*1.1,uFogR.y*1.5,distance(vW.xz,uFocus.xz))*.86); gl_FragColor.rgb=mix(uFog,gl_FragColor.rgb,uFade); }`;

/** 端を囲む龍1体の体です。形は GPU で動かすため、毎フレームの作り直しはありません。 */
class RimCoil {
  /**
   * @param {object} shared 共有 uniform @param {object} def 龍の定義(look を使います)
   * @param {{r:number,thick:number,from:number,span:number,head?:boolean,dive?:boolean,dark:number}} o r は端の半径、thick は太さ、from は頭の角度、span は囲む角度、head は頭を見せるか、dive は両端を地の下へもぐらせるか、dark は影の濃さ
   */
  constructor(shared, def, { r, thick, from, span, head = false, dive = false, dark }) {
    const look = def.look,
      body = litBody(look.body),
      one = (v) => ({ value: v });
    this.group = new THREE.Group();
    this.o = { r, thick, from, span };
    this.u = {
      uTime: shared.uTime,
      uLight: shared.uLight,
      uLightO: shared.uLightO,
      uFocus: shared.uFocus,
      uFogR: shared.uFogR,
      // 巨大な体と戦う間だけ、自分の龍にかぶる所を透かします
      uKeep: shared.uKeep,
      uFog: one(new THREE.Color(0)),
      uBody: one(new THREE.Color(body)),
      uFin: one(new THREE.Color(look.fin)),
      uGlow: one(new THREE.Vector3(...look.glow)),
      uSky: one(new THREE.Color(0x6a78b8)),
      uHurt: one(0),
      uDark: one(dark),
      uPulse: one(-99),
      uFire: one(0),
      uGold: one(0),
      uGrand: one(0),
      uR: one(r),
      uT: one(thick),
      uT0: one(thick),
      uA0: one(from),
      uSpan: one(span),
      uSpin: one(0),
      uHead: one(head ? 1 : 0),
      // 並んだ龍の、頭と尾を地の下へ隠す深さです(太さに対する倍率)
      uDive: one(dive || head ? 2.4 : 0),
      uSink: one(0),
      // 太い体では、鰭が画面をおおわないように短くします
      uFinK: one(thick > HUGE ? 0.5 : 1),
      uPull: one(thick > HUGE ? PULL : 0),
      uGone: one(0),
      uFade: one(1),
    };
    const add = (geo, vs, fs) => {
      const m = new THREE.Mesh(geo, new SafeMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: this.u, side: THREE.DoubleSide }));
      m.frustumCulled = false;
      this.group.add(m);
      return m;
    };
    const len = span * r;
    add(this._tube(Math.ceil(len / (thick * 0.55))), BODY_VS, veil(BODY_FS));
    add(this._fins(Math.ceil(len / (thick * 1.25))), FIN_VS, veil(FIN_FS));
    if (head) {
      this.head = add(
        new DragonHead(body, look.fin).build(),
        HEAD_VS.replace('varying float vE;', 'varying float vE,vA;').replace('vE=aE;', 'vE=aE;vA=0.;'),
        veil(HEAD_FS),
      );
      this.head.scale.setScalar((1.5 * thick) / 1.36);
    }
  }
  /** 筒の形です。頂点は、体に沿った割合と、まわりの割合だけを持ちます。@param {number} n 体に沿って分ける数 @returns {THREE.BufferGeometry} */
  _tube(n) {
    const g = new THREE.BufferGeometry(),
      P = [],
      I = [];
    for (let i = 0; i <= n; i++)
      for (let j = 0; j <= ROUND; j++) {
        P.push(i / n, j / ROUND);
        if (i < n && j < ROUND) {
          const a = i * (ROUND + 1) + j,
            b = a + ROUND + 1;
          I.push(a, a + 1, b, a + 1, b + 1, b);
        }
      }
    g.setAttribute('aP', new THREE.Float32BufferAttribute(P, 2));
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((P.length / 2) * 3), 3));
    g.setIndex(I);
    return g;
  }
  /** 鰭の並びです。@param {number} n 1列の枚数 @returns {THREE.InstancedBufferGeometry} */
  _fins(n) {
    const f = finGeo(),
      g = new THREE.InstancedBufferGeometry(),
      A = new Float32Array(n * ROWS * 2);
    g.setIndex(f.index);
    g.setAttribute('position', f.attributes.position);
    g.setAttribute('uv', f.attributes.uv);
    for (let i = 0; i < n * ROWS; i++) A.set([(Math.floor(i / ROWS) + 0.5) / n, i % ROWS], i * 2);
    g.setAttribute('iF', new THREE.InstancedBufferAttribute(A, 2));
    g.instanceCount = n * ROWS;
    return g;
  }
  /** 地面に沈めておく、ふだんの深さです。@returns {number} */
  get base() {
    return this.o.thick > HUGE ? SINK * this.u.uT.value : 0;
  }
  /** 太さを変えます。@param {number} k 倍率 */
  slim(k) {
    this.u.uT.value = this.o.thick * k;
  }
  /** 頭を、体の先に合わせます。式は PATH の mid と同じです。@param {number} t 時刻 */
  _at(t) {
    const u = this.u,
      T = u.uT.value,
      a = this.o.from + u.uSpin.value,
      r = u.uR.value + T * (1 - u.uPull.value + 0.22 * (1 + Math.sin(a * 9 + t * 0.35)));
    this.head.position.set(Math.cos(a) * r, T * (0.22 + 0.2 * Math.sin(a * 13 - t * 0.5)) - u.uSink.value + 0.25 * T, Math.sin(a) * r);
    this.head.rotation.set(0, -Math.atan2(-Math.cos(a), Math.sin(a)), 0.05 * Math.sin(t * 1.3), 'YXZ');
    this.head.visible = u.uGone.value < 0.98;
  }
  /**
   * 1フレーム進めます。頭のほうへ、ゆっくり泳ぎます。
   * @param {number} t 時刻 @param {number} dt 秒 @param {THREE.Color} fog 霧の色 @param {number} fade 見え具合(0〜1) @param {number} [fast] 泳ぐ速さの倍率
   */
  update(t, dt, fog, fade, fast = 1) {
    const u = this.u;
    u.uSpin.value -= ((FLOW * fast) / this.o.r) * dt;
    u.uFog.value.copy(fog);
    u.uFade.value = fade;
    if (this.head) this._at(t);
  }
  /** 使い終わった資源を解放します。 */
  dispose() {
    this.group.traverse((o) => {
      o.geometry?.dispose();
      o.material?.dispose();
    });
  }
}

/** 世界の端を囲む龍を描くクラスです。計算の側(Rim)の状態に合わせて、囲む龍と、外を回る龍を入れ替えます。 */
export class RimView {
  /** @param {object} shared 共有 uniform @param {import('../sim/Rim.js').Rim} rim 端の状態 */
  constructor(shared, rim) {
    this.rim = rim;
    this.group = new THREE.Group();
    const n = rim.coil.length,
      m = rim.outer.length;
    this.shared = shared;
    /** いま描いている、囲む龍の一覧です。虚空ノ龍に入れ替わったことを、これで見分けます。 */
    this.who = rim.coil;
    /** 虚空ノ龍が現れて、外へ飛び去る龍たちです。 */
    this.old = [];
    /** いくつかの龍を、角度を分け合って並べます。@param {object[]} list 龍 @param {object} o RimCoil の設定 @returns {RimCoil[]} */
    const lay = (list, o) =>
      list.map((def, i) => new RimCoil(shared, def, { ...o, from: 0.6 + (i / list.length) * 6.28319, span: (6.28319 / list.length) * (o.dive ? 1.1 : 1) }));
    // 端の龍は、体だけを見せます。並んだ龍は、頭と尾を地の下へもぐらせます。
    this.coil = lay(rim.coil, { r: rim.r, thick: this._thick(rim), dive: n > 1, dark: 0 });
    /** 体の流れの勢いです(0 ふだん、1 いちばん速い)。 */
    this.surge = 0;
    /** 外へ飛び去りはじめてからの割合です(0 囲んでいる、1 見えなくなった)。 */
    this.away = 0;
    /** 外を回る龍の、せり上がり具合です(0 隠れている、1 上がりきった)。 */
    this.rise = 1;
    this.outer = lay(rim.outer, { r: rim.max, thick: THICK.outer, dive: m > 1, dark: 0.3 });
    for (const c of [...this.coil, ...this.outer]) this.group.add(c.group);
    this._pose();
  }
  /** ふだん囲んでいる龍の太さです。@param {import('../sim/Rim.js').Rim} rim 端の状態 @returns {number} */
  _thick(rim) {
    if (rim.giant) return THICK.giant;
    return rim.coil.length > 1 ? THICK.chain : rim.last ? THICK.last : THICK.coil;
  }
  /** 囲む龍が、虚空ノ龍に入れ替わったときの処理です。それまでの龍は外へ飛び去り、虚空ノ龍は、地の底で待ちます。 */
  _swap() {
    this.who = this.rim.coil;
    // すでにほどけた龍は、残しません
    this.old = [...this.coil, ...this.outer].filter((c) => c.group.visible || (c.dispose(), c.group.removeFromParent(), false));
    this.off = 0;
    this.outer = [];
    this.coil = this.who.map((def) => new RimCoil(this.shared, def, { r: this.rim.span, thick: THICK.giant, from: 0.6, span: 6.28319, dark: 0 }));
    for (const c of this.coil) this.group.add(c.group);
    this.rise = 0;
  }
  /** 入れ替わった龍を、外へ飛び去らせ、見えなくなったら消します。@param {number} t 時刻 @param {number} dt 秒 @param {THREE.Color} fog 霧の色 @param {number} fade 見え具合 */
  _leave(t, dt, fog, fade) {
    if (!this.old.length) return;
    this.off += dt / LEAVE;
    const f = this.off ** 2;
    for (const c of this.old) {
      c.u.uR.value = c.o.r * (1 + 1.5 * f);
      c.u.uSink.value = c.base * (1 - f) - 70 * f;
      c.update(t, dt, fog, fade * (1 - Math.max(0, (this.off - 0.6) / 0.4)), SURGE);
      if (this.off < 1) continue;
      c.group.removeFromParent();
      c.dispose();
    }
    if (this.off >= 1) this.old = [];
  }
  /** ほどけ具合を反映します。囲んでいた龍は尾から消え、外の龍は、下からせり上がります。飛び去るときは、舞い上がりながら輪が広がります。 */
  _pose() {
    const k = this.rim.open,
      f = this.away * this.away,
      out = 1 + 1.5 * f,
      up = 70 * f,
      on = this.away < 1;
    // 自分の龍が大きくなるほど、囲む龍は、少し細く見えます
    for (const c of [...this.coil, ...this.outer]) c.slim(this.rim.slim);
    for (const c of this.coil) {
      if (this.rim.giant) {
        // 虚空ノ龍は、地の底からせり上がり、去るときも、地の底へ沈みます。頭と尾は見せません
        const u = this.rise * (1 - f);
        c.group.visible = u > 0;
        c.u.uR.value = this.rim.at;
        c.u.uSink.value = c.base + (u < 1 ? (1 - u) ** 2 * PIT : 1 - u) * c.o.thick;
        continue;
      }
      c.group.visible = on && k < 1;
      c.u.uGone.value = k * 1.02;
      // 端が遠くへ広がっても、ほどける体は、その場に残します
      c.u.uR.value = Math.min(this.rim.r, this.rim.pen) * out;
      c.u.uSink.value = c.base * (1 - f) - up;
    }
    for (const c of this.outer) {
      const m = Math.min(k, this.rise);
      c.group.visible = !this.rim.clearWall && on && m > 0;
      c.u.uSink.value = c.base * (1 - f) + (1 - m) ** 2 * PIT * c.o.thick - up;
      c.u.uR.value = this.rim.max * out;
    }
  }
  /** 1フレーム進めます。@param {number} t 時刻 @param {number} dt 秒 @param {THREE.Color} fog 霧の色 @param {number} [fade] 見え具合 @param {boolean} [rush] 体を一気に速く流すなら真 @param {boolean} [hush] 外を回る龍を隠すなら真(界の龍が現れる前と、ムービーの間) @param {number} [lift] 虚空ノ龍の体の、せり上がり具合(0〜1。1より大きいと、さらに高く昇ります)。省くと、時間とともに上がりきります */
  update(t, dt, fog, fade = 1, rush = false, hush = false, lift = undefined) {
    if (this.who !== this.rim.coil) this._swap();
    this._leave(t, dt, fog, fade);
    if (this.rim.giant) this.rise = lift ?? (this.rim.gone ? this.rise : Math.min(1, this.rise + dt / RISE));
    else this.rise = hush ? 0 : Math.min(1, this.rise + dt / RISE);
    // 体をほどくムービーの間は、ムービーが上げ下げを決めます
    if (this.rim.gone && !(this.rim.giant && lift !== undefined)) this.away = Math.min(1, this.away + dt / LEAVE);
    this._pose();
    fade *= 1 - Math.max(0, (this.away - 0.6) / 0.4);
    // すぐに速くなり、ゆっくり落ち着きます
    if (this.rim.gone) rush = true;
    this.surge += ((rush ? 1 : 0) - this.surge) * (1 - Math.exp(-dt * (rush ? 5 : 1.6)));
    const k = 1 + (SURGE - 1) * this.surge;
    for (const c of this.coil) if (c.group.visible) c.update(t, dt, fog, fade, this.rim.spreading ? 9 : this.rim.giant ? 2.5 : k);
    for (const c of this.outer) if (c.group.visible) c.update(t, dt, fog, fade, 2.2 * (1 + 5 * this.surge));
  }
  /** 世界を囲む虚空ノ龍の体の、おおよその中心の半径・高さ・太さです。囲んでいないときは null です。@returns {{r:number,y:number,t:number}|null} */
  get mass() {
    const c = this.coil[0];
    if (!this.rim.giant || !c?.group.visible) return null;
    const u = c.u,
      T = u.uT.value;
    return { r: u.uR.value + T * (1.22 - u.uPull.value), y: T * 0.22 - u.uSink.value, t: T };
  }
  /** いま囲んでいる龍の太さ(半径)です。@returns {number} */
  get girth() {
    return this.coil[0].u.uT.value;
  }
  /** 使い終わった資源を解放します。 */
  dispose() {
    this.group.removeFromParent();
    for (const c of [...this.coil, ...this.outer, ...this.old]) c.dispose();
  }
}
