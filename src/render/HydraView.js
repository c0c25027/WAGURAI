import { SerpentView } from './SerpentView.js';
import * as THREE from 'three';
import { SafeMaterial } from './SafeMaterial.js';
import { TitanView } from './TitanView.js';

/** 首1つの、体の節の上限と、輪切りの角の数です。12本を同時に描くため、1体だけの虚空ノ龍より少なくします。 */
const JOINTS = 168,
  SIDES = 20;
/** 体に対する頭と鰭の大きさです。首が並ぶため、だれの頭か分かるように、頭を大きめにします。 */
const SHAPE = { crown: 1.12, fin: 0.2 };

/** 自分の龍より手前(画面の下側)に立つ首を透かす強さです。side は、横にどれだけ離れたら透かさなくなるか、most は、いちばん強く透かす割合です。 */
const CLEAR = { side: 80, from: -8, full: 14, most: 0.44 };

/** 首の根元に開く、虚空の穴の大きさ(首の半径に対する倍率)と、首が暗闇に溶ける高さ(大きさ1あたり)です。 */
const PIT = { r: 2.7, dark: 17 };

const PIT_VS = `varying vec2 vP;void main(){vP=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
/** 中は何もない黒で、縁は、割れた地面のように不ぞろいです。縁だけに、その龍の色の光が、かすかに残ります。 */
const PIT_FS = `varying vec2 vP;uniform vec3 uGlow;uniform float uSeed,uOpen;
float w(float a){return .05*sin(a*3.+uSeed)+.04*sin(a*7.-uSeed*2.)+.035*sin(a*17.+uSeed*5.)+.02*sin(a*31.+uSeed);}
void main(){float r=length(vP)/max(uOpen,.01),e=.82+w(atan(vP.y,vP.x));if(r>e+.02)discard;
float rim=smoothstep(e-.1,e,r);gl_FragColor=vec4(uGlow*rim*rim*.5,smoothstep(e+.02,e-.01,r));}`;

/** 夢幻大蛇の首が生えてくる、地面の穴です。首の体は、この穴の下の暗闇から伸びて見えます。 */
class Pit {
  /** @param {THREE.Scene} scene 置き場所 @param {object} look 龍の色 @param {number} seed 縁の形の番号 */
  constructor(scene, look, seed) {
    const g = new THREE.CircleGeometry(1, 72);
    g.rotateX(-Math.PI / 2);
    this.scene = scene;
    this.mesh = new THREE.Mesh(
      g,
      new SafeMaterial({
        vertexShader: PIT_VS,
        fragmentShader: PIT_FS,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4,
        uniforms: { uGlow: { value: new THREE.Vector3(...(look.glow || [1, 1, 1])) }, uSeed: { value: seed * 1.7 }, uOpen: { value: 0 } },
      }),
    );
    // 地面の次、ほかの物より先に描きます
    this.mesh.renderOrder = -1;
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
  }
  /** 首の根元に合わせます。首がもぐると、穴も閉じます。@param {object} h 頭 @param {number} g 大きさ */
  update(h, g) {
    const m = this.mesh;
    m.visible = h.sink < 0.995;
    m.position.set(h.root.x, 0.06 * g, h.root.z);
    m.scale.setScalar(h.big * PIT.r);
    m.material.uniforms.uOpen.value = Math.min(1, (1 - h.sink) * 4);
  }
  /** 片づけます。 */
  dispose() {
    this.scene.remove(this.mesh);
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

/** 夢幻大蛇の、12の首と頭を描くクラスです。1つずつ、その龍の色で描きます。 */
export class HydraView {
  /** @param {object} shared 共有 uniform @param {import('three').Scene} scene 置き場所 */
  constructor(shared, scene) {
    this.shared = shared;
    this.scene = scene;
    /** 頭ごとの描画です。@type {Map<import('../sim/HydraHead.js').Head,TitanView>} */
    this.necks = new Map();
  }
  /**
   * 1フレーム分を反映します。引数は TitanView の update と同じです。まだ地の底にある首は、描きません。
   * @param {import('../sim/Hydra.js').Hydra|null} B 夢幻大蛇。いないときは null
   */
  update(B, me, dt, time, fog, mask, thin) {
    this._surface(B, me, dt, time, fog);
    const live = B ? B.heads : [];
    for (const [h, v] of this.necks)
      if (!live.includes(h)) {
        v.dispose();
        v.pit.dispose();
        this.necks.delete(h);
      }
    for (const h of live) {
      let v = this.necks.get(h);
      if (!v) {
        v = new TitanView(this.shared, this.scene, h.def.look, { joints: JOINTS, sides: SIDES, ...SHAPE });
        v.pit = new Pit(this.scene, h.def.look, h.i);
        this.necks.set(h, v);
      }
      v.show(h.sink < 0.995);
      v.pit.update(h, me.g);
      v.v.u.uPit.value = PIT.dark * me.g;
      if (h.sink >= 0.995) continue;
      const x = Math.abs(h.root.x - me.x) / me.g,
        z = (h.root.z - me.z) / me.g,
        to = CLEAR.most * Math.max(0, 1 - (x / CLEAR.side) ** 2) * Math.min(1, Math.max(0, (z - CLEAR.from) / (CLEAR.full - CLEAR.from)));
      v.clear = (v.clear || 0) + (to - (v.clear || 0)) * (1 - Math.exp(-dt * 6));
      v.update(h, me, dt, time + h.phase, fog, mask, Math.max(thin, v.clear));
    }
  }
  /** 傷を負った首を、光らせます。@param {object} h 頭 */

  // 地面の向こう側に胴の一部を浮かべる。接触や攻撃の判定は持たせない。
  _surface(boss, me, dt, time, fog) {
    if (!boss) {
      this.spine?.dispose();
      this.spine = null;
      this.swell = 0;
      return;
    }
    if (!this.spine) {
      const v = this.spine = new SerpentView(this.shared,{body:0x433875,fin:0xc08359,glow:[0.38,0.32,0.85],dark:0.2},168,12);
      v.fin = 0.28;
      for (const part of v.group.children) part.visible = part === v.body || part === v.fins;
      this.scene.add(v.group);
      this.swell = 0;
    }
    const v = this.spine, scale = me.g;
    this.swell = (this.swell + dt) % 13;
    const phase = this.swell / 5.5;
    v.group.visible = phase < 1 && !!boss.alive.length;
    if (!v.group.visible) return;
    const height = 17 * Math.sin(Math.PI * phase) ** 2;
    const cx = boss.core.x, cz = boss.core.z;
    const path = {at(distance, out) {
      const u = distance / (90 * scale);
      const x = cx + u * 84 * scale;
      const z = cz - (62 - 23*u*u + 3*Math.sin(phase*5+u*3))*scale;
      const protect = Math.max(0,1 - Math.hypot(x-me.x,z-me.z)/(34*scale));
      return out.set(x,scale * (-14 + height - 36*u*u - 28*protect),z);
    }};
    v.u.uFog.value.copy(fog);
    v.fly(path,90*scale,180*scale,5.6*scale,dt,time,0.08);
  }
  hurt(h) {
    const v = this.necks.get(h);
    if (v) v.v.hurt = 1;
  }
}
