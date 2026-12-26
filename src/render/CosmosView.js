import * as THREE from 'three';
import { NOISE } from './glsl.js';
import { SafeMaterial } from './SafeMaterial.js';

/**
 * 見えるかぎりの宇宙を、外から見た姿です。球の中を、銀河の集まりが網の目のようにつながって光ります。
 * 最後のムービーで、自分の龍がこれを囲んで喰います。
 */
export class CosmosView {
  /** @param {THREE.Scene} scene 置き場所 @param {object} shared 共有 uniform */
  constructor(scene, shared) {
    this.u = {
      uTime: shared.uTime,
      /** 中心と半径です。 */
      uO: { value: new THREE.Vector3() },
      uR: { value: 1 },
      /** 渦を巻く強さと、明るさです。 */
      uTwist: { value: 0 },
      uK: { value: 1 },
    };
    this.mesh = new THREE.Mesh(
      new THREE.SphereGeometry(1, 64, 40),
      new SafeMaterial({
        uniforms: this.u,
        transparent: true,
        depthWrite: false,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        vertexShader: 'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
        fragmentShader: `varying vec3 vW;uniform vec3 uO;uniform float uTime,uR,uTwist,uK;${NOISE}
/* 立体の雑音です。平面の雑音を、奥行きの段ごとにずらしてつなぎます */
float n3(vec3 p){float i=floor(p.z),f=fract(p.z);f=f*f*(3.-2.*f);return mix(vn(p.xy+i*vec2(17.3,9.1)),vn(p.xy+(i+1.)*vec2(17.3,9.1)),f);}
void main(){vec3 p=(vW-uO)/uR,d=normalize(vW-cameraPosition);float b=dot(p,d),L=max(-2.*b,0.),h=L/9.;p+=d*h*(.35+.5*h21(gl_FragCoord.xy*.013));vec3 c=vec3(0.);float a=0.;
for(int i=0;i<9;i++){float r=length(p),w=uTime*.12+uTwist*(1.4-r)*3.;vec3 q=vec3(p.x*cos(w)-p.z*sin(w),p.y,p.x*sin(w)+p.z*cos(w));
float n=n3(q*4.2+3.),m=n3(q*9.4+11.),e=pow(1.-abs(2.*n-1.),9.)*(.2+m*m*1.3),k=pow(1.-abs(2.*n-1.),22.)*pow(m,4.)*9.;float s=smoothstep(1.,.86,r);
c+=(mix(vec3(.1,.2,.75),vec3(.7,.2,.7),smoothstep(.3,.7,n3(q*1.7)))*e*.34+vec3(1.9,1.35,.7)*k*.3)*s*L*.5;a+=e*s*.1;p+=d*h;}
float f=1.-L*.5;c+=vec3(.3,.45,1.2)*pow(f,4.)*(1.-smoothstep(.94,1.,f))*.8;gl_FragColor=vec4(c*uK,clamp(.62*smoothstep(0.,.5,L)+a,0.,.94));}`,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }
  /** 場所と大きさを決めます。@param {THREE.Vector3} o 中心 @param {number} r 半径 @param {number} twist 渦の強さ @param {number} k 明るさ */
  set(o, r, twist, k) {
    this.mesh.visible = r > 0;
    this.mesh.position.copy(o);
    this.mesh.scale.setScalar(Math.max(r, 1e-4));
    this.u.uO.value.copy(o);
    this.u.uR.value = Math.max(r, 1e-4);
    this.u.uTwist.value = twist;
    this.u.uK.value = k;
  }
  /** 使い終わった資源を解放します。 */
  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

/** 宇宙のまわりを一周する、傾いた輪の道すじです。半径は、進みながら変えられます(長さの物差しは、始まりの半径のままです)。 */
export class Hoop {
  /** @param {THREE.Vector3} o 中心 @param {number} r 始まりの半径 @param {number} tilt 傾き(ラジアン) */
  constructor(o, r, tilt) {
    this.o = o;
    this.r = this.base = r;
    this.tilt = tilt;
  }
  /** 一周の長さです。@returns {number} */
  get len() {
    return this.base * 6.28318;
  }
  /** 道すじの上の点です。@param {number} s 始まりからの距離 @param {THREE.Vector3} v 結果を入れる場所 @returns {THREE.Vector3} */
  at(s, v) {
    const a = s / this.base,
      x = Math.cos(a) * this.r,
      z = Math.sin(a) * this.r;
    return v.set(this.o.x + x * Math.cos(this.tilt), this.o.y + x * Math.sin(this.tilt), this.o.z + z);
  }
}
