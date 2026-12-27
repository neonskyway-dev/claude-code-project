// 話の手がかり(足首の糸・鏡・手の変化・大きな字)を撮る: node test/clues.mjs intro|m1|m2|hands|fin
import {open,shot,run} from './h.mjs';const m=process.argv[2];const {b,p,err}=await open();
const steer='if(!G.lookLock&&!G.spin){const a=((G.p.yaw-(G.path||0)+Math.PI)%6.2832+6.2832)%6.2832-Math.PI;G.p.yaw-=Math.sign(a)*Math.min(Math.abs(a),.05)}';
const set=(z,beat,gate)=>p.evaluate(([z,beat,gate])=>{const G=__G;G.start();G.w.capF=gate===1?21:51;G.gate=gate;G.beat=beat;if(gate>1)G.placeAct2();G.ign=9;G.p.z=-z;G.maxD=z;G.look_.count=5;G.lookAcc=9;G.cues=[];if(z>55&&gate===1||z>215)G.w.leg=1;G.w.dirty=true},[z,beat,gate]);
if(m==='intro'){await p.evaluate(()=>__G.start());for(let i=0;i<4;i++){await run(p,[1.9,.7,.7,1][i]);await shot(p,'cl_intro'+i)}}
if(m==='m1'||m==='m2'){await set(...(m==='m1'?[36,3,1]:[190,9,2]));await run(p,1.9);for(let i=0;i<(m==='m2'?14:9);i++){await run(p,m==='m2'&&i>5?.45:1.05,{KeyW:1},steer);await shot(p,'cl_'+m+i)}}
if(m==='hands'){await set(100,5,1);await run(p,1.9);await p.evaluate(()=>{__G.scareHands()});await run(p,5.6);for(let i=0;i<4;i++){await run(p,.85);await shot(p,'cl_h'+i)}}
if(m==='fin'){await set(253,9,2);await run(p,1.9);await p.evaluate(()=>{__G.beginFinale(0)});await run(p,3.2);for(let i=0;i<5;i++){await run(p,.85);await shot(p,'cl_f'+i)}for(let i=5;i<12;i++){await run(p,1.15);await shot(p,'cl_f'+i)}}
console.log(m,err.slice(0,3));await b.close();
