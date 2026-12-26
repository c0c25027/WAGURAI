import * as THREE from 'three';
import { SafeMaterial, CLEAN } from './SafeMaterial.js';

/** 光のにじみ・色調・画面効果をかけて、画面に出すクラスです。 */
export class Post {
  /** @param {THREE.WebGLRenderer} r 描画器 @param {number} w 幅 @param {number} h 高さ @param {number} samples 輪郭をなめらかにする段階 */
  constructor(r, w, h, samples) {
    this.r = r;
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.scene = new THREE.Scene();
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
    const vs = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
      mk = (fs, u) =>
        new SafeMaterial({
          vertexShader: vs,
          fragmentShader: fs,
          uniforms: u,
          depthTest: false,
          depthWrite: false,
        });
    this.down = mk(
      CLEAN +
        'varying vec2 v;uniform sampler2D t;uniform vec2 px;uniform float th;vec3 g(vec2 o){return clean(texture2D(t,v+o*px).rgb);}void main(){vec3 c=g(vec2(0.))*4.;c+=g(vec2(1.,1.))+g(vec2(-1.,1.))+g(vec2(1.,-1.))+g(vec2(-1.,-1.));c/=8.;if(th>0.){c=min(c,vec3(9.));float l=max(c.r,max(c.g,c.b));c*=smoothstep(th*.55,th*1.6,l);}gl_FragColor=vec4(c,1.);}',
      {
        t: { value: null },
        px: { value: new THREE.Vector2() },
        th: { value: 0 },
      },
    );
    this.up = mk(
      'varying vec2 v;uniform sampler2D t,b;uniform vec2 px;uniform float k;void main(){vec3 c=texture2D(t,v+px*vec2(-1.,0.)).rgb+texture2D(t,v+px*vec2(1.,0.)).rgb+texture2D(t,v+px*vec2(0.,1.)).rgb+texture2D(t,v+px*vec2(0.,-1.)).rgb;c=c*2.+texture2D(t,v+px).rgb+texture2D(t,v-px).rgb+texture2D(t,v+px*vec2(1.,-1.)).rgb+texture2D(t,v+px*vec2(-1.,1.)).rgb;gl_FragColor=vec4(texture2D(b,v).rgb+c/12.*k,1.);}',
      {
        t: { value: null },
        b: { value: null },
        px: { value: new THREE.Vector2() },
        k: { value: 1 },
      },
    );
    this.comp = mk(
      `${CLEAN}varying vec2 v;uniform sampler2D t,b;uniform float uBloom,uFlash,uAb,uBlur,uTime,uDark,uHurt,uSat,uStop;uniform vec2 uC;uniform vec3 uOwn,uWave;uniform vec3 uFlashC;
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec2 d=v-uC;vec3 c;if(uBlur>.002){c=vec3(0.);float w=0.;for(int i=0;i<9;i++){float s=float(i)/9.;float q=1.-s*.6;c+=clean(texture2D(t,v-d*s*uBlur).rgb)*q;w+=q;}c/=w;}else c=clean(texture2D(t,v).rgb);
float r2=dot(v-.5,v-.5);if(uAb>.0005){c.r=mix(c.r,clean(texture2D(t,v+(v-.5)*uAb).r),.85);c.b=mix(c.b,clean(texture2D(t,v-(v-.5)*uAb).b),.85);}
c+=texture2D(b,v).rgb*uBloom;c*=1.-uDark;c=aces(c*1.12);float l=dot(c,vec3(.3,.58,.12));c=mix(vec3(l),c,uSat);c=mix(c,c*c*(3.-2.*c),.25);
if(uStop>.004||uWave.y>.004){float sd=length(d*vec2(uWave.z,1.));
if(uStop>.004){float fr=uStop*2.4-.15,w=smoothstep(fr,fr-.3,sd);float g2=dot(c,vec3(.3,.58,.12));vec3 q=c-min(c.r,min(c.g,c.b)),o=uOwn-min(uOwn.r,min(uOwn.g,uOwn.b));float keep=smoothstep(.9,.985,dot(normalize(q+1e-4),normalize(o+1e-4)))*smoothstep(.8,.95,max(q.r,max(q.g,q.b)));keep=max(keep,smoothstep(-1.,-5.,texture2D(t,v).a));vec3 s=vec3(g2)*vec3(.62,.72,.86)*.82+vec3(.01,.016,.03);c=mix(c,s,w*(1.-keep*.9)*.94);float rx=(sd-fr)*16.;c+=uOwn*exp(-rx*rx)*.6*(1.-uStop);}
if(uWave.y>.004){float x=sd-uWave.x*1.5,b=smoothstep(-.2,-.14,x)*smoothstep(.01,-.01,x);vec3 iv=(1.-c)*mix(vec3(.62),uOwn*.6,.35);c=mix(c,iv*iv*1.15,b*uWave.y);float y2=x+.17;c+=(uOwn+.3)*(exp(-x*x*2600.)*.8+exp(-y2*y2*3500.)*.4)*uWave.y;}}
c*=1.-smoothstep(.16,.62,r2)*.62;c+=uHurt*vec3(.75,.02,.16)*smoothstep(.06,.5,r2);c=c*(1.+uFlash*1.4)+uFlashC*uFlash*uFlash*.35;c=mix(c,uFlashC,smoothstep(.45,1.,uFlash));
float n=fract(sin(dot(gl_FragCoord.xy+fract(uTime)*61.,vec2(12.9898,78.233)))*43758.5453);gl_FragColor=vec4(pow(max(c,0.),vec3(.4545))+(n-.5)*.016,1.);}`,
      {
        t: { value: null },
        b: { value: null },
        uBloom: { value: 0.105 },
        uFlash: { value: 0 },
        uFlashC: { value: new THREE.Vector3(1, 0.9, 0.7) },
        uAb: { value: 0 },
        uBlur: { value: 0 },
        uTime: { value: 0 },
        uDark: { value: 0 },
        uHurt: { value: 0 },
        uSat: { value: 1.12 },
        /** 刻止めの効き具合、解けた波(広がり・濃さ・画面の縦横比)、自分の龍の色です。 */
        uStop: { value: 0 },
        uWave: { value: new THREE.Vector3(9, 0, 1.78) },
        uOwn: { value: new THREE.Vector3(1, 0.66, 0.24) },
        uC: { value: new THREE.Vector2(0.5, 0.5) },
      },
    );
    this.resize(w, h, samples);
  }
  /** 描画先の大きさを変えます。 */
  resize(w, h, samples = this.samples) {
    this.samples = samples;
    this.main?.dispose();
    this.mips?.forEach((m) => m.dispose());
    this.ups?.forEach((m) => m.dispose());
    this.w = w;
    this.h = h;
    this.main = new THREE.WebGLRenderTarget(w, h, {
      type: THREE.HalfFloatType,
      samples,
      depthBuffer: true,
    });
    this.mips = [];
    this.ups = [];
    let a = w,
      b = h;
    for (let i = 0; i < 6; i++) {
      a = Math.max(2, a >> 1);
      b = Math.max(2, b >> 1);
      const o = { type: THREE.HalfFloatType, depthBuffer: false };
      this.mips.push(new THREE.WebGLRenderTarget(a, b, o));
      if (i < 5) this.ups.push(new THREE.WebGLRenderTarget(a, b, o));
    }
  }
  /** 1枚の板に描きます。 */
  _pass(m, out) {
    this.quad.material = m;
    this.r.setRenderTarget(out);
    this.r.render(this.scene, this.cam);
  }
  /** 場面を描き、効果をかけて画面に出します。@param {THREE.Scene} scene 場面 @param {THREE.Camera} cam カメラ */
  render(scene, cam) {
    const r = this.r;
    r.setRenderTarget(this.main);
    r.render(scene, cam);
    let src = this.main.texture,
      w = this.w,
      h = this.h;
    this.mips.forEach((m, i) => {
      const u = this.down.uniforms;
      u.t.value = src;
      u.px.value.set(1 / w, 1 / h);
      u.th.value = i ? 0 : 0.85;
      this._pass(this.down, m);
      src = m.texture;
      w = m.width;
      h = m.height;
    });
    for (let i = 4; i >= 0; i--) {
      const u = this.up.uniforms;
      u.t.value = src;
      u.b.value = this.mips[i].texture;
      u.px.value.set(1 / this.mips[i + 1].width, 1 / this.mips[i + 1].height);
      u.k.value = 0.95;
      this._pass(this.up, this.ups[i]);
      src = this.ups[i].texture;
    }
    const u = this.comp.uniforms;
    u.t.value = this.main.texture;
    u.b.value = src;
    this._pass(this.comp, null);
  }
}
