import * as THREE from 'three';
import { SHARD } from '../sim/Feed.js';
import { SafeMaterial } from './SafeMaterial.js';

/** 欠片の大きさです(自分の龍の大きさ1あたり)。 */
const SIZE = 1.9;
/** 欠片の数の上限です。 */
const MOST = 110;
/** 欠片の光の色です。敵の桃色、背景の青や紫、どの龍の光とも紛れない、明るい黄緑です。 */
export const SHARD_RGB = [1.15, 1.95, 0.35];

/** 虚空ノ龍から散る、星の欠片を描くクラスです。第1の姿と第2の姿の両方で使います。 */
export class ShardView {
  /** @param {object} shared 共有 uniform @param {THREE.Scene} scene 置き場所 */
  constructor(shared, scene) {
    const geo = new THREE.OctahedronGeometry(1, 0);
    geo.scale(0.62, 1.25, 0.62);
    this.shards = new THREE.InstancedMesh(
      geo,
      new SafeMaterial({
        uniforms: { uTime: shared.uTime },
        vertexShader:
          'varying vec3 vP,vW;varying float vI;void main(){vP=position;vI=float(gl_InstanceID);vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
        fragmentShader:
          'varying vec3 vP,vW;varying float vI;uniform float uTime;void main(){vec3 N=normalize(cross(dFdx(vW),dFdy(vW))),V=normalize(cameraPosition-vW);float f=abs(dot(N,V));float s=.5+.5*sin(uTime*4.+vI*2.4);vec3 c=mix(vec3(.55,1.5,.1),vec3(2.1,2.3,1.5),pow(f,2.))+vec3(.7,1.3,.2)*pow(max(0.,1.-abs(vP.y)),6.)*s;gl_FragColor=vec4(c,1.);}',
      }),
      MOST,
    );
    // 星や灯りの多い地面に紛れないように、暗い縁取りを付けます
    this.edge = new THREE.InstancedMesh(
      geo,
      new SafeMaterial({
        side: THREE.BackSide,
        vertexShader: 'void main(){gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position*1.42,1.);}',
        fragmentShader: 'void main(){gl_FragColor=vec4(.01,.0,.03,1.);}',
      }),
      MOST,
    );
    // 地面には、脈打つ光の輪を敷き、遠くからでも落ちている場所が分かるようにします
    const flat = new THREE.PlaneGeometry(2, 2);
    flat.rotateX(-Math.PI / 2);
    this.halo = new THREE.InstancedMesh(
      flat,
      new SafeMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uTime: shared.uTime, uC: { value: new THREE.Vector3(...SHARD_RGB) } },
        vertexShader:
          'varying vec2 v;varying float vI;void main(){v=position.xz;vI=float(gl_InstanceID);gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.);}',
        fragmentShader:
          'varying vec2 v;varying float vI;uniform float uTime;uniform vec3 uC;void main(){float d=length(v);if(d>1.)discard;float r=.62+.1*sin(uTime*3.+vI*1.7);gl_FragColor=vec4(uC*(smoothstep(.09,.0,abs(d-r))*.8+pow(1.-d,2.)*.5),1.);}',
      }),
      MOST,
    );
    this.halo.renderOrder = 3;
    this.edge.instanceMatrix = this.shards.instanceMatrix;
    this.shards.frustumCulled = this.edge.frustumCulled = this.halo.frustumCulled = false;
    scene.add(this.shards, this.edge, this.halo);
    this.m = new THREE.Matrix4();
    this.q = new THREE.Quaternion();
    this.e = new THREE.Euler();
    this.p = new THREE.Vector3();
    this.k = new THREE.Vector3();
  }
  /** 1フレーム分を反映します。@param {object[]} list 欠片の一覧 @param {number} time 時刻 @param {number} g 自分の龍の大きさ。育っても、欠片が画面で小さくならないように合わせます */
  update(list, time, g) {
    let n = 0;
    for (const s of list) {
      // 消える前の2秒は、点滅して知らせます
      if (n >= MOST || (s.t > SHARD.life - 2 && Math.sin(s.t * 22) > 0.2)) continue;
      const k = s.size * SIZE * g;
      this.e.set(0.35 * Math.sin(time * 1.7 + s.spin), time * 1.6 + s.spin, 0.35);
      this.p.set(s.x, s.y + (1.9 + 0.35 * Math.sin(time * 2.6 + s.spin)) * k, s.z);
      this.m.compose(this.p, this.q.setFromEuler(this.e), this.k.setScalar(k));
      this.shards.setMatrixAt(n, this.m);
      this.p.y = 0.25 * g;
      this.halo.setMatrixAt(n++, this.m.compose(this.p, this.q.identity(), this.k.setScalar(k * 2.6)));
    }
    this.shards.count = this.edge.count = this.halo.count = n;
    this.shards.instanceMatrix.needsUpdate = this.halo.instanceMatrix.needsUpdate = true;
  }
  /** 見せるかどうかを切り替えます。@param {boolean} on 見せるなら真 */
  show(on) {
    this.shards.visible = this.edge.visible = this.halo.visible = on;
  }
  /** 使い終わった資源を解放します。 */
  dispose() {
    this.shards.removeFromParent();
    this.shards.geometry.dispose();
    this.shards.material.dispose();
    this.shards.dispose();
    this.edge.removeFromParent();
    this.edge.material.dispose();
    this.edge.dispose();
    this.halo.removeFromParent();
    this.halo.geometry.dispose();
    this.halo.material.dispose();
    this.halo.dispose();
  }
}
