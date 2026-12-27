import {open,shot,run} from './h.mjs';const {b,p,err}=await open();
const go=async(z,beat,gate=1)=>{await p.evaluate(([z,beat,gate])=>{const G=__G;G.start();z=G.N(z);G.w.reset(11);G.w.capB=-14;G.w.capF=gate===1?21:47;G.gate=gate;G.beat=beat;G.p.z=-z;G.maxD=z;G.cues=G.cues.filter(c=>c.d>=z)},[z,beat,gate]);await run(p,2)};
await go(55.5,3);await run(p,4,{KeyW:1});await shot(p,'c_chair');await go(105,6,2);await run(p,4,{KeyW:1});await shot(p,'c_grip');await go(132,7,2);await run(p,2.4,{KeyW:1});await shot(p,'c_front');await go(171,8,2);await run(p,3.5,{KeyW:1});await shot(p,'c_shadow');await go(80,5);await run(p,6,{KeyW:1});await shot(p,'c_gate');
for(const f of ['clean','dado','prints','exts','dead','stripe','tiny','chairs']){await go(73,5);await p.evaluate(f=>{__G.cues=[];__G.fill=[f];__G.beat=5},f);await run(p,1.3,{KeyW:0},'G.p.yaw=Math.min(3.14,t*4)');await shot(p,'x_'+f)}
console.log(err.slice(0,4).join('\n'));await b.close();
