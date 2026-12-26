/** 複数のシェーダーで使う共通のGLSLです。 */
export const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.3;a*=.5;}return s;}
/* 角度 a に沿って流れる模様です。a が一周する所(-π と π)で、模様が切れないように、つなぎます */
float swirl(float a,float k,float x,float y){float w=smoothstep(2.2,3.1416,a),n=fbm(vec2(a*k+x,y));return w>0.?mix(n,fbm(vec2((a-6.2831853)*k+x,y)),w):n;}
`;
/** 光の地図を読む関数です。龍や爆発の明かりを、地面と物の両方に当てます。 */
export const LIGHT = `
uniform sampler2D uLight; uniform vec4 uLightO; uniform vec3 uFog; uniform vec3 uFocus; uniform vec2 uFogR;
vec3 lightAt(vec2 w){vec2 u=(w-uLightO.xy)/uLightO.z+.5;vec2 e=smoothstep(vec2(0.),vec2(.06),u)*smoothstep(vec2(0.),vec2(.06),1.-u);return texture2D(uLight,u).rgb*e.x*e.y;}
vec3 fogIt(vec3 c,vec3 w){float d=length(w.xz-uFocus.xz);return mix(c,uFog,smoothstep(uFogR.x,uFogR.y,d)*.94);}
`;
