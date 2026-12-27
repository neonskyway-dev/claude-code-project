// 二つ目の角の先(紅い廊下と毛糸)を歩いて撮る
import {open,shot,run} from './h.mjs';const {b,p,err}=await open();
await p.evaluate(()=>{const G=__G;G.start();G.w.capF=51;G.gate=2;G.beat=9;G.placeAct2();G.ign=9;G.p.z=-198;G.maxD=198;G.look_.count=5;G.lookAcc=9;G.cues=G.cues.filter(c=>c.d>230)});await run(p,1.9);
const steer='if(!G.lookLock&&!G.spin){const a=((G.p.yaw-(G.path||0)+Math.PI)%6.2832+6.2832)%6.2832-Math.PI;G.p.yaw-=Math.sign(a)*Math.min(Math.abs(a),.05)}';
for(let i=0;i<16;i++){await run(p,i<2?2.4:i<3?1.4:1.1,{KeyW:1},steer);await shot(p,'r_'+i);console.log(i,await p.evaluate(()=>[__G.dist.toFixed(1),__G.red?.e,__G.w.entity.g.visible,__G.w.th?.filter(t=>t.k).length].join()))}
console.log(err.slice(0,3));await b.close();
