// 曲がり角と教室で、でたらめに動いても壁を抜けず、そのあと必ず先へ進めること: node test/zfuzz.mjs seed 回数
import {open} from './h.mjs';const {b,p,err}=await open();
console.log(await p.evaluate(([seed,N])=>{const G=__G,D=1/60;let s=seed*7919+1;const R=()=>(s=(s*16807)%2147483647)/2147483647;const out=[],bad=[];let inside=0,legs=0,flips=0,mx=0;
 for(let n=0;n<N;n++){const [z,beat,gate,end]=[[43,3,1,61],[133,7,2,156],[196,9,2,216]][n%3];G.toTitle();G.start();G.noRender=true;for(let i=0;i<115;i++)G.frame(D);
  G.w.capF=gate===1?21:47;G.gate=gate;G.beat=beat;if(gate>1)G.placeAct2();G.ign=9;G.p.z=-z;G.maxD=z;G.cues=[];let next=0,leg=0,yt=0,W=1,why='';
  for(let i=0;i<60*18;i++){if(i>=next){next=i+20+R()*100;yt=(G.path||0)+(R()<.55?(R()-.5)*1.6:(R()-.5)*6.4);W=R()<.85?1:0;G.keys.ShiftLeft=R()<.4?1:0;G.joy=[R()<.4?R()*2-1:0,0]}
   if(!G.lookLock&&!G.spin)G.p.yaw+=(yt-G.p.yaw)*.12;G.keys.KeyW=W;const l0=G.w.leg;G.frame(D);if(l0!==G.w.leg){legs++;yt=G.p.yaw}
   const Z=G.w.zoneShape(G.slot());if(G.flip)flips+=D;if(Z){inside++;const y=G.p.z+Z.k*5;if(!Z.rects.some(([a,b,c,d])=>G.p.x>=a-.02&&G.p.x<=b+.02&&y<=c+.02&&y>=d-.02))why='outside '+[G.p.x.toFixed(2),y.toFixed(2)]}else if(Math.abs(G.p.x)>.9&&G.w.leg===0)why='wall '+G.p.x.toFixed(2)+'@'+G.dist.toFixed(1);if(!isFinite(G.p.x+G.p.z+G.p.yaw))why='nan';if(why)break}
  G.joy=[0,0];G.keys.ShiftLeft=0;let t=0;while(!why&&t<60&&G.dist<end&&G.state==='play'){t+=D;const a=((G.p.yaw-(G.path||0)+Math.PI)%6.28318531+6.28318531)%6.28318531-Math.PI;if(!G.lookLock&&!G.spin)G.p.yaw-=Math.sign(a)*Math.min(Math.abs(a),.06);G.keys.KeyW=Math.abs(a)<.6?1:0;G.frame(D)}
  if(!why&&t>=60)why='stuck@'+G.dist.toFixed(1)+' '+[G.p.x.toFixed(2),G.inZone,G.w.leg,G.lookLock,!!G.scene];mx=Math.max(mx,t);G.keys.KeyW=0;if(why)bad.push([n%3,n,why])}
 return JSON.stringify({N,bad:bad.length,insideSec:(inside/60)|0,legs,flips:flips|0,maxSec:mx.toFixed(1),list:bad.slice(0,8)})},[+process.argv[2]||1,+process.argv[3]||60]));console.log(err.slice(0,3));await b.close();
