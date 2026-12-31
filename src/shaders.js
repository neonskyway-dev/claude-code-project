export const LN=48;
// 鏡のひび。一点から走る、ほぼまっすぐな割れ目と、その枝分かれ(始点xy, 終点xy)
const CRK=(()=>{const o=[];let s=41;const r=()=>(s=(s*16807)%2147483647)/2147483647,J=[];
  [[.35,.62],[1.02,.45],[1.95,.50],[2.72,1.0],[3.55,1.15],[4.12,1.7],[4.86,1.6],[5.62,.8]].forEach(([a,len],n)=>{let x=0,y=0,A=a;const pt=[];for(let k=0;k<4;k++){const l=len*[.13,.27,.28,.32][k]*(.8+.4*r()),X=x+Math.cos(A)*l,Y=y+Math.sin(A)*l;o.push([x,y,X,Y]);x=X;y=Y;pt.push([X,Y,A]);if((k===1||k===2&&n%2)&&len>.6){const B=A+(r()<.5?-1:1)*(.38+.3*r()),m=len*(.25+.3*r());o.push([X,Y,X+Math.cos(B)*m,Y+Math.sin(B)*m])}A+=(r()-.5)*.34}J.push(pt)});
  for(const [a,i,b,j] of [[0,0,1,1],[2,1,3,0],[4,0,5,1],[6,1,7,0],[3,2,4,1]])o.push([...J[a][i].slice(0,2),...J[b][j].slice(0,2)]);return o})();
export const LIB=/*glsl*/`
precision highp float;precision highp int;precision highp sampler2DArray;
#define PI 3.14159265
uniform vec3 uLamp[${LN}],uSky[${LN}],uSunC[${LN}];uniform vec3 uSunD;uniform vec2 uFig;uniform vec4 uOc[5];uniform float uTime,uAmb;uniform vec3 uCam;
uniform vec3 uTP,uTD,uTC;uniform vec4 uTK;uniform float uTN;            // 懐中電灯: 位置/向き/色, (cosOuter,cosInner,ambientFill,shadow)
uniform sampler2D uSh;uniform mat4 uShM;
// 曲がり角: 計算はすべて「まっすぐ伸ばした廊下」の座標で行い、角の向こう側だけ表示位置を90度回す。uBk=角のスロット(無ければ-1) uLeg=自分がどちら側か
uniform float uBk,uLeg;uniform mat4 uBT,uBI;uniform vec3 uCamO,uTPO,uTDO;uniform vec2 uRm;     // uRm=通り抜ける教室のスロット範囲
uniform float uMZ,uMW;     // uMW=いま有効な大鏡の面(0=無し) uMZ=鏡の中を描く材質だけに入る同じ値
vec3 gC,gT,gD;bool gO;
void leg(float s){gO=uBk>=0.&&(s>uBk+.5)!=(uLeg>.5);gC=gO?uCamO:uCam;gT=gO?uTPO:uTP;gD=gO?uTDO:uTD;if(uMZ!=0.&&s<uBk+.5)gC.z=2.*uMZ-gC.z;}
// 鏡の中での表示位置
vec4 mirP(vec3 p,float s){if(s>uBk+.5){if(uLeg>.5)return vec4(0.);p=(uBT*vec4(p,1.)).xyz;}p.z=2.*uMZ-p.z;return uLeg>.5?uBT*vec4(p,1.):vec4(p,1.);}
vec3 lampP(int s,float x){return vec3(x<-1.4&&float(s)>=uRm.x&&float(s)<=uRm.y?-3.5:0.,2.46,-5.*float(s)-2.5);}
float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return vn(p)*.5+vn(p*2.03+7.1)*.27+vn(p*4.1+3.3)*.15+vn(p*8.3+1.7)*.08;}
// 目から見た点pが、鏡の面のどこに映るか
vec3 mirH(vec3 p,out vec3 c){c=vec3(gC.xy,2.*uMZ-gC.z);if(floor(-p.z/5.)>uBk+.5){c=uCam;p=(uBT*vec4(p,1.)).xyz;}p.z=2.*uMZ-p.z;return c+(p-c)*((uMZ-c.z)/(p.z-c.z));}
const vec4 CR[${CRK.length}]=vec4[${CRK.length}](${CRK.map(e=>`vec4(${e.map(x=>x.toFixed(4)).join(',')})`).join(',')});
bool mirOut(vec3 p){vec3 c,h=mirH(p,c);return abs(h.x)>.625||abs(h.y-1.13)>1.;}
vec3 mirT(vec3 col,vec3 p){if(uMZ==0.)return col;vec3 c,h=mirH(p,c);float d=fbm(h.xy*vec2(2.3,3.1)+4.),e=max(abs(h.x)/.62,abs(h.y-1.13)/.99);col=col*vec3(.80,.86,.81)*(1.-.45*smoothstep(.55,.80,d+smoothstep(.8,1.,e)*.35))+vec3(.0016,.0018,.0015);
 float sh=h.x*.9+h.y*.55-1.05-c.x*.5+(c.z-uMZ)*.05;col+=vec3(.0075,.0082,.0072)*(smoothstep(.13,.10,abs(sh))+.7*smoothstep(.035,.02,abs(sh-.22)));col+=vec3(.030,.033,.028)*smoothstep(.022,.004,abs(max(abs(h.x)/.62,abs(h.y-1.13)/.99)-.925));      // 硝子の照りと、面取りした縁
 if(uMZ<-150.){vec2 q=h.xy-vec2(.20,1.62);float k=0.,gl=0.;for(int i=0;i<${CRK.length};i++){vec4 e=CR[i];vec2 a=q-e.xy,b=e.zw-e.xy;float l=dot(b,b),u=clamp(dot(a,b)/l,0.,1.),w=mix(.0034,.0016,min(length(q)*1.1,1.));vec2 g=a-b*u;float d=length(g),sd=sign(a.x*b.y-a.y*b.x);k=max(k,smoothstep(w,w*.3,d));gl=max(gl,step(0.,sd)*smoothstep(.030,.0,d)*step(.001,u)*step(u,.999));}
  float r=length(q);k=max(k,smoothstep(.052,.0,r)*step(.42,vn(q*190.)));col=col*(1.+.55*gl)+vec3(.0035)*gl;col=mix(col,vec3(.115,.123,.115),k*.85);col*=1.-.92*smoothstep(.020,.012,r);}      // 二つ目の鏡は、割れている
 return col;}
vec3 lampC(int s){return uLamp[((s%${LN})+${LN})%${LN}];}
vec3 skyC(int s){return uSky[((s%${LN})+${LN})%${LN}];}vec3 sunC(int s){return uSunC[((s%${LN})+${LN})%${LN}];}
// 窓の桟の影を解析的に求める(tools/corridor.py の windows() と同じ寸法)
float paneW(vec2 zy,float w){float z=fract(-zy.x/5.)*5.;z=z>2.5?5.-z:z;float y=zy.y;float a=smoothstep(.13-w,.13+w,z)*smoothstep(2.42+w,2.42-w,z);if(a<=0.)return 0.;
 float k=(z-.12)/.5775,d=abs(fract(k+.5)-.5)*.5775,h=(k>1.5&&k<2.5)?.032:.012;a*=smoothstep(h-w,h+w,d);
 float r=abs(fract((y-.88)/.38+.5)-.5)*.38;float m=smoothstep(.90-w,.90+w,y)*smoothstep(2.0+w,2.0-w,y)*smoothstep(.012-w,.012+w,r),t=smoothstep(2.14-w,2.14+w,y)*smoothstep(2.5+w,2.5-w,y);return a*max(m,t);}
// 窓の外に並ぶ人影(uFig=範囲)。硝子にも、差し込む光にも同じ形で落ちる
float figs(int s,vec2 zy,float w){if(float(s)<uFig.x||float(s)>uFig.y)return 1.;vec2 q=vec2(fract(zy.x/2.5+.5+.02)*2.5-1.25,zy.y);q.x+=.10*sin(floor(zy.x/2.5+.52)*2.3);float hd=(length((q-vec2(0.,1.74))/vec2(.17,.215))-1.)*.18,nk=max(abs(q.x)-.08,abs(q.y-1.52)-.12),sh=max(abs(q.x)-.40+.30*smoothstep(1.28,1.50,q.y),q.y-1.50);return smoothstep(-w,w,min(hd,min(nk,sh)));}
vec3 sun(vec3 p){float t=(p.x+1.33)/max(-uSunD.x,.01);if(t<0.)return vec3(0.);vec3 q=p+uSunD*t;if(q.y>2.6)return vec3(0.);int s=int(floor(-q.z/5.));vec3 c=sunC(s);if(c.r+c.b<=0.)return c;float v=paneW(q.zy,.004+t*.010)*figs(s,q.zy,.015+t*.02);
 v*=.72+.28*vn(q.zy*vec2(5.,3.)+3.);
 for(int i=0;i<5;i++){if(uOc[i].w<=0.)continue;vec2 e=uOc[i].xy-p.xz,d=normalize(uSunD.xz);float u=dot(e,d);if(u<0.)continue;float hh=p.y+uSunD.y*u/length(uSunD.xz);float r=uOc[i].w*(hh>uOc[i].z-.34?.42:1.);v*=mix(1.,smoothstep(r-.05,r+.05,abs(e.x*d.y-e.y*d.x)),step(hh,uOc[i].z));}
 return c*v;}
// 空気中の光の筋用の軽い版
vec3 sunAir(vec3 p){float t=(p.x+1.33)/max(-uSunD.x,.01);if(t<0.)return vec3(0.);vec3 q=p+uSunD*t;if(q.y>2.6||q.y<.86)return vec3(0.);vec3 c=sunC(int(floor(-q.z/5.)));return c.r+c.b<=0.?c:c*paneW(q.zy,.02+t*.010);}
float ggx(float nh,float a){float a2=a*a,d=nh*nh*(a2-1.)+1.;return a2/(PI*d*d);}
float vis(float nv,float nl,float a){float k=a*.5+.02;return .25/((nv*(1.-k)+k)*(nl*(1.-k)+k));}
vec3 fres(vec3 f0,float vh){return f0+(1.-f0)*pow(1.-vh,5.);}
// 線光源の代表点による鏡面反射
vec3 lampSpec(vec3 p,vec3 N,vec3 V,float ro,vec3 f0,int s,float occ){
  vec3 c=lampP(s,p.x),R=reflect(-V,N),L0=c-p;float t=clamp((dot(R.z*R,L0)-L0.z)/(1.-R.z*R.z+1e-4),-.03,.03);
  L0.z+=t;float d2=dot(L0,L0);vec3 L=L0/sqrt(d2),H=normalize(L+V);float nl=max(dot(N,L),0.),nv=max(dot(N,V),.03),a=max(ro*ro,.02);float w=clamp(a+.05/sqrt(d2),0.,1.);
  return lampC(s)*fres(f0,max(dot(V,H),0.))*(ggx(max(dot(N,H),0.),w)*(a*a)/(w*w)*vis(nv,nl,a)*nl/(d2+.05)*2.2*occ);}
float torchSh(vec3 p){if(uTK.w<.5)return 1.;vec4 q=uShM*(gO?uBT*vec4(p,1.):vec4(p,1.));vec3 s=q.xyz/q.w*.5+.5;if(s.x<0.||s.y<0.||s.x>1.||s.y>1.||q.w<0.)return 1.;float r=0.;vec2 px=1.2/vec2(textureSize(uSh,0));
  for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)r+=step(s.z-.0006,texture(uSh,s.xy+vec2(i,j)*px).r);return r/9.;}
vec3 torch(vec3 p,vec3 N,vec3 V,vec3 al,float ro,vec3 f0){
  vec3 L=gT-p;float d2=dot(L,L),d=sqrt(d2);L/=d;float c=dot(-L,gD);float s=smoothstep(uTK.x,uTK.y,c);if(s<=0.||uTC.r<=0.)return vec3(0.);
  float ring=acos(clamp(c,-1.,1.));s*=.985+.015*cos(ring*40.);s*=.72+.28*smoothstep(uTK.y,1.,c);
  float nl=max(dot(N,L),0.);vec3 H=normalize(L+V);float a=max(ro*ro,.03),nv=max(dot(N,V),.03);
  return uTC*s*torchSh(p)*nl/(d2+1.3+uTN*14.*exp(-d2*.30))*(al+fres(f0,max(dot(V,H),0.))*min(ggx(max(dot(N,H),0.),a)*vis(nv,nl,a),4.));}
`;
export const WARP=/*glsl*/`
uniform vec4 uW;uniform float uPl;
vec3 warp(vec3 p){float d=p.z-uPl-1.4;if(d<=0.)return p;float g=uW.y*d*smoothstep(0.,3.,d);p.z=uPl+1.4+d*uW.x;vec2 q=p.xy-vec2(0.,1.35);float c=cos(g),s=sin(g);p.xy=vec2(q.x*c-q.y*s,q.x*s+q.y*c)+vec2(0.,1.35);p.y-=uW.z*d*d;p.x+=uW.w*d*d;return p;}
`;
export const corV=LIB+WARP+/*glsl*/`
in vec2 lm;in float mat;in float iS;in vec4 iA;in vec4 iB;uniform float uMir;
out vec3 vP,vN;out vec2 vU,vL;flat out float vM;flat out int vS;flat out vec4 vA,vB;out vec4 vC;
void main(){vec3 p=position;p.z-=5.*iS;vP=p;vN=normal;vU=vec2(uv.x,uv.y);if(abs(normal.x)>.9)vU.x-=5.*iS;else vU.y-=5.*iS*step(abs(normal.z),.9);vL=lm;vM=mat;vS=int(round(iS));vA=iA;vB=iB;
 leg(iS);vec4 c=projectionMatrix*viewMatrix*(uMZ!=0.?mirP(p,iS):gO?uBT*vec4(p,1.):vec4(warp(p),1.));vC=c;gl_Position=c;if(uMir>.5&&mat==2.)gl_Position=vec4(2.,2.,2.,0.);}
`;
export const corF=LIB+/*glsl*/`
uniform sampler2DArray uAlb,uNrm,uLm;uniform float uLayer,uMods,uLS,uWS,uMir,uRef;uniform sampler2D uRefl;uniform vec2 uRes;uniform vec4 uW;uniform float uPl;
in vec3 vP,vN;in vec2 vU,vL;flat in float vM;flat in int vS;flat in vec4 vA,vB;in vec4 vC;out vec4 o;
vec4 tx(float l,vec2 u){return texture(uAlb,vec3(u,l));}vec3 nx(float l,vec2 u){return texture(uNrm,vec3(u,l)).xyz;}
float seg(vec2 p,vec2 a,vec2 b,float r){vec2 q=p-a,e=b-a;return length(q-e*clamp(dot(q,e)/dot(e,e),0.,1.))-r;}
// 「正」の字。n画だけ書く
float sho(vec2 p,float n){float d=9.;if(n>.5)d=min(d,seg(p,vec2(-.32,.36),vec2(.32,.38),.028));if(n>1.5)d=min(d,seg(p,vec2(.0,.36),vec2(.01,-.34),.028));if(n>2.5)d=min(d,seg(p,vec2(.02,.04),vec2(.27,.05),.026));if(n>3.5)d=min(d,seg(p,vec2(-.22,.08),vec2(-.21,-.34),.026));if(n>4.5)d=min(d,seg(p,vec2(-.40,-.35),vec2(.40,-.34),.030));return d;}
// 窓の外: 空と、近づきすぎた木立
vec3 outside(vec3 p,vec3 rd,vec3 C){float g=clamp(rd.y*1.6+.35,0.,1.);vec3 c=C*mix(1.45,.30,g);float sd=max(dot(rd,uSunD),0.);c+=C*(pow(sd,60.)*2.2+pow(sd,7.)*.55);
 for(int i=0;i<3;i++){float X=-(4.2+float(i)*5.5),t=(X-p.x)/min(rd.x,-.02);vec3 q=p+rd*t;float w=q.z*(.42-.08*float(i))+float(i)*17.;float h=1.1+float(i)*1.0+2.6*fbm(vec2(w,2.))+.5*vn(vec2(w*7.,q.y*3.));float tr=smoothstep(.10,.05,abs(fract(w*.62+.12*sin(q.y*.7))-.5)*1.6-.02*q.y*.3)*step(.45,h1(vec2(floor(w*.62),float(i))));float m=max(smoothstep(h+.25,h-.1,q.y),tr);c=mix(c,C*(.018+.085*float(i)),m*(.96-.12*float(i)));}
 return c;}
void main(){leg(float(vS));if(uMZ!=0.&&(float(vS)<uBk+.5&&vP.z<uMZ+.03||mirOut(vP)))discard;if(uMW!=0.&&float(vS)==uBk&&vM>16.5&&vM<17.5)discard;if(vM>17.5&&(vM>18.5?vS!=23:vS>20))discard;     // 二度目の下駄箱に残っているのは、赤い一足だけ
 int sl=vS;if(float(vS)==uRm.x&&vP.z<-5.*float(vS)-5.)sl++;vec3 lp=lampP(sl,vP.x);
 vec3 V=normalize(gC-vP),Ng=normalize(vN);int m=int(vM+.5);vec3 al=vec3(.3),n=vec3(.5,.5,.6);float met=0.,ro=.7,nk=1.;
 float decay=vA.y,seed=vA.w;vec2 w=abs(Ng.x)>.5?vec2(vP.z,vP.y):vec2(vP.x,vP.z);w.x+=Ng.x*31.7+Ng.y*17.;float big=fbm(w*.55+3.),mid=fbm(w*2.3+9.);
 if(m==7){vec3 L=lampC(vS);o=vec4(L*9.+vec3(.02,.018,.015),1.);return;}
 if(m==1){       // 波打つ古い硝子
  vec2 g=vP.zy;vec3 rd=-V;rd.yz+=(vec2(vn(g*vec2(3.1,2.3)),vn(g*vec2(2.7,3.7)+9.))-.5)*.10;rd=normalize(rd);vec3 C=skyC(vS);vec3 c=outside(vP,rd,C);float fr=fbm(g*vec2(2.1,1.4)+5.),dirt=smoothstep(.35,.95,fbm(g*3.+2.)+.35*smoothstep(1.35,.88,vP.y));
  c=mix(c,C*.40*(.7+.6*fr),dirt*.36);c*=1.-.30*smoothstep(.45,.85,fbm(g*vec2(14.,5.)+8.));c*=mix(.55,1.,smoothstep(0.,.10,min(abs(fract((fract(-vP.z/5.)*5.-(fract(-vP.z/5.)>.5?2.57:.12))/.5775+.5)-.5),.5)));
  if(vB.z>.5){vec2 q=vec2(vP.z+5.*float(vS)+3.7,vP.y-1.0);float d=min(length((q-vec2(0.,.98))/vec2(.20,.25))-1.,max(abs(q.x)-.26-.12*clamp(.8-q.y,0.,1.),q.y-.78)*4.);c*=mix(.10,1.,smoothstep(-.15,.55,d));}
  c*=mix(.05,1.,figs(vS,vP.zy,.05));
  vec3 R=reflect(-V,Ng);float F=.04+.96*pow(1.-max(dot(Ng,V),0.),5.);vec3 sp=vec3(0.);for(int i=-1;i<=1;i++)sp+=lampSpec(vP,normalize(Ng+vec3(0.,(vn(g*3.)-.5)*.03,(vn(g*2.7+4.)-.5)*.03)),V,.09,vec3(.05),vS+i,1.);
  o=vec4(c*(1.-F*.8)+sp+torch(vP,Ng,V,vec3(.012),.12,vec3(.05)),1.);return;}
 float bw=1.;      // 腰板・天井・柱の木目
 if(m==8){al=vec3(.012);ro=.5;}
 else if(m==0){
  vec3 pl=tx(0.,vU*.5).rgb,cr=tx(1.,vU*.38+.3+Ng.x*.21).rgb;vec3 n0=nx(0.,vU*.5),n1=nx(1.,vU*.38+.3+Ng.x*.21);
  float pk=smoothstep(.66-decay*.22,.70-decay*.20,big*.62+mid*.38+(cr.r-.5)*.16);
  vec3 up=pl*vec3(.98,.91,.74)*.92;up*=mix(vec3(1),vec3(.84,.72,.52),smoothstep(.35,.8,mid));al=mix(up,cr*vec3(.62,.50,.36),pk);n=mix(n0,n1,pk);ro=n.z*.35+.55;
  float drip=fbm(vec2(vP.z*7.+seed+Ng.x*13.,vP.y*.35));al*=1.-.42*smoothstep(.5,.85,drip)*smoothstep(1.2,2.6,vP.y+decay*.8)*(.4+decay);
  al*=mix(vec3(.50,.42,.32),vec3(1.),smoothstep(.93,1.35,vP.y+mid*.25-.08));
  if(vA.x==1.)al=mix(al,al*vec3(.80,.10,.07),.92);
  if(vA.x==2.){vec2 u=vU*vec2(.62,.62);al=tx(3.,u).rgb*vec3(.62,.50,.42);n=nx(3.,u);ro=.45;}
  if(vA.x==3.){vec2 c=vec2(vP.z*Ng.x,vP.y)*vec2(5.6,5.2);c+=(vec2(vn(vP.zy*4.),vn(vP.zy*4.+7.))-.5)*.35;vec2 id=floor(c),f=fract(c)-.5;float r=h1(id+3.);f=mat2(cos(r*.3-.15),-sin(r*.3-.15),sin(r*.3-.15),cos(r*.3-.15))*f/(.8+.25*h1(id+8.));float d=sho(f,r>.93?floor(h1(id)*5.):5.);float k=smoothstep(.03,-.01,d)*(.55+.6*vn(vP.zy*160.));al=mix(al,vec3(.05,.035,.03),clamp(k,0.,1.)*step(1.02,vP.y)*step(vP.y,2.18));}
 }else if(m==3){vec2 u=abs(Ng.x)>.5?vU*vec2(.62,.62):vP.xy*.62;vec3 t=tx(3.,u).rgb;n=nx(3.,u);al=mix(vec3(dot(t,vec3(.4,.4,.2))),t,.62)*vec3(.80,.70,.58);al*=.62+.6*big;al*=mix(.45,1.,smoothstep(0.,.35,vP.y+mid*.2));ro=n.z*.55+.12;if(vA.x==1.)al*=vec3(1.05,.45,.40);al=mix(al,vec3(dot(al,vec3(.33)))*vec3(1.2,1.1,.95),smoothstep(.55,.75,mid)*(.25+decay*.4));}
 else if(m==4){vec2 u=vU*.55;vec3 t=tx(4.,u).rgb;n=nx(4.,u);al=t*vec3(.86,.70,.52);float leak=smoothstep(.55,.72,fbm(vec2(vP.x*1.6,vP.z*.7)+17.));al*=mix(vec3(1.),vec3(.38,.30,.24),leak*(.45+decay*.5));ro=.75;}
 else if(m==2){      // 油を引いた床板と、赤い毛糸
  vec2 u=vU.yx*vec2(.42,.80);vec3 t=tx(2.,u).rgb;n=nx(2.,u);al=t*vec3(1.30,.86,.54)*1.25;float dirt=fbm(vU*vec2(1.9,.6)+5.);al*=.62+.62*(1.-dirt);float ax=abs(vP.x);if(float(vS)==uBk)ax=min(ax,max(abs(vP.z+5.*float(vS)+2.5),1.1-ax));if(vP.x<-1.4&&float(vS)==uRm.x)ax=.35+abs(vP.x+3.5)*.18;al*=mix(.5,1.,smoothstep(1.30,.95,ax+mid*.12));
  float path=smoothstep(.75,.15,ax);float pol=smoothstep(.35,.65,fbm(vP.xz*vec2(1.3,.35)+21.));ro=clamp(n.z*.36+.17-.12*path*pol+dirt*.14,.10,.7);al*=mix(1.,1.14,path*.6);nk=.8;
  float z=vP.z;float lx=mix(vB.x,vB.y,clamp(-z/5.-float(vS),0.,1.))+.055*sin(z*1.31)+.030*sin(z*3.7+1.)+.012*sin(z*9.1);float sl=.055*1.31*cos(z*1.31)+.030*3.7*cos(z*3.7+1.)+.109*cos(z*9.1);
  float yw=max(.0105,fwidth(vP.x)*.55),yd=(vP.x-lx)/sqrt(1.+sl*sl);float k=smoothstep(yw+.003,yw-.003,abs(yd)+.0025*(vn(vP.xz*260.)-.3));al*=1.-.55*smoothstep(.045,.0,abs(yd-.012));
  if(k>0.){float tw=.5+.5*sin((z*1.+yd*.9)*520.);al=mix(al,vec3(.62,.020,.022)*(.62+.45*tw*step(length(gC-vP),6.)+.2),k);ro=mix(ro,.9,k);n.xy=mix(n.xy,vec2(.5+clamp(yd/.021,-.4,.4),.5),k);}
 }else if(m==5||m==13){vec2 u=m==13?vec2(vP.y,vP.x+vP.z)*.9:(abs(Ng.z)>.5||abs(vP.x)<1.24&&vP.y>2.59&&vP.y<2.75?vP.xy:vec2(vP.z,vP.y+vP.x))*.9;vec3 t=tx(5.,u).rgb;n=nx(5.,u);al=t*vec3(.80,.66,.58)*.95;al*=.7+.5*mid;ro=n.z*.45+.22;if(vA.x==1.)al*=vec3(1.1,.45,.4);}
 else if(m==9){al=mix(vec3(.62,.60,.52),vec3(.20,.09,.05),smoothstep(.62,.68,mid+big*.15));if(dot(Ng,V)>0.&&Ng.y>0.&&vP.y>2.4)al*=vec3(.12,.20,.17);ro=.26;}
 else if(m==6){al=tx(6.,vU*1.2).rgb*.95;n=nx(6.,vU*1.2);ro=.72;met=.15;}
 else if(m==10){n=nx(6.,vU*1.5);float r=smoothstep(.55,.70,mid);al=mix(vec3(.46,.44,.38),tx(6.,vU).rgb,r);met=.75*(1.-r);ro=.28+.3*mid;nk=.3;}
 else if(m==11){     // 子どもの絵。どれも、同じものを描いている
  vec2 u=vec2(fract(vU.x),vU.y);float k=floor(vU.x)+floor(seed);k=mod(k,5.);al=vec3(.70,.64,.50)*(.85+.2*mid)*mix(.72,1.,smoothstep(0.,.10,min(min(u.x,1.-u.x),min(u.y,1.-u.y))));vec2 p=(u-.5)*vec2(1.,1.36);float wx=(vn(u*17.+k*9.)-.5)*.05;p+=wx;float st=smoothstep(.25,.6,vn(vec2(u.x*38.+u.y*46.,u.x*9.)+k)*.7+vn(u*90.)*.5);
  float bd=length((p-vec2(0.,-.08))/vec2(.27,.33+.05*k*.3))-1.,fc=length((p-vec2(0.,.03))/vec2(.17,.15))-1.;float hs=smoothstep(.06,-.04,bd);al=mix(al,vec3(.60,.05,.035),hs*st*.9);al=mix(al,vec3(.74,.68,.55),smoothstep(.05,-.05,fc));
  for(int s=-1;s<=1;s+=2){float e=length(p-vec2(float(s)*.07,.05));al=mix(al,vec3(.06),smoothstep(.012,.0,abs(e-.045))*.9);if(k==4.&&s>0)al=mix(al,vec3(.04),smoothstep(.04,.03,e));}
  if(k==2.||k==3.)for(int i=0;i<6;i++){vec2 c=vec2(-.36+.145*float(i),-.52);al=mix(al,vec3(.08,.08,.12),smoothstep(.012,.0,min(abs(length(p-c-vec2(0.,.10))-.03),seg(p,c+vec2(0.,.07),c-vec2(0.,.03),.0)))*.85);}
  ro=.9;}
 else if(m==12){al=mix(vec3(.030,.052,.040),vec3(.20,.21,.19),smoothstep(.45,.85,fbm((abs(Ng.x)>.5?vP.zy:vP.xy)*vec2(1.2,3.)+2.))*.30);ro=.62;}
 else if(m==14){al=mix(vec3(.24,.05,.045),mix(vec3(.045,.06,.11),vec3(.20,.13,.05),step(.66,h1(vec2(floor(vP.z*1.6),3.)))),step(.4,h1(vec2(floor(vP.z*1.6),1.))));vec2 u=vU*3.;al*=.6+.8*tx(7.,u).g;n=nx(7.,u);ro=.9;}
 else if(m==15){al=vec3(.24,.16,.09)*(.7+.6*vn((abs(Ng.x)>.5?vP.zy:vP.xy)*180.))*(.7+.5*mid);ro=.95;}
 else if(m==16){vec2 c=(abs(Ng.x)>.5?vP.zy:abs(Ng.y)>.5?vP.xz:vP.xy)*vec2(18.);vec2 f=abs(fract(c)-.5);float fw=max(fwidth(c.x),fwidth(c.y));float g=mix(smoothstep(.45,.49,max(f.x,f.y)),.12,smoothstep(.15,.6,fw));al=mix(vec3(.24,.29,.27)*(.85+.25*mix(h1(floor(c)),.5,smoothstep(.2,.7,fw))),vec3(.10,.09,.07),g);al*=mix(vec3(.45,.36,.24),vec3(1.),smoothstep(.30,.62,big+mid*.3));ro=mix(.16,.8,g);}
 else if(m==17){float s=smoothstep(.55,.75,fbm(vP.zy*vec2(2.,3.)+4.));al=mix(vec3(.02),vec3(.16,.12,.08),s);met=.0;ro=mix(.10,.7,s);}
 else if(m==18){float ux=abs(vU.x-.5);al=vec3(.70,.67,.58)*(.62+.5*mid);al=mix(al,vec3(.30,.27,.21),smoothstep(.375,.39,ux));al=mix(al,vec3(.50,.045,.035),smoothstep(.72,.74,vU.y)*step(ux,.39));float hol=smoothstep(.27,.24,ux)*smoothstep(.07,.10,vU.y)*smoothstep(.56,.53,vU.y),str=smoothstep(.40,.41,vU.y)*smoothstep(.49,.48,vU.y);al=mix(al,vec3(.02),hol*(1.-str));al=mix(al,vec3(.45,.43,.38),str*step(ux,.36)*.6);al*=mix(.55,1.,smoothstep(.0,.35,fbm(vP.zy*23.)));ro=.8;}
 else if(m==19){al=vec3(.58,.022,.018)*(.7+.5*mid);ro=.45;}
 // 微分から接空間を作る
 vec3 dp=dFdx(vP),dq=dFdy(vP);vec2 du=dFdx(vU),dv=dFdy(vU);vec3 a=cross(dq,Ng),b=cross(Ng,dp);vec3 Tn=a*du.x+b*dv.x,Bn=a*du.y+b*dv.y;float im=inversesqrt(max(max(dot(Tn,Tn),dot(Bn,Bn)),1e-12));
 vec2 nn=(n.xy*2.-1.)*vec2(nk,-nk);vec3 N=normalize(Tn*im*nn.x+Bn*im*nn.y+Ng);if(any(isnan(N)))N=Ng;
 // ベイク済み放射照度 × 各灯の明るさ
 float wl=texture(uLm,vec3(vL,uLayer+uMods)).r;wl*=wl*uWS;vec4 L=texture(uLm,vec3(vL,uLayer));L=L*L*uLS*vec4(1.,.25,.25,.12);
 vec3 l0=lampC(vS),l1=lampC(vS-1),l2=lampC(float(vS)==uRm.x?vS+2:vS+1);vec3 far=(lampC(vS-2)+lampC(vS+2)+.35*(lampC(vS-3)+lampC(vS+3)))*.37;
 vec3 ld=lp-vP;ld=normalize(ld);float bm=clamp((dot(N,ld)+.25)/(dot(Ng,ld)+.25),.35,1.8);
 vec3 E=l0*L.r*bm+l1*L.g+l2*L.b+far*L.a;float wm=clamp((dot(N,vec3(-.94,.25,0.))+.55)/(dot(Ng,vec3(-.94,.25,0.))+.55),.4,1.7);E+=skyC(vS)*wl*wm;E+=uAmb*vec3(.55,.66,.80)*(.35+.65*clamp(L.a*30.,0.,1.));
 if(m==9&&vP.y>2.40){float r=length(vP.xz-lp.xz);bool inn=dot(normalize(vec3(vP.x-lp.x,-.14,vP.z-lp.z)),gC-vP)<0.;al=inn?vec3(.62,.60,.52):vec3(.05,.085,.072);E=inn?l0*(3.2-6.*r)+E*.2:E*.6+l0*.03;}
 vec3 f0=mix(m==17?vec3(.55):vec3(.04),al,met);vec3 dif=al*(1.-met);vec3 col=dif*E;
 vec3 su=sun(vP);{float nl=max(dot(N,uSunD),0.);vec3 H=normalize(uSunD+V);float a=max(ro*ro,.03);col+=su*nl*(dif+f0*min(ggx(max(dot(N,H),0.),a)*vis(max(dot(N,V),.03),nl,a),6.));}
 float occ=clamp(L.r*3.,0.,1.);
 col+=lampSpec(vP,N,V,ro,f0,sl,occ)+(lampSpec(vP,N,V,ro,f0,sl-1,clamp(L.g*24.,0.,1.))+lampSpec(vP,N,V,ro,f0,sl+1,clamp(L.b*24.,0.,1.)));
 col+=torch(vP,N,V,dif,ro,f0);
 col+=dif*uTC*uTK.z/(1.+dot(gT-vP,gT-vP)*.35);
 if(m==2&&uMir<.5&&uRef>.5){vec2 s=vC.xy/vC.w*.5+.5;float wd=max(vP.z-uPl-1.4,0.);float fade=1./(1.+wd*(abs(uW.y)*30.+abs(uW.z)*200.+abs(1.-uW.x)*.6));
  float dist=length(gC-vP);s+=(N.xz)*vec2(.09,.16)*(.35+ro);float lod=ro*7.5;vec3 r=vec3(0.);float ws=0.;for(int i=-3;i<=3;i++){float k=exp(-float(i*i)*.18);r+=textureLod(uRefl,s+vec2(0.,float(i)*ro*.030),lod).rgb*k;ws+=k;}
  r/=ws;float F=mix(.075,1.,pow(1.-max(dot(N,V),0.),4.2));F*=mix(1.,.30,smoothstep(.05,.6,ro));col+=r*F*fade;}
 o=vec4(mirT(col,vP),1.);}
`;
export const dynV=LIB+/*glsl*/`
uniform vec4 uShift;out vec3 vP,vN,vO,vNo;out vec2 vU;out vec4 vCol;
void main(){vec4 w=modelMatrix*vec4(position,1.);vN=normalize(mat3(modelMatrix)*normal);vO=position;vNo=normal;vU=uv;vCol=color;vP=w.xyz;
 float c=cos(uShift.w),s=sin(uShift.w);vec2 q=vP.xy-vec2(0.,1.35);vP.xy=vec2(q.x*c-q.y*s,q.x*s+q.y*c)+vec2(0.,1.35);vP.z+=uShift.z;vN.xy=vec2(vN.x*c-vN.y*s,vN.x*s+vN.y*c);
 leg(floor(-vP.z/5.));if(uMZ!=0.)w=mirP(vP,floor(-vP.z/5.));else if(gO)w=uBT*w;gl_Position=projectionMatrix*viewMatrix*w;}
`;
export const dynF=LIB+/*glsl*/`
uniform sampler2DArray uAlb,uNrm;uniform sampler2D uMap;uniform vec4 uK;uniform vec3 uTint,uEmi;uniform float uOp,uWin,uHu;uniform vec4 uUV;     // uHu: 1=自分の手 0=ひび割れた白い手
in vec3 vP,vN,vO,vNo;in vec2 vU;in vec4 vCol;out vec4 o;     // uK: (材質層 or -1, 粗さ, 肌, 模様スケール)
void main(){leg(floor(-vP.z/5.));if(uMZ!=0.&&mirOut(vP))discard;vec3 N=normalize(vN),V=normalize(gC-vP);vec3 al=vCol.rgb*uTint;float ao=vCol.a,ro=uK.y,op=uOp;vec3 emi=uWin>.5?vec3(0.):uEmi;
#ifdef MAP
 al*=texture(uMap,vU).rgb;
#endif
#ifdef DECAL
 float a=texture(uMap,uUV.xy+vU*uUV.zw).r;float ink=smoothstep(.05,.75,a),hal=0.;if(uWin>1.5){vec2 e=min(vU,1.-vU);hal=smoothstep(.03,.38,textureLod(uMap,uUV.xy+vU*uUV.zw,4.).r)*smoothstep(0.,.12,min(e.x,e.y))*.62;al*=ink;emi=uEmi*ink;}op*=max(ink,hal);if(op<.01)discard;     // 大きな字は、滲んだ黒に縁取られる
#endif
 if(uK.x>=0.){vec3 bw=pow(abs(vNo),vec3(4.));bw/=bw.x+bw.y+bw.z;vec3 q=vO*uK.w;vec3 t=texture(uAlb,vec3(q.zy,uK.x)).rgb*bw.x+texture(uAlb,vec3(q.xz,uK.x)).rgb*bw.y+texture(uAlb,vec3(q.xy,uK.x)).rgb*bw.z;
  vec3 n=texture(uNrm,vec3(q.zy,uK.x)).xyz*bw.x+texture(uNrm,vec3(q.xz,uK.x)).xyz*bw.y+texture(uNrm,vec3(q.xy,uK.x)).xyz*bw.z;
  if(uK.x==5.){al*=texture(uAlb,vec3(abs(vNo.y)>.5?q.xz:q.yx,5.)).rgb*vec3(.86,.70,.60);ro=n.z*.45+.25;}
  else if(uK.x==3.){al*=t*vec3(.70,.58,.50);ro=n.z*.5+.2;}
  else{al*=dot(t,vec3(.33))/.6;ro=clamp(ro+n.z*.2-.1,.1,1.);}
  vec3 up=abs(N.y)<.9?vec3(0,1,0):vec3(1,0,0);vec3 T=normalize(cross(up,N));N=normalize(N+(T*(n.x-.5)+cross(N,T)*(n.y-.5))*1.1);}
 if(uK.z>.5){vec3 q=vO*vec3(78.);vec2 u=q.xy+q.z*vec2(.7,.4),i=floor(u),f=fract(u);float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),r=g+vec2(h1(i+g),h1(i+g+31.))-f;float d=dot(r,r);if(d<a){b=a;a=d;}else b=min(b,d);}float cr=smoothstep(.05,.0,sqrt(b)-sqrt(a))*smoothstep(.44,.66,fbm(vO.xy*13.+vO.z*9.));float tp=step(vCol.g,vCol.r*.5),hu=mix(smoothstep(0.,.6,uHu),smoothstep(.5,1.,uHu),tp);al*=1.-.62*cr*vec3(.8,.92,1.)*(1.-hu);al=mix(al,vec3(.46,.27,.185)*(.85+.3*fbm(vO.xy*30.)),hu);al*=.86+.22*fbm(vO.xy*21.+vO.z*17.);ro=.30+.35*cr;
#ifdef SKINUV
  if(uHu>.02){float f=vU.x,pm=step(0.,vNo.z),h=0.,dk=0.,rd=0.,ww=.5+.5*vn(vO.xy*160.);      // f: 指の節(0=付け根,1,2=関節,3=先) / vU.y: 爪の横幅
   bool th=vO.x<-.035&&vO.y<.150&&f>-.5&&vO.y<.150+(vO.x+.035)*.2;
   for(int j=0;j<3;j++){if(j==0&&(th||pm<.5))continue;float e=f-(j==0?.46:float(j))-.02*sin(vU.y*2.+float(j)*2.);float a=exp(-e*e*1100.)+.65*exp(-(e-.10)*(e-.10)*1600.)+(1.-pm)*.55*exp(-(e+.09)*(e+.09)*1600.);a*=smoothstep(-.3,.1,f);h-=a*ww;dk+=a*ww;rd+=exp(-e*e*24.);}
   if(pm>.5&&f<.4){vec2 q=vO.xy;float n0=(vn(q*70.)-.5)*.004;
    float l1=length(q-vec2(-.065,.050))-.060+n0,l2=q.y-.092+.36*q.x+1.6*q.x*q.x+n0,l3=q.y-.123+.36*q.x-2.6*q.x*q.x+n0,l4=q.y-.004-2.*q.x*q.x+n0*.6,l5=q.y+.005-2.*q.x*q.x-n0*.6;
    float a=exp(-l1*l1*4e5)*step(-.062,q.x)*smoothstep(.0,.025,q.y)+exp(-l2*l2*5e5)*.9*smoothstep(-.047,-.036,q.x)*smoothstep(.042,.015,q.x)+exp(-l3*l3*5e5)*.85*smoothstep(-.022,-.005,q.x)+.6*exp(-l4*l4*5e5)+.45*exp(-l5*l5*5e5);h-=a*ww;dk+=a*ww*.9;}
   float fine=fbm(vO.xy*vec2(330.,210.)+vO.z*200.);h+=fine*.35;
   float nx=vU.y/.60,ny=(f-2.62)/.27,nl=(1.-pm)*step(1.8,f)*(1.-smoothstep(.86,1.,pow(abs(nx),3.)+pow(abs(ny),3.))),rim=(1.-pm)*step(1.8,f)*exp(-pow((pow(abs(nx),3.)+pow(abs(ny),3.)-1.05)*3.2,2.));h-=rim*.9;
   vec3 sk=vec3(1.)-vec3(.30,.55,.60)*min(dk,1.)*.62;sk*=mix(vec3(1.),vec3(1.10,.86,.82),clamp(rd*.45+smoothstep(2.4,3.,f)*.5*pm,0.,1.));sk*=.90+.2*fine;sk*=mix(vec3(1.),vec3(.86,.97,.98),smoothstep(.52,.70,fbm(vO.xy*vec2(26.,9.)+7.))*.7);
   sk=mix(sk,vec3(1.12,1.02,1.05)+vec3(.35,.45,.45)*smoothstep(.70,.92,ny),nl);sk*=1.-.45*rim;
   al*=mix(vec3(1.),sk,uHu);ro=mix(ro,mix(.52,.20,nl),uHu);
   vec3 px=dFdx(vP),py=dFdy(vP),r1=cross(py,N),r2=cross(N,px);float dt=dot(px,r1);h*=.00055*uHu;vec3 gr=sign(dt)*(dFdx(h)*r1+dFdy(h)*r2);N=normalize(abs(dt)*N-gr);}
#endif
 }
 if(uWin>.5&&uWin<1.5&&vO.x>.085&&vO.x<.815&&vO.y>.93&&vO.y<1.87&&abs(vO.z)<.012){float w=vn(vO.xy*vec2(9.,5.));al=vec3(.055,.058,.05);ro=.20+.2*w;emi=uEmi*(.6+.5*w)+skyC(int(floor(-vP.z/5.)))*.012;}
 if(!gl_FrontFacing&&dot(N,V)<0.)N=-N;
 vec3 f0=vec3(uK.z>.5?.032:.04),col=vec3(0.);int s=int(floor(-vP.z/5.));
 for(int i=-2;i<=2;i++){vec3 L=lampP(s+i,vP.x)-vP;float d2=dot(L,L);L/=sqrt(d2);float nl=dot(N,L);nl=uK.z>.5?max((nl+.10)/1.10,0.):max(nl,0.);
  vec3 c=lampC(s+i);col+=c*al*(nl*.95/(d2+.25)+.030/(1.+d2*.12)*(1.1+N.y*.4))*ao;if(i>-2&&i<2)col+=lampSpec(vP,N,V,ro,f0,s+i,ao);}
 {vec3 sk=skyC(s);if(uK.z<1.5){vec3 su=sun(vP);float nl=max(dot(N,uSunD),0.);vec3 H=normalize(uSunD+V);col+=su*nl*(al+f0*min(ggx(max(dot(N,H),0.),max(ro*ro,.04)),6.)*.3);}col+=sk*al*ao*(.16+.34*max(-N.x*.8+.3,0.))*(sunC(s).r>0.?1.:.75);col+=sk*.05*pow(1.-max(dot(N,V),0.),4.)*max(-N.x,0.)*ao;}col+=uAmb*vec3(.55,.66,.80)*al*ao*.8;col+=torch(vP,N,V,al,ro,f0)*mix(1.,ao,.6);col+=al*uTC*uTK.z*ao/(1.+dot(gT-vP,gT-vP)*.35);
 if(uMZ!=0.){float q=vP.z-uMZ;col+=al*uTC*ao*max(-N.z*.8+.2,0.)*(uMZ<-150.?.26:.085)/(1.+q*q*.06);}     // 鏡で返ってきた自分の灯
 o=vec4(mirT(col+emi,vP),op);}
`;
const FS=`out vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}`;
export const fsV=FS;
export const downF=`precision highp float;uniform sampler2D t;uniform vec2 px;uniform float first;in vec2 u;out vec4 o;
vec3 s(vec2 d){vec3 c=min(texture(t,u+d*px).rgb,vec3(24.));return c;}
void main(){vec3 a=s(vec2(0))*.125+(s(vec2(-2,0))+s(vec2(2,0))+s(vec2(0,2))+s(vec2(0,-2)))*.0625+(s(vec2(-2,-2))+s(vec2(2,2))+s(vec2(-2,2))+s(vec2(2,-2)))*.03125+(s(vec2(-1,-1))+s(vec2(1,1))+s(vec2(-1,1))+s(vec2(1,-1)))*.125;
if(first>.5){float l=max(a.r,max(a.g,a.b));a*=smoothstep(.25,1.4,l);}if(any(isnan(a))||any(isinf(a)))a=vec3(0.);o=vec4(a,1.);}`;
export const upF=`precision highp float;uniform sampler2D t;uniform vec2 px;uniform float k;in vec2 u;out vec4 o;
void main(){vec3 a=texture(t,u).rgb*4.;for(int i=0;i<4;i++){float s=i<2?1.:-1.,q=i%2==0?1.:-1.;a+=texture(t,u+vec2(s,q)*px).rgb;}a+=2.*(texture(t,u+vec2(px.x,0)).rgb+texture(t,u-vec2(px.x,0)).rgb+texture(t,u+vec2(0,px.y)).rgb+texture(t,u-vec2(0,px.y)).rgb);o=vec4(a/16.*k,1.);}`;
export const compF=LIB+`uniform float shaft;uniform sampler2D tC,tD,tB;uniform vec2 res;uniform float time,exp_,black,ca,vig,grain,near,far,fog,desat,smear,red;uniform vec3 fogC;uniform mat4 ivp;uniform vec4 gl[12];uniform vec3 gc[12];uniform vec4 glare;uniform vec2 hood;in vec2 u;out vec4 o;
vec3 st(vec3 p){if(uBk<0.)return p;float z0=-5.*(uBk+1.);if(uLeg<.5?(p.x>2.5&&p.z<z0+5.):p.z>z0)return (uBI*vec4(p,1.)).xyz;if(uMW!=0.&&uLeg<.5&&p.z<uMW)p.z=2.*uMW-p.z;return p;}
vec3 aces(vec3 v){v=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*v;vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.4329510)+.238081;return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/b),0.,1.);}
void main(){vec2 c=u-.5;float r2=dot(c,c);vec2 q=.5+c*(1.-.035*r2*2.);vec2 d=c*r2*ca;vec3 col;
if(smear>.001){col=vec3(0.);for(int i=0;i<10;i++){float k=float(i)/10.;col+=texture(tC,.5+(q-.5)*(1.-k*smear)).rgb;}col/=10.;}else col=vec3(texture(tC,q-d).r,texture(tC,q).g,texture(tC,q+d).b);
float z=texture(tD,q).r;vec4 w=ivp*vec4(q*2.-1.,z*2.-1.,1.);vec3 p=w.xyz/w.w,rd=p-uCam;float t=min(length(rd),90.);rd=normalize(rd);
float ex=exp(-t*fog);col=col*ex+fogC*(1.-ex);
vec3 g=vec3(0.);for(int i=0;i<12;i++){if(gl[i].w<=0.)continue;vec3 l=gl[i].xyz-uCam;float b=dot(l,rd),h2=max(dot(l,l)-b*b,.02),hh=sqrt(h2);g+=gc[i]*(atan((t-b)/hh)-atan(-b/hh))/hh*exp(-max(b,0.)*fog);}
col+=g*fog*.115;if(shaft>0.){float T=min(t,16.),j=fract(52.9829189*fract(dot(floor(u*res)+floor(fract(uTime*2.3)*64.)*5.588,vec2(.06711056,.00583715))));vec3 a=vec3(0.);for(int i=0;i<18;i++){float x=(float(i)+j)/18.;x=x*T;a+=sunAir(st(uCam+rd*x))*exp(-x*.10);}float mu=max(dot(rd,uSunD),0.);col+=a*T/18.*shaft*(.30+1.5*mu*mu*mu)*.0085;}col+=texture(tB,q).rgb*.10;
if(glare.z>0.){vec2 a=(q-glare.xy)*vec2(res.x/res.y,1.);float l=length(a);col+=glare.z*vec3(1.,.93,.80)*(.0045/(l*l+.0010)+.030/(l+.05)+.12*exp(-abs(a.y)*46.)*exp(-abs(a.x)*2.2));}
col*=exp_;col=aces(col*1.12);float lu=dot(col,vec3(.3,.59,.11));col=mix(col,vec3(lu),desat);
col=mix(col,col*vec3(.94,.98,1.10)+vec3(.000,.001,.004),1.-smoothstep(0.,.5,lu));col*=mix(vec3(1),vec3(1.05,.55,.5),red);
col=pow(col,vec3(1./2.2));col*=1.-vig*smoothstep(.10,.62,r2*1.35);float n=h1(u*res+fract(uTime*7.13)*911.)-.5;col+=n*grain*(1.-lu*.7);col+=(h1(u*res+3.7)-.5)/255.;
if(hood.y>0.){      // 赤い頭巾の内側から見ている
 vec2 h=c*2.+vec2(.012*sin(uTime*.7),.010*sin(uTime*1.35));h.y+=.05;h.y/=mix(.16,1.,smoothstep(0.,.75,hood.x));float an=atan(h.x,h.y),e=length(h*vec2(.82,.94))+.030*sin(an*9.+1.)+.018*sin(an*23.)+.05*(fbm(vec2(an*3.,2.))-.5),R=hood.x*1.0,m=smoothstep(R,R+.05,e),fo=.5+.5*sin(an*31.+7.*fbm(vec2(an*4.,e*2.)));
 vec3 cl=vec3(.30,.030,.024)*(.25+.55*fo)*(.8+.4*vn(u*res*.35))*smoothstep(1.7,.9,e-R*.3)*(.35+.65*smoothstep(R+.02,R+.22,e));col=mix(col,cl,m*hood.y);col*=1.-.5*hood.y*smoothstep(R-.22,R,e)*(1.-m);}o=vec4(col*black,1.);}`;
