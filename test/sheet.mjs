// 場面ごとの静止画を撮る: node test/sheet.mjs front|b1|b2|fin
import {open,shot,run} from './h.mjs';const m=process.argv[2]||'front';const {b,p,err}=await open({w:1120,h:630,q:'mid'});
const D=[0,6,20,35,51,69,94.2,106,122,142,199.2],turn=(to,s)=>run(p,s,{},`if(t===0)G._y=G.p.yaw;const k=Math.min(1,t/${s}*1.05);G.p.yaw=G._y+(${to}-G._y)*k*k*(3-2*k)`);
const at=(z,beat,gate)=>p.evaluate(([z,beat,gate])=>{const G=__G;G.start();z=G.N(z);G.w.reset(11);G.w.capF=gate===1?21:51;G.gate=gate;G.beat=beat;G.p.z=-z;G.maxD=z;G.w.capB=gate===1?-14:-1;G.cues=[];G.fill=[]},[z,beat,gate]);
if(m==='front'){await shot(p,'s_title');for(const z of [3,26,48,70,88,112,136,190]){await at(z,1,z<95?1:2);await run(p,2.4);await shot(p,'s_f'+z)}}
else if(m[0]==='b'){for(const n of m==='b1'?[1,2,3,4,5]:[6,7,8,9,10]){await at(D[n],n-1,n<=6?1:2);await run(p,2.2);await turn(3.14159,.7);await run(p,.25);await shot(p,`s_b${n}a`);await run(p,n===7?1.6:n===8?.9:n===4?.3:2.2);await shot(p,`s_b${n}b`);if(n===6){await turn(0,.6);await run(p,1.15);await shot(p,'s_b6c')}}}
else{for(const f of ['clean','dado','stripe','prints','exts','chairs']){await at(60,4,1);await p.evaluate(f=>{__G.fill=[f];__G.beat=5;__G.sinceLook=9;__G.lastLookD=-9},f);await run(p,2.2);await turn(3.14159,.7);await run(p,.5);await shot(p,'s_x'+f)}
 await at(94.2,0,1);await run(p,2.4);await shot(p,'s_gate');await at(139,8,2);await run(p,1);await p.evaluate(()=>{const G=__G;G.w.set(29,{mod:'B',door:{a:.55,win:0},lamp:{on:.75}});Object.assign(G.w.grip,{x:-1.268,z:-29*5-1.53,y:1.36,gone:0});G.w.grip.g.visible=true});await run(p,1);await shot(p,'s_grip')}
console.log(m,err.slice(0,3).join('\n'));await b.close();
