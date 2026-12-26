import * as THREE from 'three';

/**
 * GLSL で結果が決まっていない計算を、決まった値にする関数です。
 * 負の数の pow、長さ0の normalize、端が同じ smoothstep は、GPU によって不正な値(NaN)になり、その画素が黒くなります。
 * 光のにじみを通すと、まわりまで黒くなります。同じ名前で置き換えるため、シェーダーの側は、ふつうに書けます。
 */
const SAFE = `
${['float', 'vec2', 'vec3', 'vec4']
  .map(
    (t) => `${t} safePow(${t} a,${t} b){return pow(max(a,${t}(0.)),b);}
${t} safeUnit(${t} a){return a*inversesqrt(max(dot(a,a),1e-12));}
${t} safeStep(${t} a,${t} b,${t} x){${t} d=b-a;${t} k=clamp((x-a)/(d+(1.-abs(sign(d)))*1e-6),0.,1.);return k*k*(3.-2.*k);}`,
  )
  .join('\n')}
${['vec2', 'vec3', 'vec4'].map((t) => `${t} safeStep(float a,float b,${t} x){return safeStep(${t}(a),${t}(b),x);}`).join('\n')}
#define pow safePow
#define normalize safeUnit
#define smoothstep safeStep
`;
/**
 * 描いた光を読むときに、不正な値と、明るすぎる値を取りのぞく関数です。
 * 1画素の不正な値が、にじみでまわりに広がるのを止めます。
 */
export const CLEAN = `
float clean(float x){return x>0.?min(x,60.):0.;}
vec3 clean(vec3 c){return vec3(clean(c.r),clean(c.g),clean(c.b));}
vec4 clean(vec4 c){return vec4(clean(c.rgb),clean(c.a));}
`;

/** 安全な関数を先頭に足します。もう入っていれば、足しません。@param {string} s シェーダー @returns {string} */
const guard = (s) => (s.startsWith(SAFE) ? s : SAFE + s);

/** GPU の違いで黒くならない ShaderMaterial です。このゲームのシェーダーは、すべてこのクラスで作ります。 */
export class SafeMaterial extends THREE.ShaderMaterial {
  /** @param {THREE.ShaderMaterialParameters} p ShaderMaterial と同じ設定です。2つのシェーダーの先頭に、安全な関数を足します */
  constructor(p) {
    super({
      ...p,
      vertexShader: guard(p.vertexShader),
      fragmentShader: guard(p.fragmentShader),
    });
  }
}
