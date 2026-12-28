/* journey-scenes.js — the moving pictures on journey.html.
 *
 * Six chapters (Cape Coast, the drum, Texas, kente, the flag, the road) are small
 * WebGL fragment shaders: a sky, light and a few solid shapes, computed per
 * pixel. Two (lysis inhibition, the lysis curve) are 2D canvases, the first
 * using micro.js. No library and no image files.
 *
 * People, the trotro, the baobab and a small phage sidekick are drawn over the
 * shader scenes in 2D (OVER), so they stay crisp whatever resolution it runs at.
 *
 * Each picture replaces the plain SVG drawing in its figure. That drawing stays
 * in the page and is what shows without JS or WebGL. One GL context is shared,
 * only pictures on screen are drawn, resolution drops if a device struggles, and
 * reduced motion gets a single still frame. */
(function () {
    'use strict';
    var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
    function seg(t, a, b) { return clamp((t - a) / (b - a), 0, 1); }
    function ease(x) { return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2; }

    /* ================= shaders ================= */
    var LIB = [
'precision highp float;',
'uniform vec2 R; uniform float T;',
/* GLSL leaves smoothstep undefined when the edges run downwards, which these do: program() swaps this in */
'float sst(float a,float b,float x){ x=clamp((x-a)/(b-a),0.,1.); return x*x*(3.-2.*x); }',
'float hs(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }',
'float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y); }',
'float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*n2(p); p=mat2(1.6,1.2,-1.2,1.6)*p+7.3; a*=.5; } return s; }',
'float fb3(vec2 p){ float a=.5,s=0.; for(int i=0;i<3;i++){ s+=a*n2(p); p=mat2(1.6,1.2,-1.2,1.6)*p+7.3; a*=.5; } return s; }',
'mat2 rot(float a){ float c=cos(a),s=sin(a); return mat2(c,-s,s,c); }',
'float segrow(vec2 p,vec2 a,vec2 b){ vec2 q=p-a,d=b-a; return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.)); }',
'float box3(vec3 p,vec3 b){ vec3 q=abs(p)-b; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.); }',
'float smin(float a,float b,float k){ float h=clamp(.5+.5*(b-a)/k,0.,1.); return mix(b,a,h)-k*h*(1.-h); }',
'vec3 film(vec3 c,vec2 p){ c*=1.-.32*dot(p,p)*vec3(1.,1.05,1.12)/max(1.,.2*R.x/R.y); c*=.62; c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14); c=pow(clamp(c,0.,1.),vec3(.4545)); c=mix(c,c*c*(3.-2.*c),.55); c=clamp(mix(vec3(dot(c,vec3(.3,.59,.11))),c,1.32),0.,1.); return c+(hs(gl_FragCoord.xy+fract(T)*71.)-.5)*.022; }',
/* sky: gradient, sun and clouds lit from the sun side */
'vec3 sky(vec3 rd,vec3 sun,vec3 zen,vec3 hor,vec3 lit,vec3 shade,float cover,float k){',
' float y=max(rd.y,0.),sd=max(dot(rd,sun),0.); vec3 c=mix(hor,zen,pow(y,.55));',
' c+=lit*(pow(sd,6.)*.16+pow(sd,60.)*.4+smoothstep(.9994,.9997,sd)*6.);',
' if(k>0.&&rd.y>.0){ vec2 q=rd.xz/(rd.y+.16)*1.15+vec2(T*.012,3.); float d=fbm(q*1.5),d2=fbm(q*1.5+normalize(sun.xz-rd.xz*.2)*.22);',
'  float a=smoothstep(cover,cover+.24,d)*smoothstep(0.,.10,rd.y)*k; float l=clamp(.5+(d-d2)*3.2,0.,1.);',
'  vec3 cc=mix(shade,lit,l*(.55+.45*pow(sd,2.)))+lit*pow(sd,14.)*.5*(1.-a*.6); c=mix(c,cc,a*.92); }',
' return c; }',
'vec2 jit(int i){ return (i==0?vec2(-.375,-.125):i==1?vec2(.125,-.375):i==2?vec2(.375,.125):vec2(-.125,.375))/R.y; }',
'vec2 scr(){ return (gl_FragCoord.xy-.5*R)/R.y; }',
''].join('\n');

    var S = {};

    /* Fig 1. Cape Coast: late sun on the water, the castle on its headland, painted canoes, palms */
    S.coast = [
'vec3 SUN;',
'vec3 sk(vec3 d,float k){ return sky(d,SUN,vec3(.03,.20,.52),vec3(1.15,.47,.20),vec3(1.7,.80,.36),vec3(.42,.20,.40),.46,k); }',
'float castle(vec3 p){ float d=box3(p-vec3(0,1.2,0),vec3(7.4,1.2,2.6));',
' d=min(d,box3(p-vec3(-1.2,3.3,-.6),vec3(4.6,1.1,1.3))); d=min(d,box3(p-vec3(-5.6,2.4,.8),vec3(1.4,2.4,1.5))); d=min(d,box3(p-vec3(6.3,2.,.9),vec3(1.5,2.,1.5)));',
' d=min(d,box3(p-vec3(1.4,4.9,-.6),vec3(.9,.8,.9)));',
' vec3 q=p; q.x=mod(q.x,.9)-.45; float top=box3(vec3(q.x,p.y-2.5,p.z-2.4),vec3(.26,.24,.16)); if(abs(p.x)<7.) d=min(d,top); return d; }',
'float frond(vec2 p,float a,float L,float dr){ p*=rot(a); float x=p.x/L; if(x<0.||x>1.) return 0.; float y=p.y+dr*x*x*L; float w=.17*L*pow(sin(3.14*min(x*.93+.07,1.)),.7); float s=abs(y);',
' float lf=smoothstep(.62,.38,abs(fract((x*L-s*.7)*70.)-.5)*1.25+ .25*s/w); return max(smoothstep(w,w*.8,s)*lf,smoothstep(.0032,.0012,s)); }',
'vec4 palm(vec2 p,float h,float lean,float ph){ float sw=sin(T*.9+ph)*.012+sin(T*1.7+ph*2.)*.004; float y=clamp(p.y/h,0.,1.); float cx=lean*y*y+sw*y*y; float w=mix(.017,.0085,y)*(1.+.035*sin(p.y*260.+sin(p.x*300.)));',
' float a=(p.y>-.6&&p.y<h)?smoothstep(w+.002,w-.002,abs(p.x-cx)):0.; vec3 c=vec3(.10,.065,.04)*(.6+1.9*smoothstep(-w,w,p.x-cx))*(.72+.5*n2(vec2(p.x*160.,p.y*210.)))*(.8+.35*smoothstep(-.4,.6,sin(p.y*260.)));',
' vec2 q=p-vec2(lean+sw,h); float f=0.; for(int i=0;i<11;i++){ float k=float(i); float an=-.55+k*.42+sin(T*1.3+k*1.7+ph)*.05; f=max(f,frond(q,-an,.20+.05*hs(vec2(k,ph)),.42+.32*abs(cos(an)))); }',
' vec3 g=vec3(.035,.055,.02)+vec3(.30,.22,.05)*smoothstep(-.1,.2,q.x+q.y)*.55; c=mix(c,g,f); return vec4(c,max(a,f)); }',
'vec4 canoe(vec2 p,float s,float ph){ p/=s; p.y-=sin(T*1.1+ph)*.05; p*=rot(sin(T*.9+ph)*.07); float x=p.x; float top=.13*x*x*x*x+.10*x*x, bot=-.17+.20*x*x+.10*x*x*x*x; if(abs(x)>1.) return vec4(0);',
' float a=smoothstep(.0,.012,p.y-bot)*smoothstep(.0,.012,top-p.y); float v=(p.y-bot)/(top-bot+.001); vec3 c=vec3(.09,.05,.035);',
' if(v>.42){ float b=floor(x*9.); float m=mod(b,4.); c=m<1.?vec3(.62,.05,.05):m<2.?vec3(.86,.55,.06):m<3.?vec3(.05,.33,.16):vec3(.78,.74,.66); float z=abs(fract(x*9.)-.5); if(z>.44||abs(v-.7)<.035) c=vec3(.9,.86,.78); }',
' if(v>.93) c=vec3(.75,.62,.42); c*=.32+.75*smoothstep(-1.1,1.1,x)+.25*v; vec4 o=vec4(c,a);',
' float ma=smoothstep(.013,.006,abs(x-.12+(p.y)*.05))*step(top-.02,p.y)*step(p.y,.92); o=mix(o,vec4(.08,.05,.035,1.),ma);',
' vec2 f=p-vec2(.08,.77); f.y+=.02*sin(f.x*16.-T*7.)*f.x*3.; if(f.x>0.&&f.x<.34&&abs(f.y)<.11){ vec3 fc=f.y>.037?vec3(.7,.05,.07):f.y>-.037?vec3(.9,.62,.06):vec3(.02,.36,.15); fc*=.8+.4*cos(f.x*16.-T*7.); if(length(f-vec2(.17,0))<.03) fc=vec3(.02); o=vec4(fc,1.); } return o; }',
'vec4 fort(vec2 p,float X){ float D=46.; vec3 c=vec3(0),ro=vec3(0,1.8,0),rd=normalize(vec3(p.x,p.y-.02,-1.25)); vec3 co=ro-vec3(-17.*X-1.5,5.5,-D); float th=.42; co.xz*=rot(th); vec3 cd=rd; cd.xz*=rot(th); float t=36.; float d; bool hit=false; for(int i=0;i<44;i++){ d=castle(co+cd*t); if(d<.025){hit=true;break;} t+=d; if(t>62.) break; }',
'  if(!hit) return vec4(0); vec3 q=co+cd*t; vec2 e=vec2(.03,0); vec3 n=normalize(vec3(castle(q+e.xyy)-castle(q-e.xyy),castle(q+e.yxy)-castle(q-e.yxy),castle(q+e.yyx)-castle(q-e.yyx))); vec3 s=SUN; s.xz*=rot(th); s=normalize(vec3(s.x+.5,s.y+.25,.35));',
'   float l=max(dot(n,s),0.); vec3 w=vec3(.86,.80,.71)*(.86+.22*fbm(q.xy*2.+q.z)); w*=1.-.28*smoothstep(1.2,0.,q.y)*fb3(q.xz*3.);',
'   vec2 u=abs(n.x)>.5?q.zy:q.xy; vec2 g=vec2(fract(u.x*.95)-.5,u.y); float win=0.; for(int k=0;k<3;k++){ float yy=1.45+float(k)*1.9; vec2 z=vec2(g.x,g.y-yy); float o=max(abs(z.x)-.15,abs(z.y)-.26); o=min(o,length(z-vec2(0,.26))-.15); win=max(win,smoothstep(.03,-.03,o)); } if(abs(n.y)<.5) w=mix(w,vec3(.10,.075,.06),win*.9);',
'   c=w*(vec3(1.25,.80,.46)*l*1.25+vec3(.30,.33,.44)*(.65+.35*n.y)); c=mix(c,vec3(.95,.62,.40),.16); return vec4(c,1.); }',
'#define SHO 6.0',
'vec4 boat(vec2 p,float s,float ph){ vec4 k=vec4(0); for(int i=0;i<4;i++){ vec4 v=canoe(p+jit(i),s,ph); k+=vec4(v.rgb*v.a,v.a); } return vec4(k.rgb/max(k.a,.001),k.a*.25); }',
'float BA,BU,BC;',
'float brk(vec2 q){ float h=0.; BA=0.; BU=99.; BC=99.; for(int k=0;k<3;k++){ float f=float(k),c=mod(f*6.-T*1.15,18.); float cx=SHO+c+.5*sin(q.x*.35+f*2.1)+.22*sin(q.x*.9+f*5.+T*.2); float am=.80*smoothstep(16.5,8.5,c)*smoothstep(.0,3.,c)*(.8+.2*sin(q.x*.5+f*4.)); float u=q.y-cx; h+=am*(u>0.?exp(-u*u*.42):exp(-u*u*4.2)); if(abs(u)<abs(BU)){BU=u;BA=am;BC=c;} } return h; }',
'void main(){ vec2 p=scr(); float A=R.x/R.y,X=clamp(A/2.3,.62,1.15); SUN=normalize(vec3(.42*X,.115,-1.)); vec3 ro=vec3(0,1.8,0),rd=normalize(vec3(p.x,p.y-.02,-1.25)); vec3 c=sk(rd,1.);',
' /* headland and castle */',
' float D=46.; float hx=rd.x/-rd.z*D,hy=ro.y+rd.y/-rd.z*D; float bx=hx+17.*X; float hill=5.9*smoothstep(15.,6.5,bx)+.8*fb3(vec2(bx*.55,1.))-1.4*smoothstep(11.,16.,bx);',
' if(abs(bx+1.5)<12.&&hy>3.&&hy<13.){ vec4 k=vec4(0); for(int i=0;i<4;i++) k+=fort(p+jit(i),X); c=mix(c,k.rgb/max(k.a,1.),k.a*.25); }',
' float ha=smoothstep(-28./R.y,28./R.y,hill-hy); if(ha>0.){ float t=fbm(vec2(bx*1.7,hy*2.4)); vec3 g=mix(vec3(.045,.075,.03),vec3(.22,.20,.07),t)*(.55+.9*smoothstep(-6.,9.,bx)); float rk=smoothstep(1.5,.2,hy+t*1.4-.4); g=mix(g,vec3(.17,.115,.08)*(.5+t),rk); c=mix(c,mix(g,vec3(.95,.60,.38),.17),ha); }',
' /* sea and sand: the near water is a height field, so the rollers stand up and break */',
' if(rd.y<0.){ float t=ro.y/-rd.y; vec3 q=ro+rd*t; float h=0.; if(-q.z<36.){ float ta=max((ro.y-.95)/-rd.y,0.),dt=(t-ta)/30.,tp=ta; for(int i=0;i<30;i++){ ta+=dt; vec3 s=ro+rd*ta; h=brk(vec2(s.x,-s.z)); if(s.y<h){ float a=tp,b=ta; for(int k=0;k<5;k++){ float m=(a+b)*.5; s=ro+rd*m; if(s.y<brk(vec2(s.x,-s.z))) b=m; else a=m; } t=b; break; } tp=ta; } q=ro+rd*t; }',
'  float z=-q.z; vec2 g=vec2(q.x,z); float ee=.04; h=brk(g); float hx2=(brk(g+vec2(ee,0.))-h)/ee,hz2=(brk(g+vec2(0.,ee))-h)/ee; h=brk(g); float bu=BU,ba=BA,bc=BC;',
'  float wash=.75*sin(T*1.204+2.3)+.12*sin(q.x*.8+T*.5); float sh=SHO-.9+wash+.7*fb3(vec2(q.x*.35,2.));',
'  float f=1./(1.+t*.05); vec2 w=vec2(q.x*.55,z*1.5); float e=.07; vec2 dr=vec2(T*.12,T*.5); float a0=fbm(w+dr); vec2 gr=vec2(fbm(w+vec2(e,0)+dr)-a0,fbm(w+vec2(0,e)+dr)-a0)/e; float sw=cos(z*.9+T*1.1+fb3(q.xz*.12)*4.);',
'  vec3 n=normalize(vec3(-gr.x*.30*f-hx2,1.,gr.y*.26*f+hz2-sw*.07*f)); vec3 r=reflect(rd,n); r.y=abs(r.y); float fr=.03+.97*pow(1.-max(dot(n,-rd),0.),5.); vec3 dp=mix(vec3(.010,.10,.15),vec3(.04,.30,.29),smoothstep(26.,6.,z)); vec3 sea=mix(dp,sk(r,0.),clamp(fr,0.,.85)); sea+=vec3(1.7,.95,.45)*pow(max(dot(r,SUN),0.),260.)*3.;',
'  float face=smoothstep(.0,.9,-hz2*-1.)*smoothstep(.10,.55,h); sea+=vec3(.10,.95,.62)*face*(.35+.65*smoothstep(.2,.65,h))*(.55+.9*pow(max(dot(normalize(vec3(rd.x,0.,rd.z)),normalize(vec3(SUN.x,0.,SUN.z))),0.),8.));',
'  float ns=fbm(vec2(q.x*2.6,z*1.4+T*.6)),nf=fbm(vec2(q.x*7.,h*9.+T*2.2)); float brkn=smoothstep(10.,5.5,bc)*smoothstep(.02,.25,ba); float foam=brkn*(smoothstep(.34,.04,abs(bu-.05))*smoothstep(.25,.5,nf+.12)+smoothstep(-.95,-.1,bu)*smoothstep(.1,-.05,bu)*smoothstep(9.,3.,bc)*smoothstep(.32,.6,nf+.22)+.8*step(0.,bu)*smoothstep(3.2,.2,bu)*smoothstep(.44,.60,ns+.12*exp(-bu)));',
'  foam+=.7*smoothstep(4.,0.,bc)*smoothstep(1.7,.2,abs(bu))*smoothstep(.36,.6,ns); float br=smoothstep(.72,1.,sw)*smoothstep(60.,18.,z)*smoothstep(12.,18.,z)*smoothstep(.42,.70,fbm(q.xz*vec2(.8,2.6)+T*.2)); sea=mix(sea,vec3(1.,.88,.76)*(.82+.4*nf),clamp(foam+br*.7,0.,1.));',
'  float gn=fbm(q.xz*22.)*.5+fbm(q.xz*3.)*.5; vec3 sand=mix(vec3(.46,.29,.15),vec3(.86,.62,.38),gn)*(.62+.42*smoothstep(-2.,3.,q.x+1.)); float wet=smoothstep(-1.3,.1,z-sh+wash*.5); sand*=1.-.50*wet; sand=mix(sand,sk(reflect(rd,vec3(0,1,0)),0.)*.8,wet*.36);',
'  float ed=z-sh; float fo=smoothstep(.34,0.,abs(ed-.10))*smoothstep(.26,.55,fbm(q.xz*6.+vec2(0,T*.3))+.16)+.75*smoothstep(1.5,.1,ed)*step(0.,ed)*smoothstep(.46,.58,fbm(q.xz*3.2+vec2(T*.1,T*.25))); c=mix(sand,mix(sand*.55+vec3(.03,.13,.12),sea,smoothstep(0.,1.6,ed)),smoothstep(-.03,.12,ed)); c=mix(c,vec3(1.,.93,.84),clamp(fo,0.,1.)*.94); c=mix(c,vec3(1.05,.64,.38),smoothstep(24.,170.,t)*.45); }',
' /* boats */',
' vec2 b2=p-vec2(.38*X,-.068); vec4 k2=boat(b2,.085,2.); c=mix(c,mix(k2.rgb,vec3(.95,.6,.38),.22),k2.a); vec2 b1=p-vec2(-.02*X-.05,-.12); vec4 rf=canoe(vec2(b1.x+.006*sin(p.y*160.+T*4.),-b1.y-.102),.36,0.); if(b1.y<-.043) c=mix(c,rf.rgb*.4,rf.a*.30); vec4 k1=boat(b1,.36,0.); c=mix(c,k1.rgb,k1.a);',
' vec4 pa=palm(p-vec2(.80*X+.12*(X-.8),-.5),.74,-.12,1.); c=mix(c,pa.rgb,pa.a); pa=palm(p-vec2(1.0*X+.10*(X-.8),-.5),.60,.05,4.); c=mix(c,pa.rgb,pa.a);',
' /* gulls */ for(int i=0;i<4;i++){ float k=float(i); vec2 g=p-vec2(mod(T*.022+k*.31,2.6)-1.3,.30+.05*sin(k*2.+T*.2)+k*.02); g*=1.+k*.3; float fl=.35+.3*sin(T*5.+k*2.); float y=abs(g.x)*fl-abs(g.x)*abs(g.x)*18.; c=mix(c,vec3(.12,.09,.10),smoothstep(.0028,.001,abs(g.y-y))*step(abs(g.x),.017)); }',
' c+=vec3(1.,.55,.25)*pow(max(dot(rd,SUN),0.),18.)*.16; gl_FragColor=vec4(film(c,p),1.); }'
    ].join('\n');

    /* Fig 2. The talking drum, being squeezed and struck; cocoa pods; Adinkrahene in brass on the wall */
    S.drum = [
'float M; float BT,SQ;',
'float cord(vec3 p){ float a=atan(p.z,p.x); float y=clamp(p.y/.62,-1.,1.); float r=mix(.235-.05*SQ,.44,pow(abs(y),1.25)); float n=20.; float w=a/6.2832*n; float z=y*1.2; float d=min(abs(fract(w+z)-.5),abs(fract(w-z)-.5)); d=d/n*6.2832*r; float q=length(p.xz)-r; return max(length(vec2(d,q))-.0125,abs(p.y)-.60); }',
'float drum(vec3 p){ float y=clamp(p.y/.62,-1.,1.); float r=mix(.175-.02*SQ,.36,pow(abs(y),1.7)); float b=max((length(p.xz)-r)*.8,abs(p.y)-.62); float q=length(p.xz); float rim=length(vec2(q-.42,abs(p.y)-.60))-.042; float hd=max(q-.42,abs(abs(p.y)-.625)-.012);',
' float c=cord(p)*.8; float d=b; M=1.; if(c<d){d=c;M=2.;} if(rim<d){d=rim;M=3.;} if(hd<d){d=hd;M=4.;} return d; }',
'float pod(vec3 p,float s){ p/=s; float a=atan(p.z,p.y); float x=clamp(p.x,-1.,1.); float r=.42*sqrt(max(1.-x*x,.0))*(1.-.22*x)+.02; r+=.028*cos(a*10.)*(1.-x*x); r+=.012*n2(p.xy*14.+p.z*9.); float d=length(p.yz)-r; d=max(d,abs(p.x)-1.); return d*.62*s; }',
'float map(vec3 p){ vec3 q=p-vec3(.02,.0,.15); q.xy*=rot(.10); float d=drum(q-vec3(0,.02,0)); float m=M;',
' vec3 a=p-vec3(1.18,-.46,.42); a.xz*=rot(.5); a.xy*=rot(-.05); float e=pod(a,.43); if(e<d){d=e;m=5.;} a=p-vec3(1.52,-.49,-.15); a.xz*=rot(-.55); e=pod(a,.39); if(e<d){d=e;m=6.;}',
' vec3 k=p-vec3(-1.22,.22,-.98); float kr=length(k.xy); float g=min(min(length(vec2(kr-.50,k.z))-.047,length(vec2(kr-.325,k.z))-.043),length(vec2(kr-.15,k.z))-.04); if(g<d){d=g;m=7.;}',
' /* the curved stick */ float an=-.30+BT*.42; vec3 s=p-vec3(.92,.92,.35); s.xy*=rot(an); float sx=clamp(s.x,-.62,.45); float st=length(s-vec3(sx,.14*(sx+.1)*(sx+.1)*-1.6,0))-.020; st=min(st,length(s-vec3(-.64,-.13,0))-.045); if(st<d){d=st;m=8.;}',
' float f=p.y+.66; if(f<d){d=f;m=0.;} float w=p.z+1.05; if(w<d){d=w;m=9.;} M=m; return d; }',
'void main(){ vec2 p=scr(); float A=R.x/R.y; float b=mod(T,2.4); BT=0.; float dd=1.; BT=max(max(exp(-abs(b-.30)*13.),exp(-abs(b-.75)*13.)),max(exp(-abs(b-1.05)*13.),exp(-abs(b-1.65)*13.))); SQ=.5+.5*sin(T*2.6); float zo=max(1.12,1.9/A);',
' vec3 ro=vec3(.16+.10*sin(T*.21),.34,4.1*zo),ta=vec3(.12,.17,0),ww=normalize(ta-ro),uu=normalize(cross(ww,vec3(0,1,0))),vv=cross(uu,ww); vec3 rd=normalize(p.x*uu+p.y*vv+2.25*ww);',
' float t=2.2; float m=-1.; for(int i=0;i<90;i++){ float d=map(ro+rd*t); if(d<.0012*t){m=M;break;} t+=d*.9; if(t>12.) break; } vec3 c=vec3(.05,.03,.02);',
' if(m>=0.){ vec3 q=ro+rd*t; vec2 e=vec2(.0018,0); vec3 n=normalize(vec3(map(q+e.xyy)-map(q-e.xyy),map(q+e.yxy)-map(q-e.yxy),map(q+e.yyx)-map(q-e.yyx)));',
'  vec3 al=vec3(.3); float sp=.2,gl=30.; vec3 l=normalize(vec3(-.55,.85,.75));',
'  if(m<.5){ vec2 u=q.xz*vec2(1.,1.); float pl=floor(u.y*2.6); float gr=fbm(vec2(u.x*1.6+pl*7.,u.y*26.)); al=mix(vec3(.16,.075,.035),vec3(.42,.22,.10),gr); al*=.72+.28*smoothstep(0.,.03,abs(fract(u.y*2.6)-.5)*-1.+.5); sp=.35; }',
'  else if(m<1.5){ al=mix(vec3(.10,.045,.02),vec3(.30,.14,.06),fbm(vec2(atan(q.z,q.x)*3.,q.y*14.))); sp=.3; }',
'  else if(m<2.5){ al=vec3(.62,.44,.25)*(.75+.4*sin(q.y*190.+q.x*90.)*.5+.2); sp=.12; } else if(m<3.5){ al=mix(vec3(.5,.10,.07),vec3(.78,.54,.12),step(.5,fract(atan(q.z,q.x)*4.))); sp=.15; }',
'  else if(m<4.5){ al=vec3(.78,.62,.43)*(.72+.4*fbm(q.xz*7.)); sp=.3; } else if(m<5.5){ float f=fbm(q.xy*9.); al=mix(vec3(.88,.47,.06),vec3(.66,.20,.04),smoothstep(.42,.72,f)); sp=.4; gl=22.; } else if(m<6.5){ float f=fbm(q.xz*9.); al=mix(vec3(.24,.36,.07),vec3(.50,.40,.07),smoothstep(.4,.7,f)); sp=.4; gl=22.; }',
'  else if(m<7.5){ al=vec3(.80,.52,.16); sp=1.6; gl=44.; } else if(m<8.5){ al=mix(vec3(.30,.15,.06),vec3(.48,.28,.13),fbm(q.xy*vec2(20.,6.))); sp=.4; } else { float f=fbm(q.xy*2.2),g=fbm(q.xy*17.); al=mix(vec3(.42,.20,.12),vec3(.62,.34,.20),f)*(.86+.24*g); n=normalize(n+vec3(fb3(q.xy*20.)-.45,fb3(q.xy*20.+9.)-.45,0)*.22); sp=.05; }',
'  float s=1.,u=.03; for(int i=0;i<26;i++){ float h=map(q+n*.004+l*u); s=min(s,9.*h/u); u+=clamp(h,.02,.2); if(s<.02||u>3.5) break; } s=clamp(s,0.,1.); s=s*s*(3.-2.*s);',
'  float o=0.,w=1.; for(int i=1;i<5;i++){ float h=.055*float(i); o+=(h-map(q+n*h))*w; w*=.6; } o=clamp(1.-2.1*o,0.,1.);',
'  float di=max(dot(n,l),0.)*s; vec3 hv=normalize(l-rd); float pool=smoothstep(3.1,.5,length(q.xy-vec2(-.1,.35))+.25*abs(q.z)); c=al*(vec3(2.7,2.05,1.42)*di*(.35+.75*pool)+vec3(.26,.24,.30)*o*(.6+.4*n.y)+vec3(.35,.15,.06)*max(-n.x*-.6,0.)*o*.6)+vec3(1.25,1.,.72)*pow(max(dot(n,hv),0.),gl)*sp*s*1.1; c+=al*vec3(.8,.42,.18)*pow(1.-max(dot(n,-rd),0.),3.)*.25*o; }',
' c*=1.75; gl_FragColor=vec4(film(c,p),1.); }'
    ].join('\n');

    /* Fig 3. The Brazos Valley: open grass moving in the wind, post oaks, a water tower, a lot of sky */
    S.texas = [
'vec3 SUN;',
'vec3 sk(vec3 d,float k){ return sky(d,SUN,vec3(.02,.20,.66),vec3(.62,.80,.98),vec3(1.5,1.32,1.08),vec3(.42,.49,.63),.43,k); }',
'vec4 oak(vec2 p,float s,float id,vec3 haze,float hz){ p/=s; float sw=sin(T*.8+id)*.008; p.x-=sw*p.y; float tr=smoothstep(.012,.0,abs(p.x-.04*sin(p.y*5.+id))-.045-.05*smoothstep(.16,.0,p.y))*step(0.,p.y)*step(p.y,.42);',
' for(int i=0;i<4;i++){ float k=float(i)-1.5; tr=max(tr,smoothstep(.012,.0,segrow(p,vec2(0.,.24),vec2(k*.23,.52+.05*abs(k)))-.018)*step(.2,p.y)); }',
' float d=9.; vec2 nr=vec2(0); for(int i=0;i<12;i++){ float k=float(i); vec2 o=vec2((k/11.-.5)*1.18+(hs(vec2(k,id))-.5)*.16,.55+.27*hs(vec2(id,k+3.))); o.y-=.16*o.x*o.x; float r=.19+.10*hs(vec2(k+7.,id)); float q=length((p-o)*vec2(1.,1.18))-r; if(q<d){d=q;nr=(p-o)/r;} }',
' float lf=fbm(p*11.+id*3.+vec2(T*.10,0.)),l2=fbm(p*30.+id); float a=smoothstep(.03,-.03,d+(lf-.5)*.26+(l2-.5)*.10); float li=clamp(.42+.42*dot(nr,normalize(vec2(-.6,.8)))+(lf-.5)*1.5+(l2-.5)*.8,0.,1.); li*=.45+.55*smoothstep(.35,.75,p.y);',
' vec3 g=mix(vec3(.012,.05,.022),vec3(.34,.50,.07),li*li*1.2); vec3 c=mix(vec3(.07,.05,.035)*(1.+.9*smoothstep(.04,-.05,p.x)),g,a); return vec4(mix(c,haze,hz),max(a,tr)); }',
'void main(){ vec2 p=scr(); float A=R.x/R.y,X=clamp(A/2.3,.6,1.15); SUN=normalize(vec3(-.62,.80,-.75)); vec3 rd=normalize(vec3(p.x,p.y+.13,-1.05)); vec3 c=sk(rd,1.); vec3 haze=vec3(.62,.70,.78); float hz=-.13;',
' /* far ridges */ float r1=hz+.030+.028*fb3(vec2(p.x*2.2+3.,1.)); if(p.y<r1) c=mix(vec3(.13,.21,.19),haze,.52); float r2=hz+.014+.020*fbm(vec2(p.x*9.,5.)); if(p.y<r2) c=mix(vec3(.06,.105,.05)*(.7+.8*fbm(p*70.)),haze,.26);',
' /* water tower */ vec2 w=(p-vec2(.16*X,hz+.008))/.37; if(abs(w.x)<.4&&w.y>-.1&&w.y<1.1){ float a=0.; float ys=clamp(w.y/.66,0.,1.); vec3 wc=vec3(.55,.58,.60); for(int i=0;i<4;i++){ float k=float(i)-1.5; float x0=k*mix(.105,.072,ys); float s=smoothstep(.0085,.004,abs(w.x-x0))*step(w.y,.68)*step(0.,w.y); a=max(a,s); }',
'  float yy=fract(w.y/.17); float hw=mix(.16,.108,ys); float bx=smoothstep(.005,.002,abs(abs(w.x)-abs(yy*2.-1.)*hw))+smoothstep(.006,.003,abs(yy-.02)*.17); if(abs(w.x)<hw&&w.y<.66&&w.y>0.) a=max(a,bx*.8); a=max(a,smoothstep(.016,.011,abs(w.x))*step(w.y,.7)*step(0.,w.y)); wc=vec3(.50,.53,.55)*(1.25-.85*smoothstep(-.1,.12,w.x));',
'  vec2 q=(w-vec2(0,.78))/vec2(.205,.155); q.y*=q.y<0.?1.25:1.; float rr=dot(q,q); if(rr<1.){ float z=sqrt(1.-rr); vec3 n=vec3(q,z); float l=max(dot(n,normalize(vec3(-.62,.55,.56))),0.); wc=vec3(.86,.88,.88)*(vec3(1.35,1.2,1.0)*l+vec3(.22,.27,.36)); wc*=.94+.10*fbm(q*vec2(6.,2.)); wc*=1.-.18*smoothstep(.03,.0,abs(q.y+.18)); wc+=pow(l,40.)*.5; a=1.; }',
'  float cw=smoothstep(.007,.003,abs(w.y-.675))*step(abs(w.x),.215); if(cw>0.){ a=max(a,cw); wc=mix(wc,vec3(.30,.32,.34),cw); } a=max(a,smoothstep(.006,.002,abs(w.x))*step(.9,w.y)*step(w.y,.985)); c=mix(c,mix(wc,haze,.14),a); }',
' /* oaks, far to near */ vec4 o=oak(p-vec2(-.24*X,hz-.004),.14,3.,haze,.22); c=mix(c,o.rgb,o.a); o=oak(p-vec2(.56*X,hz-.006),.17,8.,haze,.18); c=mix(c,o.rgb,o.a);',
' /* the field */ float gy=hz+.004*sin(p.x*7.); if(p.y<gy){ float t=1.7/max(gy-p.y,.0008)*.55; vec2 q=vec2(p.x*t,t); float wv=fbm(vec2(q.x*.10-T*.16,q.y*.09+T*.05)); float g=fbm(q*vec2(2.6,1.0)),g2=n2(vec2(p.x*230./(1.+t*.05),p.y*70.)); vec3 gc=mix(vec3(.16,.20,.03),vec3(1.05,.72,.16),clamp(g*.65+(wv-.4)*1.5+g2*.22,0.,1.)); gc=mix(gc,vec3(.20,.26,.07),smoothstep(.5,.75,fb3(q*.22+4.))*.6); float cs=smoothstep(.42,.62,fb3(q*.05+vec2(T*.03,0.))); gc*=.62+.62*cs; c=mix(gc,haze,smoothstep(6.,110.,t)*.55); }',
' o=oak(p-vec2(-.72*X,hz-.085),.42,1.,haze,.03); vec2 sh=(p-vec2(-.62*X,hz-.089))*vec2(1.,7.); c*=1.-.55*smoothstep(.30,.12,length(sh)); c=mix(c,o.rgb,o.a);',
' /* near grass, bending together */ for(int L=0;L<4;L++){ float k=float(L); float sc=54.-k*9.; float gu=(fb3(vec2(p.x*1.3-T*.55,k))-.42)*.12; float base=-.5-.02; float x=p.x*sc+k*13.; for(int j=-1;j<=1;j++){ float id=floor(x)+float(j); float h=.085+.12*hs(vec2(id,k))+.03*k*.5; float y=(p.y-base)/h; if(y>0.&&y<1.){ float cx=(id+.5+.6*(hs(vec2(id+9.,k))-.5))+(gu*sc*.9+(hs(vec2(id,k+5.))-.5)*1.6)*y*y; float wd=.20*(1.-y)+.03; float a=smoothstep(wd,wd*.55,abs(x-cx)); float sd=smoothstep(.09,.0,abs(y-.90))*step(.45,hs(vec2(id+2.,k)))*smoothstep(.27,.12,abs(x-cx)); vec3 gc=mix(vec3(.07,.085,.02),vec3(.80,.62,.26),y*(.5+.5*hs(vec2(id,k+2.))))*(.55+.16*k); c=mix(c,gc,a); c=mix(c,vec3(.86,.66,.34)*(.6+.13*k),sd); } } }',
' /* a hawk */ vec2 g=p-vec2(.45*X+.16*sin(T*.16),.27+.05*cos(T*.16)); g*=rot(.5*cos(T*.16)); float y=abs(g.x)*.22-g.x*g.x*5.; c=mix(c,vec3(.10,.08,.07),smoothstep(.0042,.0016,abs(g.y-y)+abs(g.x)*.04)*step(abs(g.x),.030)); gl_FragColor=vec4(film(c*1.35,p),1.); }'
    ].join('\n');

    /* Fig 5. Kente: strips woven thread by thread, sewn edge to edge, moving slightly */
    S.kente = [
'vec3 GO(){return vec3(.86,.50,.035);} vec3 GR(){return vec3(.018,.25,.095);} vec3 RE(){return vec3(.50,.022,.035);} vec3 BK(){return vec3(.018,.014,.012);}',
'float HT;',
'vec3 cloth(vec2 u){ float sw=1.; float id=floor(u.x/sw); vec2 f=vec2(fract(u.x/sw),u.y/1.15+mod(id,2.)*.5); float bl=floor(f.y); float v=fract(f.y); vec3 c; HT=0.;',
' if(mod(bl,2.)<1.){ float s=abs(f.x-.5); c=s<.05?RE():s<.13?GO():s<.20?BK():s<.33?GO():s<.40?GR():GO(); if(v<.09||v>.91) c=RE(); else if(v<.15||v>.85) c=BK(); }',
' else { float k=mod(bl*.5+.5+id,3.); vec2 g=vec2(f.x-.5,v-.5); c=GR(); if(k<1.){ float d=abs(g.x)+abs(g.y); float q=fract(d*4.); c=q<.34?GO():q<.62?RE():q<.8?BK():GR(); } else if(k<2.){ float z=fract((v+abs(fract(f.x*3.)-.5)*.26)*5.); c=z<.36?GO():z<.6?BK():z<.86?RE():GO(); } else { vec2 q=floor(vec2(f.x*6.,v*7.)); c=mod(q.x+q.y,2.)<1.?GO():mod(q.x,3.)<1.?BK():GR(); float d=max(abs(g.x),abs(g.y)); if(d<.17) c=d<.08?GO():RE(); } if(v<.06||v>.94) c=GO(); HT=.35; }',
' if(f.x<.022||f.x>.978){ c=mix(c,BK(),.7); HT-=.8; } return c; }',
'float wv(vec2 u){ return .16*sin(u.x*.9+T*.55+sin(u.y*.7+T*.3)*1.2)+.11*sin(u.y*1.15-T*.42+u.x*.45)+.05*sin(u.x*2.3+u.y*1.4+T*.7); }',
'void main(){ vec2 p=scr(); float A=R.x/R.y; vec2 q=p*rot(-.20); float per=1./(1.+q.y*.42); vec2 u=vec2(q.x*per,q.y*per*1.25)*5.2+vec2(20.4,4.+T*.035); float h=wv(u),e=.05; vec2 g=vec2(wv(u+vec2(e,0))-h,wv(u+vec2(0,e))-h)/e; u+=g*.14; vec3 al=cloth(u); float ht=HT;',
' /* threads: weft over warp, two by two */ float N=46.; vec2 th=u*vec2(N,N*1.15); float fw=fwidth(th.x)+fwidth(th.y); float det=smoothstep(1.7,.45,fw); float ov=step(.5,fract((floor(th.x)+floor(th.y))*.5)); vec2 tf=fract(th)-.5; float prof=ov>.5?1.-4.*tf.y*tf.y:1.-4.*tf.x*tf.x; vec2 tn=ov>.5?vec2(tf.x*.9,tf.y*2.6):vec2(tf.x*2.6,tf.y*.9); float fib=n2(vec2(th.x*(ov>.5?.35:2.2),th.y*(ov>.5?2.2:.35))*3.);',
' al*=mix(.92,.42+.74*prof,det)*(.80+.40*fib)*(.85+.3*hs(floor(ov>.5?th.yy:th.xx))); vec3 n=normalize(vec3(-g*.95-tn*.34*det,1.)); vec3 l=normalize(vec3(-.55,.62,.55)); float d=max(dot(n,l),0.); vec3 hv=normalize(l+vec3(0,0,1)); float s=pow(max(dot(n,hv),0.),26.);',
' vec3 c=al*(vec3(2.9,2.55,2.1)*d*d*1.05+vec3(.24,.27,.36)*(.7+.9*h))+al*vec3(2.6,2.1,1.4)*s*.55+vec3(.05)*s; c*=.78+.9*smoothstep(-.32,.32,h); c*=.55+.75*smoothstep(1.35,.1,length(p-vec2(-.25,.12))); c*=1.55*mix(.045,.8,smoothstep(.30,.66,length((p-vec2(0.,.06))*vec2(.86,1.)))); gl_FragColor=vec4(film(c,p),1.); }'
    ].join('\n');

    /* Fig 8. The Black Star flag in the wind, and a pair of fontomfrom being played */
    S.flag = [
'vec3 SUN; float M; float B1,B2;',
'float drm(vec3 p,float H,float r){ float y=clamp(p.y/H,0.,1.); float a=atan(p.z,p.x); float q=length(p.xz); float w=r*(.60+.42*smoothstep(.12,.86,y)-.10*smoothstep(.0,.16,y)+.20*smoothstep(.13,.0,y)); w+=.012*smoothstep(.2,.8,sin(a*14.))*step(.2,y)*step(y,.62)+.018*smoothstep(.02,.0,abs(y-.64))+.018*smoothstep(.02,.0,abs(y-.17));',
' float d=max((q-w)*.72,abs(p.y-H*.5)-H*.5); float m=1.; float an=6.2832/9.; float a2=mod(a+an*.5,an)-an*.5; vec3 k=vec3(cos(a2)*q,p.y,sin(a2)*q); vec3 pa=k-vec3(w,H*.80,0); pa.xy*=rot(-.62); float pg=max(length(pa.yz)-.026,abs(pa.x-.05)-.10); if(pg<d){d=pg;m=2.;}',
' float hd=max(q-r*1.055,abs(p.y-H)-.022); if(hd<d){d=hd;m=3.;} float cd=length(vec2(q-r*1.06,p.y-H*.945))-.016; if(cd<d){d=cd;m=4.;} M=m; return d*.9; }',
'float map(vec3 p){ float d=drm(p-vec3(-.52,0,0),1.72,.40),m=M; float e=drm(p-vec3(.50,0,.42),1.28,.35); if(e<d){d=e;m=M;} e=p.y; if(e<d){d=e;m=0.;} M=m; return d; }',
'float star(vec2 p,float r){ const vec2 k1=vec2(.809016994,-.587785252),k2=vec2(-.809016994,-.587785252); p.x=abs(p.x); p-=2.*max(dot(k1,p),0.)*k1; p-=2.*max(dot(k2,p),0.)*k2; p.x=abs(p.x); p.y-=r; vec2 ba=.382*vec2(-k1.y,k1.x)-vec2(0,1); float h=clamp(dot(p,ba)/dot(ba,ba),0.,r); return length(p-ba*h)*sign(p.y*ba.x-p.x*ba.y); }',
'vec3 sk(vec3 d,float k){ return sky(d,SUN,vec3(.03,.22,.62),vec3(1.1,.62,.30),vec3(1.6,.95,.50),vec3(.44,.32,.50),.45,k); }',
'float cl(vec2 u){ return .52*sin(u.x*6.4-T*3.1+u.y*1.2)*.5+.30*sin(u.x*11.-T*4.6-u.y*2.6+1.)*.5+.22*sin(u.x*3.1-T*1.7+u.y*3.5); }',
'vec4 banner(vec2 p,vec2 o,float X){ vec3 c=vec3(0); float al1=0.; float W=.70*clamp(X,.72,1.),H=W*.60; float pl=abs(p.x-o.x+.012); if(pl<.0078&&p.y<o.y+.05&&p.y>-.33){ al1=1.; c=vec3(.62,.60,.58)*(.35+1.1*smoothstep(.0078,-.004,p.x-o.x+.012)); } if(length(p-o-vec2(-.012,.055))<.014){ al1=1.; c=vec3(.95,.66,.16); }',
' vec2 u=(p-o)/vec2(W,H); u.y+=.22*u.x*u.x*.35; float am=smoothstep(0.,.45,u.x); float w=cl(u)*am; u.y-=w*.13; u.x+=.035*cos(u.x*6.4-T*3.1+u.y*1.2)*am; float v=-u.y; if(u.x>0.&&u.x<1.&&v>0.&&v<1.){ al1=1.; float e=.01; float dx=(cl(u+vec2(e,0))-cl(u-vec2(e,0)))/(2.*e)*am,dy=(cl(u+vec2(0,e))-cl(u-vec2(0,e)))/(2.*e)*am; vec3 n=normalize(vec3(-dx*.16,-dy*.10,1.));',
'  vec3 al=v<.3333?vec3(.60,.012,.035):v<.6667?vec3(.95,.60,.02):vec3(.0,.19,.075); vec2 s=vec2((u.x-.5)*W/H,.5-v); float sd=star(s,.158); al=mix(al,vec3(.012),smoothstep(.004,-.004,sd)); al*=.90+.14*n2(vec2(u.x*420.,v*30.))*1.+.06*n2(vec2(u.x*30.,v*260.));',
'  float l=max(dot(n,normalize(vec3(-.62,.42,.66))),0.); c=al*(vec3(2.1,1.72,1.3)*l*1.05+vec3(.24,.28,.40))+al*vec3(1.1,.7,.35)*.24*(1.-l)+vec3(1.,.8,.5)*pow(max(dot(n,normalize(vec3(-.42,.30,.92))),0.),34.)*.12; c*=.82+.3*w; c*=1.-.35*smoothstep(.02,.0,u.x); } return vec4(c,al1); }',
'void main(){ vec2 p=scr(); float A=R.x/R.y,X=clamp(A/2.3,.62,1.12); SUN=normalize(vec3(-.55,.20,-1.)); float b=mod(T,1.6)/1.6; B1=max(exp(-abs(b-.10)*22.),max(exp(-abs(b-.45)*22.),exp(-abs(b-.70)*22.))); B2=max(exp(-abs(b-.28)*22.),max(exp(-abs(b-.55)*22.),exp(-abs(b-.86)*22.)));',
' vec3 rd=normalize(vec3(p.x,p.y+.20,-1.2)); vec3 c=sk(rd,1.); float hz=-.20; float r1=hz+.045+.05*fb3(vec2(p.x*1.6+2.,3.)); if(p.y<r1) c=mix(vec3(.10,.13,.09)*(.6+.9*fbm(p*40.)),vec3(.95,.66,.45),.36);',
' /* pole and flag */ vec2 o=vec2(-.10*X-.02,.40); float pl=abs(p.x-o.x+.012); vec4 fk=vec4(0); if(p.x>o.x-.05&&p.y>-.35) for(int i=0;i<4;i++) fk+=banner(p+jit(i),o,X); c=mix(c,fk.rgb/max(fk.a,1.),fk.a*.25);',
' /* ground and drums */ vec2 dp=p-vec2(-.66*X-.02+.17*max(0.,1.-X),-.0); vec3 ro=vec3(.0,1.0,5.6),r=normalize(vec3(dp.x,p.y-hz,-1.18)); float t=2.,m=-1.; if(abs(dp.x)<.46||p.y<hz+.05){ for(int i=0;i<64;i++){ float d=map(ro+r*t); if(d<.0014*t){m=M;break;} t+=d; if(t>30.) break; } } if(m<0.&&r.y<-.02){ t=-ro.y/r.y; m=0.; } if(m<.5&&pl<.0078&&p.y>-.33&&p.y<o.y) m=-1.;',
' if(m>=0.&&!(m<.5&&t>60.)){ vec3 q=ro+r*t; vec2 e=vec2(.002,0); vec3 n=m<.5?vec3(0,1,0):normalize(vec3(map(q+e.xyy)-map(q-e.xyy),map(q+e.yxy)-map(q-e.yxy),map(q+e.yyx)-map(q-e.yyx))); vec3 l=normalize(vec3(-.72,.62,.42)); vec3 al; float sp=.15; float a=q.x<.0?atan(q.z,q.x+.52):atan(q.z-.42,q.x-.5);',
'  if(m<.5){ float f=fbm(q.xz*1.5),g=fbm(q.xz*11.); al=mix(vec3(.25,.125,.065),vec3(.50,.29,.155),f*.6+g*.5); al=mix(al,vec3(.17,.20,.06),smoothstep(.50,.66,fb3(q.xz*.7+3.))*smoothstep(4.,12.,t)*.9); sp=0.; n=normalize(n+vec3(g-.5,0,fb3(q.zx*11.)-.45)*.35); }',
'  else if(m<1.5){ float g=fbm(vec2(a*7.,q.y*2.2)); al=mix(vec3(.055,.022,.012),vec3(.24,.095,.04),g); float z=q.x<0.?q.y/1.72:q.y/1.28; float dm=abs(fract(a*2.2282)-.5)+abs(fract(z*8.)-.5); if(z>.22&&z<.60) al=mix(al,vec3(.42,.22,.09),smoothstep(.09,.04,abs(dm-.5))*.75); if(abs(z-.64)<.018||abs(z-.17)<.016) al=vec3(.72,.44,.08); sp=.45; }',
'  else if(m<2.5){ al=vec3(.52,.33,.16); sp=.3; } else if(m<3.5){ al=vec3(.80,.66,.48)*(.75+.35*fbm(q.xz*9.)); } else if(m<4.5){ al=vec3(.60,.05,.05); } else { al=vec3(.50,.33,.18); }',
'  float s=1.,k=.03; for(int i=0;i<18;i++){ float h=map(q+n*.006+l*k); s=min(s,8.*h/k); k+=clamp(h,.03,.3); if(s<.02||k>3.5) break; } s=clamp(s,0.,1.); float oc=clamp(.35+map(q+n*.18)/.18*.65,0.,1.); float di=max(dot(n,l),0.)*s; vec3 hv=normalize(l-r); vec3 gc=al*(vec3(2.5,1.72,1.05)*di+vec3(.30,.33,.44)*oc)+vec3(1.2,.85,.5)*pow(max(dot(n,hv),0.),30.)*sp*s+al*vec3(1.1,.6,.3)*pow(1.-max(dot(n,-r),0.),3.)*.35*oc; c=m<.5?mix(gc,vec3(1.,.60,.32)*.8,smoothstep(9.,55.,t)*.7):gc; }',
' gl_FragColor=vec4(film(c,p),1.); }'
    ].join('\n');

    /* Fig 9. The road out, toward a low sun (the baobab and the trotro are drawn over it) */
    S.road = [
'vec3 SUN;',
'vec3 sk(vec3 d,float k){ return sky(d,SUN,vec3(.05,.05,.36),vec3(1.35,.36,.12),vec3(1.8,.62,.24),vec3(.40,.10,.34),.44,k); }',
'void main(){ vec2 p=scr(); float A=R.x/R.y,X=clamp(A/2.3,.62,1.15); SUN=normalize(vec3(0.,.055,-1.)); float hz=-.085; float bob=.0012*sin(T*7.)+.0008*sin(T*11.3); p.y+=bob; vec3 rd=normalize(vec3(p.x,p.y-hz,-1.15)); vec3 c=sk(rd,1.); float sd=max(dot(rd,SUN),0.);',
' /* first stars */ vec2 sg=floor(p*150.); float st=hs(sg); if(st>.9962&&p.y>.15) c+=vec3(.8,.85,1.)*smoothstep(.15,.5,p.y)*(.5+.5*sin(T*2.+st*900.))*smoothstep(.5,.1,length(fract(p*150.)-.5));',
' float r1=hz+.028+.045*fb3(vec2(p.x*1.9+5.,1.)); vec3 hc=vec3(1.1,.44,.18); if(p.y<r1) c=mix(vec3(.11,.045,.07),hc,.42+.4*pow(sd,40.)); float r2=hz+.006+.020*fbm(vec2(p.x*8.,7.)); if(p.y<r2) c=mix(vec3(.035,.018,.022),hc,.20+.35*pow(sd,60.));',
' /* small acacias far off */ for(int i=0;i<6;i++){ float k=float(i); vec2 q=p-vec2((k-2.6)*.37+.07*sin(k*9.),hz-.004); float s=.05+.03*hs(vec2(k,2.)); q/=s; float t=smoothstep(.05,.02,abs(q.x)-.03-.02*q.y)*step(0.,q.y)*step(q.y,.8); float cn=smoothstep(.06,-.04,length((q-vec2(0,.86))*vec2(.72,2.5))-.55+.35*(fbm(q*5.+k)-.5)); c=mix(c,mix(vec3(.03,.016,.018),hc,.16),max(t,cn)); }',
' if(p.y<hz){ float t=.62/(hz-p.y); vec2 q=vec2(p.x*t,t*1.15); float z=q.y+T*2.3; float rw=.98; float ax=abs(q.x+.0*t); float f=fbm(vec2(q.x*2.,z*1.1)),g=n2(vec2(q.x*17.,z*8.)); vec3 gr=mix(vec3(.075,.036,.018),vec3(.40,.20,.065),f*.8+g*.25); gr=mix(gr,vec3(.10,.095,.03),smoothstep(.5,.7,fb3(vec2(q.x*.6,z*.4)))*.8);',
'  float n=fbm(vec2(q.x*9.,z*9.)),n3=hs(floor(vec2(q.x*75.,z*75.))); vec3 as=vec3(.052,.047,.052)*(.72+.6*n)+vec3(.035)*n3*smoothstep(14.,2.,t); as*=1.-.28*smoothstep(.16,.02,abs(abs(q.x)-.50)); float crk=smoothstep(.02,.0,abs(fb3(vec2(q.x*2.4,z*1.5))-.47))*smoothstep(9.,2.,t); as*=1.-.45*crk;',
'  float gl=pow(max(dot(reflect(rd,normalize(vec3((n-.5)*.10,1.,(g-.5)*.10))),SUN),0.),22.); as+=vec3(1.5,.62,.24)*gl*.85; float aw=t*.004; float wr=.7+.5*n; float ed=smoothstep(.035+aw,.02,abs(ax-(rw-.085))); as=mix(as,vec3(.80,.62,.42)*wr,ed*.8); float ds=step(fract(z*.23),.42)*smoothstep(.038+aw,.022,ax); as=mix(as,vec3(.95,.58,.14)*wr,ds*.92); float rd2=smoothstep(rw+.03+.07*(n-.5),rw-.03,ax); c=mix(gr,as,rd2); c+=vec3(1.,.4,.14)*pow(sd,30.)*.22; c=mix(c,hc,smoothstep(7.,90.,t)*.62); c*=.62+.6*smoothstep(1.5,.0,abs(q.x)/t*2.+.1); }',
' /* roadside grass going by */ for(int s=0;s<2;s++){ float sg2=s==0?-1.:1.; for(int i=0;i<9;i++){ float k=float(i); float z=mod(k*1.1-T*2.0,9.9)+.62; float id=floor((k*1.1-T*2.0)/9.9)*7.+k; vec2 b=vec2(sg2*(1.35+.75*hs(vec2(id,sg2)))/z*1.15,hz-.62/z*1.15); float sc=.24/z*1.15; vec2 q=(p-b)/sc; if(abs(q.x)<1.&&q.y>-.1&&q.y<1.4){ float a=0.; for(int j=0;j<7;j++){ float e=float(j); float h=.6+.7*hs(vec2(id,e)); float lean=(e-3.)*.17+.06*sin(T*3.+id+e); float y=clamp(q.y/h,0.,1.); a=max(a,smoothstep(.055,.02,abs(q.x-(e-3.)*.07-lean*y*y)-.03*(1.-y))*step(0.,q.y)*step(q.y,h)); } c=mix(c,mix(vec3(.05,.022,.014),vec3(.85,.36,.10),q.y*.36),a*smoothstep(9.9,7.,z)); } } }',
' /* birds going home */ for(int i=0;i<7;i++){ float k=float(i); vec2 g=p-vec2(mod(T*.03+.2,2.8)-1.4+(k-3.)*.035,.24+abs(k-3.)*.016+.01*sin(T*.7)); float y=abs(g.x)*(.4+.35*sin(T*6.+k))-g.x*g.x*26.; c=mix(c,vec3(.06,.03,.05),smoothstep(.0026,.0008,abs(g.y-y))*step(abs(g.x),.012)); }',
' c+=vec3(1.3,.5,.16)*pow(sd,9.)*.13; gl_FragColor=vec4(film(c,p),1.); }'
    ].join('\n');

    /* The opening: above the clouds at golden hour, the sea showing through */
    S.voyage = [
'vec3 SUN;',
'void main(){ vec2 p=scr(); float A=R.x/R.y; SUN=normalize(vec3(clamp(A*.30,.12,.62),.10,-1.)); vec3 rd=normalize(vec3(p.x,p.y-.10,-1.15)); vec3 zen=vec3(.02,.05,.24),hor=vec3(1.25,.50,.22),lit=vec3(1.7,.86,.46); vec3 c=sky(rd,SUN,zen,hor,lit,vec3(.36,.18,.40),.52,.8); float sd=max(dot(rd,SUN),0.);',
' vec2 sg=floor(p*170.); float st=hs(sg); if(st>.9955&&p.y>.14) c+=vec3(.8,.88,1.)*smoothstep(.14,.42,p.y)*(.55+.45*sin(T*2.+st*900.))*smoothstep(.5,.1,length(fract(p*170.)-.5));',
' if(rd.y<0.){ float t=2.6/-rd.y; vec2 q=rd.xz*t+vec2(T*-.35,-T*.10); float a0=fbm(q*.9),a1=fbm(q*.9+vec2(.08,0.)),a2=fbm(q*.9+vec2(0.,.08)); vec3 n=normalize(vec3((a0-a1)*2.2,1.,(a0-a2)*2.2)); vec3 r=reflect(rd,n); r.y=abs(r.y); vec3 sea=mix(vec3(.010,.055,.15),sky(r,SUN,zen,hor,lit,lit,.5,0.),.25+.5*pow(1.-max(dot(n,-rd),0.),4.)); sea+=vec3(1.6,.8,.35)*pow(max(dot(r,SUN),0.),60.)*1.3; c=mix(sea,hor,smoothstep(12.,90.,t)*.8);',
'  for(int L=0;L<3;L++){ float k=float(L),h=1.65-k*.42; float u=h/-rd.y; vec2 w=rd.xz*u*.42+vec2(-T*(.055+.018*k)+k*7.,k*3.); float d=fbm(w),d2=fbm(w+normalize(vec2(SUN.x,SUN.z))*.16); float th=.53-.03*k; float a=smoothstep(th,th+.20,d+.05*fb3(w*7.)); float l=clamp(.48+(d-d2)*3.4,0.,1.); vec3 cc=mix(vec3(.23,.13,.34),vec3(1.45,.78,.48),l)+vec3(1.3,.6,.25)*pow(sd,10.)*.5*(1.-a*.5); cc=mix(cc,hor,smoothstep(10.,60.,u)*.75); c=mix(c,cc,a*.93*smoothstep(80.,40.,u)); } }',
' c+=vec3(1.2,.5,.2)*pow(sd,10.)*.16; gl_FragColor=vec4(film(c*.62,p),1.); }'
    ].join('\n');

    /* ================= one shared GL context ================= */
    var glc = document.createElement('canvas'), gl = null, progs = {};
    try { gl = glc.getContext('webgl', { antialias: false, alpha: false, preserveDrawingBuffer: false, powerPreference: 'low-power' }); } catch (e) {}
    if (gl) {
        var hp = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT);
        if (!hp || !hp.precision || !gl.getExtension('OES_standard_derivatives')) gl = null;
    }
    if (gl) {
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
        glc.addEventListener('webglcontextlost', function () { gl = null; });   // the last frame stays up
    }
    // compiling is started for every scene while the page is idle; the result is only waited for on first use
    function build(name) {
        if (!gl || progs[name]) return progs[name];
        var p = gl.createProgram(), sh = [[gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'], [gl.FRAGMENT_SHADER, '#extension GL_OES_standard_derivatives : enable\n' + (LIB + S[name]).replace(/smoothstep/g, 'sst')]].map(function (q) {
            var s = gl.createShader(q[0]); gl.shaderSource(s, q[1]); gl.compileShader(s); gl.attachShader(p, s); return s;
        });
        gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p);
        return (progs[name] = { p: p, sh: sh });
    }
    function program(name) {
        var q = build(name);
        if (!q.done) {
            q.done = true; q.ok = gl.getProgramParameter(q.p, gl.LINK_STATUS);
            if (q.ok) { q.R = gl.getUniformLocation(q.p, 'R'); q.T = gl.getUniformLocation(q.p, 'T'); }
            else if (window.console) console.warn('journey scene ' + name + ': ' + gl.getShaderInfoLog(q.sh[1]));
        }
        return q.ok ? q : null;
    }
    // a second pass softens stair-stepped edges everywhere else (after Lottes' FXAA): blur along an edge, never across it
    var EDGE = 'precision highp float;uniform sampler2D I;uniform vec2 R;const vec3 W=vec3(.299,.587,.114);vec3 g(vec2 o){return texture2D(I,(gl_FragCoord.xy+o)/R).rgb;}void main(){vec3 m=g(vec2(0));float a=dot(g(vec2(-1,-1)),W),b=dot(g(vec2(1,-1)),W),c=dot(g(vec2(-1,1)),W),d=dot(g(vec2(1,1)),W),e=dot(m,W);float lo=min(e,min(min(a,b),min(c,d))),hi=max(e,max(max(a,b),max(c,d)));if(hi-lo<max(.06,hi*.11)){gl_FragColor=vec4(m,1.);return;}vec2 v=vec2(-((a+b)-(c+d)),(a+c)-(b+d));v=clamp(v/(min(abs(v.x),abs(v.y))+max((a+b+c+d)*.03,.008)),-6.,6.);vec3 p=.5*(g(v*-.16667)+g(v*.16667)),q=p*.5+.25*(g(v*-.5)+g(v*.5));float l=dot(q,W);gl_FragColor=vec4(l<lo||l>hi?p:q,1.);}';
    var post = null;
    function edges(w, h) {   // returns the off-screen target, or null when it cannot be had
        if (post === null) {
            post = false; var p = gl.createProgram();
            [[gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'], [gl.FRAGMENT_SHADER, EDGE]].forEach(function (q) { var s = gl.createShader(q[0]); gl.shaderSource(s, q[1]); gl.compileShader(s); gl.attachShader(p, s); });
            gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p);
            if (gl.getProgramParameter(p, gl.LINK_STATUS)) {
                post = { p: p, R: gl.getUniformLocation(p, 'R'), f: gl.createFramebuffer(), t: gl.createTexture(), w: 0, h: 0 }; gl.bindTexture(gl.TEXTURE_2D, post.t);
                [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(function (q) { gl.texParameteri(gl.TEXTURE_2D, q[0], q[1]); });
            }
        }
        if (post && (post.w !== w || post.h !== h)) {
            post.w = w; post.h = h; gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.bindFramebuffer(gl.FRAMEBUFFER, post.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, post.t, 0);
            var ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; gl.bindFramebuffer(gl.FRAMEBUFFER, null); if (!ok) post = false;
        }
        return post;
    }
    function shade(name, w, h, t) {
        var q = gl && program(name);
        if (!q) return false;
        if (glc.width !== w || glc.height !== h) { glc.width = w; glc.height = h; }
        gl.viewport(0, 0, w, h); gl.useProgram(q.p); gl.uniform2f(q.R, w, h); gl.uniform1f(q.T, t);
        var e = edges(w, h); gl.useProgram(q.p); if (e) gl.bindFramebuffer(gl.FRAMEBUFFER, e.f);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        if (e) { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.useProgram(e.p); gl.uniform2f(e.R, w, h); gl.drawArrays(gl.TRIANGLES, 0, 3); }
        return true;
    }

    /* ================= 2D pictures ================= */
    var Mi = window.Micro, GOLD = [244, 196, 48];
    function text(c, s, x, y, size, col, align, spacing) {
        c.font = '600 ' + size + 'px "JetBrains Mono", ui-monospace, monospace'; c.textAlign = align || 'left'; c.fillStyle = col;
        if ('letterSpacing' in c) c.letterSpacing = (spacing || 0) + 'px';
        c.fillText(s, x, y); if ('letterSpacing' in c) c.letterSpacing = '0px';
    }

    /* ---- the cast: people, a phage sidekick, a trotro, a baobab ---- */
        function shadeHex(h, k) { var n = parseInt(h.slice(1), 16), f = function (v) { return Math.round(clamp(k < 0 ? v * (1 + k) : v + (255 - v) * k, 0, 255)); }; return 'rgb(' + f(n >> 16) + ',' + f(n >> 8 & 255) + ',' + f(n & 255) + ')'; }
    var INK = '#2a1512';
    function limb(c, pts, w, col) {   // a rounded limb with a lit edge
        [[shadeHex(col, -0.55), w * 1.06, w * 0.05], [col, w * 0.86, -w * 0.02], [shadeHex(col, 0.28), w * 0.34, -w * 0.2]].forEach(function (q) {
            c.beginPath(); c.moveTo(pts[0] + q[2], pts[1] + q[2]); if (pts.length === 6) c.quadraticCurveTo(pts[2] + q[2], pts[3] + q[2], pts[4] + q[2], pts[5] + q[2]); else c.lineTo(pts[2] + q[2], pts[3] + q[2]);
            c.lineWidth = q[1]; c.strokeStyle = q[0]; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke();
        });
    }
    function lit(c, x, y, r, col) { var g = c.createRadialGradient(x - r * 0.4, y - r * 0.5, r * 0.1, x, y, r * 1.1); g.addColorStop(0, shadeHex(col, 0.28)); g.addColorStop(0.55, col); g.addColorStop(1, shadeHex(col, -0.4)); return g; }
    // the light each scene throws on its people: direction, key, ambient, rim
    var SUNSET = { d: [0.62, 0.42, 0.42], c: [2.5, 1.45, 0.80], a: [0.36, 0.27, 0.38], r: [2.2, 1.2, 0.6] }, NOON = { d: [-0.6, 0.72, 0.5], c: [2.4, 2.15, 1.75], a: [0.32, 0.40, 0.54], r: [1.0, 0.95, 0.8] },
        LATE = { d: [-0.72, 0.5, 0.5], c: [2.5, 1.7, 1.05], a: [0.36, 0.33, 0.42], r: [1.6, 0.9, 0.5] }, LAMP = { d: [-0.45, 0.55, 0.55], c: [1.75, 1.35, 0.92], a: [0.20, 0.29, 0.36], r: [0.7, 1.2, 1.5] }, HALL = { d: [-0.55, 0.65, 0.25], c: [1.5, 0.92, 0.50], a: [0.20, 0.12, 0.08], r: [2.4, 1.3, 0.6] };
    function person(c, x, y, s, o) { return window.Human && Human.draw(c, x, y, s, o) || [[x, y - s * 0.5], [x, y - s * 0.5]]; }
    var LEAP = -9;
    // the sidekick: a T4-type phage, rendered like the ones in the science figures, with eyes. Feet at (x,y), s = height
    function buddy(c, x, y, s, t, o) {
        o = o || {}; var lp = clamp((t - LEAP) / 0.9, 0, 1), air = lp > 0 && lp < 1 ? Math.sin(lp * Math.PI) * 0.75 : 0, hop = o.still ? 0 : Math.abs(Math.sin(t * (o.rate || 3.2))) * 0.09, blink = (t * 0.7 + (o.v || 0)) % 3 < 0.09, look = Math.sin(t * 0.8 + (o.v || 0));
        var m = c.getTransform ? c.getTransform() : { a: 1, b: 0 }, z = Math.sqrt(m.a * m.a + m.b * m.b) / (Mi.dpr = Math.min(2, window.devicePixelRatio || 1)); s *= z; var R = s * 0.215;
        c.save(); c.translate(x, y); c.scale(1 / z, 1 / z);
        if (!o.still) { var g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, 'rgba(12,5,4,0.5)'); g.addColorStop(1, 'rgba(12,5,4,0)'); c.save(); c.scale(s * 0.42 * (1 - hop - air * 0.4), s * 0.07); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 1, 0, 6.283); c.fill(); c.restore(); }
        c.translate(0, -(air + hop) * s); if (air) { c.translate(0, -0.5 * s); c.rotate(ease(lp) * 6.283); c.translate(0, 0.5 * s); } c.rotate(o.tilt || Math.sin(t * 1.6) * 0.05);
        Mi.phage(c, 't4', 0, 0, -Math.PI / 2, R, { at: 'tip', tint: [246, 196, 84], tip: [255, 226, 150], bake: R });
        var hy = -s * 0.755; [-1, 1].forEach(function (e) {   // glossy eyes set into the capsid
            var ex = e * R * 0.40, r = R * 0.27; c.fillStyle = 'rgba(70,36,6,0.55)'; c.beginPath(); c.arc(ex, hy + r * 0.10, r * 1.22, 0, 6.283); c.fill();
            if (blink) { c.strokeStyle = '#4a2806'; c.lineWidth = r * 0.3; c.lineCap = 'round'; c.beginPath(); c.arc(ex, hy - r * 0.3, r * 0.8, 0.5, 2.64); c.stroke(); return; }
            var g = c.createRadialGradient(ex - r * 0.3, hy - r * 0.35, r * 0.1, ex, hy, r); g.addColorStop(0, '#ffffff'); g.addColorStop(0.7, '#ece4d6'); g.addColorStop(1, '#9d8f7d'); c.fillStyle = g; c.beginPath(); c.arc(ex, hy, r, 0, 6.283); c.fill();
            var ix = ex + look * r * 0.26, iy = hy + r * 0.06; g = c.createRadialGradient(ix, iy + r * 0.2, r * 0.08, ix, iy, r * 0.62); g.addColorStop(0, '#b06a1c'); g.addColorStop(1, '#3a1c06'); c.fillStyle = g; c.beginPath(); c.arc(ix, iy, r * 0.62, 0, 6.283); c.fill(); c.fillStyle = '#0c0604'; c.beginPath(); c.arc(ix, iy, r * 0.34, 0, 6.283); c.fill();
            c.fillStyle = 'rgba(255,255,255,0.95)'; c.beginPath(); c.arc(ix - r * 0.24, iy - r * 0.26, r * 0.15, 0, 6.283); c.fill();
        });
        c.restore();
    }

    // the opening: westward over the Atlantic, the sidekick on top
    function voyage(c, W, H, t) {
        var nar = W < 760, a = nar ? [W * 1.02, H - 70] : [W * 0.98, H * 0.80], b = nar ? [W * 0.14, H - 128] : [W * 0.60, H * 0.44], m = nar ? [W * 0.55, H - 270] : [W * 0.84, H * -0.02], f = reduce ? 0.55 : (t * 0.045) % 1.16, i;
        function at(k) { return [(1 - k) * (1 - k) * a[0] + 2 * k * (1 - k) * m[0] + k * k * b[0], (1 - k) * (1 - k) * a[1] + 2 * k * (1 - k) * m[1] + k * k * b[1]]; }
        c.setLineDash([2, 9]); c.lineCap = 'round'; c.lineWidth = 2.4; c.strokeStyle = 'rgba(255,240,210,0.75)'; c.beginPath(); c.moveTo(a[0], a[1]); c.quadraticCurveTo(m[0], m[1], b[0], b[1]); c.stroke(); c.setLineDash([]);
        [[at(0.06), 'CAPE COAST', '#e0283a', 'right'], [b, 'COLLEGE STATION', '#f4c430', 'left']].forEach(function (q) { var x = q[0][0], y = q[0][1], r = 7 + 1.2 * Math.sin(t * 3); c.strokeStyle = q[2]; c.lineWidth = 2; c.globalAlpha = 0.5; c.beginPath(); c.arc(x, y, r + 5, 0, 6.283); c.stroke(); c.globalAlpha = 1; c.fillStyle = INK; c.beginPath(); c.arc(x, y, 7.5, 0, 6.283); c.fill(); c.fillStyle = q[2]; c.beginPath(); c.arc(x, y, 5.5, 0, 6.283); c.fill(); c.save(); c.shadowColor = 'rgba(10,4,20,0.95)'; c.shadowBlur = 7; text(c, q[1], x + (q[3] === 'right' ? 6 : -8), y + 30, nar ? 10 : 12, '#fff6e0', q[3], 1.4); text(c, q[1], x + (q[3] === 'right' ? 6 : -8), y + 30, nar ? 10 : 12, '#fff6e0', q[3], 1.4); c.restore(); });
        var k = Math.min(f, 1), e = at(k), g = at(Math.max(0, k - 0.02)), s = nar ? 78 : clamp(W * 0.085, 90, 150), an = k > 0.03 ? Math.atan2(g[1] - e[1], g[0] - e[0]) : 0, x = e[0], y = e[1] + Math.sin(t * 1.7) * 4, vis = Math.min(1, f * 25) * clamp((1.13 - f) * 12, 0, 1);
        c.save(); c.globalAlpha = vis; for (i = 1; i < 15; i++) { var tr = at(Math.max(0, k - i * 0.011)); Mi.glow(c, tr[0] + s * 0.4, tr[1], s * (0.05 + i * 0.009), [255, 236, 214], 0.36 * (1 - i / 15) * vis); }
        c.translate(x, y); c.rotate(an); c.scale(s, s); c.lineJoin = 'round';
        function shape(col, fn) { c.beginPath(); fn(); c.closePath(); c.fillStyle = col; c.fill(); c.strokeStyle = 'rgba(40,20,40,0.35)'; c.lineWidth = 0.008; c.stroke(); }
        function ramp(x0, y0, x1, y1, a, b2) { var z = c.createLinearGradient(x0, y0, x1, y1); z.addColorStop(0, a); z.addColorStop(1, b2); return z; }
        shape(ramp(0, -0.27, 0.2, 0, '#e8c3a8', '#6f6678'), function () { c.moveTo(0.02, -0.02); c.lineTo(0.30, -0.27); c.lineTo(0.39, -0.27); c.lineTo(0.22, -0.02); });
        shape(ramp(0.8, -0.38, 0.6, 0, '#29a066', '#053d22'), function () { c.moveTo(0.50, -0.09); c.lineTo(0.68, -0.38); c.lineTo(0.80, -0.38); c.lineTo(0.74, -0.04); });
        var q = c.createLinearGradient(0, -0.14, 0, 0.14); q.addColorStop(0, '#ffe9cf'); q.addColorStop(0.22, '#fffaf2'); q.addColorStop(0.55, '#d9cfd0'); q.addColorStop(0.85, '#7f6f86'); q.addColorStop(1, '#a87a72');
        shape(q, function () { c.moveTo(-0.72, 0.03); c.bezierCurveTo(-0.70, -0.09, -0.56, -0.13, -0.40, -0.13); c.lineTo(0.55, -0.12); c.lineTo(0.82, -0.05); c.bezierCurveTo(0.70, 0.07, 0.40, 0.13, 0.1, 0.13); c.lineTo(-0.50, 0.13); c.bezierCurveTo(-0.66, 0.13, -0.73, 0.09, -0.72, 0.03); });
        ['#ce1126', '#fcd116', '#006b3f'].forEach(function (h, j) { c.fillStyle = h; c.fillRect(-0.45, 0.035 + j * 0.026, 0.92 - j * 0.12, 0.027); });
        c.fillStyle = '#26364f'; for (i = 0; i < 9; i++) { c.beginPath(); c.arc(-0.42 + i * 0.105, -0.045, 0.025, 0, 6.283); c.fill(); } c.beginPath(); c.moveTo(-0.67, -0.02); c.lineTo(-0.60, -0.085); c.lineTo(-0.52, -0.09); c.lineTo(-0.53, -0.02); c.closePath(); c.fill();
        shape(ramp(0, 0.05, 0.2, 0.36, '#8f8594', '#f3dcc8'), function () { c.moveTo(-0.14, 0.05); c.lineTo(0.30, 0.36); c.lineTo(0.42, 0.36); c.lineTo(0.16, 0.05); }); shape(ramp(0, 0.19, 0, 0.28, '#c9bcc4', '#4b4152'), function () { c.ellipse(0.10, 0.235, 0.095, 0.045, 0, 0, 6.283); });
        c.rotate(-an * 0.5); c.save(); c.translate(-0.12, -0.50); c.fillStyle = '#ce1126'; c.strokeStyle = INK; c.lineWidth = 0.02; c.beginPath(); c.moveTo(0, 0.14); c.quadraticCurveTo(0.18, 0.06 + Math.sin(t * 9) * 0.04, 0.40, 0.12 + Math.sin(t * 9 + 1) * 0.05); c.lineTo(0.39, 0.20 + Math.sin(t * 9 + 1) * 0.05); c.quadraticCurveTo(0.18, 0.16 + Math.sin(t * 9) * 0.04, 0, 0.21); c.closePath(); c.stroke(); c.fill(); c.restore();
        buddy(c, -0.12, -0.115, 0.60, t, { still: true, tilt: 0.06 + Math.sin(t * 2) * 0.03 }); c.restore();
    }
    // Fig 1: a crew paddling home, and one passenger
    function crew(c, W, H, t) {
        var X = clamp(W / H / 2.3, 0.62, 1.15), k = 0.36 * H, x = W / 2 + (-0.02 * X - 0.05) * H, y = H / 2 + 0.12 * H - Math.sin(t * 1.1) * 0.05 * k;
        c.save(); c.translate(x, y); c.rotate(-Math.sin(t * 0.9) * 0.07); c.scale(k, k);
        c.save(); c.beginPath(); c.moveTo(-1.2, -1.4); c.lineTo(1.2, -1.4); c.lineTo(1.2, -0.22); for (var u = 1; u >= -1; u -= 0.1) c.lineTo(u, -(0.13 * u * u * u * u + 0.10 * u * u)); c.lineTo(-1.2, -0.22); c.clip();
        var held = [[-0.70, 0, '#c9952c', 0, 0], [-0.40, 1, '#1d7f86', 0.35, 1], [0.36, 2, '#97262c', 0.18, 0], [0.66, 0, '#e9e4d6', 0.5, 1]].map(function (q) {
            var a = Math.sin(t * 2.1 - q[3]), up = Math.max(0, Math.cos(t * 2.1 - q[3])); // reach, plant, pull
            var h = person(c, q[0], 0.43 - q[0] * q[0] * 0.14, 0.80, { light: SUNSET, dir: 1, yaw: 0.5, shirt: q[2], short: q[4], pants: '#3a2a20', skin: q[1], seed: q[0] * 9, shadow: false, grip: 1, lean: 0.30 + a * 0.30, twist: a * 0.5, look: 0.1 + q[1] * 0.12, handz: 0.10, hands: [[0.22 + a * 0.10, 0.585 + up * 0.03], [0.17 + a * 0.05, 0.80 + up * 0.03]] });
            return [h, a, up];
        });
        buddy(c, 0.0, 0.03, 0.40, t, { rate: 2.1 }); c.restore();
        held.forEach(function (q) {   // the paddle runs through both hands and into the water
            var lo = q[0][0], hi = q[0][1], dx = lo[0] - hi[0], dy = lo[1] - hi[1], L = Math.sqrt(dx * dx + dy * dy) || 1, ex = lo[0] + dx / L * 0.36, ey = lo[1] + dy / L * 0.36, wet = q[1] < 0.75;
            c.save(); c.translate(hi[0], hi[1]); c.rotate(Math.atan2(ey - hi[1], ex - hi[0])); var D = Math.sqrt((ex - hi[0]) * (ex - hi[0]) + (ey - hi[1]) * (ey - hi[1])), g = c.createLinearGradient(0, -0.012, 0, 0.012); g.addColorStop(0, '#e0a562'); g.addColorStop(0.5, '#9a6230'); g.addColorStop(1, '#4c2a12');
            c.fillStyle = g; c.fillRect(-0.05, -0.0085, D - 0.02, 0.017); c.beginPath(); c.moveTo(D - 0.10, -0.009); c.bezierCurveTo(D - 0.05, -0.044, D + 0.08, -0.040, D + 0.11, 0); c.bezierCurveTo(D + 0.08, 0.040, D - 0.05, 0.044, D - 0.10, 0.009); c.fill(); c.restore();
            if (wet) for (var k = 0; k < 2; k++) { c.strokeStyle = 'rgba(255,246,226,' + (0.7 - k * 0.35) + ')'; c.lineWidth = 0.010; c.beginPath(); c.ellipse(ex, ey + 0.045, 0.06 + k * 0.05, 0.013 + k * 0.010, 0, 0, 6.283); c.stroke(); }
        });
        c.restore(); fish(c, W, H, t);
    }
    function fish(c, W, H, t) {
        var k = t % 5 / 1.3, x0 = W * 0.60, y0 = H * 0.68, R = H * 0.16; if (k > 1.5) return;
        c.strokeStyle = 'rgba(255,250,235,0.7)'; c.lineWidth = H * 0.005; [0, 1].forEach(function (e) { var q = k - e; if (q > 0 && q < 0.5) { c.globalAlpha = 1 - q * 2; c.beginPath(); c.ellipse(x0 + (e ? 1 : -1) * R * 0.8, y0, H * 0.09 * (0.2 + q * 2), H * 0.018 * (0.2 + q * 2), 0, 0, 6.283); c.stroke(); c.globalAlpha = 1; } }); if (k > 1) return;
        var x = x0 + (k * 2 - 1) * R * 0.8, y = y0 - Math.sin(k * Math.PI) * R * 1.2; c.save(); c.translate(x, y); c.rotate(Math.atan2(-Math.cos(k * Math.PI) * 1.2 * Math.PI, 1.6)); c.scale(H * 0.05, H * 0.05);
var wag = Math.sin(t * 22) * 0.14; c.scale(0.8, 0.8); c.beginPath(); c.moveTo(1.15, 0.02); c.bezierCurveTo(0.7, -0.42, -0.2, -0.40, -0.85, -0.07 + wag * 0.5); c.lineTo(-1.35, -0.42 + wag); c.quadraticCurveTo(-1.15, wag, -1.32, 0.40 + wag); c.lineTo(-0.85, 0.07 + wag * 0.5); c.bezierCurveTo(-0.2, 0.42, 0.7, 0.40, 1.15, 0.02); var g = c.createLinearGradient(0, -0.4, 0, 0.4); g.addColorStop(0, '#20424e'); g.addColorStop(0.38, '#6f9ea3'); g.addColorStop(0.6, '#e9dcc4'); g.addColorStop(1, '#a98f83'); c.fillStyle = g; c.fill(); c.fillStyle = 'rgba(30,60,70,0.55)'; c.beginPath(); c.moveTo(0.25, -0.32); c.lineTo(-0.15, -0.58); c.lineTo(-0.35, -0.28); c.fill(); c.fillStyle = 'rgba(255,244,220,0.75)'; c.beginPath(); c.ellipse(0.25, -0.10, 0.45, 0.045, 0.05, 0, 6.283); c.fill(); c.fillStyle = '#120b08'; c.beginPath(); c.arc(0.80, -0.07, 0.06, 0, 6.283); c.fill(); c.restore();
    }
    // Fig 2: the drum gives the lecture
    function lecture(c, W, H, t) {
        var WORDS = ['ATP!', 'Km', 'NADH', 'p < 0.05', 'Vmax', 'any questions?'], COL = ['#f4c430', '#36c77b', '#ff6b57', '#fff3d2'], ph = t % 2.4, base = Math.floor(t / 2.4), nar = W / H < 1.8;
        var ox = W * 0.5, oy = H * (nar ? 0.36 : 0.22);
        [0.30, 0.75, 1.05, 1.65].forEach(function (b, i) {
            for (var back = 0; back < 2; back++) { var e = ph - b + back * 2.4; if (e < 0 || e > 2.3) continue; var n = (base - back) * 4 + i;
                if (e < 0.7) { c.strokeStyle = COL[i]; c.globalAlpha = (1 - e / 0.7) * 0.8; c.lineWidth = H * 0.012 * (1 - e / 0.7); for (var j = 0; j < 2; j++) { c.beginPath(); c.arc(ox, oy, H * (0.14 + e * 0.35 + j * 0.05), -0.75, 0.35); c.stroke(); } c.globalAlpha = 1; }
                if (i % 2) continue;
                var w = WORDS[((n / 2 | 0) % 6 + 6) % 6], pop = Math.min(1, e * 6) * (1 + 0.25 * Math.sin(Math.min(e * 9, 3.14))), fs = H * (nar ? 0.055 : 0.068), x = ox + H * (0.34 + e * 0.16) + (i ? H * 0.13 : 0), y = H * (0.36 - e * 0.10) + (i ? H * 0.06 : 0);
                c.save(); c.globalAlpha = Math.min(1, (2.3 - e) * 3); c.font = '700 ' + fs + 'px "JetBrains Mono", ui-monospace, monospace'; var tw = c.measureText(w).width / 2 + fs * 0.6; c.translate(Math.min(x, W - tw - 6), y); c.rotate(Math.sin(t * 2 + n) * 0.06); c.scale(pop, pop);
                c.fillStyle = 'rgba(30,12,4,0.45)'; c.beginPath(); c.ellipse(4, 6, tw, fs * 1.05, 0, 0, 6.283); c.fill(); c.fillStyle = '#fff8e6'; c.beginPath(); c.ellipse(0, 0, tw, fs * 1.02, 0, 0, 6.283); c.fill(); c.beginPath(); c.moveTo(-tw * 0.7, fs * 0.4); c.lineTo(-tw * 0.95, fs * 1.5); c.lineTo(-tw * 0.3, fs * 0.85); c.fill();
                c.fillStyle = '#3a1a0a'; c.textAlign = 'center'; c.fillText(w, 0, fs * 0.34); c.restore(); }
        });
        buddy(c, W * 0.5 - H * (nar ? 0.42 : 0.62), H * 0.90, H * 0.27, t, { rate: 5.2 });
        var ask = ((base * 2 + (ph > 1.05 ? 1 : 0)) % 6 + 6) % 6, up = ask === 5, nH = Math.round(W / H / 0.27), i, wear = ['#1d7f86', '#a8242e', '#c9952c', '#0b7a42', '#4b3a78', '#d8d0be', '#2f6fb0'], hs = H * 0.98;
        for (i = 0; i < nH; i++) {   // seen from the back row; each student is drawn once per pose and reused
            var sx = (i + 0.5 + 0.16 * Math.sin(i * 5.1)) / nH * W, raise = i % 3 !== 1 && (up || i % 5 === 2), wob = raise ? Math.sin(t * 5 + i * 2) * 0.03 : Math.sin(t * 0.9 + i) * 0.010, sy = H * (0.895 + 0.045 * (i * 0.618 % 1));
            c.save(); c.translate(sx, sy + hs * 0.30); c.rotate(wob); person(c, 0, hs * 0.63, hs, { light: HALL, key: 'hall' + (i % 7) + (raise ? 'u' : 'd') + Math.round(hs), yaw: -1.36 + 0.22 * Math.sin(i * 3.3), look: 0, skin: i % 3, shirt: wear[i % 7], pants: '#26303c', short: i % 2, fem: i % 2, bun: i % 4 === 3, wrap: i % 7 === 1 ? '#a8242e' : 0, shadow: false, seed: i, hands: [raise ? [0.17, 1.12, 0.06] : [0.12, 0.50, 0.08], [-0.12, 0.50, 0.08]] }); c.restore();
        }
    }
    // Fig 3: a new arrival crosses the field with a suitcase
    function arrival(c, W, H, t) {
        var sp = W + H * 0.7, s = H * 0.50, gait = t * 4.9, x = ((t * 4.9 / 6.283 * 0.55 * s * 0.81 + W * 0.10) % sp) - H * 0.35, y = H * 0.93;
        var hd = person(c, x, y, s, { light: NOON, dir: 1, yaw: 0.62, gait: gait, twist: Math.sin(gait) * 0.35, shirt: '#c9952c', pants: '#2f4468', shoes: '#6b4a30', pack: '#a8242e', glasses: true, grip: 0, look: 0.34, handz: 0.13, hands: [[-0.02 + Math.sin(gait) * 0.03, 0.47], [0.25 + Math.sin(t * 5) * 0.035, 1.03]] })[0];
        var hx = hd[0], hy = hd[1] + s * 0.045; c.save(); c.translate(hx, hy); c.rotate(Math.sin(gait + 0.5) * 0.06); c.strokeStyle = '#2a1408'; c.lineWidth = s * 0.016; c.beginPath(); c.arc(0, s * 0.012, s * 0.040, Math.PI, 0); c.stroke();
        var g = c.createLinearGradient(-s * 0.17, 0, s * 0.17, s * 0.2); g.addColorStop(0, '#c98350'); g.addColorStop(0.45, '#9a5a2e'); g.addColorStop(1, '#54290f'); c.fillStyle = g; c.beginPath(); c.roundRect ? c.roundRect(-s * 0.15, 0, s * 0.30, s * 0.20, s * 0.022) : c.rect(-s * 0.15, 0, s * 0.30, s * 0.20); c.fill(); c.fillStyle = '#d9b070'; c.fillRect(-s * 0.105, 0, s * 0.018, s * 0.20); c.fillRect(s * 0.087, 0, s * 0.018, s * 0.20); c.strokeStyle = 'rgba(30,12,4,0.55)'; c.lineWidth = s * 0.005; c.beginPath(); c.moveTo(-s * 0.15, s * 0.055); c.lineTo(s * 0.15, s * 0.055); c.stroke(); c.fillStyle = '#f0cf7a'; c.fillRect(-s * 0.012, s * 0.045, s * 0.024, s * 0.020);
        c.translate(0, s * 0.025); c.scale(0.86, 0.86);
        ['#ce1126', '#fcd116', '#006b3f'].forEach(function (k, i) { c.fillStyle = k; c.fillRect(-s * 0.065, s * (0.06 + i * 0.03), s * 0.13, s * 0.031); }); c.fillStyle = '#111'; c.beginPath(); c.arc(0, s * 0.105, s * 0.013, 0, 6.283); c.fill(); c.restore();
        buddy(c, x - s * 0.72, y, s * 0.42, t, { rate: 4.2 });
        for (var f = 0; f < 26; f++) { var fx = (f * 0.618 % 1) * W, fb = H * (0.93 + 0.06 * (f * 0.377 % 1)), fh = H * (0.11 + 0.05 * (f * 0.27 % 1)), sw = Math.sin(t * 1.6 + fx * 0.01) * H * 0.012; c.strokeStyle = '#4c6b1e'; c.lineWidth = H * 0.006; c.beginPath(); c.moveTo(fx, fb); c.quadraticCurveTo(fx, fb - fh * 0.5, fx + sw, fb - fh); c.stroke(); for (var e = 0; e < 11; e++) { var v = e / 10; c.fillStyle = v > 0.86 ? '#f4f2ff' : ['#2f45c8', '#4a63e6', '#2436a4'][e % 3]; c.beginPath(); c.ellipse(fx + sw * (0.55 + 0.45 * v) + (e % 3 - 1) * H * 0.0085 * (1.1 - v), fb - fh * (0.42 + 0.6 * v), H * 0.0095 * (1.15 - 0.5 * v), H * 0.008, 0, 0, 6.283); c.fill(); } }
        for (var i = 0; i < 150; i++) { var gx = (i + 0.5) / 150 * W, h = H * (0.045 + 0.055 * (i * 0.618 % 1)), gb = H * (0.915 + 0.03 * (i * 0.377 % 1)); if (Math.abs(gx - x + s * 0.2) > s * 0.95) continue; c.strokeStyle = i % 3 ? '#b88d2c' : '#7d8a26'; c.lineWidth = H * 0.006; c.beginPath(); c.moveTo(gx, gb); c.quadraticCurveTo(gx, gb - h * 0.6, gx + Math.sin(t * 1.6 + gx * 0.01) * H * 0.018 + H * 0.01, gb - h); c.stroke(); }
    }
    // Fig 5: Serwaa is a siphophage (long, flexible, non-contractile tail), ringed by its own sequence
    function serwaa(c, W, H, t) {
        var R = H * 0.15, x = W / 2 - H * 0.03, y = H * 0.40 + Math.sin(t * 0.9) * H * 0.014, a = -0.95 + Math.sin(t * 0.55) * 0.07, i;
        var hx = x + Math.cos(a) * R * 1.0, hy = y + Math.sin(a) * R * 1.0;
        for (i = 0; i < 28; i++) { var q = i / 28 * 6.283 + t * 0.12, s = H * 0.058 * (1 + 0.2 * Math.sin(t * 2 + i)); text(c, 'ATGCCGTAGATTACGGCATCAGTTCAGC'[i], W / 2 + Math.cos(q) * H * 0.44, H * 0.44 + Math.sin(q) * H * 0.36 + s * 0.35, s, ['#ffd24a', '#ff7d66', '#5fe39b', '#fff3d2'][i * 7 % 4], 'center'); }
        Mi.dpr = Math.min(2, window.devicePixelRatio || 1); Mi.glow(c, W / 2, H * 0.42, H * 0.42, [255, 180, 80], 0.34);
        Mi.phage(c, 'lambda', hx, hy, a, R, { tint: [255, 226, 150], tip: [255, 246, 210] });
        var g = c.createLinearGradient(0, H * 0.74, 0, H); g.addColorStop(0, 'rgba(8,4,2,0)'); g.addColorStop(1, 'rgba(8,4,2,0.85)'); c.fillStyle = g; c.fillRect(0, H * 0.74, W, H * 0.26);
        text(c, 'SERWAA', W / 2 + H * 0.02, H * 0.945, Math.max(16, H * 0.085), '#ffe08a', 'center', H * 0.03);
    }
    // Fig 8: drummers either side of the pair, and a celebration under the flag
    function party(c, W, H, t) {
        var X = clamp(W / H / 2.3, 0.62, 1.12), b = t % 2.4 / 0.15, hit = function (a) { return Math.max.apply(null, a.map(function (k) { var d = Math.abs(b - k); return Math.exp(-Math.min(d, 16 - d) * 2.1); })); }, B1 = hit([0, 3, 6, 10, 12]), B2 = hit([2, 5, 8, 11, 14, 15]);
        var dx = W / 2 + (-0.66 * X - 0.02 + 0.17 * Math.max(0, 1 - X)) * H, tall = [dx - 0.11 * H, H * 0.55], short = [dx + 0.114 * H, H * 0.636], s = H * 0.50, nar = W / H < 1.8, m = Math.sin(t * 5.236);
        s = H * 0.60;
        function drummer(x, y, d, top, B, o) {
            var hx = (top[0] - x) / s * d - 0.13, hy = (y - top[1]) / s + 0.075; o.light = LATE; o.dir = d; o.yaw = 0.66; o.dip = 0.012 + 0.012 * B; o.lean = 0.10 + 0.05 * B; o.grip = 1; o.nod = -0.16 - 0.10 * B; o.look = 0.05; o.handz = 0.085; o.feet = [[0.07, 0], [-0.08, 0]]; o.twist = (B - 0.5) * 0.4;
            o.hands = [[hx, hy + 0.10 * (1 - B)], [hx + 0.02, hy + 0.02 + 0.09 * B]];
            person(c, x, y, s, o).forEach(function (h, i) { var k = i ? B : 1 - B, tx = top[0] + d * s * (i ? 0.035 : -0.030), ty = top[1] - s * 0.13 * k, dx = tx - h[0], dy = ty - h[1], L = Math.sqrt(dx * dx + dy * dy) || 1, g; c.lineCap = 'round'; [['#4c2a12', 0.020, 0.004], ['#d9a766', 0.014, 0]].forEach(function (q) { c.strokeStyle = q[0]; c.lineWidth = s * q[1]; c.beginPath(); c.moveTo(h[0] - dx / L * s * 0.05, h[1] - dy / L * s * 0.05 + s * q[2]); c.lineTo(tx, ty + s * q[2]); c.stroke(); }); });
        }
        drummer(tall[0] - s * 0.31, H * 0.945, 1, tall, B1, { kente: true, short: true, shirt: '#c9952c', pants: '#2b2436', skin: 1, seed: 2 });
        drummer(short[0] + s * 0.31, H * 0.955, -1, short, B2, { shirt: '#0c6e40', short: true, pants: '#2f2a28', skin: 2, seed: 5 });
        var cx = W / 2 + (nar ? 0.42 : 0.36) * X * H, cy = H * 0.945, st1 = Math.max(0, m), st2 = Math.max(0, -m);
        if (!nar) person(c, cx + s * 0.86, cy - H * 0.012, s * 0.95, { light: LATE, dir: -1, yaw: 0.72, fem: true, skirt: true, short: true, shirt: '#97262c', pants: '#97262c', shoes: '#4a2a18', wrap: '#0b7a42', skin: 2, seed: 8, dip: 0.030 - Math.abs(m) * 0.022, sway: m * 0.035, lean: 0.03, twist: m * 0.5, look: 0.25, feet: [[0.05, st1 * 0.05], [-0.06, st2 * 0.05]], hands: [[-0.17 - m * 0.03, 0.98 + m * 0.05], [0.22 - m * 0.03, 1.00 - m * 0.05]] });
        var win = person(c, cx, cy, s, { light: LATE, dir: 1, yaw: 0.74, shirt: '#2f6fb0', coat: '#d9d5ca', pants: '#26303c', glasses: true, seed: 3, dip: 0.028 - Math.abs(m) * 0.020, sway: -m * 0.03, twist: -m * 0.4, look: 0.30, nod: 0.08, feet: [[0.06, st2 * 0.045], [-0.07, st1 * 0.045]], hands: [[-0.20, 0.66 + m * 0.03], [0.20 + m * 0.02, 1.11]] })[1];
        var px = win[0], py = win[1] - s * 0.13; c.save(); c.translate(px, py); c.rotate(-0.08 - m * 0.05); c.shadowColor = 'rgba(30,10,4,0.45)'; c.shadowBlur = s * 0.03; c.shadowOffsetY = s * 0.012; var pg = c.createLinearGradient(-s * 0.15, -s * 0.1, s * 0.15, s * 0.1); pg.addColorStop(0, '#fffdf4'); pg.addColorStop(1, '#dccfb4'); c.fillStyle = pg; c.fillRect(-s * 0.15, -s * 0.10, s * 0.30, s * 0.20); c.shadowColor = 'transparent'; c.strokeStyle = '#b98a22'; c.lineWidth = s * 0.010; c.strokeRect(-s * 0.135, -s * 0.085, s * 0.27, s * 0.17); c.fillStyle = '#7d7364'; [0.050, 0.020, -0.008].forEach(function (k, i) { c.fillRect(-s * (0.09 - i * 0.02), -s * k, s * (0.18 - i * 0.04), s * (i ? 0.007 : 0.013)); }); var sg = c.createRadialGradient(s * 0.075, s * 0.040, 0, s * 0.08, s * 0.045, s * 0.024); sg.addColorStop(0, '#f05a48'); sg.addColorStop(1, '#8a0f1a'); c.fillStyle = sg; c.beginPath(); c.arc(s * 0.08, s * 0.045, s * 0.024, 0, 6.283); c.fill(); c.restore();
        buddy(c, cx + s * 0.43, cy + H * 0.02, s * 0.36, t, { rate: 5.236 });
        for (var i = 0; i < 46; i++) { var f = (i * 0.377 + t * (0.05 + 0.04 * (i % 5) / 5)) % 1, qx = (i * 0.618 % 1) * W + Math.sin(t * 1.3 + i) * H * 0.03; c.save(); c.translate(qx, f * H * 1.06 - H * 0.03); c.rotate(t * 2 + i); c.scale(1, Math.cos(t * 4 + i * 2)); c.fillStyle = ['#f4c430', '#e0283a', '#14a05a', '#fff3d2'][i % 4]; c.fillRect(-H * 0.009, -H * 0.006, H * 0.018, H * 0.012); c.restore(); }
    }
    // Fig 9: a trotro heading out, luggage and all, past the baobab
    var tree = null, treeS = 0;
    function baobab(c, x, y, s) {   // painted once per size: bark, limbs, thousands of small leaves lit from the sun's side
        var Z = Math.round(s * 1.7 * Math.min(2, window.devicePixelRatio || 1));
        if (treeS !== Z) {
            treeS = Z; tree = document.createElement('canvas'); tree.width = tree.height = Z; var k = tree.getContext('2d'), tips = [], n = 0, i; k.scale(Z / 1.7, Z / 1.7); k.translate(0.85, 1.42); k.lineCap = 'round';
            var rnd = function () { n = (n * 9301 + 49297) % 233280; return n / 233280; };
            var grow = function (px, py, a, L, w, d) {
                var qx = px, qy = py, seg = 7, i2; for (i2 = 0; i2 < seg; i2++) { var u = i2 / seg, na = a + (rnd() - 0.5) * 0.35, ex = qx + Math.cos(na) * L / seg, ey = qy + Math.sin(na) * L / seg, ww = w * (1 - 0.42 * u); [['#1c0b10', 1, 0], ['#4a2120', 0.62, -0.16], ['#c4622f', 0.16, -0.40]].forEach(function (q) { k.strokeStyle = q[0]; k.lineWidth = ww * q[1]; k.beginPath(); k.moveTo(qx + q[2] * ww, qy + q[2] * ww * 0.3); k.lineTo(ex + q[2] * ww, ey + q[2] * ww * 0.3); k.stroke(); }); qx = ex; qy = ey; }
                if (!d) { tips.push([qx, qy]); return; } var sp = 0.32 + rnd() * 0.30; grow(qx, qy, a - sp, L * (0.62 + rnd() * 0.2), w * 0.55, d - 1); grow(qx, qy, a + sp, L * (0.62 + rnd() * 0.2), w * 0.55, d - 1); if (rnd() > 0.45) grow(qx, qy, a + (rnd() - 0.5) * 0.3, L * 0.6, w * 0.42, d - 1);
            };
            [-2.85, -2.42, -2.0, -1.62, -1.2, -0.78, -0.30].forEach(function (a, j) { grow((j - 3) * 0.052, -0.60, a, 0.19 + 0.05 * rnd(), 0.085, 3); });
            k.beginPath(); k.moveTo(-0.33, 0.02); k.bezierCurveTo(-0.19, -0.04, -0.24, -0.36, -0.20, -0.62); k.quadraticCurveTo(0, -0.74, 0.20, -0.62); k.bezierCurveTo(0.25, -0.36, 0.18, -0.05, 0.35, 0.02); k.closePath(); var g = k.createLinearGradient(-0.25, 0, 0.24, 0); g.addColorStop(0, '#e0743a'); g.addColorStop(0.14, '#94452c'); g.addColorStop(0.45, '#4a2222'); g.addColorStop(1, '#1b0a10'); k.fillStyle = g; k.fill(); k.save(); k.clip();
            for (i = 0; i < 190; i++) { var bx = -0.24 + rnd() * 0.48, by = -0.70 + rnd() * 0.7, bl = 0.05 + rnd() * 0.16; k.strokeStyle = rnd() > 0.45 ? 'rgba(14,4,8,' + (0.10 + rnd() * 0.25) + ')' : 'rgba(255,150,90,' + (0.03 + 0.13 * Math.max(0, 0.5 - bx * 2) * rnd()) + ')'; k.lineWidth = 0.003 + rnd() * 0.009; k.beginPath(); k.moveTo(bx, by); k.quadraticCurveTo(bx + (rnd() - 0.5) * 0.03, by + bl / 2, bx * 1.06, by + bl); k.stroke(); } k.restore();
            tips.forEach(function (p) { for (i = 0; i < 46; i++) { var a = rnd() * 6.283, rr = Math.sqrt(rnd()) * 0.085, lx = p[0] + Math.cos(a) * rr * 1.25, ly = p[1] + Math.sin(a) * rr * 0.75, up = clamp(0.5 - Math.cos(a) * rr * 5 - Math.sin(a) * rr * 5 - lx * 0.25, 0, 1); k.fillStyle = up > 0.72 ? '#d8873a' : up > 0.55 ? '#93652a' : up > 0.35 ? '#4d4420' : '#241f16'; k.globalAlpha = 0.72 + rnd() * 0.28; k.save(); k.translate(lx, ly); k.rotate(rnd() * 3.14); k.beginPath(); k.ellipse(0, 0, 0.010 + rnd() * 0.007, 0.0045 + rnd() * 0.002, 0, 0, 6.283); k.fill(); k.restore(); } }); k.globalAlpha = 1;
        }
        var sh = c.createRadialGradient(0, 0, 0, 0, 0, 1); sh.addColorStop(0, 'rgba(14,4,6,0.6)'); sh.addColorStop(1, 'rgba(14,4,6,0)'); c.save(); c.translate(x + s * 0.12, y + s * 0.01); c.scale(s * 0.62, s * 0.07); c.fillStyle = sh; c.beginPath(); c.arc(0, 0, 1, 0, 6.283); c.fill(); c.restore();
        c.drawImage(tree, x - 0.85 * s, y - 1.42 * s, s * 1.7, s * 1.7);
    }
    function trotro(c, W, H, t) {
        var X = clamp(W / H / 2.3, 0.62, 1.15), A = W / H, i; baobab(c, W / 2 + 0.60 * X * H, H * 0.655, H * 0.50, t);
        (function () {
            var u = H * 0.0118, sx = W / 2 - H * Math.min(0.60, A / 2 - 0.27), sy = H * 0.90; c.save(); c.translate(sx, sy); limb(c, [0, 0, 0, -48 * u], 2.4 * u, '#8a5228');
            [['POSTDOC', 1, '#f0b020', -44], ['BIOTECH', -1, '#36a86b', -35.5], ['AI × SCIENCE', 1, '#e8573f', -27], ['SOFTWARE', -1, '#4a8fd0', -18.5]].forEach(function (q, j) {
                c.save(); c.translate(0, q[3] * u); c.rotate((j % 2 ? 1 : -1) * 0.035 + Math.sin(t * 1.4 + j) * 0.012); c.scale(u, u); var d = q[1]; c.beginPath(); c.moveTo(-13 * d, -3.5); c.lineTo(14 * d, -3.5); c.lineTo(18.5 * d, 0); c.lineTo(14 * d, 3.5); c.lineTo(-13 * d, 3.5); c.closePath(); c.save(); c.shadowColor = 'rgba(20,4,8,0.55)'; c.shadowBlur = 6 * u; c.shadowOffsetY = 1.2 * u; var pg = c.createLinearGradient(0, -3.5, 0, 3.5); pg.addColorStop(0, shadeHex(q[2], 0.18)); pg.addColorStop(0.2, shadeHex(q[2], -0.12)); pg.addColorStop(1, shadeHex(q[2], -0.5)); c.fillStyle = pg; c.fill(); c.restore(); c.save(); c.clip(); for (var w = 0; w < 26; w++) { c.strokeStyle = w % 3 ? 'rgba(30,10,4,0.16)' : 'rgba(255,235,200,0.14)'; c.lineWidth = 0.12 + 0.1 * (w * 0.618 % 1); var wy = -3.5 + (w * 0.377 % 1) * 7; c.beginPath(); c.moveTo(-19, wy); c.bezierCurveTo(-6, wy + 0.5 * Math.sin(w), 6, wy - 0.5 * Math.cos(w * 2), 19, wy + 0.2); c.stroke(); } c.restore(); [-10.5, 10.5].forEach(function (nx) { c.fillStyle = '#2a1a14'; c.beginPath(); c.arc(nx, -2.3, 0.38, 0, 6.283); c.fill(); }); text(c, q[0], d * 1.2, 1.35, 3.7, '#231008', 'center', 0); c.restore();
            }); c.restore();
        })();
        var s = H * 0.30, x = W / 2 + H * 0.175 + Math.sin(t * 0.5) * H * 0.012, b = reduce ? 0 : Math.abs(Math.sin(t * 6.5)) * 0.012 + Math.abs(Math.sin(t * 10.1)) * 0.006, y = H * 0.835;
        for (i = 0; i < 9; i++) { var f = (t * 0.9 + i / 9) % 1; Mi.glow(c, x + (i % 2 ? 1 : -1) * s * (0.38 + f * 0.35), y + s * (0.02 + f * 0.10), s * (0.10 + f * 0.30), [255, 170, 100], 0.20 * (1 - f)); }
        c.save(); c.translate(x, y); c.scale(s, s); c.fillStyle = 'rgba(20,4,8,0.55)'; c.beginPath(); c.ellipse(0, 0.0, 0.52, 0.06, 0, 0, 6.283); c.fill();
        function box(a, bb, w, h, r, col) { c.fillStyle = col; c.beginPath(); c.roundRect ? c.roundRect(a, bb, w, h, r) : c.rect(a, bb, w, h); c.fill(); }
        box(-0.42, -0.16, 0.15, 0.17, 0.03, '#120c0e'); box(0.27, -0.16, 0.15, 0.17, 0.03, '#120c0e'); c.translate(0, -b); c.rotate(Math.sin(t * 3.1) * 0.006);
        // roof rack and its load
        function vg(y0, y1, st) { var z = c.createLinearGradient(0, y0, 0, y1); st.forEach(function (q) { z.addColorStop(q[0], q[1]); }); return z; }
        function hg(x0, x1, st) { var z = c.createLinearGradient(x0, 0, x1, 0); st.forEach(function (q) { z.addColorStop(q[0], q[1]); }); return z; }
        var sway = Math.sin(t * 6.5) * 0.006; box(-0.36 + sway, -1.12, 0.30, 0.16, 0.02, hg(-0.36, -0.06, [[0, '#b9713c'], [0.3, '#7e431f'], [1, '#3d1c0e']])); [-0.325, -0.115].forEach(function (k) { box(k + sway, -1.12, 0.022, 0.16, 0, '#c79a55'); }); box(-0.30 + sway, -1.235, 0.21, 0.12, 0.02, hg(-0.30, -0.09, [[0, '#2f98a0'], [0.4, '#1a5e66'], [1, '#0b2c33']]));
        c.fillStyle = hg(0.10, 0.38, [[0, '#dcb070'], [0.5, '#a57a42'], [1, '#4e3318']]); c.beginPath(); c.moveTo(0.11, -0.965); c.bezierCurveTo(0.08, -1.08, 0.16, -1.13, 0.24, -1.11); c.bezierCurveTo(0.34, -1.12, 0.40, -1.05, 0.37, -0.965); c.fill(); c.strokeStyle = 'rgba(60,34,12,0.6)'; c.lineWidth = 0.008; [-1.06, -1.01].forEach(function (k) { c.beginPath(); c.moveTo(0.11, k); c.quadraticCurveTo(0.24, k + 0.02, 0.38, k); c.stroke(); });
        c.strokeStyle = '#1b1012'; c.lineWidth = 0.012; c.beginPath(); c.moveTo(-0.41, -0.97); c.lineTo(0.41, -0.97); [-0.38, -0.13, 0.13, 0.38].forEach(function (k) { c.moveTo(k, -1.02); c.lineTo(k, -0.93); }); c.moveTo(-0.41, -1.02); c.lineTo(0.41, -1.02); c.stroke();
        box(-0.46, -0.95, 0.92, 0.84, 0.085, hg(-0.46, 0.46, [[0, '#ffcf62'], [0.07, '#f0ab2a'], [0.5, '#c67e14'], [0.93, '#7d4508'], [1, '#c4701c']])); box(-0.46, -0.95, 0.92, 0.84, 0.085, vg(-0.95, -0.11, [[0, 'rgba(255,214,190,0.55)'], [0.07, 'rgba(255,190,160,0.10)'], [0.55, 'rgba(60,16,10,0.06)'], [1, 'rgba(36,8,8,0.55)']]));
        box(-0.46, -0.475, 0.92, 0.050, 0, hg(-0.46, 0.46, [[0, '#d63a3c'], [0.5, '#9c1420'], [1, '#560a12']])); box(-0.46, -0.425, 0.92, 0.050, 0, hg(-0.46, 0.46, [[0, '#1f9a5a'], [0.5, '#0a5f34'], [1, '#04331b']]));
        c.strokeStyle = 'rgba(50,16,6,0.55)'; c.lineWidth = 0.006; c.beginPath(); c.moveTo(0, -0.50); c.lineTo(0, -0.12); c.moveTo(-0.405, -0.86); c.lineTo(-0.405, -0.14); c.moveTo(0.405, -0.86); c.lineTo(0.405, -0.14); c.stroke(); box(0.035, -0.40, 0.07, 0.018, 0.008, '#2a1512');
        box(-0.375, -0.825, 0.75, 0.32, 0.045, '#1a0d10'); box(-0.36, -0.81, 0.72, 0.29, 0.035, vg(-0.81, -0.52, [[0, '#2b1a38'], [0.45, '#7c3444'], [0.8, '#f08a4a'], [1, '#6a2a26']]));
        c.save(); c.beginPath(); c.rect(-0.36, -0.81, 0.72, 0.29); c.clip(); [[-0.23, 0.060], [0.01, 0.054], [0.22, 0.062]].forEach(function (q, j) { var hy = -0.645 + Math.sin(t * 6.5 + j) * 0.004; [['rgba(255,170,100,0.75)', -0.006], ['#150a10', 0]].forEach(function (w) { c.fillStyle = w[0]; c.beginPath(); c.ellipse(q[0] + w[1], hy + w[1], q[1] * 0.80, q[1], 0, 0, 6.283); c.fill(); c.beginPath(); c.moveTo(q[0] - 0.105 + w[1], -0.50); c.bezierCurveTo(q[0] - 0.10 + w[1], -0.585, q[0] - 0.04, -0.585 + w[1], q[0] - 0.024 + w[1], -0.60 + w[1]); c.lineTo(q[0] + 0.024, -0.60 + w[1]); c.bezierCurveTo(q[0] + 0.04, -0.585, q[0] + 0.10, -0.585, q[0] + 0.105, -0.50); c.fill(); }); }); c.fillStyle = 'rgba(255,236,225,0.13)'; c.beginPath(); c.moveTo(-0.26, -0.82); c.lineTo(-0.06, -0.82); c.lineTo(-0.20, -0.50); c.lineTo(-0.40, -0.50); c.fill(); c.restore();
        text(c, 'STILL OPEN', 0, -0.857, 0.078, '#6d0d14', 'center', 0.012);
        [-0.43, 0.345].forEach(function (k) { box(k, -0.345, 0.085, 0.145, 0.018, '#2a0c0c'); box(k + 0.008, -0.337, 0.069, 0.075, 0.012, vg(-0.337, -0.262, [[0, '#ff8a70'], [0.5, '#f0301e'], [1, '#90100c']])); box(k + 0.008, -0.256, 0.069, 0.045, 0.010, '#e8a23a'); });
        box(-0.15, -0.31, 0.30, 0.105, 0.010, vg(-0.31, -0.205, [[0, '#fff6df'], [1, '#c9b48f']])); text(c, 'N4-2028', 0, -0.234, 0.062, '#2a1a10', 'center', 0); box(-0.485, -0.155, 0.97, 0.075, 0.030, vg(-0.155, -0.08, [[0, '#f3c9ae'], [0.25, '#8a7476'], [0.6, '#332a30'], [1, '#15100f']]));
        c.restore(); Mi.glow(c, x - 0.385 * s, y - 0.27 * s, s * 0.16, [255, 60, 40], 0.55); Mi.glow(c, x + 0.385 * s, y - 0.27 * s, s * 0.16, [255, 60, 40], 0.55);
        buddy(c, x + 0.10 * s, y - (0.97 + b) * s, s * 0.52, t, { rate: 3.25 });
    }

    /* Fig 4. An infected cell, and what happens when more phages land on it */
    function Lin(fig, api) {
        var SITES = [[-0.45, -1], [0.55, -1], [-0.1, 1], [-0.95, -0.35], [0.7, 1]], n = 0, burstAt = -1, land = [], shake = 0, now = 0, blurs = null, key = '';
        var pr = []; for (var i = 0; i < 64; i++) { var g = i * 2.39996, q = Math.sqrt((i + 0.5) / 64); pr.push({ u: Math.cos(g) * q, w: Math.sin(g) * q, a: i * 1.7, d: 0.5 + (i * 0.618 % 1) * 0.9 }); }
        var btn = fig.querySelector('.fig-act'), st = fig.querySelector('.fig-status');
        function set(a, b) { btn.textContent = a; st.textContent = b; }
        function step() {
            if (burstAt >= 0) { burstAt = -1; n = 0; land = []; set('Add a phage', 'infected · building'); }
            else if (n === SITES.length) { burstAt = now; cue('burst'); set('Reset', 'lysed · progeny released'); }
            else { land.push(now); n++; cue('dock'); set(n === SITES.length ? 'Let it lyse' : 'Add a phage', 'held · ' + n + ' phage' + (n > 1 ? 's' : '') + ' outside'); }
            if (reduce) { now += 5; }
            api.redraw();
        }
        btn.addEventListener('click', step); api.canvas.addEventListener('click', step); api.canvas.style.cursor = 'pointer';
        fig.querySelector('.fig-ctl').hidden = false;
        return function (c, W, H, t) {
            if (!reduce) now = t;
            var U = H / 340, cx = W / 2, cy = H * 0.5, k, i;
            Mi.dpr = Math.min(2, window.devicePixelRatio || 1);
            if (key !== W + 'x' + H) {   // the medium behind, painted once
                key = W + 'x' + H; blurs = document.createElement('canvas'); blurs.width = W * 0.6; blurs.height = H * 0.6; var m = blurs.getContext('2d'); m.scale(0.6, 0.6);
                m.fillStyle = '#080a08'; m.fillRect(0, 0, W, H); Mi.glow(m, W * 0.4, H * 0.3, W * 0.5, [96, 82, 44], 0.55); Mi.glow(m, W * 0.85, H * 0.9, W * 0.4, [40, 84, 66], 0.42);
                for (i = 0; i < 12; i++) { var r0 = (18 + (i * 7 % 13)) * U; Mi.rod(m, (i * 0.618 % 1) * W, (i * 0.377 % 1) * H, i * 1.3, r0 * 1.5, r0, { tint: [122, 128, 88], blur: r0 * 0.5, alpha: 0.2, v: i }); }
            }
            c.drawImage(blurs, 0, 0, W, H);
            for (i = 0; i < 26; i++) Mi.glow(c, ((i * 0.618 + t * 0.006 * (1 + i % 3)) % 1) * W, ((i * 0.377 + 0.02 * Math.sin(t * 0.3 + i)) % 1) * H, (2 + i % 4) * U, [240, 226, 180], 0.28);
            // held cells keep elongating and keep building
            var held = n ? land.reduce(function (s, x) { return s + ease(seg(now, x + 0.7, x + 2.2)); }, 0) / SITES.length : 0;
            var b = burstAt < 0 ? 0 : now - burstAt, round = ease(seg(b, 0, 0.9)), bu = seg(b, 0.95, 3.4), o = 1 - Math.pow(1 - bu, 3);
            var rr = 58 * U * (1 + 0.28 * round), h = Math.min(W * 0.3, 118 * U) * (1 + 0.34 * held) * (1 - round), A = -0.06 + Math.sin(t * 0.3) * 0.02, count = Math.round(18 + 46 * held);
            var jx = round > 0 && bu <= 0 && !reduce ? (Math.random() - 0.5) * 3 * round * U : 0, ox = cx + jx, oy = cy + Math.sin(t * 0.5) * 3 * U, ca = Math.cos(A), sa = Math.sin(A);
            function at(lx, ly) { return [ox + lx * ca - ly * sa, oy + lx * sa + ly * ca]; }
            var warm = Math.round((0.35 + 0.4 * held + 0.25 * round) * 6) / 6, tone = Mi.mix([226, 220, 176], [244, 140, 104], warm), R0 = 7.2 * U;
            if (bu <= 0) {
                Mi.glow(c, ox + 8 * U, oy + 18 * U, (h + rr) * 1.25, [0, 0, 0], 0.7);
                Mi.glow(c, ox, oy, (h + rr) * 1.6, [255, 176, 90], 0.2 + 0.12 * held + 0.35 * round);
                Mi.rod(c, ox, oy, A, h, rr, { tint: Mi.mix([92, 88, 58], [122, 62, 48], warm), v: 1, alpha: 0.95, bake: 80 * U });
                Mi.glow(c, ox, oy, rr * 1.5, [14, 7, 4], 0.7);
                for (i = 0; i < count; i++) { k = pr[i]; var q = at(k.u * (h + rr * 0.62), k.w * rr * 0.72); Mi.phage(c, 'n4', q[0] + Math.sin(t * 0.8 + i) * 1.4 * U, q[1] + Math.cos(t * 0.7 + i) * 1.4 * U, k.a + Math.sin(t * 0.4 + i) * 0.25, R0, { tint: i % 3 ? [236, 186, 66] : [196, 148, 56], v: i }); }
                Mi.rod(c, ox, oy, A, h, rr, { tint: tone, glass: 0.07, v: 1, bake: 80 * U });
            } else {
                Mi.glow(c, ox, oy, rr + o * 330 * U, GOLD, 0.6 * Math.pow(1 - bu, 2)); Mi.glow(c, ox, oy, rr * (1.2 + 1.8 * o), [255, 240, 205], 0.95 * Math.pow(1 - bu, 5));
                for (i = 0; i < 5; i++) Mi.glow(c, ox + Math.cos(i * 1.3) * o * 80 * U, oy + Math.sin(i * 1.3) * o * 46 * U, rr * (1 + 1.6 * o), [150, 112, 74], 0.3 * (1 - bu));
                for (i = 0; i < 12; i++) { var a = i / 12 * 6.283 + 0.2, d = rr + o * (90 + (i * 37 % 70)) * U; Mi.shard(c, ox + Math.cos(a) * d * 1.3, oy + Math.sin(a) * d * 0.9, a + o * (i % 2 ? 1 : -1), rr * 0.8, 0.26 + (i % 3) * 0.07, [214, 128, 100], 1 - 0.75 * seg(bu, 0.4, 1)); }
                for (i = 0; i < 64; i++) { k = pr[i]; var f = 0.35 + o * k.d; Mi.phage(c, 'n4', ox + k.u * (rr * 0.7 + f * W * 0.42 * o) + Math.sin(t * 0.6 + i) * 4 * U, oy + k.w * (rr * 0.7 + f * H * 0.42 * o) + Math.cos(t * 0.5 + i) * 4 * U, k.a + o * 3 + t * 0.15, R0 * (0.85 + 0.35 * k.d * o), { tint: [240, 192, 72], v: i, bake: R0 * 1.4 }); }
            }
            // phages outside: waiting ones drift, each click brings one in, tail first
            for (i = 0; i < SITES.length; i++) {
                var s = SITES[i], lx = s[0] * h, ly = s[1] * rr, nx = 0, ny = Math.sign(s[1]);
                if (Math.abs(s[1]) < 1) { nx = Math.sign(s[0]) * 0.94; ny = s[1]; lx = Math.sign(s[0]) * (h + rr * 0.94); ly = s[1] * rr; }
                var S1 = at(lx, ly), dx = nx * ca - ny * sa, dy = nx * sa + ny * ca, dock = Math.atan2(dy, dx);
                var fx = cx + (i - 2) * W * 0.21 + (i === 2 ? W * 0.06 : i === 0 ? W * 0.10 : 0) + Math.sin(t * 0.5 + i * 2) * 9 * U, fy = (i % 2 ? H * 0.13 : H * 0.88) + Math.cos(t * 0.4 + i) * 6 * U, fa = t * 0.25 + i * 1.9;
                var e = i < n ? ease(seg(now, land[i], land[i] + 0.8)) : 0;
                if (bu > 0) { S1[0] += dx * o * 110 * U; S1[1] += dy * o * 80 * U; }
                var turn = Math.atan2(Math.sin(dock - fa), Math.cos(dock - fa)), px = fx + (S1[0] - fx) * e, py = fy + (S1[1] - fy) * e;
                Mi.glow(c, px + dx * 10 * U, py + dy * 10 * U, 30 * U, [220, 214, 180], 0.16);
                Mi.phage(c, 'n4', px, py, fa + turn * e, 10 * U, { at: 'tip', tint: [226, 216, 186], ghost: i < n && now - land[i] > 1.2, v: i });
                var u = i < n ? seg(now, land[i] + 0.8, land[i] + 2.1) : 0;   // the signal: hold
                if (u > 0 && u < 1 && burstAt < 0) {
                    c.save(); c.translate(ox, oy); c.rotate(A); c.beginPath(); var rg = rr + u * 34 * U; c.arc(h, 0, rg, -Math.PI / 2, Math.PI / 2); c.arc(-h, 0, rg, Math.PI / 2, Math.PI * 1.5); c.closePath();
                    c.lineWidth = 9 * U * (1 - u); c.strokeStyle = 'rgba(98,224,146,' + (0.16 * (1 - u)).toFixed(3) + ')'; c.stroke(); c.lineWidth = 2.4 * U * (1 - u); c.strokeStyle = 'rgba(150,255,190,' + (0.85 * (1 - u)).toFixed(3) + ')'; c.stroke(); c.restore();
                }
            }
            var vg = c.createRadialGradient(cx, cy, H * 0.45, cx, cy, W * 0.62); vg.addColorStop(0, 'rgba(3,3,2,0)'); vg.addColorStop(1, 'rgba(3,3,2,0.55)'); c.fillStyle = vg; c.fillRect(0, 0, W, H);
            (function () {   // the sidekick calls it
                var w = burstAt >= 0 ? (bu > 0 ? 'POP!' : 'NOW!') : n ? 'HOLD!' : 'READY?', bx = 44 * U, by = H - 16 * U, q = 80 * U, jig = burstAt >= 0 ? 8 : n ? 1.6 : 3; limb(c, [bx + q * 0.30, by - q * 0.32, bx + q * 0.42, by - q * 0.98], 3 * U, '#a0672e');
                c.save(); c.translate(bx + q * 0.62, by - q * 1.12); c.rotate(Math.sin(t * jig) * 0.05 + 0.03); c.beginPath(); c.roundRect ? c.roundRect(-38 * U, -14 * U, 76 * U, 28 * U, 5 * U) : c.rect(-38 * U, -14 * U, 76 * U, 28 * U); c.lineWidth = 5 * U; c.strokeStyle = INK; c.stroke(); c.fillStyle = burstAt >= 0 ? '#ff6f52' : n ? '#5fd592' : '#fff3d2'; c.fill(); text(c, w, 0, 6 * U, 16.5 * U, '#20110a', 'center', 0); c.restore(); buddy(c, bx, by, q, t, { rate: jig });
            })();
            // the clock the caption talks about, as a dial that fills while the cell waits
            var qx = W - 36 * U, qy = 36 * U, r = 17 * U, turnk = burstAt >= 0 ? 1 : 0.12 + 0.76 * held;
            c.lineWidth = 3 * U; c.strokeStyle = 'rgba(255,240,205,0.22)'; c.beginPath(); c.arc(qx, qy, r, 0, 6.283); c.stroke();
            c.strokeStyle = burstAt >= 0 ? '#ff8a6a' : '#f4c430'; c.lineCap = 'round'; c.beginPath(); c.arc(qx, qy, r, -Math.PI / 2, -Math.PI / 2 + turnk * 6.283); c.stroke();
            text(c, 'LYSIS CLOCK', qx - r - 9 * U, qy + 4 * U, Math.max(9.5, 10.5 * U), 'rgba(255,240,205,0.72)', 'right', 1);
        };
    }

    /* Fig 7. A culture on the bench clouding and clearing, the script, and the curve it draws */
    function Curve(fig, api) {
        var CODE = ['library(ggplot2)', 'od <- read.csv("lysis.csv")', 'ggplot(od, aes(min, OD)) +', '  geom_line(linewidth = 1) +', '  scale_y_log10()'], LEN = CODE.join('').length;
        var runs = 0, t0 = -99, room = null, key = '', btn = fig.querySelector('.fig-act'), st = fig.querySelector('.fig-status'), now = 0, timer;
        function od(x) { return x < 0.56 ? 0.1 * Math.exp(x / 0.56 * 2.1) : Math.max(0.045, 0.82 * (1 - 1 / (1 + Math.exp(-(x - 0.68) * 34))) + 0.05); }
        function step() {
            clearTimeout(timer); runs++; t0 = now; cue('run'); btn.textContent = 'Running…'; st.textContent = 'run #' + runs + ' · plotting';
            timer = setTimeout(function () { btn.textContent = 'Run it again'; st.textContent = 'run #' + runs + (runs === 12 ? ' · time to automate' : ' · plotted'); api.redraw(); }, reduce ? 0 : 6400);
            api.redraw();
        }
        btn.addEventListener('click', step); api.canvas.addEventListener('click', step); api.canvas.style.cursor = 'pointer'; fig.querySelector('.fig-ctl').hidden = false;
        var bub = []; for (var i = 0; i < 46; i++) bub.push([(i * 0.618) % 1, (i * 0.377) % 1, 0.4 + (i * 0.27 % 1)]);
        function lab(c, W, H, nar, U) {   // painted once: wall, window, shelf, bench, two screens' stands
            var g = c.createLinearGradient(0, 0, 0, H * 0.8), i; g.addColorStop(0, '#1d3a4a'); g.addColorStop(1, '#2f5a60'); c.fillStyle = g; c.fillRect(0, 0, W, H); Mi.glow(c, W * 0.30, H * 0.25, W * 0.36, [255, 190, 100], 0.42);
            if (!nar) {
                var wx = W * 0.025, wy = H * 0.07, ww = W * 0.15, wh = H * 0.37; c.fillStyle = '#e9dcc0'; c.fillRect(wx - 6 * U, wy - 6 * U, ww + 12 * U, wh + 12 * U); g = c.createLinearGradient(0, wy, 0, wy + wh); g.addColorStop(0, '#0c1440'); g.addColorStop(1, '#6a3f7c'); c.fillStyle = g; c.fillRect(wx, wy, ww, wh);
                for (i = 0; i < 26; i++) { c.fillStyle = 'rgba(255,250,220,' + (0.3 + (i * 0.27 % 0.7)) + ')'; c.fillRect(wx + (i * 0.618 % 1) * ww, wy + (i * 0.377 % 1) * wh * 0.8, 1.6 * U, 1.6 * U); } Mi.glow(c, wx + ww * 0.7, wy + wh * 0.28, 44 * U, [255, 240, 200], 0.6); c.fillStyle = '#fff3cf'; c.beginPath(); c.arc(wx + ww * 0.7, wy + wh * 0.28, 13 * U, 0, 6.283); c.fill();
                c.fillStyle = '#e9dcc0'; c.fillRect(wx + ww / 2 - 2.5 * U, wy, 5 * U, wh); c.fillRect(wx, wy + wh * 0.55, ww, 5 * U); c.fillStyle = '#cdb98f'; c.fillRect(wx - 12 * U, wy + wh + 6 * U, ww + 24 * U, 8 * U);
                var sy = H * 0.135, x = W * 0.335; c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(x, sy + 8 * U, W * 0.62, 9 * U); c.fillStyle = '#9a6434'; c.fillRect(x, sy, W * 0.62, 8 * U); c.fillStyle = '#c98d50'; c.fillRect(x, sy, W * 0.62, 2.5 * U);
                var cols = ['#b8583f', '#3b7d5a', '#c79a3c', '#4d7ba6', '#7d5f92', '#cfc7b4'], bx = x + 14 * U; i = 0;
                while (bx < W * 0.945) {   // reagent bottles and glassware
                    var bw = (13 + (i * 7 % 10)) * U, bh = (20 + (i * 5 % 14)) * U, cl = cols[i % 6], glass = i % 4 === 2; g = c.createLinearGradient(bx, 0, bx + bw, 0); g.addColorStop(0, shadeHex(cl, -0.35)); g.addColorStop(0.25, shadeHex(cl, 0.5)); g.addColorStop(0.45, cl); g.addColorStop(1, shadeHex(cl, -0.6)); c.fillStyle = g; c.globalAlpha = glass ? 0.6 : 1;
                    c.beginPath(); c.moveTo(bx, sy); c.lineTo(bx, sy - bh * 0.72); c.quadraticCurveTo(bx, sy - bh * 0.86, bx + bw * 0.3, sy - bh * 0.9); c.lineTo(bx + bw * 0.3, sy - bh); c.lineTo(bx + bw * 0.7, sy - bh); c.lineTo(bx + bw * 0.7, sy - bh * 0.9); c.quadraticCurveTo(bx + bw, sy - bh * 0.86, bx + bw, sy - bh * 0.72); c.lineTo(bx + bw, sy); c.fill(); c.globalAlpha = 1; if (!glass) { c.fillStyle = '#e9dfc9'; c.fillRect(bx + bw * 0.08, sy - bh * 0.58, bw * 0.84, bh * 0.30); } c.fillStyle = i % 2 ? '#1d2a33' : '#2f5f8f'; c.fillRect(bx + bw * 0.25, sy - bh - 5 * U, bw * 0.5, 6 * U); bx += bw + (5 + (i * 3 % 9)) * U; i++;
                }
                // out of focus: shrink the wall and stretch it back
                var tc = document.createElement('canvas'), f = 5.2 * U, m = c.getTransform ? c.getTransform().a : 2; tc.width = Math.round(W / f); tc.height = Math.round(H / f); var tx = tc.getContext('2d'); tx.imageSmoothingQuality = 'high'; tx.drawImage(c.canvas, 0, 0, W * m, H * m, 0, 0, tc.width, tc.height); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.globalAlpha = 0.86; c.drawImage(tc, 0, 0, W, H); c.globalAlpha = 1;
                for (i = 0; i < 9; i++) { var ox = W * (0.02 + 0.105 * i) + (i * 37 % 23) * U, oy = H * (0.52 + 0.20 * (i * 0.618 % 1)), or = (9 + i * 5 % 11) * U, oc = ['255,190,110', '120,220,200', '255,120,90'][i % 3]; c.fillStyle = 'rgba(' + oc + ',0.13)'; c.beginPath(); c.arc(ox, oy, or, 0, 6.283); c.fill(); c.strokeStyle = 'rgba(' + oc + ',0.10)'; c.lineWidth = 1.5 * U; c.stroke(); }
                g = c.createRadialGradient(W * 0.30, H * 0.2, 0, W * 0.30, H * 0.2, W * 0.75); g.addColorStop(0, 'rgba(255,196,120,0.10)'); g.addColorStop(0.5, 'rgba(6,14,22,0.10)'); g.addColorStop(1, 'rgba(4,8,14,0.55)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
            }
            var by = H * 0.80; g = c.createLinearGradient(0, by, 0, H); g.addColorStop(0, '#7f5a3c'); g.addColorStop(0.12, '#54371f'); g.addColorStop(1, '#22140b'); c.fillStyle = g; c.fillRect(0, by, W, H - by); c.fillStyle = 'rgba(255,205,150,0.55)'; c.fillRect(0, by, W, 1.6 * U);
            for (i = 0; i < 7; i++) { c.strokeStyle = 'rgba(40,16,6,0.22)'; c.lineWidth = 1.2 * U; c.beginPath(); c.moveTo(0, by + (8 + i * 9) * U); c.bezierCurveTo(W * 0.3, by + (4 + i * 9) * U, W * 0.6, by + (13 + i * 9) * U, W, by + (7 + i * 9) * U); c.stroke(); }
        }
        function bezel(c, x, y, w, h, U, foot) {   // a monitor: dark plastic, its glow on the bench
            var g; if (foot) { c.save(); c.translate(x + w / 2, foot + 4 * U); c.scale(w * 0.62, 20 * U); g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, 'rgba(140,215,235,0.30)'); g.addColorStop(1, 'rgba(140,215,235,0)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 1, 0, 6.283); c.fill(); c.restore();
                c.fillStyle = 'rgba(0,0,0,0.5)'; c.beginPath(); c.ellipse(x + w / 2, foot + 3 * U, 48 * U, 6 * U, 0, 0, 6.283); c.fill(); g = c.createLinearGradient(x + w / 2 - 40 * U, 0, x + w / 2 + 40 * U, 0); g.addColorStop(0, '#4a5258'); g.addColorStop(0.35, '#8b959b'); g.addColorStop(1, '#1c2125'); c.fillStyle = g; c.beginPath(); c.ellipse(x + w / 2, foot, 40 * U, 4.6 * U, 0, 0, 6.283); c.fill(); c.fillRect(x + w / 2 - 9 * U, y + h, 18 * U, foot - y - h); }
            c.save(); c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 22 * U; c.shadowOffsetY = 8 * U; g = c.createLinearGradient(0, y - 8 * U, 0, y + h + 12 * U); g.addColorStop(0, '#5a6268'); g.addColorStop(0.03, '#23282c'); g.addColorStop(0.95, '#15181b'); g.addColorStop(1, '#3a4045'); c.fillStyle = g; c.beginPath(); c.roundRect ? c.roundRect(x - 6 * U, y - 6 * U, w + 12 * U, h + 15 * U, 6 * U) : c.rect(x - 6 * U, y - 6 * U, w + 12 * U, h + 15 * U); c.fill(); c.restore();
        }
        function flask(c, x, y, s, turb, t) {   // an Erlenmeyer on a shaker, liquid swinging
            var sw = Math.sin(t * 7) * 1.6 * s, tilt = Math.sin(t * 7 + 0.6) * 0.05; x += reduce ? 0 : sw;
            function body(k) { c.beginPath(); c.moveTo(x - 13 * k * s, y - 78 * s); c.lineTo(x - 13 * k * s, y - 44 * s); c.bezierCurveTo(x - 14 * k * s, y - 30 * s, x - 48 * k * s, y + 28 * s, x - 48 * k * s, y + 38 * s); c.quadraticCurveTo(x - 48 * k * s, y + 48 * s * k, x - 38 * k * s, y + 48 * s * k); c.lineTo(x + 38 * k * s, y + 48 * s * k); c.quadraticCurveTo(x + 48 * k * s, y + 48 * s * k, x + 48 * k * s, y + 38 * s); c.bezierCurveTo(x + 48 * k * s, y + 28 * s, x + 14 * k * s, y - 30 * s, x + 13 * k * s, y - 44 * s); c.lineTo(x + 13 * k * s, y - 78 * s); c.closePath(); }
            Mi.glow(c, x + 6 * s, y + 52 * s, 74 * s, [0, 0, 0], 0.75);
            body(1); var g = c.createLinearGradient(x - 48 * s, 0, x + 48 * s, 0); g.addColorStop(0, 'rgba(210,226,230,0.20)'); g.addColorStop(0.5, 'rgba(180,200,205,0.05)'); g.addColorStop(1, 'rgba(210,226,230,0.16)'); c.fillStyle = g; c.fill();
            c.save(); body(0.95); c.clip(); var ly = y - 4 * s, T1 = clamp(turb, 0, 1);
            c.beginPath(); c.moveTo(x - 60 * s, ly + tilt * 60 * s); c.quadraticCurveTo(x, ly + 5 * s * Math.sin(t * 7), x + 60 * s, ly - tilt * 60 * s); c.lineTo(x + 60 * s, y + 60 * s); c.lineTo(x - 60 * s, y + 60 * s); c.closePath();
            var a = Mi.mix([196, 134, 40], [226, 204, 142], T1), dk = Mi.mix([112, 66, 14], [150, 124, 70], T1), al = 0.46 + 0.5 * T1; g = c.createLinearGradient(x - 48 * s, 0, x + 48 * s, 0);
            g.addColorStop(0, 'rgba(' + dk.map(Math.round).join() + ',' + (al + 0.1) + ')'); g.addColorStop(0.32, 'rgba(' + a.map(Math.round).join() + ',' + al + ')'); g.addColorStop(1, 'rgba(' + dk.map(Math.round).join() + ',' + (al + 0.12) + ')'); c.fillStyle = g; c.fill();
            bub.forEach(function (b, i) { if (i / bub.length < T1 * 1.1) Mi.glow(c, x + (b[0] * 2 - 1) * 42 * s + Math.sin(t * 3 + i) * 3 * s, y + 4 * s + b[1] * 40 * s, 7 * s * b[2] + 2, [255, 244, 206], 0.24); });
            c.strokeStyle = 'rgba(255,240,200,0.5)'; c.lineWidth = 1.4 * s; c.beginPath(); c.ellipse(x, ly, 33 * s, 4.6 * s, -tilt, 0, 6.283); c.stroke(); c.fillStyle = 'rgba(255,236,190,' + (0.1 + 0.25 * T1) + ')'; c.fill(); c.restore();
            c.save(); body(1); c.lineWidth = 1.5 * s; c.strokeStyle = 'rgba(226,240,244,0.55)'; c.stroke(); c.clip(); c.lineCap = 'round'; c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineWidth = 3.4 * s; c.beginPath(); c.moveTo(x - 9 * s, y - 72 * s); c.lineTo(x - 9 * s, y - 44 * s); c.quadraticCurveTo(x - 12 * s, y - 26 * s, x - 38 * s, y + 24 * s); c.stroke();
            c.strokeStyle = 'rgba(255,255,255,0.18)'; c.lineWidth = 7 * s; c.beginPath(); c.moveTo(x + 16 * s, y - 26 * s); c.lineTo(x + 37 * s, y + 30 * s); c.stroke(); c.restore();
            c.strokeStyle = 'rgba(236,246,250,0.75)'; c.lineWidth = 3 * s; c.beginPath(); c.ellipse(x, y - 78 * s, 14.5 * s, 3 * s, 0, 0, 6.283); c.stroke();
            c.fillStyle = '#c9ccce'; c.beginPath(); c.roundRect ? c.roundRect(x - 15 * s, y - 92 * s, 30 * s, 17 * s, 4 * s) : c.rect(x - 15 * s, y - 92 * s, 30 * s, 17 * s); g = c.createLinearGradient(x - 15 * s, 0, x + 15 * s, 0); g.addColorStop(0, '#6d7276'); g.addColorStop(0.3, '#f2f4f5'); g.addColorStop(1, '#5c6165'); c.fillStyle = g; c.fill();
        }
        return function (c, W, H, t) {
            now = t; var nar = W < 520, U = H / 340, r = runs ? now - t0 : 1e3; if (reduce) r = 1e3;
            var typed = Math.floor(LEN * seg(r, 0, 2.1)), p = seg(r, 2.3, 6.2);
            if (!runs) p = 1;
            if (key !== W + 'x' + H) { key = W + 'x' + H; room = document.createElement('canvas'); room.width = W * 2; room.height = H * 2; var rc = room.getContext('2d'); rc.scale(2, 2); lab(rc, W, H, nar, U); }
            c.drawImage(room, 0, 0, W, H);
            if (!nar) {   // the person this is about, at the bench
                var typing = runs && r < 2.1, k1 = typing ? Math.sin(t * 22) * 0.014 : 0, k2 = typing ? Math.cos(t * 19) * 0.014 : 0, joy = runs && r > 6.2 && r < 8.4 && !reduce ? 1 : 0;
var js = Math.sin(t * 8); person(c, W * 0.248, H * 1.12, H * 0.98, { light: LAMP, dir: 1, yaw: 0.62, shirt: '#c9952c', coat: '#d9d5ca', pants: '#26303c', glasses: true, seed: 3, shadow: false, look: joy ? 0.5 : 0.10, nod: joy ? 0.08 : -0.04, dip: joy ? 0.02 - Math.abs(js) * 0.015 : 0.002 * Math.sin(t * 1.6), lean: joy ? 0 : 0.10, hands: joy ? [[-0.22, 1.04], [0.24, 1.08]] : [[0.23, 0.545 + k1], [0.25, 0.555 + k2]] });
                c.drawImage(room, 0, room.height * 0.80, room.width, room.height * 0.20, 0, H * 0.80, W, H * 0.20);
            }
            var idle = !runs ? (t % 9) / 9 : p; flask(c, nar ? W * 0.17 : W * 0.10, H * (nar ? 0.70 : 0.76), U * (nar ? 0.92 : 1.15), (od(runs ? p : idle) - 0.05) / 0.78, t);
            // the terminal
            var tx = nar ? W * 0.05 : W * 0.375, ty = nar ? H * 0.185 : H * 0.235, tw = nar ? W * 0.9 : W * 0.275, th = nar ? H * 0.29 : H * 0.47, fs = Math.min(nar ? 11.5 : 14, (tw - 26) / 16.8, th / 10.3);
            bezel(c, tx, ty, tw, th, U, nar ? 0 : H * 0.84); c.fillStyle = '#0c1013'; c.fillRect(tx, ty, tw, th);
            c.fillStyle = 'rgba(255,255,255,0.055)'; c.fillRect(tx, ty + 1, tw, fs * 1.75); [[255, 95, 86], [255, 189, 46], [39, 201, 63]].forEach(function (q, i) { Mi.ball(c, tx + 14 + i * 14, ty + fs * 0.9, 4.6, q); });
            var left = typed; CODE.forEach(function (l, i) {
                var s = l.slice(0, Math.max(0, left)); left -= l.length; var y = ty + fs * (3.15 + i * 1.62); c.font = '500 ' + fs + 'px "JetBrains Mono", ui-monospace, monospace'; c.textAlign = 'left'; var x = tx + 14;
                s.split(/("[^"]*"?|\b(?:library|read\.csv|ggplot|aes|geom_line|scale_y_log10)\b|<-|\d+)/).forEach(function (w) { if (!w) return; c.fillStyle = w[0] === '"' ? '#8fd08a' : /^(library|read|ggplot$|aes|geom|scale)/.test(w) ? '#f4c430' : w === '<-' || /^\d/.test(w) ? '#ff8f7a' : '#d9dfe0'; c.fillText(w, x, y); x += c.measureText(w).width; });
                if (left <= 0 && left + l.length > 0 && Math.sin(t * 8) > -0.3 && p === 0) { c.fillStyle = '#f4c430'; c.fillRect(x + 2, y - fs * 0.82, fs * 0.5, fs); }
            });
            buddy(c, tx + tw - 34 * U, ty - 8 * U, (nar ? 44 : 62) * U, t, { rate: runs && p < 1 && r < 6.3 ? 7 : 2.4, v: 1 });
            // the plot, on a lit screen
            var gx = nar ? W * 0.44 : W * 0.728, gy = nar ? H * 0.58 : H * 0.265, gw = nar ? W * 0.48 : W * 0.228, gh = nar ? H * 0.27 : H * 0.345;
            if (nar) bezel(c, gx - 22, gy - 12, gw + 32, gh + 36, U, 0); else bezel(c, W * 0.69, ty, W * 0.28, th, U, H * 0.84); c.fillStyle = '#0c1013'; if (nar) c.fillRect(gx - 22, gy - 12, gw + 32, gh + 36); else c.fillRect(W * 0.69, ty, W * 0.28, th);
            c.strokeStyle = 'rgba(255,255,255,0.07)'; c.lineWidth = 1; for (var i = 1; i < 5; i++) { c.beginPath(); c.moveTo(gx, gy + gh * i / 5); c.lineTo(gx + gw, gy + gh * i / 5); c.moveTo(gx + gw * i / 5, gy); c.lineTo(gx + gw * i / 5, gy + gh); c.stroke(); }
            c.strokeStyle = 'rgba(240,236,220,0.6)'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(gx, gy); c.lineTo(gx, gy + gh); c.lineTo(gx + gw, gy + gh); c.stroke();
            function X(x) { return gx + 4 + x * (gw - 8); } function Y(v) { return gy + gh - (Math.log(v / 0.035) / Math.log(1.25 / 0.035)) * gh; }
            var end = r < 2.3 && runs ? 0 : p; if (end > 0) {
                c.beginPath(); for (i = 0; i <= 160; i++) { var x = i / 160 * end; i ? c.lineTo(X(x), Y(od(x))) : c.moveTo(X(x), Y(od(x))); }
                c.lineJoin = 'round'; c.lineWidth = 7; c.strokeStyle = 'rgba(244,196,48,0.18)'; c.stroke(); c.lineWidth = 2.6; c.strokeStyle = '#f4c430'; c.stroke(); c.lineTo(X(end), gy + gh); c.lineTo(X(0), gy + gh); c.closePath(); var ar = c.createLinearGradient(0, gy, 0, gy + gh); ar.addColorStop(0, 'rgba(244,196,48,0.26)'); ar.addColorStop(1, 'rgba(244,196,48,0)'); c.fillStyle = ar; c.fill();
                var pk = 0.585; if (end > pk) { Mi.glow(c, X(pk), Y(od(pk)), 20, [255, 120, 90], 0.7); Mi.ball(c, X(pk), Y(od(pk)), 5, [255, 106, 84]); text(c, 'lysis', X(pk) + 11, Y(od(pk)) - 6, nar ? 10 : 12, '#ff9b84'); }
                var hd = runs ? end : idle; Mi.glow(c, X(hd), Y(od(hd)), 18, GOLD, 0.8); Mi.ball(c, X(hd), Y(od(hd)), 4.4, [255, 226, 140]);
            }
            text(c, 'time after infection →', gx + gw / 2, gy + gh + (nar ? 16 : 20), nar ? 9 : 11, 'rgba(240,236,220,0.6)', 'center');
            c.save(); c.translate(gx - 9, gy + gh / 2); c.rotate(-Math.PI / 2); text(c, 'OD (log)', 0, 0, nar ? 9 : 11, 'rgba(240,236,220,0.6)', 'center'); c.restore();
            if (nar) { text(c, 'CLOUDY = CELLS', W * 0.17, H * 0.92, 8, '#ffe7b0', 'center'); text(c, 'CLEAR = BURST', W * 0.17, H * 0.97, 8, '#ffe7b0', 'center'); } else text(c, 'CLOUDY = CELLS   CLEAR = BURST', W * 0.115, H * 0.965, 10, '#ffe7b0', 'center');
        };
    }

    /* ================= wiring ================= */
    var KINDS = { lin: Lin, curve: Curve }, OVER = { voyage: voyage, coast: crew, drum: lecture, texas: arrival, kente: serwaa, flag: party, road: trotro };
    var list = [], raf = 0, last = 0;
    function setup(fig) {
        var name = fig.getAttribute('data-scene'), svg = fig.querySelector('.scene-still') || fig.querySelector('svg');
        if (!svg || (!KINDS[name] && !gl) || (!Mi && (KINDS[name] || OVER[name]))) return;
        var cv = document.createElement('canvas'); cv.className = 'scene-canvas'; cv.setAttribute('aria-hidden', 'true');
        var reel = name.split(' '); if (reel.length > 1) name = reel[0];
        var it = { reel: reel, name: name, fig: fig, cv: cv, on: false, scale: reduce ? 1.6 : 1, slow: 33, still: false, t: (name.length * 3.7) % 9 + 4, seen: false };
        var api = { canvas: cv, redraw: function () { if (reduce || !it.on) draw(it); } };
        // the picture takes over only once its first frame has worked
        it.show = function () { svg.style.display = 'none'; svg.parentNode.insertBefore(cv, svg); it.shown = true; };
        if (OVER[name] && !/kente|voyage/.test(name) && reel.length < 2) { cv.style.cursor = 'pointer'; cv.addEventListener('click', function () { if (!reduce) { it.leap = it.t; cue('leap'); } }); }
        if (KINDS[name]) it.paint = KINDS[name](fig, api);
        list.push(it);
        new IntersectionObserver(function (es) {
            it.on = es[es.length - 1].isIntersecting;
            if (it.on && !it.seen) { it.seen = true; if (!it.shown) it.show(); if (!draw(it)) { cv.remove(); svg.style.display = ''; it.still = true; } }
            if (it.on) kick();
        }, { rootMargin: '120px 0px' }).observe(fig);
        fig.scene = { at: function (t) { it.t = t; return draw(it); } };   // for tests: any instant on demand
    }
    function cue(w) { if (window.JourneySound) window.JourneySound.hit(w); }
    // what the soundtrack follows: the picture nearest the middle of the screen
    window.JourneyScenes = { active: function () {
        var mid = window.innerHeight / 2, best = null, bd = 1e9;
        [].forEach.call(document.querySelectorAll('[data-scene], .scene[data-fig]'), function (f) { var b = f.getBoundingClientRect(), d = Math.max(b.top - mid, mid - b.bottom, 0); if (d < bd) { bd = d; best = f; } });
        var n = best && best.getAttribute('data-scene') || 'lin', it = list.filter(function (q) { return q.fig === best; })[0];
        return { name: n, t: it ? it.t : performance.now() / 1000 };
    } };
    function draw(it) {
        var cut = 0; if (it.reel.length > 1) { var sl = it.t / 6.5, wh = sl % 1; it.name = it.reel[Math.floor(sl) % it.reel.length]; cut = Math.max(1 - wh * 11, 1 - (1 - wh) * 11, 0); }
        var cv = it.cv, W = cv.clientWidth, H = cv.clientHeight; if (!W || !H) return true;
        var dpr = Math.min(it.paint || OVER[it.name] ? 2 : 1.5, window.devicePixelRatio || 1), w = Math.round(W * dpr), h = Math.round(H * dpr);
        if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
        var c = cv.getContext('2d');
        if (it.paint && window.Human) Human.q = 1; if (it.paint) { c.setTransform(dpr, 0, 0, dpr, 0, 0); c.imageSmoothingQuality = 'high'; it.paint(c, W, H, it.t); return true; }
        var k = Math.min(it.scale, 2000 / w); c.imageSmoothingQuality = 'high';
        if (!shade(it.name, Math.max(2, Math.round(w * k)), Math.max(2, Math.round(h * k)), it.t)) return false;
        c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(glc, 0, 0, w, h);
        if (OVER[it.name]) { c.setTransform(dpr, 0, 0, dpr, 0, 0); c.imageSmoothingQuality = 'high'; if (window.Human) Human.q = clamp(it.scale, 0.45, 1); LEAP = it.leap == null ? -9 : it.leap; OVER[it.name](c, W, H, it.t); LEAP = -9; }
        if (cut) { c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = 'rgba(8,5,3,' + cut.toFixed(3) + ')'; c.fillRect(0, 0, w, h); }
        return true;
    }
    function tick(now) {
        raf = 0; if (document.hidden) return;
        var live = list.filter(function (it) { return it.on && !it.still && it.shown; });
        if (!live.length || reduce) return;
        raf = requestAnimationFrame(tick);
        var dt = now - last; if (dt < 30) return;                    // about 30 frames a second is plenty for weather
        last = now; var gap = Math.min(dt, 250) / 1000;
        live.forEach(function (it) {
            it.t += Math.min(gap, 0.1);
            // with sound on, the drummers keep the music's time
            if (window.JourneySound && window.JourneySound.on && (it.name === 'drum' || it.name === 'flag')) { var off = ((window.JourneySound.time() - it.t) % 2.4 + 3.6) % 2.4 - 1.2; it.t += Math.abs(off) > 0.08 ? off : off * 0.2; }
            draw(it);
            if (it.paint) return;
            // a device that cannot keep up gets fewer pixels, and at the bottom a still picture
            // (the first moments, while shaders are still being prepared, say nothing about the device)
            it.born = it.born || now; if (now - it.born < 1800) return;
            it.slow = it.slow * 0.9 + Math.min(dt, 300) * 0.1; it.n = (it.n || 0) + 1;
            if (!it.tried && it.n > 24 && it.slow < 38) { it.tried = true; it.scale = 1.5; it.n = 0; }
            else if (it.n > 8 && it.slow > 55) { it.n = 0; it.tried = true; if (it.scale > 1) it.scale = 1; else if (it.scale > 0.4) it.scale = Math.max(0.36, it.scale * clamp(Math.sqrt(38 / it.slow), 0.5, 0.85)); else if ((it.low = (it.low || 0) + 1) > 3 && it.slow > 110) { it.still = true; it.scale = 0.75; draw(it); } it.slow = 33; }
        });
    }
    function kick() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } }
    document.addEventListener('visibilitychange', function () { if (!document.hidden) kick(); });
    window.addEventListener('resize', function () { list.forEach(function (it) { if (it.shown) draw(it); }); });
    [].forEach.call(document.querySelectorAll('[data-scene]'), setup);
    if (gl) (window.requestIdleCallback || setTimeout)(function () { if (window.Human) Human.warm(); Object.keys(S).forEach(build); if (window.Human) setTimeout(Human.ready, 300); });
})();
