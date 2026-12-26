import * as THREE from 'three';
import { SIGHT } from '../sim/Sight.js';
import { NOISE } from './glsl.js';
import { SafeMaterial } from './SafeMaterial.js';
import { SerpentView } from './SerpentView.js';
import { Trail } from './Trail.js';

/** 横切る龍の大きさと場所(Sight)の、基準にしたカメラの距離です。 */
const CAM = 66;
/**
 * 空にいると分かる見せ方の値です。距離は、画面の真ん中が原点で、カメラの距離が CAM のときの値です。
 * veil は体の濃さ(1で不透明)、dusk は、逆光の暗さです(1に近いほど、体は暗く、鱗の縁だけが光ります)。shade は地面に落ちる影の濃さ、back は影の中心の奥行き、wide は影の幅の半分です。
 * 体と影の間に、明るい地面が見える場所を選んでいます。離れて見えるほど、高い所にいると伝わるためです。
 */
const SKY = { veil: 0.62, dusk: 0.85, shade: 0.8, back: 9, wide: 3.4 };

/** 地面に落ちる影です。鱗ではなく鰭の並びを縁に出し、体と同じ速さで流します。 */
const SHADE_FS = `varying vec2 v;uniform float uA,uRun,uTilt;${NOISE}
void main(){float x=v.x-uRun,y=v.y-v.x*uTilt-sin(x*.035)*2.2;
 float fin=abs(fract(x*.085+.2*vn(vec2(x*.03,2.)))-.5)*2.;float w=${SKY.wide.toFixed(1)}+(y<0.?2.8:1.)*fin*fin*fin+vn(vec2(x*.05,7.));
 float k=smoothstep(w+.9,w-1.1,abs(y));gl_FragColor=vec4(0.,0.,0.,k*uA);}`;

/**
 * 世界を喰い進めたときに、はるか上空を横切る界の龍を描くクラスです。
 * 当たらない相手だと見て分かるように、体を地面から離して持ち上げ、下の世界が透けて見える濃さで描き、地面には影だけを落とします。
 * 体の太さは世界を囲む龍と同じで、頭と尾は画面に入りません。
 */
export class SkyDragon {
  /** @param {object} shared 共有uniform @param {THREE.Scene} scene 置き場所 @param {object} look 龍の色 @param {number} girth 世界を囲んでいる体の太さ */
  constructor(shared, scene, look, girth) {
    this.girth = girth;
    this.way = new Trail();
    this.body = new SerpentView(shared, look, 1008);
    // 体は、見えない先まで太さを保って続きます
    this.body.reach = 2;
    // 画面をおおう太さなので、鰭は、端の龍と同じように短くします
    this.body.fin = 0.16;
    // 近くで見ると板に見える、たてがみ・ひげ・足と、画面に入らない頭も隠します
    for (const o of [this.body.head, this.body.mane, this.body.whisk, this.body.aura, ...this.body.legs]) if (o) o.visible = false;
    // 下から見上げる体なので、逆光にします。明るい腹が、画面の上を白くおおうのを防ぎます
    this.body.u.uDusk.value = SKY.dusk;
    this.body.sheer();
    this.shade = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2),
      new SafeMaterial({
        uniforms: { uA: { value: 0 }, uRun: { value: 0 }, uTilt: { value: 0 }, uP: { value: new THREE.Vector4() } },
        vertexShader: 'varying vec2 v;uniform vec4 uP;void main(){v=position.xz*vec2(150.,30.);gl_Position=projectionMatrix*viewMatrix*vec4(uP.x+v.x*uP.w,.2,uP.z+v.y*uP.w,1.);}',
        fragmentShader: SHADE_FS,
        transparent: true,
        depthTest: false,
        depthWrite: false,
      }),
    );
    this.shade.frustumCulled = false;
    // 建物や龍の上にも影がかかり、敵の弾や攻撃の印には、かからない順で描きます
    this.shade.renderOrder = -1;
    scene.add(this.shade, this.body.group);
  }
  /**
   * カメラの真ん中と距離に合わせて、体と影を置きます。
   * @param {import('../sim/Sight.js').Sight} sight 動き @param {THREE.Vector3} focus カメラが見ている場所 @param {number} dist カメラの距離 @param {THREE.Color} fog 霧の色 @param {number} dt 秒 @param {number} time 時刻
   */
  update(sight, focus, dist, fog, dt, time) {
    const k = dist / CAM,
      thick = this.girth / k,
      B = this.body,
      u = this.shade.material.uniforms,
      here = 1 - sight.out;
    B.u.uFog.value.copy(fog);
    B.u.uMask.value = SKY.veil * here;
    B.group.position.set(focus.x, (thick + sight.lift) * k, focus.z - (thick * SIGHT.lean + sight.off) * k);
    B.group.scale.setScalar(k);
    B.fly(this.way.on(sight.path), 0, SIGHT.long, thick / 1.36, dt, time, 0.25);
    u.uP.value.set(focus.x, 0, focus.z - (SKY.back + sight.off * 0.4) * k, k);
    u.uA.value = SKY.shade * here;
    u.uRun.value = Math.cos(sight.aim) * SIGHT.speed * sight.t;
    u.uTilt.value = Math.tan(sight.aim);
  }
  /** 使い終えた形と材質を捨てます。 */
  dispose() {
    this.body.dispose();
    this.shade.removeFromParent();
    this.shade.geometry.dispose();
    this.shade.material.dispose();
  }
}
