// 曲がり角と教室を歩いて撮る: node test/zones.mjs k1|room|k2
import {open,shot,run} from './h.mjs';const m=process.argv[2];const {b,p,err}=await open();
const [z,beat,gate,n,dt]={k1:[44,3,1,9,.8],room:[136,7,2,12,1],k2:[196,9,2,9,.8]}[m];
await p.evaluate(([z,beat,gate])=>{const G=__G;G.start();G.w.capF=gate===1?21:47;G.gate=gate;G.beat=beat;if(gate>1)G.placeAct2();G.ign=9;G.p.z=-z;G.maxD=z;G.look_.count=5;G.lookAcc=9;G.cues=[];},[z,beat,gate]);await run(p,1.9);
const steer='if(!G.lookLock&&!G.spin){const a=((G.p.yaw-(G.path||0)+Math.PI)%6.2832+6.2832)%6.2832-Math.PI;G.p.yaw-=Math.sign(a)*Math.min(Math.abs(a),.05)}';
for(let i=0;i<n;i++){await run(p,dt,{KeyW:1},steer);await shot(p,`z_${m}${i}`)}
console.log(m,await p.evaluate(()=>JSON.stringify([__G.dist.toFixed(1),__G.p.x.toFixed(2),__G.w.leg,__G.inZone,__G.gid])));
if(m!=='room'){await run(p,2.2,{KeyW:1});await run(p,1.6,{KeyW:0},'if(t===0)G.turnAround()');await shot(p,`z_${m}back`)}
console.log(err.slice(0,3));await b.close();
