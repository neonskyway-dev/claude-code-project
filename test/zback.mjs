// 教室の中と角のすぐ先で、体ごと振り返った絵を撮る
import {open,shot,run} from './h.mjs';const {b,p,err}=await open();
const set=(z,beat,gate)=>p.evaluate(([z,beat,gate])=>{const G=__G;G.toTitle();G.start();G.w.capF=gate===1?21:51;G.gate=gate;G.beat=beat;if(gate>1)G.placeAct2();G.ign=9;G.p.z=-z;G.maxD=z;G.look_.count=5;G.lookAcc=9;G.cues=[]},[z,beat,gate]);
const steer='const a=((G.p.yaw-(G.path||0)+Math.PI)%6.2832+6.2832)%6.2832-Math.PI;G.p.yaw-=Math.sign(a)*Math.min(Math.abs(a),.05)';
const until=(c)=>p.evaluate(([c,s])=>{const G=__G,f=new Function('G',s),q=new Function('G','return '+c);G.noRender=true;G.keys.KeyW=1;for(let i=0;i<3000&&!q(G);i++){f(G);G.frame(1/60)}G.keys.KeyW=0;G.noRender=false;return [G.dist.toFixed(1),G.p.x.toFixed(2),G.inZone,G.w.leg]},[c,steer]);
await set(136,7,2);await run(p,1.9);console.log(await until('G.dist>146.6&&G.p.x<-3'));await run(p,.7,{KeyW:0},'G.p.yaw+=(Math.PI-G.p.yaw)*.2');await shot(p,'zb0');await run(p,1,{},'G.p.yaw+=(2.2-G.p.yaw)*.2');await shot(p,'zb1');
console.log(await until('G.dist>153.5'));await run(p,1.6,{},'if(t===0)G.turnAround()');await shot(p,'zb2');
await set(44,3,1);await run(p,1.9);console.log(await until('G.w.leg===1&&G.dist>55.8'));await run(p,.8,{KeyW:0},'G.p.yaw+=(Math.PI-G.p.yaw)*.2');await shot(p,'zb3');
await run(p,2.0,{KeyW:1},'G.p.yaw+=((G.w.leg?Math.PI:Math.PI/2)-G.p.yaw)*.2');await shot(p,'zb4');
await set(133,7,2);await run(p,1.9);console.log(await until('G.dist>141.5'));await run(p,.8,{KeyW:0},'G.p.yaw+=(1.2-G.p.yaw)*.2');await shot(p,'zb5');console.log(err.slice(0,3));await b.close();
