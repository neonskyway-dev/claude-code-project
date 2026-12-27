import {open,shot,run} from './h.mjs';const {b,p,err}=await open();
const D=[0,6,20,35,61,79,104.2,116,154,167,254.2],sel=process.argv[2]?process.argv[2].split(',').map(Number):[1,2,3,4,5,6,7,8,9,10];
const turn=(to,s)=>run(p,s,{},`if(t===0)G._y=G.p.yaw;const k=Math.min(1,t/${s}*1.05);G.p.yaw=G._y+(${to}-G._y)*k*k*(3-2*k)`);
for(const n of sel){await p.evaluate(([n,z])=>{const G=__G;G.start();G.w.reset(11);G.w.capF=n<=6?21:51;G.gate=n<=6?1:2;G.w.capB=n>6?-1:-14;G.beat=n-1;G.p.z=-z;G.maxD=z;G.cues=[];G.fill=[]},[n,D[n]]).catch(e=>console.log(e.message));
 await run(p,2.2);await turn(3.14159,.7);await run(p,.25);await shot(p,`b${n}a`);await run(p,n===7?1.6:n===8?.9:n===4?.3:2.2);await shot(p,`b${n}b`);
 if(n!==9){await turn(0,.6);await run(p,n===6?1.15:.8);await shot(p,`b${n}c`)}console.log(n,await p.evaluate(()=>[__G.beat,__G.state,__G.look_.state,__G.look_.count,__G.dark]))}
console.log(err.slice(0,5).join('\n'));await b.close();
