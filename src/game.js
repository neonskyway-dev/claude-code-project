// 進行の中枢。LookTracker(振り返り検知)と、振り返りに応答する世界の演出。
import {T} from './gfx.js';import {L,N,O,rng,wob} from './world.js';import {$,S,save,endLine,guide,song,call} from './ui.js';
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),mix=(a,b,t)=>a+(b-a)*t,ease=t=>t*t*(3-2*t),R=Math.random,DEG=Math.PI/180;
const wrap=a=>{a=(a+Math.PI)%(2*Math.PI);if(a<0)a+=2*Math.PI;return a-Math.PI};

/* 実際のカメラ方位だけから判定する。ヒステリシス付き:
   front <50° / side / back >122°、back中の滞在時間、直前0.3秒の最大角速度(=急な振り返り) */
export class LookTracker{
  constructor(){this.reset()}
  reset(){this.state='front';this.ang=0;this.speed=0;this.backT=0;this.sideT=0;this.frontT=0;this.turnT=0;this.peak=0;this.count=0;this.log=[];this.snap=false;this.staged=false;this.maxAng=0}
  update(yaw,dt){
    const a=Math.abs(wrap(yaw))/DEG,ev=[],v=Math.abs(a-this.ang)/Math.max(dt,1e-4);this.speed=v;this.ang=a;this.peak=Math.max(v,this.peak*Math.exp(-dt*5));
    if(a<50){this.frontT+=dt;this.turnT=0}else this.turnT+=dt;
    if(this.state!=='back'&&a>72&&!this.staged){this.staged=true;ev.push('leave')}
    if(this.state!=='back'){
      if(a>122){this.state='back';this.backT=0;this.maxAng=a;this.snap=this.turnT<.42&&this.peak>330;this.count++;this.frontT=0;ev.push('back')}
      else{this.state=a<50?'front':'side';if(a>=50)this.sideT+=dt;else{this.sideT=0;if(this.staged){this.staged=false;ev.push('cancel')}}}
    }else{this.backT+=dt;this.maxAng=Math.max(this.maxAng,a);if(a<50){this.state='front';this.staged=false;this.log.push({t:this.backT,snap:this.snap,ang:this.maxAng});ev.push('front')}}
    return ev}
}
const GATE1=21,GATE2=51,RD=[0,24,17.5,14,10.5,8,6.6,5.2,2.3,1.42,1.42],RA={1:4,3:2,5:1.4},     // 赤いものとの距離(m)。振り返るたびに必ず縮む / 見ている前で詰める分
  Dn=[0,4,18,33,59,77,96,113,152,165,1e9];     // 各「音」が解禁される距離(m)
export class Game{
  constructor(g,w,au){this.N=N;Object.assign(this,{g,w,au,keys:{},joy:[0,0],state:'boot',paused:false,look_:new LookTracker(),timers:[],tweens:[],dark:1,dieB:1e9,onUI:{}});this.p={x:0,z:-2,vx:0,vz:0,yaw:0,pitch:0,h:1.62,bob:0,ph:0,dist:0};this.sm={yaw:0,pitch:0};w.mul=(i,s)=>this.lampMul(i,s);w.skyDim=i=>{const d=-(i*L+2.5)-this.p.z,k=this.dark<.05?(this.finale||this.scareLit?0:.10):.25+.75*Math.min(1,this.dark);return (d>this.dieB||d<-this.dieF?.05:1)*k*(this.over!=null&&i>this.overB&&i<=this.overI?.5+.5*this.over:1)}}
  look(dx,dy){if(this.lookLock)return;this.lookAcc=(this.lookAcc||0)+Math.abs(dx);this.p.yaw+=dx;this.p.pitch=clamp(this.p.pitch+dy,-1.25,1.25)}
  // Space: 前を向いていれば振り返り、そうでなければ前へ向き直る。途中のマウス操作とは足し合わさる
  turnAround(){if(this.lookLock||this.paused||this.spin||(this.state!=='play'&&this.state!=='finale'))return;const a=wrap(this.p.yaw-(this.path||0)),back=Math.abs(a)<Math.PI/2;
    this.spin={t:0,d:back?.95:.75,yaw:back?(a>0?Math.PI-a:-Math.PI-a):-a,pitch:-this.p.pitch,k:0};this.lookAcc=9}
  spinStep(dt){const s=this.spin;if(!s)return;if(this.lookLock){this.spin=null;return}s.t+=dt;const k=ease(clamp(s.t/s.d));this.p.yaw+=s.yaw*(k-s.k);this.p.pitch+=s.pitch*(k-s.k);s.k=k;if(k>=1)this.spin=null}
  // いま振り返ると始まる拍。行き止まりの拍(6・10)は壁の側が受け持つ
  nextBeat(d){let b=this.beat+1;while(b+2<10&&d>=Dn[b+2])b++;if(b===6)b=this.gate>1?7:0;return this.gate===1&&b>5||b>9||d<Dn[b]?0:b}
  // 演出が用意できたら、まず背後の物音で誘う。文字の案内はその4m先から。3回続けて応じない人には、もう出さない
  invite(d){const nb=this.nextBeat(d);if(!nb||this.silence||this.gateFront||this.look_.state!=='front'||this.dark<.5||this.lookLock)return;
    if(this.invited!==nb&&d>Dn[nb]+1){this.invited=nb;this.invD=d;const n=['step3','creak1','drag','creak2','thud','','bone1','step5','bone3'][nb-1];if(n)this.au.play(n,{pos:[(nb%2?.5:-.5),.9,this.p.z+[9,8,8,7,6,6,5,4,2.5][nb-1]],g:.9,wet:1})}
    if(this.invited===nb&&this.invD>0&&d>Dn[nb]+15){this.ign++;this.invD=-1;this.pq=nb}}
  /* ---- 振り返らない人へ。誘いに応じなければ、うしろにいるものの方から前へ出てくる ---- */
  passOK(){return this.look_.state==='front'&&!this.inZone&&this.dark>.5&&!this.own&&!this.handsOn&&!this.moveLock&&!this.lookLock&&!this.gateFront&&!this.silence&&this.frontE==null&&!this.winF&&!this.roll&&!this.peek&&!this.w.shadow.visible}
  pass(nb){const {w,au,p}=this,c=this.slot();
    if(this.gate===2&&nb===8&&this.beat<8){this.beat=9;this.scareTurn(-1);return}        // とうとう、目の前に立つ
    const n=this.pn++;if(n!==3)this.whisper(Math.min(10,nb+n));
    if(n===0){this.shT=0;w.shadow.visible=true;for(let k=0;k<6;k++)au.play('step'+k,{pos:[.2,.1,p.z+9-k*1.4],g:1,delay:k*.36})}      // 自分の影の隣に、もう一つ
    else if(n===1){this.peek={t:0,k:0};w.hm.uniforms.uTint.value.set(1,1,1);w.hm.uniforms.uHu.value=0;this.sleeve(1);w.hands.visible=true;au.play('breath',{head:true,g:.6})}      // 両脇から、指が目へ伸びかけて引っ込む
    else if(n===2||n===5){for(let k=0;k<44;k++)this.after(.3+k*.062,()=>{const s=k%2?1:-1,z=p.z+.8-k*.40;this.print(k,s,1.15+R()*.7,z,s*1.45+(R()-.5)*.6);if(k%2)au.play('thud',{pos:[s*1.2,1.4,z],g:.95,rate:1.5+R()*.3})})}      // 手形が、壁を叩きながら追い越していく
    else if(n===3){this.black(2.3,()=>{for(let k=1;k<5;k++)w.set(c+k,{lamp:{on:k===3?1.15:.15,fl:false}});if(this.look_.state!=='front'||this.gateFront)return;this.being(1,{front:true,f:nb});Object.assign(w.entity,{x:0,z:-(this.slot()+3)*L-2.3});this.frontE=this.slot()+3});for(let k=0;k<14;k++)au.play('bare'+k%3,{pos:[(k%2-.5)*.9,.1,p.z+7-k*1.25],g:1.4,delay:.35+k*.13,wet:.9})}      // 暗い間に、駆け抜けて前へ出る
    else{const v=[];for(let k=0;k<7;k++){const i=c+7-k;v[k]=w.get(i).lamp.on;this.after(k*.30,()=>{w.set(i,{lamp:{on:0}});au.play('lampoff',{pos:[0,2.4,-i*L-2.5],g:1.2})})}this.after(2.3,()=>{au.play('inhale',{pos:[p.x+.2,1.65,p.z-.5],g:.9,wet:.1,ref:.6});this.black(1.3,()=>{for(let k=0;k<7;k++)w.set(c+7-k,{lamp:{on:Math.max(.4,v[k])}});this.shake=.3})})}}      // 灯が、奥からこちらへ消えてくる
  peekStep(dt){const q=this.peek,w=this.w;if(!q)return;q.t+=dt;q.k=ease(clamp(q.t/1.5))*(1-ease(clamp((q.t-2.5)/.28)));if(q.t>2.5&&!q.s){q.s=1;this.au.play('sheet',{head:true,g:.5});this.shake=.25}if(q.t>2.85||this.look_.state!=='front'){this.peek=null;w.hands.visible=false}}
  /* ---- 前方で起きる異変(目で見えるもの)。始まりは makeCues、動きはここ ---- */
  forward(dt){const {p,w,au}=this,d=this.dist;
    // 転がり出てきて、起き上がる
    if(this.roll){const r=this.roll,e=w.exts[0],m=e.g.children[0];if(r.t>=0||p.z-e.z<6.8)r.t+=dt;const k=1-Math.pow(1-clamp(r.t/2.4),2.2);e.x=mix(-1.75,.42,k);e.ry=mix(5.2,0,k)+Math.atan2(p.x-e.x,p.z-e.z)*k;const a=Math.exp(-r.t*.85);m.rotation.set(Math.sin(r.t*6.1)*.42*a,0,Math.cos(r.t*7.3)*.62*a);
      const n=Math.floor(r.t*7.3/Math.PI);if(n!==r.n&&r.t<3.2){r.n=n;au.play('bone'+(n%5),{pos:[e.x,.1,e.z],g:.7*a+.1,rate:.7})}if(r.t>6||!e.g.visible){m.rotation.set(0,0,0);this.roll=null}}
    // 灯が一度またたくと、窓すべてに人影が立っている。並びの終わりに着くと、もう一度またたいて消える
    if(this.winF){const f=this.winF;if(!f.on){f.on=1;w.fig=[f.from,f.to];for(let i=f.from;i<=f.to;i++)w.set(i,{mod:'A',sky:[.50,.040,.024],lamp:{on:.30,fl:false}})}
      if(d>f.to*L+1.5||w.get(f.to).sky==null){const g=f,cl=()=>{w.fig=null;for(let i=g.from;i<=g.to;i++)w.set(i,{sky:null})};this.winF=null;if(this.look_.state!=='front')cl();else{au.play('thud',{pos:[-1.35,1.4,p.z-1.5],g:1.6,rate:.8});this.shake=.3;this.black(.4,cl)}}}
    // 教室の中に、背を向けて立つ人。真横に来ると戸が閉まる
    if(this.roomM){const r=this.roomM,m=w.men[1],z=-r.i*L-2.5;if(!m.g.visible||w.get(r.i).mod!=='B'){m.g.visible=false;this.roomM=null}else if(p.z<z+.75&&!r.t){r.t=.001;w.set(r.i,{door:{a:0,sp:15}});au.play('slam',{pos:[-1.3,1.1,z],g:1.35,delay:.09});this.shake=.4}else if(r.t){r.t+=dt;if(r.t>.6){m.g.visible=false;this.roomM=null}}}
    // 壁際に並ぶだるま。そばを通ると一つずつこちらを向き、あとは目で追う
    if(this.daru)for(const e of w.exts)if(e.g.visible){const gap=p.z-e.z;if(!e.on&&(this.daru==='room'?p.x<-1.4&&gap<-.55:gap<4.8)){e.on=.001;au.play('bone'+(R()*5|0),{pos:[e.x,.25,e.z],g:.9,rate:1.1+R()*.3})}if(e.on){e.on+=dt;const to=Math.atan2(p.x-e.x,p.z-e.z);e.ry+=wrap(to-e.ry)*(1-Math.exp(-dt*17))}}}
  /* ---- 曲がり角と教室 ---- */
  zone(){const w=this.w,i=this.slot(),d=this.dist;if(w.zoneShape(i)&&(!w.room||i!==w.room.k||d>i*L+.9))return w.room&&i>=w.room.k&&i<=w.room.k+1?'room':'bend';return w.bend&&w.leg===1&&d<(w.bend.k+1)*L+3?'bend':null}
  // 道筋の少し先を向く角度。直線では0
  pathYaw(){const z=this.w.zoneShape(this.slot());if(!z)return 0;const P=z.path,x=this.p.x,y=this.p.z+z.k*L;let best=1e9,bi=0,bt=0;
    for(let i=0;i<P.length-1;i++){const [ax,ay]=P[i],dx=P[i+1][0]-ax,dy=P[i+1][1]-ay,t=clamp(((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy)),e=Math.hypot(ax+dx*t-x,ay+dy*t-y);if(e<best-1e-6){best=e;bi=i;bt=t}}
    let left=.85,i=bi,t=bt,q=null;while(i<P.length-1){const [ax,ay]=P[i],dx=P[i+1][0]-ax,dy=P[i+1][1]-ay,l=Math.hypot(dx,dy),r=l*(1-t);if(left<=r){const k=t+left/l;q=[ax+dx*k,ay+dy*k];break}left-=r;i++;t=0}
    return q?Math.atan2(-(q[0]-x),-(q[1]-y)):0}
  // 歩ける矩形の集まりへ押し戻す(壁に沿って滑る)
  confine(z){const p=this.p,y=p.z+z.k*L;let b=1e9,X=p.x,Y=y;for(const [x0,x1,z1,z0] of z.rects){const cx=clamp(p.x,x0,x1),cy=clamp(y,z0,z1),e=Math.hypot(cx-p.x,cy-y);if(e<b){b=e;X=cx;Y=cy}}p.x=X;p.z=Y-z.k*L}
  // 角を抜けたら座標を「まっすぐな廊下」へ移す。見た目は変わらない
  crossLeg(){const {p,w}=this,b=w.bend;if(!b)return;const zk=-b.k*L,e=(b.k+1)*L;
    if(w.leg===0&&this.slot()===b.k&&p.x>2.5){const x=p.x;p.x=p.z-(zk-2.5);p.z=-e-(x-2.5);[p.vx,p.vz]=[p.vz,-p.vx];p.yaw+=Math.PI/2;this.sm.yaw+=Math.PI/2;w.leg=1;w.dirty=true;this.path=0;
      if(!b.done){b.done=1;if(b.k<20)for(let i=0;i<7;i++)this.au.play('step'+(i%8),{pos:[0,.1,p.z-6-i*1.5],g:.9,delay:.15+i*.21,rate:1.15,wet:1})}}
    else if(w.leg===1&&p.z>-e){const z=p.z;p.z=zk-2.5+p.x;p.x=2.5-(z+e);[p.vx,p.vz]=[-p.vz,p.vx];p.yaw-=Math.PI/2;this.sm.yaw-=Math.PI/2;w.leg=0;w.dirty=true}}
  inDesk(){if(this.deskD===1){this.deskD=2;this.daru=null;this.w.exts.forEach(e=>{e.y=0;e.g.visible=false});if(this.w.sign.userData.desk){this.w.sign.userData.desk=0;this.w.sign.visible=false;this.w.sign.scale.setScalar(1)}}}
  zoneStep(dt){const {p,w,au}=this,lk=this.look_,zn=this.zone(),was=this.inZone;this.path=zn?this.pathYaw():0;w.inRoom=zn==='room'&&p.x<-1.3;
    if(zn&&!was){if(lk.state==='back')this.returnFront();lk.state='front';lk.staged=false;lk.sideT=0;this.scene=null;w.shadow.visible=false;if(zn==='bend'&&w.leg===0&&w.bend.k<20)au.play('chantfar',{pos:[5,1.2,p.z-5],g:.5,wet:1.3})}
    if(!zn&&was){const a=Math.abs(wrap(p.yaw))/DEG;lk.ang=a;lk.peak=0;if(a>50){lk.state='back';lk.staged=true;lk.backT=0;this.scene={}}if(was==='room')for(let k=0;k<2;k++)au.play('drag',{pos:[-3,.3,p.z+5],g:.9,delay:.6+k*1.1,rate:.9})}
    this.inZone=zn;
    // 教室: 机の上のだるまは黒板を向いている。通り過ぎると、背中へ振り向く
    const r=w.room;if(r&&!this.deskD&&this.dist>r.k*L-4&&lk.state==='front'){this.deskD=1;this.daru='room';const X=[-1.95,-2.62,-4.40,-5.07,-5.74],Z=[-3.55,-4.65,-5.75,-6.85];w.exts.forEach((e,n)=>{const q=n*5%3===0?n%5:(n*3+1)%5,row=n>>2,cx=[[1,2,0,4],[2,1,3,0],[1,2,4,0]][row][n%4];Object.assign(e,{x:X[cx]+(n%3-1)*.05,y:.645,z:-r.k*L+Z[row+(n%4===3?1:0)]+.02,ry:Math.PI+(n%5-2)*.05,on:0});e.g.visible=true});
      const m=w.sign;m.userData.b=null;m.userData.desk=1;m.rotation.set(0,0,0);m.scale.setScalar(1.35);m.position.set(-3.9,1.53,-r.k*L-9.655);m.visible=true}
    if(this.deskD===1&&r&&this.dist>r.k*L+12.5)this.inDesk();
    // 二つ目の角: 赤い衣が、曲がっていくところだけ見える
    const b=w.bend;if(b&&b.k>20&&w.leg===0&&!this.slip&&this.dist>b.k*L-6.5&&lk.state==='front'&&!w.entity.g.visible){this.slip={t:0};w.fingers(9);w.turn(0);Object.assign(w.entity,{x:.35,z:-b.k*L-2.55,ry:-Math.PI/2,y:0});w.entity.g.visible=true;au.play('sheet',{pos:[1,1,w.entity.z],g:.5,lp:1500});au.play('bone2',{pos:[1,1,w.entity.z],g:.8,delay:.5,rate:.8})}
    if(this.slip&&this.slip.t<9){const s=this.slip;s.t+=dt;const e=w.entity;if(e.g.visible&&s.t>.35)e.x+=dt*1.75;if(e.x>5||s.t>4){s.t=9;this.hideE()}}
    return zn}
  /* ---- 二つ目の角の先。紅い廊下に毛糸が張り巡らされ、奥に立つものの手へ集まっている。糸は、近づくと切れて落ちる ---- */
  redEnd(){this.w.web.visible=false;if(this.red)this.red.on=0}
  redStep(dt){const {w,au,p}=this,d=this.dist,lk=this.look_;let r=this.red;
    if(!r&&this.gate===2&&w.bend&&w.bend.k===41&&d>200&&d<213){r=this.red={on:1,e:0,n:0};w.makeWeb(-215.2,-232.4);if(!au.b?.pluck&&au.c){const sr=au.c.sampleRate,b=au.c.createBuffer(1,sr*1.6|0,sr),x=b.getChannelData(0),P=sr/147|0;for(let i=0;i<x.length;i++)x[i]=i<P?R()*2-1:.4975*(x[i-P]+x[i-P-1||0]);let mx=0;for(const v of x)mx=Math.max(mx,Math.abs(v));for(let i=0;i<x.length;i++)x[i]*=.8/mx*(1-i/x.length);au.b.pluck=b}}
    if(!r||!r.on)return;if(d>240){this.redEnd();return}
    for(let i=42;i<48;i++)if(!w.get(i).web)w.set(i,{web:1,mod:'A',decay:1,sky:[.40,.032,.020],lamp:{c:[1,.42,.24],on:i===46?1.25:i===45?.05:.16,fl:false,...(i===46?{c:[1,.70,.46]}:{})}});
    if(!r.e&&d>203.5&&lk.state==='front'&&!w.entity.g.visible&&(!this.slip||this.slip.t>=9)){r.e=1;this.being(1,{front:true,f:9});Object.assign(w.entity,{x:0,z:-232.4});this.frontE=46}
    if(r.e===1&&this.frontE==null){r.e=2;w.th.forEach(t=>{if(!t.k)t.k=.0001});if(lk.state==='front')for(let k=0;k<5;k++)au.play('pluck',{pos:[(R()-.5)*2,1.4,p.z-1-k],g:.9,rate:.5+k*.06,delay:k*.05,wet:1.2})}
    w.th.forEach((t,j)=>{if(!t.k){if(p.z-Math.max(t.A[2],t.B[2])<t.at){t.k=.0001;if(r.n++%2===0)au.play('pluck',{pos:[t.B[0],t.B[1],t.B[2]],g:.6,rate:[1,1.122,1.335,1.498,1.682][r.n*3%5]*(1-Math.min(.45,r.n*.006)),wet:.8})}}else if(t.k<4){t.k+=dt;w.strand(j)}})}
  /* いま出すべき案内を1つだけ選ぶ */
  guideId(dt){const p=this.p,lk=this.look_,F=this.finale,d=this.dist;if(this.needClick)return 'click';
    this.idleT=Math.hypot(p.vx,p.vz)>.3?0:(this.idleT||0)+dt;this.awayT=Math.abs(wrap(p.yaw-(this.path||0)))>(this.inZone?1.75:1)?(this.awayT||0)+dt:0;
    if(this.state==='finale'){if(!F||F.ph==='dark'||F.ph==='reach')return '';if(F.ph!=='walk')return (F.k===0||F.caught)&&(F.ph==='stop'||F.ph==='turn'||F.ph==='look')?'freeze':'';return this.awayT>2?'front':this.idleT>2?'walk':''}
    if(this.intro)return '';if(this.state!=='play'||this.lookLock||this.moveLock||this.handsOn||this.dark<.5||this.black_<.9)return '';
    if(this.inZone){if(this.inZone==='room'&&p.x>-1&&d>28*L+2.6&&d<28*L+5&&this.idleT>.8)return 'room';return this.awayT>3?'front':this.idleT>4?'walk':''}
    const sealed=this.scene&&(this.scene.beat===6||this.scene.beat===10);
    if(this.awayT>(lk.count<2?2.4:sealed?3.4:4.5))return 'front';if(this.awayT>1)return '';
    if(d<3.2)return 'walk';if(this.gateFront&&this.gateT>1)return 'gate';if((this.lookAcc||0)<.4)return 'look';
    if(this.idleT>5)return 'walk';const nb=this.nextBeat(d);if(nb&&!this.silence&&!this.gateFront&&this.ign<3&&d>Dn[nb]+5&&d<Dn[nb]+15)return 'turn';if(!this.ran&&d>27&&d<36)return 'run';return ''}
  after(t,f){this.timers.push({t,f})}
  tween(d,f,done){this.tweens.push({d,t:0,f,done})}
  slot(){return Math.floor(-this.p.z/L)}
  get dist(){return -this.p.z}
  lampMul(i,s){let k=this.dark;const d=-(i*L+2.5)-this.p.z; // d>0: 背後
    if(this.over!=null&&i>this.overB&&i<=this.overI)k*=this.over;if(d>this.dieB)k=0;if(d<-this.dieF)k=0;if(this.burst!=null&&d>0)k*=1+this.burst*3*(R()<.8?1:0);if(this.dim!=null)k*=this.dim;return k}
  black(t,f,g){this.dark=0;this.au.play('lampoff',{g:.5,lp:3000});this.after(t,()=>{this.dark=1;f&&f();if(g!==0)this.au.play('click',{g:.35,pos:[0,2.5,this.p.z-3]})})}
  /* ================= タイトル ================= */
  toTitle(){this.clear();this.state='title';this.w.reset(77+S.runs);this.w.capB=-12;this.seen=S.runs>0;const e=this.w.entity;for(let i=0;i<16;i++)this.w.set(i,{mod:['A','B','A2','C','A','D'][i%6],decay:.35+i*.03,lamp:{on:[.0,.0,.9,0,.8,0,.7,0,.5][i]??.4,fl:i===4}});
    {const x=this.w.exts[0];Object.assign(x,{x:.62,y:0,z:-11.6,ry:-.55});x.g.visible=true}
    if(this.seen){this.w.fingers(clamp(S.last??0,0,10));this.w.turn(0);Object.assign(e,{x:.15,z:-23.2,ry:0,y:0});e.g.visible=true;this.w.set(3,{lamp:{on:.9}})}
    Object.assign(this.p,{x:.15,z:-6.2,yaw:.2,pitch:.02,h:1.5});
    // 一度終えた後は、足首に毛糸を結ばれて座っている所へ戻る。また、始まる
    if(S.done){Object.assign(this.p,{x:.05,z:-6.2,yaw:.13,pitch:-.30,h:.84});this.w.set(1,{mod:'A',lamp:{on:.75,fl:false}});this.ownLegs()}this.onUI.end?.(false);this.onUI.title?.(true);$('end').querySelectorAll('.on').forEach(e=>e.classList.remove('on'));Object.assign(this.au.t,{cic:.9,bed0:.8,bed1:0,bed2:0,hum:.3,sil:0,cover:0,rate:1,room:0});this.au.uncut();document.body.style.cursor=''}
  clear(){this.timers=[];this.tweens=[];Object.assign(this,{dark:1,dieB:1e9,dieF:1e9,dim:null,burst:null,over:null,lookLock:false,moveLock:false,finale:null,scene:null,own:null,rev:null,intro:null,peek:null,mz:null,frontMan:null,menSync:false,pq:0,facing:0,canLeave:false,roll:null,winF:null,roomM:null,daru:null,spin:null,idleT:0,awayT:0,torchOn:1,torchF:1,shake:0,black_:1,extraPitch:0,silence:0,handsOn:false,scareLit:0});song(0);this.w.wrapHands(0);this.w.hm.uniforms.uHu.value=0;const p=this.g.p;p.hood.value.set(1,0);p.smear.value=0;p.red.value=0;p.glare.value.z=0;p.vig.value=.50;p.desat.value=.10;p.ca.value=.012;this.w.hands.visible=false;this.g.u.uTC.value.set(0,0,0)}
  /* ================= 開始 ================= */
  start(){
    this.onUI.title(false);document.body.style.cursor='none';S.runs++;save();this.clear();this.lap=S.done|0;this.w.signText(0);this.au.uncut();this.state='play';this.w.reset(S.runs*31+(R()*1e4|0));this.w.capB=-14;this.w.capF=GATE1;this.w.placeBend(10);this.path=0;this.inZone=null;this.slip=null;this.red=null;this.inDesk();this.deskD=0;
    Object.assign(this.p,{x:0,z:-1.2,vx:0,vz:0,yaw:0,pitch:0,h:1.62,ph:0});this.sm.yaw=this.sm.pitch=0;this.maxD=1.2;this.look_.reset();this.beat=0;this.gate=1;this.gateT=0;this.hold=0;this.sinceLook=9;this.lastLookD=-9;this.cues=this.makeCues();this.chairSeen=false;this.mimic=[];this.redD=99;this.heardW=0;this.still=9;this.longDone=0;this.silence=0;
    const r=rng(S.runs*17+3);this.fill=['clean','dado','prints','exts','dead','stripe','chairs'].sort(()=>r()-.5);this.black_=0;this.dark=0;this.after(.7,()=>{this.dark=1;this.au.play('click',{g:.8});this.tween(1.2,t=>this.black_=t)});this.intro={t:0};this.p.pitch=-.5;this.sm.pitch=-.5;this.p.h=.8;this.moveLock=true;this.lookAcc=0;this.ran=false;this.ign=0;this.invited=0;this.invD=-1;this.pn=0;this.shutS=0;this.knock=null;this.gk=0;
  }
  /* ================= 背後の舞台づくり ================= */
  b0(){const o=-this.p.z-this.slot()*L;return this.slot()-(o>1.25?1:2)}      // 死角に入っている一番近い背後のスロット
  // 音の字。新しい一字は目の前に大きく現れ、それまでの字は奥の壁に残っている
  mora(n){const w=this.w,b=this.b0(),z0=-b*L-2.5,p=this.p;w.mora.forEach((m,k)=>{m.visible=false;if(k<n-1&&n!==6&&n!==10){const z=z0+(n-1-k)*L,i=Math.floor(-z/L);w.set(i,{mod:'A'});w.wallDecal(m,1,1.585,z,(k*37%7-3)*.012)}});
    if(n===6){w.bigLetter(5,p.x,p.z,0,this.sealZ-.03,1.45);return}
    if(n===10){const D=-w.capB*L-.05;w.bigLetter(9,p.x,p.z,0,Math.max(D,p.z+2.4),1.7);return}
    {let q=0;for(let i=Math.floor(-(p.z+6.5)/L);i<=Math.floor(-(p.z-.6)/L);i++)if(w.get(i).mod==='S'){w.set(i,{mod:'A'});q=1}if(q){this.dark=0;this.after(.26,()=>this.dark=1)}}      // 下駄箱の暗い棚には字が沈む。灯が瞬く間に、壁へ戻る
    for(let i=Math.floor(-(p.z+1.4)/L)-1;i<b+1;i++)if(['E','S'].includes(w.get(i).mod))w.set(i,{mod:'A'});
    const bad={R:['A2','C','D','E','K','R','N','S'],L:['B','E','R','S']},c0=Math.floor(-(p.z+1.4)/L),c1=Math.floor(-(p.z+4.2)/L);let r=0,l=0;for(let i=c1;i<=c0;i++){const s=w.get(i);if(bad.R.includes(s.mod))r++;if(bad.L.includes(s.mod))l++}
    w.bigLetter(n-1,p.x,p.z,l<r?-1:1)}
  // 振り返るたび、一字が浮かび、声がし、赤いものが一つ手前の灯の下へ来る
  revStep(dt){const r=this.rev,w=this.w,au=this.au;if(!r)return;const t0=r.t;r.t+=dt;const at=x=>t0<x&&r.t>=x,m=w.bigM.uniforms.uOp;m.value=ease(clamp((r.t-.30)/.55));
    if(at(.32)){const b=w.big0,k=b.length/2|0;if(r.n===10||r.n===9){au.headOn();au.play('mora'+(r.n-1),{head:true,g:.6})}else au.play('mora'+(r.n-1),{pos:[b[k-k%3],1.6,b[k-k%3+2]],g:1,wet:1,ref:1.6});au.play('sheet',{pos:[1.2,1.5,this.p.z+2.4],g:.22,lp:2200})}
    if(at(.55))song(r.n);
    const e=w.entity;if(at(1.15)&&(r.n===1||r.n===3||r.n===5)&&e.g.visible&&r.n===this.beat){const i=Math.floor(-e.z/L),v=w.get(i).lamp.on;au.play('lampoff',{pos:[0,2.4,e.z],g:1.1});w.set(i,{lamp:{on:0}});e.g.visible=false;this.after(.34,()=>{if(this.rev!==r&&this.look_.state!=='back')return;e.z-=RA[r.n];this.redD-=RA[r.n];const j=Math.floor(-e.z/L);w.set(j,{mod:'A',lamp:{on:Math.max(v,1.1),c:w.get(i).lamp.c,fl:false}});e.g.visible=true;au.play('click',{pos:[0,2.4,e.z],g:1.1});au.play('bone3',{pos:[0,1,e.z],g:.9})})}
    if(this.look_.state!=='back'&&r.t>1){this.rev=null}}
  /* ---- 自分の姿 ---- */
  // 自分の両手を見る。hu: 1=人の手 → 0=白くひび割れた手 / sl: 袖の赤さ
  showOwn(h0,h1,s0,s1,d=3.4){this.peek=null;this.own={t:0,h0,h1,s0,s1,d};this.w.hands.visible=true;this.w.hm.uniforms.uTint.value.set(1,1,1)}
  sleeve(k){this.w.cm.uniforms.uTint.value.set(mix(.13,1.15,k),mix(2.1,1.15,k),mix(3.6,1.15,k))}
  ownStep(dt){const o=this.own,w=this.w;if(!o)return;o.t+=dt;const k=ease(clamp((o.t-o.d*.30)/(o.d*.42)));w.hm.uniforms.uHu.value=mix(o.h0,o.h1,k);this.sleeve(mix(o.s0,o.s1,k));if(o.t>=o.d){this.own=null;w.hands.visible=false;w.hm.uniforms.uHu.value=0;this.sleeve(1)}}
  // 始まり: 床に座りこんでいる。片方の足首に赤い毛糸が結ばれていて、廊下の先へ続いている。それから立ち上がる
  introStep(dt){const o=this.intro,{p,w}=this;if(!o)return;const m=w.men[5];o.t+=dt;if(Math.abs(p.z+1.2)>.05||o.t>4.3){if(p.pitch<-.4)p.pitch=0;p.h=1.62;this.intro=null;this.moveLock=false;m.g.visible=false;w.tie.visible=false;return}
    const k=ease(clamp((o.t-2.7)/1.5));p.h=mix(.80,1.62,k);this.ownLegs();m.g.visible=w.tie.visible=k<.7;if(!(this.lookAcc>.2&&o.t>2.7))p.pitch=-.50*(1-k)}
  ownLegs(){const {p,w}=this,m=w.men[5];Object.assign(m,{x:p.x,z:p.z+.02,ry:0});m.top.visible=false;w.sitMan(m,0);m.g.position.set(m.x,m.y,m.z);m.g.rotation.set(0,0,0);w.tieTo(m,p.z-2.6);m.g.visible=w.tie.visible=true}
  // 角の大鏡。一つ目には自分が映る。二つ目には、自分の背中が映る
  mirrorStep(dt){const {w,p,g}=this,b=w.bend,m=w.men[4],d=this.dist,on=b&&this.dark>=0&&(w.leg===0?d>b.k*L-19&&d<(b.k+1)*L:d<(b.k+1)*L+3.2);if(!on){if(g.uMZ.value){w.mirror(0);this.mz=null;if(this.state==='play')g.p.glare.value.z=0}return}
    const zm=-b.k*L-3.77,back=b.k>20;w.mirror(zm);if(w.leg===1){m.g.visible=w.tieM.visible=false;g.p.glare.value.z=0;return}
    const v=Math.hypot(p.vx,p.vz);Object.assign(m,{x:p.x,z:p.z,ry:p.yaw+(back?Math.PI:0)});m.top.visible=!(this.lap&&!back);m.lg.forEach(([a])=>a.visible=m.top.visible);      // 二周目の一つ目の鏡には、足首の毛糸しか映らない
    m.head.rotation.x=back?0:clamp(p.pitch,-.5,.5);m.head.rotation.y=0;
    // 二つ目: 近づくと、映った背中だけが先に立ち止まり、首だけがこちらへ回る。灯が落ちて、元に戻る
    if(back&&!this.mz&&p.z-zm<5.3&&this.look_.state==='front'&&this.dark>.5){this.mz={t:0,x:p.x,z:p.z,ry:m.ry,s:0}}
    const mz=this.mz;if(back&&mz&&mz.t<3.9){mz.t+=dt;Object.assign(m,{x:mz.x,z:mz.z,ry:Math.PI});const q=clamp((mz.t-.55)/.95);m.head.rotation.y=2.75*(Math.floor(q*4)/4+ease((q*4)%1)/4);const s=mz.t>.55?1+Math.floor(q*3.99):0;if(s!==mz.s){mz.s=s;this.au.play('bone'+s%5,{pos:[p.x,1.5,zm+.3],g:1.1,rate:.8})}if(mz.t>=3.9){this.au.play('glassp',{pos:[0,1.5,zm],g:1.1,rate:.7});this.shake=.35;this.black(.28,null,0)}}
    w.walkMan(m,back&&mz&&mz.t<3.9?0:v,dt);m.g.visible=true;w.put(m);w.tieTo(m,Math.max(zm+.05,m.z-1.5));w.tieM.visible=true;if(Math.cos(p.yaw)<-.3)for(const k in g.mm)g.mm[k].visible=false;
    const G_=g.p.glare.value,c=Math.cos(p.yaw);G_.z=0;if(!back&&c>.3&&this.torchF>.5){const s=Math.sin(p.yaw),q=this._gq||(this._gq=new T.Vector3());q.set(p.x+.205*c-.42*s,1.10,2*zm-(p.z-.205*s-.42*c)).project(g.cam);const hx=p.x+.2;if(q.z<1&&Math.abs(q.x)<1.1)G_.set(q.x*.5+.5,q.y*.5+.5,.013*Math.pow(c,6)*clamp(6/(p.z-zm+2),.5,1.2)*(Math.abs(hx)<1?1:0),0)}}
  behind(f,n=14){const b=this.b0();for(let k=0;k<n;k++)f(b-k,k,this.w.get(b-k))}
  // 距離d付近の灯の真下を舞台にする(死角の外には置かない)
  spot(d,on=1.2){const b=this.b0();let i=Math.round((-this.p.z-d-2.5)/L);i=Math.min(i,b);this.w.set(i,{mod:'A',lamp:{on,fl:false}});return{i,z:-i*L-2.5}}
  print(k,side,y,z,r){const m=this.w.prints[k%this.w.prints.length];this.w.wallDecal(m,side,y,z,r)}
  chair(k,x,z,ry){const c=this.w.chairs[k];Object.assign(c,{x,z,ry});c.g.visible=true;return c}
  hideE(){this.w.entity.g.visible=false;this.w.turn(0)}
  being(d,o={}){const e=this.w.entity;this.w.fingers(o.f??this.beat);this.w.turn(0);Object.assign(e,{x:o.x??0,z:this.p.z+d,ry:o.front?0:Math.PI,y:0});e.g.visible=true;return e}
  // うしろの赤いもの。前に見た時より遠くには、決して立たない
  redAt(d,on=1.2,o={}){d=this.redD=Math.min(d,this.redD-.05<1.42?1.42:this.redD-.05);const e=this.being(d,o),i=Math.floor(-e.z/L);if(on)this.w.set(i,{mod:'A',lamp:{on,fl:false}});return e}
  redNear(){const a=this.redD,b=RD[Math.min(9,this.beat+1)];return a>90?RD[1]:Math.max(1.42,a-Math.max(0,a-b)*.35)}      // 拍と拍の間は、次の拍を追い越さない範囲で詰める
  heard(){const a=Math.min(this.redD,RD[1]),b=RD[Math.min(9,this.beat+1)];return Math.max(1.1,Math.min(13,mix(a,Math.min(a,b),clamp(this.heardW/16))*.8))}      // 足音の距離。歩いた分だけ、次に見える位置へ寄ってくる
  placeAct2(){this.w.placeRoom(28);this.w.placeBend(41)}
  leave(){if(this.handsOn){this.scene={};return}this.w.clearZones(this.slot());if(!this.w.room)this.inDesk() // 視線が前方を離れた瞬間。背後はまだ見えていない
    const d=this.dist,fresh=this.sinceLook>1.6&&Math.abs(d-this.lastLookD)>1.5;let sc=null;this.w.prints.forEach(m=>m.visible=false);
    const hideProps=()=>{this.w.big.visible=false;this.roomM=null;this.w.chairs.forEach(c=>{if(c.z>this.p.z)c.g.visible=false});this.w.exts.forEach(c=>{if(c.z>this.p.z)c.g.visible=false});this.w.men.forEach(m=>m.g.visible=false);this.hideE();this.w.voidB=false};
    if(!fresh&&this.scene?.again){sc=this.scene.again();}
    else{let b=this.beat+1;const at1=this.gate===1&&d>GATE1*L-14,at2=this.gate===2&&d>GATE2*L-16;
      if(at1)b=6;else if(at2)b=10;else{while(b+2<10&&d>=Dn[b+2])b++;if(b===6)b=this.gate>1?7:0;if(this.gate===1&&b>5)b=0;if(b>9||d<Dn[b])b=0}
      hideProps();if(b){this.beat=b;sc=this['beat'+b]()}else sc=this.filler()}
    if(this.beat)this.mora(this.beat);this.scene=sc||{};if(this.beat>0){this.overI=this.slot();this.overB=this.b0();const v=this.scene.over??.22;this.over=1;this.tween(.28,t=>{if(this.over!=null)this.over=mix(1,v,t)*(R()<.25?.6:1)})}this.w.dirty=true}
  seeBack(){this.ign=0;this.invD=-1;const s=this.scene||{},lk=this.look_;this.lastLookD=this.dist;const au=this.au;
    au.t.cic=0;if(this.beat>0||this.dist>4){au.t.rate=.93-.012*this.beat;au.t.room=2;au.t.bed1=.5+.05*this.beat}
    if(this.gate<3){const c=this.slot();for(let i=c+2;i<c+20;i++)this.w.drop(i);this.w.seed+=1;this.w.dirty=true}   // 前方も、見ていない間に別の廊下になる
    if(lk.snap&&this.beat>1){this.shake=.35;this.torchF=.15;au.play('sheet',{g:.12,lp:900});if(s.snap)s.snap()}               // 急に振り返ると、整う前の世界を見てしまう
    s.see&&s.see();if(s.beat){this.rev={n:s.beat,t:0}}else if(this.beat)this.w.bigM.uniforms.uOp.value=1}
  returnFront(){this.heardW=0;const s=this.scene||{},au=this.au,lk=this.look_;this.sinceLook=0;this.dieB=1e9;this.over=null;this.dieArm=false;au.t.rate=1;au.t.bed1=this.beat>4?.22:0;au.t.room=0;this.w.W.set(1,0,0,0);this.burst=null;
    const e=this.w.entity;if(e.g.visible&&e.z>this.p.z){const n=Math.max(1,Math.min(3,this.beat-2)),z=e.z;for(let k=0;k<n;k++)au.play('bone'+(R()*5|0),{pos:[0,1,Math.min(z,this.p.z+7)],g:.55,delay:.5+k*.23,rate:.9+R()*.3})}
    if(s.back)s.back(lk.log[lk.log.length-1]);song(0)}
  whisper(n){const D=[0,11,8,6,4.5,3.4,2.6,2,1.5,1,.7][n];this.au.play('mora'+(n-1),{pos:[(R()<.5?-1:1)*.35,1.6,this.p.z+D],g:n<3?.8:.62,delay:.75+R()*.5,wet:1,ref:1})}
  /* ---- 十の音 ---- */
  beat1(){const w=this.w;this.behind((i,k,s)=>{if(k>0)w.set(i,{mod:w.isDoor(s)?'A':k%3===1?'C':s.mod,door:{num:10}});if(k===3)w.set(i,{lamp:{on:0}});if(k===1)w.set(i,{lamp:{on:.9,fl:false}})});this.redAt(RD[1],1.3,{f:1});return{beat:1}}
  beat2(){const w=this.w,b=this.b0();this.behind((i,k)=>w.set(i,{mod:k%2?'B':'A',decay:.4,lamp:{on:k<4?.10:.3,fl:false}}));const q=this.spot(6.5,1.15),z=q.z;this.chair(0,0,z,Math.PI);this.chairSeen=true;this.redAt(RD[2],1.2,{f:2});
    return{beat:2,back:()=>{for(let k=0;k<2;k++)this.au.play('drag',{pos:[0,.2,this.p.z+8-k*2.6],g:.6,delay:1.9+k*1.3,rate:.95-k*.06});this.w.chairs[0].g.visible=false},again:()=>{this.chair(0,.1,this.p.z+4.6,Math.PI+.2);return{again:()=>({})}}}}
  beat3(){const w=this.w,b=this.b0();this.behind((i,k)=>w.set(i,{mod:'A',lamp:{on:k%2?.34:.10,fl:k===2}}));const e=this.redAt(RD[3],1.5),q={};let off=false;
    return{beat:3,see:()=>{this.au.t.bed0=.25},gaze:t=>{if(!off&&t>3.2){off=true;q.i=Math.floor(-e.z/L);w.set(q.i,{lamp:{on:0}});this.au.play('lampoff',{pos:[0,2.5,e.z],g:1.4});this.after(.9,()=>{this.hideE();w.set(q.i,{lamp:{on:1.5}});this.au.play('click',{pos:[0,2.5,e.z],g:1.2})})}},again:()=>{this.redAt(this.redNear(),.9);return{gaze:t=>{if(t>1.5&&!this._z){this._z=1;this.black(.35,()=>{this.hideE();this._z=0})}}}}}}
  beat4(){const w=this.w,b=this.b0();let sl=false;this.behind((i,k)=>w.set(i,{mod:k%2?'B':'C',decay:.6,lamp:{on:k<2?.75:.38,fl:k===2||k===5},door:{a:.95+R()*.6,win:.22,sp:3,num:4},line:k===0?0:k===1?0:9,lineE:k===1?0:k===0?0:9}));w.set(b-1,{line:-2.2,lineE:0});w.set(b-2,{line:9,lineE:9});this.redAt(RD[4],1);
    const shut=()=>{if(sl)return;sl=true;for(let k=9;k>=0;k--)this.after((9-k)*.13,()=>{w.set(b-k,{door:{a:0,sp:16}});this.au.play(k?'slam':'clang',{pos:[k%2?-1.3:1.3,1,-(b-k)*L-2.5],g:k?1.0:1.5,delay:.1,rate:.9+R()*.2})});this.after(1.42,()=>{this.shake=.5;this.black(.22)})};
    return{beat:4,see:()=>{this.au.play('creak1',{pos:[1.2,1,this.p.z+7],g:.8})},snap:shut,gaze:t=>{if(t>1.7)shut()},back:()=>{if(!sl)this.after(1.1,()=>{this.au.play('slam',{pos:[1.2,1,this.p.z+6],g:1.3})})}}}
  beat5(){const w=this.w,b=this.b0();this.behind((i,k)=>w.set(i,{mod:k%3===1?'D':'A',pat:1,decay:.7,sky:[.46,.022,.012],lamp:{c:[1,.42,.22],on:k%2?.85:.55,fl:k===4}}));this.redAt(RD[5],1.15,{f:5});w.set(Math.floor(-this.w.entity.z/L),{pat:1,sky:[.46,.022,.012],lamp:{c:[1,.42,.22]}});let g=0;
    return{beat:5,snap:()=>{w.W.y=.09},see:()=>{this.au.play('metalgroan',{pos:[0,1.5,this.p.z+9],g:1.5,rate:.8,wet:1.4})},gaze:(t,dt)=>{const k=ease(clamp((t-.35)/4));w.W.y=Math.max(w.W.y,k*.182);if(t>2.2&&!g){g=1;this.au.play('metalgroan',{pos:[0,1.5,this.p.z+6],g:1.6,rate:.55,wet:1.4})}},again:()=>{this.redAt(this.redNear(),1,{f:5});return{gaze:t=>{w.W.y=-ease(clamp(t/2))*.12}}}}}
  beat6(){const w=this.w,c=this.slot(),o=-this.p.z-c*L;const cap=o>1.7?c:c-1;w.capB=cap;const z=-cap*L-.012;this.sealZ=z;const r=rng(S.runs+9);
    for(let k=0;k<30;k++){const m=w.prints[k];w.wallDecal(m,2,.35+r()*1.75,z,(r()-.5)*1.5);let x=(r()*2-1)*1.1;if(Math.abs(x)<.80&&Math.abs(m.position.y-1.52)<.86)x=Math.sign(x)*(.84+Math.abs(x)*.33);m.userData.b[0]=x}/* 字の場所はあける */w.set(c,{lamp:{on:.8,fl:true}});let n=0;
    return{beat:6,see:()=>{this.au.t.room=3;this.au.t.bed0=0;this.au.play('thud',{pos:[0,1.4,z],g:1.6});this.shake=.3},gaze:t=>{if(n<3&&t>1.1+n*.55){n++;this.au.play('slam',{pos:[0,1.2,z+.3],g:1.1+n*.25,rate:.75});this.shake=.3+.1*n}},
      back:()=>{this.beatDone6=true;this.scareHands()}}}
  beat7(){const w=this.w;this.behind((i,k)=>w.set(i,{mod:k%4===2?'B':'A',decay:.8,fig:k%4===2?0:1,sky:[.10,.15,.25],lamp:{on:.5,fl:false}}));const e=this.redAt(RD[7],.9,{f:7});let done=false,st=.8;
    return{beat:7,snap:()=>{st=.1},see:()=>{this.au.t.bed0=0;this.au.t.bed2=.7},gaze:t=>{if(done)return;const q=clamp((t-st)/2.7);w.W.x=mix(1,.50,q*q*(1.6-.6*q));this.burst=q*q*.55;this.shake=Math.max(this.shake,q*.22);this.g.p.ca.value=.012+q*.05;if(!e.a&&q>0){e.a=1;this.au.play('metalgroan',{pos:[0,1.5,this.p.z+4],g:2,rate:.7});this.au.play('elev',{pos:[0,1,this.p.z+6],g:1.2,rate:.8})}
      if(q>=1){done=true;this.au.play('glassp',{pos:[0,2.4,this.p.z+1.5],g:1.5});this.au.play('glassp',{pos:[.4,2.4,this.p.z+4],g:1.2,rate:.8});this.au.cut();this.dark=0;this.torchF=0;this.after(1.5,()=>{this.hideE();w.W.x=1;this.burst=null;this.dark=1;this.dim=.7;this.au.uncut(1.5);this.g.p.ca.value=.012})}},
      back:()=>{e.a=0;this.burst=null;this.g.p.ca.value=.012;this.au.t.bed2=0;if(!done&&w.W.x<1){}}}}
  beat8(){const w=this.w;this.behind((i,k)=>w.set(i,{mod:k%5===3?'C':'A',decay:.5,pat:0,lamp:{c:[1,.86,.6],on:.40,fl:false}}));w.men.forEach((m,k)=>{m.g.visible=k<3;Object.assign(m,{x:k===1?-.12:.05,z:this.p.z+[6.6,14.5,23][k],free:0,ph:0});w.walkMan(m,0,0)});this.menSync=true;this.redAt(RD[8],.6,{x:-.68,f:8});let t0=0,done=false;
    return{beat:8,see:()=>{this.au.t.bed0=0;this.au.t.hum=.15},gaze:(t,dt)=>{if(t>1.5&&!done){t0+=dt;const m=w.men[0];m.free=ease(clamp(t0/.75));if(t0>.55)m.head.rotation.y=(t0-.55)*1.2;if(t0>.82){done=true;this.menSync=false;this.au.cut();this.dark=0;this.torchF=0;this.after(1.1,()=>{this.hideE();w.men.forEach(m=>m.g.visible=false);m.head.rotation.y=0;this.dark=1;this.au.uncut(1)})}}},
      back:()=>{this.menSync=false;w.men.forEach(m=>{m.g.visible=false;m.head.rotation.y=0;m.free=0});this.showFront(21)}}}
  // 前を、同じ服の人が歩いている
  showFront(d){const m=this.w.men[3];Object.assign(m,{x:.05,z:this.p.z-d,ry:0});m.g.visible=true;this.frontMan=m;for(let i=0;i<7;i++)this.au.play('step'+(i%8),{pos:[0,.1,this.p.z-d+2-i*.7],g:.8,delay:i*.52});this.after(2.5,()=>{this.black(.5,()=>{m.g.visible=false;this.frontMan=null})})}
  beat9(){this.behind((i,k)=>this.w.set(i,{mod:'A',decay:1,sky:[.035,.006,.006],lamp:{c:[1,.62,.36],on:k<2?.62:0,fl:false}}));const e=this.redAt(RD[9],0,{f:9});this.au.t.sil=0;let st=0;
    return{beat:9,mute:true,see:()=>{this.au.cut()},gaze:t=>{if(!st&&t>.85){st=1;this.scareTurn(1)}},back:()=>{if(!st){this.hideE();this.after(.55,()=>{if(this.look_.state==='front')this.scareTurn(-1);else{this.au.uncut(1)}})}}}}
  beat10(){const w=this.w;w.capB=this.slot();w.voidB=true;const o=-this.p.z-this.slot()*L;if(o<1.6)w.capB--;return{beat:10,mute:true,see:()=>{this.au.cut();this.torchF=.5},back:()=>{this.beginFinale(.9)}}}
  /* ---- 拍と拍の間に振り返ったとき。一度見せたものは繰り返さない ---- */
  filler(){const s=this.filler_();if(this.beat>0&&this.beat<9){const c=s.k==='clean';this.redAt(this.redNear(),c?0:1);for(const o of[...this.w.chairs,...this.w.exts])if(o.g.visible&&o.z>this.p.z&&Math.abs(o.z-this.w.entity.z)<.95)o.g.visible=false}return s}
  filler_(){const w=this.w,b=this.b0(),d=this.dist;if(d<Dn[1]&&!this.beat)return{};      // 最初の一回目は、何も起きない
    if(this.beat<1)return{};let k=this.fill.findIndex(f=>!(f==='chairs'&&this.beat<4||f==='prints'&&this.beat<2||f==='dead'&&this.redD>8));const f=k<0?null:this.fill.splice(k,1)[0];
    if(f==='clean'){this.behind((i,k)=>w.set(i,{mod:'A',decay:-.25,pat:0,line:9,lineE:9,sky:[1.1,1.08,.98],sun:5,lamp:{on:0,fl:false}}));return{k:f,see:()=>{this.au.t.bed1=0;this.au.t.hum=1}}}
    if(f==='dado'){this.behind((i,k)=>w.set(i,{mod:'E',pat:2,lamp:{on:k%2?.7:.3}}));return{see:()=>this.au.play('creak2',{pos:[-1.6,1,this.p.z+9],g:.6})}}
    if(f==='stripe'){this.behind((i,k)=>w.set(i,{mod:k%2?'A':'H',pat:3,lamp:{on:k%3===2?0:.8}}));return{}}
    if(f==='prints'){this.behind((i,k)=>w.set(i,{mod:'A',lamp:{on:k<3?.75:.3}}));for(let n=0;n<44;n++){const u=n/44,dd=1.6+Math.pow(u,1.8)*22;this.print(n,n%2?1:-1,1.05+R()*.8,this.p.z+dd,(n%2?1:-1)*1.45+(R()-.5)*.6)}return{}}
    if(f==='exts'){if(this.deskD===1)this.deskD=0;this.daru=null;this.roll=null;w.exts[0].g.children[0].rotation.set(0,0,0);this.behind((i,k)=>w.set(i,{mod:'A',lamp:{on:.62}}));w.exts.forEach((e,n)=>{Object.assign(e,{x:0,y:0,z:this.p.z+3.4+n*1.7,ry:Math.PI});e.g.visible=true});return{back:()=>w.exts.forEach(e=>e.g.visible=false)}}
    if(f==='dead'){w.capB=b-2;this.behind((i,k)=>w.set(i,{mod:'A',lamp:{on:k===2?.95:.2,fl:k===2}}),3);this.chair(1,0,-(b-2)*L-1.1,0);return{back:()=>{w.capB=-14;w.chairs[1].g.visible=false}}}
    if(f==='chairs'){this.behind((i,k)=>w.set(i,{mod:'A',lamp:{on:k===1||k===3?.95:.15}}));for(let n=0;n<8;n++)this.chair(1+n,(n%2?-.42:.42),this.p.z+4.2+n*1.5,Math.PI+(n===3?Math.PI:0)+(R()-.5)*.15);return{back:()=>w.chairs.forEach((c,i)=>{if(i)c.g.visible=false})}}
    this.behind((i,k)=>w.set(i,{lamp:{on:k===1?.5:0,fl:k===1}}));return{}}
  /* ================= ジャンプスケア ================= */
  // 一: 前へ向き直った瞬間、背後から両手が目を覆う
  scareHands(){if(this.handsOn)return;this.handsOn=true;this.peek=null;this.w.hands.visible=false;this.w.hm.uniforms.uHu.value=0;this.sleeve(1);const w=this.w,h=w.hands,au=this.au;this.after(.42,()=>{h.visible=true;w.hl.rotation.set(0,0,0);au.play('cover',{head:true,g:1.15});au.sub(74,31,.9,.75);au.t.cover=1;au.t.bed0=0;au.t.sil=.6;this.shake=.8;this.coverPose=0;this.w.hm.uniforms.uTint.value.set(1,1,1);
      this.tween(.13,t=>this.coverPose=ease(t),()=>{this.after(.45,()=>this.tween(.8,t=>this.black_=1-t*.82))});
      this.after(1.15,()=>au.play('dareda',{head:true,g:.75}));
      this.after(1.6,()=>{this.w.capF=GATE2;this.gate=2;this.w.capB=-14;this.w.seed+=9;const c=this.slot();for(let i=c-14;i<c+24;i++)if(i!==c)this.w.drop(i);this.w.prints.forEach(m=>m.visible=false);this.w.sign.visible=false;this.w.set(c+1,{mod:'A',lamp:{on:.7,fl:false}});this.placeAct2();this.w.dirty=true});
      this.after(3.1,()=>{au.t.cover=0;au.t.sil=0;au.t.bed0=.5;au.t.room=0;this.tween(.35,t=>this.black_=.18+t*.82);this.tween(1.5,t=>this.coverPose=1-ease(t),()=>{h.visible=false;this.handsOn=false;this.after(.5,()=>{if(this.state==='play')this.showOwn(1,.6,0,0)})})})})}
  // 二: 背を向けたままの頭だけが、こちらへ回る。dir=1 背後 / -1 前
  scareTurn(dir){const w=this.w,au=this.au,e=w.entity;this.moveLock=true;this.facing=1;w.fingers(9);w.turn(0);
    if(dir<0){this.dark=0;this.after(.09,()=>{this.dark=1});au.cut();Object.assign(e,{x:this.p.x*.6,z:this.p.z-1.42,ry:0,y:0});e.g.visible=true;const c=this.slot();w.set(c,{lamp:{on:.7}});w.set(c+1,{lamp:{on:.6}})}
    const yaw0=this.p.yaw,p0=this.p.pitch,ty=dir>0?yaw0+wrap(Math.PI-yaw0):yaw0+wrap(-yaw0),T0=dir<0?.75:.1;this.after(T0,()=>{this.lookLock=true;this.tween(.4,t=>{this.p.yaw=mix(yaw0,ty,ease(t));this.p.pitch=mix(p0,.21,ease(t))});au.headOn();
      const jerk=(t,a,b)=>this.after(t,()=>{au.play('bone'+(1+(R()*4|0)),{head:true,g:.95,rate:.8});this.tween(.09,q=>w.turn(mix(a,b,q)))});jerk(.18,0,.22);jerk(.50,.22,.45);jerk(.74,.45,1);this.scareLit=1;
      this.after(1.06,()=>{w.turn(1,true);au.play('inhale',{head:true,g:.95,dur:.92,rate:1.05});au.sub(52,27,.9,.8);const z0=e.z,x0=e.x;this.shake=1.3;this.tween(.12,t=>{e.z=mix(z0,this.p.z+dir*.70,t);e.x=mix(x0,this.p.x,t);e.y=-.20*t});this.tween(.86,t=>{this.g.p.smear.value=.035*t;this.g.p.red.value=t*.5;this.g.p.ca.value=.012+t*.11;this.burst2=1;this.dim=R()<(S.soft?.05:.32)?.12:1.35;e.y=-.20-.09*t+(R()-.5)*.012})});
      this.after(1.96,()=>{this.dark=0;this.black_=0;this.torchF=0;au.cut();w.turn(0);this.hideE();this.g.p.smear.value=0;this.g.p.red.value=0;this.g.p.ca.value=.012;this.dim=.8;this.p.pitch=0;this.scareLit=0});
      this.after(4.0,()=>{this.facing=0;if(dir>0)this.p.yaw=ty-Math.PI;this.look_.state='front';this.look_.staged=false;if(dir>0)this.look_.log.push({t:this.look_.backT,snap:this.look_.snap,ang:180});this.behind((i)=>w.drop(i));w.dirty=true;this.sinceLook=0;this.scene=null;au.t.room=0;au.t.rate=1;au.uncut(2.4);this.black_=1;this.dark=.0;this.lookLock=this.moveLock=false;this.after(.5,()=>{this.dark=1;au.play('click',{g:.6});this.whisper(9);this.after(1.0,()=>{if(this.state==='play')this.showOwn(.6,.27,0,.08)})})})})}
  /* ================= 前へ歩いている間の出来事 ================= */
  makeCues(){const au=this.au,w=this.w,d9=()=>this.beat<9||this.sinceLook<1.5,P=(d)=>[(R()-.5),1.2,this.p.z+d];const c=[
    [11,()=>au.play('metalgroan',{pos:P(-34),g:3,rate:.6,wet:1.6})],
    [22,()=>{const i=this.slot()+2;w.set(i,{lamp:{on:.9,fl:true}});au.play('glassp',{pos:[0,2.5,-i*L-2.5],g:.18,rate:1.6})}],
    [29,()=>au.play('creak1',{pos:P(10),g:1.3})],
    [36,()=>{const i=this.slot()+2;w.set(i,{mod:'B',door:{a:.9,win:0},lamp:{on:.95,fl:false}});const e=w.exts[0];Object.assign(e,{x:-1.75,y:0,z:-i*L-2.05,ry:5.2});e.g.visible=true;this.roll={t:-.05,n:0};au.play('creak2',{pos:[-1.4,1,e.z],g:.8})}],
    [42,()=>{const i=this.slot()-1;w.set(i,{lamp:{on:0}});w.set(i+1,{lamp:{on:0}});au.play('lampoff',{pos:P(3),g:1.4})}],
    [56,()=>{if(!w.chairs[0].g.visible){const i=this.slot()+3;w.set(i,{mod:'A',lamp:{on:1,fl:false}});this.chair(0,-.62,-i*L-2.6,1.15)}}],       // 背後で見た椅子が、先に来ている
    [63,()=>{const i=this.slot()+2;w.set(i,{mod:'C',door:{a:0,win:.2}});for(let k=0;k<3;k++)au.play('thud',{pos:[1.4,1.2,-i*L-2.5],g:.9,rate:1.5,delay:.6+k*.42});this.knock=i}],
    [77,()=>{for(let k=0;k<3;k++)au.play('drag',{pos:P(11-k*3.2),g:.9,delay:k*1.7,rate:1-k*.07})}],
    [97,()=>{if(this.handsOn)return 1;const i=this.slot()+3;w.set(i-1,{lamp:{on:.25,fl:false}});w.set(i,{mod:'B',door:{a:.95,win:0},sky:[.75,.90,1.30],lamp:{on:.8,fl:false}});const m=w.men[1];Object.assign(m,{x:-2.35,z:-i*L-3.05,ry:Math.PI/2,free:0,ph:0});m.head.rotation.y=0;w.walkMan(m,0,0);m.g.visible=true;this.roomM={i}}],
    [106,()=>{const i=this.slot()+3;w.set(i,{mod:'B',door:{a:.55,win:0},lamp:{on:.75,fl:false}});Object.assign(w.grip,{x:-1.268,z:-i*L-1.53,y:1.36,gone:0});w.grip.g.visible=true}],
    [116,()=>{this.silence=1;au.t.sil=1},()=>{}],[127,()=>{this.silence=0;au.t.sil=0;au.play('slam',{pos:P(16),g:1.2,wet:1.6})}],
    [133,()=>{if(this.look_.state!=='front')return 1;const i=this.slot()+4;for(let k=1;k<7;k++)w.set(this.slot()+k,{mod:'A',lamp:{on:k===4?1:.22,fl:false}});this.being(1,{front:true,f:this.beat});Object.assign(w.entity,{x:0,z:-i*L-2.3});this.frontE=i}],
    [144,()=>{if(d9()&&O(this.dist)<151)return 1;this.daru=1;w.exts.forEach((e,n)=>{Object.assign(e,{y:0,x:n%2?.84:-.84,z:this.p.z-6-n*1.25,ry:Math.PI,on:0});e.g.visible=true});const c=this.slot();for(let j=1;j<5;j++)w.set(c+j,{mod:'A',lamp:{on:j%2?.8:.45,fl:false}})}],
    [154,()=>{if(this.look_.state!=='front')return 1;au.cut();this.dark=0;this.after(.9,()=>au.uncut(.3));for(let k=0;k<15;k++)this.after(1.2+k*.135,()=>au.play('bare'+k%3,{pos:[(k%2-.5)*.4,.1,this.p.z+15-k*.93],g:1.5,wet:.9}));this.after(3.5,()=>{this.after(.6,()=>{au.play('breath',{pos:[.25,1.62,this.p.z+.45],g:1.1,wet:.1,ref:.6})});this.after(2.3,()=>{this.dark=1;au.play('click',{g:.8});if(this.daru)w.exts.forEach((e,n)=>{const s=n%2?1:-1,q=n>>1;Object.assign(e,{x:s*(.58+(q%2)*.40),z:this.p.z-3.6-q*.42,on:1});e.ry=Math.atan2(this.p.x-e.x,this.p.z-e.z)});for(let k=0;k<26;k++)this.print(k,k%2?1:-1,1+R()*.9,this.p.z-1.6-R()*9,(R()-.5)*1.4);const c=this.slot();for(let j=1;j<4;j++)w.set(c+j,{mod:'A',lamp:{on:.8,fl:false}})})})}],
    [166,()=>{this.shT=0;w.shadow.visible=true}],
    [178,()=>{for(let i=this.slot()+1;i<GATE2;i++)w.set(i,{decay:1,lamp:{c:[1,.42,.24],on:.62-.02*(i%3),fl:i%4===1}})}],
    [179,()=>{this.black(.35,()=>{this.winF={from:this.slot(),to:48}},1)}]];
    if(this.lap)c.unshift([6,()=>{if(this.look_.state!=='front')return 1;const i=this.slot()+4;w.set(i,{mod:'A',lamp:{on:1,fl:false}});this.showFront(17)}]);      // 二周目: 始めから、前に誰かいる
    return c.map(([d,f])=>({d:N(d),f}))}
  // 二度目の下駄箱の先に、赤い上履きが揃えてある。周を重ねると一足ずつ増える。見ていない間に、爪先がこちらを向く
  shoeStep(){const w=this.w,p=this.p,o=w.shoes;if(this.gate!==2||this.dist<100||this.dist>150){if(o[0].g.visible)o.forEach(s=>s.g.visible=false);return}
    const n=Math.min(o.length,1+this.lap),c=Math.cos(p.yaw),s=Math.sin(p.yaw);o.forEach((q,k)=>{if(k>=n){q.g.visible=false;return}const f=!q.g.visible;if(f)Object.assign(q,{x:k%2?-.80:.62,z:-117.6-k*.75});const dx=p.x-q.x,dz=p.z-q.z,m=Math.hypot(dx,dz)||1;if(f||(dx*s+dz*c)/m<.15)q.ry=Math.atan2(-dx,-dz);q.g.visible=true})}
  /* ================= 終幕: 役割の反転 ================= */
  beginFinale(delay=0){this.g.u.uTN.value=0;if(this.finale)return;const w=this.w,au=this.au;this.after(delay,()=>{
      if(this.finale)return;const F=this.finale={ph:'dark',k:0,t:0,caught:0,un:0};this.redEnd();this.state='finale';au.t.cic=0;this.w.mirror(0);this.w.big.visible=false;song(0);this.rev=null;this.scene=null;this.dark=0;this.torchOn=0;au.cut();this.moveLock=true;this.g.u.uTC.value.set(0,0,0);
      this.after(1.2,()=>{w.prints.forEach(m=>m.visible=false);w.mora.forEach(m=>m.visible=false);w.sign.visible=false;w.shadow.visible=false;w.entity.g.visible=false;w.grip.g.visible=false;w.shoes.forEach(s=>s.g.visible=false);w.chairs.forEach(c=>c.g.visible=false);w.exts.forEach(c=>c.g.visible=false);this.roll=this.winF=this.roomM=this.daru=w.fig=null;w.W.set(1,0,0,0);w.clearZones();w.slots.clear();w.seed+=5;const c=this.slot();w.capF=1e9;w.capB=c;w.voidB=true;this.p.yaw=wrap(this.p.yaw)*.0;this.p.pitch=0;
        for(let i=c-1;i<c+90;i++){const r=rng(i+w.seed);w.set(i,{mod:['A','B','A','C','A2','A','D','E'][r()*8|0],decay:.55,pat:0,lamp:{c:[.95,.95,.72],on:r()<.22?.10:.42+.25*r(),fl:r()<.12}})}
        const logs=this.look_.log.slice(0,-1).filter(l=>l.t>.25),pick=[...logs].sort((a,b)=>b.t-a.t).slice(0,3);F.turns=logs.filter(l=>pick.includes(l)).map(l=>({hold:clamp(l.t,1.1,2.3),snap:l.snap}));F.n=this.look_.count;if(!F.turns.length&&F.n>0)F.turns=[{hold:1.3,snap:false}];F.thr=[9.5,6.2,3.6].slice(3-F.turns.length)});
      this.after(3.0,()=>{const u=this.g.u;this.black_=1;this.showOwn(.27,0,.08,1,4.4);this.tween(4.3,t=>{const q=Math.sin(Math.min(1,t*1.02)*Math.PI);u.uTP.value.set(this.p.x,this.p.h+.55,this.p.z+.35);u.uTD.value.set(0,-.62,-.78).normalize();u.uTC.value.set(2.1*q,1.75*q,1.45*q)},()=>u.uTC.value.set(0,0,0))});
      this.after(2.4,()=>{au.headOn();au.play('chant',{head:true,g:.62,rate:.80})});
      this.after(7.7,()=>{const m=this.man=w.men[0];w.men.forEach(x=>{x.head.rotation.y=0});{const Z=this.p.z-9.6,i=Math.floor(-Z/L);for(let k=i-2;k<=i+1;k++)w.set(k,{mod:k===i?'A':w.get(k).mod,lamp:{on:k===i?.95:.12,fl:false}});Object.assign(m,{x:.06,z:Z,ry:0,free:0,ph:0})}m.g.visible=true;F.ph='sit';F.t=0;this.p.h=2.10;this.g.p.hood.value.set(0,1);this.tween(3.4,t=>this.g.p.hood.value.x=ease(clamp(t*1.15-.1))*.99);au.uncut(1.5);Object.assign(au.t,{sil:0,cover:0,bed0:.55,bed1:.12,bed2:0,hum:.5,room:0,rate:.97});this.after(.5,()=>au.play('click',{g:.6,pos:[0,2.4,m.z]}));this.after(1.2,()=>au.play('breath',{head:true,g:.45}));this.tween(1.6,t=>this.dark=t);this.black_=1;this.dim=1})})}
  // だるまさんがころんだ。今度は、こちらが鬼へ近づく側。振り返られた時に動いていると、灯を消して逃げられる
  finaleStep(dt){const F=this.finale,m=this.man,w=this.w,au=this.au,p=this.p;if(!F||!m||F.ph==='dark')return;const gap=p.z-m.z;F.t+=dt;let v=0;const mv=Math.hypot(p.vx,p.vz),go=ph=>{F.ph=ph;F.t=0};
    const step=()=>{m.sd=(m.sd||0)+v*dt;if(m.sd>.72){m.sd=0;au.play('step'+(R()*8|0),{pos:[m.x,.1,m.z],g:.95,wet:1})}},hush=()=>{au.t.bed0=.1;au.t.hum=.15},loud=()=>{au.t.bed0=.55;au.t.hum=.5;au.t.sil=0};
    if(F.ph==='sit'){if(F.t>5.3){m.lg.forEach(([a,b])=>{a.rotation.set(0,0,0,'XYZ');b.rotation.set(0,0,0)});m.y=0;this.moveLock=false;go('walk')}}      // 始まりの自分と同じように、毛糸を結ばれて座っていた人が立ち上がる
    else if(F.ph==='walk'){F.all=(F.all||0)+dt;v=gap>19?.35:.98;if(p.vz>-.8)v*=.22;if(F.all>70)v*=.4;const N_=F.turns.length;
      if(N_>2&&F.k===2&&!F.faked&&gap<F.thr[2]+1.9&&F.t>1.2){F.faked=1;go('fake');hush()}
      else if(F.k<N_&&gap<F.thr[F.k]&&F.t>1.2&&(F.k||F.all>2.6)){go('stop');hush()}
      else if(F.k>=N_&&gap<1.62){go('reach');this.reach()}}
    else if(F.ph==='fake'){m.head.rotation.y=.5*Math.sin(clamp(F.t/1.3)*Math.PI);if(F.t>1.3){m.head.rotation.y=0;loud();go('walk')}}   // 止まるだけで、振り返らない
    else if(F.ph==='stop'){const u=F.turns[F.k];if(F.t>(F.k?.85:1.5)){F.d=u.snap?.28:.72;F.dir=F.k%2?-1:1;go('turn')}}
    else if(F.ph==='turn'){m.ry=F.dir*Math.PI*ease(clamp(F.t/F.d));if(F.t>=F.d){au.t.sil=1;go('look')}}
    else if(F.ph==='look'){const h=F.turns[F.k].hold;m.head.rotation.x=.05*Math.sin(F.t*2);m.ry=F.dir*Math.PI+.17*Math.sin(F.t*2.6)*clamp(F.t);
      if(F.t>.24&&mv>.32){F.caught++;au.t.sil=0;this.moveLock=true;this.shake=.55;au.play('glassp',{pos:[m.x,1.4,m.z],g:.9,rate:.7});au.play('inhale',{pos:[m.x,1.5,m.z],g:1.6,wet:.6});F.gap=gap;call(F.caught>1?'また、見つかった':'見つかった');au.play('clang',{g:.5,rate:.62,wet:1});this.tween(1.0,t=>this.g.p.red.value=.75*(1-ease(t)));go('seen')}
      else if(F.t>h){F.un++;loud();go('ret')}}
    else if(F.ph==='seen'){m.ry=F.dir*Math.PI;if(F.t>1.05&&!F.off){F.off=1;this.dark=0;au.play('lampoff',{g:1.2});for(let k=0;k<9;k++)au.play('step'+(k%8),{pos:[0,.1,m.z-k*.9],g:1.1,delay:.12+k*.15,rate:1.2,wet:1})}
      if(F.t>2.1){F.off=0;m.ry=0;m.z=p.z-Math.min(F.gap+4.2,13);this.dark=1;au.play('click',{g:.5,pos:[0,2.4,m.z]});this.moveLock=false;loud();F.k++;go('flee')}}
    else if(F.ph==='flee'){v=2.5*clamp((2-F.t)/.8);if(F.t>2)go('walk')}
    else if(F.ph==='ret'){m.ry=F.dir*Math.PI*(1-ease(clamp(F.t/.6)));if(F.t>.6){m.ry=0;F.k++;const target=F.k<F.turns.length?F.thr[F.k]+1.5:2.9; // 見つからなければ、灯が落ちる間に、空間ごと近づく
        this.dark=0;au.play('lampoff',{g:.6,lp:2500});this.after(.22,()=>{this.dark=1;m.z=p.z-Math.min(p.z-m.z,target)});go('walk')}}
    else if(F.ph==='reach'){v=F.t<.8?.6:0;m.z=Math.max(m.z,p.z-1.62)}
    m.z-=v*dt;w.walkMan(m,v,dt);if(F.ph==='sit'){w.sitMan(m,ease(clamp((F.t-3.3)/1.7)));if(F.t>3.3&&!F.up){F.up=1;au.play('sheet',{pos:[m.x,.6,m.z],g:.5});au.play('step2',{pos:[m.x,.1,m.z],g:.8,delay:1.2})}}step();
    // たどってきた毛糸は、この人の足首から伸びている
    {const ms=Math.floor(-m.z/L),z1=-ms*L;if(F.ms!==ms){const o=F.ms??ms+40;for(let i=Math.min(o,ms);i<=Math.max(o,ms);i++)w.set(i,{line:i<ms?0:9,lineE:i<ms?0:9});F.ms=ms}
      w.tieTo(m,Math.max(z1,m.z+.6));w.tie.visible=m.g.visible}
    // 前の人の懐中電灯
    const c=Math.cos(m.ry),s=Math.sin(m.ry),u=this.g.u,tx=.17,tz=-.46;u.uTP.value.set(m.x+tx*c+tz*s,1.10+m.top.position.y+(m.y||0),m.z-tx*s+tz*c);u.uTD.value.set(-s,.0,-c);const facing=Math.cos(m.ry)<0;if(facing){const e=new T.Vector3(this.p.x,this.p.h-.15,this.p.z).sub(u.uTP.value).normalize();u.uTD.value.lerp(e,clamp(-c)).normalize();if(F.ph==='look'||F.ph==='seen')u.uTD.value.y-=.62*clamp(F.ph==='seen'?1:F.t/.35);u.uTD.value.normalize()}else{u.uTD.value.y=-.10+.03*Math.sin(m.ph);if(F.ph==='walk')F.lt=1}{const q=F.ph==='sit'?.30:F.ph==='turn'||F.ph==='look'?(F.lt=(F.lt??1)+(.30-(F.lt??1))*(1-Math.exp(-dt*7))):F.ph==='seen'?(F.t>1.05?0:F.t>.55?(R()<.5?.15:1.5):1.5):F.ph==='flee'&&F.t<.5?R():1;u.uTC.value.set(20*q,18*q,13.5*q)}
    const q=u.uTP.value.clone().project(this.g.cam),gl=this.g.p.glare.value,k=clamp(u.uTD.value.dot(new T.Vector3().subVectors(this.g.cam.position,u.uTP.value).normalize()));gl.set(q.x*.5+.5,q.y*.5+.5,q.z<1&&facing?Math.pow(k,10)*clamp(6/Math.max(gap,2.2),.4,1.3)*(F.ph==='look'||F.ph==='seen'?mix(.05,.004,clamp(F.t/.35)):.05):0,0)}
  // 最後: 自分の手が、前の人の目を覆う
  reach(){const F=this.finale,w=this.w,au=this.au,m=this.man;this.moveLock=this.lookLock=true;const y0=this.p.yaw,p0=this.p.pitch;this.tween(1.1,t=>{this.p.yaw=mix(y0,y0-wrap(y0),ease(t));this.p.pitch=mix(p0,-.20,ease(t))});au.t.bed0=0;au.t.hum=.1;au.t.bed2=.3;
    {const h0=this.p.h,x0=this.p.x;this.after(1.0,()=>{const z0=this.p.z-m.z;this.tween(1.75,t=>{const e=ease(t);this.p.z=m.z+mix(z0,.60,e);this.p.h=mix(h0,1.80,e);this.p.x=mix(x0,m.x,e)})})}
    this.after(.9,()=>{this.own=null;w.wrapHands(1);w.hands.visible=true;w.hm.uniforms.uHu.value=0;this.sleeve(1);w.cm.uniforms.uTint.value.multiplyScalar(.42);w.hm.uniforms.uTint.value.set(.84,1.0,1.12);this.reachK=0;this.tween(2.5,t=>this.reachK=t)});this.after(1.7,()=>au.play('breath',{head:true,g:.5}));
    this.after(2.95,()=>{this.tween(.5,t=>m.head.rotation.y=-ease(t)*1.0)});
    this.after(3.42,()=>{this.black_=0;this.dark=0;au.cut();au.headOn();au.play('cover',{head:true,g:1.1});w.hands.visible=false;w.wrapHands(0);m.g.visible=false;this.g.u.uTC.value.set(0,0,0);this.g.p.glare.value.z=0;this.g.p.hood.value.y=0;this.state='end'});
    this.after(5.6,()=>au.play('dareda',{head:true,g:.85}));
    this.after(9.0,()=>{S.last=clamp(F.n,0,10);S.done=(S.done|0)+1;save();const E=$('end');E.querySelector('p').textContent=endLine(F.n,F.caught,F.turns.length,S.done);this.onUI.end(true);document.exitPointerLock?.();document.body.style.cursor='';setTimeout(()=>E.querySelector('h1').classList.add('on'),300);setTimeout(()=>{E.querySelector('p').classList.add('on');this.canLeave=true},4200)});
    this.after(36,()=>{if(this.state==='end')this.toTitle()})}
  /* ================= 毎フレーム ================= */
  frame(dt){const {g,w,p,au,keys:K}=this;this.time=(this.time||0)+dt;g.u.uTime.value=this.time;
    for(let i=0;i<this.timers.length;i++){const t=this.timers[i];t.t-=dt;if(t.t<=0){this.timers.splice(i--,1);t.f()}}
    for(let i=0;i<this.tweens.length;i++){const t=this.tweens[i];t.t+=dt;const k=clamp(t.t/t.d);t.f(k);if(k>=1){this.tweens.splice(this.tweens.indexOf(t),1);i--;t.done&&t.done()}}
    const live=this.state==='play'||this.state==='finale';if(this.state==='play'){this.introStep(dt);this.mirrorStep(dt);this.revStep(dt);this.shoeStep()}this.ownStep(dt);if(live)this.move(dt);this.gid=live?this.guideId(dt):'';guide(S.guide||this.gid==='click'?this.gid:'',this.touch?'touch':this.drag?'drag':'');if(this.state==='play')this.direct(dt);if(this.state==='finale')this.finaleStep(dt);
    // カメラ
    const c=g.cam;this.shake*=Math.exp(-dt*4.2);const sh=this.shake*.022;let bx=0,by=0,br=0;if(live){bx=Math.sin(p.ph*Math.PI)*.014*p.bob;by=-Math.abs(Math.cos(p.ph*Math.PI))*.030*p.bob;br=Math.sin(p.ph*Math.PI)*.0032*p.bob}else if(this.state==='title'){by=Math.sin(this.time*.5)*.012;bx=Math.sin(this.time*.31)*.02}
    const breath=Math.sin(this.time*1.35)*.0035;c.position.set(p.x+bx*Math.cos(p.yaw)+(R()-.5)*sh,p.h+by+breath+(R()-.5)*sh,p.z-bx*Math.sin(p.yaw));c.rotation.set(p.pitch+(R()-.5)*sh*.8,p.yaw+(R()-.5)*sh*.8,br+(R()-.5)*sh,'YXZ');if(c.fov!==S.fov){c.fov=S.fov;c.updateProjectionMatrix()}c.updateMatrixWorld(true);
    // 自分の懐中電灯(少し遅れて追う)
    if(this.state!=='finale'&&this.state!=='end'){this.torchF+=((this.torchOn?1:0)-this.torchF)*(1-Math.exp(-dt*2.4));const kk=1-Math.exp(-dt*11);this.sm.yaw+=(p.yaw-this.sm.yaw)*kk;this.sm.pitch+=(p.pitch-this.sm.pitch)*kk;const y=this.sm.yaw+Math.sin(this.time*.9)*.012,q=this.sm.pitch-.045+Math.sin(p.ph*Math.PI*2)*.008*p.bob,u=g.u,cy=Math.cos(p.yaw),sy=Math.sin(p.yaw);
      u.uTP.value.set(p.x+.24*cy-.05*sy,p.h-.30+by,p.z-.24*sy-.05*cy);u.uTD.value.set(-Math.sin(y)*Math.cos(q),Math.sin(q),-Math.cos(y)*Math.cos(q));g.noSh=!!this.scareLit;if(this.scareLit){u.uTD.value.set(-Math.sin(p.yaw)*.97,.20,-Math.cos(p.yaw)*.97).normalize();u.uTP.value.set(p.x+.05,p.h+.03,p.z)}const t=(this.scareLit?.13:1)*(this.state==='title'?0:1)*this.torchF*this.torchF*(this.dark<.05?.5:1)*(this.intro?.42:1)*(this.own?1-.90*clamp(Math.min(this.own.t/.22,(this.own.d-this.own.t)/.22)):1)*(this.nearK=(this.nearK??1)+((w.entity.g.visible&&!this.scareLit&&Math.abs(w.entity.z-p.z)<2.4?.95:1)-(this.nearK??1))*Math.min(1,dt*20));u.uTC.value.set(15*t,13.8*t,10.8*t);u.uTN.value=this.scareLit||this.handsOn?0:1}
    w.fwd=Math.cos(p.yaw)>0;w.update(p.z,this.time,dt);
    if(w.hands.visible)this.poseHands();
    g.p.exp_.value=S.bri*2.85;g.p.black.value=this.black_;
    // 音
    const cur=this.slot(),ls=[];for(let i=cur-2;i<=cur+2;i++){const s=w.slots.get(i);if(s&&i<w.capF&&i>=w.capB)ls.push({z:-i*L-2.5,v:Math.min(1.2,s.lv||0),d:Math.abs(-i*L-2.5-p.z),r:.97+(i*37%7)*.01})}ls.sort((a,b)=>a.d-b.d);au.frame({p:[c.position.x,c.position.y,c.position.z],f:[-Math.sin(p.yaw)*Math.cos(p.pitch),Math.sin(p.pitch),-Math.cos(p.yaw)*Math.cos(p.pitch)]},ls);
    if(!this.noRender)g.render()}
  poseHands(){const {hl,hr,hands}=this.w;const set=(m,s,x,y,z,rx,ry,rz)=>{m.position.set(s*x,y,z);m.rotation.set(rx,s*ry,s*rz)};
    if(this.peek&&!this.own){const k=this.peek.k;for(const [m,s] of [[hl,-1],[hr,1]]){m.scale.set(s<0?1:-1,1,1);set(m,s,mix(.62,.405,k)+.004*Math.sin(this.time*7+s*2),mix(-.12,-.06,k)+(s>0?-.02:.015),mix(-.10,-.235,k),0,mix(-.7,-.22,k),mix(1.05,1.22,k)+.03*Math.sin(this.time*3+s))}return}
    if(this.own){const o=this.own,k=ease(clamp(o.t/.8))*ease(clamp((o.d-o.t)/.7));for(const [m,s] of [[hl,-1],[hr,1]]){m.scale.set(s<0?1:-1,1,1);set(m,s,.165+.004*Math.sin(o.t*3+s),mix(-.72,-.235,k)+.005*Math.sin(o.t*2.3+s),-.62,-.32,-.18,.10+.03*Math.sin(o.t*1.7))}return}
    if(this.state==='finale'){      // 前の人の頭を、左右から包む。指は顔の前へ回りこむ
      const t=this.reachK||0,a=ease(clamp(t/.62)),b=ease(clamp((t-.55)/.45)),V=this._rv||(this._rv=[0,1,2,3].map(()=>new T.Vector3()).concat(new T.Matrix4())),[X,F,N_,,M4]=V;
      F.set(mix(.02,.30,b),mix(.75,.10,a),-1).normalize();N_.set(1,0,mix(.0,.30,b));N_.addScaledVector(F,-N_.dot(F)).normalize();X.crossVectors(F,N_);M4.makeBasis(X,F,N_);
      for(const [m,s] of [[hl,-1],[hr,1]]){m.scale.set(-s,1,1);m.quaternion.setFromRotationMatrix(M4);if(s>0){m.quaternion.y*=-1;m.quaternion.z*=-1}m.position.set(s*mix(mix(.30,.185,a),.125,b),mix(-.62,-.085,a)+.004*Math.sin(this.time*2+s),mix(-.36,-.50,a))}return}
    const k=this.coverPose||0;for(const [m,s] of [[hl,-1],[hr,1]]){m.scale.set(s<0?1:-1,1,1);const j=.003*Math.sin(this.time*9+s*2)*k;set(m,s,mix(.52,.300,k)+j,mix(-.10,-.075,k)+(s>0?-.016:.012),mix(.10,-.205,k),0,mix(-.9,-.12,k),mix(1.05,1.17,k))}}
  move(dt){const {p,keys:K,w,au}=this;let f=(K.KeyW||K.ArrowUp?1:0)-(K.KeyS||K.ArrowDown?1:0)-this.joy[1],s=(K.KeyD?1:0)-(K.KeyA?1:0)+this.joy[0];const tr=(K.ArrowLeft?1:0)-(K.ArrowRight?1:0);if(tr)this.look(tr*2.1*dt,0);this.spinStep(dt);const run=(K.ShiftLeft||K.ShiftRight)&&this.state==='play';if(run&&(f||s))this.ran=true;const n=Math.hypot(f,s);if(n>1){f/=n;s/=n}if(this.moveLock)f=s=0;
    const fin=this.state==='finale',sp=(fin?1.85:run?2.65:1.85)*(f<0?.62:1),cy=Math.cos(p.yaw),sy=Math.sin(p.yaw),tx=(-sy*f+cy*s*.8)*sp,tz=(-cy*f-sy*s*.8)*sp,k=1-Math.exp(-dt*(n>.05?6:9));p.vx+=(tx-p.vx)*k;p.vz+=(tz-p.vz)*k;
    const z0=p.z,x0=p.x;const Z=this.state==='play'?w.zoneShape(this.slot()):null;p.x+=p.vx*dt;p.z+=p.vz*dt;if(Z)this.confine(Z);else p.x=clamp(p.x,-.88,.88);
    const lo=-w.capF*L+.55;if(w.capF<1e8&&p.z<lo)p.z=lo;const hi=(w.voidB||w.capB>this.slot()-3)?-w.capB*L-.55:1e9;if(p.z>hi)p.z=Math.max(z0<hi?z0:hi,hi);
    if(fin&&this.man&&this.finale.ph!=='dark'){p.z=Math.max(p.z,this.man.z+(this.finale.ph==='reach'?.5:1.5));if(p.z>this.finZ){p.z=this.finZ}this.finZ=Math.min(this.finZ??1e9,p.z+1.5)}
    if(!Z)for(const o of [...w.chairs,...(w.entity.g.visible?[w.entity]:[])])if(o.g.visible){const dx=p.x-o.x,dz=p.z-o.z,d=Math.hypot(dx,dz),r=o===w.entity?.55:.50;if(d<r&&d>1e-4){const room=o.x>0?-1:o.x<0?1:(dx<0?-1:1),fit=.88-Math.abs(o.x)>=r,sd=fit&&Math.abs(dx)>.05?Math.sign(dx):room;if(sd*p.vx<0){p.x=x0;p.vx=0}if(sd*dx<0||Math.abs(dx)<.05){p.x+=sd*dt*1.3;p.z=z0}else{p.x=clamp(o.x+dx/d*r+sd*dt*.35,-.88,.88);p.z=o.z+dz/d*r}}}
    const v=Math.hypot(p.x-x0,p.z-z0)/dt;p.bob+=(clamp(v/1.5)-p.bob)*(1-Math.exp(-dt*7));p.ph+=v*dt/.78;const st=Math.floor(p.ph+.5);
    if(st!==this.lastSt&&v>.2){this.lastSt=st;this.footstep(fin)}
    this.hushT=Math.max(0,(this.hushT||0)-dt);this.au.t.hush=this.hushT>0&&v<.15&&this.look_.state==='front'&&!this.look_.staged&&this.state==='play'?1:0;if(v<.15){this.still+=dt;if(this.still>.12&&this.walked>2.2){this.extraSteps();this.walked=0}}else{this.still=0;this.walked=(this.walked||0)+v*dt;this.heardW+=v*dt}
    if(this.state==='play')this.crossLeg()}
  footstep(fin){const p=this.p,au=this.au,r=R()*8|0;if(fin){au.play('bare'+(R()*3|0),{g:.16,wet:.3,lp:900});return}au.play('step'+r,{g:.42*(this.silence?.5:1),wet:this.silence?0:.75,rate:.96+R()*.08});
    if((this.beat>=1||O(this.dist)>52)&&this.look_.state==='front'&&!this.look_.staged&&!this.silence&&!this.gateFront){const D=this.heard(),lag=[.03,.05,.10,.15,.2,.24,.27,.3,.33,.36,.36][this.beat];au.play((this.beat>=7?'bare':'step')+(this.beat>=7?R()*3|0:(r+3)%8),{pos:[(st=>st?.2:-.2)(r&1),.1,p.z+D],g:this.beat>=7?.9:.62,delay:lag+R()*.02,rate:.88})}}
  // 立ち止まると、うしろの足音だけが少し余る。近いほど大きく、響きが消えて生々しくなる。最後は、耳元で一歩だけ。振り返りかけると止む
  extraSteps(){if((this.beat<1&&O(this.dist)<52)||this.look_.state!=='front'||this.silence||this.gateFront||this.state!=='play'||this.dark<.5)return;const b=this.beat,near=clamp(1-this.heard()/13),last=b>=8,n=last?1:b<3?2:3,D=last?.55:this.heard();this.hushT=last?1.9:.9+n*.7;
    for(let k=0;k<n;k++)this.after(last?.85:.42+k*(.52+k*.10),()=>{if(this.look_.state!=='front'||this.look_.staged||this.still<.1||this.state!=='play')return;this.au.play((b>=7?'bare':'step')+(k%3),{pos:[(k%2?.22:-.22)+this.p.x,.1,this.p.z+Math.max(.5,D-k*(.35+D*.05))],g:last?1.25:1.75-.25*near,rate:last?.80:.86,wet:last?.1:.9-.65*near})})}
  /* 振り返りの検知結果と、距離による進行をつなぐ */
  direct(dt){const {p,w,au}=this,lk=this.look_,zn=this.zoneStep(dt);if(!zn)for(const e of lk.update(p.yaw,dt)){if(e==='leave')this.leave();if(e==='back')this.seeBack();if(e==='front')this.returnFront();if(e==='cancel'&&this.scene){if(this.scene.beat&&this.scene.beat!==6&&this.scene.beat!==10){this.beat=this.scene.beat-1}if(this.scene.beat===6){w.capB=-14;w.prints.forEach(m=>m.visible=false);this.beat=5}if(this.scene.beat===10){this.beat=9;w.voidB=false;w.capB=-14}this.hideE();this.scene=null}}
    if(lk.state==='back'){this.scene?.gaze?.(lk.backT,dt);
      // 見つめ続けると、灯が遠くから順に死んでいく
      if((lk.backT>5||this.dieArm)&&this.dark>.5&&!this.lookLock&&this.beat>0&&this.beat!==6&&this.beat!==10){if(this.dieB>1e8){this.dieB=46;this._ds=0}this.dieB-=dt*11.5;const q=Math.floor(this.dieB/5);if(q!==this._ds){this._ds=q;au.play('lampoff',{pos:[0,2.4,p.z+Math.max(2,this.dieB)],g:1.3})}if(this.dieB<-3){this.dieB=1e9;this.dieArm=false;lk.backT=-6;this.dark=0;this.torchF=0;au.cut();this.hideE();w.W.set(1,0,0,0);this.after(1.1,()=>{au.uncut(.2);au.play('breath',{pos:[p.x+.2,1.65,p.z-.5],g:1.0,wet:.1,ref:.6})});this.after(3.2,()=>{this.dark=1;this.behind((i,k)=>w.set(i,{mod:'A',lamp:{on:k<2?.5:0}}));for(let k=0;k<30;k++)this.print(k,k%2?1:-1,.8+R()*1.1,p.z+1.8+R()*8,(R()-.5)*2)})}}
    }else this.sinceLook+=dt;
    if(this.menSync)for(let k=0;k<3;k++){const m=w.men[k];const f=k===0?m.free||0:0;m.ry=p.yaw-f*Math.PI}
    {const m=this.menSync?w.men[0]:this.frontMan;if(m&&m.g.visible&&this.dark>.05){w.tieTo(m,m.z+(this.menSync?-1.7:1.7));w.tie.visible=true;this.tied=1}else if(this.tied){this.tied=0;w.tie.visible=false}}      // 後ろに立つ人の足首にも、同じ毛糸
    if(this.pq&&this.passOK()){const nb=this.pq;this.pq=0;this.pass(nb)}this.peekStep(dt);
    // 前進の記録・引き返しへの応答
    const d=this.dist,od=O(d);if(d>this.maxD)this.maxD=d;
    if(this.maxD-d>7.5&&!zn&&!this.flip&&!this.lookLock&&this.gate<3&&d>3){this.flip=true;this.dark=0;this.torchF=0;au.play('lampoff',{g:1});au.cut();this.after(.75,()=>{ // 戻ったはずの道が、進むべき道になっている
        const c=this.slot(),o=-p.z-c*L;p.z=-(c*L+(L-o));p.yaw+=Math.PI;this.sm.yaw+=Math.PI;p.vx*=-1;p.vz*=-1;p.x*=-1;this.inDesk();this.deskD=0;this.redEnd();w.clearZones();for(let i=c-14;i<c+20;i++)w.slots.delete(i);w.seed+=3;if(this.gate<2&&c<9)w.placeBend(10);if(this.gate===2){if(c<27)w.placeRoom(28);if(c<40)w.placeBend(41)}w.capB=-14;this.hideE();w.chairs.forEach(c=>c.g.visible=false);w.exts.forEach(c=>c.g.visible=false);w.men.forEach(m=>m.g.visible=false);this.menSync=false;this.roll=this.winF=this.roomM=this.daru=w.fig=null;w.mora.forEach(m=>m.visible=false);w.W.set(1,0,0,0);w.voidB=false;w.dirty=true;this.scene=null;const log=lk.log,n=lk.count;log.push({t:Math.max(1,lk.backT),snap:false,ang:180});lk.state='front';lk.staged=false;lk.ang=0;this.maxD=this.dist;this.sinceLook=0;this.dieB=1e9;au.t.room=0;au.t.rate=1;this.after(.25,()=>{this.dark=1;au.uncut(.8);au.play('click',{g:.8});this.flip=false;if(this.beat)this.whisper(this.beat)})})}
    if(lk.state==='front'&&!this.lookLock&&this.dark>.5){for(let i=0;i<this.cues.length;i++){const c=this.cues[i];if(d>=c.d){if(c.f()===1)break;this.cues.splice(i,1);break}}}
    this.invite(d);this.forward(dt);this.redStep(dt);
    // 背景音の推移
    au.t.cic=lk.state==='back'||this.silence||this.sinceLook<3?0:clamp((74-od)/40);
    if(lk.state==='front'&&au.t.cover===0){const q=od<45?0:od<92?1:od<150?2:3;au.t.hum=[.55,.5,.42,.3][q];if(!this.silence){au.t.bed0+=([.95,.8,.55,.35][q]-au.t.bed0)*dt*.6;au.t.bed2+=([0,.1,.35,.75][q]-au.t.bed2)*dt*.4}const s=w.slots.get(this.slot());if(s)au.t.room=s.mod==='E'||s.mod==='H'?1:this.gateFront&&this.gate===1?3:0}
    // 扉を叩く音は、横に来ると止む。開いた扉の縁の手は、見ようとすると引っ込む
    if(this.knock!=null&&d>this.knock*L-1.5){const i=this.knock;this.knock=null;this.after(4.2,()=>{w.set(i,{door:{a:.5,sp:.9}});au.play('creak2',{pos:[1.4,1,-i*L-2.5],g:1.3})})}
    const G=w.grip;if(G.g.visible){const dx=G.x-p.x,dz=G.z-p.z,a=Math.abs(wrap(Math.atan2(-dx,-dz)-p.yaw)),D=Math.hypot(dx,dz);if(!G.gone&&(D<4.2||(a<.10&&D<9))){G.gone=.001;au.play('sheet',{pos:[G.x,1.3,G.z],g:.35,lp:1400});au.play('creak2',{pos:[G.x,1,G.z],g:.9,delay:.1,rate:1.3});w.set(Math.floor(-G.z/L),{door:{a:0,sp:2.2}})}if(G.gone){G.gone+=dt;G.x=-1.268-G.gone*2.2;if(G.gone>.25)G.g.visible=false}}
    // 前方に立つ存在。近づくと、灯の明滅の間にいなくなる
    if(this.frontE!=null&&lk.state==='front'){const e=w.entity;if(p.z-e.z<8.5){const i=this.frontE;this.frontE=null;w.set(i,{lamp:{on:0}});au.play('lampoff',{pos:[0,2.4,e.z],g:1.2});this.after(.55,()=>{if(!this.facing)this.hideE();w.set(i,{lamp:{on:.9}});au.play('click',{pos:[0,2.4,e.z],g:1})})}}else if(this.frontE!=null)this.frontE=null;
    // 自分の影の隣に、もう一つ
    if(w.shadow.visible){this.shT+=dt;const t=this.shT,m=w.shadow,u=m.userData;m.material=t>1.8&&t<7.2?u.m2:u.m1;m.material.uniforms.uOp.value=.9*clamp(t/1.2)*clamp((9-t)/1.5);m.position.set(p.x*.5,.005,p.z-3.1);if(Math.abs(t-1.8)<dt)this.black(.12,null,0);if(Math.abs(t-7.2)<dt)this.black(.12,null,0);if(t>9||lk.state==='back')m.visible=false}
    // 突き当たり。「振り返るな」と書かれた壁は、振り返らなければ開かない
    const cap=this.gate===1?GATE1:GATE2;this.gateFront=this.gate<3&&d>cap*L-9;
    if(this.gate<3&&d>cap*L-48&&!w.sign.visible&&lk.state==='front'){const m=w.sign;w.wallDecal(m,0,1.55,-cap*L+.006,0);w.signText(this.lap&&this.gate===1);m.userData.b=null;m.position.set(0,1.55,-cap*L+.008);m.rotation.set(0,0,0);m.visible=true;for(let i=cap-2;i<cap;i++)w.set(i,{mod:'A',lamp:{on:i===cap-1?1:.45,fl:false,...(this.gate===2?{c:[1,.42,.24]}:{})}})}
    // 一つ目の行き止まりに入ると、背後で戸が閉まる。だから、振り返ると壁がある
    if(this.gate===1&&!this.shutS&&d>cap*L-5.4&&lk.state==='front'&&this.dark>.5){this.shutS=1;au.play('drag',{pos:[.8,1,p.z+3.6],g:1.3,rate:1.25,wet:1});this.after(.55,()=>{au.play('slam',{pos:[0,1.2,p.z+3],g:1.7,wet:1.2});au.play('thud',{pos:[0,1.2,p.z+3],g:1.2,rate:.7});this.shake=.55;const s=this.slot(),v=w.get(s).lamp.on;w.set(s,{lamp:{on:v*.25}});this.after(.16,()=>w.set(s,{lamp:{on:v}}));this.after(.30,()=>w.set(s,{lamp:{on:v*.4}}));this.after(.42,()=>w.set(s,{lamp:{on:v}}))})}
    if(this.gateFront&&d>cap*L-3.2&&lk.state==='front'&&this.dark>.5&&!w.hands.visible&&!(this.scene&&this.scene.beat===6)){this.gateT+=dt;if(this.gateT>4&&!this.gk){this.gk=1;au.play('furi',{pos:[.3,1.6,p.z+1.6],g:.8})}if(this.gateT>8&&this.gk===1){this.gk=2;for(let k=0;k<4;k++)au.play('step'+k,{pos:[0,.1,p.z+6-k*1.1],g:1,delay:k*.7})}
      if(this.gateT>14){this.gateT=0;this.gk=0;if(this.gate===1){this.beat=Math.max(this.beat,6);this.scareHands()}else{this.gate=3;this.beginFinale(0)}}}
  }
}
