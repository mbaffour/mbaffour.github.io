/* human.js — people for the journey scenes, modelled and lit per pixel.
 *
 * Human.draw(ctx, x, y, s, pose) puts one person on a 2D canvas, feet at (x, y),
 * s pixels tall. The body is a distance field (adult proportions, two-bone arms
 * and legs solved from where the hands and feet should be), ray-marched in its
 * own small WebGL canvas with soft shadow, occlusion and cloth folds, then
 * copied across. No models, textures or library. Returns where the hands ended
 * up, or null when WebGL is missing. */
(function () {
    'use strict';
    var W = 760, H = 920, BOX = { x0: -0.56, x1: 0.56, y0: -0.05, y1: 1.30 };
    var FS = [
'precision highp float;',
'uniform vec2 R; uniform float S,YAW,HY,HP,SEED; uniform vec3 J[17]; uniform vec3 LD,LC,AM,RC,SK,TOP,INN,BOT,SHO,EXT; uniform float COAT,GLS,WRAP,KEN,FEM,PACK,SHORT,SKRT,BUN,GRIP;',
'float hs(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }',
'float n3(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(hs(i),hs(i+vec3(1,0,0)),f.x),mix(hs(i+vec3(0,1,0)),hs(i+vec3(1,1,0)),f.x),f.y),mix(mix(hs(i+vec3(0,0,1)),hs(i+vec3(1,0,1)),f.x),mix(hs(i+vec3(0,1,1)),hs(i+vec3(1,1,1)),f.x),f.y),f.z); }',
'float st(float a,float b,float x){ x=clamp((x-a)/(b-a),0.,1.); return x*x*(3.-2.*x); }',
'float smin(float a,float b,float k){ float h=clamp(.5+.5*(b-a)/k,0.,1.); return mix(b,a,h)-k*h*(1.-h); }',
'float cap(vec3 p,vec3 a,vec3 b,float r,float q){ vec3 u=p-a,v=b-a; float h=clamp(dot(u,v)/max(dot(v,v),1e-6),0.,1.); return length(u-v*h)-mix(r,q,h); }',
'float ell(vec3 p,vec3 r){ float a=length(p/r),b=length(p/(r*r)); return a*(a-1.)/max(b,1e-4); }',
'vec3 hd(vec3 p){ p-=J[2]; float c=cos(HY),s=sin(HY); p.xz=vec2(c*p.x+s*p.z,-s*p.x+c*p.z); c=cos(HP); s=sin(HP); p.xy=vec2(c*p.x+s*p.y,-s*p.x+c*p.y); return p; }',
'float M; vec3 HQ;',
/* the head: skull, jaw, nose, lips, lids, eyes, ears, hair or a tied cloth */
'float head(vec3 q){ HQ=q; vec3 m=vec3(q.xy,abs(q.z)); float d=ell(q-vec3(-.007,.019,0),vec3(.0555,.0510,.0425)); d=smin(d,ell(q-vec3(.013,-.024,0),vec3(.0355,.0385,.0325-.002*FEM)),.026); d=smin(d,length(m-vec3(.030,-.012,.0215))-.0125,.018); d=smin(d,length(q-vec3(.036,-.0525,0))-.0088+.002*FEM,.018);',
' d=smin(d,cap(m,vec3(.0465,.0165,.006),vec3(.0360,.0170,.0290),.0050-.0016*FEM,.0035),.010); d=-smin(-d,length(m-vec3(.0590,.0040,.0190))-.0135,.009);',
' d=smin(d,cap(q,vec3(.0470,.0110,0),vec3(.0605,-.0130,0),.0040,.0078),.007); d=smin(d,length(m-vec3(.0530,-.0150,.0082))-.0056,.005);',
' float lp=min(ell(q-vec3(.0480,-.0296,0),vec3(.0072,.0040,.0150)),ell(q-vec3(.0470,-.0366,0),vec3(.0074,.0048,.0128))); d=smin(d,lp,.0035);',
' d=smin(d,ell(m-vec3(-.006,.000,.0440),vec3(.0115,.0175,.0055)),.004); M=1.;',
' vec3 ec=m-vec3(.0385,.0040,.0185); float lid=max(length(ec)-.0126,min(.0042-ec.y+ec.x*.12,ec.y+.0056)); d=min(d,lid); float ey=length(ec)-.0114; if(ey<d){ d=ey; M=2.; }',
' if(WRAP<.5){ float ln=mix(-.026,.0405,st(-.028,.026,q.x))-.10*m.z*st(.0,.03,q.x)+.0016*n3(q*220.); float h=max(ell(q-vec3(-.010,.0215,0),vec3(.0605,.0565,.0475)),(ln-q.y)*.75)-.0014*n3(q*420.); if(BUN>.5) h=min(h,length(q-vec3(-.050,.062,0))-.026-.002*n3(q*300.)); if(h<d){ d=h; M=3.; } }',
' else { vec3 w=q-vec3(-.016,.046,0); w.xy=mat2(.94,.34,-.34,.94)*w.xy; float fo=.0030*sin(w.y*190.+w.z*46.+w.x*30.); float h=smin(ell(w,vec3(.069,.049,.057)),ell(w-vec3(-.026,.034,.008),vec3(.044,.036,.046)),.02)-fo; h=max(h,(.0215-q.y+.14*max(-q.x,0.)*-1.)*.8); h=min(h,max(ell(w-vec3(-.066,.012,.010),vec3(.030,.022,.024)),-1.)-fo); if(h<d){ d=h*.8; M=4.; } vec3 er=m-vec3(-.004,-.0250,.0470); float rg=length(vec2(length(er.xy)-.0085,er.z))-.0014; if(rg<d){ d=rg; M=9.; } }',
' if(GLS>.5){ vec3 g=m-vec3(.0535,.0035,.0195); g.x+=.16*g.z; float rr=max(abs(g.y)*1.12,abs(g.z)*.95); rr=mix(length(g.yz),rr,.45); float f=length(vec2(rr-.0145,g.x))-.0014; f=min(f,cap(m,vec3(.0545,.0065,0.),vec3(.0540,.0062,.0060),.0013,.0013)); f=min(f,cap(m,vec3(.0480,.0070,.0350),vec3(-.0070,.0070,.0470),.0014,.0014)); if(f<d){ d=f; M=5.; } } return d; }',
'float hand(vec3 p,vec3 e,vec3 h){ vec3 v=normalize(h-e); vec3 pl=h+v*.026; float d=cap(p,h-v*.004,pl,.0135,.0165); vec3 u=normalize(cross(v,vec3(.2,.1,1.))); vec3 w=cross(u,v); if(GRIP>.5) return smin(d,length(p-pl-v*.006+u*.008)-.0175,.012);',
' for(int i=0;i<4;i++){ float k=float(i)-1.5; vec3 a=pl+w*k*.0088+v*.004; d=smin(d,cap(p,a,a+v*(.040-.004*abs(k-.3))+u*-.004+w*k*.004,.0062,.0046),.005); } return smin(d,cap(p,h+w*.012+v*.006,h+w*.030+v*.030,.0072,.0052),.008); }',
'float body(vec3 p){ float d,k; float m=6.; vec3 P=J[0],C=J[1];',
' /* trunk: an oval section that changes from hip to shoulder */',
' float y=clamp((p.y-P.y)/(C.y-P.y),-.30,1.10); vec3 a=mix(P,C,y); vec3 t=p-a; float ww=mix(mix(.080+.006*FEM,.073-.010*FEM,st(-.1,.38,y)),.098-.008*FEM,st(.38,.84,y)); float dd=mix(mix(.066,.056-.004*FEM,st(-.1,.35,y)),.069,st(.35,.75,y)); ww+=.014*st(.20,-.18,y); dd+=.016*st(.20,-.18,y); ww*=1.-.55*st(.86,1.12,y); dd*=1.-.40*st(.86,1.12,y); t.x-=FEM*.014*st(.45,.68,y)*st(.95,.72,y); float loose=.005+.007*COAT; vec2 q=t.xz/vec2(dd+loose,ww+loose); float tr=(length(q)-1.)*min(dd,ww)*.92; float lowY=P.y-(COAT>.5?.20:SKRT>.5?.02:.055); ',
' if(COAT>.5){ float s=st(P.y+.02,P.y-.20,p.y); vec2 z=(p.xz-P.xz-vec2((J[10].x+J[13].x-2.*P.x)*.22*s,0.))/vec2(.084+.040*s,.092+.030*s); float sk=(length(z)-1.)*.070; tr=p.y<P.y+.04?mix(sk,tr,st(P.y-.02,P.y+.04,p.y)):tr; }',
' tr=max(tr,lowY-p.y); tr=max(tr,p.y-C.y-.022); tr=smin(tr,cap(p,J[3],J[6],.0350+loose*.4,.0350+loose*.4),.036); d=tr; m=6.;',
' /* sleeves */ float r0=.0345+loose*.6,r1=.0270+loose*.7; for(int i=0;i<2;i++){ vec3 s=i==0?J[3]:J[6],e=i==0?J[4]:J[7],h=i==0?J[5]:J[8]; vec3 es=SHORT>.5?mix(s,e,.82):e; float sl=cap(p,s,es,r0,SHORT>.5?.0345:r1+.002); if(SHORT<.5) sl=smin(sl,cap(p,e,mix(e,h,.93),r1+.001,.0215+loose*.5),.010); k=smin(d,sl,.016); if(sl<d) m=6.; d=k; float fa=SHORT>.5?smin(cap(p,s,e,.027,.0225),cap(p,e,h,.0235,.0145),.012):9.; fa=smin(fa,hand(p,e,h),.010); if(fa<d){ d=fa; m=1.; HQ=vec3(9.); } }',
' /* legs, skirt, shoes: skipped where they cannot be nearest */ if(p.y-P.y-.075<d){ for(int i=0;i<2;i++){ vec3 h=i==0?J[9]:J[12],n=i==0?J[10]:J[13],f=i==0?J[11]:J[14],o=i==0?J[15]:J[16]; float ba=SKRT; float lg=ba>.5?smin(cap(p,h,n,.050,.036),cap(p,n,f,.036,.019),.02):smin(cap(p,h,n,.0540,.0425),cap(p,n,f+vec3(0,.012,0),.0415,.0335),.024); lg=max(lg,p.y-P.y+(COAT>.5?.150:SKRT>.5?.150:.050)); if(lg<d){ d=lg; m=ba>.5?1.:7.; HQ=vec3(9.); } vec3 u=normalize(o-f); float so=smin(cap(p,f+vec3(-.012,-.020,0),o,.0235,.0195),cap(p,f+vec3(0,.004,0),f+vec3(-.004,-.018,0),.0240,.0250),.014); so=max(so,-(p.y-min(f.y,o.y)+.0400)); if(so<d){ d=so; m=8.; } }',
' if(SKRT>.5){ float s=clamp((P.y+.03-p.y)/.24,0.,1.); vec2 z=p.xz-P.xz-vec2((J[10].x+J[13].x-2.*P.x)*.30*s,0.); float an=atan(z.y,z.x); float sk=(length(z/vec2(.066+.070*s,.082+.062*s))-1.)*.075+.006*s*sin(an*11.+p.y*9.); sk=max(sk,max(P.y-.215-p.y,p.y-P.y-.035)); if(sk<d){ d=sk*.8; m=7.; } } }',
' float nk=smin(cap(p,C+vec3(-.004,.000,0),J[2]+vec3(-.016,-.030,0),.0310-.004*FEM,.0265-.003*FEM),cap(p,C+vec3(-.010,-.004,-.05),C+vec3(-.010,-.004,.05),.022,.022),.03); if(nk<d){ d=nk; m=1.; HQ=vec3(9.); }',
' if(PACK>.5){ vec3 b=p-mix(P,C,.60)-vec3(-.108,0,0); float bg=ell(b,vec3(.062,.128,.088)); bg=smin(bg,ell(b-vec3(-.030,-.045,0),vec3(.045,.058,.066)),.012); if(bg<d){ d=bg; m=10.; } }',
' M=m; return d; }',
'float map(vec3 p){ float d=body(p),m=M; vec3 sv=HQ; vec3 q=hd(p); float l=length(q); if(l>.17) { if(l-.12<d) d=min(d,l-.12+.0); M=m; return d; } float h=head(q); if(h<d){ return h; } M=m; HQ=sv; return smin(d,h,.0001); }',
'vec3 nrm(vec3 p,float e){ vec2 k=vec2(1.,-1.); return normalize(k.xyy*map(p+k.xyy*e)+k.yyx*map(p+k.yyx*e)+k.yxy*map(p+k.yxy*e)+k.xxx*map(p+k.xxx*e)); }',
'vec3 ken(vec2 u){ vec2 f=fract(u); float b=mod(floor(u.y)+floor(u.x)*1.,2.); vec3 go=vec3(.80,.46,.04),gr=vec3(.02,.22,.08),re=vec3(.46,.02,.03),bk=vec3(.02); if(b<1.){ float s=abs(f.x-.5); return s<.07?re:s<.17?go:s<.25?bk:s<.40?go:gr; } float d=abs(f.x-.5)+abs(f.y-.5); float q=fract(d*3.4); return q<.36?go:q<.6?re:q<.8?bk:gr; }',
'float sg(vec2 p,vec3 a,vec3 b,float r){ float c=cos(YAW),n=sin(YAW); vec2 A=vec2(a.x*c-a.z*n,a.y),B=vec2(b.x*c-b.z*n,b.y)-A; p-=A; return length(p-B*clamp(dot(p,B)/max(dot(B,B),1e-6),0.,1.))-r; }',
'bool near(vec2 s){ if(sg(s,J[0],J[1],.16)<0.||sg(s,J[1],J[2],.15)<0.||sg(s,J[2],J[2]+vec3(-.03,.05,0),.13)<0.) return true; if(SKRT+COAT>.5&&sg(s,J[0],J[0]-vec3(0,.2,0),.23)<0.) return true; if(PACK>.5&&sg(s,mix(J[0],J[1],.3)-vec3(.11,0,0),mix(J[0],J[1],.9)-vec3(.11,0,0),.17)<0.) return true; for(int i=0;i<2;i++){ vec3 a=i==0?J[3]:J[6],e=i==0?J[4]:J[7],h=i==0?J[5]:J[8]; if(sg(s,a,e,.075)<0.||sg(s,e,h+normalize(h-e)*.05,.07)<0.) return true; a=i==0?J[9]:J[12]; e=i==0?J[10]:J[13]; h=i==0?J[11]:J[14]; vec3 o=i==0?J[15]:J[16]; if(sg(s,a,e,.09)<0.||sg(s,e,h,.075)<0.||sg(s,h,o,.065)<0.) return true; } return false; }',
'void main(){ vec2 s=vec2(',BOX.x0.toFixed(3),',',BOX.y0.toFixed(3),')+gl_FragCoord.xy/S; if(!near(s)){ gl_FragColor=vec4(0); return; } float cy=cos(YAW),sy=sin(YAW); vec3 ro=vec3(s.x*cy+1.4*sy,s.y,-s.x*sy+1.4*cy),rd=vec3(-sy,-.0,-cy); float px=1./S;',
' float t=.90,md=9.,mt=.90; bool hit=false; for(int i=0;i<56;i++){ float d=map(ro+rd*t); if(d<md){ md=d; mt=t; } if(d<px*.30){ hit=true; break; } t+=max(d*.86,px*.3); if(t>1.95) break; } float al=hit?1.:clamp(1.-md/(px*1.1),0.,1.); if(al<=0.){ gl_FragColor=vec4(0); return; } if(!hit) t=mt;',
' vec3 p=ro+rd*t; float d0=map(p); float m=M; vec3 hq=HQ; vec3 n=nrm(p,max(px*.7,.0011)); vec3 v=-rd; vec3 L=LD; vec3 al0=vec3(.5); float gl=18.,sp=.06,ss=0.;',
' vec3 P=J[0],C=J[1]; float ty=(p.y-P.y)/(C.y-P.y);',
' if(m<1.5){ al0=SK; ss=1.; sp=.20; gl=22.; if(hq.x<1.){ vec3 a=vec3(hq.xy,abs(hq.z)); float lip=st(1.25,.85,length((a-vec3(.050,-.0332,0))*vec3(20.,118.,62.))); al0=mix(al0,al0*vec3(.98,.56,.52),lip*.85); al0*=1.-.62*st(.0016,.0002,abs(hq.y+.0332+.10*a.z*a.z*20.*-.1))*st(.017,.013,a.z)*step(.03,hq.x); al0*=1.+.10*st(.02,.0,length(a-vec3(.036,-.012,.024)))*vec3(1.6,.6,.4);',
'   float bw=length((a-vec3(.046,.0190+.0035*st(.006,.018,a.z)-.004*st(.018,.032,a.z),.0190))*vec3(18.,240.,68.)); al0=mix(al0,vec3(.018,.012,.010),st(1.25,.75,bw)*.88); al0*=1.-.34*st(.019,.008,length(a.yz-vec2(.0045,.0190)))*step(.02,hq.x); if(FEM<.5) al0*=1.-.16*st(-.012,-.040,hq.y)*st(-.02,.02,hq.x)*(.7+.5*n3(hq*500.)); } al0*=.93+.14*n3(p*70.); }',
' else if(m<2.5){ vec3 a=vec3(hq.xy,abs(hq.z))-vec3(.0385,.0040,.0185); float ir=length(vec2(a.y+.0003,hq.z-sign(hq.z)*.0185-.0012)); al0=vec3(.62,.57,.53); al0=mix(al0,vec3(.055,.026,.014),st(.0060,.0050,ir)); al0=mix(al0,vec3(.004),st(.0028,.0021,ir)); al0*=mix(.42,1.,st(.0050,-.0010,a.y)); sp=.9; gl=140.; }',
' else if(m<3.5){ float c=n3(hq*260.); al0=vec3(.020,.014,.012)*(.6+c); n=normalize(n+.75*(vec3(n3(hq*330.),n3(hq*330.+7.),n3(hq*330.+19.))-.5)); sp=.10; gl=12.; }',
' else if(m<4.5){ vec3 w=hq; float a=atan(w.z,w.x); al0=KEN>.5?ken(vec2(a*3.2+w.y*18.,w.y*34.+w.x*14.)):EXT; al0=mix(EXT,ken(vec2(a*1.6,w.y*20.+w.x*8.)),.72); sp=.10; }',
' else if(m<5.5){ al0=vec3(.012); sp=1.1; gl=70.; }',
' else if(m<6.5){ al0=TOP; vec3 r=p-mix(P,C,clamp(ty,0.,1.)); if(KEN>.5) al0=ken(vec2(atan(r.z,r.x)*1.9,p.y*10.5)); float v0=st(.0,.05,r.x); if(COAT>.5){ float op=.010+.040*st(.55,1.05,ty); if(v0>.5&&abs(r.z)<op&&ty>.52) al0=INN; float ed=abs(abs(r.z)-op); al0*=1.-.50*v0*st(.0032,.0008,ty>.52?ed:abs(r.z-.008)); if(v0>.5&&ty>.30&&ty<.46&&r.z>.030&&r.z<.072) al0*=.86+.14*st(.0,.003,abs(ty-.44)*.31); if(v0>.5&&abs(r.z+.004)<.0045&&ty<.52) al0*=1.-.5*st(.0040,.0025,length(vec2(r.z+.004,fract(p.y*17.)/17.-.03))); }',
'   if(PACK>.5){ float sp1=abs(abs(p.z-C.z)-.060); if(ty>.40&&min(min(cap(p,mix(J[3],J[4],.3),J[4],0.,0.),cap(p,J[4],J[5],0.,0.)),min(cap(p,mix(J[6],J[7],.3),J[7],0.,0.),cap(p,J[7],J[8],0.,0.)))>.047) al0=mix(al0,EXT*.8,st(.0125,.0105,sp1)); } vec3 f=vec3(n3(p*vec3(34.,13.,34.)+SEED),n3(p*vec3(34.,13.,34.)+SEED+9.),n3(p*vec3(34.,13.,34.)+SEED+21.))-.5; vec3 g=vec3(n3(p*vec3(15.,58.,15.)+SEED),n3(p*vec3(15.,58.,15.)+5.),n3(p*vec3(15.,58.,15.)+31.))-.5; float jt=max(st(.085,.02,length(p-J[4])),max(st(.085,.02,length(p-J[7])),max(st(.10,.03,length(p-J[3])),st(.10,.03,length(p-J[6]))))); jt=max(jt,st(.38,.05,ty)*(COAT>.5?.10:.8)); n=normalize(n+f*(COAT>.5?.38:.55)+g*(.25+.95*jt)*(COAT>.5?.6:1.)); sp=.05; al0*=.93+.10*n3(p*340.); }',
' else if(m<7.5){ al0=BOT; vec3 g=vec3(n3(p*vec3(22.,46.,22.)+SEED),n3(p*vec3(22.,46.,22.)+5.),n3(p*vec3(22.,46.,22.)+31.))-.5; float jt=max(st(.10,.02,length(p-J[10])),st(.10,.02,length(p-J[13]))); jt=max(jt,max(st(.09,.03,length(p-J[11])),st(.09,.03,length(p-J[14])))); if(SKRT>.5){ jt=.25; if(p.y<P.y-.170&&p.y>P.y-.195) al0=vec3(.80,.46,.04); al0=mix(al0,ken(vec2(atan(p.z-P.z,p.x-P.x)*1.9,p.y*10.)),.55); } n=normalize(n+g*(.35+.9*jt)); al0*=.90+.16*n3(p*300.); }',
' else if(m<8.5){ al0=SHO; if(p.y<min(J[11].y,J[14].y)-.034) al0=vec3(.10); sp=.30; gl=30.; } else if(m<9.5){ al0=vec3(.80,.52,.14); sp=1.6; gl=50.; } else { al0=EXT*(.85+.25*n3(p*vec3(9.,60.,9.))); al0*=1.-.5*st(.0040,.001,abs(p.y-mix(P.y,C.y,.52))); n=normalize(n+(vec3(n3(p*28.),n3(p*28.+3.),n3(p*28.+8.))-.5)*.5); sp=.10; }',
' float o=0.,w=1.; for(int i=1;i<5;i++){ float h=.012*float(i*i); o+=max(h-map(p+n*h),0.)*w; w*=.55; } o=clamp(1.-7.5*o,0.,1.); o=o*o*(3.-2.*o)*.85+.15; float sh=1.,u=.016; for(int i=0;i<9;i++){ float h=map(p+n*.006+L*u); sh=min(sh,11.*h/u); u+=clamp(h,.016,.10); if(sh<.03||u>.5) break; } sh=clamp(sh,0.,1.);',
' float nl=dot(n,L); float df=clamp(nl,0.,1.)*sh; vec3 c=al0*LC*df; if(ss>.5){ float wr=clamp((nl+.38)/1.38,0.,1.); c=al0*LC*mix(df,wr*mix(sh,1.,.30),.42)*vec3(1.,.96,.94)+al0*LC*vec3(.95,.24,.10)*.20*max(wr-df,0.)*mix(sh,1.,.4); }',
' vec3 gb=vec3(.42,.30,.18)*dot(LC,vec3(.16)); c+=al0*o*(AM*(.72+.40*n.y)*1.25+gb*max(-n.y*.7+.25,0.)*.7); vec3 fl=normalize(v+vec3(0.,.35,0.)); c+=al0*o*AM*max(dot(n,fl),0.)*.95; vec3 hv=normalize(L+v); float fr=pow(1.-max(dot(n,v),0.),4.); c+=LC*sp*pow(max(dot(n,hv),0.),gl)*sh*.55+AM*sp*fr*1.6; c+=RC*fr*(.35+.65*clamp(.5+.8*dot(n,normalize(L*vec3(1.,.3,1.)-v*.8)),0.,1.))*o*(.25+al0*1.6)*.8;',
' c*=.80; c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14); c=pow(clamp(c,0.,1.),vec3(.4545)); c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,1.10); gl_FragColor=vec4(clamp(c,0.,1.)*al,al); }'
    ].join('\n').replace('vec2(\n', 'vec2(').replace('\n,\n', ',');
    var NAMES = 'R S YAW HY HP SEED J LD LC AM RC SK TOP INN BOT SHO EXT COAT GLS WRAP KEN FEM PACK SHORT SKRT BUN GRIP'.split(' ');
    var cv, gl, U, ready = 0, prog, shs;
    function start() {   // compile without waiting for the result
        if (ready) return; ready = 1; cv = document.createElement('canvas'); cv.width = W; cv.height = H;
        try { gl = cv.getContext('webgl', { antialias: false, alpha: true, premultipliedAlpha: true }); } catch (e) {}
        if (!gl) { ready = -1; return; }
        cv.addEventListener('webglcontextlost', function () { ready = -1; });
        prog = gl.createProgram(); shs = [[gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'], [gl.FRAGMENT_SHADER, FS]].map(function (q) { var s = gl.createShader(q[0]); gl.shaderSource(s, q[1]); gl.compileShader(s); gl.attachShader(prog, s); return s; });
        gl.bindAttribLocation(prog, 0, 'a'); gl.linkProgram(prog);
    }
    function ok() {
        start(); if (ready === 1) {
            if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { if (window.console) console.warn('human: ' + gl.getShaderInfoLog(shs[1])); ready = -1; return false; }
            gl.useProgram(prog); U = {}; NAMES.forEach(function (n) { U[n] = gl.getUniformLocation(prog, n === 'J' ? 'J[0]' : n); });
            gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); ready = 2;
        }
        return ready === 2;
    }
    function lin(h) { var n = parseInt(h.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255].map(function (v) { return Math.pow(v / 255, 2.2); }); }
    function unit(v) { var l = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
    // two bones from a to b, bending towards `pole`; returns [joint, end]
    function ik(a, b, l1, l2, pole) {
        var d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.sqrt(d[0] * d[0] + d[1] * d[1] + d[2] * d[2]) || 1e-4, u = [d[0] / L, d[1] / L, d[2] / L], D = Math.min(L, (l1 + l2) * 0.985); D = Math.max(D, Math.abs(l1 - l2) + 0.02);
        var k = (l1 * l1 - l2 * l2 + D * D) / (2 * D), h = Math.sqrt(Math.max(0, l1 * l1 - k * k)), dt = pole[0] * u[0] + pole[1] * u[1] + pole[2] * u[2], p = unit([pole[0] - dt * u[0], pole[1] - dt * u[1], pole[2] - dt * u[2]]);
        return [[a[0] + u[0] * k + p[0] * h, a[1] + u[1] * k + p[1] * h, a[2] + u[2] * k + p[2] * h], [a[0] + u[0] * D, a[1] + u[1] * D, a[2] + u[2] * D]];
    }
    var SKINS = [[0.235, 0.112, 0.062], [0.165, 0.074, 0.041], [0.300, 0.152, 0.088]], cache = {}, count = 0;
    /* pose: dir ±1; yaw (0 profile, 0.6 three-quarter, 1.57 facing us, -1.57 back to us); hands [[x,y],[x,y]] near then far,
       in body heights on screen, y up; gait (radians) or feet [[x,y],[x,y]]; dip lowers the hips; lean tips the chest. */
    function draw(c, x, y, s, o) {
        if (!ok()) return null;
        var d = o.dir || 1, yaw = o.yaw == null ? 0.62 : o.yaw, cy = Math.cos(yaw), sy = Math.sin(yaw), dip = o.dip || 0, lean = o.lean || 0, fem = o.fem ? 1 : 0, i;
        var hipY = 0.522 - dip, sway = o.sway || 0, P = [0, hipY, 0], C = [lean * 0.31, hipY + 0.298 - Math.abs(lean) * 0.03, sway * 0.4], sw = 0.092 - fem * 0.010, tw = o.twist || 0;
        var HD = [C[0] + 0.022 + lean * 0.05, C[1] + 0.112, C[2] + sway * 0.2];
        function un(h, z) { return Math.abs(cy) < 0.25 ? [h[2] == null ? 0.05 : h[2], h[1], z > 0 ? -h[0] * (sy > 0 ? 1 : -1) : -h[0] * (sy > 0 ? 1 : -1)] : [(h[0] + z * sy) / cy, h[1], z]; }
        var hz = o.handz == null ? 0.075 : o.handz, Sr = [C[0] - tw * 0.05, C[1] - 0.010, sw], Sl = [C[0] + tw * 0.05, C[1] - 0.010, -sw];
        var pr = o.elbows || [[-0.55, -0.75, 0.45], [-0.55, -0.75, -0.45]], Ar = ik(Sr, un(o.hands[0], hz), 0.168, 0.150, pr[0]), Al = ik(Sl, un(o.hands[1], -hz), 0.168, 0.150, pr[1]);
        var feet = [];
        for (i = 0; i < 2; i++) {
            var z = i ? -0.044 : 0.044, fx, fy = 0.042, toe = [0.080, -0.022];
            if (o.gait != null) {   // stance: the foot stays put and the body passes over it; swing: heel up, knee through, heel down
                var ph = ((o.gait / 6.2832 + i * 0.5) % 1 + 1) % 1;
                if (ph < 0.6) { var q = ph / 0.6; fx = 0.165 - 0.33 * q; if (q < 0.18) toe = [0.080, -0.022 + 0.030 * (1 - q / 0.18)]; if (q > 0.68) { var e = (q - 0.68) / 0.32; fy += 0.040 * e; toe = [0.080 - 0.018 * e, -0.022 - 0.040 * e]; } }
                else { var r = (ph - 0.6) / 0.4, m = r * r * (3 - 2 * r); fx = -0.165 + 0.33 * m; fy += 0.040 * (1 - r) + 0.050 * Math.sin(r * 3.1416); toe = [0.070, -0.060 + 0.070 * m]; }
                if (i === 0) hipY = P[1] = 0.505 + 0.010 * Math.cos(o.gait * 2 + 2.4);
            } else { var f = (o.feet || [[0.05, 0], [-0.06, 0]])[i]; fx = f[0]; fy += f[1]; if (f[1] > 0.02) toe = [0.070, -0.045]; }
            var hip = [P[0], P[1] - 0.010, z * 1.05], K = ik(hip, [fx, fy, z], 0.245, 0.232, [1, 0.12, i ? -0.10 : 0.10]); feet.push(hip, K[0], K[1], [K[1][0] + toe[0], K[1][1] + toe[1], z * 1.35]);
        }
        var J = [P, C, HD, Sr, Ar[0], Ar[1], Sl, Al[0], Al[1], feet[0], feet[1], feet[2], feet[4], feet[5], feet[6], feet[3], feet[7]], flat = []; J.forEach(function (j) { flat.push(j[0], j[1], j[2]); });
        function out(p) { return [x + d * (p[0] * cy - p[2] * sy) * s, y - p[1] * s]; }
        var tf = c.getTransform ? c.getTransform() : { a: 1, b: 0 }, zoom = Math.sqrt(tf.a * tf.a + tf.b * tf.b) || 1, S = clamp(s * zoom, 24, 640) * api.q, w = Math.ceil((BOX.x1 - BOX.x0) * S), h = Math.ceil((BOX.y1 - BOX.y0) * S), src = cv, sy0 = H - h;
        var key = o.key ? o.key + '|' + w : null, hit = key && cache[key];
        if (hit) { src = hit; sy0 = 0; }
        else {
            var L = o.light, l = unit([L.d[0] * d, L.d[1], L.d[2]]), lb = [l[0] * cy + l[2] * sy, l[1], -l[0] * sy + l[2] * cy];
            gl.viewport(0, 0, w, h); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, w + 4, h + 4); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
            gl.uniform2f(U.R, w, h); gl.uniform1f(U.S, S); gl.uniform1f(U.YAW, yaw); gl.uniform1f(U.HY, o.look == null ? 0.16 : o.look); gl.uniform1f(U.HP, o.nod || 0); gl.uniform1f(U.SEED, o.seed || 0); gl.uniform3fv(U.J, new Float32Array(flat));
            gl.uniform3fv(U.LD, lb); gl.uniform3fv(U.LC, L.c); gl.uniform3fv(U.AM, L.a); gl.uniform3fv(U.RC, L.r || L.c); gl.uniform3fv(U.SK, SKINS[o.skin || 0]);
            gl.uniform3fv(U.TOP, lin(o.coat || o.shirt)); gl.uniform3fv(U.INN, lin(o.shirt)); gl.uniform3fv(U.BOT, lin(o.pants)); gl.uniform3fv(U.SHO, lin(o.shoes || '#2b211c')); gl.uniform3fv(U.EXT, lin(o.pack || o.wrap || '#0b7a42'));
            [['COAT', o.coat], ['GLS', o.glasses], ['WRAP', o.wrap], ['KEN', o.kente], ['FEM', o.fem], ['PACK', o.pack], ['SHORT', o.short], ['SKRT', o.skirt], ['BUN', o.bun], ['GRIP', o.grip]].forEach(function (q) { gl.uniform1f(U[q[0]], q[1] ? 1 : 0); });
            gl.drawArrays(gl.TRIANGLES, 0, 3);
            if (key) { if (count > 60) { cache = {}; count = 0; } var k = document.createElement('canvas'); k.width = w; k.height = h; k.getContext('2d').drawImage(cv, 0, sy0, w, h, 0, 0, w, h); cache[key] = k; count++; src = k; sy0 = 0; }
        }
        c.save(); c.translate(x, y); if (o.shadow !== false) { var g = c.createRadialGradient(0, 0, 0, 0, 0, 1), sd = -(o.light.d[0]) * 0.16; g.addColorStop(0, 'rgba(12,5,4,0.55)'); g.addColorStop(0.5, 'rgba(12,5,4,0.26)'); g.addColorStop(1, 'rgba(12,5,4,0)'); c.save(); c.transform(s * 0.27, 0, 0, s * 0.045, sd * s, 0); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 1, 0, 6.283); c.fill(); c.restore(); }
        c.scale(d, 1); c.imageSmoothingQuality = 'high'; c.drawImage(src, 0, sy0, w, h, BOX.x0 * s, -BOX.y1 * s, (BOX.x1 - BOX.x0) * s, (BOX.y1 - BOX.y0) * s); c.restore();
        return [out(Ar[1]), out(Al[1])];
    }
    var api = { draw: draw, warm: start, ok: ok, q: 1, ready: function () {   // one tiny figure off screen, so the first real one does not stutter
        draw(document.createElement('canvas').getContext('2d'), 0, 0, 24, { light: { d: [0, 1, 1], c: [1, 1, 1], a: [1, 1, 1] }, shirt: '#ffffff', pants: '#ffffff', hands: [[0.1, 0.5], [0.1, 0.5]] });
    } };   // q: detail, lowered for slow devices
    function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
    window.Human = api;
})();
