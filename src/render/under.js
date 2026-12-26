/**
 * 囲んで削った跡の奥に見える景色です。世界ごとに、まったく違うものが見えます。
 * under(番号, 位置, 奥行きの向き, 時刻) が色を返します。位置を奥行きの向きへずらすほど、深い所にあるように見えます。
 *
 * 0 宵町: 地の底を流れる、灯籠の川 / 1 摩天都: 地下を走る線路と、機械の層 / 2 群島: 光の差す深い海 /
 * 3 天蓋: 溶けて脈打つ、星の内側 / 4 日輪: 星と星雲の広がる、自然な宇宙(画像 uCosmos) / 5 銀漢: 揺れる極光 /
 * 6 果て: 何もない、黒の無地
 */
export const UNDER = `
/* 灯籠の川: 流れる水面と、流れていく灯 */
vec3 uRiver(vec2 p,vec2 dv,float t){ vec2 a=p+dv*16.; vec2 w=a*.16+vec2(t*.22,0.); float r=vn(w*vec2(1.,3.4)+vn(w*1.7)*2.); vec3 c=mix(vec3(.006,.018,.03),vec3(.02,.07,.085),r)+vec3(.12,.2,.2)*pow(r,7.)*.8;
 for(int k=0;k<3;k++){ float f=float(k); vec2 q=(p+dv*(10.+f*13.))*(.11+f*.035); q.x+=t*(.16-f*.035)+f*7.3; q.y+=sin(q.x*.8+f)*.35; vec2 i=floor(q),z=fract(q)-.5; float h=h21(i+f*19.); if(h>.52){ z-=(vec2(h21(i+3.),h21(i+8.))-.5)*.55; z.y+=.05*sin(t*1.3+h*40.); float d=length(z*vec2(1.,1.25)); vec3 g=mix(vec3(1.,.42,.1),vec3(1.,.68,.3),h21(i+5.)); c+=g*(smoothstep(.1,.06,max(abs(z.x)*1.1,abs(z.y)))*1.35+.02/(d*d+.03)*.55+smoothstep(.03,.0,abs(z.x))*smoothstep(.5,.1,z.y)*step(0.,z.y)*.35)*(1.-f*.25)*(.8+.2*sin(t*5.+h*60.)); } }
 return c; }
/* 地下の線路: 重なる層と、走り抜ける灯 */
vec3 uRails(vec2 p,vec2 dv,float t){ vec3 c=vec3(.008,.012,.026);
 for(int k=2;k>=0;k--){ float f=float(k),s=.052+f*.024; vec2 q=(p+dv*(9.+f*17.))*s+f*3.7; vec2 e=abs(fract(q)-.5),i=floor(q); float w=.035+.01*f,dim=1.-f*.28; float bx=smoothstep(w+.012,w,abs(e.x-.32)),by=smoothstep(w+.012,w,abs(e.y-.32)); vec3 st=vec3(.05,.07,.12)*dim; c=mix(c,st*(.7+.5*h21(i+f)),max(bx,by)); c+=vec3(.1,.75,1.)*dim*smoothstep(.012,.0,abs(abs(e.x-.32)-w))*.18; c+=vec3(1.,.25,.6)*dim*smoothstep(.012,.0,abs(abs(e.y-.32)-w))*.14;
  float lx=h21(vec2(i.x,f+1.)),ly=h21(vec2(i.y,f+9.)); float tx=fract(q.y*.12-t*(.16+.2*lx)+lx*7.),ty=fract(q.x*.12+t*(.14+.2*ly)+ly*7.); c+=vec3(.55,.95,1.)*bx*smoothstep(.16,.0,tx)*dim*1.5*step(.5,fract(q.y*7.)); c+=vec3(1.,.7,.35)*by*smoothstep(.16,.0,ty)*dim*1.4*step(.5,fract(q.x*7.)); vec2 cd=fract(q*4.)-.5; c+=vec3(.2,.9,.7)*step(.94,h21(floor(q*4.)+f*5.))*smoothstep(.16,.05,length(cd))*dim*(.4+.6*step(.5,fract(t*.7+h21(floor(q*4.)))))*.8; }
 return c; }
/* 深い海: 差しこむ光と、漂うくらげ */
vec3 uDeep(vec2 p,vec2 dv,float t){ vec2 a=p+dv*22.; vec2 w=a*.07+vec2(t*.03,-t*.02); float ca=1.-abs(fbm(w+vec2(fbm(w*1.6+t*.05),fbm(w*1.6-t*.04+4.)))*2.-1.); vec3 c=mix(vec3(.0,.03,.075),vec3(.0,.13,.19),vn(a*.03+2.))+vec3(.12,.5,.55)*pow(ca,9.)*.6; float ray=vn(vec2(a.x*.09+a.y*.05+t*.05,3.))*vn(vec2(a.x*.21+a.y*.1-t*.07,8.)); c+=vec3(.1,.4,.45)*ray*ray*1.6;
 for(int k=0;k<2;k++){ float f=float(k); vec2 q=(p+dv*(13.+f*20.))*(.075+f*.03)+vec2(f*5.,-t*(.05+f*.02)); vec2 i=floor(q),z=fract(q)-.5; float h=h21(i+f*31.); if(h>.6){ z-=(vec2(h21(i+2.),h21(i+6.))-.5)*.5; float pu=.12+.025*sin(t*1.6+h*50.),d=length(z*vec2(1.,1.2)); vec3 g=mix(vec3(.35,.9,1.),vec3(1.,.5,.85),step(.82,h)); float bell=smoothstep(pu,pu-.03,d)*step(z.y,.03); float ten=smoothstep(.02,.0,abs(fract((z.x+.02*sin(z.y*30.+t*2.))*18.)-.5)*.055)*smoothstep(pu*.8,pu*.6,abs(z.x))*step(.03,z.y)*smoothstep(.36,.05,z.y); c+=g*(bell*(.25+.6*smoothstep(pu*.5,pu,d))+ten*.3+.006/(d*d+.02)*.35)*(1.-f*.35); } }
 vec2 b=(p+dv*8.)*.5+vec2(0.,t*.5); c+=vec3(.5,.8,.9)*step(.985,h21(floor(b)))*smoothstep(.3,.2,length(fract(b)-.5))*.5; return c; }
/* 星の内側: 割れて流れる、溶けた岩 */
vec3 uMagma(vec2 p,vec2 dv,float t){ vec2 a=(p+dv*13.)*.13; a+=vec2(vn(a*.7+t*.06),vn(a*.7+9.-t*.05))*1.5; vec2 i=floor(a),f=fract(a); float d1=9.,d2=9.; vec2 id=vec2(0.); for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(float(x),float(y)); vec2 o=g+vec2(h21(i+g),h21(i+g+17.))*.85-f; float d=dot(o,o); if(d<d1){d2=d1;d1=d;id=i+g;}else if(d<d2)d2=d; } float e=sqrt(d2)-sqrt(d1); float pul=.75+.25*sin(t*.9+h21(id)*6.); vec3 rock=vec3(.05,.018,.014)*(.5+1.1*vn(a*5.)); float hot=smoothstep(.34,.02,e); vec3 lava=mix(vec3(.75,.07,.01),vec3(1.,.55,.1),smoothstep(.2,.0,e)); lava=mix(lava,vec3(1.,.92,.55),smoothstep(.07,.0,e)); vec3 c=rock+lava*hot*pul*1.15; vec2 b=(p+dv*34.)*.06; c+=vec3(.6,.12,.02)*pow(fbm(b+t*.02),3.)*1.2; return c; }
/* 自然な宇宙: 星雲と星の画像を2枚重ね、奥の1枚をゆっくりずらして深さを出します */
vec3 uSky(vec2 p,vec2 dv,float t){ vec3 a=texture2D(uCosmos,(p+dv*30.)*.0085+t*.0011).rgb,b=texture2D(uCosmos,(p+dv*75.)*.0046-t*.0007+.37).rgb; return (a*a*2.+b*b*1.25)*vec3(1.05,.95,1.1)*.66; }
/* 極光: 重なって揺れる、光の幕 */
vec3 uAurora(vec2 p,vec2 dv,float t){ vec3 c=vec3(.006,.012,.035); vec2 st=(p+dv*70.)*.5; c+=vec3(.8,.9,1.)*step(.985,h21(floor(st)))*smoothstep(.35,.1,length(fract(st)-.5))*.5;
 for(int k=0;k<4;k++){ float f=float(k); vec2 q=(p+dv*(12.+f*13.))*.028; float y=q.y+f*.37+.34*sin(q.x*1.3+t*.13+f*2.)+.3*fbm(vec2(q.x*1.6+t*.05,f*7.)); float z=fract(y*.9)-.5; float cur=exp(-max(z,0.)*7.)*smoothstep(-.03,.02,z); float rays=.45+.75*vn(vec2(q.x*26.+sin(y*4.)*2.,f*9.+t*.35)); vec3 g=mix(vec3(.12,1.,.55),vec3(.65,.2,1.),smoothstep(.0,.33,z)); g=mix(g,vec3(1.,.3,.55),step(2.5,f)*.6); c+=g*cur*rays*(.55-f*.09); }
 return c; }
vec3 under(int k,vec2 p,vec2 dv,float t){ if(k==0)return uRiver(p,dv,t); if(k==1)return uRails(p,dv,t); if(k==2)return uDeep(p,dv,t); if(k==3)return uMagma(p,dv,t); if(k==4)return uSky(p,dv,t); if(k==5)return uAurora(p,dv,t); return vec3(0.); }`;
