// 廊下(スロット列)・扉・文字・存在・人物・小道具。背後のスロットは見られていない間に書き換えられる。
import {T,LN} from './gfx.js';import {LIB} from './shaders.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
export const L=5,HW=1.3;
// 元の道のりに差し込んだ区間 [元の位置, 長さ]。N=元の距離→実際の距離、O=その逆。空の色や出来事の表は元の距離で書いてある
const INS=[[48,10],[126,15],[178,30]];
export const N=o=>o+INS.reduce((a,[p,l])=>a+(p<=o?l:0),0),O=d=>{let a=0;for(const [p,l] of INS){if(d<p+a)return d-a;if(d<p+a+l)return p;a+=l}return d-a};
export const wob=z=>.055*Math.sin(z*1.31)+.030*Math.sin(z*3.7+1)+.012*Math.sin(z*9.1);
export const rng=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const col=(g,c=[1,1,1])=>{const n=g.attributes.position.count,a=new Uint8Array(n*4);for(let i=0;i<n;i++){a[i*4]=c[0]*255;a[i*4+1]=c[1]*255;a[i*4+2]=c[2]*255;a[i*4+3]=255}g.setAttribute('color',new T.BufferAttribute(a,4,true));return g};
const box=(x0,y0,z0,x1,y1,z1,c)=>{const g=new T.BoxGeometry(x1-x0,y1-y0,z1-z0);g.translate((x0+x1)/2,(y0+y1)/2,(z0+z1)/2);return col(g,c)};
const plane=(w,h)=>col(new T.PlaneGeometry(w,h));
// 上履き。踵がz=0、爪先が-z
const uwa=(L_,W_,c,toe)=>{const t=[0,.004,.03,.12,.24,.36,.48,.58,.68,.78,.87,.94,1],w=[.40,.42,.68,.80,.77,.76,.84,.92,.98,1,.90,.74,.30],h=[0,.066,.076,.078,.071,.066,.063,.060,.054,.046,.039,.032,.014],m=20,P=[],C=[],I=[];
  t.forEach((q,j)=>{for(let i=0;i<=m;i++){const a=Math.PI*i/m,u=i/m-.5,e=Math.cos(a),hol=Math.abs(u)<.23&&q>.05&&q<.56&&!(q>.40&&q<.50),s=Math.abs(u)>.38,k=s?[.30,.27,.22]:hol?[.02,.018,.016]:q>.72?toe:c;P.push(Math.sign(e)*Math.pow(Math.abs(e),.6)*w[j]*W_,h[j]*L_/.255*Math.pow(Math.sin(a),.55)-(hol?.018:0),-q*L_);C.push(...k.map(x=>x*255),255);if(j&&i<m){const o=(j-1)*(m+1)+i;I.push(o,o+1,o+m+1,o+1,o+m+2,o+m+1)}}});
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(P.length/3*2),2));g.setAttribute('color',new T.BufferAttribute(new Uint8Array(C),4,true));g.setIndex(I);g.computeVertexNormals();return g};
const LAMP=[1.0,.74,.42];
// 進むほど日が落ちる。夕焼け → 残照 → 月 → 紅
const SKY=[[0,.52,.175,.052],[32,.42,.100,.036],[56,.27,.065,.055],[78,.085,.060,.105],[98,.060,.092,.160],[150,.045,.070,.130],[176,.10,.032,.045],[192,.34,.022,.012],[240,.28,.014,.009]];
const SLOPE=[[0,.42],[55,.34],[72,.40],[90,.95],[160,1.0],[185,.5]];
const lerpT=(T,x)=>{let i=0;while(i<T.length-1&&x>T[i+1][0])i++;const a=T[i],b=T[Math.min(i+1,T.length-1)],k=b===a?0:clamp((x-a[0])/(b[0]-a[0]));return a.slice(1).map((v,j)=>v+(b[j+1]-v)*k)};
// 毛糸の束。1本ずつ点列を書き換えて動かす
export class Strands{
  constructor(n,sg,r){this.n=n;this.sg=sg;this.r=r;const N=n*(sg+1)*4,g=this.geo=new T.BufferGeometry(),ix=[];g.setAttribute('position',new T.BufferAttribute(new Float32Array(N*3),3));g.setAttribute('normal',new T.BufferAttribute(new Float32Array(N*3),3));g.setAttribute('uv',new T.BufferAttribute(new Float32Array(N*2),2));col(g,[1,1,1]);
    for(let i=0;i<n;i++)for(let k=0;k<sg;k++)for(let q=0;q<4;q++){const a=(i*(sg+1)+k)*4,b=a+4,c=(q+1)%4;ix.push(a+q,b+q,a+c,a+c,b+q,b+c)}g.setIndex(ix)}
  // f(t)=[x,y,z]。u は糸とだいたい直交する軸
  put(i,f,u=[0,0,1]){const {sg,r,geo}=this,P=geo.attributes.position,N=geo.attributes.normal,p=[];for(let k=0;k<=sg;k++)p.push(f(k/sg));let o=i*(sg+1)*4;
    for(let k=0;k<=sg;k++){const a=p[Math.max(0,k-1)],b=p[Math.min(sg,k+1)];let x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2];let m=Math.hypot(x,y,z)||1;x/=m;y/=m;z/=m;let vx=y*u[2]-z*u[1],vy=z*u[0]-x*u[2],vz=x*u[1]-y*u[0];m=Math.hypot(vx,vy,vz)||1;vx/=m;vy/=m;vz/=m;const wx=vy*z-vz*y,wy=vz*x-vx*z,wz=vx*y-vy*x,c=p[k];
      for(const [e,h] of [[1,0],[0,1],[-1,0],[0,-1]]){const nx=vx*e+wx*h,ny=vy*e+wy*h,nz=vz*e+wz*h;N.setXYZ(o,nx,ny,nz);P.setXYZ(o++,c[0]+nx*r,c[1]+ny*r,c[2]+nz*r)}}
    P.needsUpdate=N.needsUpdate=true}
}
export class World{
  constructor(g){this.g=g;this.A=g.A;this.seed=1;this.slots=new Map();this.capF=1e9;this.capB=-1;this.W=g.u.uW.value;this.items=[];this.flickT=0;this.mul=()=>1;this.skyDim=()=>1;this.soft=false;this.build()}
  reset(seed){this.seed=seed;this.fig=null;this.clearZones();this.slots.clear();this.capF=1e9;this.capB=0;this.W.set(1,0,0,0);this.entity.g.visible=false;this.men.forEach(m=>m.g.visible=false);this.mora.forEach(m=>m.visible=false);this.prints.forEach(m=>m.visible=false);this.chairs.forEach(c=>c.g.visible=false);this.exts.forEach(c=>c.g.visible=false);this.sign.visible=false;this.shadow.visible=false;this.grip.g.visible=false;this.hands.visible=false;this.shoes.forEach(s=>s.g.visible=false);this.web.visible=this.tie.visible=this.tieM.visible=this.big.visible=false;this.mirror(0);this.voidB=false;this.skyMul=1;this.dirty=true}
  /* ---------- スロット ---------- */
  gen(i){const r=rng(this.seed*7919+i*104729);r();const d=O(i*L),act=d<45?0:d<92?1:d<150?2:3;let mod='A';const q=r();
    if(i>1){if(act===0)mod=q<.18?'A2':q<.34?'B':q<.5?'C':q<.6?'D':'A';else if(act===1)mod=q<.16?'A2':q<.33?'B':q<.5?'C':q<.63?'D':q<.76?'E':q<.84?'H':'A';else mod=q<.12?'A2':q<.3?'B':q<.48?'C':q<.58?'D':q<.76?'E':q<.86?'H':'A'}
    const S_=i===17||i===18||i===22||i===23;if(S_)mod='S';
    const p=[0,.18,.36,.52][act],off=i>3&&r()<p,br=[1,.86,.70,.55][act]*(.85+.3*r()),fl=!off&&i>3&&r()<[.0,.14,.26,.36][act];
    const warm=act>2?[1.0,.50,.24]:LAMP;
    return{i,mod,pat:0,...(S_?{web:0}:{}),decay:clamp([.1,.35,.65,.95][act]+(r()-.5)*.2),seed:r()*50,line:0,lamp:{c:warm,on:S_?(i>20?.62:.95):off?0:br,fl:S_?false:fl,v:1},door:{a:0,win:r()<.12&&act<3?.16:0,num:i}}}
  get(i){let s=this.slots.get(i);if(!s){s=this.gen(i);this.slots.set(i,s)}return s}
  /* ---------- 曲がり角と、通り抜ける教室。keepの間は他の演出に形を書き換えさせない ---------- */
  clearZones(k){const b=this.bend,r=this.room;this.keep??=new Set();const rm=(a,m)=>{for(const i of a){this.keep.delete(i);this.slots.delete(i)}if(m)m.visible=false};
    if(b&&(k==null||b.k<k)){rm([b.k],this.yB);this.bend=null;this.leg=0}if(r&&(k==null||r.k+1<k)){rm([r.k,r.k+1],this.yR);this.room=null}this.dirty=true}
  drop(i){if(!this.keep.has(i))this.slots.delete(i)}
  /* ---------- 張り巡らされた毛糸。z0から奥へ。最後の数本は、奥に立つものの手元へ集まる ---------- */
  makeWeb(z0,zE){const r=rng(404),T_=this.th=[],n=this.webS.n,m=14;for(let j=0;j<n;j++){if(j<n-m){const u=j/(n-m),z=z0-9.6*Math.pow(u,.72)-r()*.3,f=r()<.16,s=r()<.5?-1:1;T_.push({A:f?[(r()-.5)*2,2.74,z]:[-1.27*s,.35+r()*2.15,z+(r()-.5)*.7],B:[1.27*s,.25+r()*2.2,z+(r()-.5)*.7],sag:.03+r()*.16,at:1.35+r()*1.1,k:0})}
      else{const s=j%2?1:-1,h=.45+r()*1.9;T_.push({A:[s*.16,1.12+(r()-.5)*.1,zE+.12],B:[s*1.27,h,z0-6.2-r()*4.2],sag:.05+r()*.12,at:-1e9,k:0,far:1})}}
    T_.forEach((t,j)=>{t.len=Math.hypot(t.B[0]-t.A[0],t.B[1]-t.A[1],t.B[2]-t.A[2]);t.ph=r()*6;this.strand(j)});this.web.visible=true}
  strand(j){const t=this.th[j],{A,B}=t,k=t.k,e=1-Math.pow(1-Math.min(1,k/.75),2.4),sw=k>0?Math.sin(k*7+t.ph)*.10*Math.exp(-k*1.6):0,sx=Math.sign(B[0])||1;
    this.webS.put(j,q=>{const s=t.sag*4*q*(1-q),x=A[0]+(B[0]-A[0])*q,y=A[1]+(B[1]-A[1])*q-s,z=A[2]+(B[2]-A[2])*q;if(!k)return[x,y,z];const d=(1-q)*t.len,hy=B[1]-d,fl=Math.max(0,.012-hy);return[x+(B[0]-sx*(.012+fl*.34)+sw*(1-q)-x)*e,Math.max(.012,y+(hy-y)*e),z+(B[2]+(t.far?0:Math.sin(fl*5+t.ph)*.10)-z)*e]},t.far?[1,0,0]:[0,0,1])}
  yarn(key,k,pts){const z=-k*L,c=new T.CatmullRomCurve3(pts.map(([x,q],n)=>new T.Vector3(x+(n===0?wob(z):0),.008,z+q))),g=new T.TubeGeometry(c,pts.length*14,.0105,6);col(g,[1,1,1]);this[key]?.geometry.dispose();if(this[key])this[key].geometry=g;else{this[key]=this.g.mesh(g,this.g.mat({rough:.9,tint:[.70,.024,.026]}),false);this.g.scene.add(this[key])}this[key].visible=true}
  placeBend(k){if(this.bend)this.clearZones(this.bend.k+1);this.set(k-1,{lineE:0});this.set(k,{mod:'K',line:9,lineE:9,lamp:{on:.8,fl:false}});this.set(k+1,{mod:'A',line:0,lamp:{on:.55,fl:false}});this.keep.add(k);this.bend={k};this.leg=0;
    this.yarn('yB',k,[[0,.0],[.03,-.9],[.02,-1.6],[.25,-2.2],[.80,-2.52],[1.5,-2.44],[2.5,-2.5+wob(-(k+1)*L)]])}
  placeRoom(k){this.set(k-1,{mod:'A',lineE:0});for(const i of [k,k+1]){this.set(i,{mod:i===k?'R':'N',line:9,lineE:9,decay:.75,sky:[.20,.27,.42],lamp:{on:.62,fl:false,c:[1,.80,.50]}});this.keep.add(i)}this.set(k+2,{mod:'A',line:0});this.room={k};
    this.yarn('yR',k,[[0,0],[-.03,-1.1],[-.35,-1.95],[-1.3,-2.28],[-2.4,-2.16],[-3.25,-2.55],[-3.56,-3.6],[-3.42,-5],[-3.60,-6.4],[-3.30,-7.45],[-2.4,-7.95],[-1.3,-7.82],[-.4,-8.15],[.02,-9],[wob(-(k+2)*L),-10]])}
  // 歩ける範囲(スロット先頭からの相対値 [x下,x上,z上,z下])と、進む道筋
  zoneShape(i){const b=this.bend,r=this.room;
    if(b&&this.leg===0&&i===b.k)return{k:b.k,rects:[[-.88,.88,9,-3.38],[-.88,3.6,-1.62,-3.38]],path:[[0,6],[0,-2.5],[8,-2.5]]};
    if(r&&(i===r.k||i===r.k+1))return{k:r.k,rects:[[-.88,.88,9,-3.6],[-2,-.5,-1.95,-2.55],[-6.2,-1.75,-.7,-2.75],[-3.85,-3.17,-2.7,-7.6],[-6.2,-1.75,-7.35,-8.55],[-2,-.5,-7.55,-8.15],[-.88,.88,-5.4,-30]],path:[[0,6],[0,-2.25],[-3.5,-2.25],[-3.5,-7.85],[0,-7.85],[0,-30]]};return null}
  set(i,o){const s=this.get(i);if(this.keep.has(i)){o={...o};for(const k of ['mod','line','lineE','pat','sky'])delete o[k]}if(o.lamp){s.lamp={...s.lamp,...o.lamp}}if(o.door)s.door={...s.door,...o.door};for(const k in o)if(k!=='lamp'&&k!=='door')s[k]=o[k];this.dirty=true;return s}
  regen(i){this.slots.delete(i);this.dirty=true;return this.get(i)}
  isDoor(s){return s.mod==='B'||s.mod==='C'}
  /* ---------- 構築 ---------- */
  build(){const g=this.g,A=this.A,sc=g.scene;
    // 扉
    const G=[],pn=[.95,.95,.95],b4=(x0,y0,x1,y1,t=.017,c=pn)=>G.push(box(x0,y0,-t,x1,y1,t,c));b4(0,0,.07,1.95);b4(.85,0,.92,1.95);b4(.07,1.87,.85,1.95);b4(.07,.86,.85,.93);b4(.07,0,.85,.09);b4(.07,.46,.85,.51,.014);b4(.07,.09,.85,.86,.007,[.8,.8,.8]);b4(.07,.93,.85,1.87,.004);
    for(const x of [.33,.59])b4(x-.009,.93,x+.009,1.87,.013);for(const y of [1.243,1.557])b4(.07,y-.009,.85,y+.009,.013);G.push(box(.018,.90,-.0185,.05,1.04,.0185,[.03,.03,.03]));
    const dg=mergeGeometries(G.map(x=>x.index?x.toNonIndexed():x));
    const num=(p)=>{const m=g.mat({decal:true,map:A.decal,tint:[.02,.02,.018],rough:.8,op:.85}),me=g.mesh(plane(.072,.09),m,false);me.renderOrder=3;p.add(me);return me};
    this.doors=Array.from({length:22},()=>{const m=g.mat({layer:5,sc:.9,win:true,rough:.5}),o=new T.Group(),lf=g.mesh(dg,m),fx=g.mesh(dg,m);o.add(lf,fx);const n1=num(o),n2=num(o);sc.add(o);o.visible=false;return{o,lf,fx,n1,n2,m}});
    // 突き当たりの壁
    const wg=plane(2.62,2.80);wg.translate(0,1.40,0);const fr=mergeGeometries([box(-1.12,1.0,0,1.12,1.06,.03),box(-1.12,2.06,0,1.12,2.12,.03),box(-1.12,1.0,0,-1.06,2.12,.03),box(1.06,1.0,0,1.12,2.12,.03),box(-1.0,.965,0,1.0,1.0,.09),box(-1.3,0,0,1.3,.11,.02),box(-.62,1.0,.03,-.55,1.018,.045,[6,6,5].map(()=>1)),box(-1.3,2.3,0,1.3,2.37,.025)].map(x=>x.toNonIndexed())),bd=plane(2.12,1.0);bd.translate(0,1.56,.006);
    const cap=()=>{const G=g.mesh(wg,g.mat({layer:3,sc:.62,rough:.5})),a=g.mesh(fr,g.mat({layer:5,sc:.9,rough:.4})),b=g.mesh(bd,g.mat({tint:[.016,.030,.023],rough:.6}));a.material.uniforms.uShift=b.material.uniforms.uShift=G.material.uniforms.uShift;G.add(a,b);sc.add(G);return G};this.capMF=cap();this.capMB=cap();this.capMB.rotation.y=Math.PI;
    // 文字と手形
    const dec=(w,h,uv,tint,op=1)=>{const m=g.mat({decal:true,map:A.decal,tint,rough:.55,op}),me=g.mesh(plane(w,h),m,false);m.uniforms.uUV.value.set(uv[0],uv[1]+uv[3],uv[2],-uv[3]);me.renderOrder=2;me.visible=false;sc.add(me);return me};
    const MI=[0,1,2,3,4,5,6,7,4,0],q=.25;this.mora=MI.map(k=>dec(2.9,1.22,[k%4*q,(k/4|0)*q,q,q],[.50,.022,.016],.95));
    this.prints=Array.from({length:46},()=>dec(.36,.36,[0,.75,.25,.25],[.20,.014,.010],.92));this.sign=dec(2.0,.5,[0,.5,1,.25],[.40,.39,.34],.95);this.signText=k=>this.sign.material.uniforms.uUV.value.set(k?.75:0,k?.8125:.75,k?.25:1,k?-.0625:-.25);
    // 椅子・消火器
    const blob=(()=>{const n=64,d=new Uint8Array(n*n*4);for(let y=0;y<n;y++)for(let x=0;x<n;x++){const r=Math.hypot(x-31.5,y-31.5)/32;d[(y*n+x)*4]=255*Math.pow(clamp(1-r),1.4)}const t=new T.DataTexture(d,n,n);t.magFilter=t.minFilter=T.LinearFilter;t.needsUpdate=true;return t})();
    this.blob=(w,h,op)=>{const m=g.mat({decal:true,map:blob,tint:[0,0,0],rough:1,op}),me=g.mesh(plane(w,h),m,false);me.rotation.x=-Math.PI/2;me.position.y=.004;me.renderOrder=1;return me};
    const prop=(geo,tex,rough,w,h,o={})=>{const m=g.mat({map:tex||undefined,rough,...o}),G=new T.Group(),me=g.mesh(geo,m);G.add(me,this.blob(w,h,.8));G.visible=false;sc.add(G);return{g:G,mats:[m],x:0,z:0,ry:0,y:0}};
    const cb=(a,b,c,d,e,f,k=1)=>box(a,b,c,d,e,f,[k,k,k].map(v=>Math.min(1,v*.95))).toNonIndexed(),cg=[cb(-.19,.40,-.18,.19,.422,.20),cb(-.18,.355,-.17,.18,.40,-.15,.8),cb(-.18,.355,.16,.18,.40,.18,.8),cb(-.18,.67,-.196,.18,.76,-.180),cb(-.18,.52,-.194,.18,.57,-.178),cb(-.16,.16,-.012,.16,.185,.012,.8)];for(const x of [-.175,.175]){cg.push(cb(x-.016,0,-.20,x+.016,.79,-.168),cb(x-.016,0,.155,x+.016,.40,.187),cb(x-.012,.15,-.17,x+.012,.18,.16,.8),cb(x-.012,.36,-.17,x+.012,.40,.16,.8))}
    {const ym=()=>g.mat({rough:.9,tint:[.70,.024,.026]});this.webS=new Strands(86,16,.0062);this.web=g.mesh(this.webS.geo,ym());this.tieS=new Strands(2,56,.0095);this.tie=g.mesh(this.tieS.geo,ym(),false);this.tieM=g.mesh(this.tieS.geo,g.mat({mir:1,rough:.9,tint:[.70,.024,.026]}),false);this.tieM.visible=false;g.scene.add(this.tieM);
      this.bigM=g.mat({decal:true,map:A.decal,rough:.55,tint:[.62,.022,.016],emi:[.055,.0022,.0016]});this.bigM.uniforms.uWin.value=2;const bg=this.bigG=new T.PlaneGeometry(1,1,20,8);col(bg,[1,1,1]);this.big=g.mesh(bg,this.bigM,false);this.big.renderOrder=3;this.big.visible=false;g.scene.add(this.big);this.web.visible=this.tie.visible=false;g.scene.add(this.web,this.tie)}
    const chairG=mergeGeometries(cg);this.chairs=Array.from({length:9},()=>prop(chairG,null,.45,.8,.8,{layer:5,sc:1.3}));this.exts=Array.from({length:12},()=>prop('daruma',A.tex.daruma,.34,.5,.5));
    // 存在
    const E=this.entity={g:new T.Group(),mats:[],x:0,z:0,ry:Math.PI,y:0,fingers:0};const cloth=g.mat({layer:7,sc:2.6,rough:.80,tint:[.34,.28,.30]}),skin=g.mat({skin:true,rough:.35}),f0=g.mat({map:A.tex.face0,rough:.34}),f1=g.mat({map:A.tex.face1,rough:.34});E.mats=[cloth,skin,f0,f1];
    const add=(p,n,m)=>{const x=g.mesh(n,m);p.add(x);return x};add(E.g,'body',cloth);E.nk=new T.Group();E.g.add(E.nk);
    E.hd=new T.Group();E.hd.scale.setScalar(1.10);E.hd.position.set(0,1.97,-.03);E.hd.rotation.set(-.10,Math.PI,0);E.nk.add(E.hd);E.h0=add(E.hd,'head0',f0);E.h1=add(E.hd,'head1',f1);add(E.hd,'hood',cloth);E.h1.visible=false;
    E.hR=[];E.hL=[];const hp=(o,s)=>{o.position.set(s*.125,.90,.425);o.rotation.set(-.24,0,Math.PI-s*.20);o.scale.set(s*1.02,1.02,1.02)};for(const s of [1,-1]){const c=add(E.g,'cuff',cloth);hp(c,s);c.rotation.x=-.66}for(let k=0;k<6;k++){const a=add(E.g,'hand'+k,skin),b=add(E.g,'hand'+k,skin);hp(a,1);hp(b,-1);E.hR.push(a);E.hL.push(b)}
    E.bl=this.blob(1.5,1.5,.9);E.g.add(E.bl);E.g.visible=false;sc.add(E.g);this.fingers(0);
    // 前を歩く人
    this.men=Array.from({length:6},(_,ix)=>{const mir=ix===4,j=g.mat({mir,layer:7,sc:3.4,rough:.85,tint:[.30,.31,.36]}),h=g.mat({mir,rough:.55}),tr=g.mat({mir,layer:7,sc:3.4,rough:.85,tint:[.34,.33,.33]}),hr=g.mat({mir,rough:.42}),M={g:new T.Group(),mats:[j,h,tr,hr],x:0,z:0,ry:0,y:0,ph:0};M.top=new T.Group();M.g.add(M.top);add(M.top,'mtorso',j);add(M.top,'mcollar',j);add(M.top,'mtrim',h);add(M.top,'mhands',h);M.head=new T.Group();M.head.add(g.mesh('mhead',h),g.mesh('mhair',hr),g.mesh('meye',h));M.head.position.set(0,1.50,-.02);M.head.children.forEach(o=>o.position.set(0,-1.50,.02));M.top.add(M.head);      /* 首を軸に回す */const sg=uwa(.285,.054,[.40,.38,.32],[.26,.05,.04]);sg.translate(0,-.4515,.082);      // 上履き
      M.lg=[1,-1].map(s=>{const a=new T.Group();a.position.set(s*.095,.87,0);a.add(g.mesh('mthigh',tr));const b=new T.Group();b.position.set(0,-.42,0);b.add(g.mesh('mshin',tr),g.mesh(sg,h));a.add(b);M.g.add(a);return[a,b]});
      const tg=new T.CylinderGeometry(.018,.024,.17,10);tg.rotateX(Math.PI/2);tg.translate(.205,1.10,-.33);M.top.add(g.mesh(col(tg,[.03,.03,.03]),h));if(ix<4)M.g.add(this.blob(.8,.8,.85));if(ix===4)M.g.traverse(o=>o.layers.disable(1));M.g.visible=false;sc.add(M.g);return M});    // 4=鏡に映る自分 5=自分の足元
    // 赤い上履き。見ていない間に、爪先がこちらを向く
    {const rg=uwa(.25,.050,[.50,.016,.014],[.36,.010,.010]);this.shoes=Array.from({length:5},()=>{const m=g.mat({rough:.42}),G=new T.Group();for(const s of [-1,1]){const a=g.mesh(rg,m);a.position.set(s*.062,.002,.12);a.rotation.y=s*-.05;G.add(a)}G.add(this.blob(.5,.5,.8));G.visible=false;sc.add(G);return{g:G,mats:[m],x:0,z:0,ry:0,y:0}})}
    // 目を覆う手 / 差し伸べる手(カメラの子)
    this.hands=new T.Group();const hm=this.hm=g.mat({skin:true,lines:true,rough:.42,emi:[.008,.0065,.005]});this.hl=g.mesh('handcover',hm,false);this.hr=g.mesh('handcover',hm,false);this.hr.scale.x=-1;this.hands.add(this.hl,this.hr);this.wrapHands=k=>{for(const h of [this.hl,this.hr])h.geometry=this.A.geo[k?'handwrap':'handcover']};const cm=this.cm=g.mat({layer:7,sc:4,rough:.8});for(const h of [this.hl,this.hr]){const c=g.mesh('cuff',cm,false);c.position.set(0,-.085,.005);c.scale.set(.86,1.15,.86);h.add(c)}this.hands.visible=false;g.cam.add(this.hands);
    const gm=g.mat({skin:true,rough:.45});this.grip={g:new T.Group(),mats:[gm],x:0,z:0,ry:0,y:0};const gh=this.gh=g.mesh('handgrip',gm);gh.matrixAutoUpdate=false;gh.matrix.makeBasis(new T.Vector3(0,-1,0),new T.Vector3(0,0,1),new T.Vector3(-1,0,0));this.grip.g.add(gh);sc.add(this.grip.g);
    // 二つ目の影
    const c=document.createElement('canvas');c.width=256;c.height=512;const x=c.getContext('2d');x.fillStyle='#000';x.fillRect(0,0,256,512);x.filter='blur(5px)';x.fillStyle='#d00';const fig=(cx,w,h,arm)=>{x.beginPath();x.ellipse(cx,512-h+w*.4,w*.26,w*.42,0,0,7);x.fill();x.beginPath();x.moveTo(cx-w*.12,512-h+w*.7);x.lineTo(cx-w*.62,512-h+w*1.15);x.lineTo(cx-w*(arm?.95:.6),512-h*.42);x.lineTo(cx-w*.42,512-h*.35);x.lineTo(cx-w*.34,512);x.lineTo(cx+w*.34,512);x.lineTo(cx+w*.42,512-h*.35);x.lineTo(cx+w*(arm?.95:.6),512-h*.42);x.lineTo(cx+w*.62,512-h+w*1.15);x.lineTo(cx+w*.12,512-h+w*.7);x.fill()};fig(150,56,300,0);
    const mk=()=>{const t=new T.CanvasTexture(c);t.flipY=true;return t};const m1=g.mat({decal:true,map:mk(),tint:[0,0,0],rough:1,op:.8});fig(92,62,490,1);const m2=g.mat({decal:true,map:mk(),tint:[0,0,0],rough:1,op:.8});
    this.shadow=g.mesh(plane(2.2,5),m1,false);this.shadow.userData={m1,m2};this.shadow.rotation.x=-Math.PI/2;this.shadow.renderOrder=1;this.shadow.visible=false;sc.add(this.shadow);
    // 塵
    const n=150,pp=new Float32Array(n*3),r=rng(5);for(let i=0;i<n;i++){pp[i*3]=r()*2.5-1.25;pp[i*3+1]=r()*2.6;pp[i*3+2]=r()*9}
    const pg=new T.BufferGeometry();pg.setAttribute('position',new T.BufferAttribute(pp,3));this.dust=new T.Points(pg,new T.ShaderMaterial({glslVersion:T.GLSL3,transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:g.u,
      vertexShader:LIB+`out float a;out vec3 c;void main(){vec3 p=position;p.x+=sin(uTime*.21+p.z*3.)*.12;p.y=mod(p.y-uTime*.018+sin(uTime*.3+p.x*5.)*.05,2.6);p.z=uCam.z+mod(p.z+uTime*.03-uCam.z,9.)-4.5;int s=int(floor(-p.z/5.));vec3 l=uLamp[((s%${LN})+${LN})%${LN}];float d=distance(p,vec3(0.,2.46,-5.*float(s)-2.5));vec3 t=p-uTP;float dt=length(t);c=l*.06/(d*d+.3)+uTC*.010*smoothstep(.86,.99,dot(t/dt,uTD))/(dt*dt+.8)+sun(p)*.05;vec4 v=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;gl_PointSize=clamp(5./-v.z,1.,5.);a=smoothstep(.2,.6,-v.z);}`,
      fragmentShader:`precision highp float;in float a;in vec3 c;out vec4 o;void main(){float r=length(gl_PointCoord-.5);o=vec4(c*a*smoothstep(.5,.1,r),1.);}`}));this.dust.frustumCulled=false;sc.add(this.dust);
  }
  fingers(n){const E=this.entity;E.fingers=n;const a=Math.min(5,n),b=clamp(n-5,0,5);E.hR.forEach((h,k)=>h.visible=k===a);E.hL.forEach((h,k)=>h.visible=k===b)}
  // 0=背を向けている 1=首だけがこちらを向いた
  turn(t,mouth=false){const E=this.entity;E.nk.rotation.y=t*Math.PI;E.hd.rotation.x=-.10+t*.10;E.h0.visible=!mouth;E.h1.visible=mouth}
  /* ---------- 歪みを考慮した配置 ---------- */
  warp(x,y,z,o){const W=this.W,d=z-this.g.u.uPl.value-1.4;if(d<=0){o.set(x,y,z);return 0}const s=clamp(d/3),a=W.y*d*s*s*(3-2*s),c=Math.cos(a),n=Math.sin(a),q=y-1.35;o.set(x*c-q*n+W.w*d*d,x*n+q*c+1.35-W.z*d*d,this.g.u.uPl.value+1.4+d*W.x);return a}
  put(o){const a=this.warp(o.x,o.y||0,o.z,o.g.position);o.g.rotation.set(0,o.ry||0,0);if(a)o.g.rotateOnWorldAxis(this.Z||(this.Z=new T.Vector3(0,0,1)),a);for(const m of o.mats)m.uniforms.uShift.value.set(0,0,o.z-o.g.position.z,-a)}
  wallDecal(m,side,y,z,rot=0){m.position.set(side*1.292,y,z);m.rotation.set(0,-side*Math.PI/2,0);m.rotateZ(rot);m.userData.b=[side*1.292,y,z,side,rot];m.visible=true}
  update(pz,t,dt){
    const cur=Math.floor(-pz/L),g=this.g;g.u.uPl.value=pz;
    // 灯
    const E=[];for(let i=cur-17;i<=cur+17;i++){const v=g.lamps[((i%LN)+LN)%LN];if(i<this.capB||i>=this.capF){v.set(0,0,0);continue}const s=this.get(i),l=s.lamp;let k=l.on;
      if(l.fl&&k>0){l.t=(l.t??0)-dt;if(l.t<=0){l.v=l.v>.5?(Math.random()<.5?.08:.35):1;l.t=l.v>.5?(Math.random()<.3?.05+Math.random()*.1:.6+Math.random()*3):.03+Math.random()*.11}k*=this.soft?.7+.3*l.v:l.v}
      k*=this.mul(i,s);k*=1+.02*Math.sin(t*37+i*9);v.set(l.c[0]*k,l.c[1]*k,l.c[2]*k);s.lv=k}
    // 窓の外
    for(let i=cur-17;i<=cur+17;i++){const n=((i%LN)+LN)%LN,K=g.sky[n],S=g.sunC[n];if(i<this.capB||i>=this.capF){K.set(0,0,0);S.set(0,0,0);continue}const s=this.get(i),c=s.sky||lerpT(SKY,O(Math.max(0,i*L+2.5))),k=(this.skyMul??1)*this.skyDim(i);K.set(c[0]*k,c[1]*k,c[2]*k);if(s.mod==='B'||s.mod==='E'||s.mod==='K'||s.mod==='R'||s.mod==='N')S.set(0,0,0);else S.copy(K).multiplyScalar(s.sun??6.5)}
    const sl=this.slope??lerpT(SLOPE,O(Math.max(0,-pz)))[0];{const u=g.u,b=this.bend,r=this.room;u.uBk.value=b?b.k:-1;u.uLeg.value=this.leg||0;r?u.uRm.value.set(r.k,r.k+1):u.uRm.value.set(1e6,-1);if(b){const zk=-b.k*L,e=(b.k+1)*L,F=u.uBT.value.set(0,0,-1,2.5-e,0,1,0,0,1,0,0,zk-2.5,0,0,0,1);u.uBI.value.copy(F).invert();if(this.leg){F.copy(u.uBI.value);u.uBI.value.copy(F).invert()}}}g.u.uFig.value.set(...(this.fig||[1,0]));g.u.uSunD.value.set(-1,sl,-.30).normalize();
    const oc=g.oc;oc[0].set(g.cam.position.x,pz,1.70,.20);[this.entity,...this.men.slice(0,3)].forEach((o,i)=>o.g.visible?oc[i+1].set(o.x,o.z,i?1.74:2.18,i?.21:.36):oc[i+1].set(0,0,0,0));
    // 灯のグロー(縮んだ空間に合わせる)
    const gl=g.p.gl.value,gc=g.p.gc.value,q=this._q||(this._q=new T.Vector3());for(let n=0;n<12;n++){const i=cur-6+n+(this.fwd?3:-3)*1,v=g.lamps[((i%LN)+LN)%LN];if(this.bend&&(i>this.bend.k)!==!!this.leg)q.set(0,2.46,-i*L-2.5).applyMatrix4(g.u.uBT.value);else this.warp(this.inRoom&&this.room&&(i===this.room.k||i===this.room.k+1)?-3.5:0,2.46,-i*L-2.5,q);gl[n].set(q.x,q.y,q.z,v.x+v.y>0?1:0);gc[n].copy(v)}
    if(this.dirty||cur!==this.cur){this.cur=cur;this.dirty=false;this.rebuild(cur)}
    const near=(o)=>o.visible!==false;
    for(const d of this.doors)if(d.o.visible){const s=this.get(d.i);d.cur+=(s.door.a-d.cur)*(1-Math.exp(-dt*(s.door.sp||3)));const lft=s.mod==='B',q=lft?-1:1,ry=(lft?1:-1)*Math.PI/2,sl=Math.min(1,Math.max(0,d.cur))*.84;d.lf.position.set(q*1.352,.012,(lft?-1.59:-2.51)-sl);d.fx.position.set(q*1.392,.012,lft?-2.49:-3.41);d.lf.rotation.y=d.fx.rotation.y=ry;this.put({g:d.o,mats:[d.m,d.n1.material,d.n2.material],x:0,z:-d.i*L});if(d.o.position.z!==-d.i*L){/* 縮んだ空間では扉も薄くなる */d.o.scale.z=Math.max(.12,this.W.x)}else d.o.scale.z=1}
    for(const a of [this.mora,this.prints])for(const m of a)if(m.visible){const b=m.userData.b,r=this.warp(b[0],b[1],b[2],m.position);m.rotation.set(0,-b[3]*Math.PI/2,0);m.rotateZ(b[4]);if(r)m.rotateOnWorldAxis(this.Z||(this.Z=new T.Vector3(0,0,1)),r);m.scale.x=b[2]-pz>1.4?Math.max(.1,this.W.x):1;m.material.uniforms.uShift.value.set(0,0,b[2]-m.position.z,-r)}
    for(const o of [this.entity,this.grip,...this.men.slice(0,4),...this.chairs,...this.exts,...this.shoes])if(o.g.visible)this.put(o);
    const F=this.capF<1e8,f=-this.capF*L;this.capMF.visible=F;this.capMF.position.z=f+.001;this.capMB.visible=this.capB>cur-16&&!this.voidB;const bz=-this.capB*L-.001;if(this.capMB.visible){const r=this.warp(0,0,bz,this.capMB.position);this.capMB.rotation.set(0,Math.PI,0);if(r)this.capMB.rotateOnWorldAxis(this.Z||(this.Z=new T.Vector3(0,0,1)),r);this.capMB.material.uniforms.uShift.value.set(0,0,bz-this.capMB.position.z,-r)}
    this.hm.uniforms.uK.value.y=.42;this.bigWarp();
  }
  rebuild(cur){const g=this.g,n={};for(const m in g.mods)n[m]=0;let di=0;
    for(const d of this.doors)d.o.visible=false;
    for(let i=Math.max(cur-16,this.capB);i<Math.min(cur+17,this.capF);i++){const s=this.get(i),nx=this.get(i+1);if(!g.mods[s.mod])continue;const a=g.mods[s.mod].geometry.attributes,k=n[s.mod]++;a.iS.array[k]=i;a.iA.array.set([s.pat,s.decay,0,s.seed],k*4);a.iB.array.set([s.line,s.lineE??nx.line,s.fig||0,0],k*4);
      if(this.isDoor(s)&&di<this.doors.length){const d=this.doors[di++];d.o.visible=true;if(d.i!==i||d.mod!==s.mod){d.i=i;d.mod=s.mod;d.cur=s.door.a}const w=s.door.win;d.m.uniforms.uEmi.value.set(w,w*.86,w*.55);const L=s.mod==='B',N=((s.door.num%100)+100)%100;[[d.n1,N/10|0,-1],[d.n2,N%10,1]].forEach(([m,v,o])=>{m.position.set(L?-1.286:1.286,1.625,(L?-1.43:-3.57)+(L?-1:1)*o*.034);m.rotation.y=L?Math.PI/2:-Math.PI/2;const u=.25+(v%5)*.0996,y=.75+(v/5|0)*.125;m.material.uniforms.uUV.value.set(u,y+.125,.0996,-.125)})}}
    for(const m in g.mods){const G=g.mods[m].geometry;G.instanceCount=n[m];g.mods[m].visible=n[m]>0;for(const k of ['iS','iA','iB'])G.attributes[k].needsUpdate=true;g.mm[m].visible=!!g.uMZ.value&&n[m]>0}}
  mirror(z){const g=this.g;g.uMZ.value=g.u.uMW.value=z;if(!z){for(const m in g.mm)g.mm[m].visible=false;if(this.tieM)this.tieM.visible=false;if(this.men)this.men[4].g.visible=false}}
  /* 毛糸を、その人の足首に一巻きして、道の糸(z=z1)までつなぐ */
  tieTo(m,z1){const c=m.lg[0][1];c.updateWorldMatrix(true,false);const a=c.localToWorld(new T.Vector3(0,-.300,.0)),l=z1-a.z,n=Math.max(.05,Math.abs(l)),d=Math.min(.45,n),mx=(p,q,k)=>p+(q-p)*k,cl=k=>Math.max(0,Math.min(1,k));
    this.tieS.put(0,q=>{const s=q*n,z=a.z+Math.sign(l)*(s+.07*(1-q)),k=cl(s/d);return[mx(a.x,wob(z),cl(s/Math.min(1.1,n))),mx(a.y,.008,1-(1-k)*(1-k)),z]},[1,0,0]);
    this.tieS.put(1,q=>{const t=q*Math.PI*6,o=c.localToWorld(new T.Vector3(Math.cos(t)*.071,-.300+.022*(q-.5)*2,Math.sin(t)*.082-.012));return[o.x,o.y,o.z]},[0,1,0])}
  /* 大きな字。振り返った目の高さから見ると、まっすぐ正面を向いて読める形に、壁へ引き伸ばして描く。wall=0なら突き当たりに描く */
  bigLetter(k,px,pz,side,D,sz){const P=this.bigG.attributes.position,U=this.bigG.attributes.uv,Nn=this.bigG.attributes.normal,MI=[0,1,2,3,4,5,6,7,4,0][k],um=Math.min(.86,.6745*this.g.cam.aspect*.94),u0=Math.max(um-.54,um*.38),s=um-u0;
    for(let i=0;i<P.count;i++){const a=U.getX(i),b=U.getY(i);if(side){const u=side>0?um-a*s:u0+a*s,X=1.25*side-px,Z=Math.abs(X)/u,y=1.65+(b-.5)*s*Z;P.setXYZ(i,1.25*side,y,pz+Z);Nn.setXYZ(i,-side,0,0)}else{P.setXYZ(i,(.5-a)*sz,1.52+(b-.5)*sz,D);Nn.setXYZ(i,0,0,-1)}}
    P.needsUpdate=Nn.needsUpdate=true;this.big0=Float32Array.from(P.array);this.bigM.uniforms.uUV.value.set(MI%4*.25,(MI/4|0)*.25+.25,.25,-.25);this.bigM.uniforms.uOp.value=0;this.big.visible=true}
  bigWarp(){if(!this.big.visible)return;const W=this.W,id=W.x===1&&!W.y&&!W.z&&!W.w;if(id&&this._bid)return;this._bid=id;const P=this.bigG.attributes.position,b=this.big0,v=new T.Vector3();for(let i=0;i<P.count;i++){this.warp(b[i*3],b[i*3+1],b[i*3+2],v);P.setXYZ(i,v.x,v.y,v.z)}P.needsUpdate=true}
  // 床に座って、足を前へ投げ出した姿。k=1で立ち上がりきる
  sitMan(M,k){const h=.14+.73*k;M.y=h-.87;M.lg.forEach(([p,q],n)=>{const f=(.74+n*.075)*Math.pow(1-k,1.3),D=Math.min(.868,Math.hypot(h-.005,f)),a=Math.acos(clamp((.42*.42+D*D-.45*.45)/(.84*D),-1,1)),b=Math.PI-Math.acos(clamp((.42*.42+.45*.45-D*D)/(2*.42*.45),-1,1));
    p.rotation.set(Math.atan2(f,h)+a,0,(n?-1:1)*(.15+n*.05)*(1-k),'ZXY');q.rotation.set(-b,0,0)})}
  walkMan(M,v,dt){M.ph+=v*dt*4.1;const w=clamp(v/.9),p=M.ph;M.lg.forEach(([a,b],k)=>{const s=Math.sin(p+k*Math.PI),c=Math.cos(p+k*Math.PI);a.rotation.x=s*.46*w;b.rotation.x=-Math.max(0,c*.75+.12)*w});M.top.position.y=Math.abs(Math.cos(p))*.022*w;M.top.rotation.z=Math.sin(p)*.018*w;M.top.rotation.y=Math.sin(p)*.05*w}
}
