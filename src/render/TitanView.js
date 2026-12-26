import * as THREE from 'three';
import { SerpentView } from './SerpentView.js';
import { smooth } from '../sim/math.js';
import { BODY } from '../sim/Pillar.js';
import { KEEP_GLSL } from './Sightline.js';

/** 体に対する頭の大きさです。ふつうの龍と同じ比率では、頭が画面を埋めるため、小さくします。 */
const HEAD = 0.72;
/** 体の輪切りの角の数です。画面を埋める大きさでも、丸く見える数にします。 */
const SIDES = 48;
/** 体の節の数の上限です。体が細くなるほど、曲がった所が角ばらないように、ここまで節を増やします。 */
const JOINTS = 504;
/** 顔の大写しの値です。どれも、カメラから見ている場所までの距離に対する割合です。size は体の太さ、from と to は顔までの距離の始まりと終わり、low は画面の下へ寄せる量です。head は頭の大きさの倍率、jaw は口の開き(ラジアン)、tilt は顔を上げる角度(ラジアン)の始まりと終わり、turn は顔を上げはじめる時と上げ終える時(0〜1)です。 */
const MAW = { size: 0.1, from: 1.3, to: 0.6, low: 0, head: 1.15, jaw: 1, tilt: [-0.32, 0.2], turn: [0.3, 0.62] };
/** 体の先を細く見せないための、長さの倍率です。 */
const REACH = 5;
/** 体に対する鰭の大きさです。そのままでは、画面の広い所をおおうため、小さくします。 */
const FIN = 0.2;
/**
 * 自分の龍のまわりの地面を、巨大な体がさえぎらないようにします。
 * カメラから見て、その画素の奥にある地面が自分の龍に近いほど、体を細かい点で透かします。地面に立つ柱の足元(uPeek.w より低い所)は、囲む相手なので、ふだんは透かしません。カメラの角度を変えても自分の龍が隠れるときだけ、足元まで透かします。
 * カメラのすぐ前に来た体も、同じように透かします。
 */
const PEEK = `if(uBare<.5){ vec3 W=vW-cameraPosition; float k=(vW.y<cameraPosition.y*.98?keepOf(vW):1.)*smoothstep(uPeek.w*.5,uPeek.w*1.3,vW.y)*uPeek.z; k=max(k,smoothstep(.42,.2,length(W)/length(vec3(uPeek.x,0.,uPeek.y)-cameraPosition))); if(k>grainOf(gl_FragCoord.xy))discard; }`;
/** 遠くと高い所を暗く沈め、手前の自分の龍と、地面の印を見分けやすくします。 */
const DUSK = 'gl_FragColor.rgb*=mix(.62,1.,uBare)*mix(1.,.04+.96*smoothstep(-.1*uPit,uPit,vW.y),step(.001,uPit));if(uBare<.5){gl_FragColor.rgb=mix(gl_FragColor.rgb,uFog,smoothstep(uFogR.x*1.1,uFogR.y*1.4,distance(vW.xz,uPeek.xy))*.8);}';

/** 立体に動く、巨大な体を描くクラスです。虚空ノ龍(VoidTitan)と、夢幻大蛇の首(Head)に使います。 */
export class TitanView {
  /** 顔の大写しの値です。撮影で見くらべられるように、外から読めるようにします。 */
  static MAW = MAW;
  /** @param {object} shared 共有 uniform @param {THREE.Scene} scene 置き場所 @param {object} look 龍の色 @param {{joints?:number,sides?:number,crown?:number,fin?:number}} [shape] 節の上限・輪切りの角の数・頭の大きさ・鰭の大きさ */
  constructor(shared, scene, look, { joints = JOINTS, sides = SIDES, crown = HEAD, fin = FIN } = {}) {
    this.scene = scene;
    this.crown = crown;
    this.fin = fin;
    this.v = new SerpentView(shared, look, joints, sides);
    this.v.reach = REACH;
    // 自分の龍の位置(x・z)、透かす濃さ、透かさない足元の高さです
    this.v.u.uPeek = { value: new THREE.Vector4(0, 0, 0, 1) };
    this.v.u.uKeep = shared.uKeep;
    // 地の底の暗闇に溶ける高さです。0なら溶けません
    this.v.u.uPit = { value: 0 };
    // 顔の大写しの間だけ 1 にし、透かさず、暗くもしません
    this.v.u.uBare = { value: 0 };
    for (const m of [this.v.body, this.v.fins, this.v.head]) {
      const M = m.material;
      // 霧の値は、体の計算だけが、はじめから持っています
      const fog = /uniform vec3 uFog;/.test(M.fragmentShader) ? '' : 'uniform vec3 uFog;uniform vec2 uFogR;';
      M.fragmentShader = `uniform vec4 uPeek;uniform float uBare,uPit;${KEEP_GLSL}${fog}` + M.fragmentShader.replace('void main(){', 'void main(){' + PEEK).replace(/\}\s*$/, DUSK + '}');
    }
    // 手足は、柱のように立つ体では、地面に刺さって見えるため出しません
    for (const l of this.v.legs) l.visible = false;
    if (this.v.aura) this.v.aura.visible = false;
    // ひげは、この大きさでは、画面を横切る白い帯に見えるため出しません
    this.v.whisk.visible = false;
    // 鬣も、節の間が広いと、折れた棒に見えるため出しません
    this.v.mane.visible = false;
    scene.add(this.v.group);
    /** 変身の間に使う、変わる前の体の形です(x・y・z の並び)。 */
    this.from = null;
    /** 変身と顔の大写しで、体を並べる道すじです。始まりからの距離を受け取ります。 */
    this.path = null;
    this.p = new THREE.Vector3();
    this.way = { at: (s, o) => this.path(s, o) };
  }
  /** 色と、透かす範囲を反映します。@param {{x:number,z:number,g:number}} me 自分の龍 @param {THREE.Color} fog 霧の色 @param {number} mask 画素の濃さに書く値 @param {number} [bare] 明るさの戻し具合(0〜1)。0.5 以上なら、透かしもしません @param {number} [thin] 自分の龍が隠れている割合。大きいほど、足元まで透かします */
  _tone(me, fog, mask, bare = 0, thin = 0) {
    const u = this.v.u;
    u.uFog.value.copy(fog);
    u.uMask.value = mask;
    u.uPeek.value.set(me.x, me.z, 0.86 + 0.1 * Math.min(1, 2 * thin), 15 * me.g * Math.max(0.01, 1 - 2 * thin));
    u.uBare.value = bare;
  }
  /** 1フレーム分を反映します。@param {object} B 主(VoidTitan か Head)。Head は、口の開き(jaw)を持ちます @param {{x:number,z:number,g:number}} me 自分の龍 @param {number} dt 秒 @param {number} time 時刻 @param {THREE.Color} fog 霧の色 @param {number} mask 画素の濃さに書く値 @param {number} [thin] 自分の龍が隠れている割合 */
  update(B, me, dt, time, fog, mask, thin = 0) {
    const v = this.v;
    this._tone(me, fog, mask, 0, thin);
    v.fin = this.fin;
    v.fly(B, B.s, B.long, B.r / BODY, dt, time, 0.12);
    v.head.scale.multiplyScalar(this.crown);
    const jaw = B.jaw === undefined ? (B.arches.at(-1)?.cast && !B.arches.at(-1).in ? 0.55 : 0.12) : 0.08 + 0.6 * B.jaw;
    v.u.uJaw.value += (jaw - v.u.uJaw.value) * Math.min(1, dt * 6);
  }
  /**
   * 避けられなかったときの、顔の大写しです。開いた口が、カメラの目の前まで迫ります。
   * @param {number} k 進み具合(0〜1) @param {THREE.PerspectiveCamera} cam カメラ @param {number} D カメラから見ている場所までの距離 @param {number} time 時刻 @param {THREE.Color} fog 霧の色
   */
  bite(k, cam, D, time, fog) {
    const F = (this.f ||= new THREE.Vector3()),
      U = (this.u ||= new THREE.Vector3()),
      size = D * MAW.size,
      rush = 1 - (1 - Math.min(1, k * 1.35)) ** 2.4,
      open = smooth(...MAW.turn, k),
      near = D * (MAW.from + (MAW.to - MAW.from) * rush),
      o = cam.position;
    cam.getWorldDirection(F);
    U.set(0, 1, 0).applyQuaternion(cam.quaternion);
    this.path = (s, q) => {
      // 頭の後ろの体は、はじめは視線に沿って奥へ、そのあとは上の奥へ逃がします
      const a = Math.min(-s, D * 0.3),
        b = Math.max(0, -s - D * 0.3);
      return q.set(
        o.x + F.x * (near + a) - U.x * D * MAW.low + F.x * b * 0.3 + U.x * b * 0.8,
        o.y + F.y * (near + a) - U.y * D * MAW.low + F.y * b * 0.3 + U.y * b * 0.8,
        o.z + F.z * (near + a) - U.z * D * MAW.low + F.z * b * 0.3 + U.z * b * 0.8,
      );
    };
    this._tone({ x: 0, z: 0, g: 1 }, fog, 1, 1);
    this.v.fin = FIN;
    this.v.fly(this.way, 0, D * 1.6, size, 0, time, 0);
    this.v.head.scale.multiplyScalar(MAW.head);
    // はじめは、両目がこちらをにらむ顔で画面を埋め、そのあと顔を上げ、牙の並ぶ口を開きます
    this.v.head.rotateZ(MAW.tilt[0] + (MAW.tilt[1] - MAW.tilt[0]) * open);
    this.v.u.uJaw.value = 0.25 + (MAW.jaw - 0.25) * open;
  }
  /** 見せるかどうかを切り替えます。@param {boolean} on 見せるなら真 */
  show(on) {
    this.v.group.visible = on;
  }
  /** 使い終わった資源を解放します。 */
  dispose() {
    this.v.dispose();
  }
}
