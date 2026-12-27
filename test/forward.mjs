// 前方の異変を1つずつ再生して撮る: node test/forward.mjs roll|win|room|daru
import {open,shot,run} from './h.mjs';const m=process.argv[2];const {b,p,err}=await open();
const [z,beat,gate,cue,times]={roll:[35.5,3,1,36,[2.6,.7,1.6]],win:[178.9,9,2,179,[1.2,1.6,2]],room:[96.5,6,2,97,[6.9,.5,.4]],daru:[143.9,9,2,144,[1.2,1.6,3]]}[m];
await p.evaluate(([z,beat,gate,cue])=>{const G=__G;G.start();z=G.N(z);G.w.reset(11);G.w.capB=-14;G.w.capF=gate===1?21:51;G.gate=gate;G.beat=beat;G.ign=9;G.p.z=-z;G.maxD=z;G.look_.count=5;G.lookAcc=9;G.cues=G.cues.filter(c=>c.d===G.N(cue)||c.d===G.N(154)&&cue===144)},[z,beat,gate,cue]);await run(p,1.9);
let i=0;for(const t of times){await run(p,t,{KeyW:1});await shot(p,`w_${m}${i++}`)}
if(m==='daru'){for(let k=0;k<60;k++){await run(p,.2,{KeyW:1});if(await p.evaluate(()=>__G.daru&&__G.w.exts[0].on===1&&__G.dark===1||__G.w.exts[0].on>1&&__G.dist>160&&__G.dark===1))break}await run(p,.5,{KeyW:0});await shot(p,'w_daru3')}
console.log(m,await p.evaluate(()=>[__G.dist.toFixed(1),__G.dark,!!__G.daru,!!__G.roll,!!__G.winF,!!__G.roomM].join()),err.slice(0,3));await b.close();
